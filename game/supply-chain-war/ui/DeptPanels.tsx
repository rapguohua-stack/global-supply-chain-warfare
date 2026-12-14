'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  Factory,
  Handshake,
  Landmark,
  Plane,
  Plus,
  Ship,
  TrendingUp,
} from 'lucide-react';
import {
  computeBalanceSheet,
  computeCashFlowStatement,
  computeIncomeStatement,
  formatGameDate,
  recordFinancialTx,
} from '../engine/accounting';
import { playWarSound } from '../engine/audio';
import { LOGISTICS_NODE_NAMES, type DeptNav, type FullGameBundle, type ShippingMode } from '../types';
import { JargonTerm } from './JargonTerm';

const fmt = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '0');

export default function DeptPanels({
  dept,
  bundle,
  onCommit,
  renderAcademy,
}: {
  dept: DeptNav;
  bundle: FullGameBundle;
  onCommit: (next: FullGameBundle) => void;
  renderAcademy?: () => React.ReactNode;
}) {
  // 调查任务状态
  const [surveyMode, setSurveyMode] = useState<'paid' | 'staff' | null>(null);
  const [surveyProd, setSurveyProd] = useState(bundle.products[0]?.id ?? 'prod_cup');

  // 采购表单状态
  const [poSupId, setPoSupId] = useState(bundle.suppliers[0]?.id ?? 'sup_dongguan');
  const [poType, setPoType] = useState<'finished' | 'raw_material'>('finished');
  const [poMatName, setPoMatName] = useState(bundle.products[0]?.bom[0]?.materialName ?? '主体材料(304不锈钢杯身)');
  const [poQty, setPoQty] = useState(500);
  const [negMsg, setNegMsg] = useState('');

  // 生产排产数量
  const [prodQty, setProdQty] = useState(1000);

  // 物流订舱状态
  const [shipQty, setShipQty] = useState(500);
  const [shipMode, setShipMode] = useState<ShippingMode>('FCL_20GP');
  const [useRebate, setUseRebate] = useState(true);
  const [fileIsf, setFileIsf] = useState(true);

  const curProd = bundle.products.find((p) => p.id === (bundle.company.selectedProductId || surveyProd)) ?? bundle.products[0];
  const day = bundle.save.currentDay;
  const { dateStr } = formatGameDate(day);

  const logAction = (b: FullGameBundle, department: string, action: string, impact: string): FullGameBundle => ({
    ...b,
    decisionLogs: [
      { id: `log-${day}-${b.decisionLogs.length + 1}`, saveId: b.save.id, day, dateStr, department, action, impact },
      ...b.decisionLogs,
    ].slice(0, 300),
  });

  /* ==================== 1. 战情总览 & 首月董事会调查 ==================== */
  if (dept === 'overview') {
    return (
      <div className="space-y-4 text-xs">
        {!bundle.company.boardSurveyDone ? (
          <div className="rounded-xl border border-[#4F856F] bg-[#13221C] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#9ED4BD]">📋 首月强制：董事会商业调查任务</span>
              <span className="rounded bg-[#223A31] px-2 py-0.5 text-[10px] text-white">完成调查后解锁选品</span>
            </div>
            <p className="text-[#CBD5D0] leading-relaxed">
              董事会规定：必须先调查市场需求、竞品数量、采购成本、目标售价、合规要求（<JargonTerm term="301" />/<JargonTerm term="232" />）、物流与售后风险，才允许敲定主营产品！
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSurveyMode('paid')}
                className={`rounded-lg border p-3 text-left ${surveyMode === 'paid' ? 'border-[#6BA58E] bg-[#1B3128]' : 'border-[#273B34] bg-[#0F181D]'}`}
              >
                <div className="font-semibold text-white">方案 A：花 ¥45,000 购买第三方精准报告</div>
                <div className="mt-1 text-[11px] text-[#889D94]">覆盖市场调研/供应商背调/合规检测/物流报价，误差 0%。</div>
              </button>
              <button
                type="button"
                onClick={() => setSurveyMode('staff')}
                className={`rounded-lg border p-3 text-left ${surveyMode === 'staff' ? 'border-[#6BA58E] bg-[#1B3128]' : 'border-[#273B34] bg-[#0F181D]'}`}
              >
                <div className="font-semibold text-white">方案 B：派员工自行收集 (¥0 · 耗时+3天)</div>
                <div className="mt-1 text-[11px] text-[#889D94]">省钱，但数据存在 ±18% 误差区间且消耗员工精力。</div>
              </button>
            </div>
            {surveyMode && (
              <div className="space-y-2 rounded-lg bg-[#0D1418] p-3">
                <div className="font-semibold text-[#9ED4BD]">
                  {surveyMode === 'paid'
                    ? '✅ 精准调研结论：北美保温杯需求旺盛（均价 ¥198，采购 ¥32，FDA 必查），户外音箱利润更高但需 FCC+UN38.3。'
                    : '⚠️ 员工估算结论：市场均价约 ¥170~¥230，采购成本约 ¥28~¥40（存在 ±18% 误差）。'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={surveyProd} onChange={(e) => setSurveyProd(e.target.value)} className="rounded border border-[#2A3B44] bg-[#141F26] px-2.5 py-1.5 text-white">
                    {bundle.products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} (基准成本 ¥{p.baseCost} / 市场价 ¥{p.marketPrice})</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const cost = surveyMode === 'paid' ? 45000 : 0;
                      let next = cost > 0
                        ? recordFinancialTx(bundle, {
                            type: 'survey_academy',
                            source: '企业银行账户',
                            destination: '第三方商业调研机构',
                            amount: -cost,
                            isCash: true,
                            note: '首月董事会精准商业调查报告费',
                          })
                        : bundle;
                      next = {
                        ...next,
                        save: { ...next.save, currentDay: next.save.currentDay + (surveyMode === 'staff' ? 3 : 0) },
                        company: { ...next.company, boardSurveyDone: true, selectedProductId: surveyProd },
                      };
                      next = logAction(next, '董事会', '完成商业调查并敲定主营产品', surveyProd);
                      playWarSound('stamp');
                      onCommit(next);
                    }}
                    className="rounded-lg bg-[#3A5A4D] px-3 py-1.5 font-semibold text-white hover:bg-[#2D473C]"
                  >
                    敲定主营产品并开启经营
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-[#24343D] bg-[#141F26] p-3.5 flex items-center justify-between">
            <span>主营战略产品：<strong className="text-[#9ED4BD]">{curProd?.name}</strong>（市场价 ¥{curProd?.marketPrice}）</span>
            <span className="rounded bg-[#1E332B] px-2 py-0.5 text-[#7AC4A4]">调研已完成</span>
          </div>
        )}

        <div className="space-y-2">
          <div className="font-semibold text-[#9ED4BD]">36 个月 · 六大董事会战略目标</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {bundle.company.objectives.map((o) => {
              const curVal = o.unit.includes('现金') ? bundle.company.cash : bundle.company.totalRevenue;
              const pct = Math.min(100, Math.round((curVal / o.targetValue) * 100));
              const achieved = curVal >= o.targetValue;
              return (
                <div key={o.id} className="rounded-lg border border-[#22313A] bg-[#121B21] p-3 space-y-1.5">
                  <div className="flex justify-between font-medium text-white">
                    <span>{o.title}</span>
                    <span className={achieved ? 'text-[#7AC4A4]' : 'text-[#889D94]'}>{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0A1014]">
                    <div className="h-full bg-[#4F856F]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== 2. 采购中心（6 项谈判 + PO） ==================== */
  if (dept === 'procurement') {
    const sup = bundle.suppliers.find((s) => s.id === poSupId) ?? bundle.suppliers[0];
    const negotiate = (kind: string) => {
      let updated = { ...sup };
      let msg = '';
      if (kind === 'cut5') {
        updated.unitPrice = Math.max(15, Number((sup.unitPrice * 0.95).toFixed(2)));
        msg = `${sup.name} 同意降价 5%，新单价 ¥${updated.unitPrice}`;
      } else if (kind === 'moq_disc') {
        updated.moq += 300;
        updated.unitPrice = Math.max(15, Number((sup.unitPrice * 0.92).toFixed(2)));
        msg = `MOQ 提至 ${updated.moq} 件，换取单价 92 折 (¥${updated.unitPrice})`;
      } else if (kind === 'net30') {
        updated.paymentTerms = 'net_30';
        msg = `成功谈下 Net 30 月结 30 天账期，极大缓解现金流！`;
      } else if (kind === 'prepay50') {
        updated.paymentTerms = 'prepay_50';
        msg = `已约定 50% 预付定金 + 50% 货好尾款`;
      } else if (kind === 'rush') {
        updated.leadTimeDays = Math.max(4, sup.leadTimeDays - 3);
        msg = `工厂同意优先排产，交期缩短至 ${updated.leadTimeDays} 天`;
      } else {
        updated.annualContractSigned = true;
        updated.reliability = Math.min(99, sup.reliability + 5);
        msg = `签订年度框架协议，供货稳定性升至 ${updated.reliability}%`;
      }
      playWarSound('stamp');
      setNegMsg(msg);
      let next: FullGameBundle = {
        ...bundle,
        suppliers: bundle.suppliers.map((s) => (s.id === sup.id ? updated : s)),
      };
      next = logAction(next, '采购中心', `与 ${sup.name} 谈判`, msg);
      onCommit(next);
    };

    const placePo = () => {
      if (!bundle.company.boardSurveyDone) {
        setNegMsg('请先在【战情总览】完成首月董事会商业调查并选定主营产品！');
        return;
      }
      const unitP = poType === 'raw_material' ? Math.round(sup.unitPrice * 0.25) : sup.unitPrice;
      const total = poQty * unitP;
      const prepayRatio =
        sup.paymentTerms === 'prepay_100' ? 1 : sup.paymentTerms === 'prepay_50' ? 0.5 : sup.paymentTerms === 'prepay_30' ? 0.3 : 0;
      const paid = Math.round(total * prepayRatio);
      let next = paid > 0
        ? recordFinancialTx(bundle, {
            type: 'procurement_prepay',
            source: '企业银行账户',
            destination: sup.name,
            amount: -paid,
            isCash: true,
            note: `采购 PO 首付款 (${poType === 'raw_material' ? poMatName : curProd.name} × ${poQty})`,
          })
        : bundle;
      const poId = `PO-${day}-${next.purchaseOrders.length + 1}`;
      next = {
        ...next,
        purchaseOrders: [
          {
            id: poId,
            saveId: next.save.id,
            supplierId: sup.id,
            supplierName: sup.name,
            productId: curProd.id,
            productName: curProd.name,
            itemType: poType,
            materialName: poType === 'raw_material' ? poMatName : undefined,
            qty: poQty,
            unitPrice: unitP,
            totalAmount: total,
            paidAmount: paid,
            unpaidAmount: total - paid,
            paymentTerms: sup.paymentTerms,
            orderDay: day,
            dueDay: day + sup.leadTimeDays,
            status: 'ordered',
          },
          ...next.purchaseOrders,
        ],
      };
      next = logAction(next, '采购中心', `下达 ${poId}`, `总量 ${poQty} 件 · 实付首款 ¥${fmt(paid)} · 应付 ¥${fmt(total - paid)}`);
      playWarSound('stamp');
      onCommit(next);
    };

    return (
      <div className="space-y-4 text-xs">
        <div className="grid gap-2 sm:grid-cols-2">
          {bundle.suppliers.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setPoSupId(s.id)}
              className={`rounded-xl border p-3 text-left ${s.id === sup.id ? 'border-[#6BA58E] bg-[#162721]' : 'border-[#22313A] bg-[#121B21]'}`}
            >
              <div className="flex justify-between font-semibold text-white">
                <span>{s.name}</span>
                <span className="text-[#7AC4A4]">¥{s.unitPrice}/件</span>
              </div>
              <div className="mt-1 text-[11px] text-[#889D94]">
                <JargonTerm term="MOQ" /> {s.moq} · 交期 {s.leadTimeDays}天 · 不良率 {(s.defectRate * 100).toFixed(1)}% · 账期 {s.paymentTerms} · 可靠度 {s.reliability}%
              </div>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-[#24343D] bg-[#131E25] p-3 space-y-2">
          <div className="flex items-center gap-1.5 font-semibold text-[#9ED4BD]"><Handshake className="h-3.5 w-3.5" /> 供应商 6 项谈判博弈 ({sup.name})</div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {[
              ['cut5', '要求降价 5%'],
              ['moq_disc', '提高 MOQ 换 92 折'],
              ['net30', '争取 Net 30 账期'],
              ['prepay50', '协商 50% 预付款'],
              ['rush', '要求优先排产 (-3天)'],
              ['annual', '签订年度框架协议'],
            ].map(([k, l]) => (
              <button key={k} type="button" onClick={() => negotiate(k)} className="rounded border border-[#2D473C] bg-[#192B24] px-2 py-1.5 text-[11px] text-[#9ED4BD] hover:bg-[#233E34]">
                {l}
              </button>
            ))}
          </div>
          {negMsg && <div className="text-[#7AC4A4]">{negMsg}</div>}
        </div>

        <div className="rounded-xl border border-[#24343D] bg-[#131E25] p-3 space-y-2.5">
          <div className="font-semibold text-white">下达正式采购订单 (PO)</div>
          <div className="flex flex-wrap gap-2">
            <select value={poType} onChange={(e) => setPoType(e.target.value as 'finished' | 'raw_material')} className="rounded border border-[#2A3B44] bg-[#0D1418] px-2.5 py-1.5 text-white">
              <option value="finished">成品直接采购 ({curProd.name})</option>
              <option value="raw_material">BOM 原材料采购 (用于自主生产)</option>
            </select>
            {poType === 'raw_material' && (
              <select value={poMatName} onChange={(e) => setPoMatName(e.target.value)} className="rounded border border-[#2A3B44] bg-[#0D1418] px-2.5 py-1.5 text-white">
                {curProd.bom.map((b) => (
                  <option key={b.materialName} value={b.materialName}>{b.materialName}</option>
                ))}
              </select>
            )}
            <input type="number" step={100} min={100} value={poQty} onChange={(e) => setPoQty(Number(e.target.value) || 500)} className="w-28 rounded border border-[#2A3B44] bg-[#0D1418] px-2.5 py-1.5 font-mono text-white" />
            <button type="button" onClick={placePo} className="rounded-lg bg-[#3A5A4D] px-3 py-1.5 font-semibold text-white hover:bg-[#2D473C]">
              <Plus className="h-3.5 w-3.5 inline mr-1" /> 正式下单 PO
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== 3. 生产与 MRP（严格 BOM 校验 + AQL） ==================== */
  if (dept === 'production') {
    const bomStatus = curProd.bom.map((req) => {
      const need = req.qtyPerUnit * prodQty;
      const have = bundle.inventory
        .filter((i) => i.form === 'raw_material' && i.status === 'available' && i.name === req.materialName)
        .reduce((a, i) => a + i.qty, 0);
      return { ...req, need, have, ok: have >= need };
    });
    const allBomOk = bomStatus.every((b) => b.ok);

    const startProduction = () => {
      if (!allBomOk) return;
      let nextInv = bundle.inventory.map((i) => ({ ...i }));
      for (const req of bomStatus) {
        let rem = req.need;
        for (const inv of nextInv) {
          if (inv.form === 'raw_material' && inv.status === 'available' && inv.name === req.materialName && rem > 0) {
            const take = Math.min(inv.qty, rem);
            inv.qty -= take;
            rem -= take;
          }
        }
      }
      const poId = `PRD-${day}-${bundle.productionOrders.length + 1}`;
      let next: FullGameBundle = {
        ...bundle,
        inventory: nextInv,
        productionOrders: [
          {
            id: poId,
            saveId: bundle.save.id,
            productId: curProd.id,
            productName: curProd.name,
            qty: prodQty,
            startDay: day,
            endDay: day + 5,
            yieldRate: 0.98,
            aqlStatus: 'pending',
            defectCount: 0,
            status: 'producing',
          },
          ...bundle.productionOrders,
        ],
      };
      next = logAction(next, '生产中心', `启动排产 ${poId}`, `${curProd.name} × ${prodQty} 件 (已扣减 BOM 原料)`);
      playWarSound('stamp');
      onCommit(next);
    };

    return (
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-[#24343D] bg-[#131E25] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#9ED4BD] flex items-center gap-1.5">
              <Factory className="h-4 w-4" /> <JargonTerm term="BOM" /> 物料齐套校验 & <JargonTerm term="MRP" /> 排产
            </span>
            <input type="number" step={100} value={prodQty} onChange={(e) => setProdQty(Math.max(100, Number(e.target.value) || 100))} className="w-28 rounded border border-[#2A3B44] bg-[#0D1418] px-2.5 py-1 font-mono text-white" />
          </div>
          <div className="space-y-1.5">
            {bomStatus.map((b) => (
              <div key={b.materialName} className="flex items-center justify-between rounded bg-[#0D1418] px-3 py-2">
                <span>{b.materialName} (每件需 {b.qtyPerUnit})</span>
                <span className={b.ok ? 'text-[#7AC4A4]' : 'text-[#E08E6D] font-semibold'}>
                  库存 {b.have} / 需 {b.need} {b.ok ? '✓ 齐套' : '✗ 缺料禁止开工'}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={!allBomOk}
            onClick={startProduction}
            className="w-full rounded-lg bg-[#3A5A4D] py-2 font-semibold text-white hover:bg-[#2D473C] disabled:opacity-40"
          >
            {allBomOk ? `BOM 齐套通过，立即下达生产 ${prodQty} 件` : 'BOM 原料短缺，请先去采购中心采购原材料'}
          </button>
        </div>

        <div className="space-y-2">
          <div className="font-semibold text-[#9ED4BD]">生产工单与 AQL 质量检验 ({bundle.productionOrders.length})</div>
          {bundle.productionOrders.map((po) => (
            <div key={po.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#22313A] bg-[#121B21] p-3">
              <div>
                <span className="font-mono text-[#9ED4BD] mr-2">{po.id}</span>
                <span>{po.productName} × {po.qty} (不良 {po.defectCount} 件)</span>
              </div>
              {po.status === 'qc_pending' ? (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const good = Math.max(0, po.qty - po.defectCount);
                      const nextInv = [...bundle.inventory];
                      nextInv.push({
                        id: `inv-prd-${day}-${nextInv.length + 1}`,
                        saveId: bundle.save.id,
                        productId: po.productId,
                        name: po.productName,
                        warehouseId: 'wh_cn',
                        form: 'finished_goods',
                        status: 'available',
                        qty: good,
                        unitCost: curProd.baseCost,
                        agedDays: 0,
                      });
                      onCommit({
                        ...bundle,
                        inventory: nextInv,
                        productionOrders: bundle.productionOrders.map((x) => x.id === po.id ? { ...x, status: 'completed', aqlStatus: 'passed' } : x),
                      });
                    }}
                    className="rounded bg-[#3A5A4D] px-2.5 py-1 text-white"
                  >
                    Pass 入成品库
                  </button>
                </div>
              ) : (
                <span className="text-[#889D94]">{po.status === 'producing' ? `生产中 (第${po.endDay}天完工)` : '已完工入库'}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ==================== 4. 库存中心（3形态×5状态 + ROP/EOQ） ==================== */
  if (dept === 'inventory') {
    const totalVal = bundle.inventory.reduce((a, i) => a + i.qty * i.unitCost, 0);
    const totalUnits = bundle.inventory.reduce((a, i) => a + i.qty, 0);
    const rop = 450;
    const eoq = Math.round(Math.sqrt((2 * 18000 * 600) / 8));

    return (
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-4 gap-2 tabular-nums">
          <div className="rounded-lg bg-[#141F26] p-3"><div className="text-[#788D85]">库存总件数</div><div className="text-base font-semibold text-white">{fmt(totalUnits)}</div></div>
          <div className="rounded-lg bg-[#141F26] p-3"><div className="text-[#788D85]">库存资产估值</div><div className="text-base font-semibold text-[#7AC4A4]">¥{fmt(totalVal)}</div></div>
          <div className="rounded-lg bg-[#141F26] p-3"><div className="text-[#788D85]">建议 <JargonTerm term="ROP" /></div><div className="text-base font-semibold text-[#9ED4BD]">{rop} 件</div></div>
          <div className="rounded-lg bg-[#141F26] p-3"><div className="text-[#788D85]">经济批量 <JargonTerm term="EOQ" /></div><div className="text-base font-semibold text-[#9ED4BD]">{eoq} 件</div></div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-[#22313A]">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-[#141F26] text-[#889D94]">
              <tr><th className="p-2.5">品名</th><th>仓库</th><th>形态</th><th>状态</th><th>数量</th><th>单位成本</th><th>库龄</th></tr>
            </thead>
            <tbody className="divide-y divide-[#1D2B33] bg-[#0F171C]">
              {bundle.inventory.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-2.5 font-medium text-white">{inv.name}</td>
                  <td>{inv.warehouseId}</td>
                  <td>{inv.form}</td>
                  <td className={inv.status === 'available' ? 'text-[#7AC4A4]' : 'text-[#E08E6D]'}>{inv.status}</td>
                  <td className="tabular-nums">{fmt(inv.qty)}</td>
                  <td className="tabular-nums">¥{inv.unitCost}</td>
                  <td className={inv.agedDays >= 180 ? 'text-[#E08E6D]' : ''}>{inv.agedDays}天</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* ==================== 5. 国际物流中心（9 节点 + 动态报价） ==================== */
  if (dept === 'logistics') {
    const cnStock = bundle.inventory.find((i) => i.warehouseId === 'wh_cn' && i.form === 'finished_goods' && i.status === 'available' && i.qty > 0);
    const quoteRates: Record<ShippingMode, { label: string; unitFee: number }> = {
      FCL_20GP: { label: '海运整柜 20GP', unitFee: 9 },
      FCL_40HQ: { label: '海运高柜 40HQ', unitFee: 7.5 },
      LCL: { label: '海运拼箱 LCL', unitFee: 11.5 },
      AIR: { label: '国际空运专线', unitFee: 28 },
      EXPRESS: { label: '国际快递 DHL/UPS', unitFee: 42 },
    };
    const estFreight = Math.round(shipQty * quoteRates[shipMode].unitFee * bundle.market.oceanFreightIndex);

    const bookShipment = () => {
      if (!cnStock || cnStock.qty < shipQty) return;
      let next = recordFinancialTx(bundle, {
        type: 'freight_cost',
        source: '企业银行账户',
        destination: '国际货代与船司',
        amount: -estFreight,
        isCash: true,
        note: `国际订舱运费 (${quoteRates[shipMode].label} × ${shipQty})`,
      });
      const rebate = useRebate ? Math.round(shipQty * cnStock.unitCost * 0.13) : 0;
      next = {
        ...next,
        inventory: next.inventory.map((i) => (i.id === cnStock.id ? { ...i, qty: i.qty - shipQty } : i)),
        shipments: [
          {
            id: `SH-${day}-${next.shipments.length + 1}`,
            saveId: next.save.id,
            productId: cnStock.productId,
            productName: cnStock.name,
            qty: shipQty,
            unitCost: cnStock.unitCost,
            mode: shipMode,
            originPortId: 'port_yt',
            destPortId: 'port_la',
            currentNode: 0,
            nodeDaysLeft: 1,
            stamps: [{ nodeIndex: 0, name: LOGISTICS_NODE_NAMES[0], enteredDay: day }],
            freightCost: estFreight,
            exportTaxRebatePending: rebate,
            isfFiled: fileIsf,
            isfFineApplied: false,
            customsHoldDays: 0,
            freeTimeDaysLeft: 4,
            demurrageFee: 0,
            dutyRate: next.market.tariffUsPct / 100,
            status: 'active',
          },
          ...next.shipments,
        ],
      };
      next = logAction(next, '国际物流', `发起 9 节点订舱`, `${cnStock.name} × ${shipQty} · 运费 ¥${fmt(estFreight)}`);
      playWarSound('horn');
      onCommit(next);
    };

    return (
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-[#24343D] bg-[#131E25] p-4 space-y-3">
          <div className="font-semibold text-[#9ED4BD] flex items-center gap-1.5">
            <Ship className="h-4 w-4" /> 发起国际订舱（华南成品可发：{cnStock?.qty ?? 0} 件）
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <select value={shipMode} onChange={(e) => setShipMode(e.target.value as ShippingMode)} className="rounded border border-[#2A3B44] bg-[#0D1418] px-2.5 py-1.5 text-white">
              {Object.entries(quoteRates).map(([k, v]) => (
                <option key={k} value={k}>{v.label} (¥{v.unitFee}/件)</option>
              ))}
            </select>
            <input type="number" step={100} value={shipQty} onChange={(e) => setShipQty(Math.max(50, Number(e.target.value) || 50))} className="rounded border border-[#2A3B44] bg-[#0D1418] px-2.5 py-1.5 font-mono text-white" />
            <div className="flex items-center font-semibold text-[#7AC4A4] tabular-nums">预估运费：¥{fmt(estFreight)}</div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={useRebate} onChange={(e) => setUseRebate(e.target.checked)} className="accent-[#3A5A4D]" />
              <span>正规报关享受 <JargonTerm term="13%出口退税" /></span>
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={fileIsf} onChange={(e) => setFileIsf(e.target.checked)} className="accent-[#3A5A4D]" />
              <span>按时申报美线 <JargonTerm term="ISF" /> (防 ¥35,000 罚款)</span>
            </label>
          </div>
          <button type="button" disabled={!cnStock || cnStock.qty < shipQty} onClick={bookShipment} className="rounded-lg bg-[#3A5A4D] px-4 py-2 font-semibold text-white hover:bg-[#2D473C] disabled:opacity-40">
            <Plane className="h-3.5 w-3.5 inline mr-1" /> 确认订舱起运
          </button>
        </div>

        <div className="space-y-2">
          {bundle.shipments.map((s) => (
            <div key={s.id} className="rounded-xl border border-[#22313A] bg-[#121B21] p-3 space-y-2">
              <div className="flex justify-between font-semibold text-white">
                <span>{s.id} · {s.productName} × {s.qty} ({s.mode})</span>
                <span className="text-[#9ED4BD]">{s.status === 'arrived_warehouse' ? '已入海外仓' : LOGISTICS_NODE_NAMES[s.currentNode]}</span>
              </div>
              <div className="grid grid-cols-9 gap-1 text-[9px] text-center">
                {LOGISTICS_NODE_NAMES.map((name, idx) => (
                  <div key={name} className={`rounded px-1 py-1 ${idx <= s.currentNode ? 'bg-[#2A4C3E] text-white' : 'bg-[#0C1216] text-[#60736C]'}`}>
                    {name.split('.')[1]}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ==================== 6. 销售与三张独立财务报表 ==================== */
  if (dept === 'sales' || dept === 'finance') {
    const inc = computeIncomeStatement(bundle.transactions);
    const bs = computeBalanceSheet(bundle);
    const cf = computeCashFlowStatement(bundle.transactions, bundle.company.cash);

    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#24343D] bg-[#131E25] p-3">
          <span className="font-semibold text-[#9ED4BD] flex items-center gap-1.5"><Landmark className="h-4 w-4" /> 融资与现金流应急通道</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                let next = recordFinancialTx(bundle, {
                  type: 'loan_proceeds',
                  source: '合作商业银行',
                  destination: '企业银行账户',
                  amount: 500000,
                  isCash: true,
                  note: '申请短期供应链流动资金贷款 ¥500,000',
                });
                next = { ...next, company: { ...next.company, bankLoan: next.company.bankLoan + 500000 } };
                playWarSound('coin');
                onCommit(next);
              }}
              className="rounded-lg bg-[#3A5A4D] px-3 py-1.5 font-medium text-white hover:bg-[#2D473C]"
            >
              <DollarSign className="h-3.5 w-3.5 inline" /> 银行短期贷款 +¥50万
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3 tabular-nums">
          <div className="rounded-xl border border-[#22313A] bg-[#121B21] p-3.5 space-y-1.5">
            <div className="font-semibold text-[#9ED4BD]">1. 利润表 (Income Statement)</div>
            <div className="flex justify-between"><span>营业收入</span><span className="text-white">¥{fmt(inc.revenue)}</span></div>
            <div className="flex justify-between"><span>销售成本 (COGS)</span><span className="text-[#E08E6D]">-¥{fmt(inc.cogs)}</span></div>
            <div className="flex justify-between"><span>物流与清关税费</span><span className="text-[#E08E6D]">-¥{fmt(inc.freightAndCustoms)}</span></div>
            <div className="flex justify-between"><span>薪酬租金与利息</span><span className="text-[#E08E6D]">-¥{fmt(inc.payrollAndRent + inc.interestAndFines)}</span></div>
            <div className="flex justify-between border-t border-[#22313A] pt-1 font-semibold">
              <span>净利润</span><span className={inc.netProfit >= 0 ? 'text-[#7AC4A4]' : 'text-[#E08E6D]'}>¥{fmt(inc.netProfit)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#22313A] bg-[#121B21] p-3.5 space-y-1.5">
            <div className="font-semibold text-[#9ED4BD]">2. 资产负债表 (Balance Sheet)</div>
            <div className="flex justify-between"><span>现金</span><span className="text-white">¥{fmt(bs.cash)}</span></div>
            <div className="flex justify-between"><span>应收账款 (AR)</span><span>¥{fmt(bs.accountsReceivable)}</span></div>
            <div className="flex justify-between"><span>库存与在途资产</span><span>¥{fmt(bs.inventoryAsset)}</span></div>
            <div className="flex justify-between"><span>应付(AP)+贷款</span><span className="text-[#E08E6D]">¥{fmt(bs.totalLiabilities)}</span></div>
            <div className="flex justify-between border-t border-[#22313A] pt-1 font-semibold">
              <span>所有者权益</span><span className="text-[#7AC4A4]">¥{fmt(bs.equity)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#22313A] bg-[#121B21] p-3.5 space-y-1.5">
            <div className="font-semibold text-[#9ED4BD]">3. 现金流量表 (Cash Flow)</div>
            <div className="flex justify-between"><span>经营现金流入</span><span className="text-[#7AC4A4]">+¥{fmt(cf.operatingInflow)}</span></div>
            <div className="flex justify-between"><span>经营现金流出</span><span className="text-[#E08E6D]">-¥{fmt(cf.operatingOutflow)}</span></div>
            <div className="flex justify-between"><span>筹资净额</span><span>¥{fmt(cf.financingNet)}</span></div>
            <div className="flex justify-between border-t border-[#22313A] pt-1 font-semibold">
              <span>期末现金</span><span className="text-white">¥{fmt(cf.endingCash)}</span>
            </div>
          </div>
        </div>

        <div className="max-h-44 overflow-y-auto rounded-xl border border-[#22313A] bg-[#0D1418] p-2.5 space-y-1">
          <div className="font-semibold text-[#889D94] mb-1">逐笔财务流水账本（最近 20 笔）</div>
          {bundle.transactions.slice(-20).reverse().map((tx) => (
            <div key={tx.id} className="flex justify-between border-b border-[#18242B] py-1 text-[11px] tabular-nums">
              <span className="truncate">[{tx.dateStr}] {tx.note} ({tx.source} → {tx.destination})</span>
              <span className={tx.amount >= 0 ? 'text-[#7AC4A4]' : 'text-[#E08E6D]'}>{tx.amount >= 0 ? `+¥${fmt(tx.amount)}` : `-¥${fmt(Math.abs(tx.amount))}`}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (dept === 'academy' && renderAcademy) {
    return <>{renderAcademy()}</>;
  }

  /* ==================== 7. 决策回放 ==================== */
  return (
    <div className="space-y-2 text-xs">
      <div className="font-semibold text-[#9ED4BD]">企业关键决策与运营回放</div>
      {bundle.decisionLogs.slice(0, 30).map((l) => (
        <div key={l.id} className="rounded-lg border border-[#22313A] bg-[#121B21] p-2.5">
          <span className="font-mono text-[#6BA58E] mr-2">[{l.dateStr}]</span>
          <span className="rounded bg-[#1B2B25] px-1.5 py-0.5 text-[10px] text-[#9ED4BD] mr-2">{l.department}</span>
          <span className="text-white">{l.action}</span> — <span className="text-[#889D94]">{l.impact}</span>
        </div>
      ))}
    </div>
  );
}
