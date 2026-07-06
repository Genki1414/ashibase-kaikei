"use client";

import { useEffect } from "react";

// ルートレイアウト自体で例外が発生した場合の最終フォールバック(独自の<html>/<body>が必要)。
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ja">
      <body>
        <div style={{ minHeight: "100vh", background: "#f1f5f9", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "24px", fontFamily: "sans-serif", textAlign: "center" }}>
          <h2 style={{ fontSize: "18px", fontWeight: "bold", color: "#1e293b", marginBottom: "8px" }}>予期しないエラーが発生しました</h2>
          <p style={{ fontSize: "12px", color: "#64748b", marginBottom: "24px", maxWidth: "320px" }}>
            お手数ですが、もう一度お試しください。繰り返し発生する場合は管理者にお問い合わせください。
          </p>
          <button
            onClick={reset}
            style={{ background: "#1e293b", color: "#fff", borderRadius: "8px", padding: "12px 24px", fontSize: "14px", fontWeight: "500", border: "none" }}
          >
            もう一度試す
          </button>
        </div>
      </body>
    </html>
  );
}
