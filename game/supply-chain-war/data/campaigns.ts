import type {
  BoardObjective,
  CampaignId,
  CompetitorRecord,
  EmployeeRecord,
  FullGameBundle,
  InventoryRecord,
  ProductRecord,
  PurchaseOrderRecord,
  SupplierRecord,
  WarehouseRecord,
} from '../types';

export interface CampaignMeta {
  id: CampaignId;
  code: string;
  name: string;
  subtitle: string;
  startCash: number;
  bankLoan: number;
  creditLimit: number;
  employeesCount: number;
  monthlyRent: number;
  ownedFactoryDiscount: number;
  overstockValue: number;
  hasUsWarehouse: boolean;
  requiresBoardSurvey: boolean;
  highlights: string[];
}

export const CAMPAIGNS: CampaignMeta[] = [
  {
    id: 'CAMPAIGN_001',
    code: 'CAMPAIGN 001',
    name: '2027 中国企业出海（标准创业剧本）',
    subtitle: '资金 ¥5,000,000 · 8 名员工 · 零资产从头调研起步',
    startCash: 5000000,
    bankLoan: 0,
    creditLimit: 500000,
    employeesCount: 8,
    monthlyRent: 38000,
    ownedFactoryDiscount: 0,
    overstockValue: 0,
    hasUsWarehouse: false,
    requiresBoardSurvey: true,
    highlights: ['首月强制开启【董事会商业调查任务】', '供应商/客户/海外仓/产线全为 0，自由搭建全球供应链'],
  },
  {
    id: 'CAMPAIGN_002',
    code: 'CAMPAIGN 002',
    name: '珠三角传统制造厂转型',
    subtitle: '资金 ¥2,500,000 · 贷款 ¥1,800,000 · 自有产线 -15%',
    startCash: 2500000,
    bankLoan: 1800000,
    creditLimit: 400000,
    employeesCount: 15,
    monthlyRent: 65000,
    ownedFactoryDiscount: 0.15,
    overstockValue: 1200000,
    hasUsWarehouse: false,
    requiresBoardSurvey: false,
    highlights: ['自有 1 条产线（生产成本 -15%）', '仓库积压 ¥1,200,000 滞销老货，必须清库回血'],
  },
  {
    id: 'CAMPAIGN_003',
    code: 'CAMPAIGN 003',
    name: '精品跨境轻资产工作室',
    subtitle: '资金 ¥600,000 · 授信 ¥200,000 · 2 名精锐',
    startCash: 600000,
    bankLoan: 0,
    creditLimit: 200000,
    employeesCount: 2,
    monthlyRent: 8000,
    ownedFactoryDiscount: 0,
    overstockValue: 0,
    hasUsWarehouse: false,
    requiresBoardSurvey: true,
    highlights: ['极低固定成本，依靠精准调研与 LCL 拼箱高周转滚雪球'],
  },
  {
    id: 'CAMPAIGN_004',
    code: 'CAMPAIGN 004',
    name: '负债重组的昔日跨境大卖',
    subtitle: '资金 ¥1,500,000 · 债务 ¥4,500,000 · 自带北美海外仓',
    startCash: 1500000,
    bankLoan: 3000000,
    creditLimit: 300000,
    employeesCount: 12,
    monthlyRent: 72000,
    ownedFactoryDiscount: 0.05,
    overstockValue: 0,
    hasUsWarehouse: true,
    requiresBoardSurvey: false,
    highlights: ['自带北美海外仓与存量客户订单', '背负 ¥4,500,000 应付账款与过桥贷，严防抽贷破产'],
  },
];

function makeObjectives(): BoardObjective[] {
  return [
    { id: 'obj_3m', title: '第 3 个月：完成首票海外仓上架与首笔回款', targetValue: 300000, currentValue: 0, unit: '¥营收', deadlineMonth: 3, status: 'in_progress' },
    { id: 'obj_6m', title: '第 6 个月：累计营收突破 ¥1,800,000', targetValue: 1800000, currentValue: 0, unit: '¥营收', deadlineMonth: 6, status: 'in_progress' },
    { id: 'obj_12m', title: '第 12 个月：累计营收突破 ¥5,000,000 且信誉 ≥ 70%', targetValue: 5000000, currentValue: 0, unit: '¥营收', deadlineMonth: 12, status: 'in_progress' },
    { id: 'obj_18m', title: '第 18 个月：可用现金维持 ¥2,000,000 以上安全垫', targetValue: 2000000, currentValue: 0, unit: '¥现金', deadlineMonth: 18, status: 'in_progress' },
    { id: 'obj_24m', title: '第 24 个月：累计营收突破 ¥12,000,000', targetValue: 12000000, currentValue: 0, unit: '¥营收', deadlineMonth: 24, status: 'in_progress' },
    { id: 'obj_36m', title: '第 36 个月：成为跨国供应链领军企业 (¥25,000,000)', targetValue: 25000000, currentValue: 0, unit: '¥营收', deadlineMonth: 36, status: 'in_progress' },
  ];
}

export function buildCampaignBundle(campaignId: CampaignId, ownerId: string): FullGameBundle {
  const meta = CAMPAIGNS.find((c) => c.id === campaignId) ?? CAMPAIGNS[0];
  const saveId = `save-${campaignId}-${Date.now()}`;
  const now = new Date().toISOString();

  const roles: EmployeeRecord['role'][] = ['procurement', 'production', 'logistics', 'sales', 'finance', 'qc'];
  const employees: EmployeeRecord[] = Array.from({ length: meta.employeesCount }).map((_, idx) => {
    const role = roles[idx % roles.length];
    return {
      id: `emp-${idx + 1}`,
      saveId,
      name: `${['林', '陈', '王', '张', '刘', '周', '黄', '吴'][idx % 8]}专员#${idx + 1}`,
      role,
      skill: campaignId === 'CAMPAIGN_002' ? 56 : 72,
      salaryMonthly: campaignId === 'CAMPAIGN_003' ? 7500 : 9500,
      morale: 78,
      fatigue: 12,
    };
  });

  const products: ProductRecord[] = [
    {
      id: 'prod_cup',
      saveId,
      name: '304不锈钢保温杯 (40oz)',
      category: '家居日用',
      baseCost: Math.round(32 * (1 - meta.ownedFactoryDiscount)),
      marketPrice: 198,
      weightKg: 0.55,
      cbmPerUnit: 0.0028,
      requiredCerts: ['FDA'],
      isMetal232: true,
      bom: [
        { materialName: '主体材料(304不锈钢杯身)', qtyPerUnit: 1 },
        { materialName: '包装盒(彩盒)', qtyPerUnit: 1 },
        { materialName: '配件(硅胶密封圈/吸管)', qtyPerUnit: 2 },
        { materialName: '说明书(多语种)', qtyPerUnit: 1 },
      ],
      unlocked: true,
    },
    {
      id: 'prod_speaker',
      saveId,
      name: '户外防水蓝牙音箱 (带锂电)',
      category: '带电 3C',
      baseCost: Math.round(68 * (1 - meta.ownedFactoryDiscount)),
      marketPrice: 328,
      weightKg: 0.72,
      cbmPerUnit: 0.0022,
      requiredCerts: ['FCC', 'UN38.3', 'MSDS'],
      isMetal232: false,
      bom: [
        { materialName: '主体材料(防水壳+主板)', qtyPerUnit: 1 },
        { materialName: '包装盒(防震彩盒)', qtyPerUnit: 1 },
        { materialName: '配件(充电线/挂绳)', qtyPerUnit: 2 },
        { materialName: '说明书(FCC合规版)', qtyPerUnit: 1 },
      ],
      unlocked: true,
    },
  ];

  const suppliers: SupplierRecord[] = [
    {
      id: 'sup_dongguan',
      saveId,
      name: '东莞宏达精密制造厂',
      region: 'south_china',
      unitPrice: 32,
      moq: 500,
      leadTimeDays: 10,
      defectRate: 0.015,
      paymentTerms: 'prepay_50',
      reliability: 92,
      distanceKm: 55,
      capacityUtilPct: 68,
      annualContractSigned: false,
    },
    {
      id: 'sup_ningbo',
      saveId,
      name: '宁波华东模塑集团',
      region: 'east_china',
      unitPrice: 29,
      moq: 1000,
      leadTimeDays: 14,
      defectRate: 0.024,
      paymentTerms: 'prepay_100',
      reliability: 86,
      distanceKm: 120,
      capacityUtilPct: 78,
      annualContractSigned: false,
    },
  ];

  const warehouses: WarehouseRecord[] = [
    { id: 'wh_cn', saveId, name: '深圳盐田保税前置仓', region: 'south_china', capacityUnits: 80000, usedUnits: 0, dailyStorageRatePerUnit: 0.04, handlingDays: 1, congestionPct: 18 },
    { id: 'port_la', saveId, name: '美国洛杉矶海外仓', region: 'north_america', capacityUnits: meta.hasUsWarehouse ? 50000 : 25000, usedUnits: 0, dailyStorageRatePerUnit: 0.25, handlingDays: 2, congestionPct: 40 },
    { id: 'wh_chi', saveId, name: '美国芝加哥中西部仓', region: 'north_america', capacityUnits: 30000, usedUnits: 0, dailyStorageRatePerUnit: 0.2, handlingDays: 1, congestionPct: 16 },
  ];

  const inventory: InventoryRecord[] = [];
  if (meta.overstockValue > 0) {
    inventory.push({
      id: 'inv-old-stock',
      saveId,
      productId: 'prod_cup',
      name: '积压老款保温杯 (滞销)',
      warehouseId: 'wh_cn',
      form: 'finished_goods',
      status: 'available',
      qty: 30000,
      unitCost: 40,
      agedDays: 190,
    });
  }
  if (meta.hasUsWarehouse) {
    inventory.push({
      id: 'inv-us-init',
      saveId,
      productId: 'prod_cup',
      name: '304不锈钢保温杯 (40oz)',
      warehouseId: 'port_la',
      form: 'finished_goods',
      status: 'available',
      qty: 1200,
      unitCost: 44,
      agedDays: 15,
    });
  }

  const purchaseOrders: PurchaseOrderRecord[] = [];
  if (campaignId === 'CAMPAIGN_004') {
    purchaseOrders.push({
      id: 'PO-LEGACY-01',
      saveId,
      supplierId: 'sup_dongguan',
      supplierName: '历史应付供应商',
      productId: 'prod_cup',
      productName: '历史欠款结转',
      itemType: 'finished',
      qty: 0,
      unitPrice: 0,
      totalAmount: 1500000,
      paidAmount: 0,
      unpaidAmount: 1500000,
      paymentTerms: 'net_30',
      orderDay: 1,
      dueDay: 30,
      status: 'delivered',
    });
  }

  const competitors: CompetitorRecord[] = [
    { id: 'comp_1', saveId, name: '华东制造集团 (成本竞争)', archetype: 'cost', cash: 8000000, marketSharePct: 24, priceIndex: 0.96, warehouseCount: 2, lastAction: '整柜集采降本中' },
    { id: 'comp_2', saveId, name: '珠三角精工集团 (品质竞争)', archetype: 'quality', cash: 6500000, marketSharePct: 19, priceIndex: 1.08, warehouseCount: 2, lastAction: '强化 AQL 1.5 质检' },
    { id: 'comp_3', saveId, name: '环球履约集团 (物流竞争)', archetype: 'logistics', cash: 7200000, marketSharePct: 16, priceIndex: 1.0, warehouseCount: 4, lastAction: '扩建北美前置仓' },
    { id: 'comp_4', saveId, name: '新锐出海集团 (市场竞争)', archetype: 'marketing', cash: 4800000, marketSharePct: 15, priceIndex: 1.02, warehouseCount: 1, lastAction: '社媒达人矩阵投放' },
  ];

  return {
    save: {
      id: saveId,
      ownerId,
      campaignId,
      companyName: meta.name.split('（')[0],
      seed: 202700 + meta.startCash % 997,
      prngState: 202700 + meta.startCash % 997,
      currentDay: 1,
      lastSettledDay: 0,
      createdAt: now,
      updatedAt: now,
      bankrupt: false,
      unlockedLessons: [],
      errorArchive: [],
    },
    company: {
      id: `comp-${saveId}`,
      saveId,
      ownerId,
      campaignId,
      name: meta.name.split('（')[0],
      cash: meta.startCash,
      creditLimit: meta.creditLimit,
      creditUsed: 0,
      bankLoan: meta.bankLoan,
      loanMonthlyRate: 0.007,
      monthlyRent: meta.monthlyRent,
      totalRevenue: 0,
      reputation: campaignId === 'CAMPAIGN_004' ? 76 : 68,
      exportTaxRebateRate: 0.13,
      boardSurveyDone: !meta.requiresBoardSurvey,
      selectedProductId: meta.requiresBoardSurvey ? null : 'prod_cup',
      objectives: makeObjectives(),
      bankrupt: false,
    },
    employees,
    suppliers,
    products,
    purchaseOrders,
    productionOrders: [],
    inventory,
    shipments: [],
    warehouses,
    customerOrders: [],
    transactions: [],
    competitors,
    market: {
      id: `mkt-${saveId}`,
      saveId,
      day: 1,
      demandIndex: 1.0,
      oceanFreightIndex: 1.0,
      airFreightIndex: 1.0,
      tariffUsPct: 7.5,
      tariffEuPct: 4.5,
      isCnyShutdown: false,
      seasonName: '常规平季',
    },
    worldEvents: [],
    decisionLogs: [
      {
        id: 'log-init',
        saveId,
        day: 1,
        dateStr: '2027-01-01',
        department: '董事会',
        action: `开启 ${meta.code}`,
        impact: `${meta.name} · 初始资金 ¥${meta.startCash.toLocaleString()}`,
      },
    ],
  };
}
