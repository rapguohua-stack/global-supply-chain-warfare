'use client';

import React, { useRef, useState } from 'react';
import { AlertTriangle, Anchor, ArrowLeftRight, Minus, Plus, RotateCcw, Ship } from 'lucide-react';
import type { EconomicRegion, MarketConditionRecord, ShipmentRecord } from '../types';

export interface MapHubNode {
  id: string;
  name: string;
  region: EconomicRegion;
  regionLabel: string;
  x: number;
  y: number;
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
    x: 505,
    y: 235,
    normalDesc: '苏伊士运河正常通航，亚欧海运基准航程 30~34 天',
    blockedDesc: '地缘封锁迫使船司绕行好望角：欧线航程 +14 天，海运费 +45%',
    etaPenaltyDays: 14,
    costSurchargePct: 45,
  },
  {
    id: 'cp_panama',
    name: '巴拿马运河',
    x: 245,
    y: 315,
    normalDesc: '巴拿马运河水位正常，美东全水路航线准班率 86%',
    blockedDesc: '极端干旱限流排队：美东萨凡纳/纽约航程 +9 天，运价 +28%',
    etaPenaltyDays: 9,
    costSurchargePct: 28,
  },
  {
    id: 'cp_malacca',
    name: '马六甲海峡',
    x: 645,
    y: 350,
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
    x: 705,
    y: 255,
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
    x: 682,
    y: 242,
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
    x: 742,
    y: 205,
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
    x: 718,
    y: 218,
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
    x: 655,
    y: 280,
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
    x: 632,
    y: 312,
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
    x: 625,
    y: 342,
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
    x: 662,
    y: 356,
    transportCost: '中转加价 +$420/柜',
    capacityPerDay: '52,000 TEU / 日',
    handlingDays: '2.5 天',
    storageCapacity: '140,000 托盘自贸区',
    congestionPct: 33,
    partners: ['PSA 新加坡港务', 'PIL 太平船务'],
    regionalRisk: '虚假“换柜洗产地”遭 CBP 40% 反规避重税稽查',
  },
  {
    id: 'port_jba',
    name: '迪拜杰贝阿里港',
    region: 'middle_east',
    regionLabel: '中东与欧非中转枢纽',
    x: 545,
    y: 262,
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
    x: 145,
    y: 215,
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
    x: 182,
    y: 262,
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
    x: 225,
    y: 175,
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
    x: 220,
    y: 132,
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
    x: 255,
    y: 235,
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
    x: 282,
    y: 185,
    transportCost: '美东 40HQ $4,150 · 拖车成本高',
    capacityPerDay: '26,000 TEU / 日',
    handlingDays: '2.5 天',
    storageCapacity: '88,000 托盘堆场',
    congestionPct: 36,
    partners: ['APM Terminals', '美东超大件海外仓'],
    regionalRisk: '码头拥堵与 ILA 东海岸工会谈判波动',
  },
  {
    id: 'port_fxt',
    name: '英国菲利克斯托港',
    region: 'europe',
    regionLabel: '英国独立清关区',
    x: 412,
    y: 122,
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
    x: 446,
    y: 138,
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
    x: 478,
    y: 124,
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
  { id: 'r_yt_la', name: '华南盐田 → 美西洛杉矶（快船主力线）', from: 'port_yt', to: 'port_la', eta: '14~18 天', costIdx: '中等 · 时效最优', chokepoints: [] as string[] },
  { id: 'r_nb_sav', name: '华东宁波 → 美东萨凡纳（全水路经巴拿马）', from: 'port_nb', to: 'port_sav', eta: '28~34 天', costIdx: '受巴拿马运河限流影响', chokepoints: ['cp_panama'] },
  { id: 'r_yt_rtm', name: '华南盐田 → 欧洲鹿特丹（欧线经马六甲+苏伊士）', from: 'port_yt', to: 'port_rtm', eta: '32~46 天', costIdx: '受红海绕行与马六甲影响', chokepoints: ['cp_malacca', 'cp_suez'] },
  { id: 'r_yt_jba', name: '华南盐田 → 迪拜杰贝阿里（海空应急分流线）', from: 'port_yt', to: 'port_jba', eta: '16~20 天', costIdx: '规避红海封锁备选线', chokepoints: ['cp_malacca'] },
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
  const [selectedHub, setSelectedHub] = useState<MapHubNode>(MAP_HUBS[0]);
  const [showCompare, setShowCompare] = useState(false);
  const [blockedChokepoints, setBlockedChokepoints] = useState<Record<string, boolean>>({
    cp_suez: true,
    cp_panama: false,
    cp_malacca: false,
  });
  const [selectedCp, setSelectedCp] = useState<ChokepointNode | null>(STRATEGIC_CHOKEPOINTS[0]);
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);

  const activeRoute = ROUTES.find((r) => r.id === activeRouteId) ?? ROUTES[0];

  const toggleChokepoint = (id: string) => {
    setBlockedChokepoints((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B131E] select-none">
      {/* 地图控制悬浮条 */}
      <div className="absolute left-4 top-4 z-20 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-[#25363F] bg-[#10181D]/90 px-2 py-1 text-xs text-[#CBD5D0] backdrop-blur">
          <button type="button" onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))} className="p-1 hover:text-white" title="放大">
            <Plus className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center font-mono text-[11px] tabular-nums">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.2).toFixed(2))))} className="p-1 hover:text-white" title="缩小">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="p-1 hover:text-white" title="重置视角">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowCompare((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg border border-[#2E4A3E] bg-[#13221C]/90 px-3 py-1.5 text-xs font-medium text-[#9ED4BD] hover:bg-[#1B3128]"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          18 节点主干航线 ({activeRoute.name.split('（')[0]})
        </button>

        <div className="rounded-lg border border-[#25363F] bg-[#10181D]/90 px-3 py-1.5 text-[11px] text-[#9EB0A8]">
          行情：{market.seasonName} · 需求 <strong className="text-[#9ED4BD]">{market.demandIndex}x</strong> · 海运{' '}
          <strong className="text-[#E08E6D]">{market.oceanFreightIndex}x</strong>
        </div>
      </div>

      {/* 右上角：三大战略咽喉实时状态条 */}
      <div className="absolute right-4 top-4 z-20 flex flex-col gap-1.5 rounded-xl border border-[#283B44] bg-[#10181D]/90 p-2.5 text-[11px] backdrop-blur">
        <div className="font-semibold text-[#9ED4BD]">三大战略咽喉（点击模拟封锁/绕行）</div>
        <div className="flex flex-wrap gap-1.5">
          {STRATEGIC_CHOKEPOINTS.map((cp) => {
            const blocked = !!blockedChokepoints[cp.id];
            return (
              <button
                key={cp.id}
                type="button"
                onClick={() => {
                  toggleChokepoint(cp.id);
                  setSelectedCp(cp);
                }}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold transition ${
                  blocked
                    ? 'border-[#7A3535] bg-[#331618] text-[#F5A3A3]'
                    : 'border-[#2B5343] bg-[#13261E] text-[#9ED4BD]'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                {cp.name}: {blocked ? `绕行 +${cp.etaPenaltyDays}天` : '正常通航'}
              </button>
            );
          })}
        </div>
        {selectedCp && (
          <div className="max-w-[330px] text-[10px] text-[#9EB0A8]">
            {blockedChokepoints[selectedCp.id] ? selectedCp.blockedDesc : selectedCp.normalDesc}
          </div>
        )}
      </div>

      {/* 路线对比切换浮层 */}
      {showCompare && (
        <div className="absolute left-4 top-16 z-30 w-96 rounded-xl border border-[#2A3D46] bg-[#10181D]/95 p-4 text-xs shadow-2xl backdrop-blur">
          <div className="mb-2.5 font-semibold text-[#9ED4BD]">切换默认主干物流网络</div>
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
                      ? 'border-[#4F856F] bg-[#192D25] text-white'
                      : 'border-[#23323A] bg-[#141E24] text-[#CBD5D0] hover:border-[#3A5A4D]'
                  }`}
                >
                  <div className="font-medium">{r.name}</div>
                  <div className="mt-0.5 text-[11px] text-[#889D94]">
                    预计航程 {r.eta} {extraDays > 0 ? `(含咽喉绕行 +${extraDays} 天)` : ''} · {r.costIdx}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 可缩放拖拽 SVG 战略地图 */}
      <div
        className="h-full w-full cursor-grab active:cursor-grabbing"
        onWheel={(e) => {
          e.preventDefault();
          setZoom((z) => Math.max(0.65, Math.min(2.4, Number((z + (e.deltaY < 0 ? 0.12 : -0.12)).toFixed(2)))));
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
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerLeave={() => {
          dragRef.current = null;
        }}
      >
        <svg viewBox="0 0 920 440" className="h-full w-full">
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`} style={{ transformOrigin: '460px 220px' }}>
            <rect x="-200" y="-200" width="1400" height="900" fill="#0B131E" />
            {[100, 200, 300, 400, 500, 600, 700, 800].map((gx) => (
              <line key={gx} x1={gx} y1="0" x2={gx} y2="440" stroke="#13202E" strokeWidth="1" />
            ))}
            {[80, 160, 240, 320, 400].map((gy) => (
              <line key={gy} x1="0" y1={gy} x2="920" y2={gy} stroke="#13202E" strokeWidth="1" />
            ))}

            {/* 经济区域轮廓 */}
            <path d="M90,85 L315,75 L330,275 L205,295 L110,245 Z" fill="#131F2C" stroke="#22374A" strokeWidth="1.2" />
            <text x="155" y="108" className="fill-[#648299] text-[11px] font-semibold">北美销售与近岸制造区</text>

            <path d="M395,85 L525,75 L535,190 L400,190 Z" fill="#131F2C" stroke="#22374A" strokeWidth="1.2" />
            <text x="415" y="102" className="fill-[#648299] text-[11px] font-semibold">欧洲多国市场</text>

            <path d="M510,205 L580,205 L575,305 L515,295 Z" fill="#131D27" stroke="#243844" strokeWidth="1" />
            <text x="518" y="220" className="fill-[#7390A1] text-[9px]">中东中转</text>

            <path d="M620,145 L805,145 L790,285 L640,280 Z" fill="#152423" stroke="#2A4A3E" strokeWidth="1.4" />
            <text x="665" y="165" className="fill-[#7AC4A4] text-[11px] font-semibold">中国华东 / 华南制造中心</text>

            <path d="M595,288 L715,295 L705,385 L595,378 Z" fill="#141F27" stroke="#263B47" strokeWidth="1.2" />
            <text x="605" y="376" className="fill-[#7390A1] text-[10px]">东南亚制造与转运带</text>

            {/* 战略航线 */}
            {ROUTES.map((r) => {
              const f = MAP_HUBS.find((h) => h.id === r.from)!;
              const t = MAP_HUBS.find((h) => h.id === r.to)!;
              const isAct = r.id === activeRoute.id;
              const impacted = r.chokepoints.some((cp) => blockedChokepoints[cp]);
              return (
                <path
                  key={r.id}
                  d={`M${f.x},${f.y} Q${(f.x + t.x) / 2},${Math.min(f.y, t.y) - 65} ${t.x},${t.y}`}
                  fill="none"
                  stroke={impacted ? '#E08E6D' : isAct ? '#58A684' : '#354C57'}
                  strokeWidth={isAct ? 2.5 : 1.4}
                  strokeDasharray={isAct && !impacted ? undefined : '5 4'}
                />
              );
            })}

            {/* 3 大战略咽喉节点 */}
            {STRATEGIC_CHOKEPOINTS.map((cp) => {
              const blocked = !!blockedChokepoints[cp.id];
              return (
                <g
                  key={cp.id}
                  className="cursor-pointer"
                  onClick={() => {
                    toggleChokepoint(cp.id);
                    setSelectedCp(cp);
                  }}
                >
                  <polygon
                    points={`${cp.x},${cp.y - 9} ${cp.x + 9},${cp.y} ${cp.x},${cp.y + 9} ${cp.x - 9},${cp.y}`}
                    fill={blocked ? '#9B2C2C' : '#264653'}
                    stroke={blocked ? '#F5A3A3' : '#9ED4BD'}
                    strokeWidth="1.5"
                  />
                  <text x={cp.x} y={cp.y - 13} textAnchor="middle" className="fill-[#E5A97F] text-[9px] font-bold">
                    ⚠ {cp.name}
                  </text>
                </g>
              );
            })}

            {/* 在途货轮实时图标 */}
            {shipments
              .filter((s) => s.status === 'active')
              .map((s, idx) => {
                const f = MAP_HUBS.find((h) => h.id === s.originPortId) ?? MAP_HUBS[0];
                const t = MAP_HUBS.find((h) => h.id === s.destPortId) ?? MAP_HUBS[9];
                const p = Math.min(0.95, Math.max(0.08, (s.currentNode + 1) / 9));
                const cx = f.x + (t.x - f.x) * p;
                const cy = f.y + (t.y - f.y) * p - Math.sin(p * Math.PI) * 50 + idx * 8;
                return (
                  <g key={s.id}>
                    <circle cx={cx} cy={cy} r="6.5" fill={s.customsHoldDays > 0 ? '#E08E6D' : '#6BA58E'} stroke="#0B131E" strokeWidth="2" />
                    <text x={cx} y={cy - 10} textAnchor="middle" className="fill-[#E6ECE8] text-[9px] font-bold">
                      {s.mode === 'AIR' || s.mode === 'EXPRESS' ? '✈' : '🚢'} {s.id}
                    </text>
                  </g>
                );
              })}

            {/* 18 个商业节点 */}
            {MAP_HUBS.map((hub) => {
              const sel = selectedHub.id === hub.id;
              return (
                <g key={hub.id} className="cursor-pointer" onClick={() => setSelectedHub(hub)}>
                  <circle
                    cx={hub.x}
                    cy={hub.y}
                    r={sel ? 7.5 : 5}
                    fill={sel ? '#6BA58E' : '#3A5A4D'}
                    stroke="#E6ECE8"
                    strokeWidth={sel ? 2.2 : 1.2}
                  />
                  <text x={hub.x} y={hub.y + 14} textAnchor="middle" className="fill-[#D7E2DC] text-[8.5px] font-semibold">
                    {hub.name}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* 左下角：当前选中节点 7 项动态商业属性卡片 */}
      <div className="absolute bottom-4 left-4 z-20 w-[440px] max-w-[92%] rounded-xl border border-[#283B44] bg-[#10181D]/95 p-4 text-xs shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between border-b border-[#22313A] pb-2">
          <div className="flex items-center gap-2">
            <Anchor className="h-4 w-4 text-[#6BA58E]" />
            <span className="text-sm font-semibold text-white">{selectedHub.name}</span>
          </div>
          <span className="rounded bg-[#1A2930] px-2 py-0.5 text-[10px] text-[#9ED4BD]">{selectedHub.regionLabel}</span>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] leading-relaxed">
          <div><span className="text-[#788D85]">1. 运输成本：</span><span className="text-[#E6ECE8]">{selectedHub.transportCost}</span></div>
          <div><span className="text-[#788D85]">2. 处理能力：</span><span className="text-[#E6ECE8]">{selectedHub.capacityPerDay}</span></div>
          <div><span className="text-[#788D85]">3. 处理时间：</span><span className="text-[#E6ECE8]">{selectedHub.handlingDays}</span></div>
          <div><span className="text-[#788D85]">4. 仓储容量：</span><span className="text-[#E6ECE8]">{selectedHub.storageCapacity}</span></div>
          <div>
            <span className="text-[#788D85]">5. 拥堵情况：</span>
            <span className={selectedHub.congestionPct >= 35 ? 'text-[#E08E6D] font-semibold' : 'text-[#7AC4A4]'}>
              {selectedHub.congestionPct}% {selectedHub.congestionPct >= 35 ? '(偏高)' : '(顺畅)'}
            </span>
          </div>
          <div><span className="text-[#788D85]">6. 合作企业：</span><span className="text-[#E6ECE8]">{selectedHub.partners.join(' / ')}</span></div>
          <div className="col-span-2"><span className="text-[#788D85]">7. 区域风险：</span><span className="text-[#E08E6D]">{selectedHub.regionalRisk}</span></div>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[10px] text-[#788D85]">
          <Ship className="h-3 w-3 text-[#6BA58E]" />
          全图共 18 个商业枢纽 + 3 大咽喉 · 滚轮缩放 · 拖拽平移
        </div>
      </div>
    </div>
  );
}
