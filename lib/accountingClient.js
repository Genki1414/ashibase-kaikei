"use client";

// 会計機能(請求書・支出・会計設定)のSupabaseアクセス層。
// lib/dataClient.js と同じ方針:RLSに加えて company_id を毎回明示指定する(二重の防御)。
// DBは snake_case、アプリ内は camelCase のため、変換はすべてこのファイルに閉じ込める。
// これらのテーブルはRLS上「管理者のみ」アクセス可能(会計タブ自体も管理者専用)。

function rowToInvoice(r) {
  return {
    id: r.id,
    clientId: r.client_id || "",
    siteId: r.site_id || "",
    invoiceNo: r.invoice_no || "",
    title: r.title || "",
    issueDate: r.issue_date || "",
    dueDate: r.due_date || "",
    taxRate: r.tax_rate === null || r.tax_rate === undefined ? 10 : Number(r.tax_rate),
    items: Array.isArray(r.items) ? r.items : [],
    status: r.status,
    paidAt: r.paid_at || "",
    note: r.note || "",
    createdAt: r.created_at,
  };
}

function invoiceFieldsToRow(fields) {
  const row = {};
  if ("clientId" in fields) row.client_id = fields.clientId || null;
  if ("siteId" in fields) row.site_id = fields.siteId || null;
  if ("invoiceNo" in fields) row.invoice_no = fields.invoiceNo || "";
  if ("title" in fields) row.title = fields.title || "";
  if ("issueDate" in fields) row.issue_date = fields.issueDate;
  if ("dueDate" in fields) row.due_date = fields.dueDate || null;
  if ("taxRate" in fields) row.tax_rate = fields.taxRate;
  if ("items" in fields) row.items = fields.items || [];
  if ("status" in fields) row.status = fields.status;
  if ("paidAt" in fields) row.paid_at = fields.paidAt || null;
  if ("note" in fields) row.note = fields.note || "";
  return row;
}

function rowToExpense(r) {
  return {
    id: r.id,
    siteId: r.site_id || "",
    expenseDate: r.expense_date || "",
    category: r.category,
    amount: r.amount || 0,
    vendor: r.vendor || "",
    memo: r.memo || "",
    createdAt: r.created_at,
  };
}

function expenseFieldsToRow(fields) {
  const row = {};
  if ("siteId" in fields) row.site_id = fields.siteId || null;
  if ("expenseDate" in fields) row.expense_date = fields.expenseDate;
  if ("category" in fields) row.category = fields.category;
  if ("amount" in fields) row.amount = fields.amount;
  if ("vendor" in fields) row.vendor = fields.vendor || "";
  if ("memo" in fields) row.memo = fields.memo || "";
  return row;
}

function rowToSettings(r) {
  return {
    registrationNumber: r?.registration_number || "",
    companyAddress: r?.company_address || "",
    companyTel: r?.company_tel || "",
    bankInfo: r?.bank_info || "",
    invoiceNote: r?.invoice_note || "",
  };
}

// dataClient.js と同じ理由(PostgRESTの1リクエスト最大1000件制限)でページングしながら全件取得する。
const PAGE_SIZE = 1000;
async function fetchAllRows(supabase, table, companyId, orderColumn) {
  let from = 0;
  const all = [];
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("company_id", companyId)
      .order(orderColumn, { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return all;
}

export async function fetchAccountingData(supabase, companyId) {
  const [invoiceRows, expenseRows, settingsR] = await Promise.all([
    fetchAllRows(supabase, "invoices", companyId, "issue_date"),
    fetchAllRows(supabase, "expenses", companyId, "expense_date"),
    supabase.from("accounting_settings").select("*").eq("company_id", companyId).maybeSingle(),
  ]);
  if (settingsR.error) throw settingsR.error;
  return {
    invoices: invoiceRows.map(rowToInvoice),
    expenses: expenseRows.map(rowToExpense),
    settings: rowToSettings(settingsR.data),
  };
}

export const invoicesApi = {
  async create(supabase, companyId, fields) {
    const { data, error } = await supabase.from("invoices").insert({ company_id: companyId, ...invoiceFieldsToRow(fields) }).select().single();
    if (error) throw error;
    return rowToInvoice(data);
  },
  async update(supabase, companyId, id, fields) {
    // .select().single()にすることで、RLS等により0件しか更新されなかった場合に確実に検知する。
    const { data, error } = await supabase
      .from("invoices")
      .update(invoiceFieldsToRow(fields))
      .eq("company_id", companyId)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return rowToInvoice(data);
  },
  async remove(supabase, companyId, id) {
    const { error } = await supabase.from("invoices").delete().eq("company_id", companyId).eq("id", id);
    if (error) throw error;
  },
};

export const expensesApi = {
  async create(supabase, companyId, fields) {
    const { data, error } = await supabase.from("expenses").insert({ company_id: companyId, ...expenseFieldsToRow(fields) }).select().single();
    if (error) throw error;
    return rowToExpense(data);
  },
  async update(supabase, companyId, id, fields) {
    const { data, error } = await supabase
      .from("expenses")
      .update(expenseFieldsToRow(fields))
      .eq("company_id", companyId)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return rowToExpense(data);
  },
  async remove(supabase, companyId, id) {
    const { error } = await supabase.from("expenses").delete().eq("company_id", companyId).eq("id", id);
    if (error) throw error;
  },
};

export const accountingSettingsApi = {
  async upsert(supabase, companyId, settings) {
    const { data, error } = await supabase
      .from("accounting_settings")
      .upsert(
        {
          company_id: companyId,
          registration_number: settings.registrationNumber || "",
          company_address: settings.companyAddress || "",
          company_tel: settings.companyTel || "",
          bank_info: settings.bankInfo || "",
          invoice_note: settings.invoiceNote || "",
        },
        { onConflict: "company_id" }
      )
      .select()
      .single();
    if (error) throw error;
    return rowToSettings(data);
  },
};
