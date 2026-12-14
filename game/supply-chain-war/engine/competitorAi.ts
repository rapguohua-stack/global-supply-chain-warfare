import type { FullGameBundle, WorldEventRecord } from '../types';
import { nextRandom } from './prng';

export interface CompetitorStepResult {
  competitors: FullGameBundle['competitors'];
  marketDemandFactor: number;
  triggeredEvent?: WorldEventRecord;
  logNote?: string;
  nextPrng: number;
}

/**
 * 四大竞争集团动态 AI 博弈引擎
 * - cost (华东制造集团): 价格战与整柜压价
 * - quality (珠三角精工集团): AQL 升级与专利壁垒
 * - logistics (环球履约集团): 海外仓扩建与 2-Day 履约抢单
 * - marketing (新锐出海集团): 社媒投放与品牌溢价冲击
 */
export function runCompetitorAiStep(
  bundle: FullGameBundle,
  prngState: number
): CompetitorStepResult {
  const day = bundle.save.currentDay;
  let prng = prngState;
  let demandFactor = 1.0;
  let triggeredEvent: WorldEventRecord | undefined;
  const actions: string[] = [];

  const updated = bundle.competitors.map((comp) => {
    const r = nextRandom(prng);
    prng = r.nextState;
    const nextComp = { ...comp };

    // 当玩家信誉高或营收增长时，对手反制概率提升
    const playerThreat = bundle.company.reputation >= 75 ? 0.12 : 0;

    if (comp.archetype === 'cost' && r.value < 0.42 + playerThreat) {
      nextComp.priceIndex = Math.max(0.78, Number((comp.priceIndex - 0.03).toFixed(2)));
      nextComp.marketSharePct = Math.min(36, Number((comp.marketSharePct + 0.4).toFixed(1)));
      nextComp.lastAction = `第${day}天发起成本战：整柜直降报价指数至 ${nextComp.priceIndex}`;
      demandFactor *= 0.96;
      actions.push(`${comp.name}降价抢单`);
      if (r.value < 0.14 && !bundle.worldEvents.some((e) => !e.resolved && e.category === 'competitor')) {
        triggeredEvent = {
          id: `ev-comp-${day}`,
          saveId: bundle.save.id,
          day,
          title: `竞争警报：${comp.name}发起价格倾销`,
          category: 'competitor',
          description: `${comp.name}依托华东产业带整柜优势将终端报价压低至行业基准 ${Math.round(nextComp.priceIndex * 100)}%，正在抢夺北美大客户订单。`,
          resolved: false,
          options: [
            {
              label: '投入 ¥60,000 做产品差异化与包装升级（保利润率）',
              cashDelta: -60000,
              repDelta: 4,
              outcome: '成功稳住中高端客户，品牌信誉 +4',
            },
            {
              label: '暂不跟进价格战，专注清理高周转现金流',
              cashDelta: 0,
              repDelta: -2,
              outcome: '短期流失部分价格敏感订单，信誉 -2',
            },
          ],
        };
      }
    } else if (comp.archetype === 'quality' && r.value < 0.38) {
      nextComp.priceIndex = Math.min(1.18, Number((comp.priceIndex + 0.02).toFixed(2)));
      nextComp.lastAction = `第${day}天推行 AQL 1.0 严检，巩固高端渠道溢价`;
    } else if (comp.archetype === 'logistics' && r.value < 0.35 + playerThreat) {
      nextComp.warehouseCount = Math.min(8, comp.warehouseCount + 1);
      nextComp.marketSharePct = Math.min(30, Number((comp.marketSharePct + 0.5).toFixed(1)));
      nextComp.lastAction = `第${day}天新增第 ${nextComp.warehouseCount} 座北美前置仓，承诺 48h 达`;
      actions.push(`${comp.name}扩仓`);
    } else if (comp.archetype === 'marketing' && r.value < 0.4) {
      nextComp.marketSharePct = Math.min(35, Number((comp.marketSharePct + 0.7).toFixed(1)));
      nextComp.cash = Math.max(500000, nextComp.cash - 120000);
      nextComp.lastAction = `第${day}天加大 TikTok/KOL 投放，市占率升至 ${nextComp.marketSharePct}%`;
      demandFactor *= 0.98;
    }

    return nextComp;
  });

  return {
    competitors: updated,
    marketDemandFactor: Number(demandFactor.toFixed(3)),
    triggeredEvent,
    logNote: actions.length > 0 ? actions.join('；') : undefined,
    nextPrng: prng,
  };
}
