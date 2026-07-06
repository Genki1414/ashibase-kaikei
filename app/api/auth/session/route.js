import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { resolveLineUserId } from "@/lib/lineVerify";
import { signMemberJwt } from "@/lib/auth";
import { computeEffectiveStatus } from "@/lib/companyStatus";

// 2回目以降の自動ログイン用。LIFFのidTokenだけを受け取り、
// members.line_user_id と一致する行があればJWTを再発行する。
// 見つからない場合は404(呼び出し側は新規会社登録画面へ)。
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const userId = await resolveLineUserId({ idToken: body.idToken, devUserId: body.devUserId });
  if (!userId) {
    return NextResponse.json({ error: "identity_verification_failed" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  const { data: member, error } = await admin
    .from("members")
    .select("*, companies(name, status, expires_at)")
    .eq("line_user_id", userId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "server_error" }, { status: 500 });
  if (!member) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const effectiveStatus = computeEffectiveStatus({ status: member.companies?.status, expiresAt: member.companies?.expires_at });
  if (effectiveStatus !== "active") {
    return NextResponse.json({ error: "company_blocked", reason: effectiveStatus }, { status: 403 });
  }

  const { token, expiresAt } = await signMemberJwt({ id: member.id, companyId: member.company_id, role: member.role });
  return NextResponse.json({
    token,
    expiresAt,
    member: {
      id: member.id,
      name: member.name,
      role: member.role,
      note: member.note || "",
      companyId: member.company_id,
      companyName: member.companies?.name || "",
    },
  });
}
