import { AlertTriangle, RefreshCw, UploadCloud, Wifi, WifiOff } from 'lucide-react';
import type { SyncConnectionState } from '../types/sync';
import { useI18n } from '../i18n/translations';

interface SyncStatusBadgeProps {
  state: SyncConnectionState;
  pendingCount: number;
  conflictCount: number;
  onClick: () => void;
}

export function SyncStatusBadge({
  state,
  pendingCount,
  conflictCount,
  onClick,
}: SyncStatusBadgeProps) {
  const { pick } = useI18n();

  const config = (() => {
    switch (state) {
      case 'conflict':
        return {
          icon: AlertTriangle,
          label: pick(`تعارض (${conflictCount})`, `Conflit (${conflictCount})`),
          title: pick(
            'توجد تعارضات في المزامنة تحتاج إلى مراجعة',
            'Des conflits de synchronisation nécessitent votre attention'
          ),
          classes:
            'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100',
          iconClass: 'text-rose-600',
          badgeCount: conflictCount,
        };
      case 'offline':
        return {
          icon: WifiOff,
          label:
            pendingCount > 0
              ? pick(`دون إنترنت (${pendingCount})`, `Hors ligne (${pendingCount})`)
              : pick('دون إنترنت', 'Hors ligne'),
          title: pick(
            'أنت تعمل دون إنترنت — تُحفظ التعديلات محليًا في انتظار المزامنة',
            'Mode hors ligne — modifications enregistrées localement en attente de synchro'
          ),
          classes:
            'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
          iconClass: 'text-amber-700',
          badgeCount: pendingCount,
        };
      case 'syncing':
        return {
          icon: RefreshCw,
          label: pick('جاري المزامنة', 'Synchronisation...'),
          title: pick('جاري مزامنة التعديلات المعلّقة', 'Synchronisation en cours'),
          classes:
            'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100',
          iconClass: 'text-sky-700 animate-spin',
          badgeCount: 0,
        };
      case 'pending':
        return {
          icon: UploadCloud,
          label: pick(`معلّق (${pendingCount})`, `En attente (${pendingCount})`),
          title: pick(
            'توجد تعديلات في انتظار المزامنة — انقر لفتح مركز المزامنة',
            'Modifications en attente de synchronisation'
          ),
          classes:
            'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
          iconClass: 'text-amber-700',
          badgeCount: pendingCount,
        };
      case 'online_synced':
      default:
        return {
          icon: Wifi,
          label: pick('متصل · متزامن', 'En ligne · Synchronisé'),
          title: pick(
            'متصل — جميع التعديلات محفوظة ومتزامنة محليًا. انقر لفتح مركز المزامنة وسجل التدقيق',
            'En ligne — toutes les données sont enregistrées et synchronisées'
          ),
          classes:
            'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
          iconClass: 'text-emerald-600',
          badgeCount: 0,
        };
    }
  })();

  const Icon = config.icon;

  return (
    <button
      type="button"
      data-testid="sync-status-badge"
      data-sync-state={state}
      onClick={onClick}
      title={config.title}
      aria-label={config.title}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-2.5 ${config.classes}`}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${config.iconClass}`} />
      <span className="hidden tabular-nums xl:inline">{config.label}</span>
      {config.badgeCount > 0 && (
        <span className="font-mono text-[11px] font-bold tabular-nums xl:hidden">
          {config.badgeCount}
        </span>
      )}
    </button>
  );
}
