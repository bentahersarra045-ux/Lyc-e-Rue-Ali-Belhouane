import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/school';
import { useI18n } from '../i18n/translations';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  const { pick } = useI18n();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none fixed bottom-5 end-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />,
          warning: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />,
          error: <XCircle className="h-4 w-4 shrink-0 text-rose-600" />,
          info: <Info className="h-4 w-4 shrink-0 text-[#1f4478]" />,
        };
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-lg"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {iconMap[toast.tone]}
              <p className="leading-snug">{toast.text}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label={pick('إغلاق الإشعار', 'Fermer la notification')}
              className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
