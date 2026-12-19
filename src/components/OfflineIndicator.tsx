import { AlertTriangle, RefreshCw, UploadCloud, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useI18n } from '../i18n/translations';

export type SyncCenterTab = 'queue' | 'conflicts' | 'devices' | 'audit';

interface OfflineIndicatorProps {
  pendingCount?: number;
  conflictCount?: number;
  isSyncing?: boolean;
  onOpenSyncCenter?: (tab?: SyncCenterTab) => void;
}

export function OfflineIndicator({
  pendingCount = 0,
  conflictCount = 0,
  isSyncing = false,
  onOpenSyncCenter,
}: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();
  const { pick } = useI18n();

  if (isOnline && !isSyncing && pendingCount === 0 && conflictCount === 0) {
    return null;
  }

  let tone = 'border-amber-300 bg-amber-50 text-amber-900';
  let icon = <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />;
  let text =
    pendingCount > 0
      ? pick(
          `دون إنترنت — ${pendingCount} تعديل محفوظ محليًا في انتظار المزامنة.`,
          `Hors ligne — ${pendingCount} modification(s) enregistrée(s) en attente.`
        )
      : pick(
          'وضع عدم الاتصال — يتم الحفظ محليًا على جهازك.',
          'Mode hors ligne — enregistrement local actif.'
        );
  let targetTab: SyncCenterTab = 'queue';

  if (conflictCount > 0) {
    tone = 'border-rose-300 bg-rose-50 text-rose-900';
    icon = <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-700" />;
    text = pick(
      `يوجد ${conflictCount} تعارض في المزامنة يتطلب اختيار النسخة المعتمدة.`,
      `${conflictCount} conflit(s) de synchronisation à résoudre.`
    );
    targetTab = 'conflicts';
  } else if (isSyncing) {
    tone = 'border-sky-300 bg-sky-50 text-sky-900';
    icon = <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-700" />;
    text = pick('جاري مزامنة التعديلات المعلّقة...', 'Synchronisation des modifications en cours...');
  } else if (isOnline && pendingCount > 0) {
    tone = 'border-amber-300 bg-amber-50 text-amber-900';
    icon = <UploadCloud className="h-3.5 w-3.5 shrink-0 text-amber-700" />;
    text = pick(
      `${pendingCount} تعديل في انتظار المزامنة.`,
      `${pendingCount} modification(s) en attente de synchronisation.`
    );
  }

  return (
    <div
      role="status"
      data-testid="offline-indicator"
      className={`no-print fixed bottom-4 start-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-semibold shadow-lg lg:start-[280px] ${tone}`}
    >
      {icon}
      <span className="leading-snug">{text}</span>
      {onOpenSyncCenter && (
        <button
          type="button"
          onClick={() => onOpenSyncCenter(targetTab)}
          className="shrink-0 rounded-md border border-current/25 bg-white/75 px-2 py-0.5 text-[11px] font-bold hover:bg-white"
        >
          {pick('التفاصيل', 'Ouvrir')}
        </button>
      )}
    </div>
  );
}
