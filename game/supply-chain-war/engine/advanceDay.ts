import { LOGISTICS_NODE_NAMES, type FullGameBundle, type LogisticsNodeIndex } from '../types';
import { formatGameDate, recordFinancialTx } from './accounting';
import { nextRandom, rangeRandom } from './prng';
import { saveBundleAtomic } from '../db/indexedDb';
import { runCompetitorAiStep } from './competitorAi';
import { maybeTriggerWorldEvent } from '../data/worldData';

function addLog(bundle: FullGameBundle, dept: string, action: string, impact: string): FullGameBundle {
  const { dateStr } = formatGameDate(bundle.save.currentDay);
  return {
    ...bundle,
    decisionLogs: [
      {
        id: `log-${bundle.save.currentDay}-${bundle.decisionLogs.length + 1}`,
        saveId: bundle.save.id,
        day: bundle.save.currentDay,
        dateStr,
        department: dept,
        action,
        impact,
      },
      ...bundle.decisionLogs,
    ].slice(0, 300),
  };
}

export async function advanceOneDay(prev: FullGameBundle): Promise<{
  bundle: FullGameBundle;
  pausedForEvent: boolean;
}> {
  // 同一游戏日防重复结算事务锁
  if (prev.company.bankrupt || prev.save.lastSettledDay >= prev.save.currentDay) {
    return { bundle: prev, pausedForEvent: false };
  }

  let b: FullGameBundle = {
    ...prev,
    save: { ...prev.save },
    company: { ...prev.company, objectives: prev.company.objectives.map((o) => ({ ...o })) },
    employees: prev.employees.map((e) => ({ ...e })),
    suppliers: prev.suppliers.map((s) => ({ ...s })),
    products: prev.products.map((p) => ({ ...p })),
    purchaseOrders: prev.purchaseOrders.map((p) => ({ ...p })),
    productionOrders: prev.productionOrders.map((p) => ({ ...p })),
    inventory: prev.inventory.map((i) => ({ ...i })),
    shipments: prev.shipments.map((s) => ({ ...s, stamps: s.stamps.map((st) => ({ ...st })) })),
    warehouses: prev.warehouses.map((w) => ({ ...w })),
    customerOrders: prev.customerOrders.map((c) => ({ ...c })),
    transactions: [...prev.transactions],
    competitors: prev.competitors.map((c) => ({ ...c })),
    market: { ...prev.market },
    worldEvents: [...prev.worldEvents],
    decisionLogs: [...prev.decisionLogs],
  };

  let prng = b.save.prngState || b.save.seed || 1001;
  const day = b.save.currentDay;
  const cal = formatGameDate(day);

  // 1. 更新市场行情（真实淡旺季与春节停工日历）
  const isCny = cal.month === 1 && cal.dayOfMonth >= 15 || (cal.month === 2 && cal.dayOfMonth <= 5);
  const isPrime = cal.month === 7 && cal.dayOfMonth >= 10 && cal.dayOfMonth <= 16;
  const isBlackFriday = cal.month === 11 && cal.dayOfMonth >= 15 || (cal.month === 12 && cal.dayOfMonth <= 24);
  const isOffSeason = cal.month >= 2 && cal.month <= 3 && !isCny;

  const r1 = rangeRandom(prng, 0.94, 1.06);
  prng = r1.nextState;
  b.market = {
    ...b.market,
    day,
    isCnyShutdown: isCny,
    demandIndex: Number(((isBlackFriday ? 1.85 : isPrime ? 1.55 : isOffSeason ? 0.78 : 1.0) * r1.value).toFixed(2)),
    oceanFreightIndex: Number((isBlackFriday ? 1.38 : isCny ? 1.2 : 1.0).toFixed(2)),
    seasonName: isCny ? '春节停产窗口' : isBlackFriday ? '黑五圣诞旺季' : isPrime ? 'Prime Day 脉冲' : isOffSeason ? 'Q1 淡季' : '常规平季',
  };

  // 2. 竞争对手 AI 行动（每 5 天触发一次动态反制）与 2026-2027 全球政策/物流事件
  if (day % 5 === 0) {
    const aiRes = runCompetitorAiStep(b, prng);
    prng = aiRes.nextPrng;
    b.competitors = aiRes.competitors;
    b.market = {
      ...b.market,
      demandIndex: Number((b.market.demandIndex * aiRes.marketDemandFactor).toFixed(2)),
    };
    if (aiRes.triggeredEvent) {
      b.worldEvents = [aiRes.triggeredEvent, ...b.worldEvents];
    }
    if (aiRes.logNote) {
      b = addLog(b, '竞争情报', '四大竞争集团动态反制', aiRes.logNote);
    }
  }

  const worldRes = maybeTriggerWorldEvent(b, prng);
  prng = worldRes.nextPrng;
  if (worldRes.marketPatch) {
    b.market = { ...b.market, ...worldRes.marketPatch };
  }
  if (worldRes.event) {
    b.worldEvents = [worldRes.event, ...b.worldEvents];
    b = addLog(b, '全球风控', worldRes.event.title, '战情室已自动暂停等待管理层决策');
  }

  // 3. 采购单与供应商交付
  for (const po of b.purchaseOrders) {
    if (po.status === 'ordered' && day >= po.dueDay && !isCny) {
      po.status = 'delivered';
      const targetForm = po.itemType === 'raw_material' ? 'raw_material' : 'finished_goods';
      const existing = b.inventory.find(
        (i) => i.productId === po.productId && i.name === (po.materialName || po.productName) && i.form === targetForm && i.status === 'available' && i.warehouseId === 'wh_cn'
      );
      if (existing) {
        existing.qty += po.qty;
      } else {
        b.inventory.push({
          id: `inv-${day}-${b.inventory.length + 1}`,
          saveId: b.save.id,
          productId: po.productId,
          name: po.materialName || po.productName,
          warehouseId: 'wh_cn',
          form: targetForm,
          status: 'available',
          qty: po.qty,
          unitCost: po.unitPrice,
          agedDays: 0,
        });
      }
      b = addLog(b, '采购中心', `PO ${po.id} 到货入库`, `${po.materialName || po.productName} × ${po.qty} 存入华南仓库`);
    }
  }

  // 4. 生产排产与质量检验
  for (const prod of b.productionOrders) {
    if (prod.status === 'producing' && day >= prod.endDay && !isCny) {
      const rnd = rangeRandom(prng, 0.005, 0.045);
      prng = rnd.nextState;
      prod.defectCount = Math.round(prod.qty * rnd.value);
      prod.status = 'qc_pending';
      b = addLog(b, '生产中心', `工单 ${prod.id} 完工待检`, `抽检发现潜在不良品 ${prod.defectCount} 件，请前往生产部门执行 AQL 判定`);
    }
  }

  // 5. 库存形态与状态更新（库龄 +1，呆滞/仓储费计算）
  for (const inv of b.inventory) {
    if (inv.qty > 0) inv.agedDays += 1;
  }

  // 6. 国际物流 9 节点推进
  for (const ship of b.shipments) {
    if (ship.status !== 'active') continue;
    // 节点 4 (index 3) 港口进场 ISF 检查
    if (ship.currentNode === 3 && !ship.isfFiled && !ship.isfFineApplied && (ship.destPortId === 'port_la' || ship.destPortId === 'wh_chi')) {
      ship.isfFineApplied = true;
      b = recordFinancialTx(b, {
        type: 'customs_duty_dd',
        source: '企业银行账户',
        destination: '美国 CBP 海关',
        amount: -35000, // 约合 $5,000 ISF 罚款
        isCash: true,
        refId: ship.id,
        note: `美线 ISF 10+2 未在开船前24小时申报罚款 (${ship.id})`,
      });
      b.save.errorArchive.push({
        id: `err-isf-${day}`,
        day,
        title: `ISF 漏报被罚 ¥35,000 (${ship.id})`,
        lossAmount: 35000,
        lessonId: 'les_isf_cutoff',
        resolved: false,
      });
    }

    if (ship.nodeDaysLeft > 0) {
      ship.nodeDaysLeft -= 1;
    }
    if (ship.nodeDaysLeft === 0) {
      const curStamp = ship.stamps.find((s) => s.nodeIndex === ship.currentNode);
      if (curStamp) curStamp.completedDay = day;

      if (ship.currentNode < 8) {
        ship.currentNode = (ship.currentNode + 1) as LogisticsNodeIndex;
        // 节点时间分配
        const durMap: Record<number, number> = {
          0: 1,
          1: 2,
          2: 1,
          3: 2,
          4: ship.mode === 'AIR' ? 3 : ship.mode === 'EXPRESS' ? 2 : ship.mode === 'LCL' ? 22 : 16,
          5: 2,
          6: 2 + ship.customsHoldDays,
          7: 2,
          8: 2,
        };
        ship.nodeDaysLeft = durMap[ship.currentNode] ?? 2;
        ship.stamps.push({
          nodeIndex: ship.currentNode,
          name: LOGISTICS_NODE_NAMES[ship.currentNode],
          enteredDay: day,
        });

        // 节点 7 (index 6) 进口清关扣关税 & 13% 出口退税到账
        if (ship.currentNode === 6) {
          const duty = Math.round(ship.qty * ship.unitCost * ship.dutyRate);
          if (duty > 0) {
            b = recordFinancialTx(b, {
              type: 'customs_duty_dd',
              source: '企业银行账户',
              destination: '目的国海关',
              amount: -duty,
              isCash: true,
              refId: ship.id,
              note: `进口关税及清关费 (${ship.productName})`,
            });
          }
          if (ship.exportTaxRebatePending > 0) {
            b = recordFinancialTx(b, {
              type: 'export_rebate',
              source: '国家税务局退税专户',
              destination: '企业银行账户',
              amount: ship.exportTaxRebatePending,
              isCash: true,
              refId: ship.id,
              note: `13% 出口退税到账 (${ship.id})`,
            });
            ship.exportTaxRebatePending = 0;
          }
        }
      } else {
        // 7. 海外仓入库完成
        ship.status = 'arrived_warehouse';
        const existingUs = b.inventory.find(
          (i) => i.productId === ship.productId && i.warehouseId === ship.destPortId && i.form === 'finished_goods' && i.status === 'available'
        );
        const landedUnit = Number((ship.unitCost + ship.freightCost / Math.max(1, ship.qty)).toFixed(2));
        if (existingUs) {
          existingUs.qty += ship.qty;
          existingUs.unitCost = landedUnit;
        } else {
          b.inventory.push({
            id: `inv-us-${day}-${b.inventory.length + 1}`,
            saveId: b.save.id,
            productId: ship.productId,
            name: ship.productName,
            warehouseId: ship.destPortId,
            form: 'finished_goods',
            status: 'available',
            qty: ship.qty,
            unitCost: landedUnit,
            agedDays: 0,
          });
        }
        b = addLog(b, '国际物流', `运单 ${ship.id} 完成海外仓入库`, `${ship.productName} × ${ship.qty} 已上架可售`);
      }
    }
  }

  // 8. 客户订单生成、海外仓履约（结转 COGS）与应收账款 AR 回款
  if (b.company.selectedProductId && day % 2 === 0) {
    const prod = b.products.find((p) => p.id === b.company.selectedProductId);
    if (prod) {
      const rndQty = rangeRandom(prng, 18, 48);
      prng = rndQty.nextState;
      const orderQty = Math.round(rndQty.value * b.market.demandIndex * (0.7 + b.company.reputation / 200));
      const orderAmt = Math.round(orderQty * prod.marketPrice);
      b.customerOrders.push({
        id: `CO-${day}-${b.customerOrders.length + 1}`,
        saveId: b.save.id,
        customerName: day % 4 === 0 ? 'NorthAmerica Retail LLC' : 'Amazon FBA B2C Batch',
        region: 'north_america',
        productId: prod.id,
        productName: prod.name,
        qty: orderQty,
        unitPrice: prod.marketPrice,
        totalAmount: orderAmt,
        paidAmount: 0,
        arDueDay: day + (day % 4 === 0 ? 21 : 7), // 账期错配：7~21天回款
        createdDay: day,
        overdueDays: 0,
        defaulted: false,
        status: 'pending_fulfill',
      });
    }
  }

  for (const co of b.customerOrders) {
    if (co.status === 'pending_fulfill') {
      const stock = b.inventory.find(
        (i) => i.productId === co.productId && i.form === 'finished_goods' && i.status === 'available' && i.warehouseId !== 'wh_cn' && i.qty >= co.qty
      );
      if (stock) {
        stock.qty -= co.qty;
        co.status = 'fulfilled_ar';
        const cogsAmt = Math.round(co.qty * stock.unitCost);
        b = recordFinancialTx(b, {
          type: 'cogs_settlement',
          source: '资产负债表-库存商品',
          destination: '利润表-主营业务成本(COGS)',
          amount: -cogsAmt,
          isCash: false,
          refId: co.id,
          note: `销售出库结转 COGS (${co.productName} × ${co.qty})`,
        });
      }
    } else if (co.status === 'fulfilled_ar' && day >= co.arDueDay) {
      co.status = 'settled';
      co.paidAmount = co.totalAmount;
      b = recordFinancialTx(b, {
        type: 'ar_collection',
        source: co.customerName,
        destination: '企业银行账户',
        amount: co.totalAmount,
        isCash: true,
        refId: co.id,
        note: `客户订单回款 (${co.id})`,
      });
    }
  }

  // 9. 每月 1 日工资/固费/利息结算 & 到期 AP 应付账款支付
  if (cal.dayOfMonth === 1 && day > 1) {
    const payroll = b.employees.reduce((a, e) => a + e.salaryMonthly, 0);
    const totalFixed = payroll + b.company.monthlyRent;
    if (totalFixed > 0) {
      b = recordFinancialTx(b, {
        type: 'payroll_rent',
        source: '企业银行账户',
        destination: '员工薪酬与办公仓储租金',
        amount: -totalFixed,
        isCash: true,
        note: `${cal.year}年${cal.month}月 工资(¥${payroll.toLocaleString()}) + 固费(¥${b.company.monthlyRent.toLocaleString()})`,
      });
    }
    if (b.company.bankLoan > 0) {
      const interest = Math.round(b.company.bankLoan * b.company.loanMonthlyRate);
      b = recordFinancialTx(b, {
        type: 'loan_interest',
        source: '企业银行账户',
        destination: '合作商业银行',
        amount: -interest,
        isCash: true,
        note: `${cal.month}月 银行贷款利息支出`,
      });
    }
  }

  // 10. 供应链风险检查（如断货触发学院微课）
  if (b.company.selectedProductId && !b.save.unlockedLessons.includes('les_rop_safety')) {
    const overseasQty = b.inventory
      .filter((i) => i.productId === b.company.selectedProductId && i.warehouseId !== 'wh_cn')
      .reduce((a, i) => a + i.qty, 0);
    if (overseasQty === 0 && b.customerOrders.some((o) => o.status === 'pending_fulfill')) {
      b.save.unlockedLessons.push('les_rop_safety');
      b.save.errorArchive.push({
        id: `err-stockout-${day}`,
        day,
        title: `海外仓断货导致客户订单流失 (第${day}天)`,
        lossAmount: 18000,
        lessonId: 'les_rop_safety',
        resolved: false,
      });
    }
  }

  // 11. 游戏日期 +1 & 事务锁更新
  b.save.prngState = prng;
  b.save.lastSettledDay = day;
  b.save.currentDay = day + 1;

  // 12. 持久化保存本日快照至 16 张 IndexedDB 表
  await saveBundleAtomic(b);
  const hasUnresolvedEvent = b.worldEvents.some((e) => !e.resolved);
  return { bundle: b, pausedForEvent: hasUnresolvedEvent };
}
