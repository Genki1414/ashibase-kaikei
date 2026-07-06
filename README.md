# AshiBase会計(足場工事会社向け 会計アプリ)

足場工事会社向けの請求書発行・支出記録・現場別収支管理のNext.jsアプリです。
資材管理アプリ「AshiBase」とは**完全に独立したサービス**として動作します
(専用のSupabaseプロジェクト・独自の会社登録。AshiBaseの利用は前提にしません)。
将来的にAshiBaseとのデータ連携(現場データの取り込み・アカウント紐付けなど)を予定しており、
同じLINEログイン方式を採用しているため、後からLINEアカウントをキーに連携できます。

## 技術構成(AshiBaseと同方式)

- Next.js (App Router) + React + Tailwind CSS
- データ:Supabase(PostgreSQL + Row Level Security)。ブラウザから`@supabase/supabase-js`で直接読み書き
- 認証:LINEログイン(LIFF)。サーバー(`app/api/auth/*`)で発行する独自JWTをSupabaseへのリクエストに付与してRLSを機能させる
- 会社ごとのデータ分離:`company_id`をアプリ側とRLSの両方でチェック(二重の防御)

## できること

- **会社登録**:LINEログイン後、会社名と名前を入れるだけで開始(登録した本人が管理者)
- **収支レポート**:月ごとの売上・支出・粗利、支出の区分別内訳、未入金の合計、現場別の累計収支
- **請求書**:取引先(元請)・現場に紐付けた請求書の作成(明細から小計・消費税を自動計算/切り捨て)。
  ステータスは「下書き → 発行済み(未入金)→ 入金済み」の3段階。
  インボイス制度対応の請求書(登録番号・税率別の消費税額を記載)をHTMLダウンロード→印刷/PDF保存で出力
- **支出**:材料費/労務費/外注費/運搬費/諸経費の5区分で記録。現場に紐付けるか共通経費として登録
- **設定**:請求書に印字する自社情報(登録番号・住所・振込先・共通備考)、取引先・現場の管理

## セットアップ手順

### 1. Supabaseプロジェクトを作成する

1. https://supabase.com でプロジェクトを**新規作成**(リージョンは東京 `ap-northeast-1` 推奨。資材管理アプリとは別プロジェクト)
2. SQL Editorで `supabase/schema.sql` の内容を1回実行する
3. **Project Settings → API** から `Project URL` / `anon public key` / `service_role key` を控える
4. **Project Settings → API → JWT Settings** から `JWT Secret` を控える

### 2. LINE Developersの設定

「LINEログイン」チャネル(資材管理アプリと同じチャネルでも新規チャネルでも可)の「LIFF」タブで
「LIFFアプリを追加」し(サイズ:Full、Scope:`profile` `openid`)、
エンドポイントURLにこの会計アプリのURLを設定して、発行された `LIFF ID` とチャネルの `Channel ID` を控えます。

### 3. 環境変数を設定する

```bash
cp .env.local.example .env.local
```

`NEXT_PUBLIC_LIFF_ID` を設定するまでは、この端末固有の擬似IDでログインする
「開発用ログインモード」が自動的に有効になります(会社登録から一通り試せます)。

### 4. ローカルで動作確認する

```bash
npm install
npm run dev
```

http://localhost:3000 を開くと、Supabaseの接続情報だけ設定していれば(LINEは未設定でも)
会社を新規登録して一通りの操作(取引先・現場の登録 → 請求書作成・出力 → 支出記録 → 収支確認)を試せます。

### 5. Vercelにデプロイする

1. このリポジトリをVercelにインポートしてプロジェクトを作成
2. 環境変数に `.env.local` と同じ内容を登録してデプロイ
3. 発行された本番URLを、手順2のLIFFアプリのエンドポイントURLに設定する

## ディレクトリ構成

```
supabase/schema.sql               - Supabaseに投入するテーブル定義・RLSポリシー
lib/
  supabase.js / supabaseAdmin.js  - Supabaseクライアント(匿名+JWT / service_role)
  auth.js / lineVerify.js / liff.js - LINEログイン・独自JWT(AshiBaseと同じ実装)
  sessionCache.js / useAuthSession.js - ログインセッション管理
  companyStatus.js                - 会社ステータス(利用停止等)の判定
  accounting.js                   - 会計の計算ロジック(請求書の金額・月次/現場別収支)
  accountingClient.js             - 会計テーブル(請求書・支出・自社情報)のSupabase CRUD
  dataClient.js                   - 取引先・現場・会社のSupabase CRUD
app/
  page.js                         - ブートストラップ(ログイン状態に応じて画面を出し分け)
  api/auth/line/route.js          - 新規会社登録(service_role)
  api/auth/session/route.js       - 2回目以降の自動ログイン(service_role)
  components/AppShell.jsx         - 画面全体(データ読込・下部ナビ・各種ハンドラ)
  components/ReportTab.jsx        - 収支レポート
  components/InvoicesTab.jsx      - 請求書一覧
  components/ExpensesTab.jsx      - 支出一覧
  components/SettingsTab.jsx      - 自社情報・取引先・現場の管理
  components/modals/              - 請求書・支出の入力フォーム、確認ダイアログ
```

## 今後の実装候補(現時点では対象外)

- メンバー招待(経理担当者の追加。DBスキーマは招待トークン列を確保済み)
- 見積書(請求書への変換)
- AshiBaseとのデータ連携(現場・元請の取り込み、LINEアカウントによる紐付け)
- 課金・トライアル基盤(現状は無料で全機能を利用可能)
- CSV仕訳エクスポート(会計ソフト連携)
