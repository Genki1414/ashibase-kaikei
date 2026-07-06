"use client";

import { Pencil, Plus, Printer, Receipt, Trash2 } from "lucide-react";
import { fmtDate, formatYen, invoiceStatusLabel, invoiceTotal } from "@/lib/accounting";

function statusBadgeClass(status) {
  if (status === "paid") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "issued") return "bg-orange-50 text-orange-700 border-orange-200";
  return "bg-slate-100 text-slate-500 border-slate-200";
}

export default function InvoicesTab({ app }) {
  const { invoices, isBusy, clientName, siteName, openAddInvoice, openEditInvoice, changeInvoiceStatus, deleteInvoice, downloadInvoiceHtml, settings, setTab } = app;

  const sortedInvoices = [...invoices].sort((a, b) => (b.issueDate || "").localeCompare(a.issueDate || ""));

  return (
    <div className="space-y-3">
      <button onClick={openAddInvoice} className="w-full bg-orange-500 text-white rounded-xl py-3 text-sm font-medium flex items-center justify-center gap-1.5">
        <Plus size={16} /> 請求書を作成
      </button>

      {!settings.registrationNumber && !settings.bankInfo && (
        <button onClick={() => setTab("settings")} className="w-full bg-white border border-dashed border-slate-300 rounded-xl px-4 py-3 text-left">
          <p className="text-xs font-medium text-slate-600">請求書に印字する自社情報が未設定です</p>
          <p className="text-[10px] text-slate-400 mt-0.5">「設定」タブから登録番号(インボイス)や振込先を登録できます。タップして設定へ</p>
        </button>
      )}

      {sortedInvoices.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-10 px-6 text-center">
          <Receipt size={28} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm text-slate-500">まだ請求書がありません。「請求書を作成」から、取引先(元請)への請求書を作成・出力できます。</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sortedInvoices.map((inv) => {
            const busyKey = `invoiceStatus-${inv.id}`;
            return (
              <div key={inv.id} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] border rounded-full px-2 py-0.5 font-medium ${statusBadgeClass(inv.status)}`}>
                        {invoiceStatusLabel(inv.status)}
                      </span>
                      <span className="text-[11px] text-slate-400">{inv.invoiceNo || "番号未設定"}</span>
                    </div>
                    <p className="font-semibold text-slate-800 text-sm mt-1.5 break-words">{clientName(inv.clientId) || "(請求先未設定)"}</p>
                    {(inv.title || siteName(inv.siteId)) && (
                      <p className="text-[11px] text-slate-500 mt-0.5 break-words">{inv.title || siteName(inv.siteId)}</p>
                    )}
                    <p className="text-[10px] text-slate-400 mt-1">
                      発行日 {fmtDate(inv.issueDate)}
                      {inv.status === "paid" && inv.paidAt ? ` / 入金日 ${fmtDate(inv.paidAt)}` : inv.dueDate ? ` / 期限 ${fmtDate(inv.dueDate)}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-bold text-slate-800">{formatYen(invoiceTotal(inv))}</div>
                    <div className="text-[10px] text-slate-400">税込</div>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  {inv.status === "draft" && (
                    <button
                      onClick={() => changeInvoiceStatus(inv, "issued")}
                      disabled={isBusy(busyKey)}
                      className="flex-1 bg-slate-800 disabled:bg-slate-400 text-white rounded-lg py-2 text-xs font-medium"
                    >
                      発行済みにする
                    </button>
                  )}
                  {inv.status === "issued" && (
                    <button
                      onClick={() => changeInvoiceStatus(inv, "paid")}
                      disabled={isBusy(busyKey)}
                      className="flex-1 bg-emerald-600 disabled:bg-emerald-300 text-white rounded-lg py-2 text-xs font-medium"
                    >
                      入金済みにする
                    </button>
                  )}
                  {inv.status === "paid" && (
                    <button
                      onClick={() => changeInvoiceStatus(inv, "issued")}
                      disabled={isBusy(busyKey)}
                      className="flex-1 border border-slate-300 text-slate-500 disabled:opacity-50 rounded-lg py-2 text-xs font-medium"
                    >
                      未入金に戻す
                    </button>
                  )}
                  <button
                    onClick={() => downloadInvoiceHtml(inv)}
                    className="flex-1 border border-slate-300 text-slate-600 rounded-lg py-2 text-xs font-medium flex items-center justify-center gap-1"
                  >
                    <Printer size={13} /> 請求書を出力
                  </button>
                  <button onClick={() => openEditInvoice(inv)} className="text-slate-400 px-1.5" aria-label="編集">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => deleteInvoice(inv)} className="text-slate-400 px-1.5" aria-label="削除">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
