"use client";

import { useState } from "react";
import { Building2, Calculator, TriangleAlert } from "lucide-react";
import { isDevLoginMode } from "@/lib/liff";

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center overflow-y-auto px-6 py-10 font-sans">
      <div className="max-w-sm mx-auto w-full text-center">{children}</div>
    </div>
  );
}

export function BootingScreen() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center">
      <span className="text-slate-500 text-sm">読み込み中...</span>
    </div>
  );
}

export function RedirectingScreen() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center">
      <span className="text-slate-500 text-sm">LINEのログイン画面へ移動しています...</span>
    </div>
  );
}

export function ErrorScreen({ message, onRetry }) {
  return (
    <Shell>
      <TriangleAlert size={24} className="text-red-500 mx-auto mb-3" />
      <h2 className="text-lg font-bold text-slate-800 mb-2">エラーが発生しました</h2>
      <p className="text-xs text-slate-500 mb-6">{message || "しばらくしてから再度お試しください。"}</p>
      <button onClick={onRetry} className="w-full bg-slate-800 text-white rounded-lg py-3 text-sm font-medium">もう一度試す</button>
    </Shell>
  );
}

export function CompanyBlockedScreen({ reason, onLogout }) {
  const message =
    reason === "expired"
      ? "利用期間が終了しています。運営へお問い合わせください。"
      : reason === "deleted"
      ? "この会社のご利用は終了しています。運営へお問い合わせください。"
      : "この会社は現在利用停止中です。運営へお問い合わせください。";
  return (
    <Shell>
      <TriangleAlert size={24} className="text-red-500 mx-auto mb-3" />
      <h2 className="text-lg font-bold text-slate-800 mb-2">ご利用いただけません</h2>
      <p className="text-xs text-slate-500 mb-6">{message}</p>
      {onLogout && (
        <button onClick={onLogout} className="text-xs text-slate-400 underline">
          別のアカウントに切り替える
        </button>
      )}
    </Shell>
  );
}

// 会計データは管理者のみ(RLSでも強制)。将来の閲覧専用ロールがアクセスした場合の案内。
export function AdminOnlyScreen({ onLogout }) {
  return (
    <Shell>
      <TriangleAlert size={24} className="text-orange-500 mx-auto mb-3" />
      <h2 className="text-lg font-bold text-slate-800 mb-2">管理者専用のアプリです</h2>
      <p className="text-xs text-slate-500 mb-6 leading-relaxed">
        AshiBase会計(請求書・支出・収支)は、会社の管理者のみ利用できます。
      </p>
      {onLogout && (
        <button onClick={onLogout} className="text-xs text-slate-400 underline">
          別のアカウントに切り替える
        </button>
      )}
    </Shell>
  );
}

export function CreateCompanyScreen({ onCreate }) {
  const [companyName, setCompanyName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit() {
    if (!companyName.trim() || !adminName.trim()) return;
    setSubmitting(true);
    setErrorMsg("");
    const result = await onCreate(companyName.trim(), adminName.trim());
    setSubmitting(false);
    if (!result.ok) {
      if (result.error === "already_member_elsewhere") {
        setErrorMsg("このLINEアカウントは既に別の会社に登録されています。");
      } else {
        setErrorMsg("登録に失敗しました。電波状況を確認し、もう一度お試しください。");
      }
    }
  }

  return (
    <Shell>
      <div className="flex items-center gap-2 justify-center mb-1">
        <Calculator size={24} className="text-orange-500" />
        <h1 className="text-xl font-bold text-slate-800">AshiBase会計</h1>
      </div>
      <p className="text-xs text-slate-500 mb-8">足場工事会社のための請求書・収支管理。会社を登録してすぐに使い始められます</p>

      {isDevLoginMode() && (
        <div className="bg-amber-50 border border-amber-200 text-amber-700 text-xs px-3 py-2 rounded mb-4 text-left">
          開発用ログインモードです(NEXT_PUBLIC_LIFF_ID未設定)。設定するとLINEログインに切り替わります。
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 text-left">
        <label className="text-xs text-slate-500 mb-1.5 block flex items-center gap-1"><Building2 size={13} /> 会社名</label>
        <input
          type="text"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          placeholder="例:〇〇建装"
          className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm mb-3"
        />
        <label className="text-xs text-slate-500 mb-1.5 block">あなたの名前(管理者として登録されます)</label>
        <input
          type="text"
          value={adminName}
          onChange={(e) => setAdminName(e.target.value)}
          placeholder="例:山田太郎"
          className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm mb-3"
        />
        {errorMsg && <p className="text-xs text-red-600 mb-3">{errorMsg}</p>}
        <button
          onClick={handleSubmit}
          disabled={submitting || !companyName.trim() || !adminName.trim()}
          className="w-full bg-slate-800 disabled:bg-slate-300 text-white rounded-lg py-3 text-sm font-medium"
        >
          {submitting ? "登録中..." : "会社を登録して始める"}
        </button>
      </div>
    </Shell>
  );
}
