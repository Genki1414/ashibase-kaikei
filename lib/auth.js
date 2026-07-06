import "server-only";
import { SignJWT, jwtVerify } from "jose";

// members.id を主張(sub)とし、company_id / app_role を claims に含めた
// 独自JWTを発行する。SUPABASE_JWT_SECRET は Supabase の
// Project Settings → API → JWT Settings の値と一致させること。
const JWT_TTL_SECONDS = 60 * 60 * 2; // 2時間。切れたら起動時にLIFFのidTokenで無言再発行する

function getSecretKey() {
  const secret = process.env.SUPABASE_JWT_SECRET;
  if (!secret) {
    throw new Error("SUPABASE_JWT_SECRET が設定されていません(.env.localを確認してください)");
  }
  return new TextEncoder().encode(secret);
}

export async function signMemberJwt(member) {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({
    app_role: member.role,
    company_id: member.companyId,
    role: "authenticated",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(member.id)
    .setIssuedAt(now)
    .setExpirationTime(now + JWT_TTL_SECONDS)
    .sign(getSecretKey());
  return { token, expiresAt: (now + JWT_TTL_SECONDS) * 1000 };
}

export async function verifyMemberJwt(token) {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload;
  } catch (e) {
    return null;
  }
}
