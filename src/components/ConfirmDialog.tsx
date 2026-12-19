import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ConfirmOptions } from '../types/school';
import { useI18n } from '../i18n/translations';

interface ConfirmDialogProps {
  options: ConfirmOptions | null;
  onClose: () => void;
}

export function ConfirmDialog({ options, onClose }: ConfirmDialogProps) {
  const { pick } = useI18n();

  useEffect(() => {
    if (!options) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [options, onClose]);

  if (!options) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0 rounded-lg bg-amber-50 p-2 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 id="confirm-dialog-title" className="text-lg font-bold text-slate-900">
              {options.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{options.message}</p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {pick('إلغاء', 'Annuler')}
          </button>
          <button
            type="button"
            onClick={() => {
              options.onConfirm();
              onClose();
            }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 ${
              options.danger
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-[#0f223d] text-white hover:bg-[#163158]'
            }`}
          >
            {options.confirmLabel ?? pick('تأكيد', 'Confirmer')}
          </button>
        </div>
      </div>
    </div>
  );
}
