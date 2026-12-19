import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Smartphone,
  Tablet,
  Monitor,
  UserCheck,
  Gamepad2,
  Users,
  RefreshCw,
  Download,
  WifiOff,
  CheckCircle2,
  Globe,
} from 'lucide-react';
import type { DeviceCategory, PlayerAnalyticsSummary } from '../types/analytics';
import { getRoleLabel, type UserRole, ROLE_LABELS } from '../types/auth';
import { exportPlayerStatsCsv, fetchPlayerAnalyticsSummary } from '../utils/playerAnalytics';
import { useI18n } from '../i18n/translations';

interface PlayerStatsPanelProps {
  onNotify?: (text: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
  refreshTrigger?: number;
}

type FilterKey = 'all' | 'accounts' | 'players' | 'phones';

function CategoryIcon({ category, className }: { category: DeviceCategory; className?: string }) {
  if (category === 'phone') return <Smartphone className={className} />;
  if (category === 'tablet') return <Tablet className={className} />;
  return <Monitor className={className} />;
}

function formatDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const d = new Date(ms);
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PlayerStatsPanel({ onNotify, refreshTrigger = 0 }: PlayerStatsPanelProps) {
  const { lang, pick } = useI18n();
  const [summary, setSummary] = useState<PlayerAnalyticsSummary | null>(null);
  const [source, setSource] = useState<'server' | 'offline_cache'>('server');
  const [pendingUpload, setPendingUpload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  const load = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const res = await fetchPlayerAnalyticsSummary();
        setSummary(res.summary);
        setSource(res.source);
        setPendingUpload(res.pendingUpload);
        if (manual) {
          onNotify?.(
            res.source === 'server'
              ? pick('تم تحديث إحصائيات اللاعبين والأجهزة من الخادم.', 'Statistiques mises à jour.')
              : pick(
                  'أنت دون إنترنت — تُعرض آخر نسخة محفوظة محليًا.',
                  'Hors ligne — affichage du cache local.'
                ),
            res.source === 'server' ? 'success' : 'info'
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onNotify, pick]
  );

  useEffect(() => {
    void load(false);
  }, [load, refreshTrigger]);

  useEffect(() => {
    const onOnline = () => void load(false);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [load]);

  const filteredDevices = useMemo(() => {
    const list = summary?.devices ?? [];
    if (filter === 'accounts') return list.filter((d) => d.createdAccount);
    if (filter === 'players') return list.filter((d) => d.playedGame);
    if (filter === 'phones') return list.filter((d) => d.deviceCategory === 'phone');
    return list;
  }, [summary, filter]);

  const maxPhoneCount = useMemo(
    () => Math.max(1, ...(summary?.phoneBreakdown.map((p) => p.uniqueDevices) ?? [1])),
    [summary]
  );

  const renderRole = (role?: string) => {
    if (!role) return '';
    if (Object.prototype.hasOwnProperty.call(ROLE_LABELS, role)) {
      return getRoleLabel(role as UserRole, lang);
    }
    return role;
  };

  return (
    <section
      id="player-stats-panel"
      data-testid="player-stats-panel"
      className="no-print space-y-5 rounded-xl border border-slate-200 bg-white p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[#0f223d] p-2.5 text-[#f0c254]">
            <Smartphone className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {pick(
                'إحصائيات اللاعبين والحسابات وأنواع الهواتف',
                'Statistiques des joueurs, comptes & téléphones'
              )}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {pick(
                'يظهر هنا عدد الأشخاص الذين أنشأوا حسابًا أو لعبوا اللعبة ثلاثية الأبعاد و2D مع نوع الهاتف أو الحاسوب دون حفظ أي كلمات مرور.',
                'Nombre de comptes créés, joueurs 3D/2D et modèles de téléphones ou ordinateurs détectés (aucun mot de passe enregistré).'
              )}
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold">
              {source === 'server' ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Globe className="h-3.5 w-3.5" />
                  {pick('متصل بالخادم — بيانات جميع الأجهزة', 'Serveur connecté — tous les appareils')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <WifiOff className="h-3.5 w-3.5" />
                  {pick(
                    'وضع دون إنترنت — تُعرض البيانات المحفوظة محليًا',
                    'Hors ligne — données locales en cache'
                  )}
                </span>
              )}
              {pendingUpload > 0 && (
                <span className="text-amber-700">
                  ·{' '}
                  {pick(
                    `${pendingUpload} حدث بانتظار الإرسال`,
                    `${pendingUpload} événement(s) en attente`
                  )}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void load(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {pick('تحديث', 'Actualiser')}
          </button>
          {summary && summary.devices.length > 0 && (
            <button
              type="button"
              onClick={() => exportPlayerStatsCsv(summary, lang)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163158] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              {pick('تصدير CSV', 'Exporter CSV')}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="py-6 text-center text-xs text-slate-500">
          {pick('جاري تحميل إحصائيات اللاعبين والأجهزة...', 'Chargement des statistiques...')}
        </p>
      ) : !summary ? (
        <p className="py-6 text-center text-xs text-slate-500">
          {pick('لا توجد بيانات متاحة حاليًا.', 'Aucune donnée disponible.')}
        </p>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
            <div className="bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="h-3.5 w-3.5 text-[#0f223d]" />
                {pick('إجمالي الأجهزة الزائرة', 'Appareils uniques')}
              </div>
              <p
                data-testid="stat-unique-devices"
                className="mt-1.5 font-mono text-2xl font-bold text-[#0f223d] tabular-nums"
              >
                {summary.totalUniqueDevices}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {pick(
                  `${summary.categoryCounts.phone} هاتف · ${summary.categoryCounts.tablet} لوحة · ${summary.categoryCounts.desktop} حاسوب`,
                  `${summary.categoryCounts.phone} tél. · ${summary.categoryCounts.tablet} tabl. · ${summary.categoryCounts.desktop} PC`
                )}
              </p>
            </div>

            <div className="bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                {pick('أنشأوا حسابًا', 'Comptes créés')}
              </div>
              <p
                data-testid="stat-accounts-created"
                className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums"
              >
                {summary.totalAccountsCreated}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {pick(
                  `من ${summary.totalDevicesWithAccount} جهازًا`,
                  `sur ${summary.totalDevicesWithAccount} appareil(s)`
                )}
              </p>
            </div>

            <div className="bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Gamepad2 className="h-3.5 w-3.5 text-[#c8962e]" />
                {pick('اللاعبون الذين لعبوا اللعبة', 'Joueurs actifs')}
              </div>
              <p
                data-testid="stat-total-players"
                className="mt-1.5 font-mono text-2xl font-bold text-[#0f223d] tabular-nums"
              >
                {summary.totalPlayers}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {pick(
                  `${summary.totalPlaySessions} جلسة (${summary.play3dSessions} 3D / ${summary.play2dSessions} 2D)`,
                  `${summary.totalPlaySessions} sessions (${summary.play3dSessions} 3D / ${summary.play2dSessions} 2D)`
                )}
              </p>
            </div>

            <div className="bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-sky-700" />
                {pick('ثبّتوا التطبيق (PWA)', 'Applications installées')}
              </div>
              <p
                data-testid="stat-pwa-installs"
                className="mt-1.5 font-mono text-2xl font-bold text-sky-700 tabular-nums"
              >
                {summary.pwaInstalls}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {pick('يعملون مباشرة من الشاشة الرئيسية', 'Lancement depuis l’écran d’accueil')}
              </p>
            </div>
          </div>

          {/* Phone & Device Breakdown */}
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {pick('أنواع الهواتف والأجهزة الأكثر استخدامًا', 'Modèles de téléphones & appareils')}
            </h3>
            {summary.phoneBreakdown.length === 0 ? (
              <p className="mt-2 rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
                {pick(
                  'لم يُسجَّل أي جهاز بعد. بمجرد فتح اللعبة من أي هاتف سيظهر نوعه هنا.',
                  'Aucun appareil enregistré pour le moment.'
                )}
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {summary.phoneBreakdown.slice(0, 12).map((row) => {
                  const pct = Math.round((row.uniqueDevices / maxPhoneCount) * 100);
                  return (
                    <div
                      key={`${row.model}-${row.os}`}
                      className="rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          <CategoryIcon
                            category={row.category}
                            className="h-4 w-4 shrink-0 text-[#0f223d]"
                          />
                          <span dir="auto">{row.model}</span>
                          <span className="font-mono text-[11px] font-normal text-slate-500" dir="ltr">
                            {row.os}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 tabular-nums">
                          <span>
                            {pick('أجهزة:', 'Appareils :')}{' '}
                            <strong className="font-mono text-slate-900">{row.uniqueDevices}</strong>
                          </span>
                          <span>
                            {pick('حسابات:', 'Comptes :')}{' '}
                            <strong className="font-mono text-emerald-700">{row.accounts}</strong>
                          </span>
                          <span>
                            {pick('لاعبون:', 'Joueurs :')}{' '}
                            <strong className="font-mono text-[#0f223d]">{row.players}</strong>
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-[#c8962e]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Devices & Players Table */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                {pick('تفاصيل الأجهزة والحسابات واللعب', 'Détail des appareils, comptes & parties')}{' '}
                <span className="font-mono text-xs font-normal text-slate-500 tabular-nums">
                  ({filteredDevices.length})
                </span>
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', pick('الكل', 'Tous')],
                    ['accounts', pick('أنشأ حسابًا', 'Avec compte')],
                    ['players', pick('لعب اللعبة', 'Ont joué')],
                    ['phones', pick('هواتف فقط', 'Téléphones')],
                  ] as [FilterKey, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      filter === key
                        ? 'bg-[#0f223d] text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredDevices.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {pick('لا توجد نتائج مطابقة لهذا التصنيف.', 'Aucun résultat pour ce filtre.')}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-start text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start">{pick('نوع الهاتف / الجهاز', 'Appareil / Téléphone')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('النظام والمتصفح', 'Système & navigateur')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('الحساب', 'Compte')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('اللعب', 'Partie')}</th>
                      <th className="px-3 py-2.5 text-end">{pick('آخر نشاط', 'Dernière activité')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredDevices.map((d) => (
                      <tr key={d.deviceId} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <CategoryIcon
                              category={d.deviceCategory}
                              className="h-4 w-4 shrink-0 text-[#0f223d]"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900" dir="auto">
                                {d.phoneModel}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {d.isPwa ? pick('تطبيق مثبّت (PWA)', 'PWA installé') : pick('متصفح', 'Navigateur')}
                                {d.screenSize && (
                                  <span className="font-mono" dir="ltr">
                                    {' '}
                                    · {d.screenSize}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          <span className="font-mono text-[11px]" dir="ltr">
                            {d.os}
                          </span>
                          <span className="block text-[11px] text-slate-500">{d.browser}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          {d.createdAccount ? (
                            <div>
                              <span className="font-semibold text-emerald-700">
                                {d.accountName || pick('تم إنشاء حساب', 'Compte créé')}
                              </span>
                              {d.accountRole && (
                                <span className="block text-[11px] text-slate-500">
                                  {renderRole(d.accountRole)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">
                              {pick('بدون حساب', 'Sans compte')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {d.playedGame ? (
                            <div>
                              <span className="font-semibold text-[#0f223d] tabular-nums">
                                {pick(`${d.playCount} مرة`, `${d.playCount} fois`)}
                              </span>
                              <span className="block font-mono text-[11px] uppercase text-slate-500" dir="ltr">
                                {d.playModes.join(' / ')}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">
                              {pick('لم يلعب بعد', 'Pas encore')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-end font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap" dir="ltr">
                          {formatDateTime(d.lastSeenAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
