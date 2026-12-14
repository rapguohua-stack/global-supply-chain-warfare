import type { FullGameBundle, WorldEventRecord } from '../types';
import { nextRandom } from '../engine/prng';

export interface PolicyTemplate {
  code: string;
  title: string;
  category: WorldEventRecord['category'];
  description: string;
  tariffUsDelta?: number;
  tariffEuDelta?: number;
  oceanIndexMult?: number;
  airIndexMult?: number;
  options: NonNullable<WorldEventRecord['options']>;
}

export const WORLD_POLICY_TEMPLATES: PolicyTemplate[] = [
  {
    code: 'DE_MINIMIS_2026',
    title: '政策风暴：美国 De Minimis ($800 免税) 通道全面收紧',
    category: 'policy',
    description:
      'CBP 正式取消部分中国原产直邮小包 $800 免税豁免并加强 T86 清关逐票查验，直邮成本飙升，海外仓备货优势放大。',
    tariffUsDelta: 4.5,
    airIndexMult: 1.25,
    options: [
      {
        label: '立即支付 ¥85,000 升级一般贸易 + 海外仓集中清关（IOR 合规）',
        cashDelta: -85000,
        repDelta: 5,
        outcome: '成功切入正规海外仓履约，规避直邮查验扣货风险',
      },
      {
        label: '维持小包试探发货，自行承担抽检补税风险',
        cashDelta: -25000,
        repDelta: -4,
        outcome: '部分包裹被 CBP 退运并产生滞留罚金，客户满意度下降',
      },
    ],
  },
  {
    code: 'SECTION_301_232',
    title: '关税冲击：美国 301 / 232 钢铝衍生品附加税稽查',
    category: 'policy',
    description:
      '美方海关对不锈钢制品及金属衍生品启动 232 核查并叠加 301 税率，同时严查第三国转口原产地证明（COO）。',
    tariffUsDelta: 7.5,
    options: [
      {
        label: '聘请报关行合规重归类 HS 编码并补充熔炼原产地声明（¥55,000）',
        cashDelta: -55000,
        repDelta: 4,
        outcome: '通过 CBP 审计，保住清关通道与大客户授信',
      },
      {
        label: '低报货值冲关赌抽检率',
        cashDelta: -140000,
        repDelta: -10,
        outcome: '被海关系统风控拦截！触发高额罚金与企业信用降级',
      },
    ],
  },
  {
    code: 'IOR_BOND_AUDIT',
    title: '清关合规：外国进口商（Foreign IOR）与 Continuous Bond 核验',
    category: 'policy',
    description:
      '美国海关要求跨境卖家提供合规 IOR 主体及足额年度海关保证金（Continuous Bond），未合规货柜禁止提柜。',
    options: [
      {
        label: '购买年度 Continuous Bond 并绑定持牌清关代理（¥32,000）',
        cashDelta: -32000,
        repDelta: 3,
        outcome: '清关效率提升，避免洛杉矶港产生高额 D&D 滞港滞箱费',
      },
      {
        label: '临时借用货代抬头清关（产生单票加急费与冻结风险）',
        cashDelta: -68000,
        repDelta: -3,
        outcome: '柜子在码头压港 5 天，额外支付了滞港费',
      },
    ],
  },
  {
    code: 'EU_EPR_CARM',
    title: '欧美合规：欧盟 EPR 包装法与加拿大 CARM 税务系统强制上线',
    category: 'policy',
    description:
      '平台强制核验德国/法国 EPR 包装回收号（LUCID）及加拿大边境局 CARM 进口商账户，未登记商品将面临下架禁售。',
    tariffEuDelta: 2.0,
    options: [
      {
        label: '完成 EPR 注册与 CARM 保证金授权（¥42,000）',
        cashDelta: -42000,
        repDelta: 4,
        outcome: '欧洲与加拿大站点保持正常在售，合规护城河建立',
      },
      {
        label: '暂缓注册，先停售欧加市场',
        cashDelta: 0,
        repDelta: -3,
        outcome: '错失欧加旺季窗口，库存周转放缓',
      },
    ],
  },
  {
    code: 'PORT_STRIKE_ROLLOVER',
    title: '物流危机：美西码头工会怠工与船公司爆舱甩柜（Roll-over）',
    category: 'logistics',
    description:
      '洛杉矶/长滩港作业效率下降 35%，本周盐田出发的多班快船出现甩柜延误，海运即期运价跳涨。',
    oceanIndexMult: 1.32,
    options: [
      {
        label: '追加 ¥95,000 锁舱保柜并切分 20% 紧急空运补货',
        cashDelta: -95000,
        repDelta: 5,
        outcome: '保住主力链接不断货，大客户履约率 100%',
      },
      {
        label: '原地等待下周船期（延误交期但省运费）',
        cashDelta: 0,
        repDelta: -5,
        outcome: '在途周期拉长 10 天，部分海外仓断货',
      },
    ],
  },
  {
    code: 'PLATFORM_TRO_FREEZE',
    title: '合规暗礁：平台专利/外观 TRO 临时限制令预警',
    category: 'market',
    description:
      '竞对联合海外律所对热销款外观发起 TRO 投诉，若不及时提供独立设计底稿与不侵权比对报告，回款账户将被冻结。',
    options: [
      {
        label: '委托跨境知识产权律师提交 FTO 不侵权抗辩（¥75,000）',
        cashDelta: -75000,
        repDelta: 3,
        outcome: '成功解除平台资金冻结，保障应收账款正常回款',
      },
      {
        label: '放弃该批次链接并折价清货撤离',
        cashDelta: -110000,
        repDelta: -6,
        outcome: '库存折价处理产生亏损，品牌信誉受损',
      },
    ],
  },
];

export function maybeTriggerWorldEvent(
  bundle: FullGameBundle,
  prngState: number
): {
  event?: WorldEventRecord;
  marketPatch?: Partial<FullGameBundle['market']>;
  nextPrng: number;
} {
  const day = bundle.save.currentDay;
  // 每 12 天检查一次是否触发政策/物流事件，且同时最多存在 2 个未处理事件
  const unresolvedCount = bundle.worldEvents.filter((e) => !e.resolved).length;
  if (day < 6 || day % 12 !== 0 || unresolvedCount >= 2) {
    return { nextPrng: prngState };
  }

  const r = nextRandom(prngState);
  if (r.value > 0.72) {
    return { nextPrng: r.nextState };
  }

  const idx = Math.floor(r.value * WORLD_POLICY_TEMPLATES.length) % WORLD_POLICY_TEMPLATES.length;
  const tpl = WORLD_POLICY_TEMPLATES[idx];

  const event: WorldEventRecord = {
    id: `ev-world-${day}-${tpl.code}`,
    saveId: bundle.save.id,
    day,
    title: tpl.title,
    category: tpl.category,
    description: tpl.description,
    resolved: false,
    options: tpl.options,
  };

  const marketPatch: Partial<FullGameBundle['market']> = {};
  if (tpl.tariffUsDelta) {
    marketPatch.tariffUsPct = Number((bundle.market.tariffUsPct + tpl.tariffUsDelta).toFixed(1));
  }
  if (tpl.tariffEuDelta) {
    marketPatch.tariffEuPct = Number((bundle.market.tariffEuPct + tpl.tariffEuDelta).toFixed(1));
  }
  if (tpl.oceanIndexMult) {
    marketPatch.oceanFreightIndex = Number(
      Math.min(2.4, bundle.market.oceanFreightIndex * tpl.oceanIndexMult).toFixed(2)
    );
  }
  if (tpl.airIndexMult) {
    marketPatch.airFreightIndex = Number(
      Math.min(2.4, bundle.market.airFreightIndex * tpl.airIndexMult).toFixed(2)
    );
  }

  return { event, marketPatch, nextPrng: r.nextState };
}
