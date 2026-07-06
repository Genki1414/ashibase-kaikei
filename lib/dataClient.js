"use client";

// 取引先(元請)・現場・会社のSupabaseアクセス層。
// RLSに加えて company_id を毎回明示指定する(二重の防御)。
// DBは snake_case、アプリ内は camelCase のため、変換はこのファイルに閉じ込める。

function rowToClient(r) {
  return { id: r.id, name: r.name };
}

function rowToSite(r) {
  return { id: r.id, name: r.name, clientId: r.client_id || "", completed: !!r.completed };
}

// PostgRESTは1リクエスト最大1000件までしか返さないため、ページングしながら全件取得する。
const PAGE_SIZE = 1000;
async function fetchAllRows(supabase, table, companyId, columns) {
  let from = 0;
  const all = [];
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq("company_id", companyId)
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return all;
}

export async function fetchCompanyData(supabase, companyId) {
  const [clientRows, siteRows, companyR] = await Promise.all([
    fetchAllRows(supabase, "clients", companyId, "id, name, created_at"),
    fetchAllRows(supabase, "sites", companyId, "id, name, client_id, completed, created_at"),
    supabase.from("companies").select("status, expires_at").eq("id", companyId).maybeSingle(),
  ]);
  if (companyR.error) throw companyR.error;
  return {
    clients: clientRows.map(rowToClient),
    sites: siteRows.map(rowToSite),
    company: companyR.data
      ? {
          status: companyR.data.status,
          expiresAt: companyR.data.expires_at,
        }
      : null,
  };
}

export const clientsApi = {
  async create(supabase, companyId, name) {
    const { data, error } = await supabase.from("clients").insert({ company_id: companyId, name }).select().single();
    if (error) throw error;
    return rowToClient(data);
  },
  async update(supabase, companyId, id, name) {
    const { data, error } = await supabase.from("clients").update({ name }).eq("company_id", companyId).eq("id", id).select().single();
    if (error) throw error;
    return rowToClient(data);
  },
  async remove(supabase, companyId, id) {
    const { error } = await supabase.from("clients").delete().eq("company_id", companyId).eq("id", id);
    if (error) throw error;
  },
};

export const sitesApi = {
  async create(supabase, companyId, { name, clientId }) {
    const { data, error } = await supabase
      .from("sites")
      .insert({ company_id: companyId, name, client_id: clientId || null })
      .select()
      .single();
    if (error) throw error;
    return rowToSite(data);
  },
  async update(supabase, companyId, id, { name, clientId }) {
    const { data, error } = await supabase
      .from("sites")
      .update({ name, client_id: clientId || null })
      .eq("company_id", companyId)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return rowToSite(data);
  },
  async remove(supabase, companyId, id) {
    const { error } = await supabase.from("sites").delete().eq("company_id", companyId).eq("id", id);
    if (error) throw error;
  },
};
