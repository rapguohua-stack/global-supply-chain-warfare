import type {
  BalanceSheet,
  CashFlowStatement,
  FinancialTransactionRecord,
  FullGameBundle,
  IncomeStatement,
} from '../types';

export function formatGameDate(day: number): {
  year: number;
  month: number;
  dayOfMonth: number;
  quarter: number;
  dateStr: string;
  monthPhase: string;
} {
  const start = new Date(2027, 0, 1);
  start.setDate(start.getDate() + Math.max(0, day - 1));
  const year = start.getFullYear();
  const month = start.getMonth() + 1;
  const dayOfMonth = start.getDate();
  const quarter = Math.ceil(month / 3);
  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;

  let monthPhase = '28~31日 · 月度经营报告';
  if (dayOfMonth === 1) monthPhase = '1日 · 月初工资/固费/利息结算';
  else if (dayOfMonth <= 7) monthPhase = '2~7日 · 经营决策窗口';
  else if (dayOfMonth <= 20) monthPhase = '8~20日 · 生产与物流执行期';
  else if (dayOfMonth <= 27) monthPhase = '21~27日 · 市场竞争与回款';

  return { year, month, dayOfMonth, quarter, dateStr, monthPhase };
}

export function computeIncomeStatement(
  txs: FinancialTransactionRecord[],
  sinceDay = 1
): IncomeStatement {
  const list = txs.filter((t) => t.day >= sinceDay);
  const sum = (fn: (t: FinancialTransactionRecord) => boolean) =>
    list.filter(fn).reduce((a, t) => a + Math.abs(t.amount), 0);

  const revenue = sum((t) => t.type === 'revenue_cash' || t.type === 'ar_collection');
  const cogs = sum((t) => t.type === 'cogs_settlement');
  const grossProfit = revenue - cogs;
  const freightAndCustoms = sum((t) => t.type === 'freight_cost' || t.type === 'customs_duty_dd');
  const payrollAndRent = sum((t) => t.type === 'payroll_rent');
  const interestAndFines = sum((t) => t.type === 'loan_interest' || t.type === 'survey_academy');
  const netProfit = grossProfit - freightAndCustoms - payrollAndRent - interestAndFines;

  return {
    revenue: Math.round(revenue),
    cogs: Math.round(cogs),
    grossProfit: Math.round(grossProfit),
    freightAndCustoms: Math.round(freightAndCustoms),
    payrollAndRent: Math.round(payrollAndRent),
    interestAndFines: Math.round(interestAndFines),
    netProfit: Math.round(netProfit),
  };
}

export function computeBalanceSheet(bundle: FullGameBundle): BalanceSheet {
  const cash = Math.round(bundle.company.cash);
  const accountsReceivable = Math.round(
    bundle.customerOrders
      .filter((o) => o.status === 'fulfilled_ar' && !o.defaulted)
      .reduce((a, o) => a + (o.totalAmount - o.paidAmount), 0)
  );
  const invValue = bundle.inventory
    .filter((i) => i.status !== 'defective')
    .reduce((a, i) => a + i.qty * i.unitCost, 0);
  const wipShipValue = bundle.shipments
    .filter((s) => s.status === 'active')
    .reduce((a, s) => a + s.qty * s.unitCost, 0);
  const inventoryAsset = Math.round(invValue + wipShipValue);
  const totalAssets = cash + accountsReceivable + inventoryAsset;

  const accountsPayable = Math.round(
    bundle.purchaseOrders
      .filter((p) => p.status !== 'cancelled')
      .reduce((a, p) => a + p.unpaidAmount, 0)
  );
  const bankLoanAndCredit = Math.round(bundle.company.bankLoan + bundle.company.creditUsed);
  const totalLiabilities = accountsPayable + bankLoanAndCredit;
  const equity = totalAssets - totalLiabilities;

  return {
    cash,
    accountsReceivable,
    inventoryAsset,
    totalAssets,
    accountsPayable,
    bankLoanAndCredit,
    totalLiabilities,
    equity,
  };
}

export function computeCashFlowStatement(
  txs: FinancialTransactionRecord[],
  endingCash: number,
  sinceDay = 1
): CashFlowStatement {
  const cashTxs = txs.filter((t) => t.isCash && t.day >= sinceDay);
  const operatingInflow = Math.round(
    cashTxs.filter((t) => t.amount > 0 && t.type !== 'loan_proceeds').reduce((a, t) => a + t.amount, 0)
  );
  const operatingOutflow = Math.round(
    cashTxs.filter((t) => t.amount < 0 && t.type !== 'loan_interest').reduce((a, t) => a + Math.abs(t.amount), 0)
  );
  const financingNet = Math.round(
    cashTxs
      .filter((t) => t.type === 'loan_proceeds' || t.type === 'loan_interest')
      .reduce((a, t) => a + t.amount, 0)
  );
  return {
    operatingInflow,
    operatingOutflow,
    financingNet,
    netCashChange: operatingInflow - operatingOutflow + financingNet,
    endingCash: Math.round(endingCash),
  };
}

export function recordFinancialTx(
  bundle: FullGameBundle,
  params: {
    type: FinancialTransactionRecord['type'];
    source: string;
    destination: string;
    amount: number;
    isCash: boolean;
    note: string;
    refId?: string;
  }
): FullGameBundle {
  const { dateStr } = formatGameDate(bundle.save.currentDay);
  const tx: FinancialTransactionRecord = {
    id: `tx-${bundle.save.currentDay}-${bundle.transactions.length + 1}-${Math.random().toString(36).slice(2, 6)}`,
    saveId: bundle.save.id,
    day: bundle.save.currentDay,
    dateStr,
    ...params,
    amount: Math.round(params.amount),
  };

  let cash = bundle.company.cash;
  let creditUsed = bundle.company.creditUsed;
  let bankrupt = bundle.company.bankrupt;
  let forensicAutopsy = bundle.company.forensicAutopsy;

  if (params.isCash) {
    cash += params.amount;
    if (cash < 0) {
      const deficit = Math.abs(cash);
      if (creditUsed + deficit <= bundle.company.creditLimit) {
        creditUsed += deficit;
        cash = 0;
      } else {
        // 触发不可逆破产清算
        bankrupt = true;
        const allOutflows = [...bundle.transactions, tx]
          .filter((t) => t.isCash && t.amount < 0)
          .sort((a, b) => a.amount - b.amount)
          .slice(0, 6)
          .map((t) => ({ day: t.day, desc: `${t.note} (${t.destination})`, amount: Math.abs(t.amount) }));
        forensicAutopsy = {
          day: bundle.save.currentDay,
          dateStr,
          cause: `第 ${bundle.save.currentDay} 天 (${dateStr}) 因支付【${params.note}】¥${Math.abs(params.amount).toLocaleString()}，企业可用现金与 ¥${bundle.company.creditLimit.toLocaleString()} 授信额度全部耗尽，触发强制破产清算！`,
          topOutflows: allOutflows,
          lesson: '订单越多越容易“黑字倒闭”：大额预付采购款 + 提前垫付海运费 + 客户应收账期错配是跨境资金链断裂的头号杀手。',
        };
      }
    }
  }

  const totalRevenue =
    params.type === 'revenue_cash' || params.type === 'ar_collection'
      ? bundle.company.totalRevenue + Math.max(0, params.amount)
      : bundle.company.totalRevenue;

  return {
    ...bundle,
    save: { ...bundle.save, bankrupt },
    company: {
      ...bundle.company,
      cash: Math.round(cash),
      creditUsed: Math.round(creditUsed),
      totalRevenue: Math.round(totalRevenue),
      bankrupt,
      forensicAutopsy,
    },
    transactions: [...bundle.transactions, tx],
  };
}
