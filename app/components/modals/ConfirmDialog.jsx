"use client";

export default function ConfirmDialog({ dialog, onClose, submitting }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm p-5 text-center modal-safe-bottom max-h-[85vh] overflow-y-auto">
        <h3 className="font-semibold text-slate-800 mb-1">{dialog.title}</h3>
        <p className="text-xs text-slate-500 mb-5">{dialog.message}</p>
        <div className="flex gap-2">
          <button
            onClick={onClose}
            disabled={submitting}
            className="flex-1 border border-slate-300 text-slate-600 disabled:opacity-50 rounded-lg py-2.5 text-sm font-medium"
          >
            キャンセル
          </button>
          <button
            onClick={dialog.onConfirm}
            disabled={submitting}
            className="flex-1 bg-red-500 disabled:bg-red-300 text-white rounded-lg py-2.5 text-sm font-medium"
          >
            {submitting ? "実行中..." : dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
