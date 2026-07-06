"use client";

import { Plus, Trash2, X } from "lucide-react";
import { formatYen, invoiceSubtotal, invoiceTax, invoiceTotal, itemAmount } from "@/lib/accounting";

const EMPTY_ITEM = { name: "", qty: "", unit: "", unitPrice: "" };

export default function InvoiceFormModal({ editingInvoiceId, form, setForm, clients, sites, onClose, onSubmit, submitting }) {
  const preview = { items: form.items, taxRate: form.taxRate };

  function setItem(index, key, value) {
    setForm((f) => ({ ...f, items: f.items.map((it, i) => (i === index ? { ...it, [key]: value } : it)) }));
  }
  function addItem() {
    setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }));
  }
  function removeItem(index) {
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== index) }));
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm p-5 modal-safe-bottom max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold text-slate-800">{editingInvoiceId ? "請求書を編集" : "請求書を作成"}</h3>
          <button onClick={onClose} className="text-slate-400">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">請求書番号</label>
              <input
                type="text"
                value={form.invoiceNo}
                onChange={(e) => setForm((f) => ({ ...f, invoiceNo: e.target.value }))}
                placeholder="例:202607-001"
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">発行日</label>
              <input
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm((f) => ({ ...f, issueDate: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">請求先(取引先・元請)</label>
            <select
              value={form.clientId}
              onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white"
            >
              <option value="">未設定</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {clients.length === 0 && <p className="text-[11px] text-slate-400 mt-1">「設定」タブから取引先(元請)を登録できます</p>}
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">現場</label>
            <select
              value={form.siteId}
              onChange={(e) => setForm((f) => ({ ...f, siteId: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white"
            >
              <option value="">未設定(現場に紐付けない)</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">件名</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="例:〇〇邸新築工事 足場工事代金"
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">支払期限</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">消費税率(%)</label>
              <input
                type="number"
                inputMode="decimal"
                value={form.taxRate}
                onChange={(e) => setForm((f) => ({ ...f, taxRate: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1 block">明細</label>
            <div className="space-y-2">
              {form.items.map((item, i) => (
                <div key={i} className="border border-slate-200 rounded-lg p-2.5 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => setItem(i, "name", e.target.value)}
                      placeholder="例:足場架払し(80㎡)"
                      className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                    <button onClick={() => removeItem(i)} className="text-slate-400 shrink-0 px-1" aria-label="明細を削除">
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <input
                      type="number"
                      inputMode="decimal"
                      value={item.qty}
                      onChange={(e) => setItem(i, "qty", e.target.value)}
                      placeholder="数量"
                      className="w-16 border border-slate-300 rounded-lg px-2 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) => setItem(i, "unit", e.target.value)}
                      placeholder="単位"
                      className="w-14 border border-slate-300 rounded-lg px-2 py-2 text-sm"
                    />
                    <span className="text-slate-400 text-xs">×</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={item.unitPrice}
                      onChange={(e) => setItem(i, "unitPrice", e.target.value)}
                      placeholder="単価(円)"
                      className="flex-1 min-w-0 border border-slate-300 rounded-lg px-2 py-2 text-sm"
                    />
                  </div>
                  <p className="text-right text-xs text-slate-500">{formatYen(itemAmount(item))}</p>
                </div>
              ))}
            </div>
            <button onClick={addItem} className="mt-2 w-full border border-dashed border-slate-300 text-slate-500 rounded-lg py-2 text-xs font-medium flex items-center justify-center gap-1">
              <Plus size={14} /> 明細行を追加
            </button>
          </div>

          <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-1">
            <div className="flex justify-between text-slate-600">
              <span>小計(税抜)</span>
              <span>{formatYen(invoiceSubtotal(preview))}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>消費税</span>
              <span>{formatYen(invoiceTax(preview))}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-800 pt-1 border-t border-slate-200">
              <span>合計(税込)</span>
              <span>{formatYen(invoiceTotal(preview))}</span>
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1 block">備考(請求書に印字されます)</label>
            <textarea
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              rows={2}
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
