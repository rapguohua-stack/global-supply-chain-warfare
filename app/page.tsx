'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  exportBundleJson,
  listGameSaves,
  loadBundle,
  parseBundleJson,
  saveBundleAtomic,
} from '@/game/supply-chain-war/db/indexedDb';
import { advanceOneDay } from '@/game/supply-chain-war/engine/advanceDay';
import { playWarSound } from '@/game/supply-chain-war/engine/audio';
import { recordFinancialTx } from '@/game/supply-chain-war/engine/accounting';
import { CAMPAIGNS, buildCampaignBundle } from '@/game/supply-chain-war/data/campaigns';
import WarRoomShell from '@/game/supply-chain-war/ui/WarRoomShell';
import DeptPanels from '@/game/supply-chain-war/ui/DeptPanels';
import {
  FocusTreePanel,
  HedgeFinancePanel,
  MultiSkuLifecyclePanel,
} from '@/game/supply-chain-war/ui/StrategicExpansionPanels';
import AcademyAndErrors from '@/game/supply-chain-war/academy/AcademyAndErrors';
import ExcelBridge from '@/game/supply-chain-war/academy/ExcelBridge';
import type {
  CampaignId,
  DeptNav,
  FullGameBundle,
  GameSaveRecord,
} from '@/game/supply-chain-war/types';

function resolveOwnerId(): string {
  if (typeof window === 'undefined') return 'visitor_demo';
  if (localStorage.getItem('sc_hub_unlocked_v5') === 'true') return 'admin_cgh';
  const vip = localStorage.getItem('sc_vip_code_v6');
  if (vip) {
    try {
      const rec = JSON.parse(vip);
      if (rec?.code) return `vip_${rec.code}`;
    } catch {
      // ignore
    }
  }
  return 'visitor_demo';
}

export default function SupplyChainWarPage() {
  const [ownerId, setOwnerId] = useState('visitor_demo');
  const [saves, setSaves] = useState<GameSaveRecord[]>([]);
  const [bundle, setBundle] = useState<FullGameBundle | null>(null);
  const [speed, setSpeed] = useState<0 | 1 | 2 | 4>(0);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const oid = resolveOwnerId();
    setOwnerId(oid);
    void (async () => {
      const list = await listGameSaves(oid);
      setSaves(list);
      if (list[0]) {
        const loaded = await loadBundle(list[0].id);
        if (loaded) {
          setBundle(loaded);
          return;
        }
      }
      const starter = buildCampaignBundle('CAMPAIGN_001', oid);
      await saveBundleAtomic(starter);
      setSaves([starter.save]);
      setBundle(starter);
    })();
  }, []);

  const stepDay = useCallback(async () => {
    setBundle((cur) => {
      if (!cur || cur.company.bankrupt) return cur;
      void advanceOneDay(cur).then(({ bundle: next, pausedForEvent }) => {
        setBundle(next);
        if (pausedForEvent) {
          setSpeed(0);
          playWarSound('alert');
        }
      });
      return cur;
    });
  }, []);

  const stepWeek = useCallback(async () => {
    if (!bundle || bundle.company.bankrupt) return;
    setSpeed(0);
    let current = bundle;
    for (let i = 0; i < 7; i++) {
      if (current.company.bankrupt) break;
      const res = await advanceOneDay(current);
      current = res.bundle;
      if (res.pausedForEvent) {
        playWarSound('alert');
        break;
      }
    }
    setBundle(current);
    if (!current.company.bankrupt && current.worldEvents.every((e) => e.resolved)) {
      playWarSound('coin');
    }
  }, [bundle]);

  useEffect(() => {
    if (speed === 0 || !bundle || bundle.company.bankrupt) return;
    const ms = speed === 1 ? 1800 : speed === 2 ? 900 : 450;
    const t = setInterval(() => {
      void stepDay();
    }, ms);
    return () => clearInterval(t);
  }, [speed, bundle, stepDay]);

  const handleStartCampaign = async (campaignId: CampaignId) => {
    setSpeed(0);
    const fresh = buildCampaignBundle(campaignId, ownerId);
    await saveBundleAtomic(fresh);
    const list = await listGameSaves(ownerId);
    setSaves(list);
    setBundle(fresh);
    setShowSaveModal(false);
    playWarSound('stamp');
  };

  const handleLoadSave = async (saveId: string) => {
    setSpeed(0);
    const loaded = await loadBundle(saveId);
    if (loaded) {
      setBundle(loaded);
      setShowSaveModal(false);
    }
  };

  const handleExportJson = () => {
    if (!bundle) return;
    const json = exportBundleJson(bundle);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gscw-${bundle.save.campaignId}-day${bundle.save.currentDay}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBundleJson(text, ownerId);
      if (!parsed) {
        setImportMsg('存档 JSON 格式无效');
        return;
      }
      await saveBundleAtomic(parsed);
      const list = await listGameSaves(ownerId);
      setSaves(list);
      setBundle(parsed);
      setImportMsg('存档导入成功');
      setShowSaveModal(false);
    } catch {
      setImportMsg('读取存档失败');
    }
  };

  if (!bundle) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0B1014] text-sm text-[#9ED4BD]">
        正在加载 GLOBAL SUPPLY CHAIN WARFARE 战情室（初始化 16 张 IndexedDB 数据表）...
      </div>
    );
  }

  return (
    <>
      <WarRoomShell
        bundle={bundle}
        speed={speed}
        onSpeedChange={setSpeed}
        onStepDay={() => void stepDay()}
        onStepWeek={() => void stepWeek()}
        onSelectRoute={() => {}}
        onSwitchSave={() => setShowSaveModal(true)}
        onResolveEvent={(eventId, optIdx) => {
          const ev = bundle.worldEvents.find((e) => e.id === eventId);
          const opt = ev?.options?.[optIdx];
          if (!ev || !opt) return;
          let next = recordFinancialTx(bundle, {
            type: 'survey_academy',
            source: '企业银行账户',
            destination: ev.title,
            amount: opt.cashDelta,
            isCash: opt.cashDelta !== 0,
            note: opt.label,
          });
          next = {
            ...next,
            company: {
              ...next.company,
              reputation: Math.max(0, Math.min(100, next.company.reputation + opt.repDelta)),
            },
            worldEvents: next.worldEvents.map((e) =>
              e.id === eventId ? { ...e, resolved: true, chosenOutcome: opt.outcome } : e
            ),
          };
          setBundle(next);
          void saveBundleAtomic(next);
          playWarSound('stamp');
        }}
        renderDeptBody={(dept: DeptNav) => {
          const commit = (next: FullGameBundle) => {
            setBundle(next);
            void saveBundleAtomic(next);
          };
          if (dept === 'focus_tree') return <FocusTreePanel bundle={bundle} onCommit={commit} />;
          if (dept === 'sku_lab') return <MultiSkuLifecyclePanel bundle={bundle} onCommit={commit} />;
          if (dept === 'hedge_finance') return <HedgeFinancePanel bundle={bundle} onCommit={commit} />;
          return (
            <DeptPanels
              dept={dept}
              bundle={bundle}
              onCommit={commit}
              renderAcademy={() => (
                <div className="space-y-4">
                  <ExcelBridge bundle={bundle} onCommit={commit} />
                  <AcademyAndErrors bundle={bundle} onCommit={commit} />
                </div>
              )}
            />
          );
        }}
      />

      {showSaveModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-[#2C424E] bg-[#0F171E] p-5 text-[#E8ECE9] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#22313A] pb-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  战役剧本与存档管理（4 大开局剧本 · IndexedDB 持久化）
                </h2>
                <p className="text-xs text-[#889D94]">
                  当前账号身份：{ownerId} | 可随时导出 .json 备份或切换不同难度开局剧本
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportJson}
                  className="rounded border border-[#2C424E] bg-[#162229] px-3 py-1.5 text-xs text-[#9ED4BD] hover:bg-[#1E2E37]"
                >
                  导出当前 .json
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded border border-[#2C424E] bg-[#162229] px-3 py-1.5 text-xs text-[#CBD5D0] hover:bg-[#1E2E37]"
                >
                  导入 .json
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  onClick={() => setShowSaveModal(false)}
                  className="rounded bg-[#24343D] px-3 py-1.5 text-xs text-white hover:bg-[#314753]"
                >
                  关闭
                </button>
              </div>
            </div>

            {importMsg && (
              <div className="mt-2 rounded border border-[#2B5343] bg-[#142921] px-3 py-1.5 text-xs text-[#9ED4BD]">
                {importMsg}
              </div>
            )}

            <div className="mt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9ED4BD]">
                选择开局剧本（36 个月 · 6 大董事会战略里程碑）
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {CAMPAIGNS.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between rounded-lg border border-[#24343D] bg-[#141F26] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-[#9ED4BD]">{c.code}</span>
                        <span className="rounded bg-[#1E2D36] px-2 py-0.5 text-[10px] text-[#E5A97F]">
                          月租 ¥{(c.monthlyRent / 1000).toFixed(0)}k
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">{c.name}</div>
                      <p className="mt-1 text-xs leading-relaxed text-[#9BB0A7]">{c.subtitle}</p>
                      <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#889D94]">
                        {c.highlights.map((h, i) => (
                          <li key={i}>• {h}</li>
                        ))}
                      </ul>
                      <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] tabular-nums text-[#CBD5D0]">
                        <div className="rounded bg-[#0F171E] px-2 py-1">
                          资金 ¥{(c.startCash / 10000).toFixed(0)}万
                        </div>
                        <div className="rounded bg-[#0F171E] px-2 py-1">
                          负债 ¥{(c.bankLoan / 10000).toFixed(0)}万
                        </div>
                        <div className="rounded bg-[#0F171E] px-2 py-1">
                          团队 {c.employeesCount}人
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => void handleStartCampaign(c.id)}
                      className="mt-3 w-full rounded bg-[#3A5A4D] py-1.5 text-xs font-semibold text-white hover:bg-[#497060]"
                    >
                      以该剧本开启新战局
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {saves.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9ED4BD]">
                  历史存档槽位（{saves.length} 个）
                </div>
                <div className="space-y-1.5">
                  {saves.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded border border-[#22313A] bg-[#131C22] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[#9ED4BD]">{s.campaignId}</span>
                        <span className="font-semibold text-white">{s.companyName}</span>
                        <span className="tabular-nums text-[#889D94]">第 {s.currentDay} 天</span>
                        {s.bankrupt && (
                          <span className="rounded bg-[#471C1C] px-1.5 py-0.5 text-[10px] font-bold text-[#F5A3A3]">
                            已破产清算
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => void handleLoadSave(s.id)}
                        disabled={s.id === bundle.save.id}
                        className="rounded border border-[#2C424E] bg-[#1A2830] px-2.5 py-1 text-[11px] text-white hover:bg-[#243640] disabled:opacity-40"
                      >
                        {s.id === bundle.save.id ? '当前运行中' : '载入存档'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
