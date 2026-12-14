'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Boxes,
  Compass,
  Download,
  FastForward,
  GitBranch,
  GraduationCap,
  Landmark,
  LogOut,
  Map as MapIcon,
  Pause,
  Play,
  ShoppingCart,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  computeBalanceSheet,
  computeIncomeStatement,
  formatGameDate,
} from '../engine/accounting';
import { isAudioMuted, playWarSound, setAudioMuted } from '../engine/audio';
import { exportBundleJson } from '../db/indexedDb';
import StrategicWorldMap from '../map/StrategicWorldMap';
import { GlossaryModal } from './JargonTerm';
import type { DeptNav, FullGameBundle } from '../types';

export type MainMenuTab = 'map' | 'supply' | 'logistics' | 'finance' | 'strategy' | 'academy';

const MAIN_MENUS: {
  id: MainMenuTab;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultSub: DeptNav;
  subs: { id: DeptNav; label: string }[];
}[] = [
  {
    id: 'map',
    label: '全球战情地图',
    desc: '18枢纽与咽喉',
    icon: MapIcon,
    defaultSub: 'overview',
    subs: [],
  },
  {
    id: 'supply',
    label: '采购与生产',
    desc: '调查·PO·MRP',
    icon: ShoppingCart,
    defaultSub: 'procurement',
    subs: [
      { id: 'overview', label: '首月商业调查与目标' },
      { id: 'procurement', label: '采购中心 (成品/BOM/PO)' },
      { id: 'production', label: '生产与 MRP 齐套' },
    ],
  },
  {
    id: 'logistics',
    label: '库存与物流',
    desc: '仓储·9节点航运',
    icon: Boxes,
    defaultSub: 'inventory',
    subs: [
      { id: 'inventory', label: '库存中心 (资产结构)' },
      { id: 'logistics', label: '9节点国际物流' },
    ],
  },
  {
    id: 'finance',
    label: '销售与财务',
    desc: '订单·三表·对冲',
    icon: Landmark,
    defaultSub: 'sales',
    subs: [
      { id: 'sales', label: '销售与客户订单' },
      { id: 'finance', label: '财务三表与流水' },
      { id: 'hedge_finance', label: '金融与锁汇对冲' },
    ],
  },
  {
    id: 'strategy',
    label: '企业国策树',
    desc: '路线·多SKU研发',
    icon: GitBranch,
    defaultSub: 'focus_tree',
    subs: [
      { id: 'focus_tree', label: '企业国策树' },
      { id: 'sku_lab', label: '多SKU生命周期' },
    ],
  },
  {
    id: 'academy',
    label: '学院与档案',
    desc: '微课·Excel·回放',
    icon: GraduationCap,
    defaultSub: 'academy',
    subs: [
      { id: 'academy', label: '供应链学院与Excel核验' },
      { id: 'replay', label: '决策回放与日志' },
    ],
  },
];

const fmt = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '0');

function Sparkline({ points, color }: { points: number[]; color: string }) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points
    .map((v, i) => {
      const x = (i / Math.max(1, points.length - 1)) * 64;
      const y = 20 - ((v - min) / span) * 16;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width="64" height="22" className="shrink-0 overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" points={coords} />
    </svg>
  );
}

export default function WarRoomShell({
  bundle,
  speed,
  onSpeedChange,
  onStepDay,
  onResolveEvent,
  onSelectRoute,
  onSwitchSave,
  renderDeptBody,
}: {
  bundle: FullGameBundle;
  speed: 0 | 1 | 2 | 4;
  onSpeedChange: (s: 0 | 1 | 2 | 4) => void;
  onStepDay: () => void;
  onResolveEvent: (eventId: string, optIdx: number) => void;
  onSelectRoute: (routeId: string) => void;
  onSwitchSave: () => void;
  renderDeptBody: (dept: DeptNav) => React.ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<MainMenuTab>('map');
  const [activeSub, setActiveSub] = useState<DeptNav>('overview');
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [activeRouteId, setActiveRouteId] = useState('r_yt_la');

  useEffect(() => {
    setMuted(isAudioMuted());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        onSpeedChange(speed === 0 ? 1 : 0);
      } else if (e.key === '1') onSpeedChange(1);
      else if (e.key === '2') onSpeedChange(2);
      else if (e.key === '3' || e.key === '4') onSpeedChange(4);
      else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setGlossaryOpen((v) => !v);
      } else if (e.key === 'Escape') {
        if (glossaryOpen) setGlossaryOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [speed, glossaryOpen, onSpeedChange]);

  const cal = useMemo(() => formatGameDate(bundle.save.currentDay), [bundle.save.currentDay]);
  const bs = useMemo(() => computeBalanceSheet(bundle), [bundle]);
  const is = useMemo(() => computeIncomeStatement(bundle.transactions), [bundle.transactions]);
  const unresolvedEvents = bundle.worldEvents.filter((e) => !e.resolved);
  const pendingOrders = bundle.customerOrders.filter((o) => o.status === 'pending_fulfill');

  // 按天数倒序排列日志（最新在最前）
  const sortedLogs = useMemo(
    () => [...bundle.decisionLogs].sort((a, b) => b.day - a.day),
    [bundle.decisionLogs]
  );

  // 动态计算金色【下一步行动引导】
  const nextGuidance = useMemo(() => {
    if (bundle.company.bankrupt) {
      return {
        text: '公司已破产清算，请立即点击右侧重新开局并吸取财务教训',
        btnLabel: '重新选择剧本',
        action: () => onSwitchSave(),
      };
    }
    if (unresolvedEvents.length > 0) {
      return {
        text: `战局已暂停：右侧有 ${unresolvedEvents.length} 条商业危机/政策风暴等待您做出决策`,
        btnLabel: '查看地图局势',
        action: () => setActiveTab('map'),
      };
    }
    if (!bundle.company.boardSurveyDone) {
      return {
        text: '首月开局必做：请先完成【董事会商业调查】并敲定主营产品，才能开启采购与生产',
        btnLabel: '前往完成调查',
        action: () => {
          setActiveTab('supply');
          setActiveSub('overview');
        },
      };
    }
    const cnStockQty = bundle.inventory
      .filter((i) => i.warehouseId === 'wh_cn' && i.form === 'finished_goods' && i.status === 'available')
      .reduce((a, i) => a + i.qty, 0);
    if (cnStockQty === 0 && bundle.purchaseOrders.length === 0) {
      return {
        text: '供应链冷启动：前往【采购中心】谈判下单采购成品或 BOM 原材料，建立首波库存',
        btnLabel: '前往采购下单',
        action: () => {
          setActiveTab('supply');
          setActiveSub('procurement');
        },
      };
    }
    if (cnStockQty > 0 && bundle.shipments.filter((s) => s.status === 'active').length === 0) {
      return {
        text: `华南仓已有 ${cnStockQty} 件成品待发，建议立即前往【9节点国际物流】订舱发往海外仓`,
        btnLabel: '前往国际订舱',
        action: () => {
          setActiveTab('logistics');
          setActiveSub('logistics');
        },
      };
    }
    if (pendingOrders.length > 0) {
      return {
        text: `海外市场产生 ${pendingOrders.length} 笔待履约客户订单，前往【销售与客户】核查履约回款`,
        btnLabel: '前往销售履约',
        action: () => {
          setActiveTab('finance');
          setActiveSub('sales');
        },
      };
    }
    return {
      text: '当前各部门运转正常，可点击右上角【+1日】或【1×/2×】推进时间观察海运与销售结算',
      btnLabel: '推进 +1 日',
      action: () => onStepDay(),
    };
  }, [bundle, unresolvedEvents.length, pendingOrders.length, onStepDay, onSwitchSave]);

  const currentMenu = MAIN_MENUS.find((m) => m.id === activeTab) ?? MAIN_MENUS[0];

  const selectMainMenu = (menu: (typeof MAIN_MENUS)[number]) => {
    playWarSound('click');
    setActiveTab(menu.id);
    if (menu.subs.length > 0) {
      setActiveSub(menu.defaultSub);
    }
  };

  function exportJson() {
    const blob = new Blob([exportBundleJson(bundle)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gscw-${bundle.company.campaignId}-day${bundle.save.currentDay}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // 趋势微线数据
  const cashSpark = [48, 49, 47, 51, 50, Math.max(10, Math.round(bundle.company.cash / 100000))];
  const revSpark = [10, 18, 25, 36, 48, Math.max(12, Math.round(bundle.company.totalRevenue / 50000) + 15)];
  const invSpark = [15, 22, 28, 26, 35, Math.max(12, Math.round(bs.inventoryAsset / 40000) + 12)];
  const repSpark = [65, 68, 70, 72, 71, bundle.company.reputation];

  return (
    <div className="gscw-root flex h-screen w-screen flex-col overflow-hidden bg-[#070D14] text-sm text-slate-100">
      {/* ================= 1. 顶部战术主控栏 ================= */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-cyan-400/25 bg-[#0B1320] px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-400">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-400">
              GLOBAL SUPPLY CHAIN WARFARE
            </div>
            <div className="text-sm font-bold text-white">{bundle.company.name}</div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-cyan-400/25 bg-[#070D14] px-3 py-1.5 font-mono text-xs tabular-nums">
            <span className="font-bold text-amber-400">{cal.dateStr}</span>
            <span className="mx-1.5 text-slate-600">|</span>
            <span className="text-cyan-300">Q{cal.quarter} · 第{bundle.save.currentDay}天</span>
          </div>

          <div className="flex items-center rounded-lg border border-cyan-400/25 bg-[#0E1726] p-0.5">
            <button
              type="button"
              onClick={() => onSpeedChange(0)}
              className={`rounded px-2.5 py-1 text-xs font-semibold ${speed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'}`}
              title="暂停 (Space)"
            >
              <Pause className="inline h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onStepDay}
              disabled={bundle.company.bankrupt}
              className="rounded px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-slate-800 disabled:opacity-40"
            >
              +1日
            </button>
            {([1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                disabled={bundle.company.bankrupt}
                onClick={() => onSpeedChange(sp)}
                className={`rounded px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                  speed === sp ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {sp === 1 ? <Play className="mr-0.5 inline h-3 w-3" /> : <FastForward className="mr-0.5 inline h-3 w-3" />}
                {sp}×
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setGlossaryOpen(true)}
            className="rounded-lg border border-cyan-400/25 bg-[#0E1726] px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-[#17253B]"
          >
            <BookOpen className="mr-1 inline h-3.5 w-3.5" />百科(G)
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              setAudioMuted(next);
            }}
            className="rounded-lg border border-cyan-400/25 bg-[#0E1726] p-1.5 text-cyan-300 hover:bg-[#17253B]"
            aria-label={muted ? '开启音效' : '静音'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="rounded-lg border border-cyan-400/25 bg-[#0E1726] p-1.5 text-cyan-300 hover:bg-[#17253B]"
            aria-label="导出存档"
            title="导出 .json 存档"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onSwitchSave}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
          >
            <LogOut className="h-3.5 w-3.5" /> 退出 / 新建战役
          </button>
        </div>
      </header>

      {/* ================= 2. 独立 KPI 仪表盘卡片 + 金色行动引导栏 ================= */}
      <div className="shrink-0 border-b border-cyan-400/20 bg-[#09101B] px-4 py-2.5 space-y-2">
        <div className="grid grid-cols-4 gap-3">
          {/* KPI 1: 可用现金 */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-amber-400/60 bg-[#0E1726]/90 px-3.5 py-2 backdrop-blur-md">
            <div>
              <div className="text-xs font-medium text-slate-400">可用现金储备</div>
              <div className={`font-mono text-lg font-bold tabular-nums ${bundle.company.cash >= 0 ? 'text-amber-400' : 'text-red-400'}`}>
                ¥{fmt(bundle.company.cash)}
              </div>
            </div>
            <Sparkline points={cashSpark} color="#F59E0B" />
          </div>

          {/* KPI 2: 累计净利润 */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-emerald-400/60 bg-[#0E1726]/90 px-3.5 py-2 backdrop-blur-md">
            <div>
              <div className="text-xs font-medium text-slate-400">累计净利润</div>
              <div className={`font-mono text-lg font-bold tabular-nums ${is.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {is.netProfit >= 0 ? '+' : ''}¥{fmt(is.netProfit)}
              </div>
            </div>
            <Sparkline points={revSpark} color={is.netProfit >= 0 ? '#10B981' : '#EF4444'} />
          </div>

          {/* KPI 3: 库存货值 */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-cyan-400/60 bg-[#0E1726]/90 px-3.5 py-2 backdrop-blur-md">
            <div>
              <div className="text-xs font-medium text-slate-400">全链路库存货值</div>
              <div className="font-mono text-lg font-bold tabular-nums text-cyan-300">
                ¥{fmt(bs.inventoryAsset)}
              </div>
            </div>
            <Sparkline points={invSpark} color="#38BDF8" />
          </div>

          {/* KPI 4: 信用评级 */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-amber-400/60 bg-[#0E1726]/90 px-3.5 py-2 backdrop-blur-md">
            <div>
              <div className="text-xs font-medium text-slate-400">企业信用 / 声望</div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-lg font-bold tabular-nums text-white">{bundle.company.reputation}/100</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${bundle.company.reputation >= 70 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                  {bundle.company.reputation >= 80 ? 'AAA' : bundle.company.reputation >= 65 ? 'AA' : '预警'}
                </span>
              </div>
            </div>
            <Sparkline points={repSpark} color="#F59E0B" />
          </div>
        </div>

        {/* 金色下一步行动引导条 */}
        <div className="flex items-center justify-between rounded-lg border border-amber-400/40 bg-amber-500/10 px-3.5 py-1.5 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">下一步行动</span>
            <span className="font-medium">{nextGuidance.text}</span>
          </div>
          <button
            type="button"
            onClick={nextGuidance.action}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            {nextGuidance.btnLabel} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ================= 3. 中间三栏主战情区（无叠罗汉弹窗） ================= */}
      <div className="flex min-h-0 flex-1">
        {/* 左侧 6 大合并战术导航 */}
        <aside className="flex w-52 shrink-0 flex-col justify-between border-r border-cyan-400/20 bg-[#0A111D] p-3">
          <div className="space-y-1.5">
            <div className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-cyan-400/80">
              战略指挥中枢
            </div>
            {MAIN_MENUS.map((m) => {
              const Icon = m.icon;
              const isAct = activeTab === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => selectMainMenu(m)}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                    isAct
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-white shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                      : 'border-transparent text-slate-300 hover:border-slate-700 hover:bg-[#111C2D]'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isAct ? 'text-cyan-400' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-sm font-bold leading-tight">{m.label}</div>
                    <div className="text-[11px] text-slate-400">{m.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0E1726]/80 p-3 text-xs text-slate-300 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">应收 AR</span>
              <span className="font-mono font-semibold text-emerald-400">¥{fmt(bs.accountsReceivable)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">应付 AP</span>
              <span className="font-mono font-semibold text-red-400">¥{fmt(bs.accountsPayable)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">在编团队</span>
              <span className="font-mono font-semibold text-white">{bundle.employees.length} 人</span>
            </div>
          </div>
        </aside>

        {/* 中央单屏切页视口 */}
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[#070D14]">
          {activeTab === 'map' ? (
            <div className="relative h-full w-full">
              <StrategicWorldMap
                shipments={bundle.shipments}
                market={bundle.market}
                activeRouteId={activeRouteId}
                onSelectRoute={(rid) => {
                  setActiveRouteId(rid);
                  onSelectRoute(rid);
                }}
              />
            </div>
          ) : (
            <div className="flex h-full flex-col overflow-hidden">
              {/* 子标签切换条 */}
              <div className="flex shrink-0 items-center justify-between border-b border-cyan-400/20 bg-[#0B1320] px-5 py-2.5">
                <div className="flex items-center gap-2">
                  {currentMenu.subs.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        playWarSound('click');
                        setActiveSub(sub.id);
                      }}
                      className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                        activeSub === sub.id
                          ? 'border border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('map')}
                  className="text-xs font-semibold text-cyan-400 hover:underline"
                >
                  ← 返回全球战情地图
                </button>
              </div>
              {/* 面板正文滚动区 */}
              <div className="flex-1 overflow-y-auto p-5">
                {renderDeptBody(activeSub)}
              </div>
            </div>
          )}

          {/* 不可逆破产清算覆盖层 */}
          {bundle.company.bankrupt && bundle.company.forensicAutopsy && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur-md">
              <div className="max-w-xl rounded-2xl border-2 border-red-500/70 bg-[#180C0E] p-6 shadow-2xl">
                <div className="flex items-center gap-3 text-red-400">
                  <Skull className="h-8 w-8" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest">BANKRUPT · 不可逆破产清算</div>
                    <h2 className="text-xl font-bold text-white">企业现金流断裂，正式宣告倒闭</h2>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-red-100">{bundle.company.forensicAutopsy.cause}</p>
                <div className="mt-4 rounded-xl border border-red-900/60 bg-black/40 p-3.5 text-sm">
                  <div className="mb-2 font-bold text-amber-300">法医级财务死因尸检（最大现金流出）：</div>
                  {bundle.company.forensicAutopsy.topOutflows.map((o, idx) => (
                    <div key={idx} className="flex justify-between py-1 font-mono text-xs tabular-nums text-red-200">
                      <span>第{o.day}天 · {o.desc}</span>
                      <span>¥{fmt(o.amount)}</span>
                    </div>
                  ))}
                  <div className="mt-2.5 border-t border-red-900/50 pt-2 text-xs text-emerald-300">
                    复盘教训：{bundle.company.forensicAutopsy.lesson}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSwitchSave}
                  className="mt-4 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
                >
                  退出当前破产存档 · 选择新剧本重开
                </button>
              </div>
            </div>
          )}
        </main>

        {/* 右侧常驻情报与危机决策栏（所有电脑屏永不隐藏） */}
        <aside className="flex w-72 xl:w-80 shrink-0 flex-col gap-3 overflow-y-auto border-l border-cyan-400/20 bg-[#0A111D] p-3">
          {/* 1. 待处理商业事件 */}
          <div className="rounded-xl border border-slate-800 border-t-2 border-t-red-500/60 bg-[#0E1726]/90 p-3 backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between text-xs font-bold text-red-400">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" /> 待处理商业事件 ({unresolvedEvents.length})
              </span>
            </div>
            {unresolvedEvents.length === 0 ? (
              <div className="text-xs text-slate-400">暂无紧急危机事件，保持监控市场波动。</div>
            ) : (
              <div className="space-y-2.5">
                {unresolvedEvents.map((ev) => (
                  <div key={ev.id} className="rounded-lg border border-red-500/35 bg-red-950/25 p-2.5">
                    <div className="text-xs font-bold text-white">{ev.title}</div>
                    <div className="mt-1 text-xs leading-relaxed text-slate-300">{ev.description}</div>
                    <div className="mt-2 space-y-1.5">
                      {ev.options?.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onResolveEvent(ev.id, idx)}
                          className="w-full rounded border border-cyan-400/30 bg-[#0A1320] px-2.5 py-1.5 text-left text-xs font-medium text-cyan-200 hover:bg-cyan-950/60"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. 待履约客户订单 */}
          <div className="rounded-xl border border-slate-800 border-t-2 border-t-cyan-400/50 bg-[#0E1726]/90 p-3 backdrop-blur-md">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-cyan-300">
              <span>待履约客户订单</span>
              <span className="font-mono">{pendingOrders.length} 笔</span>
            </div>
            {pendingOrders.length === 0 ? (
              <div className="text-xs text-slate-400">暂无积压客户订单。</div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {pendingOrders.slice(0, 4).map((o) => (
                  <div key={o.id} className="flex items-center justify-between rounded bg-[#08101C] px-2.5 py-1.5">
                    <span className="truncate text-slate-200">{o.customerName}</span>
                    <span className="font-mono font-semibold text-amber-300">{o.qty}件</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. 四大竞争集团动态 */}
          <div className="rounded-xl border border-slate-800 border-t-2 border-t-amber-400/50 bg-[#0E1726]/90 p-3 backdrop-blur-md">
            <div className="mb-2 text-xs font-bold text-amber-300">四大竞争集团动态</div>
            <div className="space-y-2 text-xs">
              {bundle.competitors.map((c) => (
                <div key={c.id} className="rounded-lg bg-[#08101C] p-2">
                  <div className="flex justify-between font-bold text-white">
                    <span>{c.name}</span>
                    <span className="font-mono text-emerald-400">{c.marketSharePct}%</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{c.lastAction}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* ================= 4. 底部战术时间线与实时日志 ================= */}
      <footer className="flex h-11 shrink-0 items-center justify-between border-t border-cyan-400/20 bg-[#0A111D] px-4 text-xs">
        <div className="flex items-center gap-3 overflow-hidden">
          <span className="shrink-0 rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
            月度阶段：{cal.monthPhase}
          </span>
          <div className="flex items-center gap-4 truncate text-slate-300">
            {sortedLogs.slice(0, 2).map((l) => (
              <span key={l.id} className="truncate">
                <strong className="font-mono text-amber-300">[{l.dateStr}]</strong> {l.department}：{l.action}
              </span>
            ))}
          </div>
        </div>
        <div className="hidden shrink-0 font-mono text-[11px] text-slate-400 lg:block">
          快捷键：Space 暂停 · 1/2/3 调速 · G 百科 · Esc 关闭弹窗
        </div>
      </footer>

      {glossaryOpen && <GlossaryModal onClose={() => setGlossaryOpen(false)} />}
    </div>
  );
}
