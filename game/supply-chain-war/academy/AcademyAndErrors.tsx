'use client';

import React, { useState } from 'react';
import type { FullGameBundle } from '../types';
import { playWarSound } from '../engine/audio';

interface LessonDef {
  id: string;
  title: string;
  tag: string;
  triggerHint: string;
  formula: string;
  summary: string;
  actionRule: string;
}

const LESSONS: LessonDef[] = [
  {
    id: 'les_rop_safety',
    title: '安全库存（SS）与再订货点（ROP）防断货模型',
    tag: '库存与补货',
    triggerHint: '海外仓可用库存低于 10 天销量或发生断货罚金时触发',
    formula: 'ROP = 日均销量 × 全链路交期(天) + 安全库存(SS)',
    summary:
      '跨境海运往往需要 18~30 天，若等海外仓见底再下单，必定断货 1 个月。必须把采购交期 + 国际运输 + 清关上架天数全算进 Lead Time。',
    actionRule: '每周检查一次可用+在途库存，低于 ROP 立即触发采购或空运切分。',
  },
  {
    id: 'les_isf_cutoff',
    title: '美线 ISF 24h（10+2）与截港 D&D 滞港滞箱费防线',
    tag: '国际物流',
    triggerHint: '发往美国海运未提前申报 ISF 或目的港超 Free Time 时触发',
    formula: 'ISF 申报底线 = 起运港开船前 ≥ 24 小时（否则 CBP 罚 $5,000/票）',
    summary:
      '发往美国的整柜/拼箱必须在开船前 24 小时提交 10+2 申报；到达目的港后通常只有 4~5 天免堆免箱期（Free Time），超期将按天累计高额 Demurrage & Detention。',
    actionRule: '订舱后立即在物流中心勾选【完成 ISF 申报】，并提前备好清关文件。',
  },
  {
    id: 'les_cash_ccc',
    title: '现金周转天数（CCC）与“黑字倒闭”防范铁律',
    tag: '供应链财务',
    triggerHint: '利润表盈利但现金流紧张、或客户 AR 账期长于供应商 AP 账期时触发',
    formula: 'CCC = DIO(库存周转天数) + DSO(应收账款天数) - DPO(应付账款天数)',
    summary:
      '利润表确认收入不代表收到现金！如果工厂要求 100% 预付，而海外大客户给 30 天账期，中间 45~60 天的资金缺口会直接抽干现金导致黑字破产。',
    actionRule: '在采购部谈判争取 30 天账期，并在现金低于 2 个月固定开销时启用短期授信。',
  },
  {
    id: 'les_bom_mrp',
    title: 'BOM 物料清单齐套率与生产良率损耗测算',
    tag: '生产与 MRP',
    triggerHint: '创建生产工单缺料或 AQL 抽检不良率偏高时触发',
    formula: '实际投料需求 = 计划成品数 × 单耗 ÷ (1 - 预期不良率)',
    summary:
      '1,000 件保温杯缺 1 个包装盒或说明书都无法出货（齐套率为 0）。排产前必须按 BOM 展开核对所有包材与配件库存。',
    actionRule: '下单采购包材/配件时多留 2%~3% 损耗余量，避免产线停工待料。',
  },
  {
    id: 'les_tariff_232_301',
    title: '2026–2027 美国 301/232 关税与 IOR 合规风控',
    tag: '关务合规',
    triggerHint: '遭遇 232 钢铝衍生品核查或 De Minimis 收紧事件时触发',
    formula: '到岸总成本 = FOB 货价 + 头程运费 + FOB × (基础税率 + 301 + 232)',
    summary:
      '不锈钢制品等金属衍生品易被纳入 232 附加税稽查范围，正规一般贸易出口可享 13% 出口退税对冲部分关税成本，切忌低报货值冲关。',
    actionRule: '出口报关优先勾选 13% 退税正规申报，并备齐原产地证明与产品合规认证。',
  },
];

export default function AcademyAndErrors({
  bundle,
  onCommit,
}: {
  bundle: FullGameBundle;
  onCommit: (next: FullGameBundle) => void;
}) {
  const [activeLessonId, setActiveLessonId] = useState<string>(LESSONS[0].id);

  const unlocked = new Set(bundle.save.unlockedLessons);
  const errors = bundle.save.errorArchive;
  const activeLesson = LESSONS.find((l) => l.id === activeLessonId) ?? LESSONS[0];

  const markLessonMastered = (lessonId: string) => {
    if (unlocked.has(lessonId)) return;
    playWarSound('coin');
    onCommit({
      ...bundle,
      save: {
        ...bundle.save,
        unlockedLessons: [...bundle.save.unlockedLessons, lessonId],
      },
      company: {
        ...bundle.company,
        reputation: Math.min(100, bundle.company.reputation + 1),
      },
      decisionLogs: [
        {
          id: `log-acad-${Date.now()}`,
          saveId: bundle.save.id,
          day: bundle.save.currentDay,
          dateStr: `第${bundle.save.currentDay}天`,
          department: '供应链学院',
          action: `掌握实战微课：${LESSONS.find((l) => l.id === lessonId)?.title ?? lessonId}`,
          impact: '企业管理成熟度提升，信誉 +1',
        },
        ...bundle.decisionLogs,
      ].slice(0, 300),
    });
  };

  const resolveErrorItem = (errId: string, lessonId: string) => {
    playWarSound('stamp');
    const nextUnlocked = unlocked.has(lessonId)
      ? bundle.save.unlockedLessons
      : [...bundle.save.unlockedLessons, lessonId];
    onCommit({
      ...bundle,
      save: {
        ...bundle.save,
        unlockedLessons: nextUnlocked,
        errorArchive: bundle.save.errorArchive.map((e) =>
          e.id === errId ? { ...e, resolved: true } : e
        ),
      },
    });
    setActiveLessonId(lessonId);
  };

  return (
    <div className="space-y-4 text-xs text-[#CBD5D0]">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* 左侧课程列表 */}
        <div className="space-y-1.5 lg:col-span-5">
          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#9ED4BD]">
            <span>情景触发供应链学院</span>
            <span className="tabular-nums text-[#889D94]">
              已掌握 {bundle.save.unlockedLessons.length}/{LESSONS.length}
            </span>
          </div>
          {LESSONS.map((les) => {
            const done = unlocked.has(les.id);
            const active = les.id === activeLesson.id;
            return (
              <button
                key={les.id}
                onClick={() => setActiveLessonId(les.id)}
                className={`w-full rounded-lg border p-2.5 text-left transition ${
                  active
                    ? 'border-[#3A5A4D] bg-[#162721]'
                    : 'border-[#22313A] bg-[#131C22] hover:border-[#2F4653]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#1E2E37] px-1.5 py-0.5 text-[10px] text-[#9ED4BD]">
                    {les.tag}
                  </span>
                  <span className={`text-[10px] ${done ? 'text-[#7BE0AD]' : 'text-[#889D94]'}`}>
                    {done ? '✓ 已掌握' : '待研习'}
                  </span>
                </div>
                <div className="mt-1 font-semibold text-white">{les.title}</div>
              </button>
            );
          })}
        </div>

        {/* 右侧微课详情 */}
        <div className="rounded-lg border border-[#24343D] bg-[#141F26] p-3.5 lg:col-span-7">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="rounded bg-[#1E2E37] px-2 py-0.5 text-[10px] text-[#E5A97F]">
                触发场景：{activeLesson.triggerHint}
              </span>
              <h3 className="mt-1.5 text-sm font-bold text-white">{activeLesson.title}</h3>
            </div>
            <button
              onClick={() => markLessonMastered(activeLesson.id)}
              disabled={unlocked.has(activeLesson.id)}
              className="shrink-0 rounded bg-[#3A5A4D] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#497060] disabled:opacity-45"
            >
              {unlocked.has(activeLesson.id) ? '已归档掌握' : '确认掌握 (+1信誉)'}
            </button>
          </div>

          <div className="mt-3 rounded border border-[#283B45] bg-[#0F171E] p-2.5 font-mono text-[11px] text-[#9ED4BD]">
            {activeLesson.formula}
          </div>
          <p className="mt-2.5 leading-relaxed text-[#CBD5D0]">{activeLesson.summary}</p>
          <div className="mt-2.5 rounded border border-[#2B5343] bg-[#13261E] p-2.5 text-[11px] text-[#A8E5C8]">
            <span className="font-bold">战情室操作守则：</span>
            {activeLesson.actionRule}
          </div>
        </div>
      </div>

      {/* 经营错误档案 */}
      <div className="rounded-lg border border-[#3B2626] bg-[#191315] p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <div className="font-semibold text-[#F5A3A3]">
            自动经营错误档案（Error Archive · {errors.length} 条记录）
          </div>
          <span className="text-[11px] text-[#9E8585]">
            系统自动捕获 ISF 罚金、滞港费、断货违约等真实经营失误
          </span>
        </div>
        {errors.length === 0 ? (
          <div className="rounded border border-[#2A2022] bg-[#130E10] p-3 text-[#8E7D7D]">
            暂无经营失误记录，继续保持合规履约与现金流监控。
          </div>
        ) : (
          <div className="space-y-1.5">
            {errors.map((err) => (
              <div
                key={err.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#342224] bg-[#130E10] px-3 py-2"
              >
                <div>
                  <span className="mr-2 font-mono text-[11px] text-[#E5A97F]">Day {err.day}</span>
                  <span className="font-semibold text-white">{err.title}</span>
                  <span className="ml-2 tabular-nums text-[#F5A3A3]">
                    损失 ¥{err.lossAmount.toLocaleString()}
                  </span>
                </div>
                <button
                  onClick={() => resolveErrorItem(err.id, err.lessonId)}
                  className="rounded border border-[#473032] bg-[#26181A] px-2.5 py-1 text-[11px] text-[#F5C2C2] hover:bg-[#382124]"
                >
                  {err.resolved ? '已复盘归档 · 查看课程' : '复盘领悟并跳转课程'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
