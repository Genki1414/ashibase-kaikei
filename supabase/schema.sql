-- ============================================================
-- AshiBase会計(足場工事会社向け会計アプリ)Supabaseスキーマ
-- 専用のSupabaseプロジェクトを新規作成し、SQL Editorでこのファイルを1回実行する。
-- マルチテナント設計:company_id で全テーブルを分離し、RLSで強制する
-- (資材管理アプリAshiBaseと同じ方式。DB自体は別プロジェクトで完全に独立)。
-- ============================================================

create extension if not exists "uuid-ossp";

-- ---------- companies (会社) ----------
-- status/expires_atは運営側で利用を止めるための管理用(通常は'active'のまま)。
create table companies (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  status text not null default 'active' check (status in ('active', 'suspended', 'expired', 'deleted')),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- members (ログインユーザー) ----------
-- role: 現状は会社登録した本人(admin)のみ。将来メンバー招待を追加する際に
-- 'field'(閲覧のみ等)を使う想定でAshiBaseとチェック制約を揃えている。
-- invite_token: 将来の招待URL機能用(現状未使用)。
-- line_user_id: LINEログインで取得したuserId。全社共有でユニーク
-- (1つのLINEアカウントは同時に1社にしか所属できない)。
create table members (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  role text not null check (role in ('admin', 'field')),
  note text default '',
  invite_token uuid not null default uuid_generate_v4(),
  line_user_id text,
  created_at timestamptz not null default now(),
  unique (line_user_id)
);
create index idx_members_company on members(company_id);
create index idx_members_line_user_id on members(line_user_id);

-- ---------- clients (取引先・元請) ----------
create table clients (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
create index idx_clients_company on clients(company_id);

-- ---------- sites (現場) ----------
-- 会計アプリでは請求書・支出を紐付けて現場別収支を出すための台帳。
create table sites (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  client_id uuid references clients(id) on delete set null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index idx_sites_company on sites(company_id);

-- ---------- invoices (請求書) ----------
-- items: [{ name, qty, unit, unitPrice }] の配列。金額計算はアプリ側(lib/accounting.js)で行い、
-- 明細行の金額 = floor(qty × unitPrice)、消費税 = floor(小計 × 税率) の切り捨てで統一する。
-- status: draft(下書き) → issued(発行済み・未入金) → paid(入金済み)。
-- 売上として集計されるのは issued / paid のみ(下書きは含めない)。
create table invoices (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  site_id uuid references sites(id) on delete set null,
  invoice_no text not null default '',
  title text not null default '',
  issue_date date not null,
  due_date date,
  tax_rate numeric not null default 10,
  items jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'issued', 'paid')),
  paid_at date,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index idx_invoices_company on invoices(company_id);
create index idx_invoices_site on invoices(site_id);

-- ---------- expenses (支出・原価) ----------
-- category: material(材料費) / labor(労務費) / outsourcing(外注費) / transport(運搬費) / other(諸経費)
-- amount: 円(整数・税込)。site_id が null の支出は「現場に紐付かない共通経費」。
create table expenses (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references companies(id) on delete cascade,
  site_id uuid references sites(id) on delete set null,
  expense_date date not null,
  category text not null check (category in ('material', 'labor', 'outsourcing', 'transport', 'other')),
  amount integer not null check (amount >= 0),
  vendor text not null default '',
  memo text not null default '',
  created_at timestamptz not null default now()
);
create index idx_expenses_company on expenses(company_id);
create index idx_expenses_site on expenses(site_id);

-- ---------- accounting_settings (請求書に記載する自社情報) ----------
-- registration_number: 適格請求書発行事業者の登録番号(T+13桁)
create table accounting_settings (
  company_id uuid primary key references companies(id) on delete cascade,
  registration_number text not null default '',
  company_address text not null default '',
  company_tel text not null default '',
  bank_info text not null default '',
  invoice_note text not null default ''
);

-- ============================================================
-- Row Level Security(会社ごとのデータ分離を強制)
-- 前提:LINEログイン後にNext.js側でカスタムJWTを発行し、
--   claims に company_id / app_role / member_id を含める(lib/auth.js)。
-- ============================================================

alter table companies enable row level security;
alter table members enable row level security;
alter table clients enable row level security;
alter table sites enable row level security;
alter table invoices enable row level security;
alter table expenses enable row level security;
alter table accounting_settings enable row level security;

-- JWTから company_id / app_role を取り出すヘルパー
create or replace function auth_company_id() returns uuid as $$
  select nullif(current_setting('request.jwt.claims', true)::json->>'company_id', '')::uuid;
$$ language sql stable;

create or replace function auth_role() returns text as $$
  select current_setting('request.jwt.claims', true)::json->>'app_role';
$$ language sql stable;

-- companies: 自分の会社のみ参照可(更新はservice_role経由のみ)
create policy "select own company" on companies
  for select using (id = auth_company_id());

-- members: 同じ会社のメンバーのみ参照可(書き込みはservice_role=会社登録APIのみ)
create policy "select company members" on members
  for select using (company_id = auth_company_id());

-- clients / sites: 参照は全員、書き込みは管理者
create policy "select company clients" on clients
  for select using (company_id = auth_company_id());
create policy "admin insert clients" on clients
  for insert with check (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin update clients" on clients
  for update using (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin delete clients" on clients
  for delete using (company_id = auth_company_id() and auth_role() = 'admin');

create policy "select company sites" on sites
  for select using (company_id = auth_company_id());
create policy "admin insert sites" on sites
  for insert with check (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin update sites" on sites
  for update using (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin delete sites" on sites
  for delete using (company_id = auth_company_id() and auth_role() = 'admin');

-- 会計データ(請求書・支出・自社情報): すべて管理者のみ
create policy "admin select invoices" on invoices
  for select using (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin insert invoices" on invoices
  for insert with check (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin update invoices" on invoices
  for update using (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin delete invoices" on invoices
  for delete using (company_id = auth_company_id() and auth_role() = 'admin');

create policy "admin select expenses" on expenses
  for select using (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin insert expenses" on expenses
  for insert with check (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin update expenses" on expenses
  for update using (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin delete expenses" on expenses
  for delete using (company_id = auth_company_id() and auth_role() = 'admin');

create policy "admin select accounting_settings" on accounting_settings
  for select using (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin insert accounting_settings" on accounting_settings
  for insert with check (company_id = auth_company_id() and auth_role() = 'admin');
create policy "admin update accounting_settings" on accounting_settings
  for update using (company_id = auth_company_id() and auth_role() = 'admin');

-- ============================================================
-- 注意事項
-- ============================================================
-- 1. members への書き込み(会社登録時の管理者作成)はservice_role経由で
--    サーバーサイド(app/api/auth/line)からのみ行う。
-- 2. auth_company_id() / auth_role() は独自JWTのclaimsに依存する。
--    JWT発行時に company_id, app_role, member_id をclaimsに含めること(lib/auth.js)。
-- 3. 将来の資材管理アプリ(AshiBase)とのデータ連携は、このDBに直接触らせず
--    API経由で行う想定(このスキーマは連携方式に依存しない)。
