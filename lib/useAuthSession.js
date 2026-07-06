"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getLineIdentity, isDevLoginMode, resetDevIdentity, forceRelogin } from "@/lib/liff";
import { loadCachedSession, saveCachedSession, clearCachedSession, isSessionFresh, sessionFromApiResponse } from "@/lib/sessionCache";

// AshiBase(資材管理アプリ)のuseAuthSessionと同じ構成の簡略版。
// このアプリには招待URLの紐付けが無いため、
// 「キャッシュ済みセッション → LIFF自動ログイン → 未登録なら新規会社作成画面」の3段のみ。

const RELOGIN_RETRY_KEY = "ashibase-kaikei-relogin-retried";

async function postJson(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    // no body
  }
  return { ok: res.ok, status: res.status, data };
}

export function useAuthSession() {
  const [status, setStatus] = useState("booting");
  const [session, setSession] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [blockedReason, setBlockedReason] = useState("");
  const identityRef = useRef(null);

  const boot = useCallback(async () => {
    setStatus("booting");
    setErrorMessage("");

    const cached = loadCachedSession();
    if (isSessionFresh(cached)) {
      setSession(cached);
      setStatus("ready");
      return;
    }

    let identity;
    try {
      identity = await getLineIdentity();
    } catch (e) {
      setStatus("error");
      setErrorMessage("LINEログインの初期化に失敗しました。時間をおいて再度お試しください。");
      return;
    }
    if (!identity) {
      setStatus("redirecting"); // liff.login()でLINEのログイン画面へ遷移中
      return;
    }
    identityRef.current = identity;

    const sessionResp = await postJson("/api/auth/session", identity);
    if (sessionResp.ok) {
      window.sessionStorage.removeItem(RELOGIN_RETRY_KEY);
      const s = sessionFromApiResponse(sessionResp.data);
      saveCachedSession(s);
      setSession(s);
      setStatus("ready");
      return;
    }
    if (sessionResp.status === 403 && sessionResp.data?.error === "company_blocked") {
      setBlockedReason(sessionResp.data.reason || "suspended");
      setStatus("blocked");
      return;
    }
    if (sessionResp.status === 401 && sessionResp.data?.error === "identity_verification_failed" && !identity.devUserId) {
      // liff.isLoggedIn()はtrueのままidTokenだけ失効しているケース。
      // 無限ループ防止のため、1ページセッションにつき1回だけ再ログインを試みる。
      const alreadyRetried = window.sessionStorage.getItem(RELOGIN_RETRY_KEY) === "1";
      if (!alreadyRetried) {
        window.sessionStorage.setItem(RELOGIN_RETRY_KEY, "1");
        try {
          await forceRelogin();
        } catch (e) {
          // noop
        }
        setStatus("redirecting");
        return;
      }
    }
    if (sessionResp.status === 404) {
      setStatus("needs-create-company");
      return;
    }
    setStatus("error");
    setErrorMessage("ログイン処理に失敗しました。電波状況を確認し、もう一度お試しください。");
  }, []);

  useEffect(() => {
    // マウント時に一度だけ、LINE/Supabaseという外部の認証状態と同期する。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    boot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createCompany = useCallback(async (companyName, adminName) => {
    const identity = identityRef.current;
    if (!identity) return { ok: false, error: "identity_missing" };
    const resp = await postJson("/api/auth/line", { mode: "create-company", ...identity, companyName, adminName });
    if (resp.ok) {
      const s = sessionFromApiResponse(resp.data);
      saveCachedSession(s);
      setSession(s);
      setStatus("ready");
      return { ok: true };
    }
    return { ok: false, error: resp.data?.error || "server_error" };
  }, []);

  const logout = useCallback(() => {
    clearCachedSession();
    if (isDevLoginMode()) resetDevIdentity();
    setSession(null);
    identityRef.current = null;
    boot();
  }, [boot]);

  return { status, session, errorMessage, blockedReason, createCompany, logout, retry: boot };
}
