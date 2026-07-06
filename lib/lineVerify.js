import "server-only";

const LINE_VERIFY_URL = "https://api.line.me/oauth2/v2.1/verify";

// クライアントから送られてきたuserIdをそのまま信用せず、
// LINEの検証エンドポイントにidTokenを送ってuserId(sub)を確定させる。
export async function verifyLineIdToken(idToken) {
  const channelId = process.env.LINE_CHANNEL_ID;
  if (!channelId) {
    console.error("[lineVerify] LINE_CHANNEL_ID is not set");
    return null;
  }
  const res = await fetch(LINE_VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id_token: idToken, client_id: channelId }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[lineVerify] LINE verify endpoint rejected token", { status: res.status, body, channelIdLength: channelId.length });
    return null;
  }
  const data = await res.json();
  if (!data.sub) {
    console.error("[lineVerify] LINE verify response missing sub", data);
    return null;
  }
  return { userId: data.sub, name: data.name || null };
}

// LIFF未設定の開発期間だけ有効な擬似ログイン。
// クライアント側(lib/liff.js)の isDevLoginMode() と同じ NEXT_PUBLIC_LIFF_ID を判定基準にすることで、
// LINE_CHANNEL_ID/SECRETだけ先に設定していてもズレが起きないようにする。
// NEXT_PUBLIC_LIFF_ID が設定された時点で自動的に使えなくなる(本番では無効)。
export function isDevLoginAllowed() {
  return !process.env.NEXT_PUBLIC_LIFF_ID;
}

export async function resolveLineUserId({ idToken, devUserId }) {
  if (idToken) {
    const result = await verifyLineIdToken(idToken);
    return result ? result.userId : null;
  }
  if (devUserId && isDevLoginAllowed()) {
    return devUserId;
  }
  return null;
}
