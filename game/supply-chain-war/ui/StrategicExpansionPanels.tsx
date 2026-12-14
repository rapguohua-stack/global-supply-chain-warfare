'use client';

import React, { useState } from 'react';
import { GitBranch, Layers, ShieldAlert } from 'lucide-react';
import type { FullGameBundle, ProductRecord } from '../types';
import { computeBalanceSheet, recordFinancialTx } from '../engine/accounting';
import { playWarSound } from '../engine/audio';

interface FocusNode {
  id: string;
  branch: 'brand' | 'scale' | 'warehouse';
  title: string;
  cost: number;
  repBonus: number;
  effect: string;
  requires?: string;
}

const FOCUS_NODES: FocusNode[] = [
  {
    id: 'f_brand_1',
    branch: 'brand',
    title: '欧美商标注册与独立站品牌视觉',
    cost: 80000,
    repBonus: 6,
    effect: '品牌声望 +6，抗击竞争对手低价倾销能力提升',
  },
  {
    id: 'f_brand_2',
    branch: 'brand',
    title: '开私模专利壁垒 & TRO 反制盾牌',
    cost: 180000,
    repBonus: 10,
    requires: 'f_brand_1',
    effect: '主力产品终端溢价 +12%，彻底免疫外观 TRO 恶意投诉',
  },
  {
    id: 'f_scale_1',
    branch: 'scale',
    title: '华南/华东产业带 VMI 联合集采',
    cost: 120000,
    repBonus: 3,
    effect: '所有签约供应商基础采购单价永久 -5%',
  },
  {
    id: 'f_scale_2',
    branch: 'scale',
    title: '船司年度长约锁舱（BCO 协议）',
    cost: 220000,
    repBonus: 5,
    requires: 'f_scale_1',
    effect: '旺季甩柜率归零，海运附加费波动上限锁定',
  },
  {
    id: 'f_wh_1',
    branch: 'warehouse',
    title: '美西+美东双仓分拨网络',
    cost: 150000,
    repBonus: 4,
    effect: '全美尾程派送费下降 15%，履约时效缩短至 2 天',
  },
  {
    id: 'f_wh_2',
    branch: 'warehouse',
    title: '中东杰贝阿里 + 墨西哥近岸容灾仓',
    cost: 260000,
    repBonus: 8,
    requires: 'f_wh_1',
    effect: '对冲红海封锁与美国 301/232 关税冲击',
  },
];

const NEW_SKU_CANDIDATES: Omit<ProductRecord, 'saveId' | 'unlocked'>[] = [
  {
    id: 'prod_anc_headphone',
    name: 'ANC 主动降噪头戴耳机',
    category: '消费电子',
    baseCost: 92,
    marketPrice: 468,
    weightKg: 0.42,
    cbmPerUnit: 0.0034,
    requiredCerts: ['FCC', 'CE', 'UN38.3'],
    isMetal232: false,
    lifecycleStage: 'growth',
    privateMoldPatented: false,
    bom: [
      { materialName: '蓝牙主控芯片模组', qtyPerUnit: 1 },
      { materialName: '蛋白皮耳罩组件', qtyPerUnit: 2 },
      { materialName: '锂电池包', qtyPerUnit: 1 },
    ],
  },
  {
    id: 'prod_pet_feeder',
    name: 'AI 视觉智能宠物喂食器',
    category: '智能家居',
    baseCost: 135,
    marketPrice: 620,
    weightKg: 1.65,
    cbmPerUnit: 0.014,
    requiredCerts: ['FCC', 'UL'],
    isMetal232: false,
    lifecycleStage: 'intro',
    privateMoldPatented: false,
    bom: [
      { materialName: '食品级储粮桶', qtyPerUnit: 1 },
      { materialName: '高清摄像头模组', qtyPerUnit: 1 },
      { materialName: '电源适配器', qtyPerUnit: 1 },
    ],
  },
];

export function FocusTreePanel({
  bundle,
  onCommit,
}: {
  bundle: FullGameBundle;
  onCommit: (next: FullGameBundle) => void;
}) {
  const unlocked = bundle.company.unlockedFocusIds ?? [];

  const unlockFocus = (node: FocusNode) => {
    if (unlocked.includes(node.id)) return;
    if (node.requires && !unlocked.includes(node.requires)) return;
    if (bundle.company.cash < node.cost) return;

    playWarSound('stamp');
    let next = recordFinancialTx(bundle, {
      type: 'survey_academy',
      source: '企业银行账户',
      destination: `国策投入：${node.title}`,
      amount: -node.cost,
      isCash: true,
      note: node.effect,
    });

    // 应用永久数值 Buff
    let nextSuppliers = next.suppliers;
    let nextProducts = next.products;
    if (node.id === 'f_scale_1') {
      nextSuppliers = nextSuppliers.map((s) => ({ ...s, unitPrice: Math.round(s.unitPrice * 0.95) }));
    }
    if (node.id === 'f_brand_2') {
      nextProducts = nextProducts.map((p) => ({
        ...p,
        marketPrice: Math.round(p.marketPrice * 1.12),
        privateMoldPatented: true,
      }));
    }

    next = {
      ...next,
      suppliers: nextSuppliers,
      products: nextProducts,
      company: {
        ...next.company,
        reputation: Math.min(100, next.company.reputation + node.repBonus),
        unlockedFocusIds: [...unlocked, node.id],
      },
    };
    onCommit(next);
  };

  const branches: { id: FocusNode['branch']; label: string; color: string }[] = [
    { id: 'brand', label: '路线 A：品牌护城河路线', color: 'text-[#9ED4BD]' },
    { id: 'scale', label: '路线 B：规模集采霸权路线', color: 'text-[#E5A97F]' },
    { id: 'warehouse', label: '路线 C：全球海外仓网络路线', color: 'text-[#89B4FA]' },
  ];

  return (
    <div className="space-y-4 text-xs text-[#CBD5D0]">
      <div className="flex items-center gap-2 rounded-lg border border-[#24343D] bg-[#141F26] p-3">
        <GitBranch className="h-4 w-4 text-[#9ED4BD]" />
        <span>
          《钢铁雄心4》企业国策树：选择战略路线投入研发/基建资金，永久改变供应链成本结构与抗风险能力。
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {branches.map((br) => (
          <div key={br.id} className="space-y-2.5 rounded-xl border border-[#24343D] bg-[#131C22] p-3">
            <div className={`font-bold ${br.color}`}>{br.label}</div>
            {FOCUS_NODES.filter((n) => n.branch === br.id).map((n) => {
              const done = unlocked.includes(n.id);
              const reqOk = !n.requires || unlocked.includes(n.requires);
              const affordable = bundle.company.cash >= n.cost;
              return (
                <div
                  key={n.id}
                  className={`rounded-lg border p-3 ${
                    done ? 'border-[#3A5A4D] bg-[#162721]' : 'border-[#22313A] bg-[#0F171E]'
                  }`}
                >
                  <div className="font-semibold text-white">{n.title}</div>
                  <p className="mt-1 text-[11px] text-[#889D94]">{n.effect}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="tabular-nums text-[#E5A97F]">投入 ¥{n.cost.toLocaleString()}</span>
                    <button
                      type="button"
                      disabled={done || !reqOk || !affordable}
                      onClick={() => unlockFocus(n)}
                      className="rounded bg-[#3A5A4D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#497060] disabled:opacity-40"
                    >
                      {done ? '✓ 已点亮' : !reqOk ? '需前置国策' : !affordable ? '现金不足' : '执行国策'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function MultiSkuLifecyclePanel({
  bundle,
  onCommit,
}: {
  bundle: FullGameBundle;
  onCommit: (next: FullGameBundle) => void;
}) {
  const stageLabels: Record<'intro' | 'growth' | 'mature' | 'decline', string> = {
    intro: '导入期（高毛利/低起量）',
    growth: '成长期（需求爆发）',
    mature: '成熟期（竞品跟进）',
    decline: '衰退期（清仓降价）',
  };

  const patentProduct = (prodId: string) => {
    if (bundle.company.cash < 50000) return;
    playWarSound('stamp');
    let next = recordFinancialTx(bundle, {
      type: 'survey_academy',
      source: '企业银行账户',
      destination: '开私模与外观专利申请',
      amount: -50000,
      isCash: true,
      note: '产品线获得独立私模专利保护，市场售价 +8%',
    });
    next = {
      ...next,
      products: next.products.map((p) =>
        p.id === prodId
          ? { ...p, privateMoldPatented: true, marketPrice: Math.round(p.marketPrice * 1.08) }
          : p
      ),
    };
    onCommit(next);
  };

  const developNewSku = (tpl: Omit<ProductRecord, 'saveId' | 'unlocked'>) => {
    if (bundle.products.some((p) => p.id === tpl.id) || bundle.company.cash < 120000) return;
    playWarSound('coin');
    let next = recordFinancialTx(bundle, {
      type: 'survey_academy',
      source: '企业银行账户',
      destination: `新产品线研发立项：${tpl.name}`,
      amount: -120000,
      isCash: true,
      note: '完成新品打样、BOM 建档与认证预审',
    });
    next = {
      ...next,
      products: [
        ...next.products,
        {
          ...tpl,
          saveId: bundle.save.id,
          unlocked: true,
        },
      ],
    };
    onCommit(next);
  };

  return (
    <div className="space-y-4 text-xs text-[#CBD5D0]">
      <div className="flex items-center gap-2 rounded-lg border border-[#24343D] bg-[#141F26] p-3">
        <Layers className="h-4 w-4 text-[#9ED4BD]" />
        <span>多 SKU 产品线矩阵与生命周期管理：并行运营多品类，支持开私模专利保护与产品线切换。</span>
      </div>

      <div className="space-y-2">
        {bundle.products.map((p) => {
          const stage = p.lifecycleStage ?? 'growth';
          const isSelected = bundle.company.selectedProductId === p.id;
          return (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#24343D] bg-[#131C22] p-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{p.name}</span>
                  <span className="rounded bg-[#1E2E37] px-1.5 py-0.5 text-[10px] text-[#9ED4BD]">
                    {stageLabels[stage]}
                  </span>
                  {p.privateMoldPatented && (
                    <span className="rounded bg-[#1B3A2C] px-1.5 py-0.5 text-[10px] text-[#7BE0AD]">
                      ✓ 私模专利护城河
                    </span>
                  )}
                </div>
                <div className="mt-1 tabular-nums text-[11px] text-[#889D94]">
                  采购基准 ¥{p.baseCost} · 终端售价 ¥{p.marketPrice} · 认证 {p.requiredCerts.join('/')}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!p.privateMoldPatented && (
                  <button
                    type="button"
                    disabled={bundle.company.cash < 50000}
                    onClick={() => patentProduct(p.id)}
                    className="rounded border border-[#2C424E] bg-[#1A2830] px-2.5 py-1 text-[11px] text-[#E5A97F] hover:bg-[#233641] disabled:opacity-40"
                  >
                    开私模专利 (¥50,000)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCommit({ ...bundle, company: { ...bundle.company, selectedProductId: p.id } })}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                    isSelected ? 'bg-[#3A5A4D] text-white' : 'bg-[#22313A] text-[#CBD5D0]'
                  }`}
                >
                  {isSelected ? '当前主推 SKU' : '设为主推'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-[#24343D] bg-[#10181D] p-3">
        <div className="mb-2 font-semibold text-[#9ED4BD]">立项研发新产品线（研发费 ¥120,000 / 条）</div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {NEW_SKU_CANDIDATES.map((cand) => {
            const exists = bundle.products.some((p) => p.id === cand.id);
            return (
              <div key={cand.id} className="rounded-lg border border-[#22313A] bg-[#141F26] p-3">
                <div className="font-semibold text-white">{cand.name}</div>
                <div className="mt-1 text-[11px] text-[#889D94]">
                  {cand.category} · 成本 ¥{cand.baseCost} / 售价 ¥{cand.marketPrice}
                </div>
                <button
                  type="button"
                  disabled={exists || bundle.company.cash < 120000}
                  onClick={() => developNewSku(cand)}
                  className="mt-2 rounded bg-[#3A5A4D] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#497060] disabled:opacity-40"
                >
                  {exists ? '已立项量产' : '投入 ¥120,000 立项研发'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function HedgeFinancePanel({
  bundle,
  onCommit,
}: {
  bundle: FullGameBundle;
  onCommit: (next: FullGameBundle) => void;
}) {
  const [lcAmount, setLcAmount] = useState(300000);
  const bs = computeBalanceSheet(bundle);
  const debtRatio = bs.totalAssets > 0 ? Math.round((bs.totalLiabilities / bs.totalAssets) * 100) : 0;

  const issueLC = () => {
    const fee = Math.round(lcAmount * 0.015);
    if (bundle.company.cash < fee) return;
    playWarSound('stamp');
    let next = recordFinancialTx(bundle, {
      type: 'loan_interest',
      source: '企业银行账户',
      destination: '开立国际信用证 L/C 手续费',
      amount: -fee,
      isCash: true,
      note: `开立 ¥${lcAmount.toLocaleString()} 远期信用证（缓解供应商预付款压力）`,
    });
    next = {
      ...next,
      company: {
        ...next.company,
        creditLimit: next.company.creditLimit + lcAmount,
        lcCreditIssued: (next.company.lcCreditIssued ?? 0) + lcAmount,
      },
    };
    onCommit(next);
  };

  const factorAR = () => {
    const receivable = bs.accountsReceivable;
    if (receivable < 10000) return;
    const cashProceeds = Math.round(receivable * 0.92);
    playWarSound('coin');
    let next = recordFinancialTx(bundle, {
      type: 'ar_collection',
      source: '亚马逊/海外应收账款保理机构',
      destination: '企业银行账户',
      amount: cashProceeds,
      isCash: true,
      note: `AR 保理贴现 92% 极速回款（贴现息 8%）`,
    });
    next = {
      ...next,
      company: {
        ...next.company,
        factoringUsed: (next.company.factoringUsed ?? 0) + receivable,
      },
      customerOrders: next.customerOrders.map((o) =>
        o.status === 'fulfilled_ar' ? { ...o, paidAmount: o.totalAmount, status: 'settled' } : o
      ),
    };
    onCommit(next);
  };

  const lockFx = () => {
    if (bundle.company.cash < 15000) return;
    playWarSound('stamp');
    let next = recordFinancialTx(bundle, {
      type: 'survey_academy',
      source: '企业银行账户',
      destination: '远期外汇锁汇保证金 (USD/CNY 7.18)',
      amount: -15000,
      isCash: true,
      note: '锁定未来 90 天结汇汇率 7.18，免疫汇率贬值风险',
    });
    next = {
      ...next,
      company: { ...next.company, fxLockedRate: 7.18, fxLockDaysLeft: 90 },
    };
    onCommit(next);
  };

  return (
    <div className="space-y-4 text-xs text-[#CBD5D0]">
      <div
        className={`flex items-center justify-between rounded-lg border p-3 ${
          debtRatio >= 65
            ? 'border-[#7A3535] bg-[#261416] text-[#F5A3A3]'
            : 'border-[#24343D] bg-[#141F26] text-[#CBD5D0]'
        }`}
      >
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4" />
          <span>
            资产负债率预警：<strong className="tabular-nums">{debtRatio}%</strong>
            {debtRatio >= 65 ? '（高负债警戒！随时面临银行抽贷风险）' : '（财务结构健康）'}
          </span>
        </div>
        <span className="tabular-nums text-[11px]">
          锁汇状态：{bundle.company.fxLockedRate ? `已锁 ${bundle.company.fxLockedRate}` : '未锁汇'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-[#24343D] bg-[#131C22] p-3.5">
          <div className="font-bold text-white">1. 国际信用证（L/C）授信扩容</div>
          <p className="mt-1 text-[11px] text-[#889D94]">
            支付 1.5% 开证费，直接扩充企业采购信用额度，避免现金预付。
          </p>
          <input
            type="number"
            value={lcAmount}
            onChange={(e) => setLcAmount(Math.max(100000, Number(e.target.value) || 100000))}
            className="mt-2 w-full rounded border border-[#2C424E] bg-[#0B1115] px-2.5 py-1 text-white tabular-nums"
          />
          <button
            type="button"
            onClick={issueLC}
            className="mt-2.5 w-full rounded bg-[#3A5A4D] py-1.5 font-semibold text-white hover:bg-[#497060]"
          >
            开立 L/C (手续费 ¥{Math.round(lcAmount * 0.015).toLocaleString()})
          </button>
        </div>

        <div className="rounded-xl border border-[#24343D] bg-[#131C22] p-3.5">
          <div className="font-bold text-white">2. 亚马逊应收账款（AR）保理贴现</div>
          <p className="mt-1 text-[11px] text-[#889D94]">
            将当前待回款 AR（¥{Math.round(bs.accountsReceivable).toLocaleString()}）按 92% 折价秒变现金救急。
          </p>
          <button
            type="button"
            disabled={bs.accountsReceivable < 10000}
            onClick={factorAR}
            className="mt-6 w-full rounded bg-[#C47A53] py-1.5 font-semibold text-white hover:bg-[#D08862] disabled:opacity-40"
          >
            立即贴现回血 ¥{Math.round(bs.accountsReceivable * 0.92).toLocaleString()}
          </button>
        </div>

        <div className="rounded-xl border border-[#24343D] bg-[#131C22] p-3.5">
          <div className="font-bold text-white">3. 远期外汇锁汇合约（USD/CNY）</div>
          <p className="mt-1 text-[11px] text-[#889D94]">
            支付 ¥15,000 期权费，锁定未来 90 天美元结汇汇率 7.18，对冲汇兑损失。
          </p>
          <button
            type="button"
            disabled={!!bundle.company.fxLockedRate || bundle.company.cash < 15000}
            onClick={lockFx}
            className="mt-6 w-full rounded border border-[#2C424E] bg-[#1A2830] py-1.5 font-semibold text-[#9ED4BD] hover:bg-[#233641] disabled:opacity-40"
          >
            {bundle.company.fxLockedRate ? '已锁定远期汇率 7.18' : '签署 90 天锁汇合约'}
          </button>
        </div>
      </div>
    </div>
  );
}
