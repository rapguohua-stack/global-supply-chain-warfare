export type CampaignId = 'CAMPAIGN_001' | 'CAMPAIGN_002' | 'CAMPAIGN_003' | 'CAMPAIGN_004';
export type DeptNav =
  | 'overview'
  | 'focus_tree'
  | 'sku_lab'
  | 'procurement'
  | 'production'
  | 'inventory'
  | 'logistics'
  | 'sales'
  | 'finance'
  | 'hedge_finance'
  | 'academy'
  | 'replay';

export type EconomicRegion =
  | 'south_china'
  | 'east_china'
  | 'north_america'
  | 'europe'
  | 'southeast_asia'
  | 'middle_east';

export type InventoryForm = 'raw_material' | 'wip' | 'finished_goods';
export type InventoryStatus = 'available' | 'allocated' | 'in_transit' | 'frozen' | 'defective';

export type LogisticsNodeIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const LOGISTICS_NODE_NAMES = [
  '1.国内提货',
  '2.出口订舱',
  '3.出口报关',
  '4.港口进场',
  '5.国际运输',
  '6.目的港卸船',
  '7.进口清关',
  '8.海外仓入库',
  '9.客户订单配送',
] as const;

export type ShippingMode = 'FCL_20GP' | 'FCL_40HQ' | 'LCL' | 'AIR' | 'EXPRESS';

export interface BoardObjective {
  id: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadlineMonth: number;
  status: 'in_progress' | 'achieved' | 'failed';
}

export interface CompanyRecord {
  id: string;
  saveId: string;
  ownerId: string;
  campaignId: CampaignId;
  name: string;
  cash: number;
  creditLimit: number;
  creditUsed: number;
  bankLoan: number;
  loanMonthlyRate: number;
  monthlyRent: number;
  totalRevenue: number;
  reputation: number; // 0-100
  exportTaxRebateRate: number; // 0.13
  boardSurveyDone: boolean;
  selectedProductId: string | null;
  objectives: BoardObjective[];
  bankrupt: boolean;
  unlockedFocusIds?: string[];
  fxLockedRate?: number;
  fxLockDaysLeft?: number;
  lcCreditIssued?: number;
  factoringUsed?: number;
  forensicAutopsy?: {
    day: number;
    dateStr: string;
    cause: string;
    topOutflows: { day: number; desc: string; amount: number }[];
    lesson: string;
  };
}

export interface EmployeeRecord {
  id: string;
  saveId: string;
  name: string;
  role: 'procurement' | 'production' | 'logistics' | 'sales' | 'finance' | 'qc';
  skill: number;
  salaryMonthly: number;
  morale: number;
  fatigue: number;
}

export interface SupplierRecord {
  id: string;
  saveId: string;
  name: string;
  region: EconomicRegion;
  unitPrice: number;
  moq: number;
  leadTimeDays: number;
  defectRate: number; // 0.01 = 1%
  paymentTerms: 'prepay_100' | 'prepay_50' | 'prepay_30' | 'net_30';
  reliability: number; // 0-100
  distanceKm: number;
  capacityUtilPct: number;
  isExclusiveToCompetitor?: string;
  annualContractSigned: boolean;
}

export interface BomRequirement {
  materialName: string;
  qtyPerUnit: number;
}

export interface ProductRecord {
  id: string;
  saveId: string;
  name: string;
  category: string;
  baseCost: number;
  marketPrice: number;
  weightKg: number;
  cbmPerUnit: number;
  requiredCerts: string[];
  isMetal232: boolean;
  bom: BomRequirement[];
  unlocked: boolean;
  lifecycleStage?: 'intro' | 'growth' | 'mature' | 'decline';
  privateMoldPatented?: boolean;
}

export interface PurchaseOrderRecord {
  id: string;
  saveId: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  productName: string;
  itemType: 'finished' | 'raw_material';
  materialName?: string;
  qty: number;
  unitPrice: number;
  totalAmount: number;
  paidAmount: number;
  unpaidAmount: number;
  paymentTerms: SupplierRecord['paymentTerms'];
  orderDay: number;
  dueDay: number;
  status: 'ordered' | 'delivered' | 'cancelled';
}

export interface ProductionOrderRecord {
  id: string;
  saveId: string;
  productId: string;
  productName: string;
  qty: number;
  startDay: number;
  endDay: number;
  yieldRate: number;
  aqlStatus: 'pending' | 'passed' | 'rework' | 'scrapped';
  defectCount: number;
  status: 'producing' | 'qc_pending' | 'completed';
}

export interface InventoryRecord {
  id: string;
  saveId: string;
  productId: string;
  name: string;
  warehouseId: string;
  form: InventoryForm;
  status: InventoryStatus;
  qty: number;
  unitCost: number;
  agedDays: number;
}

export interface ShipmentNodeStamp {
  nodeIndex: LogisticsNodeIndex;
  name: string;
  enteredDay?: number;
  completedDay?: number;
  note?: string;
}

export interface ShipmentRecord {
  id: string;
  saveId: string;
  productId: string;
  productName: string;
  qty: number;
  unitCost: number;
  mode: ShippingMode;
  originPortId: string;
  destPortId: string;
  currentNode: LogisticsNodeIndex;
  nodeDaysLeft: number;
  stamps: ShipmentNodeStamp[];
  freightCost: number;
  exportTaxRebatePending: number;
  isfFiled: boolean;
  isfFineApplied: boolean;
  customsHoldDays: number;
  freeTimeDaysLeft: number;
  demurrageFee: number;
  dutyRate: number;
  status: 'active' | 'arrived_warehouse';
}

export interface WarehouseRecord {
  id: string;
  saveId: string;
  name: string;
  region: EconomicRegion;
  capacityUnits: number;
  usedUnits: number;
  dailyStorageRatePerUnit: number;
  handlingDays: number;
  congestionPct: number;
}

export interface CustomerOrderRecord {
  id: string;
  saveId: string;
  customerName: string;
  region: EconomicRegion;
  productId: string;
  productName: string;
  qty: number;
  unitPrice: number;
  totalAmount: number;
  paidAmount: number;
  arDueDay: number;
  createdDay: number;
  overdueDays: number;
  defaulted: boolean;
  status: 'pending_fulfill' | 'fulfilled_ar' | 'settled' | 'defaulted';
}

export interface FinancialTransactionRecord {
  id: string;
  saveId: string;
  day: number;
  dateStr: string;
  type:
    | 'revenue_cash'
    | 'ar_collection'
    | 'ap_payment'
    | 'procurement_prepay'
    | 'freight_cost'
    | 'customs_duty_dd'
    | 'export_rebate'
    | 'payroll_rent'
    | 'loan_interest'
    | 'loan_proceeds'
    | 'survey_academy'
    | 'cogs_settlement';
  source: string;
  destination: string;
  amount: number; // positive = inflow, negative = outflow (for cash ledger; cogs is accounting)
  isCash: boolean;
  refId?: string;
  note: string;
}

export interface CompetitorRecord {
  id: string;
  saveId: string;
  name: string;
  archetype: 'cost' | 'quality' | 'logistics' | 'marketing';
  cash: number;
  marketSharePct: number;
  priceIndex: number; // 1.0 = baseline
  warehouseCount: number;
  lastAction: string;
}

export interface MarketConditionRecord {
  id: string;
  saveId: string;
  day: number;
  demandIndex: number; // 1.0 baseline
  oceanFreightIndex: number; // 1.0 baseline
  airFreightIndex: number;
  tariffUsPct: number;
  tariffEuPct: number;
  isCnyShutdown: boolean;
  seasonName: string;
}

export interface WorldEventRecord {
  id: string;
  saveId: string;
  day: number;
  title: string;
  category: 'policy' | 'logistics' | 'market' | 'competitor' | 'academy';
  description: string;
  resolved: boolean;
  options?: {
    label: string;
    cashDelta: number;
    repDelta: number;
    outcome: string;
  }[];
  chosenOutcome?: string;
}

export interface GameSaveRecord {
  id: string;
  ownerId: string;
  campaignId: CampaignId;
  companyName: string;
  seed: number;
  prngState: number;
  currentDay: number; // starts at 1 (2027-01-01)
  lastSettledDay: number; // duplicate-settlement lock
  createdAt: string;
  updatedAt: string;
  bankrupt: boolean;
  unlockedLessons: string[];
  errorArchive: {
    id: string;
    day: number;
    title: string;
    lossAmount: number;
    lessonId: string;
    resolved: boolean;
  }[];
}

export interface DecisionLogRecord {
  id: string;
  saveId: string;
  day: number;
  dateStr: string;
  department: string;
  action: string;
  impact: string;
}

export interface IncomeStatement {
  revenue: number;
  cogs: number;
  grossProfit: number;
  freightAndCustoms: number;
  payrollAndRent: number;
  interestAndFines: number;
  netProfit: number;
}

export interface BalanceSheet {
  cash: number;
  accountsReceivable: number;
  inventoryAsset: number;
  totalAssets: number;
  accountsPayable: number;
  bankLoanAndCredit: number;
  totalLiabilities: number;
  equity: number;
}

export interface CashFlowStatement {
  operatingInflow: number;
  operatingOutflow: number;
  financingNet: number;
  netCashChange: number;
  endingCash: number;
}

export interface FullGameBundle {
  save: GameSaveRecord;
  company: CompanyRecord;
  employees: EmployeeRecord[];
  suppliers: SupplierRecord[];
  products: ProductRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  productionOrders: ProductionOrderRecord[];
  inventory: InventoryRecord[];
  shipments: ShipmentRecord[];
  warehouses: WarehouseRecord[];
  customerOrders: CustomerOrderRecord[];
  transactions: FinancialTransactionRecord[];
  competitors: CompetitorRecord[];
  market: MarketConditionRecord;
  worldEvents: WorldEventRecord[];
  decisionLogs: DecisionLogRecord[];
}
