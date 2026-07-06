import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { resolveLineUserId } from "@/lib/lineVerify";
import { signMemberJwt } from "@/lib/auth";

// 新規会社の自己登録(mode: "create-company")。
// membersテーブルへの書き込みを伴うため、service_roleでのみ実行する。
// (AshiBaseにある招待URLの紐付けは、このアプリではまだ提供していない)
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

  if (body.mode !== "create-company") {
    return NextResponse.json({ error: "invalid_mode" }, { status: 400 });
  }

  const name = (body.companyName || "").trim();
  const adminName = (body.adminName || "").trim();
  if (!name || !adminName) return NextResponse.json({ error: "invalid_request" }, { status: 400 });

  const admin = getSupabaseAdmin();

  // members.line_user_id は全社共有でunique。既に別の会社に所属していないか確認する。
  const { data: elsewhere } = await admin.from("members").select("id").eq("line_user_id", userId).maybeSingle();
  if (elsewhere) {
    return NextResponse.json({ error: "already_member_elsewhere" }, { status: 409 });
  }

  const { data: company, error: companyErr } = await admin.from("companies").insert({ name }).select().single();
  if (companyErr) return NextResponse.json({ error: "server_error" }, { status: 500 });

  const { data: member, error: memberErr } = await admin
    .from("members")
    .insert({ company_id: company.id, name: adminName, role: "admin", line_user_id: userId })
    .select()
    .single();
  if (memberErr) return NextResponse.json({ error: "server_error" }, { status: 500 });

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
      companyName: company.name,
    },
  });
}
