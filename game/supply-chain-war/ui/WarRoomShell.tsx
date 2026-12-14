'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Boxes,
  Download,
  Factory,
  FastForward,
  FileText,
  GitBranch,
  GraduationCap,
  Landmark,
  Layers,
  Pause,
  Play,
  ShieldAlert,
  Ship,
  ShoppingCart,
  Skull,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { computeBalanceSheet, formatGameDate } from '../engine/accounting';
import { isAudioMuted, playWarSound, setAudioMuted } from '../engine/audio';
import { exportBundleJson } from '../db/indexedDb';
import StrategicWorldMap from '../map/StrategicWorldMap';
import DraggableWindow from './DraggableWindow';
import { GlossaryModal, JargonTerm } from './JargonTerm';
import type { DeptNav, FullGameBundle } from '../types';

const DEPT_LIST: { id: DeptNav; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: '战情总览', icon: Activity },
  { id: 'focus_tree', label: '企业国策树', icon: GitBranch },
  { id: 'sku_lab', label: '多SKU生命周期', icon: Layers },
  { id: 'procurement', label: '采购中心', icon: ShoppingCart },
  { id: 'production', label: '生产与 MRP', icon: Factory },
  { id: 'inventory', label: '库存中心', icon: Boxes },
  { id: 'logistics', label: '9节点国际物流', icon: Ship },
  { id: 'sales', label: '销售与客户', icon: TrendingUp },
  { id: 'finance', label: '财务三表与账本', icon: Landmark },
  { id: 'hedge_finance', label: '金融与锁汇对冲', icon: ShieldAlert },
  { id: 'academy', label: '学院与错误档案', icon: GraduationCap },
  { id: 'replay', label: '决策回放', icon: FileText },
];

const fmt = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '0');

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
  const [openWindows, setOpenWindows] = useState<DeptNav[]>(['overview']);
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
        else if (openWindows.length > 0) setOpenWindows((w) => w.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [speed, glossaryOpen, openWindows.length, onSpeedChange]);

  const cal = useMemo(() => formatGameDate(bundle.save.currentDay), [bundle.save.currentDay]);
  const bs = useMemo(() => computeBalanceSheet(bundle), [bundle]);
  const unresolvedEvents = bundle.worldEvents.filter((e) => !e.resolved);
  const pendingOrders = bundle.customerOrders.filter((o) => o.status === 'pending_fulfill');

  function openOrFocus(dept: DeptNav) {
    playWarSound('click');
    setOpenWindows((prev) => [...prev.filter((d) => d !== dept), dept]);
  }

  function exportJson() {
    const blob = new Blob([exportBundleJson(bundle)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gscw-${bundle.company.campaignId}-day${bundle.save.currentDay}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="gscw-root flex h-screen w-screen flex-col overflow-hidden bg-[#0B131E] text-[#E6ECE8]">
      {/* ================= 1. 顶部战局栏 (56px) ================= */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#22313A] bg-[#10181D] px-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2E4A3E] bg-[#13221C] text-[#7AC4A4]">
            <Ship className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6BA58E]">
              GLOBAL SUPPLY CHAIN WARFARE
            </div>
            <div className="font-semibold text-white">{bundle.company.name}</div>
          </div>
        </div>

        {/* 核心财务与资产指标 */}
        <div className="hidden items-center gap-5 xl:flex tabular-nums">
          <div><span className="text-[#788D85]">可用现金 </span><strong className={bundle.company.cash >= 0 ? 'text-[#7AC4A4]' : 'text-[#E08E6D]'}>¥{fmt(bundle.company.cash)}</strong></div>
          <div><span className="text-[#788D85]">累计营收 </span><strong className="text-white">¥{fmt(bundle.company.totalRevenue)}</strong></div>
          <div><span className="text-[#788D85]">库存总值 </span><strong className="text-[#9ED4BD]">¥{fmt(bs.inventoryAsset)}</strong></div>
          <div><span className="text-[#788D85]">应收(AR) </span><strong className="text-[#7AC4A4]">¥{fmt(bs.accountsReceivable)}</strong></div>
          <div><span className="text-[#788D85]">应付(AP) </span><strong className="text-[#E08E6D]">¥{fmt(bs.accountsPayable)}</strong></div>
          <div><span className="text-[#788D85]">员工 </span><strong className="text-white">{bundle.employees.length} 人</strong></div>
        </div>

        {/* 日期与时间流速控制 */}
        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-[#25363F] bg-[#0B1115] px-3 py-1.5 text-[11px] tabular-nums">
            <span className="font-semibold text-[#9ED4BD]">{cal.dateStr}</span>
            <span className="mx-1.5 text-[#495C54]">|</span>
            <span className="text-[#889D94]">Q{cal.quarter} · 第{bundle.save.currentDay}天</span>
          </div>

          <div className="flex items-center rounded-lg border border-[#263842] bg-[#141F26] p-0.5">
            <button type="button" onClick={() => onSpeedChange(0)} className={`rounded px-2 py-1 text-[11px] ${speed === 0 ? 'bg-[#3A5A4D] text-white' : 'text-[#8FA39B]'}`} title="暂停 (Space)">
              <Pause className="h-3 w-3 inline" />
            </button>
            <button type="button" onClick={onStepDay} disabled={bundle.company.bankrupt} className="rounded px-2 py-1 text-[11px] text-[#CBD5D0] hover:bg-[#1E2E37]">
              +1日
            </button>
            {([1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                disabled={bundle.company.bankrupt}
                onClick={() => onSpeedChange(sp)}
                className={`rounded px-2 py-1 text-[11px] tabular-nums ${speed === sp ? 'bg-[#3A5A4D] text-white' : 'text-[#8FA39B]'}`}
              >
                {sp === 1 ? <Play className="h-3 w-3 inline mr-0.5" /> : <FastForward className="h-3 w-3 inline mr-0.5" />}
                {sp}×
              </button>
            ))}
          </div>

          <button type="button" onClick={() => setGlossaryOpen(true)} className="rounded-lg border border-[#263842] bg-[#152128] px-2.5 py-1.5 text-[11px] text-[#9ED4BD] hover:bg-[#1D2D36]" title="速查宝典 (G)">
            <BookOpen className="h-3.5 w-3.5 inline mr-1" />百科(G)
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              setAudioMuted(next);
            }}
            className="rounded-lg border border-[#263842] bg-[#152128] p-1.5 text-[#9ED4BD] hover:bg-[#1D2D36]"
            title={muted ? '开启音效' : '静音'}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={exportJson} className="rounded-lg border border-[#263842] bg-[#152128] p-1.5 text-[#9ED4BD] hover:bg-[#1D2D36]" title="导出 .json 存档">
            <Download className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onSwitchSave} className="rounded-lg border border-[#263842] bg-[#152128] px-2.5 py-1.5 text-[11px] text-[#CBD5D0] hover:bg-[#1D2D36]">
            存档
          </button>
        </div>
      </header>

      {/* ================= 中间三栏主体 ================= */}
      <div className="flex min-h-0 flex-1">
        {/* 2. 左侧部门导航 (210px) */}
        <aside className="flex w-52 shrink-0 flex-col justify-between border-r border-[#22313A] bg-[#0F171C] p-3 text-xs">
          <div className="space-y-1">
            <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6A7F76]">
              企业部门作战面板
            </div>
            {DEPT_LIST.map((d) => {
              const Icon = d.icon;
              const isOpen = openWindows.includes(d.id);
              const isTop = openWindows[openWindows.length - 1] === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => openOrFocus(d.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                    isTop
                      ? 'bg-[#223A31] text-white font-semibold border border-[#3E6A58]'
                      : isOpen
                      ? 'bg-[#152229] text-[#9ED4BD]'
                      : 'text-[#9EB0A8] hover:bg-[#152026] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-[#6BA58E]" />
                    {d.label}
                  </span>
                  {isOpen && <span className="h-1.5 w-1.5 rounded-full bg-[#6BA58E]" />}
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#22313A] bg-[#131D24] p-3 text-[11px] space-y-1">
            <div className="text-[#889D94]">快捷行话悬浮测试：</div>
            <div className="flex flex-wrap gap-1.5">
              <JargonTerm term="MOQ" />
              <JargonTerm term="ISF" />
              <JargonTerm term="D&D" />
              <JargonTerm term="CCC" />
              <JargonTerm term="三单匹配" />
            </div>
          </div>
        </aside>

        {/* 3. 中央全球战略地图视口 + 可拖动多窗口层 */}
        <main className="relative min-w-0 flex-1">
          <StrategicWorldMap
            shipments={bundle.shipments}
            market={bundle.market}
            activeRouteId={activeRouteId}
            onSelectRoute={(rid) => {
              setActiveRouteId(rid);
              onSelectRoute(rid);
            }}
          />

          {openWindows.map((dept, idx) => {
            const meta = DEPT_LIST.find((d) => d.id === dept)!;
            return (
              <DraggableWindow
                key={dept}
                id={dept}
                title={`${meta.label} · 多窗口同屏对比`}
                zIndex={40 + idx}
                defaultPos={{ x: 240 + (idx % 3) * 42, y: 76 + (idx % 3) * 32 }}
                widthClass={dept === 'finance' || dept === 'logistics' ? 'w-[780px]' : 'w-[680px]'}
                onFocus={() => openOrFocus(dept)}
                onClose={() => setOpenWindows((w) => w.filter((x) => x !== dept))}
              >
                {renderDeptBody(dept)}
              </DraggableWindow>
            );
          })}

          {/* 不可逆破产清算全屏遮罩 */}
          {bundle.company.bankrupt && bundle.company.forensicAutopsy && (
            <div className="absolute inset-0 z-[75] flex items-center justify-center bg-black/75 p-6 backdrop-blur-sm">
              <div className="max-w-xl rounded-2xl border-2 border-[#B3473C] bg-[#161213] p-6 text-xs text-[#F2E5E4] space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-lg font-bold text-[#E08E6D]">
                    <Skull className="h-6 w-6" /> BANKRUPT · 企业破产清算
                  </div>
                  <span className="rounded bg-[#8F2F26] px-2.5 py-1 font-bold text-white">[永久锁定]</span>
                </div>
                <p className="leading-relaxed text-[#E9C4C0]">{bundle.company.forensicAutopsy.cause}</p>
                <div className="rounded-xl bg-[#0E0B0C] p-3.5 space-y-1.5">
                  <div className="font-semibold text-[#E08E6D]">《法医级企业财务死因尸检报告》</div>
                  {bundle.company.forensicAutopsy.topOutflows.map((o, i) => (
                    <div key={i} className="tabular-nums">• 第 {o.day} 天：{o.desc} — <span className="text-[#E08E6D]">-¥{fmt(o.amount)}</span></div>
                  ))}
                </div>
                <div className="rounded-lg bg-[#1F2C27] p-3 text-[#9ED4BD]">
                  核心教训：{bundle.company.forensicAutopsy.lesson}
                </div>
                <button type="button" onClick={onSwitchSave} className="w-full rounded-xl bg-[#3A5A4D] py-2.5 font-semibold text-white hover:bg-[#2D473C]">
                  返回存档中心开启新战役
                </button>
              </div>
            </div>
          )}
        </main>

        {/* 4. 右侧事件、订单与预警栏 (310px) */}
        <aside className="hidden w-80 shrink-0 flex-col gap-3 overflow-y-auto border-l border-[#22313A] bg-[#0F171C] p-3.5 text-xs lg:flex">
          <div className="rounded-xl border border-[#24343D] bg-[#131E25] p-3 space-y-2">
            <div className="flex items-center justify-between font-semibold text-[#9ED4BD]">
              <span>待处理商业事件 ({unresolvedEvents.length})</span>
              <AlertTriangle className="h-3.5 w-3.5 text-[#E08E6D]" />
            </div>
            {unresolvedEvents.length === 0 ? (
              <div className="text-[11px] text-[#788D85]">当前无阻塞事件，可推进时间或下达业务指令。</div>
            ) : (
              unresolvedEvents.slice(0, 2).map((ev) => (
                <div key={ev.id} className="rounded-lg border border-[#4D342C] bg-[#1C1918] p-2.5 space-y-2">
                  <div className="font-semibold text-[#E08E6D]">{ev.title}</div>
                  <p className="text-[11px] leading-relaxed text-[#CBD5D0]">{ev.description}</p>
                  <div className="space-y-1">
                    {(ev.options ?? []).map((opt, oi) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onResolveEvent(ev.id, oi)}
                        className="w-full rounded border border-[#344A42] bg-[#15221D] px-2 py-1.5 text-left text-[11px] text-[#9ED4BD] hover:bg-[#1F352D]"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-[#24343D] bg-[#131E25] p-3 space-y-2">
            <div className="font-semibold text-[#9ED4BD]">待履约客户订单 ({pendingOrders.length})</div>
            {pendingOrders.length === 0 ? (
              <div className="text-[11px] text-[#788D85]">暂无待发客户订单</div>
            ) : (
              pendingOrders.slice(0, 4).map((co) => (
                <div key={co.id} className="flex justify-between rounded bg-[#0C1317] px-2.5 py-1.5 text-[11px]">
                  <span className="truncate">{co.productName} × {co.qty}</span>
                  <span className="tabular-nums text-[#7AC4A4]">¥{fmt(co.totalAmount)}</span>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-[#24343D] bg-[#131E25] p-3 space-y-2">
            <div className="font-semibold text-[#9ED4BD]">竞争集团动态</div>
            {bundle.competitors.map((c) => (
              <div key={c.id} className="rounded bg-[#0C1317] p-2 text-[11px]">
                <div className="flex justify-between font-medium text-white">
                  <span>{c.name}</span>
                  <span className="text-[#7AC4A4]">{c.marketSharePct}%</span>
                </div>
                <div className="mt-0.5 text-[#889D94]">{c.lastAction}</div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* ================= 5. 底部栏：月度时间线与经营日志 (112px) ================= */}
      <footer className="flex h-28 shrink-0 items-center justify-between gap-4 border-t border-[#22313A] bg-[#0E1519] px-4 py-2 text-xs">
        <div className="w-80 shrink-0 space-y-1.5">
          <div className="text-[11px] font-semibold text-[#9ED4BD]">当前月度阶段：{cal.monthPhase}</div>
          <div className="grid grid-cols-5 gap-1 text-[10px] text-center">
            {['1日 结算', '2-7日 决策', '8-20日 执行', '21-27日 竞争', '28-31日 月报'].map((p, i) => {
              const active =
                (i === 0 && cal.dayOfMonth === 1) ||
                (i === 1 && cal.dayOfMonth >= 2 && cal.dayOfMonth <= 7) ||
                (i === 2 && cal.dayOfMonth >= 8 && cal.dayOfMonth <= 20) ||
                (i === 3 && cal.dayOfMonth >= 21 && cal.dayOfMonth <= 27) ||
                (i === 4 && cal.dayOfMonth >= 28);
              return (
                <div key={p} className={`rounded px-1 py-1 ${active ? 'bg-[#3A5A4D] text-white font-semibold' : 'bg-[#152026] text-[#6E827A]'}`}>
                  {p}
                </div>
              );
            })}
          </div>
          <div className="text-[10px] text-[#788D85]">快捷键：Space 暂停 · 1/2/3 调速 · G 百科 · Esc 关窗</div>
        </div>

        <div className="h-full flex-1 overflow-y-auto rounded-lg border border-[#1E2C33] bg-[#0A1014] px-3 py-1.5 text-[11px] space-y-1">
          {bundle.decisionLogs.slice(0, 8).map((l) => (
            <div key={l.id} className="flex items-center gap-2 text-[#CBD5D0]">
              <span className="shrink-0 font-mono text-[10px] text-[#6BA58E]">[{l.dateStr}]</span>
              <span className="shrink-0 rounded bg-[#16242B] px-1.5 py-0.5 text-[10px] text-[#9ED4BD]">{l.department}</span>
              <span className="truncate">{l.action} — {l.impact}</span>
            </div>
          ))}
        </div>

        <div className="hidden shrink-0 flex-col gap-1.5 sm:flex">
          <button type="button" onClick={() => openOrFocus('procurement')} className="rounded-lg bg-[#223A31] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#2F5044]">
            + 下达采购单
          </button>
          <button type="button" onClick={() => openOrFocus('finance')} className="rounded-lg border border-[#263842] bg-[#141F26] px-3 py-1.5 text-[11px] text-[#9ED4BD] hover:bg-[#1C2C35]">
            查看财务三表
          </button>
        </div>
      </footer>

      {glossaryOpen && <GlossaryModal onClose={() => setGlossaryOpen(false)} />}
    </div>
  );
}
