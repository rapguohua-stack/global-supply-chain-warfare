'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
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

const TERM_LABELS: Record<string, string> = {
  prepay_100: '100% 现款预付',
  prepay_50: '50% 预付定金',
  prepay_30: '30% 预付定金',
  net_30: 'Net 30 月结',
};

const FORM_LABELS: Record<string, string> = {
  raw_material: '原材料',
  wip: '在制品',
  finished_goods: '成品',
};

const STATUS_LABELS: Record<string, string> = {
  available: '可用',
  allocated: '已分配',
  in_transit: '在途',
  frozen: '冻结',
  defective: '不良品',
};

function AssetDonutChart({
  cash,
  rawVal,
  fgVal,
  ar,
}: {
  cash: number;
  rawVal: number;
  fgVal: number;
  ar: number;
}) {
  const segments = [
    { label: '可用现金', value: Math.max(0, cash), color: '#F59E0B' },
    { label: '成品库存', value: Math.max(0, fgVal), color: '#38BDF8' },
    { label: 'BOM 原料', value: Math.max(0, rawVal), color: '#10B981' },
    { label: '应收账款', value: Math.max(0, ar), color: '#A855F7' },
  ];
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = 44;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-5 rounded-xl border border-slate-800 border-t-2 border-t-cyan-400/50 bg-[#0E1726]/90 p-4">
      <svg width="116" height="116" viewBox="0 0 116 116" className="shrink-0">
        <circle cx="58" cy="58" r={r} fill="none" stroke="#1E293B" strokeWidth="14" />
        {segments.map((seg) => {
          const len = (seg.value / total) * c;
          const el = (
            <circle
              key={seg.label}
              cx="58"
              cy="58"
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth="14"
              strokeDasharray={`${len} ${c}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 58 58)"
            />
          );
          offset += len;
          return el;
        })}
        <text x="58" y="55" textAnchor="middle" className="fill-slate-400 text-[10px]">
          总资产结构
        </text>
        <text x="58" y="70" textAnchor="middle" className="fill-white font-mono text-[11px] font-bold">
          ¥{Math.round(total / 10000)}万
        </text>
      </svg>
      <div className="grid flex-1 grid-cols-2 gap-2 text-xs">
        {segments.map((s) => (
          <div key={s.label} className="rounded-lg bg-[#08101C] px-2.5 py-2">
            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              <span>{s.label}</span>
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
              ¥{fmt(s.value)} ({Math.round((s.value / total) * 100)}%)
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FinanceBarChart({
  revenue,
  cogs,
  freight,
  fixed,
  netProfit,
}: {
  revenue: number;
  cogs: number;
  freight: number;
  fixed: number;
  netProfit: number;
}) {
  const bars = [
    { label: '营业收入', value: revenue, color: '#10B981' },
    { label: '销售成本', value: cogs, color: '#38BDF8' },
    { label: '物流关税', value: freight, color: '#F59E0B' },
    { label: '薪租利息', value: fixed, color: '#EF4444' },
    { label: '净利润', value: Math.max(0, netProfit), color: netProfit >= 0 ? '#34D399' : '#EF4444' },
  ];
  const maxVal = Math.max(1000, ...bars.map((b) => Math.abs(b.value)));

  return (
    <div className="rounded-xl border border-slate-800 border-t-2 border-t-emerald-400/50 bg-[#0E1726]/90 p-4">
      <div className="mb-3 text-sm font-bold text-white">营收 vs 成本结构可视化对比</div>
      <div className="grid grid-cols-5 items-end gap-3 h-28 pt-2">
        {bars.map((b) => {
          const pct = Math.max(6, Math.round((Math.abs(b.value) / maxVal) * 100));
          return (
            <div key={b.label} className="flex h-full flex-col items-center justify-end gap-1">
              <span className="font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                ¥{Math.round(b.value / 1000)}k
              </span>
              <div className="w-full max-w-[44px] rounded-t-md transition-all" style={{ height: `${pct}%`, backgroundColor: b.color }} />
              <span className="text-[11px] text-slate-400">{b.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DirectorCardRow({
  avatar,
  name,
  role,
  advice,
  safeLabel,
  safeDesc,
  onSafe,
  safeDisabled,
  aggrLabel,
  aggrDesc,
  onAggr,
  aggrDisabled,
  customLabel = '自定义微调参数',
}: {
  avatar: string;
  name: string;
  role: string;
  advice: string;
  safeLabel: string;
  safeDesc: string;
  onSafe: () => void;
  safeDisabled?: boolean;
  aggrLabel: string;
  aggrDesc: string;
  onAggr: () => void;
  aggrDisabled?: boolean;
  customLabel?: string;
}) {
  return (
    <div className="rounded-xl border border-cyan-400/30 border-t-2 border-t-amber-400/70 bg-[#0E1726]/95 p-4 space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-br from-amber-500/25 to-cyan-500/20 text-base font-extrabold text-amber-300">
          {avatar}
        </div>
        <div>
          <div className="text-xs font-bold text-cyan-300">{role} · {name}</div>
          <div className="text-sm font-medium text-white">“{advice}”</div>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <button
          type="button"
          disabled={safeDisabled}
          onClick={onSafe}
          className="rounded-xl border border-emerald-400/40 bg-emerald-950/35 p-3 text-left transition hover:bg-emerald-950/60 disabled:opacity-40"
        >
          <div className="text-xs font-extrabold text-emerald-300">★ 省心推荐方案</div>
          <div className="mt-0.5 text-sm font-bold text-white">{safeLabel}</div>
          <div className="mt-1 text-[11px] text-slate-300">{safeDesc}</div>
        </button>

        <button
          type="button"
          disabled={aggrDisabled}
          onClick={onAggr}
          className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 text-left transition hover:bg-amber-950/55 disabled:opacity-40"
        >
          <div className="text-xs font-extrabold text-amber-300">⚡ 激进博弈方案</div>
          <div className="mt-0.5 text-sm font-bold text-white">{aggrLabel}</div>
          <div className="mt-1 text-[11px] text-slate-300">{aggrDesc}</div>
        </button>

        <div className="flex flex-col justify-center rounded-xl border border-slate-700 bg-[#08101C] p-3">
          <div className="text-xs font-bold text-cyan-300">⚙ 自定义微调</div>
          <div className="mt-0.5 text-xs text-slate-400">{customLabel}（下方表单可精细调节）</div>
        </div>
      </div>
    </div>
  );
}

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
  const [surveyMode, setSurveyMode] = useState<'paid' | 'staff' | null>(null);
  const [surveyProd, setSurveyProd] = useState(bundle.products[0]?.id ?? 'prod_cup');

  const [poSupId, setPoSupId] = useState(bundle.suppliers[0]?.id ?? 'sup_dongguan');
  const [poType, setPoType] = useState<'finished' | 'raw_material'>('finished');
  const [poMatName, setPoMatName] = useState(bundle.products[0]?.bom[0]?.materialName ?? '304不锈钢杯身');
  const [poQty, setPoQty] = useState(500);
  const [negMsg, setNegMsg] = useState('');

  const [prodQty, setProdQty] = useState(1000);

  const [shipQty, setShipQty] = useState(500);
  const [shipMode, setShipMode] = useState<ShippingMode>('FCL_20GP');
  const [useRebate, setUseRebate] = useState(true);
  const [fileIsf, setFileIsf] = useState(true);

  const [priceMult, setPriceMult] = useState<number>(1.0);
  const [salesMsg, setSalesMsg] = useState('');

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

  /* ==================== 1. 首月董事会商业调查与战略目标 ==================== */
  if (dept === 'overview') {
    return (
      <div className="space-y-4 text-sm">
        {!bundle.company.boardSurveyDone ? (
          <div className="rounded-xl border border-amber-400/40 bg-[#0E1726]/95 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-amber-300">首月强制任务：董事会商业调查</span>
              <span className="rounded bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">完成调查后解锁采购与生产</span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              董事会规定：必须先调查市场需求、竞品数量、采购成本、目标售价、合规要求（<JargonTerm term="301" />/<JargonTerm term="232" />）、物流与售后风险，才允许敲定主营产品。
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSurveyMode('paid')}
                className={`rounded-xl border p-4 text-left transition ${
                  surveyMode === 'paid' ? 'border-cyan-400 bg-cyan-950/40' : 'border-slate-700 bg-[#08101C] hover:border-slate-500'
                }`}
              >
                <div className="font-bold text-white">方案 A：花 ¥45,000 购买第三方精准报告</div>
                <div className="mt-1 text-xs text-slate-400">覆盖市场调研/供应商背调/合规检测/物流报价，误差 0%。</div>
              </button>
              <button
                type="button"
                onClick={() => setSurveyMode('staff')}
                className={`rounded-xl border p-4 text-left transition ${
                  surveyMode === 'staff' ? 'border-cyan-400 bg-cyan-950/40' : 'border-slate-700 bg-[#08101C] hover:border-slate-500'
                }`}
              >
                <div className="font-bold text-white">方案 B：派员工自行收集 (¥0 · 耗时+3天)</div>
                <div className="mt-1 text-xs text-slate-400">省钱，但数据存在 ±18% 误差区间且消耗员工精力。</div>
              </button>
            </div>
            {surveyMode && (
              <div className="space-y-3 rounded-xl border border-slate-700 bg-[#08101C] p-4">
                <div className="font-semibold text-emerald-300">
                  {surveyMode === 'paid'
                    ? '精准调研结论：北美保温杯需求旺盛（均价 ¥198，采购 ¥32，FDA 必查），户外音箱利润更高但需 FCC+UN38.3。'
                    : '员工估算结论：市场均价约 ¥170~¥230，采购成本约 ¥28~¥40（存在 ±18% 误差）。'}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={surveyProd}
                    onChange={(e) => setSurveyProd(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#0E1726] px-3 py-2 text-sm text-white"
                  >
                    {bundle.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (基准成本 ¥{p.baseCost} / 市场价 ¥{p.marketPrice})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = bundle.products.find((p) => p.id === surveyProd);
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
                      next = logAction(next, '董事会', '完成商业调查并敲定主营产品', chosen?.name ?? '主营产品');
                      playWarSound('stamp');
                      onCommit(next);
                    }}
                    className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
                  >
                    敲定主营产品并开启经营
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-emerald-400/60 bg-[#0E1726]/90 p-4">
            <span>
              当前主营战略产品：<strong className="text-cyan-300">{curProd?.name}</strong>（建议零售价 ¥{curProd?.marketPrice}）
            </span>
            <span className="rounded bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">首月调研已完成</span>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="font-bold text-cyan-300">主营 SKU 利润率与库存状态卡</div>
          <div className="grid gap-3 sm:grid-cols-2">
            {bundle.products.map((p) => {
              const marginPct = Math.max(0, Math.min(95, Math.round(((p.marketPrice - p.baseCost) / Math.max(1, p.marketPrice)) * 100)));
              const cnQty = bundle.inventory.filter((i) => i.productId === p.id && i.warehouseId === 'wh_cn' && i.form === 'finished_goods').reduce((a, i) => a + i.qty, 0);
              const osQty = bundle.inventory.filter((i) => i.productId === p.id && i.warehouseId !== 'wh_cn' && i.form === 'finished_goods').reduce((a, i) => a + i.qty, 0);
              const isSelected = p.id === curProd?.id;
              return (
                <div key={p.id} className={`rounded-xl border p-4 space-y-2.5 ${isSelected ? 'border-cyan-400/60 bg-cyan-950/20' : 'border-slate-800 bg-[#0E1726]/90'}`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                        <Factory className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-bold text-white">{p.name}</div>
                        <div className="text-xs text-slate-400">{p.category} · 认证 {p.requiredCerts.join('/')}</div>
                      </div>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${osQty > 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                      {osQty > 0 ? '● 海外在售' : '○ 海外待补货'}
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">预估毛利率</span>
                      <span className="font-mono font-bold text-emerald-400">{marginPct}% (成本 ¥{p.baseCost} → 售价 ¥{p.marketPrice})</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#070D14]">
                      <div className="h-full bg-emerald-400" style={{ width: `${marginPct}%` }} />
                    </div>
                  </div>
                  <div className="flex justify-between font-mono text-xs text-slate-300">
                    <span>华南仓：{cnQty} 件</span>
                    <span>海外仓：{osQty} 件</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="font-bold text-amber-300">36 个月 · 六大董事会战略目标</div>
          <div className="grid gap-3 sm:grid-cols-2">
            {bundle.company.objectives.map((o) => {
              const curVal = o.unit.includes('现金') ? bundle.company.cash : bundle.company.totalRevenue;
              const pct = Math.max(0, Math.min(100, Math.round((curVal / o.targetValue) * 100)));
              const achieved = curVal >= o.targetValue;
              return (
                <div key={o.id} className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-3.5 space-y-2">
                  <div className="flex justify-between font-semibold text-white">
                    <span>{o.title}</span>
                    <span className={`font-mono ${achieved ? 'text-emerald-400' : 'text-cyan-300'}`}>{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#070D14]">
                    <div className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== 2. 采购中心（成品 + BOM原材料 + 6项谈判 + PO台账） ==================== */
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
        setNegMsg('请先在【首月商业调查与目标】完成董事会调查并选定主营产品！');
        return;
      }
      const unitP = poType === 'raw_material' ? Math.max(2, Math.round(sup.unitPrice * 0.25)) : sup.unitPrice;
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
      next = logAction(next, '采购中心', `下达 ${poId}`, `${poType === 'raw_material' ? poMatName : curProd.name} × ${poQty} · 实付首款 ¥${fmt(paid)}`);
      playWarSound('stamp');
      setNegMsg(`已成功下达 ${poId}，预计第 ${day + sup.leadTimeDays} 天交付入库。`);
      onCommit(next);
    };

    const quickOrder = (qty: number, tryNet30: boolean) => {
      if (!bundle.company.boardSurveyDone) {
        setNegMsg('请先完成【首月商业调查与目标】再下采购单！');
        return;
      }
      const nextSup = tryNet30 ? { ...sup, paymentTerms: 'net_30' as const } : sup;
      const total = qty * nextSup.unitPrice;
      const ratio = nextSup.paymentTerms === 'prepay_100' ? 1 : nextSup.paymentTerms === 'prepay_50' ? 0.5 : nextSup.paymentTerms === 'prepay_30' ? 0.3 : 0;
      const paid = Math.round(total * ratio);
      let next = paid > 0
        ? recordFinancialTx(bundle, {
            type: 'procurement_prepay',
            source: '企业银行账户',
            destination: nextSup.name,
            amount: -paid,
            isCash: true,
            note: `总监一键采购 PO (${curProd.name} × ${qty})`,
          })
        : bundle;
      const poId = `PO-${day}-${next.purchaseOrders.length + 1}`;
      next = {
        ...next,
        suppliers: next.suppliers.map((s) => (s.id === nextSup.id ? nextSup : s)),
        purchaseOrders: [
          {
            id: poId,
            saveId: next.save.id,
            supplierId: nextSup.id,
            supplierName: nextSup.name,
            productId: curProd.id,
            productName: curProd.name,
            itemType: 'finished',
            qty,
            unitPrice: nextSup.unitPrice,
            totalAmount: total,
            paidAmount: paid,
            unpaidAmount: total - paid,
            paymentTerms: nextSup.paymentTerms,
            orderDay: day,
            dueDay: day + nextSup.leadTimeDays,
            status: 'ordered',
          },
          ...next.purchaseOrders,
        ],
      };
      next = logAction(next, '采购中心', `总监一键下单 ${poId}`, `${curProd.name} × ${qty} · 首付 ¥${fmt(paid)}`);
      playWarSound('stamp');
      setNegMsg(`已一键执行：${poId}（${qty}件，第 ${day + nextSup.leadTimeDays} 天入库）。`);
      onCommit(next);
    };

    return (
      <div className="space-y-4 text-sm">
        <DirectorCardRow
          avatar="王"
          name="采购总监 · 老王"
          role="采购中心"
          advice={`当前 ${sup.name} 单价 ¥${sup.unitPrice}/件，建议先锁 500 件短单试水，或直接谈 Net 30 锁 1,000 件。`}
          safeLabel="一键下 500 件成品短单"
          safeDesc={`按当前账期锁货，预计第 ${day + sup.leadTimeDays} 天交付`}
          onSafe={() => quickOrder(500, false)}
          aggrLabel="谈 Net 30 + 下 1,000 件"
          aggrDesc="零预付款压资金，1,000 件大单冲量"
          onAggr={() => quickOrder(1000, true)}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {bundle.suppliers.map((s) => (
            <div
              key={s.id}
              className={`rounded-xl border p-4 transition ${
                s.id === sup.id ? 'border-cyan-400 bg-cyan-950/25' : 'border-slate-800 bg-[#0E1726]/90'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-white">
                <span>{s.name}</span>
                <span className="font-mono text-lg text-emerald-400">¥{s.unitPrice}/件</span>
              </div>
              <div className="mt-1.5 text-xs text-slate-300">
                <JargonTerm term="MOQ" /> {s.moq} · 交期 {s.leadTimeDays}天 · 不良率 {(s.defectRate * 100).toFixed(1)}% · {TERM_LABELS[s.paymentTerms] ?? s.paymentTerms} · 可靠度 {s.reliability}%
              </div>
              <button
                type="button"
                onClick={() => setPoSupId(s.id)}
                className={`mt-2.5 rounded px-3 py-1 text-xs font-semibold ${
                  s.id === sup.id ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {s.id === sup.id ? '✓ 当前合作工厂' : '选中该供应商'}
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-800 border-t-2 border-t-amber-400/50 bg-[#0E1726]/90 p-4 space-y-3">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <Handshake className="h-4 w-4" /> 供应商 6 项谈判博弈 ({sup.name})
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ['cut5', '要求降价 5%'],
              ['moq_disc', '提高 MOQ 换 92 折'],
              ['net30', '争取 Net 30 账期'],
              ['prepay50', '协商 50% 预付款'],
              ['rush', '要求优先排产 (-3天)'],
              ['annual', '签订年度框架协议'],
            ].map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => negotiate(k)}
                className="rounded-lg border border-cyan-400/25 bg-[#08101C] px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-950/50"
              >
                {l}
              </button>
            ))}
          </div>
          {negMsg && <div className="rounded-lg bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300">{negMsg}</div>}
        </div>

        <div className="rounded-xl border border-slate-800 border-t-2 border-t-cyan-400/50 bg-[#0E1726]/90 p-4 space-y-3">
          <div className="font-bold text-white">下达正式采购订单 (PO)</div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPoType('finished')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                poType === 'finished' ? 'bg-cyan-500 text-slate-950' : 'border border-slate-700 bg-[#08101C] text-slate-300'
              }`}
            >
              采购成品 ({curProd.name})
            </button>
            <button
              type="button"
              onClick={() => setPoType('raw_material')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                poType === 'raw_material' ? 'bg-amber-400 text-slate-950' : 'border border-slate-700 bg-[#08101C] text-slate-300'
              }`}
            >
              采购 BOM 原材料（用于自产）
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {poType === 'raw_material' && (
              <select
                value={poMatName}
                onChange={(e) => setPoMatName(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#08101C] px-3 py-2 text-sm text-white"
              >
                {curProd.bom.map((b) => (
                  <option key={b.materialName} value={b.materialName}>
                    {b.materialName} (单耗 {b.qtyPerUnit})
                  </option>
                ))}
              </select>
            )}
            <input
              type="number"
              step={100}
              min={100}
              value={poQty}
              onChange={(e) => setPoQty(Number(e.target.value) || 500)}
              className="w-32 rounded-lg border border-slate-700 bg-[#08101C] px-3 py-2 font-mono text-white"
            />
            <button
              type="button"
              onClick={placePo}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="mr-1 inline h-4 w-4" /> 正式下单 PO
            </button>
          </div>
        </div>

        {/* 在途 PO 追踪台账 */}
        <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-4">
          <div className="mb-2 font-bold text-cyan-300">采购订单 PO 追踪台账 ({bundle.purchaseOrders.length})</div>
          {bundle.purchaseOrders.length === 0 ? (
            <div className="text-xs text-slate-400">暂无采购订单记录。</div>
          ) : (
            <div className="space-y-1.5 text-xs">
              {bundle.purchaseOrders.slice(0, 10).map((po) => (
                <div key={po.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#08101C] px-3 py-2">
                  <div>
                    <span className="mr-2 font-mono font-bold text-cyan-300">{po.id}</span>
                    <span className="text-white">{po.materialName ?? po.productName} × {po.qty}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-slate-400">第 {po.dueDay} 天到货</span>
                    <span className={po.status === 'delivered' ? 'text-emerald-400' : 'text-amber-300'}>
                      {po.status === 'delivered' ? '已入库' : po.status === 'cancelled' ? '已取消' : '在途生产中'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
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
      const nextInv = bundle.inventory.map((i) => ({ ...i }));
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

    const buyMissingBom = () => {
      if (!bundle.company.boardSurveyDone) return;
      const missing = bomStatus.filter((b) => !b.ok);
      if (missing.length === 0) return;
      const sup = bundle.suppliers[0];
      const unitP = Math.max(2, Math.round(sup.unitPrice * 0.25));
      let next = bundle;
      const newPos = [...bundle.purchaseOrders];
      for (const m of missing) {
        const buyQty = m.need - m.have;
        const total = buyQty * unitP;
        next = recordFinancialTx(next, {
          type: 'procurement_prepay',
          source: '企业银行账户',
          destination: sup.name,
          amount: -total,
          isCash: true,
          note: `一键补齐 BOM 原料：${m.materialName} × ${buyQty}`,
        });
        newPos.unshift({
          id: `PO-${day}-${newPos.length + 1}`,
          saveId: next.save.id,
          supplierId: sup.id,
          supplierName: sup.name,
          productId: curProd.id,
          productName: curProd.name,
          itemType: 'raw_material',
          materialName: m.materialName,
          qty: buyQty,
          unitPrice: unitP,
          totalAmount: total,
          paidAmount: total,
          unpaidAmount: 0,
          paymentTerms: 'prepay_100',
          orderDay: day,
          dueDay: day + sup.leadTimeDays,
          status: 'ordered',
        });
      }
      next = { ...next, purchaseOrders: newPos };
      next = logAction(next, '生产与MRP', '一键采购齐套 BOM 缺料', `已补齐 ${missing.length} 项原材料订单`);
      playWarSound('stamp');
      onCommit(next);
    };

    return (
      <div className="space-y-4 text-sm">
        <DirectorCardRow
          avatar="陈"
          name="生产总监 · 陈工"
          role="生产与 MRP"
          advice={allBomOk ? `当前 BOM 原料已齐套，可随时开产 ${prodQty} 件！` : `当前缺少 ${bomStatus.filter((b) => !b.ok).length} 项 BOM 原料，可直接点右侧一键下单补齐。`}
          safeLabel="一键下单补齐缺料 BOM"
          safeDesc="自动按缺口数量采购全套原材料"
          safeDisabled={allBomOk || !bundle.company.boardSurveyDone}
          onSafe={buyMissingBom}
          aggrLabel={`立即开工生产 ${prodQty} 件`}
          aggrDesc="扣减 BOM 原料，5 天后进入 AQL 质检"
          aggrDisabled={!allBomOk}
          onAggr={startProduction}
        />
        <div className="rounded-xl border border-slate-800 border-t-2 border-t-cyan-400/50 bg-[#0E1726]/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold text-cyan-300">
              <Factory className="h-4 w-4" /> <JargonTerm term="BOM" /> 物料齐套校验 & <JargonTerm term="MRP" /> 排产
            </span>
            <input
              type="number"
              step={100}
              value={prodQty}
              onChange={(e) => setProdQty(Math.max(100, Number(e.target.value) || 100))}
              className="w-32 rounded-lg border border-slate-700 bg-[#08101C] px-3 py-1.5 font-mono text-white"
            />
          </div>
          <div className="space-y-2">
            {bomStatus.map((b) => (
              <div key={b.materialName} className="flex items-center justify-between rounded-lg bg-[#08101C] px-3.5 py-2.5">
                <span className="text-slate-200">{b.materialName} (单耗 {b.qtyPerUnit})</span>
                <span className={`font-mono font-bold ${b.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                  库存 {b.have} / 需 {b.need} {b.ok ? '✓ 齐套' : '✗ 缺料'}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={!allBomOk}
            onClick={startProduction}
            className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400"
          >
            {allBomOk ? `BOM 齐套通过，立即下达生产 ${prodQty} 件` : 'BOM 原料短缺：请先切到【采购中心】点击「采购 BOM 原材料」'}
          </button>
        </div>

        <div className="space-y-2">
          <div className="font-bold text-cyan-300">生产工单与 AQL 质量检验 ({bundle.productionOrders.length})</div>
          {bundle.productionOrders.map((po) => (
            <div key={po.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0E1726]/90 p-3.5">
              <div>
                <span className="mr-2 font-mono font-bold text-cyan-300">{po.id}</span>
                <span className="text-white">{po.productName} × {po.qty} (不良 {po.defectCount} 件)</span>
              </div>
              {po.status === 'qc_pending' ? (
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
                      productionOrders: bundle.productionOrders.map((x) => (x.id === po.id ? { ...x, status: 'completed', aqlStatus: 'passed' } : x)),
                    });
                  }}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  AQL 放行入成品库
                </button>
              ) : (
                <span className="text-xs text-slate-400">{po.status === 'producing' ? `生产中 (第${po.endDay}天完工)` : '已完工入库'}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ==================== 4. 库存中心（3形态×5状态 + SVG资产环形图） ==================== */
  if (dept === 'inventory') {
    const bs = computeBalanceSheet(bundle);
    const rawVal = bundle.inventory.filter((i) => i.form === 'raw_material').reduce((a, i) => a + i.qty * i.unitCost, 0);
    const fgVal = bundle.inventory.filter((i) => i.form === 'finished_goods').reduce((a, i) => a + i.qty * i.unitCost, 0);
    const totalVal = bundle.inventory.reduce((a, i) => a + i.qty * i.unitCost, 0);
    const totalUnits = bundle.inventory.reduce((a, i) => a + i.qty, 0);
    const rop = 450;
    const eoq = Math.round(Math.sqrt((2 * 18000 * 600) / 8));

    return (
      <div className="space-y-4 text-sm">
        <AssetDonutChart cash={bundle.company.cash} rawVal={rawVal} fgVal={fgVal} ar={bs.accountsReceivable} />

        <div className="grid grid-cols-4 gap-3 tabular-nums">
          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-3.5">
            <div className="text-xs text-slate-400">库存总件数</div>
            <div className="mt-1 font-mono text-xl font-bold text-white">{fmt(totalUnits)}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-3.5">
            <div className="text-xs text-slate-400">库存资产估值</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400">¥{fmt(totalVal)}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-3.5">
            <div className="text-xs text-slate-400">建议 <JargonTerm term="ROP" /></div>
            <div className="mt-1 font-mono text-xl font-bold text-cyan-300">{rop} 件</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-3.5">
            <div className="text-xs text-slate-400">经济批量 <JargonTerm term="EOQ" /></div>
            <div className="mt-1 font-mono text-xl font-bold text-amber-300">{eoq} 件</div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1320] text-slate-400">
              <tr>
                <th className="p-3">品名</th>
                <th>仓库</th>
                <th>形态</th>
                <th>状态</th>
                <th>数量</th>
                <th>单位成本</th>
                <th>库龄</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-[#0E1726]">
              {bundle.inventory.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-3 font-semibold text-white">{inv.name}</td>
                  <td>{inv.warehouseId === 'wh_cn' ? '华南前置仓' : '美西海外仓'}</td>
                  <td>{FORM_LABELS[inv.form] ?? inv.form}</td>
                  <td className={inv.status === 'available' ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                    {STATUS_LABELS[inv.status] ?? inv.status}
                  </td>
                  <td className="font-mono tabular-nums">{fmt(inv.qty)}</td>
                  <td className="font-mono tabular-nums">¥{inv.unitCost}</td>
                  <td className={`font-mono ${inv.agedDays >= 180 ? 'text-red-400' : 'text-slate-300'}`}>{inv.agedDays}天</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* ==================== 5. 国际物流中心（9 节点 + 零库存拦截） ==================== */
  if (dept === 'logistics') {
    const cnStock = bundle.inventory.find(
      (i) => i.warehouseId === 'wh_cn' && i.form === 'finished_goods' && i.status === 'available' && i.qty > 0
    );
    const quoteRates: Record<ShippingMode, { label: string; unitFee: number }> = {
      FCL_20GP: { label: '海运整柜 20GP', unitFee: 9 },
      FCL_40HQ: { label: '海运高柜 40HQ', unitFee: 7.5 },
      LCL: { label: '海运拼箱 LCL', unitFee: 11.5 },
      AIR: { label: '国际空运专线', unitFee: 28 },
      EXPRESS: { label: '国际快递 DHL/UPS', unitFee: 42 },
    };
    const estFreight = Math.round(shipQty * quoteRates[shipMode].unitFee * bundle.market.oceanFreightIndex);
    const canBook = Boolean(cnStock && cnStock.qty >= shipQty);

    const bookShipment = () => {
      if (!canBook || !cnStock) return;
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

    const quickShip = (mode: ShippingMode) => {
      if (!cnStock || cnStock.qty < 100) return;
      const qty = Math.min(500, cnStock.qty);
      const fee = Math.round(qty * quoteRates[mode].unitFee * bundle.market.oceanFreightIndex);
      let next = recordFinancialTx(bundle, {
        type: 'freight_cost',
        source: '企业银行账户',
        destination: '国际货代与船司',
        amount: -fee,
        isCash: true,
        note: `总监一键订舱 (${quoteRates[mode].label} × ${qty})`,
      });
      next = {
        ...next,
        inventory: next.inventory.map((i) => (i.id === cnStock.id ? { ...i, qty: i.qty - qty } : i)),
        shipments: [
          {
            id: `SH-${day}-${next.shipments.length + 1}`,
            saveId: next.save.id,
            productId: cnStock.productId,
            productName: cnStock.name,
            qty,
            unitCost: cnStock.unitCost,
            mode,
            originPortId: 'port_yt',
            destPortId: 'port_la',
            currentNode: 0,
            nodeDaysLeft: 1,
            stamps: [{ nodeIndex: 0, name: LOGISTICS_NODE_NAMES[0], enteredDay: day }],
            freightCost: fee,
            exportTaxRebatePending: Math.round(qty * cnStock.unitCost * 0.13),
            isfFiled: true,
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
      next = logAction(next, '国际物流', `总监一键订舱 ${mode}`, `${cnStock.name} × ${qty} · 运费 ¥${fmt(fee)}`);
      playWarSound('horn');
      onCommit(next);
    };

    return (
      <div className="space-y-4 text-sm">
        <DirectorCardRow
          avatar="林"
          name="物流总监 · 林姐"
          role="9节点国际物流"
          advice={`华南仓现存成品 ${cnStock?.qty ?? 0} 件；已默认帮您勾选 13% 出口退税与美线 ISF 申报防罚款。`}
          safeLabel="海运 20GP 整柜直发"
          safeDesc="运费最省，自动含 13% 退税 + ISF 申报"
          safeDisabled={!cnStock || cnStock.qty < 100}
          onSafe={() => quickShip('FCL_20GP')}
          aggrLabel="国际空运专线极速补货"
          aggrDesc="高运费抢时效，紧急防海外仓断货"
          aggrDisabled={!cnStock || cnStock.qty < 100}
          onAggr={() => quickShip('AIR')}
        />
        <div className="rounded-xl border border-slate-800 border-t-2 border-t-cyan-400/50 bg-[#0E1726]/90 p-4 space-y-3">
          <div className="flex items-center justify-between font-bold text-cyan-300">
            <span className="flex items-center gap-2"><Ship className="h-4 w-4" /> 发起 9 节点国际订舱</span>
            <span className="font-mono text-white">华南成品可发：{cnStock?.qty ?? 0} 件</span>
          </div>

          {!canBook && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>华南前置仓可用成品不足（当前 {cnStock?.qty ?? 0} 件），请先到【采购中心】采购成品或完成生产入库。</span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={shipMode}
              onChange={(e) => setShipMode(e.target.value as ShippingMode)}
              className="rounded-lg border border-slate-700 bg-[#08101C] px-3 py-2 text-white"
            >
              {Object.entries(quoteRates).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} (¥{v.unitFee}/件)
                </option>
              ))}
            </select>
            <input
              type="number"
              step={100}
              value={shipQty}
              onChange={(e) => setShipQty(Math.max(50, Number(e.target.value) || 50))}
              className="rounded-lg border border-slate-700 bg-[#08101C] px-3 py-2 font-mono text-white"
            />
            <div className="flex items-center font-mono text-base font-bold text-emerald-400 tabular-nums">
              预估运费：¥{fmt(estFreight)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={useRebate} onChange={(e) => setUseRebate(e.target.checked)} className="accent-cyan-400" />
              <span>正规报关享受 <JargonTerm term="13%出口退税" /></span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={fileIsf} onChange={(e) => setFileIsf(e.target.checked)} className="accent-cyan-400" />
              <span>按时申报美线 <JargonTerm term="ISF" /> (防 ¥35,000 罚款)</span>
            </label>
          </div>

          <button
            type="button"
            disabled={!canBook}
            onClick={bookShipment}
            className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-400"
          >
            <Plane className="mr-1.5 inline h-4 w-4" /> {canBook ? '确认订舱起运' : '库存不足 · 禁止订舱'}
          </button>
        </div>

        <div className="space-y-2.5">
          {bundle.shipments.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-4 space-y-2.5">
              <div className="flex justify-between font-bold text-white">
                <span>{s.id} · {s.productName} × {s.qty} ({s.mode})</span>
                <span className="text-cyan-300">{s.status === 'arrived_warehouse' ? '已入海外仓' : LOGISTICS_NODE_NAMES[s.currentNode]}</span>
              </div>
              <div className="grid grid-cols-9 gap-1 text-center text-[10px]">
                {LOGISTICS_NODE_NAMES.map((name, idx) => (
                  <div
                    key={name}
                    className={`rounded px-1 py-1.5 font-medium ${
                      idx <= s.currentNode ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/30' : 'bg-[#08101C] text-slate-500'
                    }`}
                  >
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

  /* ==================== 6. 销售与客户订单（独立完整业务面板） ==================== */
  if (dept === 'sales') {
    const overseasStock = bundle.inventory.find(
      (i) => i.warehouseId !== 'wh_cn' && i.form === 'finished_goods' && i.status === 'available' && i.qty > 0
    );

    const fulfillOrder = (orderId: string) => {
      const ord = bundle.customerOrders.find((o) => o.id === orderId);
      if (!ord || !overseasStock || overseasStock.qty < ord.qty) {
        setSalesMsg('海外仓可用成品库存不足，请先通过国际物流补货！');
        return;
      }
      const cogs = Math.round(ord.qty * overseasStock.unitCost);
      let next = recordFinancialTx(bundle, {
        type: 'cogs_settlement',
        source: '海外仓库存资产',
        destination: '主营业务成本 COGS',
        amount: -cogs,
        isCash: false,
        note: `履约 ${ord.id} 结转 COGS (${ord.qty}件)`,
      });
      next = {
        ...next,
        inventory: next.inventory.map((i) => (i.id === overseasStock.id ? { ...i, qty: i.qty - ord.qty } : i)),
        customerOrders: next.customerOrders.map((o) =>
          o.id === ord.id ? { ...o, status: 'fulfilled_ar' } : o
        ),
        company: {
          ...next.company,
          totalRevenue: next.company.totalRevenue + ord.totalAmount,
        },
      };
      next = logAction(next, '销售中心', `履约发货 ${ord.id}`, `确认营收 ¥${fmt(ord.totalAmount)}，结转 COGS ¥${fmt(cogs)}`);
      playWarSound('coin');
      setSalesMsg(`订单 ${ord.id} 已从海外仓发出，预计第 ${ord.arDueDay} 天收回账款 ¥${fmt(ord.totalAmount)}。`);
      onCommit(next);
    };

    const applyPriceStrategy = (mult: number) => {
      setPriceMult(mult);
      const nextPrice = Math.round(curProd.baseCost * 6.2 * mult);
      onCommit({
        ...bundle,
        products: bundle.products.map((p) => (p.id === curProd.id ? { ...p, marketPrice: nextPrice } : p)),
      });
      setSalesMsg(`已调整 ${curProd.name} 渠道零售定价为 ¥${nextPrice}（${mult === 0.9 ? '低价抢量' : mult === 1.15 ? '品牌溢价' : '均衡定价'}）。`);
    };

    return (
      <div className="space-y-4 text-sm">
        <div className="rounded-xl border border-slate-800 border-t-2 border-t-emerald-400/50 bg-[#0E1726]/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold text-emerald-300">
              <TrendingUp className="h-4 w-4" /> 渠道定价与竞争策略 ({curProd.name})
            </span>
            <span className="font-mono text-base font-bold text-white">当前售价：¥{curProd.marketPrice}</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { m: 0.9, label: '0.90× 渗透抢份额', desc: '对抗低价竞品' },
              { m: 1.0, label: '1.00× 市场均衡价', desc: '稳定毛利与周转' },
              { m: 1.15, label: '1.15× 品牌高溢价', desc: '适合高声望/私模' },
            ].map((opt) => (
              <button
                key={opt.m}
                type="button"
                onClick={() => applyPriceStrategy(opt.m)}
                className={`rounded-lg border p-2.5 text-left ${
                  priceMult === opt.m ? 'border-emerald-400 bg-emerald-950/30 text-white' : 'border-slate-700 bg-[#08101C] text-slate-300'
                }`}
              >
                <div className="text-xs font-bold">{opt.label}</div>
                <div className="text-[11px] text-slate-400">{opt.desc}</div>
              </button>
            ))}
          </div>
          {salesMsg && <div className="rounded-lg bg-cyan-950/40 px-3 py-2 text-xs text-cyan-300">{salesMsg}</div>}
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">海外客户订单与应收账款 (AR) 履约台账</span>
            <span className="text-xs text-cyan-300">海外仓可发：{overseasStock?.qty ?? 0} 件</span>
          </div>
          {bundle.customerOrders.length === 0 ? (
            <div className="rounded-lg bg-[#08101C] p-3 text-xs text-slate-400">
              推进游戏天数后，海外市场将自动生成 B2B 客户与 Amazon FBA 订单。
            </div>
          ) : (
            <div className="space-y-2">
              {bundle.customerOrders.slice(0, 12).map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#08101C] px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="mr-2 font-mono font-bold text-cyan-300">{o.id}</span>
                    <span className="font-semibold text-white">{o.customerName}</span>
                    <span className="ml-2 text-slate-400">{o.qty} 件 · ¥{fmt(o.totalAmount)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {o.status === 'pending_fulfill' ? (
                      <button
                        type="button"
                        onClick={() => fulfillOrder(o.id)}
                        className="rounded bg-emerald-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        海外仓发货履约
                      </button>
                    ) : o.status === 'fulfilled_ar' ? (
                      <span className="font-mono text-amber-300">待回款 (第{o.arDueDay}天到期)</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> 已结清回款
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ==================== 7. 财务三表与账本（含 SVG 对比柱状图） ==================== */
  if (dept === 'finance') {
    const inc = computeIncomeStatement(bundle.transactions);
    const bs = computeBalanceSheet(bundle);
    const cf = computeCashFlowStatement(bundle.transactions, bundle.company.cash);

    return (
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 border-t-2 border-t-amber-400/50 bg-[#0E1726]/90 p-4">
          <span className="flex items-center gap-2 font-bold text-amber-300">
            <Landmark className="h-4 w-4" /> 融资与现金流应急通道
          </span>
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
            className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            <DollarSign className="inline h-3.5 w-3.5" /> 银行短期贷款 +¥50万
          </button>
        </div>

        <FinanceBarChart
          revenue={inc.revenue}
          cogs={inc.cogs}
          freight={inc.freightAndCustoms}
          fixed={inc.payrollAndRent + inc.interestAndFines}
          netProfit={inc.netProfit}
        />

        <div className="grid gap-3 md:grid-cols-3 tabular-nums text-xs">
          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-4 space-y-2">
            <div className="text-sm font-bold text-cyan-300">1. 利润表 (Income Statement)</div>
            <div className="flex justify-between"><span>营业收入</span><span className="font-mono text-white">¥{fmt(inc.revenue)}</span></div>
            <div className="flex justify-between"><span>销售成本 (COGS)</span><span className="font-mono text-red-400">-¥{fmt(inc.cogs)}</span></div>
            <div className="flex justify-between"><span>物流与清关税费</span><span className="font-mono text-red-400">-¥{fmt(inc.freightAndCustoms)}</span></div>
            <div className="flex justify-between"><span>薪酬租金与利息</span><span className="font-mono text-red-400">-¥{fmt(inc.payrollAndRent + inc.interestAndFines)}</span></div>
            <div className="flex justify-between border-t border-slate-700 pt-2 font-bold">
              <span>净利润</span>
              <span className={`font-mono ${inc.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>¥{fmt(inc.netProfit)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-4 space-y-2">
            <div className="text-sm font-bold text-cyan-300">2. 资产负债表 (Balance Sheet)</div>
            <div className="flex justify-between"><span>现金</span><span className="font-mono text-white">¥{fmt(bs.cash)}</span></div>
            <div className="flex justify-between"><span>应收账款 (AR)</span><span className="font-mono">¥{fmt(bs.accountsReceivable)}</span></div>
            <div className="flex justify-between"><span>库存与在途资产</span><span className="font-mono">¥{fmt(bs.inventoryAsset)}</span></div>
            <div className="flex justify-between"><span>应付(AP)+贷款</span><span className="font-mono text-red-400">¥{fmt(bs.totalLiabilities)}</span></div>
            <div className="flex justify-between border-t border-slate-700 pt-2 font-bold">
              <span>所有者权益</span><span className="font-mono text-emerald-400">¥{fmt(bs.equity)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-4 space-y-2">
            <div className="text-sm font-bold text-cyan-300">3. 现金流量表 (Cash Flow)</div>
            <div className="flex justify-between"><span>经营现金流入</span><span className="font-mono text-emerald-400">+¥{fmt(cf.operatingInflow)}</span></div>
            <div className="flex justify-between"><span>经营现金流出</span><span className="font-mono text-red-400">-¥{fmt(cf.operatingOutflow)}</span></div>
            <div className="flex justify-between"><span>筹资净额</span><span className="font-mono">¥{fmt(cf.financingNet)}</span></div>
            <div className="flex justify-between border-t border-slate-700 pt-2 font-bold">
              <span>期末现金</span><span className="font-mono text-white">¥{fmt(cf.endingCash)}</span>
            </div>
          </div>
        </div>

        <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-800 bg-[#08101C] p-3 space-y-1">
          <div className="mb-1.5 text-xs font-bold text-slate-400">逐笔财务流水账本（最近 20 笔）</div>
          {bundle.transactions.slice(-20).reverse().map((tx) => (
            <div key={tx.id} className="flex justify-between border-b border-slate-800/70 py-1.5 text-xs tabular-nums">
              <span className="truncate text-slate-300">[{tx.dateStr}] {tx.note}</span>
              <span className={`font-mono font-semibold ${tx.amount >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {tx.amount >= 0 ? `+¥${fmt(tx.amount)}` : `-¥${fmt(Math.abs(tx.amount))}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (dept === 'academy' && renderAcademy) {
    return <>{renderAcademy()}</>;
  }

  /* ==================== 8. 决策回放（严格按天数倒序） ==================== */
  const sortedLogs = [...bundle.decisionLogs].sort((a, b) => b.day - a.day);
  return (
    <div className="space-y-2.5 text-sm">
      <div className="font-bold text-cyan-300">企业关键决策与运营回放（按时间倒序）</div>
      {sortedLogs.slice(0, 40).map((l) => (
        <div key={l.id} className="rounded-xl border border-slate-800 bg-[#0E1726]/90 p-3 text-xs">
          <span className="mr-2 font-mono font-bold text-amber-300">[{l.dateStr}]</span>
          <span className="mr-2 rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] font-semibold text-cyan-300">{l.department}</span>
          <span className="font-semibold text-white">{l.action}</span>
          <span className="text-slate-400"> — {l.impact}</span>
        </div>
      ))}
    </div>
  );
}
