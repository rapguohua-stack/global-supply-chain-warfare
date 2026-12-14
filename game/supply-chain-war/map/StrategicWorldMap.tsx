'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeftRight,
  Minus,
  Plus,
  RotateCcw,
  Ship,
  X,
} from 'lucide-react';
import type { EconomicRegion, MarketConditionRecord, ShipmentRecord } from '../types';

export interface MapHubNode {
  id: string;
  name: string;
  region: EconomicRegion;
  regionLabel: string;
  x: number;
  y: number;
  labelDx?: number;
  labelDy?: number;
  transportCost: string;
  capacityPerDay: string;
  handlingDays: string;
  storageCapacity: string;
  congestionPct: number;
  partners: string[];
  regionalRisk: string;
}

export interface ChokepointNode {
  id: 'cp_suez' | 'cp_panama' | 'cp_malacca';
  name: string;
  x: number;
  y: number;
  normalDesc: string;
  blockedDesc: string;
  etaPenaltyDays: number;
  costSurchargePct: number;
}

export const STRATEGIC_CHOKEPOINTS: ChokepointNode[] = [
  {
    id: 'cp_suez',
    name: '红海-苏伊士运河',
    x: 682,
    y: 238,
    normalDesc: '苏伊士运河正常通航，亚欧海运基准航程 30~34 天',
    blockedDesc: '地缘封锁迫使船司绕行好望角：欧线航程 +14 天，海运费 +45%',
    etaPenaltyDays: 14,
    costSurchargePct: 45,
  },
  {
    id: 'cp_panama',
    name: '巴拿马运河',
    x: 295,
    y: 318,
    normalDesc: '巴拿马运河水位正常，美东全水路航线准班率 86%',
    blockedDesc: '极端干旱限流排队：美东萨凡纳/纽约航程 +9 天，运价 +28%',
    etaPenaltyDays: 9,
    costSurchargePct: 28,
  },
  {
    id: 'cp_malacca',
    name: '马六甲海峡',
    x: 912,
    y: 332,
    normalDesc: '马六甲咽喉航道通行顺畅，东南亚与欧线中转正常',
    blockedDesc: '航道拥堵与护航险上浮：东南亚/欧线拥堵 +18%，战争险 +8%',
    etaPenaltyDays: 4,
    costSurchargePct: 12,
  },
];

export const MAP_HUBS: MapHubNode[] = [
  {
    id: 'port_yt',
    name: '深圳盐田港',
    region: 'south_china',
    regionLabel: '华南制造与出海枢纽',
    x: 966,
    y: 248,
    labelDx: 38,
    labelDy: 14,
    transportCost: '美森快船 ¥13.5/kg · 普船 ¥1,150/CBM',
    capacityPerDay: '42,000 TEU / 日',
    handlingDays: '1.5 天（装船/报关）',
    storageCapacity: '180,000 托盘保税区',
    congestionPct: 18,
    partners: ['盐田国际码头', '美森直航代理', '顺丰国际'],
    regionalRisk: '台风季偶发封港；春节前 2 周爆舱甩柜高发',
  },
  {
    id: 'mfg_dg',
    name: '东莞制造基地',
    region: 'south_china',
    regionLabel: '华南产业带核心',
    x: 942,
    y: 230,
    labelDx: -42,
    labelDy: -10,
    transportCost: '拖车至盐田 ¥1,400/柜',
    capacityPerDay: '120,000 件日产能',
    handlingDays: '1.0 天（工厂装柜）',
    storageCapacity: '65,000 托盘成品仓',
    congestionPct: 12,
    partners: ['精密五金/3C 产业集群', 'SGS 驻厂验货'],
    regionalRisk: '旺季熟练工短缺与原材料涨价传导',
  },
  {
    id: 'port_nb',
    name: '宁波舟山港',
    region: 'east_china',
    regionLabel: '华东制造与出口枢纽',
    x: 1004,
    y: 200,
    labelDx: 40,
    labelDy: -8,
    transportCost: 'OA联盟普船 ¥1,050/CBM · 40HQ $2,650',
    capacityPerDay: '48,000 TEU / 日',
    handlingDays: '2.0 天',
    storageCapacity: '210,000 托盘堆场',
    congestionPct: 22,
    partners: ['COSCO 中远海运', '马士基华东专线', 'OOCL'],
    regionalRisk: '东海雾季锚地排队；需提前锁定 VGM 截单',
  },
  {
    id: 'hub_yw',
    name: '义乌集散中心',
    region: 'east_china',
    regionLabel: '华东小商品与拼箱枢纽',
    x: 970,
    y: 188,
    labelDx: -38,
    labelDy: -12,
    transportCost: 'LCL 拼箱 ¥680/CBM · 中欧班列集结',
    capacityPerDay: '32,000 票拼箱 / 日',
    handlingDays: '1.5 天（集货装箱）',
    storageCapacity: '110,000 托盘拼箱仓',
    congestionPct: 19,
    partners: ['义乌国际陆港', '菜鸟跨境集运'],
    regionalRisk: '小批量多 SKU 混装易触发海关查验连带压柜',
  },
  {
    id: 'port_hp',
    name: '越南海防港',
    region: 'southeast_asia',
    regionLabel: '东南亚近岸制造',
    x: 922,
    y: 266,
    labelDx: -36,
    labelDy: 14,
    transportCost: '美线 40HQ $3,150（规避部分 301）',
    capacityPerDay: '14,000 TEU / 日',
    handlingDays: '2.5 天',
    storageCapacity: '48,000 托盘堆场',
    congestionPct: 27,
    partners: ['海防新港', '中越陆海联运车队'],
    regionalRisk: '本地配套供应链不齐，核心料件仍依赖华南转运',
  },
  {
    id: 'port_lcb',
    name: '泰国林查班港',
    region: 'southeast_asia',
    regionLabel: '东南亚制造基地',
    x: 890,
    y: 294,
    labelDx: -42,
    labelDy: -10,
    transportCost: '美线 40HQ $3,300 · 关税优势明显',
    capacityPerDay: '21,000 TEU / 日',
    handlingDays: '2.2 天',
    storageCapacity: '70,000 托盘堆场',
    congestionPct: 24,
    partners: ['Hutchison 林查班码头', '泰国工业园专车'],
    regionalRisk: '雨季内陆拖车运力紧张；需严控 COO 原产地比例',
  },
  {
    id: 'port_pk',
    name: '马来西亚巴生港',
    region: 'southeast_asia',
    regionLabel: '东南亚中转枢纽',
    x: 892,
    y: 344,
    labelDx: -44,
    labelDy: 14,
    transportCost: '欧亚中转 +$360/柜',
    capacityPerDay: '34,000 TEU / 日',
    handlingDays: '2.0 天',
    storageCapacity: '125,000 托盘自贸区',
    congestionPct: 28,
    partners: ['Westports 巴生西港', 'CMA CGM 支线'],
    regionalRisk: '受马六甲海峡航道拥堵与驳船衔接延误影响',
  },
  {
    id: 'port_sg',
    name: '新加坡转运港',
    region: 'southeast_asia',
    regionLabel: '全球超级中转港',
    x: 938,
    y: 356,
    labelDx: 38,
    labelDy: 16,
    transportCost: '中转加价 +$420/柜',
    capacityPerDay: '52,000 TEU / 日',
    handlingDays: '2.5 天',
    storageCapacity: '140,000 托盘自贸区',
    congestionPct: 36,
    partners: ['PSA 新加坡港务', 'PIL 太平船务'],
    regionalRisk: '虚假“换柜洗产地”遭 CBP 40% 反规避重税稽查',
  },
  {
    id: 'port_jba',
    name: '迪拜杰贝阿里港',
    region: 'middle_east',
    regionLabel: '中东与欧非中转枢纽',
    x: 742,
    y: 256,
    labelDx: 42,
    labelDy: 14,
    transportCost: '中东专线 40HQ $2,400 · 转欧洲海空联运',
    capacityPerDay: '39,000 TEU / 日',
    handlingDays: '1.8 天',
    storageCapacity: '150,000 托盘 JAFZA 自贸仓',
    congestionPct: 17,
    partners: ['DP World', '阿联酋海空联运枢纽'],
    regionalRisk: '红海危机期间承担亚欧“海运+空运”应急分流中心',
  },
  {
    id: 'port_la',
    name: '美国洛杉矶/长滩港',
    region: 'north_america',
    regionLabel: '美西门户',
    x: 158,
    y: 218,
    labelDx: -46,
    labelDy: 16,
    transportCost: '目的港 THC $380/柜 · 拖车 $650',
    capacityPerDay: '36,000 TEU / 日',
    handlingDays: '2.5 天（含 4 天免堆期）',
    storageCapacity: '95,000 托盘码头堆场',
    congestionPct: 44,
    partners: ['Matson CLX 专属泊位', 'ONT8 尾程车队'],
    regionalRisk: 'ILWU 码头工会怠工风险；超 Free Time 触发天价 D&D',
  },
  {
    id: 'wh_mty',
    name: '墨西哥蒙特雷近岸仓',
    region: 'north_america',
    regionLabel: 'USMCA 近岸枢纽',
    x: 206,
    y: 266,
    labelDx: -36,
    labelDy: 16,
    transportCost: '美墨陆运跨境至德州 $950/车',
    capacityPerDay: '6,500 件履约 / 日',
    handlingDays: '1.5 天',
    storageCapacity: '38,000 库位',
    congestionPct: 21,
    partners: ['拉雷多口岸清关行', '北美近岸 3PL'],
    regionalRisk: '美方紧盯 USMCA 原产地规则与墨境公路治安',
  },
  {
    id: 'wh_chi',
    name: '美国芝加哥内陆仓',
    region: 'north_america',
    regionLabel: '北美中西部枢纽',
    x: 256,
    y: 172,
    labelDx: 0,
    labelDy: -14,
    transportCost: '美西海铁联运 +$1,100/柜 · 本土尾程 -18%',
    capacityPerDay: '8,500 件出库 / 日',
    handlingDays: '1.0 天',
    storageCapacity: '45,000 库位',
    congestionPct: 16,
    partners: ['UPS 中西部枢纽', 'FedEx Ground'],
    regionalRisk: '暴雪季铁路延误；需缴存合规 IOR 与 Customs Bond',
  },
  {
    id: 'wh_tor',
    name: '加拿大多伦多/温哥华仓',
    region: 'north_america',
    regionLabel: '加拿大核心枢纽',
    x: 242,
    y: 122,
    labelDx: 0,
    labelDy: -14,
    transportCost: '加拿大 CARM 进口清关 · 尾程较美线 +15%',
    capacityPerDay: '5,200 件出库 / 日',
    handlingDays: '1.5 天',
    storageCapacity: '32,000 库位',
    congestionPct: 19,
    partners: ['Canada Post', '温哥华港务局'],
    regionalRisk: '必须完成 CARM 进口商保证金绑定，否则禁止放行',
  },
  {
    id: 'port_sav',
    name: '美国萨凡纳港',
    region: 'north_america',
    regionLabel: '美东南部枢纽',
    x: 294,
    y: 236,
    labelDx: 36,
    labelDy: 15,
    transportCost: '美东全水路 $3,900/40HQ',
    capacityPerDay: '16,500 TEU / 日',
    handlingDays: '2.0 天',
    storageCapacity: '72,000 托盘堆场',
    congestionPct: 29,
    partners: ['Georgia Ports Authority', '美东 FBA 专线'],
    regionalRisk: '受巴拿马运河限流及夏秋飓风季影响显著',
  },
  {
    id: 'port_nyc',
    name: '美国纽约/新泽西港',
    region: 'north_america',
    regionLabel: '美东最大消费门户',
    x: 326,
    y: 184,
    labelDx: 44,
    labelDy: -6,
    transportCost: '美东 40HQ $4,150 · 拖车成本高',
    capacityPerDay: '26,000 TEU / 日',
    handlingDays: '2.5 天',
    storageCapacity: '88,000 托盘堆场',
    congestionPct: 38,
    partners: ['APM Terminals', '美东超大件海外仓'],
    regionalRisk: '码头拥堵与 ILA 东海岸工会谈判波动',
  },
  {
    id: 'port_fxt',
    name: '英国菲利克斯托港',
    region: 'europe',
    regionLabel: '英国独立清关区',
    x: 540,
    y: 122,
    labelDx: -42,
    labelDy: -10,
    transportCost: '英线 40HQ $3,650 · 脱欧独立 VAT 20%',
    capacityPerDay: '15,000 TEU / 日',
    handlingDays: '2.2 天',
    storageCapacity: '60,000 托盘堆场',
    congestionPct: 31,
    partners: ['UK Border Force', '英国本土海外仓'],
    regionalRisk: '英欧脱欧后独立清关，严查 PVA 递延与 UKCA',
  },
  {
    id: 'port_rtm',
    name: '荷兰鹿特丹港',
    region: 'europe',
    regionLabel: '欧洲大陆门户',
    x: 584,
    y: 146,
    labelDx: 0,
    labelDy: 16,
    transportCost: '欧线 40HQ $3,400 · 进口 VAT 19%~21%',
    capacityPerDay: '38,000 TEU / 日',
    handlingDays: '2.0 天',
    storageCapacity: '160,000 托盘保税仓',
    congestionPct: 26,
    partners: ['DHL Global Forwarding', '鹿特丹保税分拨中心'],
    regionalRisk: '红海绕行好望角 +14 天；强制核查欧盟 EPR/CE',
  },
  {
    id: 'port_ham',
    name: '德国汉堡港',
    region: 'europe',
    regionLabel: '中欧与德语区枢纽',
    x: 626,
    y: 120,
    labelDx: 40,
    labelDy: -10,
    transportCost: '德线 40HQ $3,550 · WEEE/LUCID 严审',
    capacityPerDay: '24,000 TEU / 日',
    handlingDays: '2.0 天',
    storageCapacity: '95,000 托盘堆场',
    congestionPct: 25,
    partners: ['HHLA 汉堡港务', '德国本地 FBA 车队'],
    regionalRisk: '德国海关对 LUCID 包装法与电池法抽检极为严格',
  },
];

const ROUTES = [
  { id: 'r_yt_la', name: '华南盐田 → 美西洛杉矶（快船主力线）', from: 'port_yt', to: 'port_la', eta: '14~18 天', costIdx: '时效最优', chokepoints: [] as string[], curveY: -80 },
  { id: 'r_nb_sav', name: '华东宁波 → 美东萨凡纳（全水路经巴拿马）', from: 'port_nb', to: 'port_sav', eta: '28~34 天', costIdx: '受巴拿马运河限流影响', chokepoints: ['cp_panama'], curveY: 110 },
  { id: 'r_yt_rtm', name: '华南盐田 → 欧洲鹿特丹（欧线经马六甲+苏伊士）', from: 'port_yt', to: 'port_rtm', eta: '32~46 天', costIdx: '受红海绕行与马六甲影响', chokepoints: ['cp_malacca', 'cp_suez'], curveY: -55 },
  { id: 'r_yt_jba', name: '华南盐田 → 迪拜杰贝阿里（海空应急分流线）', from: 'port_yt', to: 'port_jba', eta: '16~20 天', costIdx: '规避红海封锁备选线', chokepoints: ['cp_malacca'], curveY: 55 },
];

export default function StrategicWorldMap({
  shipments,
  market,
  activeRouteId,
  onSelectRoute,
}: {
  shipments: ShipmentRecord[];
  market: MarketConditionRecord;
  activeRouteId: string;
  onSelectRoute: (routeId: string) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedHub, setSelectedHub] = useState<MapHubNode | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [blockedChokepoints, setBlockedChokepoints] = useState<Record<string, boolean>>({
    cp_suez: true,
    cp_panama: false,
    cp_malacca: false,
  });
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);

  const activeRoute = ROUTES.find((r) => r.id === activeRouteId) ?? ROUTES[0];

  const toggleChokepoint = (id: string) => {
    setBlockedChokepoints((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#060D17] via-[#091423] to-[#0B192C] select-none">
      {/* 顶部左：缩放 + 航线切换 */}
      <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-cyan-400/25 bg-[#0E1726]/90 px-2 py-1 text-sm text-slate-200 backdrop-blur-md">
          <button type="button" onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))} className="p-1 hover:text-cyan-300" title="放大">
            <Plus className="h-4 w-4" />
          </button>
          <span className="w-11 text-center font-mono text-xs tabular-nums text-cyan-300">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.2).toFixed(2))))} className="p-1 hover:text-cyan-300" title="缩小">
            <Minus className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="p-1 hover:text-cyan-300" title="重置视角">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowCompare((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#0E1726]/90 px-3 py-1.5 text-xs font-semibold text-amber-300 backdrop-blur-md hover:bg-[#17253B]"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          {activeRoute.name.split('（')[0]}
        </button>

        <div className="rounded-lg border border-cyan-400/20 bg-[#0E1726]/85 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-md">
          {market.seasonName} · 需求 <strong className="font-mono text-emerald-400">{market.demandIndex}x</strong> · 海运{' '}
          <strong className="font-mono text-amber-400">{market.oceanFreightIndex}x</strong>
        </div>
      </div>

      {/* 顶部右：三大战略咽喉控制条 */}
      <div className="absolute right-3 top-3 z-20 flex flex-wrap items-center gap-1.5 rounded-lg border border-cyan-400/20 bg-[#0E1726]/90 p-1.5 backdrop-blur-md">
        {STRATEGIC_CHOKEPOINTS.map((cp) => {
          const blocked = !!blockedChokepoints[cp.id];
          return (
            <button
              key={cp.id}
              type="button"
              onClick={() => toggleChokepoint(cp.id)}
              title={blocked ? cp.blockedDesc : cp.normalDesc}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition ${
                blocked
                  ? 'border border-red-500/50 bg-red-950/80 text-red-300'
                  : 'border border-emerald-500/30 bg-emerald-950/50 text-emerald-300'
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              {cp.name}: {blocked ? `+${cp.etaPenaltyDays}天` : '通畅'}
            </button>
          );
        })}
      </div>

      {/* 航线切换下拉浮层 */}
      {showCompare && (
        <div className="absolute left-3 top-14 z-30 w-96 rounded-xl border border-cyan-400/30 bg-[#0E1726]/95 p-4 text-sm shadow-2xl backdrop-blur-md">
          <div className="mb-2.5 font-semibold text-amber-300">切换主干海运航线网络</div>
          <div className="space-y-2">
            {ROUTES.map((r) => {
              const extraDays = r.chokepoints.reduce(
                (acc, cpId) =>
                  acc + (blockedChokepoints[cpId] ? STRATEGIC_CHOKEPOINTS.find((c) => c.id === cpId)?.etaPenaltyDays ?? 0 : 0),
                0
              );
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    onSelectRoute(r.id);
                    setShowCompare(false);
                  }}
                  className={`w-full rounded-lg border p-2.5 text-left transition ${
                    r.id === activeRoute.id
                      ? 'border-cyan-400/60 bg-cyan-950/40 text-white'
                      : 'border-slate-700/70 bg-[#0A111D] text-slate-300 hover:border-cyan-400/40'
                  }`}
                >
                  <div className="text-xs font-semibold">{r.name}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    航程 {r.eta} {extraDays > 0 ? `(含咽喉绕行 +${extraDays} 天)` : ''} · {r.costIdx}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 高精度矢量世界海岸线 + 动态发光航线 SVG */}
      <div
        className="h-full w-full cursor-grab active:cursor-grabbing"
        onWheel={(e) => {
          e.preventDefault();
          setZoom((z) => Math.max(0.7, Math.min(2.2, Number((z + (e.deltaY < 0 ? 0.12 : -0.12)).toFixed(2)))));
        }}
        onPointerDown={(e) => {
          dragRef.current = { sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPan({
            x: dragRef.current.px + (e.clientX - dragRef.current.sx),
            y: dragRef.current.py + (e.clientY - dragRef.current.sy),
          });
        }}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerLeave={() => { dragRef.current = null; }}
      >
        <svg viewBox="0 0 1200 560" className="h-full w-full">
          <defs>
            <radialGradient id="oceanGlow" cx="50%" cy="45%" r="65%">
              <stop offset="0%" stopColor="#122945" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#060D17" stopOpacity="0" />
            </radialGradient>
            <filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`} style={{ transformOrigin: '600px 280px' }}>
            <rect x="-200" y="-200" width="1600" height="1000" fill="url(#oceanGlow)" />

            {/* 经纬度战术网格线 */}
            {Array.from({ length: 13 }).map((_, i) => (
              <line key={`gx-${i}`} x1={i * 100} y1="0" x2={i * 100} y2="560" stroke="#16283E" strokeWidth="0.8" strokeDasharray="3 5" />
            ))}
            {Array.from({ length: 7 }).map((_, i) => (
              <line key={`gy-${i}`} x1="0" y1={i * 90} x2="1200" y2={i * 90} stroke="#16283E" strokeWidth="0.8" strokeDasharray="3 5" />
            ))}

            {/* 真实大洲矢量海岸线轮廓 */}
            {/* 北美洲 */}
            <path
              d="M72,92 L120,68 L220,58 L305,65 L350,95 L322,135 L348,158 L335,195 L302,245 L278,255 L268,282 L245,295 L220,285 L182,258 L152,226 L138,185 L112,148 L75,115 Z"
              fill="#112236"
              stroke="#2A4D70"
              strokeWidth="1.4"
            />
            {/* 南美洲 */}
            <path
              d="M295,318 L352,322 L392,358 L412,402 L386,458 L345,515 L312,518 L305,455 L286,390 L282,340 Z"
              fill="#112236"
              stroke="#2A4D70"
              strokeWidth="1.4"
            />
            {/* 欧洲（含英伦三岛） */}
            <path
              d="M526,108 L554,104 L558,136 L528,138 Z M558,155 L574,105 L615,72 L670,68 L695,105 L685,152 L654,175 L615,182 L578,190 L554,178 Z"
              fill="#12253A"
              stroke="#2D557C"
              strokeWidth="1.4"
            />
            {/* 非洲 */}
            <path
              d="M555,204 L625,198 L682,224 L708,268 L688,332 L658,415 L622,455 L595,435 L580,362 L548,308 L525,260 L534,225 Z"
              fill="#102033"
              stroke="#254463"
              strokeWidth="1.3"
            />
            {/* 亚洲（含中东、中国、东南亚与日韩） */}
            <path
              d="M685,102 L795,72 L945,74 L1065,100 L1080,145 L1035,175 L1018,225 L978,265 L938,295 L915,342 L882,328 L868,285 L818,298 L778,262 L732,272 L695,232 L682,170 Z"
              fill="#122834"
              stroke="#2F6B68"
              strokeWidth="1.5"
            />
            {/* 马来群岛 & 大洋洲 */}
            <path
              d="M925,365 L995,358 L1018,382 L942,388 Z M980,418 L1075,410 L1108,456 L1085,505 L1005,498 L968,455 Z"
              fill="#112236"
              stroke="#2A4D70"
              strokeWidth="1.3"
            />

            {/* 大洲战术水印 */}
            <text x="195" y="148" className="fill-cyan-500/25 text-[13px] font-bold tracking-[0.2em]">NORTH AMERICA</text>
            <text x="586" y="96" className="fill-cyan-500/25 text-[12px] font-bold tracking-[0.2em]">EUROPE</text>
            <text x="790" y="156" className="fill-emerald-400/25 text-[14px] font-bold tracking-[0.25em]">EAST & SOUTH ASIA</text>

            {/* 贝塞尔曲线航线 + 动态发光流动粒子 */}
            {ROUTES.map((r) => {
              const f = MAP_HUBS.find((h) => h.id === r.from)!;
              const t = MAP_HUBS.find((h) => h.id === r.to)!;
              const isAct = r.id === activeRoute.id;
              const impacted = r.chokepoints.some((cp) => blockedChokepoints[cp]);
              const d = `M${f.x},${f.y} Q${(f.x + t.x) / 2},${(f.y + t.y) / 2 + r.curveY} ${t.x},${t.y}`;
              return (
                <g key={r.id}>
                  <path
                    id={`route-path-${r.id}`}
                    d={d}
                    fill="none"
                    stroke={impacted ? '#EF4444' : isAct ? '#38BDF8' : '#244A68'}
                    strokeWidth={isAct ? 2.6 : 1.4}
                    strokeDasharray={impacted ? '6 5' : isAct ? undefined : '4 4'}
                    filter={isAct ? 'url(#neonGlow)' : undefined}
                  />
                  {/* 流动发光光点粒子 */}
                  <circle r={isAct ? 4 : 2.6} fill={impacted ? '#F59E0B' : '#38BDF8'} filter="url(#neonGlow)">
                    <animateMotion dur={isAct ? '5.5s' : '8s'} repeatCount="indefinite" path={d} />
                  </circle>
                </g>
              );
            })}

            {/* 3 大战略咽喉警戒光圈 */}
            {STRATEGIC_CHOKEPOINTS.map((cp) => {
              const blocked = !!blockedChokepoints[cp.id];
              return (
                <g key={cp.id} className="cursor-pointer" onClick={() => toggleChokepoint(cp.id)}>
                  {blocked && (
                    <circle cx={cp.x} cy={cp.y} r="18" fill="none" stroke="#EF4444" strokeWidth="1.5" strokeOpacity="0.6">
                      <animate attributeName="r" values="10;22;10" dur="2.2s" repeatCount="indefinite" />
                      <animate attributeName="opacity" values="0.9;0.1;0.9" dur="2.2s" repeatCount="indefinite" />
                    </circle>
                  )}
                  <polygon
                    points={`${cp.x},${cp.y - 8} ${cp.x + 8},${cp.y} ${cp.x},${cp.y + 8} ${cp.x - 8},${cp.y}`}
                    fill={blocked ? '#991B1B' : '#0F2E3D'}
                    stroke={blocked ? '#FCA5A5' : '#38BDF8'}
                    strokeWidth="1.5"
                  />
                  <text x={cp.x} y={cp.y - 13} textAnchor="middle" className="fill-amber-300 text-[10px] font-bold">
                    ⚠ {cp.name}
                  </text>
                </g>
              );
            })}

            {/* 实盘在途货轮图标 */}
            {shipments
              .filter((s) => s.status === 'active')
              .map((s, idx) => {
                const f = MAP_HUBS.find((h) => h.id === s.originPortId) ?? MAP_HUBS[0];
                const t = MAP_HUBS.find((h) => h.id === s.destPortId) ?? MAP_HUBS[9];
                const p = Math.min(0.95, Math.max(0.08, (s.currentNode + 1) / 9));
                const cx = f.x + (t.x - f.x) * p;
                const cy = f.y + (t.y - f.y) * p - Math.sin(p * Math.PI) * 55 + idx * 10;
                return (
                  <g key={s.id}>
                    <circle cx={cx} cy={cy} r="7" fill={s.customsHoldDays > 0 ? '#EF4444' : '#10B981'} stroke="#060D17" strokeWidth="2" />
                    <text x={cx} y={cy - 10} textAnchor="middle" className="fill-white text-[10px] font-bold font-mono">
                      {s.mode === 'AIR' || s.mode === 'EXPRESS' ? '✈' : '🚢'} {s.id}
                    </text>
                  </g>
                );
              })}

            {/* 18 个港口枢纽发光节点 + 紧凑不重叠名牌 */}
            {MAP_HUBS.map((hub) => {
              const sel = selectedHub?.id === hub.id;
              const congested = hub.congestionPct >= 35;
              return (
                <g key={hub.id} className="cursor-pointer" onClick={() => setSelectedHub(hub)}>
                  {congested && (
                    <circle cx={hub.x} cy={hub.y} r="13" fill="none" stroke="#F59E0B" strokeWidth="1.4">
                      <animate attributeName="r" values="7;15;7" dur="2.4s" repeatCount="indefinite" />
                      <animate attributeName="opacity" values="0.8;0.1;0.8" dur="2.4s" repeatCount="indefinite" />
                    </circle>
                  )}
                  <circle
                    cx={hub.x}
                    cy={hub.y}
                    r={sel ? 7.5 : 5.5}
                    fill={sel ? '#F59E0B' : congested ? '#F59E0B' : '#10B981'}
                    stroke="#E2E8F0"
                    strokeWidth={sel ? 2.2 : 1.3}
                    filter="url(#neonGlow)"
                  />
                  <text
                    x={hub.x + (hub.labelDx ?? 0)}
                    y={hub.y + (hub.labelDy ?? 14)}
                    textAnchor="middle"
                    className="fill-slate-100 text-[9.5px] font-semibold"
                  >
                    {hub.name}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* 右侧固定滑出玻璃拟态港口详情抽屉（不遮挡地图主视图） */}
      {selectedHub && (
        <div className="absolute bottom-3 right-3 top-14 z-30 w-80 overflow-y-auto rounded-xl border border-cyan-400/30 border-t-2 border-t-cyan-400/60 bg-[#0E1726]/92 p-4 text-sm shadow-2xl backdrop-blur-md">
          <div className="flex items-start justify-between border-b border-slate-700/70 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Anchor className="h-4 w-4 text-cyan-400" />
                <span className="text-base font-bold text-white">{selectedHub.name}</span>
              </div>
              <span className="mt-1 inline-block rounded bg-cyan-950/80 px-2 py-0.5 text-xs text-cyan-300">
                {selectedHub.regionLabel}
              </span>
            </div>
            <button
              type="button"
              aria-label="关闭港口详情"
              onClick={() => setSelectedHub(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-2.5 text-sm leading-relaxed">
            <div><span className="text-slate-400">运输成本：</span><span className="text-slate-100">{selectedHub.transportCost}</span></div>
            <div><span className="text-slate-400">处理能力：</span><span className="font-mono text-slate-100">{selectedHub.capacityPerDay}</span></div>
            <div><span className="text-slate-400">处理时效：</span><span className="text-slate-100">{selectedHub.handlingDays}</span></div>
            <div><span className="text-slate-400">仓储容量：</span><span className="text-slate-100">{selectedHub.storageCapacity}</span></div>
            <div>
              <span className="text-slate-400">拥堵指数：</span>
              <span className={`font-mono font-bold ${selectedHub.congestionPct >= 35 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {selectedHub.congestionPct}% {selectedHub.congestionPct >= 35 ? '（偏高预警）' : '（顺畅）'}
              </span>
            </div>
            <div><span className="text-slate-400">合作生态：</span><span className="text-slate-200">{selectedHub.partners.join(' / ')}</span></div>
            <div className="rounded-lg border border-red-500/30 bg-red-950/30 p-2.5 text-xs text-red-200">
              <strong className="text-red-400">区域风险：</strong>{selectedHub.regionalRisk}
            </div>
          </div>
        </div>
      )}

      {/* 左下角操作提示 */}
      <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 rounded-lg border border-cyan-400/20 bg-[#0E1726]/85 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-md">
        <Ship className="h-3.5 w-3.5 text-cyan-400" />
        18 个全球港口 + 3 大咽喉 · 滚轮缩放 · 拖拽平移 · 点击港口右侧滑出详情
      </div>
    </div>
  );
}
