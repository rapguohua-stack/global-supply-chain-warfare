'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Boxes,
  ChevronLeft,
  ChevronRight,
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
  X,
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
  { id: 'map', label: '全球战情地图', desc: '18枢纽与咽喉', icon: MapIcon, defaultSub: 'overview', subs: [] },
  {
    id: 'supply',
    label: '采购与生产',
    desc: '调查·PO·MRP',
    icon: ShoppingCart,
    defaultSub: 'procurement',
    subs: [
      { id: 'overview', label: '首月商业调查与目标' },
      { id: 'procurement', label: '采购中心 (总监决策卡)' },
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
      const x = (i / Math.max(1, points.length - 1)) * 56;
      const y = 18 - ((v - min) / span) * 14;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width="56" height="20" className="hidden shrink-0 overflow-visible sm:block">
      <polyline fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" points={coords} />
    </svg>
  );
}

export default function WarRoomShell({
  bundle,
  speed,
  onSpeedChange,
  onStepDay,
  onStepWeek,
  onResolveEvent,
  onSelectRoute,
  onSwitchSave,
  renderDeptBody,
}: {
  bundle: FullGameBundle;
  speed: 0 | 1 | 2 | 4;
  onSpeedChange: (s: 0 | 1 | 2 | 4) => void;
  onStepDay: () => void;
  onStepWeek: () => void;
  onResolveEvent: (eventId: string, optIdx: number) => void;
  onSelectRoute: (routeId: string) => void;
  onSwitchSave: () => void;
  renderDeptBody: (dept: DeptNav) => React.ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<MainMenuTab>('map');
  const [activeSub, setActiveSub] = useState<DeptNav>('overview');
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [intelDrawerOpen, setIntelDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [activeRouteId, setActiveRouteId] = useState('r_yt_la');

  useEffect(() => {
    setMuted(isAudioMuted());
    const syncWidth = () => {
      if (window.innerWidth < 1280) setSidebarCollapsed(true);
    };
    syncWidth();
    window.addEventListener('resize', syncWidth);
    return () => window.removeEventListener('resize', syncWidth);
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
        else if (intelDrawerOpen) setIntelDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [speed, glossaryOpen, intelDrawerOpen, onSpeedChange]);

  const cal = useMemo(() => formatGameDate(bundle.save.currentDay), [bundle.save.currentDay]);
  const bs = useMemo(() => computeBalanceSheet(bundle), [bundle]);
  const is = useMemo(() => computeIncomeStatement(bundle.transactions), [bundle.transactions]);
  const unresolvedEvents = bundle.worldEvents.filter((e) => !e.resolved);
  const pendingOrders = bundle.customerOrders.filter((o) => o.status === 'pending_fulfill');
  const sortedLogs = useMemo(() => [...bundle.decisionLogs].sort((a, b) => b.day - a.day), [bundle.decisionLogs]);

  // 当前战役阶段目标进度条
  const primaryObjective = useMemo(() => {
    const first = bundle.company.objectives.find((o) => o.status === 'in_progress') ?? bundle.company.objectives[0];
    if (!first) return null;
    const curVal = first.unit.includes('现金') ? bundle.company.cash : bundle.company.totalRevenue;
    const pct = Math.max(0, Math.min(100, Math.round((curVal / first.targetValue) * 100)));
    return { title: first.title, curVal, targetVal: first.targetValue, pct };
  }, [bundle.company.objectives, bundle.company.cash, bundle.company.totalRevenue]);

  const nextGuidance = useMemo(() => {
    if (bundle.company.bankrupt) {
      return {
        text: '公司已破产清算，请重新开局并吸取财务教训',
        btnLabel: '重新选择剧本',
        action: () => onSwitchSave(),
      };
    }
    if (unresolvedEvents.length > 0) {
      return {
        text: `有 ${unresolvedEvents.length} 条紧急商业危机等待您裁决（遇危机已自动暂停）`,
        btnLabel: '立即打开危机抽屉',
        action: () => setIntelDrawerOpen(true),
      };
    }
    if (!bundle.company.boardSurveyDone) {
      return {
        text: '首月开局必做：完成【董事会商业调查】敲定主营产品，解锁采购与生产',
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
        text: '供应链冷启动：前往【采购中心】使用总监一键推荐方案下达首笔采购订单',
        btnLabel: '前往采购下单',
        action: () => {
          setActiveTab('supply');
          setActiveSub('procurement');
        },
      };
    }
    if (cnStockQty > 0 && bundle.shipments.filter((s) => s.status === 'active').length === 0) {
      return {
        text: `华南仓已有 ${cnStockQty} 件成品待发，立即前往【9节点国际物流】一键订舱出海`,
        btnLabel: '前往国际订舱',
        action: () => {
          setActiveTab('logistics');
          setActiveSub('logistics');
        },
      };
    }
    if (pendingOrders.length > 0) {
      return {
        text: `海外市场产生 ${pendingOrders.length} 笔待履约订单，前往【销售与客户】发货收款`,
        btnLabel: '前往销售履约',
        action: () => {
          setActiveTab('finance');
          setActiveSub('sales');
        },
      };
    }
    return {
      text: '各部门运转顺畅！可点击【⏩ 推进7天】快速推进商业周期并观察结算',
      btnLabel: '⏩ 推进 7 天',
      action: () => onStepWeek(),
    };
  }, [bundle, unresolvedEvents.length, pendingOrders.length, onStepWeek, onSwitchSave]);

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

  const cashSpark = [48, 49, 47, 51, 50, Math.max(10, Math.round(bundle.company.cash / 100000))];
  const revSpark = [10, 18, 25, 36, 48, Math.max(12, Math.round(bundle.company.totalRevenue / 50000) + 15)];
  const invSpark = [15, 22, 28, 26, 35, Math.max(12, Math.round(bs.inventoryAsset / 40000) + 12)];
  const repSpark = [65, 68, 70, 72, 71, bundle.company.reputation];

  return (
    <div className="gscw-root flex h-screen w-screen flex-col overflow-hidden bg-[#070D14] text-sm text-slate-100">
      {/* ================= 1. 顶部战术主控栏 ================= */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-cyan-400/25 bg-[#0B1320] px-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-400">
            <Compass className="h-4 w-4" />
          </div>
          <div className="hidden sm:block">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">
              GLOBAL SUPPLY CHAIN WARFARE
            </div>
            <div className="text-sm font-bold text-white">{bundle.company.name}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-cyan-400/25 bg-[#070D14] px-2.5 py-1 font-mono text-xs tabular-nums">
            <span className="font-bold text-amber-400">{cal.dateStr}</span>
            <span className="mx-1 text-slate-600">|</span>
            <span className="text-cyan-300">第{bundle.save.currentDay}天</span>
          </div>

          <div className="flex items-center rounded-lg border border-cyan-400/25 bg-[#0E1726] p-0.5">
            <button
              type="button"
              onClick={() => onSpeedChange(0)}
              className={`rounded px-2 py-1 text-xs font-semibold ${speed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'}`}
              title="暂停 (Space)"
            >
              <Pause className="inline h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onStepDay}
              disabled={bundle.company.bankrupt}
              className="rounded px-2 py-1 text-xs font-semibold text-cyan-300 hover:bg-slate-800 disabled:opacity-40"
            >
              +1日
            </button>
            <button
              type="button"
              onClick={onStepWeek}
              disabled={bundle.company.bankrupt}
              className="rounded bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-40"
              title="快进 7 天（遇危机事件自动暂停）"
            >
              ⏩ 7天
            </button>
            {([1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                disabled={bundle.company.bankrupt}
                onClick={() => onSpeedChange(sp)}
                className={`hidden sm:inline-block rounded px-2 py-1 font-mono text-xs font-semibold tabular-nums ${
                  speed === sp ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {sp === 1 ? <Play className="mr-0.5 inline h-3 w-3" /> : <FastForward className="mr-0.5 inline h-3 w-3" />}
                {sp}×
              </button>
            ))}
          </div>

          {/* 紧急决策角标按钮（替代占空间的常驻右侧栏） */}
          <button
            type="button"
            onClick={() => setIntelDrawerOpen((v) => !v)}
            className={`relative inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              unresolvedEvents.length > 0
                ? 'border-red-500/60 bg-red-950/70 text-red-200 animate-pulse'
                : 'border-cyan-400/25 bg-[#0E1726] text-cyan-200 hover:bg-[#17253B]'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>战情情报</span>
            <span className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] ${unresolvedEvents.length > 0 ? 'bg-red-500 text-white' : 'bg-slate-700 text-slate-200'}`}>
              {unresolvedEvents.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setGlossaryOpen(true)}
            className="rounded-lg border border-cyan-400/25 bg-[#0E1726] px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-[#17253B]"
          >
            <BookOpen className="mr-1 inline h-3.5 w-3.5" />百科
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
            className="hidden md:inline-flex rounded-lg border border-cyan-400/25 bg-[#0E1726] p-1.5 text-cyan-300 hover:bg-[#17253B]"
            aria-label="导出存档"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onSwitchSave}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
          >
            <LogOut className="h-3.5 w-3.5" /> 退出/重开
          </button>
        </div>
      </header>

      {/* ================= 2. 顶部 KPI 仪表盘 + 战役阶段目标进度 + 金色引导条 ================= */}
      <div className="shrink-0 border-b border-cyan-400/20 bg-[#09101B] px-3 py-2 space-y-2 sm:px-4">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-amber-400/60 bg-[#0E1726]/90 px-3 py-1.5">
            <div>
              <div className="text-[11px] text-slate-400">可用现金储备</div>
              <div className={`font-mono text-base font-bold tabular-nums sm:text-lg ${bundle.company.cash >= 0 ? 'text-amber-400' : 'text-red-400'}`}>
                ¥{fmt(bundle.company.cash)}
              </div>
            </div>
            <Sparkline points={cashSpark} color="#F59E0B" />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-emerald-400/60 bg-[#0E1726]/90 px-3 py-1.5">
            <div>
              <div className="text-[11px] text-slate-400">累计净利润</div>
              <div className={`font-mono text-base font-bold tabular-nums sm:text-lg ${is.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {is.netProfit >= 0 ? '+' : ''}¥{fmt(is.netProfit)}
              </div>
            </div>
            <Sparkline points={revSpark} color={is.netProfit >= 0 ? '#10B981' : '#EF4444'} />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-cyan-400/60 bg-[#0E1726]/90 px-3 py-1.5">
            <div>
              <div className="text-[11px] text-slate-400">全链路库存货值</div>
              <div className="font-mono text-base font-bold tabular-nums text-cyan-300 sm:text-lg">
                ¥{fmt(bs.inventoryAsset)}
              </div>
            </div>
            <Sparkline points={invSpark} color="#38BDF8" />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 border-t-2 border-t-amber-400/60 bg-[#0E1726]/90 px-3 py-1.5">
            <div>
              <div className="text-[11px] text-slate-400">企业信用 / 声望</div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-base font-bold tabular-nums text-white sm:text-lg">{bundle.company.reputation}/100</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${bundle.company.reputation >= 70 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                  {bundle.company.reputation >= 80 ? 'AAA' : bundle.company.reputation >= 65 ? 'AA' : '预警'}
                </span>
              </div>
            </div>
            <Sparkline points={repSpark} color="#F59E0B" />
          </div>
        </div>

        <div className="grid gap-2 lg:grid-cols-12">
          {/* 当前战役阶段目标进度条 */}
          {primaryObjective && (
            <div className="flex flex-col justify-center rounded-lg border border-cyan-400/25 bg-[#0E1726]/90 px-3 py-1.5 lg:col-span-5">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-semibold text-cyan-300">{primaryObjective.title}</span>
                <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-200 tabular-nums">
                  ¥{fmt(primaryObjective.curVal)} / ¥{fmt(primaryObjective.targetVal)} ({primaryObjective.pct}%)
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#070D14]">
                <div className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all" style={{ width: `${primaryObjective.pct}%` }} />
              </div>
            </div>
          )}

          {/* 金色下一步行动引导条 */}
          <div className={`flex items-center justify-between rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs ${primaryObjective ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
            <div className="flex items-center gap-2 truncate text-amber-200">
              <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">下一步</span>
              <span className="truncate font-medium">{nextGuidance.text}</span>
            </div>
            <button
              type="button"
              onClick={nextGuidance.action}
              className="ml-2 inline-flex shrink-0 items-center gap-1 rounded bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              {nextGuidance.btnLabel} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ================= 3. 释放中央主视口（85%+ 宽度，无右侧常驻挤压） ================= */}
      <div className="relative flex min-h-0 flex-1">
        {/* 可折叠左侧导航 */}
        <aside
          className={`flex shrink-0 flex-col justify-between border-r border-cyan-400/20 bg-[#0A111D] p-2.5 transition-all duration-200 ${
            sidebarCollapsed ? 'w-16' : 'w-48'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1 pb-1">
              {!sidebarCollapsed && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400/80">战略中枢</span>
              )}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                title={sidebarCollapsed ? '展开导航' : '折叠为图标'}
              >
                {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            </div>
            {MAIN_MENUS.map((m) => {
              const Icon = m.icon;
              const isAct = activeTab === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  title={m.label}
                  onClick={() => selectMainMenu(m)}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2.5 text-left transition ${
                    isAct
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-white shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                      : 'border-transparent text-slate-300 hover:border-slate-700 hover:bg-[#111C2D]'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isAct ? 'text-cyan-400' : 'text-slate-400'}`} />
                  {!sidebarCollapsed && (
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold leading-tight">{m.label}</div>
                      <div className="truncate text-[11px] text-slate-400">{m.desc}</div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {!sidebarCollapsed && (
            <div className="rounded-xl border border-slate-800 bg-[#0E1726]/80 p-2.5 text-xs text-slate-300 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">应收 AR</span>
                <span className="font-mono font-semibold text-emerald-400">¥{fmt(bs.accountsReceivable)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">应付 AP</span>
                <span className="font-mono font-semibold text-red-400">¥{fmt(bs.accountsPayable)}</span>
              </div>
            </div>
          )}
        </aside>

        {/* 中央全宽主视口（占屏幕 85%+） */}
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
              <div className="flex shrink-0 items-center justify-between border-b border-cyan-400/20 bg-[#0B1320] px-5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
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
                  className="shrink-0 text-xs font-semibold text-cyan-400 hover:underline"
                >
                  ← 返回全球战情地图
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">{renderDeptBody(activeSub)}</div>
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

        {/* 滑出式大卡片抽屉：商业事件 / 客户订单 / 竞争集团（平时收起不占屏） */}
        {intelDrawerOpen && (
          <div className="absolute bottom-0 right-0 top-0 z-40 w-[380px] max-w-[92vw] overflow-y-auto border-l border-cyan-400/35 bg-[#0B1320]/95 p-4 shadow-2xl backdrop-blur-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="text-base font-bold text-white">战情情报与紧急决策中心</div>
              <button
                type="button"
                aria-label="关闭战情抽屉"
                onClick={() => setIntelDrawerOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 待处理商业事件 */}
            <div className="rounded-xl border border-red-500/35 bg-[#0E1726] p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-red-400">待处理商业事件 ({unresolvedEvents.length})</div>
              {unresolvedEvents.length === 0 ? (
                <div className="text-xs text-slate-400">暂无紧急危机事件。</div>
              ) : (
                unresolvedEvents.map((ev) => (
                  <div key={ev.id} className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 space-y-2">
                    <div className="text-sm font-bold text-white">{ev.title}</div>
                    <div className="text-xs leading-relaxed text-slate-300">{ev.description}</div>
                    <div className="space-y-1.5">
                      {ev.options?.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onResolveEvent(ev.id, idx)}
                          className="w-full rounded-lg border border-cyan-400/30 bg-[#08101C] px-3 py-2 text-left text-xs font-semibold text-cyan-200 hover:bg-cyan-950/60"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* 待履约订单 */}
            <div className="rounded-xl border border-slate-800 bg-[#0E1726] p-3.5 space-y-2">
              <div className="flex justify-between text-xs font-bold text-cyan-300">
                <span>待履约客户订单</span>
                <span className="font-mono">{pendingOrders.length} 笔</span>
              </div>
              {pendingOrders.length === 0 ? (
                <div className="text-xs text-slate-400">暂无积压客户订单。</div>
              ) : (
                pendingOrders.slice(0, 5).map((o) => (
                  <div key={o.id} className="flex justify-between rounded bg-[#08101C] px-3 py-2 text-xs">
                    <span className="text-slate-200">{o.customerName}</span>
                    <span className="font-mono font-bold text-amber-300">{o.qty}件</span>
                  </div>
                ))
              )}
            </div>

            {/* 四大竞争集团 */}
            <div className="rounded-xl border border-slate-800 bg-[#0E1726] p-3.5 space-y-2">
              <div className="text-xs font-bold text-amber-300">四大竞争集团动态</div>
              {bundle.competitors.map((c) => (
                <div key={c.id} className="rounded-lg bg-[#08101C] p-2.5 text-xs">
                  <div className="flex justify-between font-bold text-white">
                    <span>{c.name}</span>
                    <span className="font-mono text-emerald-400">{c.marketSharePct}%</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">{c.lastAction}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ================= 4. 底部战术时间线 ================= */}
      <footer className="flex h-10 shrink-0 items-center justify-between border-t border-cyan-400/20 bg-[#0A111D] px-4 text-xs">
        <div className="flex items-center gap-3 overflow-hidden">
          <span className="shrink-0 rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
            {cal.monthPhase}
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
          Space 暂停 · 1/2/3 调速 · G 百科 · Esc 关闭
        </div>
      </footer>

      {glossaryOpen && <GlossaryModal onClose={() => setGlossaryOpen(false)} />}
    </div>
  );
}
