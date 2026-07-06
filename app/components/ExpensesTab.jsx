"use client";

import { Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { expenseCategoryLabel, fmtDate, formatYen } from "@/lib/accounting";

export default function ExpensesTab({ app }) {
  const { expenses, siteName, openAddExpense, openEditExpense, deleteExpense } = app;

  const sortedExpenses = [...expenses].sort((a, b) => (b.expenseDate || "").localeCompare(a.expenseDate || ""));

  return (
    <div className="space-y-3">
      <button onClick={openAddExpense} className="w-full bg-orange-500 text-white rounded-xl py-3 text-sm font-medium flex items-center justify-center gap-1.5">
        <Plus size={16} /> 支出を記録
      </button>
      {sortedExpenses.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-10 px-6 text-center">
          <Wallet size={28} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm text-slate-500">
            まだ支出がありません。材料費・労務費・外注費などを記録すると、月次・現場別の収支が見えるようになります。
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sortedExpenses.map((exp) => (
            <div key={exp.id} className="bg-white rounded-xl border border-slate-200 px-4 py-3">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 rounded-full px-2 py-0.5 font-medium">
                      {expenseCategoryLabel(exp.category)}
                    </span>
                    <span className="text-[11px] text-slate-400">{fmtDate(exp.expenseDate)}</span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1 break-words">{[exp.vendor, exp.memo].filter(Boolean).join(" / ") || "(内容未記入)"}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{siteName(exp.siteId) || "共通経費"}</p>
                </div>
                <div className="flex items-start gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-slate-800">{formatYen(exp.amount)}</span>
                  <button onClick={() => openEditExpense(exp)} className="text-slate-400" aria-label="編集">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => deleteExpense(exp)} className="text-slate-400" aria-label="削除">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
