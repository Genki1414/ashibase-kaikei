"use client";

import { X } from "lucide-react";
import { EXPENSE_CATEGORIES } from "@/lib/accounting";

export default function ExpenseFormModal({ editingExpenseId, form, setForm, sites, onClose, onSubmit, submitting }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm p-5 modal-safe-bottom max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold text-slate-800">{editingExpenseId ? "支出を編集" : "支出を記録"}</h3>
          <button onClick={onClose} className="text-slate-400">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">日付</label>
              <input
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">金額(円・税込)</label>
              <input
                type="number"
                inputMode="numeric"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder="例:50000"
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">区分</label>
            <div className="grid grid-cols-3 gap-2">
              {EXPENSE_CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, category: c.value }))}
                  className={`rounded-lg py-2 text-xs font-medium border ${
                    form.category === c.value ? "bg-slate-800 text-white border-slate-800" : "border-slate-300 text-slate-600"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">現場</label>
            <select
              value={form.siteId}
              onChange={(e) => setForm((f) => ({ ...f, siteId: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white"
            >
              <option value="">共通経費(現場に紐付けない)</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">支払先</label>
            <input
              type="text"
              value={form.vendor}
              onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))}
              placeholder="例:〇〇建材、〇〇(職人)"
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">メモ</label>
            <input
              type="text"
              value={form.memo}
              onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))}
              placeholder="例:単管パイプ50本 追加購入"
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="w-full bg-slate-800 disabled:bg-slate-400 text-white rounded-lg py-3 text-sm font-medium mt-1"
          >
            {submitting ? "保存中..." : "保存する"}
          </button>
        </div>
      </div>
    </div>
  );
}
