import "server-only";
import { createClient } from "@supabase/supabase-js";

// service_role キーを使うクライアント。RLSをバイパスするため、
// API Route(サーバー専用コード)以外から絶対にimportしないこと。
export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Supabaseのservice_role用環境変数が設定されていません(.env.localを確認してください)");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
