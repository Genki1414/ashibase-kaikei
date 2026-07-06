"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calculator, FileText, LogOut, Settings, TrendingUp, TriangleAlert, Wallet } from "lucide-react";
import { createSupabaseClient, SUPABASE_CONFIGURED } from "@/lib/supabase";
import { fetchCompanyData, clientsApi, sitesApi } from "@/lib/dataClient";
import { fetchAccountingData, invoicesApi, expensesApi, accountingSettingsApi } from "@/lib/accountingClient";
import { computeEffectiveStatus } from "@/lib/companyStatus";
import {
  escapeHtml,
  fmtDate,
  formatYen,
  invoiceSubtotal,
  invoiceTax,
  invoiceTotal,
  itemAmount,
  suggestInvoiceNo,
  today,
} from "@/lib/accounting";
import { CompanyBlockedScreen } from "./LoginGate";
import { NavButton } from "./ui";
import ReportTab from "./ReportTab";
import InvoicesTab from "./InvoicesTab";
import ExpensesTab from "./ExpensesTab";
import SettingsTab from "./SettingsTab";
import InvoiceFormModal from "./modals/InvoiceFormModal";
import ExpenseFormModal from "./modals/ExpenseFormModal";
import ConfirmDialog from "./modals/ConfirmDialog";

const EMPTY_INVOICE_FORM = {
  invoiceNo: "",
  issueDate: "",
  clientId: "",
  siteId: "",
  title: "",
  dueDate: "",
  taxRate: "10",
  items: [{ name: "", qty: "", unit: "", unitPrice: "" }],
  note: "",
};
const EMPTY_EXPENSE_FORM = { expenseDate: "", amount: "", category: "material", siteId: "", vendor: "", memo: "" };

export default function AppShell({ session, onLogout }) {
  const supabase = useMemo(() => createSupabaseClient(session.jwt), [session.jwt]);

  const [clients, setClients] = useState([]);
  const [sites, setSites] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [settings, setSettings] = useState({ registrationNumber: "", companyAddress: "", companyTel: "", bankInfo: "", invoiceNote: "" });
  const [companyBlockedReason, setCompanyBlockedReason] = useState(null);

  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("error");
  const [tab, setTab] = useState("report");
  const [confirmDialog, setConfirmDialog] = useState(null);

  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState(EMPTY_INVOICE_FORM);

  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [expenseForm, setExpenseForm] = useState(EMPTY_EXPENSE_FORM);

  const [busy, setBusy] = useState({});
  const busyRef = useRef({});
  function isBusy(key) {
    return !!busy[key];
  }
  // 通信中は同じ操作を再度実行できないようにする(二重送信防止)。
  // busyRefで同期的に判定することで、setState反映前の連打も防ぐ。
  const withBusy = useCallback(async (key, fn) => {
    if (busyRef.current[key]) return;
    busyRef.current[key] = true;
    setBusy((b) => ({ ...b, [key]: true }));
    try {
      await fn();
    } finally {
      busyRef.current[key] = false;
      setBusy((b) => {
        const next = { ...b };
        delete next[key];
        return next;
      });
    }
  }, []);

  function flash(msg, type = "error") {
    setNotice(msg);
    setNoticeType(type);
    setTimeout(() => setNotice(""), 4500);
  }
  function askConfirm(title, message, onConfirm, confirmLabel = "実行する") {
    setConfirmDialog({ title, message, onConfirm, confirmLabel });
  }
  function closeConfirm() {
    setConfirmDialog(null);
  }

  const loadData = useCallback(async () => {
    if (!supabase) {
      setDataLoading(false);
      setDataError(true);
      return;
    }
    setDataLoading(true);
    setDataError(false);
    try {
      const [base, accounting] = await Promise.all([
        fetchCompanyData(supabase, session.companyId),
        fetchAccountingData(supabase, session.companyId),
      ]);
      // base.companyがnullなのは「運営側で会社が完全削除された」ケース。
      const effective = base.company ? computeEffectiveStatus(base.company) : "deleted";
      setCompanyBlockedReason(effective === "active" ? null : effective);
      setClients(base.clients);
      setSites(base.sites);
      setInvoices(accounting.invoices);
      setExpenses(accounting.expenses);
      setSettings(accounting.settings);
      setDataLoading(false);
    } catch (e) {
      console.error(e);
      setDataError(true);
      setDataLoading(false);
    }
  }, [supabase, session.companyId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  function clientName(id) {
    return clients.find((c) => c.id === id)?.name || "";
  }
  function siteName(id) {
    return sites.find((s) => s.id === id)?.name || "";
  }

  // ---------- 取引先(元請) ----------
  async function addClient(name) {
    const trimmed = (name || "").trim();
    if (!trimmed) {
      flash("取引先名を入力してください");
      return false;
    }
    let ok = false;
    await withBusy("addClient", async () => {
      try {
        const created = await clientsApi.create(supabase, session.companyId, trimmed);
        setClients((prev) => [...prev, created]);
        flash("取引先を登録しました", "success");
        ok = true;
      } catch (e) {
        console.error(e);
        flash("取引先の登録に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
    return ok;
  }
  async function updateClient(id, name) {
    const trimmed = (name || "").trim();
    if (!trimmed) return false;
    let ok = false;
    await withBusy("updateClient", async () => {
      try {
        const updated = await clientsApi.update(supabase, session.companyId, id, trimmed);
        setClients((prev) => prev.map((c) => (c.id === id ? updated : c)));
        ok = true;
      } catch (e) {
        console.error(e);
        flash("取引先の編集に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
    return ok;
  }
  function deleteClient(id) {
    const c = clients.find((cc) => cc.id === id);
    askConfirm("取引先を削除しますか?", `「${c?.name || ""}」を削除します。紐付いていた請求書・現場は「未設定」になります。`, () =>
      withBusy("confirmDialog", async () => {
        try {
          await clientsApi.remove(supabase, session.companyId, id);
          setClients((prev) => prev.filter((cc) => cc.id !== id));
          setSites((prev) => prev.map((s) => (s.clientId === id ? { ...s, clientId: "" } : s)));
          setInvoices((prev) => prev.map((inv) => (inv.clientId === id ? { ...inv, clientId: "" } : inv)));
        } catch (e) {
          flash("取引先の削除に失敗しました。電波状況を確認し、もう一度お試しください。");
        }
        closeConfirm();
      })
    );
  }

  // ---------- 現場 ----------
  async function addSite(name, clientId) {
    const trimmed = (name || "").trim();
    if (!trimmed) {
      flash("現場名を入力してください");
      return false;
    }
    let ok = false;
    await withBusy("addSite", async () => {
      try {
        const created = await sitesApi.create(supabase, session.companyId, { name: trimmed, clientId });
        setSites((prev) => [...prev, created]);
        flash("現場を登録しました", "success");
        ok = true;
      } catch (e) {
        console.error(e);
        flash("現場の登録に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
    return ok;
  }
  async function updateSite(id, name, clientId) {
    const trimmed = (name || "").trim();
    if (!trimmed) return false;
    let ok = false;
    await withBusy("updateSite", async () => {
      try {
        const updated = await sitesApi.update(supabase, session.companyId, id, { name: trimmed, clientId });
        setSites((prev) => prev.map((s) => (s.id === id ? updated : s)));
        ok = true;
      } catch (e) {
        console.error(e);
        flash("現場の編集に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
    return ok;
  }
  function deleteSite(id) {
    const s = sites.find((ss) => ss.id === id);
    askConfirm("現場を削除しますか?", `「${s?.name || ""}」を削除します。紐付いていた請求書・支出は「現場なし」になります。`, () =>
      withBusy("confirmDialog", async () => {
        try {
          await sitesApi.remove(supabase, session.companyId, id);
          setSites((prev) => prev.filter((ss) => ss.id !== id));
          setInvoices((prev) => prev.map((inv) => (inv.siteId === id ? { ...inv, siteId: "" } : inv)));
          setExpenses((prev) => prev.map((e) => (e.siteId === id ? { ...e, siteId: "" } : e)));
        } catch (e) {
          flash("現場の削除に失敗しました。電波状況を確認し、もう一度お試しください。");
        }
        closeConfirm();
      })
    );
  }

  // ---------- 請求書 ----------
  function openAddInvoice() {
    const issueDate = today();
    setEditingInvoiceId(null);
    setInvoiceForm({ ...EMPTY_INVOICE_FORM, issueDate, invoiceNo: suggestInvoiceNo(invoices, issueDate), items: [{ name: "", qty: "", unit: "", unitPrice: "" }] });
    setShowInvoiceForm(true);
  }
  function openEditInvoice(inv) {
    setEditingInvoiceId(inv.id);
    setInvoiceForm({
      invoiceNo: inv.invoiceNo,
      issueDate: inv.issueDate,
      clientId: inv.clientId,
      siteId: inv.siteId,
      title: inv.title,
      dueDate: inv.dueDate,
      taxRate: String(inv.taxRate),
      items:
        inv.items.length > 0
          ? inv.items.map((it) => ({ name: it.name || "", qty: String(it.qty ?? ""), unit: it.unit || "", unitPrice: String(it.unitPrice ?? "") }))
          : [{ name: "", qty: "", unit: "", unitPrice: "" }],
      note: inv.note,
    });
    setShowInvoiceForm(true);
  }
  async function submitInvoiceForm() {
    await withBusy("invoiceForm", async () => {
      try {
        if (!invoiceForm.issueDate) {
          flash("発行日を入力してください");
          return;
        }
        const items = invoiceForm.items
          .filter((it) => String(it.name || "").trim() || Number(it.qty) || Number(it.unitPrice))
          .map((it) => ({ name: String(it.name || "").trim(), qty: Number(it.qty) || 0, unit: String(it.unit || "").trim(), unitPrice: Number(it.unitPrice) || 0 }));
        if (items.length === 0) {
          flash("明細を1行以上入力してください");
          return;
        }
        const rate = Number(invoiceForm.taxRate);
        const fields = {
          invoiceNo: invoiceForm.invoiceNo.trim(),
          issueDate: invoiceForm.issueDate,
          clientId: invoiceForm.clientId,
          siteId: invoiceForm.siteId,
          title: invoiceForm.title.trim(),
          dueDate: invoiceForm.dueDate,
          taxRate: Number.isFinite(rate) && rate >= 0 ? rate : 10,
          items,
          note: invoiceForm.note,
        };
        if (editingInvoiceId) {
          const updated = await invoicesApi.update(supabase, session.companyId, editingInvoiceId, fields);
          setInvoices((prev) => prev.map((inv) => (inv.id === editingInvoiceId ? updated : inv)));
          flash("請求書を更新しました", "success");
        } else {
          const created = await invoicesApi.create(supabase, session.companyId, { ...fields, status: "draft" });
          setInvoices((prev) => [created, ...prev]);
          flash("請求書を作成しました(下書き)", "success");
        }
        setShowInvoiceForm(false);
      } catch (e) {
        console.error(e);
        flash("保存に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
  }
  async function changeInvoiceStatus(inv, status) {
    await withBusy(`invoiceStatus-${inv.id}`, async () => {
      try {
        const fields = status === "paid" ? { status, paidAt: today() } : { status, paidAt: "" };
        const updated = await invoicesApi.update(supabase, session.companyId, inv.id, fields);
        setInvoices((prev) => prev.map((x) => (x.id === inv.id ? updated : x)));
        if (status === "issued") flash("発行済み(未入金)にしました", "success");
        if (status === "paid") flash("入金済みにしました", "success");
        if (status === "draft") flash("下書きに戻しました", "success");
      } catch (e) {
        console.error(e);
        flash("更新に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
  }
  function deleteInvoice(inv) {
    askConfirm("請求書を削除しますか?", "この操作は取り消せません。売上の集計からも除外されます。", () =>
      withBusy("confirmDialog", async () => {
        try {
          await invoicesApi.remove(supabase, session.companyId, inv.id);
          setInvoices((prev) => prev.filter((x) => x.id !== inv.id));
        } catch (e) {
          flash("削除に失敗しました。電波状況を確認し、もう一度お試しください。");
        }
        closeConfirm();
      })
    );
  }

  // ---------- 請求書の出力(HTMLダウンロード→開いた先で印刷/PDF保存) ----------
  function downloadInvoiceHtml(inv) {
    const cName = clientName(inv.clientId);
    const sName = siteName(inv.siteId);
    const rows = inv.items
      .map(
        (it) =>
          `<tr><td>${escapeHtml(it.name)}</td><td class="num">${escapeHtml(String(it.qty || ""))}</td><td>${escapeHtml(it.unit || "")}</td><td class="num">${escapeHtml((Number(it.unitPrice) || 0).toLocaleString("ja-JP"))}</td><td class="num">${escapeHtml(itemAmount(it).toLocaleString("ja-JP"))}</td></tr>`
      )
      .join("");
    const subtotal = invoiceSubtotal(inv);
    const tax = invoiceTax(inv);
    const total = invoiceTotal(inv);
    const noteLines = [inv.note, settings.invoiceNote].filter(Boolean).join("\n");
    const html = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="UTF-8"><title>請求書 ${escapeHtml(inv.invoiceNo)}</title>
<style>
body{font-family:sans-serif;padding:32px;color:#1e293b;max-width:720px;margin:0 auto;}
h1{font-size:24px;text-align:center;letter-spacing:12px;margin:0 0 20px;}
.meta{text-align:right;font-size:12px;color:#475569;margin-bottom:16px;}
.head{display:flex;justify-content:space-between;gap:16px;margin-bottom:16px;}
.to{font-size:16px;font-weight:bold;border-bottom:2px solid #1e293b;padding-bottom:4px;min-width:45%;}
.from{font-size:11px;color:#334155;text-align:left;line-height:1.7;}
.title{font-size:13px;margin:4px 0;}
.total-box{border:2px solid #1e293b;display:inline-block;padding:10px 24px;font-size:18px;font-weight:bold;margin:8px 0 16px;}
table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px;}
th,td{border:1px solid #94a3b8;padding:7px 9px;text-align:left;}
th{background:#f1f5f9;}
td.num,th.num{text-align:right;}
.sum td{border:none;padding:4px 9px;}
.sum{width:45%;margin-left:auto;margin-top:8px;font-size:13px;}
.sum .grand{font-weight:bold;border-top:1px solid #1e293b;}
.bank{border:1px solid #94a3b8;background:#f8fafc;padding:10px 14px;font-size:12px;margin-top:16px;white-space:pre-wrap;}
.note{font-size:11px;color:#475569;margin-top:12px;white-space:pre-wrap;}
button{margin-top:24px;padding:10px 18px;font-size:14px;border:none;background:#1e293b;color:#fff;border-radius:6px;}
@media print{ button{ display:none; } }
</style></head>
<body>
<h1>請求書</h1>
<div class="meta">請求書番号:${escapeHtml(inv.invoiceNo || "未設定")}<br>発行日:${escapeHtml(fmtDate(inv.issueDate))}${inv.dueDate ? `<br>お支払期限:${escapeHtml(fmtDate(inv.dueDate))}` : ""}</div>
<div class="head">
  <div>
    <div class="to">${escapeHtml(cName || "(請求先未設定)")} 御中</div>
    ${inv.title ? `<p class="title">件名:${escapeHtml(inv.title)}</p>` : ""}
    ${sName ? `<p class="title">現場:${escapeHtml(sName)}</p>` : ""}
    <p class="title">下記の通りご請求申し上げます。</p>
    <div class="total-box">ご請求金額 ${escapeHtml(formatYen(total))}(税込)</div>
  </div>
  <div class="from">
    <strong>${escapeHtml(session.companyName)}</strong><br>
    ${settings.companyAddress ? `${escapeHtml(settings.companyAddress)}<br>` : ""}
    ${settings.companyTel ? `TEL:${escapeHtml(settings.companyTel)}<br>` : ""}
    ${settings.registrationNumber ? `登録番号:${escapeHtml(settings.registrationNumber)}` : ""}
  </div>
</div>
<table><thead><tr><th>品目</th><th class="num">数量</th><th>単位</th><th class="num">単価(円)</th><th class="num">金額(円)</th></tr></thead>
<tbody>${rows}</tbody></table>
<table class="sum"><tbody>
<tr><td>小計(税抜)</td><td class="num">${escapeHtml(formatYen(subtotal))}</td></tr>
<tr><td>消費税(${escapeHtml(String(inv.taxRate))}%対象 ${escapeHtml(formatYen(subtotal))})</td><td class="num">${escapeHtml(formatYen(tax))}</td></tr>
<tr class="grand"><td>合計(税込)</td><td class="num">${escapeHtml(formatYen(total))}</td></tr>
</tbody></table>
${settings.bankInfo ? `<div class="bank"><strong>お振込先</strong>\n${escapeHtml(settings.bankInfo)}</div>` : ""}
${noteLines ? `<p class="note">${escapeHtml(noteLines)}</p>` : ""}
<button onclick="window.print()">印刷 / PDFに保存</button>
</body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `請求書_${inv.invoiceNo || inv.issueDate}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    flash("ダウンロードしたファイルを開くと、印刷・PDF保存・共有ができます", "success");
  }

  // ---------- 支出 ----------
  function openAddExpense() {
    setEditingExpenseId(null);
    setExpenseForm({ ...EMPTY_EXPENSE_FORM, expenseDate: today() });
    setShowExpenseForm(true);
  }
  function openEditExpense(exp) {
    setEditingExpenseId(exp.id);
    setExpenseForm({ expenseDate: exp.expenseDate, amount: String(exp.amount), category: exp.category, siteId: exp.siteId, vendor: exp.vendor, memo: exp.memo });
    setShowExpenseForm(true);
  }
  async function submitExpenseForm() {
    await withBusy("expenseForm", async () => {
      try {
        const amount = parseInt(expenseForm.amount, 10);
        if (!expenseForm.expenseDate) {
          flash("日付を入力してください");
          return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
          flash("金額を入力してください");
          return;
        }
        const fields = {
          expenseDate: expenseForm.expenseDate,
          amount,
          category: expenseForm.category,
          siteId: expenseForm.siteId,
          vendor: expenseForm.vendor.trim(),
          memo: expenseForm.memo.trim(),
        };
        if (editingExpenseId) {
          const updated = await expensesApi.update(supabase, session.companyId, editingExpenseId, fields);
          setExpenses((prev) => prev.map((e) => (e.id === editingExpenseId ? updated : e)));
          flash("支出を更新しました", "success");
        } else {
          const created = await expensesApi.create(supabase, session.companyId, fields);
          setExpenses((prev) => [created, ...prev]);
          flash("支出を記録しました", "success");
        }
        setShowExpenseForm(false);
      } catch (e) {
        console.error(e);
        flash("保存に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
  }
  function deleteExpense(exp) {
    askConfirm("支出を削除しますか?", "この操作は取り消せません。", () =>
      withBusy("confirmDialog", async () => {
        try {
          await expensesApi.remove(supabase, session.companyId, exp.id);
          setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
        } catch (e) {
          flash("削除に失敗しました。電波状況を確認し、もう一度お試しください。");
        }
        closeConfirm();
      })
    );
  }

  // ---------- 自社情報(請求書の記載事項) ----------
  async function saveSettings(draft) {
    let ok = false;
    await withBusy("accountingSettings", async () => {
      try {
        const saved = await accountingSettingsApi.upsert(supabase, session.companyId, draft);
        setSettings(saved);
        flash("自社情報を保存しました", "success");
        ok = true;
      } catch (e) {
        console.error(e);
        flash("保存に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    });
    return ok;
  }

  const app = {
    session,
    isBusy,
    clients,
    sites,
    invoices,
    expenses,
    settings,
    tab,
    setTab,
    flash,
    clientName,
    siteName,
    // 取引先・現場
    addClient,
    updateClient,
    deleteClient,
    addSite,
    updateSite,
    deleteSite,
    // 請求書
    openAddInvoice,
    openEditInvoice,
    changeInvoiceStatus,
    deleteInvoice,
    downloadInvoiceHtml,
    saveSettings,
    // 支出
    openAddExpense,
    openEditExpense,
    deleteExpense,
    onLogout,
  };

  if (companyBlockedReason) {
    return <CompanyBlockedScreen reason={companyBlockedReason} onLogout={onLogout} />;
  }

  return (
    <div className="min-h-screen bg-slate-100 safe-content-bottom font-sans">
      <header className="bg-slate-800 text-white px-5 pt-6 pb-5 safe-header-top">
        <div className="flex items-center justify-between gap-2">
          <button onClick={() => setTab("report")} className="flex items-center gap-2 min-w-0 text-left">
            <Calculator size={22} className="text-orange-400 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight leading-tight truncate">AshiBase会計</h1>
              <p className="text-slate-400 text-[11px] truncate">
                {session.companyName} / {session.actorName}
              </p>
            </div>
          </button>
          <button onClick={onLogout} className="text-slate-400 shrink-0 flex flex-col items-center gap-0.5" aria-label="アカウント切替">
            <LogOut size={15} />
            <span className="text-[9px]">切替</span>
          </button>
        </div>
      </header>

      {!SUPABASE_CONFIGURED && (
        <div className="mx-4 mt-3 bg-amber-50 border border-amber-200 text-amber-700 text-xs px-3 py-2 rounded">
          Supabaseの接続情報が未設定です(.env.localを確認してください)。データは保存されません。
        </div>
      )}
      {notice && (
        <div
          className={`mx-4 mt-3 text-sm px-3 py-2 rounded flex items-center gap-2 border ${
            noticeType === "error" ? "bg-red-50 border-red-200 text-red-700" : "bg-emerald-50 border-emerald-200 text-emerald-700"
          }`}
        >
          {noticeType === "error" && <TriangleAlert size={16} />}
          {notice}
        </div>
      )}

      <main className="px-4 pt-5 max-w-md mx-auto">
        {dataLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16">
            <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" />
            <p className="text-center text-sm text-slate-400">会計データを読み込み中...</p>
          </div>
        ) : dataError ? (
          <div className="bg-white rounded-2xl border border-red-200 py-10 px-6 text-center">
            <TriangleAlert size={24} className="text-red-500 mx-auto mb-3" />
            <p className="text-sm text-slate-600 mb-2">データの読み込みに失敗しました。</p>
            <p className="text-[11px] text-slate-400 mb-4">
              初めて利用する場合は、Supabaseに <code>supabase/schema.sql</code> が適用済みか確認してください。
            </p>
            <button onClick={loadData} className="bg-slate-800 text-white rounded-lg px-5 py-2.5 text-sm font-medium">
              再読み込み
            </button>
          </div>
        ) : (
          <>
            {tab === "report" && <ReportTab app={app} />}
            {tab === "invoices" && <InvoicesTab app={app} />}
            {tab === "expenses" && <ExpensesTab app={app} />}
            {tab === "settings" && <SettingsTab app={app} />}
          </>
        )}
      </main>

      {showInvoiceForm && (
        <InvoiceFormModal
          editingInvoiceId={editingInvoiceId}
          form={invoiceForm}
          setForm={setInvoiceForm}
          clients={clients}
          sites={sites}
          onClose={() => setShowInvoiceForm(false)}
          onSubmit={submitInvoiceForm}
          submitting={isBusy("invoiceForm")}
        />
      )}
      {showExpenseForm && (
        <ExpenseFormModal
          editingExpenseId={editingExpenseId}
          form={expenseForm}
          setForm={setExpenseForm}
          sites={sites}
          onClose={() => setShowExpenseForm(false)}
          onSubmit={submitExpenseForm}
          submitting={isBusy("expenseForm")}
        />
      )}
      {confirmDialog && <ConfirmDialog dialog={confirmDialog} onClose={closeConfirm} submitting={isBusy("confirmDialog")} />}

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex max-w-md mx-auto safe-bottom-nav">
        <NavButton icon={<TrendingUp size={19} />} label="収支" active={tab === "report"} onClick={() => setTab("report")} />
        <NavButton icon={<FileText size={19} />} label="請求書" active={tab === "invoices"} onClick={() => setTab("invoices")} />
        <NavButton icon={<Wallet size={19} />} label="支出" active={tab === "expenses"} onClick={() => setTab("expenses")} />
        <NavButton icon={<Settings size={19} />} label="設定" active={tab === "settings"} onClick={() => setTab("settings")} />
      </nav>
    </div>
  );
}
