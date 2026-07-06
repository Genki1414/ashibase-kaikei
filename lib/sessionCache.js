"use client";

// 資材管理アプリのsessionCache.jsと同じ仕組み。キャッシュキーだけ会計アプリ専用にし、
// 同一端末で両アプリを使っても互いのセッションを上書きしないようにする。
// JWTは短命(2時間)なので、期限切れ時は起動時にLIFFで無言再認証して再取得する。
const CACHE_KEY = "ashibase-kaikei-session-v1";

export function loadCachedSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.jwt || !parsed.expiresAt) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

export function saveCachedSession(session) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CACHE_KEY, JSON.stringify(session));
}

export function clearCachedSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CACHE_KEY);
}

export function isSessionFresh(session, bufferMs = 60_000) {
  return !!session && session.expiresAt > Date.now() + bufferMs;
}

export function sessionFromApiResponse(data) {
  return {
    jwt: data.token,
    expiresAt: data.expiresAt,
    memberId: data.member.id,
    actorName: data.member.name,
    role: data.member.role,
    note: data.member.note || "",
    companyId: data.member.companyId,
    companyName: data.member.companyName,
  };
}
