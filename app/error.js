"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

// このセグメント内(page.js以下)で捕捉されなかった例外が発生した際のフォールバック。
// 白画面のまま止まらないよう、必ず再試行できる画面を表示する。
export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center px-6 py-10 font-sans">
      <div className="max-w-sm mx-auto w-full text-center">
        <TriangleAlert size={24} className="text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-800 mb-2">予期しないエラーが発生しました</h2>
        <p className="text-xs text-slate-500 mb-6">
          お手数ですが、もう一度お試しください。繰り返し発生する場合は管理者にお問い合わせください。
        </p>
        <button onClick={reset} className="w-full bg-slate-800 text-white rounded-lg py-3 text-sm font-medium">
          もう一度試す
        </button>
      </div>
    </div>
  );
}
