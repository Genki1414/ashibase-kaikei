"use client";

import { useMemo, useState } from "react";
import { Banknote, ChevronLeft, ChevronRight } from "lucide-react";
import { computeMonthlySummary, computeSitePnl, computeUnpaid, currentMonth, formatMonth, formatYen, shiftMonth } from "@/lib/accounting";

export default function ReportTab({ app }) {
  const { invoices, expenses, sites, setTab } = app;
  const [month, setMonth] = useState(currentMonth());

  const summary = useMemo(() => computeMonthlySummary(invoices, expenses, month), [invoices, expenses, month]);
  const unpaid = useMemo(() => computeUnpaid(invoices), [invoices]);
  const sitePnl = useMemo(() => computeSitePnl(invoices, expenses, sites), [invoices, expenses, sites]);

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex items-center justify-between">
        <button onClick={() => setMonth((m) => shiftMonth(m, -1))} className="text-slate-400 px-3 py-2" aria-label="前の月">
          <ChevronLeft size={18} />
        </button>
        <span className="text-sm font-semibold text-slate-800">{formatMonth(month)}</span>
        <button onClick={() => setMonth((m) => shiftMonth(m, 1))} className="text-slate-400 px-3 py-2" aria-label="次の月">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-3 text-center">
          <div className="text-[10px] text-slate-400 mb-1">売上</div>
          <div className="text-sm font-bold text-slate-800 break-all">{formatYen(summary.sales)}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-3 text-center">
          <div className="text-[10px] text-slate-400 mb-1">支出</div>
          <div className="text-sm font-bold text-slate-800 break-all">{formatYen(summary.costTotal)}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-3 text-center">
          <div className="text-[10px] text-slate-400 mb-1">粗利</div>
          <div className={`text-sm font-bold break-all ${summary.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{formatYen(summary.profit)}</div>
        </div>
      </div>
      <p className="text-[10px] text-slate-400">売上は請求書(下書きを除く)の発行日、支出は支払日で集計しています。</p>

      {unpaid.count > 0 && (
        <button onClick={() => setTab("invoices")} className="w-full bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-left">
          <Banknote size={18} className="text-orange-500 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-orange-700">
              未入金 {unpaid.count}件 / {formatYen(unpaid.total)}
            </div>
            <div className="text-[10px] text-orange-600">タップして請求書一覧を確認</div>
          </div>
        </button>
      )}

      {summary.costsByCategory.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h3 className="text-xs font-semibold text-slate-500 mb-2">支出の内訳({formatMonth(month)})</h3>
          <div className="space-y-1.5">
            {summary.costsByCategory.map((c) => (
              <div key={c.value} className="flex justify-between text-sm">
                <span className="text-slate-600">{c.label}</span>
                <span className="text-slate-800 font-medium">{formatYen(c.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <h3 className="text-xs font-semibold text-slate-500 mb-1">現場別の収支(全期間)</h3>
        <p className="text-[10px] text-slate-400 mb-2">請求書・支出を現場に紐付けると、現場ごとの粗利が見えるようになります。</p>
        {sitePnl.length === 0 ? (
          <p className="text-sm text-slate-400 py-3 text-center">まだ請求書・支出のデータがありません</p>
        ) : (
          <div className="space-y-2">
            {sitePnl.map((row) => (
              <div key={row.siteId || "common"} className="border border-slate-100 rounded-lg px-3 py-2">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-sm text-slate-700 min-w-0 break-words">{row.siteName}</span>
                  <span className={`text-sm font-bold shrink-0 ${row.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{formatYen(row.profit)}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  売上 {formatYen(row.sales)} / 支出 {formatYen(row.cost)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
