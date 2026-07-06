// 会社の実効ステータス(表示・ログイン可否の判定に使う)。
// companies.status(active/suspended/expired/deleted)に加えて、expires_atが過去日の場合も
// 「期限切れ」として扱う。サーバー(APIルート)・クライアント(AppShell)の両方から使う純粋関数。
export function computeEffectiveStatus(company) {
  if (!company) return "active";
  if (company.status === "deleted") return "deleted";
  if (company.status === "suspended") return "suspended";
  if (company.expiresAt && new Date(company.expiresAt).getTime() < Date.now()) return "expired";
  if (company.status === "expired") return "expired";
  return "active";
}

export function isCompanyBlocked(company) {
  return computeEffectiveStatus(company) !== "active";
}
