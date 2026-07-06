// LIFFの初期化・idToken取得。NEXT_PUBLIC_LIFF_ID が未設定の間は、
// LINE Developersチャネル作成前でも通しテストできるよう、
// この端末固有の擬似ID(devUserId)を使う開発用フォールバックで動作する。
// NEXT_PUBLIC_LIFF_ID を設定すると自動的に本物のLIFFログインに切り替わる。

const LIFF_ID = process.env.NEXT_PUBLIC_LIFF_ID;
const DEV_USER_ID_KEY = "ashibase-dev-line-userid";

export function isDevLoginMode() {
  return !LIFF_ID;
}

// 開発用の擬似LINEアカウントを切り替えたい時(別メンバー・別会社としてテストしたい時)に使う。
export function resetDevIdentity() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DEV_USER_ID_KEY);
}

function getOrCreateDevUserId() {
  if (typeof window === "undefined") return null;
  let id = window.localStorage.getItem(DEV_USER_ID_KEY);
  if (!id) {
    id = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(DEV_USER_ID_KEY, id);
  }
  return id;
}

let liffModulePromise = null;
function loadLiff() {
  if (!liffModulePromise) {
    liffModulePromise = import("@line/liff").then((m) => m.default || m);
  }
  return liffModulePromise;
}

let initPromise = null;
async function ensureInit() {
  if (isDevLoginMode()) return null;
  if (!initPromise) {
    initPromise = (async () => {
      const liff = await loadLiff();
      await liff.init({ liffId: LIFF_ID });
      return liff;
    })();
  }
  return initPromise;
}

// 戻り値:
// - 開発用フォールバック時: { devUserId }
// - 本物のLIFF・ログイン済み: { idToken }
// - 本物のLIFF・未ログイン: null(liff.login()を呼び出し、LINEのログイン画面へ遷移中)
export async function getLineIdentity() {
  if (isDevLoginMode()) {
    return { devUserId: getOrCreateDevUserId() };
  }
  const liff = await ensureInit();
  if (!liff.isLoggedIn()) {
    liff.login({ redirectUri: window.location.href });
    return null;
  }
  const idToken = liff.getIDToken();
  if (!idToken) return null;
  return { idToken };
}

// liff.isLoggedIn()はtrueのままでも、liff.getIDToken()が返すIDトークン自体は
// 短い有効期限で失効する。isLoggedIn()がtrueのままliff.login()を呼んでも
// 何も起きない(内部的にログイン済み判定で無視される)ことがあるため、
// 必ずliff.logout()で一旦セッションをクリアしてからページを再読み込みし、
// 何もキャッシュされていないまっさらな状態でログインフローを踏み直させる。
export async function forceRelogin() {
  if (isDevLoginMode()) return;
  const liff = await ensureInit();
  try {
    liff.logout();
  } catch (e) {
    // ログアウトに失敗しても、後続のリロードでlogin()フローに入るため致命的ではない
  }
  window.location.reload();
}
