'use client';

import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import type { FullGameBundle } from '../types';
import { playWarSound } from '../engine/audio';

interface ExpectedRow {
  skuId: string;
  skuName: string;
  dailyDemand: number;
  leadTimeDays: number;
  safetyStockDays: number;
  expectedSS: number;
  expectedROP: number;
  expectedLandedCost: number;
}

function buildExpectedRows(bundle: FullGameBundle): ExpectedRow[] {
  return bundle.products.map((p, idx) => {
    const dailyDemand = Math.round(18 * bundle.market.demandIndex + idx * 4);
    const leadTimeDays = 18 + idx * 3;
    const safetyStockDays = 7;
    const expectedSS = dailyDemand * safetyStockDays;
    const expectedROP = dailyDemand * leadTimeDays + expectedSS;
    const estFreightPerUnit = Number((p.cbmPerUnit * 1650 * bundle.market.oceanFreightIndex).toFixed(2));
    const tariffRate = (bundle.market.tariffUsPct + (p.isMetal232 ? 10 : 0)) / 100;
    const expectedLandedCost = Number(
      (p.baseCost * (1 + tariffRate) + estFreightPerUnit).toFixed(2)
    );
    return {
      skuId: p.id,
      skuName: p.name,
      dailyDemand,
      leadTimeDays,
      safetyStockDays,
      expectedSS,
      expectedROP,
      expectedLandedCost,
    };
  });
}

export default function ExcelBridge({
  bundle,
  onCommit,
}: {
  bundle: FullGameBundle;
  onCommit: (next: FullGameBundle) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [verifyReport, setVerifyReport] = useState<{
    passed: boolean;
    lines: string[];
  } | null>(null);

  const expectedRows = buildExpectedRows(bundle);

  const handleExportWorkbook = () => {
    const sheetRows = expectedRows.map((r, i) => {
      const p = bundle.products[i];
      const tariffPct = bundle.market.tariffUsPct + (p.isMetal232 ? 10 : 0);
      const freightUnit = Number((p.cbmPerUnit * 1650 * bundle.market.oceanFreightIndex).toFixed(2));
      return {
        SKU_ID: r.skuId,
        品名: r.skuName,
        日均销量_件: r.dailyDemand,
        全链路交期_天: r.leadTimeDays,
        安全库存天数: r.safetyStockDays,
        采购单价_RMB: p.baseCost,
        单件海运费_RMB: freightUnit,
        美线综合关税_Pct: tariffPct,
        '【请计算】安全库存_SS': '',
        '【请计算】再订货点_ROP': '',
        '【请计算】预估到岸单价_RMB': '',
      };
    });

    const guideRows = [
      { 核验公式说明: '安全库存_SS = 日均销量_件 * 安全库存天数' },
      { 核验公式说明: '再订货点_ROP = 日均销量_件 * 全链路交期_天 + 安全库存_SS' },
      { 核验公式说明: '预估到岸单价_RMB = 采购单价_RMB * (1 + 美线综合关税_Pct / 100) + 单件海运费_RMB' },
      { 核验公式说明: '提示：在 Excel 中用公式算好上述三列并保存 .xlsx 后，上传回本系统即可自动核验！' },
    ];

    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(sheetRows);
    const ws2 = XLSX.utils.json_to_sheet(guideRows);
    XLSX.utils.book_append_sheet(wb, ws1, '战局实盘核算表');
    XLSX.utils.book_append_sheet(wb, ws2, '公式核验指引');
    XLSX.writeFile(wb, `GSCW-战局核算-Day${bundle.save.currentDay}.xlsx`);
    playWarSound('stamp');
  };

  const handleUploadVerify = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

      const lines: string[] = [];
      let allPass = rows.length >= expectedRows.length;

      expectedRows.forEach((exp) => {
        const match = rows.find((r) => String(r['SKU_ID'] ?? '').trim() === exp.skuId);
        if (!match) {
          allPass = false;
          lines.push(`✗ ${exp.skuName}：未找到 SKU_ID=${exp.skuId}`);
          return;
        }
        const gotSS = Number(match['【请计算】安全库存_SS']);
        const gotROP = Number(match['【请计算】再订货点_ROP']);
        const gotLanded = Number(match['【请计算】预估到岸单价_RMB']);

        const okSS = Number.isFinite(gotSS) && Math.abs(gotSS - exp.expectedSS) <= Math.max(1, exp.expectedSS * 0.05);
        const okROP = Number.isFinite(gotROP) && Math.abs(gotROP - exp.expectedROP) <= Math.max(1, exp.expectedROP * 0.05);
        const okLanded =
          Number.isFinite(gotLanded) &&
          Math.abs(gotLanded - exp.expectedLandedCost) <= Math.max(0.5, exp.expectedLandedCost * 0.05);

        if (!okSS || !okROP || !okLanded) {
          allPass = false;
          lines.push(
            `✗ ${exp.skuName}：SS(${gotSS || '空'}/${exp.expectedSS}) · ROP(${gotROP || '空'}/${exp.expectedROP}) · 到岸价(${gotLanded || '空'}/${exp.expectedLandedCost})`
          );
        } else {
          lines.push(`✓ ${exp.skuName}：SS=${gotSS}、ROP=${gotROP}、到岸单价=¥${gotLanded} 全部精确通过`);
        }
      });

      setVerifyReport({ passed: allPass, lines });

      if (allPass) {
        playWarSound('coin');
        onCommit({
          ...bundle,
          company: {
            ...bundle.company,
            reputation: Math.min(100, bundle.company.reputation + 3),
          },
          decisionLogs: [
            {
              id: `log-xlsx-${Date.now()}`,
              saveId: bundle.save.id,
              day: bundle.save.currentDay,
              dateStr: `第${bundle.save.currentDay}天`,
              department: 'Excel 实盘核验',
              action: '本地 .xlsx 供应链测算表核验 100% 通过',
              impact: '企业战略核算准确，品牌与董事会信誉 +3',
            },
            ...bundle.decisionLogs,
          ].slice(0, 300),
        });
      } else {
        playWarSound('alert');
      }
    } catch {
      setVerifyReport({
        passed: false,
        lines: ['读取 .xlsx 失败，请确认上传的是未加密的标准 Excel 工作簿。'],
      });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="rounded-lg border border-[#24343D] bg-[#141F26] p-3.5 text-xs text-[#CBD5D0]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-semibold text-[#9ED4BD]">
            Excel 双向实盘核验桥（.xlsx Export → 本地算表 → 上传自动评分）
          </div>
          <p className="mt-0.5 text-[11px] text-[#889D94]">
            导出当前战局真实 SKU、关税与海运参数到 Excel，在本地用公式算完 SS / ROP / 到岸单价后回传验证（容差 ±5%）。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportWorkbook}
            className="rounded border border-[#2C424E] bg-[#1A2830] px-3 py-1.5 text-[11px] font-semibold text-[#9ED4BD] hover:bg-[#233641]"
          >
            1. 导出当前战局 .xlsx
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="rounded bg-[#3A5A4D] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#497060]"
          >
            2. 上传已算 .xlsx 核验 (+3信誉)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleUploadVerify}
            className="hidden"
          />
        </div>
      </div>

      {verifyReport && (
        <div
          className={`mt-3 rounded border p-2.5 text-[11px] ${
            verifyReport.passed
              ? 'border-[#2B5343] bg-[#13261E] text-[#A8E5C8]'
              : 'border-[#542828] bg-[#211315] text-[#F5B4B4]'
          }`}
        >
          <div className="mb-1 font-bold">
            {verifyReport.passed ? '核验通过：所有 SKU 指标计算准确！' : '核验未通过：请对照下列偏差修正 Excel 公式'}
          </div>
          <ul className="space-y-0.5 tabular-nums">
            {verifyReport.lines.map((l, idx) => (
              <li key={idx}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
