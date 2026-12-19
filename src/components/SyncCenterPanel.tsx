import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  GitMerge,
  History,
  Laptop,
  RefreshCw,
  Search,
  ShieldAlert,
  Upload,
  UploadCloud,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { AuthSession } from '../types/auth';
import { getRoleLabel } from '../types/auth';
import type {
  AuditCategory,
  AuditLogEntry,
  DeviceSyncInfo,
  SyncConflict,
  SyncConnectionState,
  SyncQueueItem,
} from '../types/sync';
import {
  COLLECTION_LABELS,
  FIELD_LABELS_AR,
  GUARD_ALLOWED_SYNC_KEYS,
} from '../types/sync';
import { exportAuditLogCsv } from '../utils/syncEngine';
import { useI18n } from '../i18n/translations';
import type { SyncCenterTab } from './OfflineIndicator';

interface SyncCenterPanelProps {
  open: boolean;
  initialTab?: SyncCenterTab;
  onClose: () => void;
  session: AuthSession;
  connectionState: SyncConnectionState;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  currentDeviceId: string;
  currentDeviceLabel: string;
  onRenameDevice: (label: string) => void;
  queue: SyncQueueItem[];
  conflicts: SyncConflict[];
  devices: DeviceSyncInfo[];
  auditLog: AuditLogEntry[];
  onSyncNow: () => void;
  onResolveConflict: (conflictId: string, choice: 'local' | 'remote' | 'merged') => void;
  onExportSyncPackage: () => void;
  onImportSyncPackage: (file: File) => void;
  canSyncPackage: boolean;
  canResolveConflicts: boolean;
}

function formatDateTime(iso: string | null | undefined, lang: 'ar' | 'fr'): string {
  if (!iso) return lang === 'fr' ? 'Jamais' : 'لم تتم بعد';
  try {
    return new Date(iso).toLocaleString('fr-FR', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function isLtrFieldValue(fieldKey: string, formatted: string): boolean {
  if (/(phone|email|date|time|code|id)/i.test(fieldKey)) return true;
  return /^[\d\s+\-/.:@]+$/.test(formatted);
}

function formatFieldValue(value: unknown, lang: 'ar' | 'fr'): string {
  if (value === null || value === undefined || value === '') {
    return lang === 'fr' ? '—' : '—';
  }
  if (typeof value === 'boolean') {
    return value ? (lang === 'fr' ? 'Oui' : 'نعم') : lang === 'fr' ? 'Non' : 'لا';
  }
  if (typeof value === 'object') {
    try {
      const s = JSON.stringify(value);
      return s.length > 80 ? `${s.slice(0, 77)}...` : s;
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function SyncCenterPanel({
  open,
  initialTab = 'queue',
  onClose,
  session,
  connectionState,
  isOnline,
  isSyncing,
  lastSyncedAt,
  currentDeviceId,
  currentDeviceLabel,
  onRenameDevice,
  queue,
  conflicts,
  devices,
  auditLog,
  onSyncNow,
  onResolveConflict,
  onExportSyncPackage,
  onImportSyncPackage,
  canSyncPackage,
  canResolveConflicts,
}: SyncCenterPanelProps) {
  const { lang, pick } = useI18n();
  const [activeTab, setActiveTab] = useState<SyncCenterTab>(initialTab);
  const [labelDraft, setLabelDraft] = useState(currentDeviceLabel);
  const [labelSaved, setLabelSaved] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategory, setAuditCategory] = useState<AuditCategory | 'all'>('all');
  const [showResolvedConflicts, setShowResolvedConflicts] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isGuard = session.role === 'guard';

  const visibleQueue = useMemo(
    () => (isGuard ? queue.filter((q) => GUARD_ALLOWED_SYNC_KEYS.has(q.collectionKey)) : queue),
    [isGuard, queue]
  );

  const visibleConflicts = useMemo(
    () =>
      isGuard
        ? conflicts.filter((c) => GUARD_ALLOWED_SYNC_KEYS.has(c.collectionKey))
        : conflicts,
    [isGuard, conflicts]
  );

  const openConflicts = useMemo(
    () => visibleConflicts.filter((c) => c.status === 'open'),
    [visibleConflicts]
  );
  const resolvedConflicts = useMemo(
    () => visibleConflicts.filter((c) => c.status === 'resolved'),
    [visibleConflicts]
  );

  const roleScopedAudit = useMemo(
    () =>
      isGuard
        ? auditLog.filter(
            (a) => !a.collectionKey || GUARD_ALLOWED_SYNC_KEYS.has(a.collectionKey)
          )
        : auditLog,
    [isGuard, auditLog]
  );

  const visibleAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return roleScopedAudit.filter((entry) => {
      if (auditCategory !== 'all' && entry.category !== auditCategory) return false;
      if (!q) return true;
      return (
        entry.summaryAr.toLowerCase().includes(q) ||
        entry.summaryFr.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.deviceLabel.toLowerCase().includes(q)
      );
    });
  }, [roleScopedAudit, auditSearch, auditCategory]);

  if (!open) return null;

  const statusMeta = (() => {
    switch (connectionState) {
      case 'conflict':
        return {
          label: pick('توجد تعارضات بحاجة إلى حل', 'Conflits à résoudre'),
          cls: 'border-rose-200 bg-rose-50 text-rose-800',
          icon: <AlertTriangle className="h-4 w-4 text-rose-600" />,
        };
      case 'offline':
        return {
          label: pick('غير متصل بالإنترنت (حفظ محلي نشط)', 'Hors ligne (sauvegarde locale active)'),
          cls: 'border-amber-200 bg-amber-50 text-amber-900',
          icon: <WifiOff className="h-4 w-4 text-amber-700" />,
        };
      case 'syncing':
        return {
          label: pick('جاري مزامنة التعديلات...', 'Synchronisation en cours...'),
          cls: 'border-sky-200 bg-sky-50 text-sky-900',
          icon: <RefreshCw className="h-4 w-4 animate-spin text-sky-700" />,
        };
      case 'pending':
        return {
          label: pick('في انتظار المزامنة', 'En attente de synchronisation'),
          cls: 'border-amber-200 bg-amber-50 text-amber-900',
          icon: <UploadCloud className="h-4 w-4 text-amber-700" />,
        };
      default:
        return {
          label: pick('متصل · جميع التعديلات محفوظة ومتزامنة', 'En ligne · Synchronisé'),
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
          icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
        };
    }
  })();

  const handleSaveLabel = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = labelDraft.trim();
    if (!cleaned) return;
    onRenameDevice(cleaned);
    setLabelSaved(true);
    window.setTimeout(() => setLabelSaved(false), 1800);
  };

  const tabs: Array<{ id: SyncCenterTab; label: string; icon: typeof UploadCloud; count?: number }> = [
    {
      id: 'queue',
      label: pick('المزامنة والانتظار', 'Synchronisation'),
      icon: UploadCloud,
      count: visibleQueue.length,
    },
    {
      id: 'conflicts',
      label: pick('التعارضات', 'Conflits'),
      icon: GitMerge,
      count: openConflicts.length,
    },
    {
      id: 'devices',
      label: pick('الأجهزة', 'Appareils'),
      icon: Laptop,
      count: devices.length,
    },
    {
      id: 'audit',
      label: pick('سجل التدقيق', 'Journal d’audit'),
      icon: History,
      count: roleScopedAudit.length,
    },
  ];

  const categoryLabels: Record<AuditCategory | 'all', { ar: string; fr: string }> = {
    all: { ar: 'الكل', fr: 'Tout' },
    data: { ar: 'السجلات', fr: 'Données' },
    sync: { ar: 'المزامنة', fr: 'Synchro' },
    conflict: { ar: 'التعارضات', fr: 'Conflits' },
    auth: { ar: 'الحسابات', fr: 'Comptes' },
    backup: { ar: 'النسخ الاحتياطي', fr: 'Sauvegardes' },
  };

  const actionLabels: Record<string, { ar: string; fr: string }> = {
    create: { ar: 'إضافة', fr: 'Ajout' },
    update: { ar: 'تعديل', fr: 'Modif.' },
    delete: { ar: 'حذف', fr: 'Suppr.' },
    set: { ar: 'تحديث', fr: 'MàJ' },
    sync: { ar: 'مزامنة', fr: 'Synchro' },
    resolve: { ar: 'حل تعارض', fr: 'Résolu' },
    login: { ar: 'دخول', fr: 'Connexion' },
    logout: { ar: 'خروج', fr: 'Déconnexion' },
    role: { ar: 'صلاحية', fr: 'Rôle' },
    export: { ar: 'تصدير', fr: 'Export' },
    import: { ar: 'استيراد', fr: 'Import' },
    restore: { ar: 'استرجاع', fr: 'Restaur.' },
  };

  const renderConflictCard = (c: SyncConflict) => {
    const colLabel = COLLECTION_LABELS[c.collectionKey]?.[lang] ?? c.collectionKey;
    const localObj =
      c.localData && typeof c.localData === 'object' && !Array.isArray(c.localData)
        ? (c.localData as Record<string, unknown>)
        : null;
    const remoteObj =
      c.remoteData && typeof c.remoteData === 'object' && !Array.isArray(c.remoteData)
        ? (c.remoteData as Record<string, unknown>)
        : null;
    const fields = c.diffFields.length > 0 ? c.diffFields : ['value'];

    return (
      <div
        key={c.id}
        data-testid={`conflict-card-${c.recordId}`}
        className={`rounded-xl border p-4 ${
          c.status === 'open'
            ? 'border-rose-200 bg-rose-50/40'
            : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-slate-900">
              {colLabel} — {c.label}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {pick('رُصد في:', 'Détecté le :')}{' '}
              <span className="font-mono tabular-nums" dir="ltr">
                {formatDateTime(c.detectedAt, lang)}
              </span>{' '}
              · {pick('الحقول المختلفة:', 'Champs différents :')} {fields.length}
            </p>
          </div>
          {c.status === 'resolved' ? (
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              {c.resolution === 'local'
                ? pick('تم اعتماد نسختي', 'Version locale gardée')
                : c.resolution === 'remote'
                ? pick('تم اعتماد الأخرى', 'Version distante gardée')
                : pick('تم الدمج التلقائي', 'Fusionnée')}
            </span>
          ) : (
            <span className="rounded-md border border-rose-200 bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
              {pick('مفتوح', 'Ouvert')}
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-bold text-[#0f223d]">
              {pick('نسختي المحلية', 'Ma version locale')}{' '}
              <span className="font-mono text-[11px] font-normal text-slate-500">
                (v{c.localVersion})
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {c.localActor} ·{' '}
              <span className="font-mono tabular-nums" dir="ltr">
                {formatDateTime(c.localUpdatedAt, lang)}
              </span>
            </p>
            <dl className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs">
              {fields.map((f) => {
                const val = formatFieldValue(localObj ? localObj[f] : c.localData, lang);
                return (
                  <div key={f} className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 font-medium text-slate-500">
                      {FIELD_LABELS_AR[f] ?? f}:
                    </dt>
                    <dd
                      dir={isLtrFieldValue(f, val) ? 'ltr' : undefined}
                      className="min-w-0 break-words text-end font-semibold text-slate-900"
                    >
                      {val}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
            <p className="text-xs font-bold text-amber-900">
              {pick('النسخة الأخرى', 'Version distante')}{' '}
              <span className="font-mono text-[11px] font-normal text-amber-700">
                (v{c.remoteVersion})
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-amber-800/80">
              {c.remoteActor} ({c.remoteDevice}) ·{' '}
              <span className="font-mono tabular-nums" dir="ltr">
                {formatDateTime(c.remoteUpdatedAt, lang)}
              </span>
            </p>
            <dl className="mt-2 space-y-1 border-t border-amber-200/70 pt-2 text-xs">
              {fields.map((f) => {
                const val = formatFieldValue(remoteObj ? remoteObj[f] : c.remoteData, lang);
                return (
                  <div key={f} className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 font-medium text-amber-800/80">
                      {FIELD_LABELS_AR[f] ?? f}:
                    </dt>
                    <dd
                      dir={isLtrFieldValue(f, val) ? 'ltr' : undefined}
                      className="min-w-0 break-words text-end font-semibold text-slate-900"
                    >
                      {val}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>

        {c.status === 'open' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {canResolveConflicts ? (
              <>
                <button
                  type="button"
                  onClick={() => onResolveConflict(c.id, 'local')}
                  className="rounded-lg border border-[#0f223d] bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163158]"
                >
                  {pick('اعتماد نسختي', 'Garder ma version')}
                </button>
                <button
                  type="button"
                  onClick={() => onResolveConflict(c.id, 'remote')}
                  className="rounded-lg border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                >
                  {pick('اعتماد الأخرى', 'Garder la distante')}
                </button>
                <button
                  type="button"
                  onClick={() => onResolveConflict(c.id, 'merged')}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  {pick('دمج تلقائي', 'Fusionner')}
                </button>
              </>
            ) : (
              <p className="text-[11px] font-medium text-slate-500">
                {pick(
                  'سجّل الدخول بحساب مخوّل (غير زائر) لحل التعارضات.',
                  'Connectez-vous avec un compte autorisé pour résoudre les conflits.'
                )}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-center-title"
      data-testid="sync-center-modal"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#0f223d] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 id="sync-center-title" className="font-display text-lg font-extrabold">
              {pick('مركز المزامنة والتعارضات وسجل التدقيق', 'Centre de synchronisation & audit')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              {pick(
                'إدارة التعديلات دون إنترنت (IndexedDB)، معالجة التعارضات، ومتابعة الأجهزة النشطة.',
                'File hors ligne (IndexedDB), gestion des conflits, appareils actifs et journal d’audit.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('إغلاق', 'Fermer')}
            className="shrink-0 rounded-lg border border-white/15 bg-white/10 p-1.5 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold ${statusMeta.cls}`}>
            {statusMeta.icon}
            <span>{statusMeta.label}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {pick('آخر مزامنة:', 'Dernière synchro :')}{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-800" dir="ltr">
                {formatDateTime(lastSyncedAt, lang)}
              </span>
            </span>
            <button
              type="button"
              disabled={!isOnline || isSyncing}
              onClick={onSyncNow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#163158] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {pick('مزامنة الآن', 'Synchroniser')}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 pt-2"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`sync-tab-${tab.id}`}
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#0f223d] text-[#0f223d]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      tab.id === 'conflicts'
                        ? 'bg-rose-100 text-rose-700'
                        : tab.id === 'queue'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'queue' && (
            <div className="space-y-5">
              {/* Device label + cross-device sync */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <form
                  onSubmit={handleSaveLabel}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <label
                    htmlFor="sync-device-label"
                    className="block text-xs font-bold text-slate-800"
                  >
                    {pick('اسم هذا الجهاز في سجل المزامنة', 'Nom de cet appareil')}
                  </label>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {pick('مثال: مكتب المدير، هاتف القيّم العام، بوابة الحارس', 'Ex : Bureau directeur, Téléphone surveillant')}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      id="sync-device-label"
                      type="text"
                      value={labelDraft}
                      onChange={(e) => setLabelDraft(e.target.value)}
                      maxLength={48}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      type="submit"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163158]"
                    >
                      {labelSaved ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-300" />
                          {pick('تم', 'OK')}
                        </>
                      ) : (
                        pick('حفظ', 'Enregistrer')
                      )}
                    </button>
                  </div>
                </form>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold text-slate-800">
                    {pick('مزامنة بين جهازين (ملف .sync.json)', 'Synchroniser deux appareils (.sync.json)')}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    {isGuard
                      ? pick(
                          'تصدير واستيراد ذكي مقتصر على سجلات الزوار وأذون البوابة فقط.',
                          'Export/import limité uniquement aux visiteurs et autorisations du portail.'
                        )
                      : pick(
                          'تصدير حزمة التعديلات مع أرقام النسخ لدمجها على هاتف أو حاسوب آخر دون مسح التعديلات الجديدة.',
                          'Exporter un paquet versionné pour fusionner les modifications sur un autre appareil.'
                        )}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canSyncPackage}
                      onClick={onExportSyncPackage}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-3 py-1.5 text-xs font-bold text-[#0b192c] hover:bg-[#d8a73e] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {pick('تصدير حزمة المزامنة', 'Exporter .sync.json')}
                    </button>
                    <button
                      type="button"
                      disabled={!canSyncPackage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {pick('استيراد ودمج حزمة', 'Importer & fusionner')}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      data-testid="sync-package-input"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onImportSyncPackage(file);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Honest architecture note */}
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>
                  {pick(
                    'التعديلات دون إنترنت تُحفظ في IndexedDB وتُزامن تلقائيًا عند عودة الاتصال وبين النوافذ/الألسنة المفتوحة على هذا الجهاز. ولأن قاعدة البيانات السحابية Firebase غير مفعّلة، تتم المزامنة بين هاتفين أو حاسوبين منفصلين عبر ملف الحزمة (.sync.json) أعلاه مع كشف تلقائي للتعارضات.',
                    'Les modifications hors ligne sont enregistrées dans IndexedDB et synchronisées automatiquement entre les onglets ouverts. Firebase n’étant pas activé, la synchronisation entre deux appareils physiques se fait via le paquet .sync.json ci-dessus avec détection de conflits.'
                  )}
                </p>
              </div>

              {/* Queue list */}
              <div>
                <h3 className="text-xs font-bold text-slate-800">
                  {pick('قائمة انتظار التعديلات غير المتزامنة', 'File d’attente hors ligne')}{' '}
                  <span className="font-mono text-slate-500">({visibleQueue.length})</span>
                </h3>
                {visibleQueue.length === 0 ? (
                  <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">
                      {pick('لا توجد تعديلات معلّقة في قائمة الانتظار.', 'Aucune modification en attente.')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {pick(
                        'جميع التغييرات محفوظة في قاعدة البيانات المحلية وجاهزة.',
                        'Tous vos changements sont enregistrés localement.'
                      )}
                    </p>
                  </div>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {visibleQueue.map((item) => (
                      <li
                        key={item.opId}
                        data-testid="sync-queue-item"
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">
                            {lang === 'fr' ? item.summaryFr : item.summaryAr}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.actorName} ({getRoleLabel(item.actorRole, lang)}) ·{' '}
                            <span className="font-mono tabular-nums" dir="ltr">
                              {formatDateTime(item.clientUpdatedAt, lang)}
                            </span>
                          </p>
                        </div>
                        <span className="shrink-0 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {pick('في الانتظار', 'En attente')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'conflicts' && (
            <div className="space-y-4">
              {openConflicts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
                  <p className="mt-2 text-sm font-bold text-slate-800">
                    {pick('لا توجد تعارضات مفتوحة حاليًا', 'Aucun conflit ouvert')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {pick(
                      'عند تعديل نفس السجل من جهازين مختلفين قبل المزامنة، سيظهر هنا لمقارنة الحقول واختيار النسخة المعتمدة.',
                      'Si un même enregistrement est modifié sur deux appareils avant synchro, il apparaîtra ici.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">{openConflicts.map(renderConflictCard)}</div>
              )}

              {resolvedConflicts.length > 0 && (
                <div className="border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowResolvedConflicts((v) => !v)}
                    className="text-xs font-semibold text-[#1f4478] hover:underline"
                  >
                    {showResolvedConflicts
                      ? pick('إخفاء التعارضات المحلولة', 'Masquer les conflits résolus')
                      : pick(
                          `عرض التعارضات المحلولة (${resolvedConflicts.length})`,
                          `Afficher les conflits résolus (${resolvedConflicts.length})`
                        )}
                  </button>
                  {showResolvedConflicts && (
                    <div className="mt-3 space-y-3">
                      {resolvedConflicts.slice(0, 10).map(renderConflictCard)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'devices' && (
            <div className="space-y-3">
              {devices.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {pick('لا توجد أجهزة مسجلة بعد.', 'Aucun appareil enregistré.')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {devices.map((dev) => {
                    const isSelf = dev.deviceId === currentDeviceId;
                    return (
                      <div
                        key={dev.deviceId}
                        data-testid={isSelf ? 'device-card-self' : 'device-card-peer'}
                        className={`rounded-xl border p-4 ${
                          isSelf
                            ? 'border-[#0f223d]/35 bg-[#f4f7fb]'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {dev.label}
                              {isSelf && (
                                <span className="ms-1.5 rounded bg-[#0f223d] px-1.5 py-0.5 text-[10px] font-semibold text-[#f0c254]">
                                  {pick('هذا الجهاز', 'Cet appareil')}
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500" dir="ltr">
                              {dev.platform} · {dev.deviceId.slice(-10)}
                            </p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              dev.online
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {dev.online ? (
                              <Wifi className="h-3 w-3" />
                            ) : (
                              <WifiOff className="h-3 w-3" />
                            )}
                            {dev.online ? pick('متصل', 'En ligne') : pick('غير متصل', 'Hors ligne')}
                          </span>
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-2.5 text-[11px]">
                          <div>
                            <dt className="text-slate-500">{pick('آخر مستخدم', 'Dernier utilisateur')}</dt>
                            <dd className="truncate font-semibold text-slate-800">
                              {dev.lastActor}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">{pick('الدور', 'Rôle')}</dt>
                            <dd className="truncate font-semibold text-slate-800">
                              {getRoleLabel(dev.lastRole, lang)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">{pick('آخر مزامنة', 'Dernière synchro')}</dt>
                            <dd className="font-mono tabular-nums text-slate-700" dir="ltr">
                              {formatDateTime(dev.lastSyncedAt, lang)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-500">{pick('معلّق / تعارض', 'Attente / Conflits')}</dt>
                            <dd className="font-mono font-semibold tabular-nums text-slate-800">
                              {dev.pendingCount} / {dev.conflictCount}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder={pick('ابحث في سجل التدقيق...', 'Rechercher dans le journal...')}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pe-3 ps-8 text-xs text-slate-900 focus:bg-white"
                  />
                </div>
                <select
                  value={auditCategory}
                  onChange={(e) => setAuditCategory(e.target.value as AuditCategory | 'all')}
                  aria-label={pick('تصفية حسب الصنف', 'Filtrer par catégorie')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
                >
                  {(Object.keys(categoryLabels) as Array<AuditCategory | 'all'>).map((cat) => (
                    <option key={cat} value={cat}>
                      {pick(categoryLabels[cat].ar, categoryLabels[cat].fr)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={visibleAudit.length === 0}
                  onClick={() => exportAuditLogCsv(visibleAudit, lang)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#0f223d]" />
                  {pick('تصدير CSV', 'Exporter CSV')}
                </button>
              </div>

              {visibleAudit.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  {pick('لا توجد عمليات مطابقة في سجل التدقيق.', 'Aucune entrée correspondante.')}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {visibleAudit.slice(0, 120).map((entry) => (
                    <li
                      key={entry.id}
                      data-testid="audit-log-item"
                      className="flex flex-wrap items-start justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">
                          {lang === 'fr' ? entry.summaryFr : entry.summaryAr}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {entry.actorName} · {getRoleLabel(entry.actorRole, lang)} ·{' '}
                          {entry.deviceLabel}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            {actionLabels[entry.action]?.[lang] ?? entry.action}
                          </span>
                          {entry.offline && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              {pick('أوفلاين', 'Hors ligne')}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] tabular-nums text-slate-400" dir="ltr">
                          {formatDateTime(entry.timestamp, lang)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
