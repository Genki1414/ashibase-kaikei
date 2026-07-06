// 会計機能の純粋計算ロジック(請求書の金額計算・月次収支・現場別収支)と共通ユーティリティ。
// 金額はすべて整数の円で扱い、端数は切り捨て(floor)で統一する。
// データの形は camelCase(Supabaseとの変換は lib/accountingClient.js に閉じ込める)。

// ---------- 共通ユーティリティ(資材管理アプリのlib/calc.jsから移植) ----------
export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function fmtDate(d) {
  if (!d) return "未設定";
  const [y, m, day] = d.split("-");
  return `${y}/${m}/${day}`;
}

export function escapeHtml(str) {
  return String(str).replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '\"': "&quot;", "'": "&#39;" }[c]));
}

export const EXPENSE_CATEGORIES = [
  { value: "material", label: "材料費" },
  { value: "labor", label: "労務費" },
  { value: "outsourcing", label: "外注費" },
  { value: "transport", label: "運搬費" },
  { value: "other", label: "諸経費" },
];

export function expenseCategoryLabel(value) {
  return EXPENSE_CATEGORIES.find((c) => c.value === value)?.label || "諸経費";
}

export const INVOICE_STATUSES = [
  { value: "draft", label: "下書き" },
  { value: "issued", label: "未入金" },
  { value: "paid", label: "入金済み" },
];

export function invoiceStatusLabel(value) {
  return INVOICE_STATUSES.find((s) => s.value === value)?.label || value;
}

export function formatYen(n) {
  const num = Math.trunc(Number(n) || 0);
  const abs = Math.abs(num).toLocaleString("ja-JP");
  return num < 0 ? `-¥${abs}` : `¥${abs}`;
}

// 明細1行の金額。数量×単価の切り捨て。
export function itemAmount(item) {
  const qty = Number(item?.qty);
  const unitPrice = Number(item?.unitPrice);
  if (!Number.isFinite(qty) || !Number.isFinite(unitPrice)) return 0;
  return Math.floor(qty * unitPrice);
}

export function invoiceSubtotal(invoice) {
  return (invoice.items || []).reduce((sum, item) => sum + itemAmount(item), 0);
}

export function invoiceTax(invoice) {
  const rate = Number(invoice.taxRate);
  const effective = Number.isFinite(rate) ? rate : 10;
  return Math.floor((invoiceSubtotal(invoice) * effective) / 100);
}

export function invoiceTotal(invoice) {
  return invoiceSubtotal(invoice) + invoiceTax(invoice);
}

// "2026-07" 形式の月キー。dateStrが不正なら空文字。
export function monthOf(dateStr) {
  return typeof dateStr === "string" ? dateStr.slice(0, 7) : "";
}

export function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export function shiftMonth(month, delta) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonth(month) {
  const [y, m] = month.split("-");
  return `${y}年${Number(m)}月`;
}

// 売上として数える請求書(下書きは除外)
export function isSalesInvoice(invoice) {
  return invoice.status === "issued" || invoice.status === "paid";
}

// 月次収支サマリー。売上は請求書の発行日(issue_date)基準の発生主義。
export function computeMonthlySummary(invoices, expenses, month) {
  const monthInvoices = invoices.filter((inv) => isSalesInvoice(inv) && monthOf(inv.issueDate) === month);
  const sales = monthInvoices.reduce((sum, inv) => sum + invoiceTotal(inv), 0);
  const monthExpenses = expenses.filter((e) => monthOf(e.expenseDate) === month);
  const costTotal = monthExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const costsByCategory = EXPENSE_CATEGORIES.map((c) => ({
    ...c,
    amount: monthExpenses.filter((e) => e.category === c.value).reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
  })).filter((c) => c.amount > 0);
  return {
    sales,
    invoiceCount: monthInvoices.length,
    costTotal,
    costsByCategory,
    profit: sales - costTotal,
  };
}

// 未入金(発行済みで入金されていない請求書)の合計。月に関係なく全期間。
export function computeUnpaid(invoices) {
  const unpaid = invoices.filter((inv) => inv.status === "issued");
  return { count: unpaid.length, total: unpaid.reduce((sum, inv) => sum + invoiceTotal(inv), 0) };
}

// 現場別の累計収支。売上・支出のどちらかがある現場だけを返す(粗利の大きい順)。
// 現場に紐付かない支出は siteId="" の「共通経費」としてまとめる。
export function computeSitePnl(invoices, expenses, sites) {
  const bySite = new Map();
  function entry(siteId) {
    const key = siteId || "";
    let e = bySite.get(key);
    if (!e) {
      const site = sites.find((s) => s.id === key);
      e = { siteId: key, siteName: site ? site.name : key ? "(削除された現場)" : "共通経費(現場なし)", sales: 0, cost: 0 };
      bySite.set(key, e);
    }
    return e;
  }
  invoices.filter(isSalesInvoice).forEach((inv) => {
    entry(inv.siteId).sales += invoiceTotal(inv);
  });
  expenses.forEach((e) => {
    entry(e.siteId).cost += Number(e.amount) || 0;
  });
  return [...bySite.values()]
    .map((e) => ({ ...e, profit: e.sales - e.cost }))
    .sort((a, b) => b.profit - a.profit);
}

// 請求書番号の候補(発行日の年月 + 連番)。例: "202607-003"
export function suggestInvoiceNo(invoices, issueDate) {
  const prefix = (issueDate || "").slice(0, 7).replace("-", "");
  if (!prefix) return "";
  const sameMonth = invoices.filter((inv) => (inv.invoiceNo || "").startsWith(`${prefix}-`)).length;
  return `${prefix}-${String(sameMonth + 1).padStart(3, "0")}`;
}
