import { useMemo } from 'react';
import { ArrowUpRight, Footprints, Flag, Play, ShieldCheck, Lock, Unlock } from 'lucide-react';
import type {
  AttendanceRecord,
  ClassroomCategory,
  Exam,
  SchoolActivity,
  SchoolRoom,
  SectionId,
  StaffEvent,
} from '../types/school';
import {
  CEREMONY_OFFICIAL_TIME,
  CEREMONY_OFFICIAL_TIME_FR,
  DIRECTOR_NAME,
  DIRECTOR_NAME_FR,
  SCHOOL_NAME,
  SCHOOL_NAME_FR,
  SCHOOL_SUBJECTS,
  TOTAL_CLASSES,
  getOffsetISO,
} from '../data/constants';
import { CLASSROOM_CATEGORY_LABELS, useI18n } from '../i18n/translations';
import { TunisianFlag } from '../components/TunisianFlag';

const COURTYARD_PHOTO_URL = '/courtyard.jpg';

interface HomeSectionProps {
  onNavigate: (section: SectionId) => void;
  onStartFreeRoam: () => void;
  gateOpen: boolean;
  onToggleGate: () => void;
  studentsCount: number;
  presentStudentsCount: number;
  teachersCount: number;
  staffCount: number;
  rooms: SchoolRoom[];
  attendance: AttendanceRecord[];
  openDialoguesCount: number;
  activeVisitorsCount: number;
  upcomingActivities: SchoolActivity[];
  upcomingExams: Exam[];
  recentEvents: StaffEvent[];
  hideAcademicData?: boolean;
}

const CAT_ORDER: ClassroomCategory[] = [
  'ordinary',
  'computer',
  'svt',
  'physics',
  'technology',
  'polyvalent',
];

export function HomeSection({
  onNavigate,
  onStartFreeRoam,
  gateOpen,
  onToggleGate,
  studentsCount,
  presentStudentsCount,
  teachersCount,
  staffCount,
  rooms,
  attendance,
  openDialoguesCount,
  activeVisitorsCount,
  upcomingActivities,
  upcomingExams,
  recentEvents,
  hideAcademicData = false,
}: HomeSectionProps) {
  const { lang, pick } = useI18n();

  const attendanceRate =
    studentsCount > 0 ? Math.round((presentStudentsCount / studentsCount) * 100) : 0;

  // 4-day attendance chart data
  const last4Days = useMemo(() => {
    return [-3, -2, -1, 0].map((offset) => {
      const iso = getOffsetISO(offset);
      const dayRows = attendance.filter((r) => r.date === iso);
      const present = dayRows.filter((r) => r.status === 'حاضر').length;
      const late = dayRows.filter((r) => r.status === 'متأخر').length;
      const absent = dayRows.filter((r) => r.status === 'غائب').length;
      const total = Math.max(1, present + late + absent);
      const label =
        offset === 0
          ? pick('اليوم', 'Auj.')
          : offset === -1
          ? pick('أمس', 'Hier')
          : iso.slice(5);
      return { iso, label, present, late, absent, total, rawCount: present + late + absent };
    });
  }, [attendance, pick]);

  // 50-classroom distribution data
  const roomBars = useMemo(() => {
    const counts: Record<ClassroomCategory, number> = {
      ordinary: 0,
      computer: 0,
      svt: 0,
      physics: 0,
      technology: 0,
      polyvalent: 0,
    };
    for (const r of rooms) counts[r.category] += 1;
    const total = Math.max(1, rooms.length);
    return CAT_ORDER.map((cat) => ({
      cat,
      count: counts[cat],
      pct: Math.round((counts[cat] / total) * 100),
      meta: CLASSROOM_CATEGORY_LABELS[cat],
    }));
  }, [rooms]);

  return (
    <div className="space-y-6">
      {/* Split Hero: Institutional dark-blue summary + live 3D campus preview */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between rounded-xl bg-[#0f223d] p-6 text-white lg:col-span-5 lg:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <TunisianFlag className="h-4 w-6 shrink-0" />
              <span>{pick('الجمهورية التونسية', 'République Tunisienne')}</span>
              <span aria-hidden="true">·</span>
              <span>{pick('وزارة التربية · نابل', 'Ministère de l’Éducation · Nabeul')}</span>
            </div>

            <h1 className="mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">
              {pick(SCHOOL_NAME, SCHOOL_NAME_FR)}
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {hideAcademicData
                ? pick(
                    'فضاء الحراسة والأمن: متابعة البوابة الرئيسية، تسجيل دخول وخروج الزوار، وأذون الخروج دون عرض البيانات المدرسية الخاصة بالتلاميذ.',
                    'Espace sécurité et portail : gestion du portail principal, registre des entrées/sorties des visiteurs et autorisations, sans accès aux données scolaires.'
                  )
                : pick(
                    `منظومة رقمية متكاملة لتسيير الحياة المدرسية ومحاكاة المعهد ثلاثي الأبعاد: 50 قاعة ومخبر، ${TOTAL_CLASSES} قسمًا، متابعة الحضور والجداول والامتحانات والحوارات الإدارية.`,
                    `Plateforme complète de gestion scolaire et de simulation 3D : 50 salles et laboratoires, ${TOTAL_CLASSES} classes, présences, emplois du temps, examens et suivi des parents.`
                  )}
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/12 pt-5 text-sm">
              <div>
                <dt className="text-xs text-slate-400">{pick('مدير المعهد', 'Directeur')}</dt>
                <dd className="mt-1 font-semibold text-white">
                  {pick(DIRECTOR_NAME, DIRECTOR_NAME_FR)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">
                  {pick('تحية العلم', 'Salut au drapeau')}
                </dt>
                <dd className="mt-1 font-semibold text-[#f0c254] tabular-nums">
                  {pick(CEREMONY_OFFICIAL_TIME, CEREMONY_OFFICIAL_TIME_FR)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">{pick('البوابة الرئيسية', 'Portail')}</dt>
                <dd
                  className={`mt-1 font-semibold ${
                    gateOpen ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {gateOpen ? pick('مفتوحة', 'Ouvert') : pick('مغلقة', 'Fermé')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">{pick('زوار بالداخل', 'Visiteurs')}</dt>
                <dd className="mt-1 font-mono font-semibold tabular-nums text-white">
                  {activeVisitorsCount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartFreeRoam}
              className="inline-flex items-center gap-2 rounded-lg bg-[#c8962e] px-4 py-2.5 text-sm font-bold text-[#0b192c] hover:bg-[#d8a73e] whitespace-nowrap shrink-0"
            >
              <Footprints className="h-4 w-4" />
              {pick('التجول الحر في المعهد 3D', 'Explorer le campus 3D')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ceremony')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <Flag className="h-4 w-4 text-[#f0c254]" />
              {pick('تحية العلم', 'Cérémonie')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          <button
            type="button"
            onClick={onStartFreeRoam}
            aria-label={pick('تشغيل لعبة المحاكاة ثلاثية الأبعاد', 'Lancer la simulation 3D')}
            className="group relative block h-[280px] w-full overflow-hidden rounded-xl border border-slate-200 bg-[#0b192c] text-start shadow-sm sm:h-[360px] lg:h-full lg:min-h-[380px]"
          >
            <img
              src={COURTYARD_PHOTO_URL}
              alt={pick(
                'ساحة معهد شارع علي بالهوان بنابل',
                'Cour du Lycée Rue Ali Belhouane – Nabeul'
              )}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b192c]/90 via-[#0b192c]/30 to-transparent" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="inline-flex items-center gap-2.5 rounded-xl bg-[#c8962e] px-5 py-3 text-sm font-extrabold text-[#0b192c] shadow-2xl transition-colors group-hover:bg-[#d8a73e] sm:text-base">
                <Play className="h-5 w-5 fill-current" />
                {pick('تشغيل اللعبة ثلاثية الأبعاد', 'Lancer le jeu 3D')}
              </span>
            </div>
            <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
              <span className="font-semibold text-white">
                {pick('ساحة معهد شارع علي بالهوان بنابل', 'Cour du Lycée Rue Ali Belhouane')}
              </span>
              <span className="rounded-md bg-[#0b192c]/80 px-2.5 py-1 text-[11px] font-medium text-[#f0c254]">
                {pick('يدعم 3D والوضع الخفيف 2D للهاتف', 'Compatible 3D & mode léger 2D')}
              </span>
            </div>
          </button>
        </div>
      </section>

      {hideAcademicData ? (
        <section
          data-testid="guard-home-summary"
          className="grid grid-cols-1 gap-6 md:grid-cols-2"
        >
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  {pick('التحكم في البوابة الرئيسية', 'Contrôle du portail principal')}
                </h2>
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                    gateOpen
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {gateOpen ? pick('مفتوحة', 'Ouvert') : pick('مغلقة', 'Fermé')}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {pick(
                  'يمكنك فتح أو إغلاق البوابة الرئيسية للمعهد مباشرةً، مع حفظ التعديل تلقائيًا حتى دون إنترنت.',
                  'Ouvrez ou fermez le portail principal. Le changement est enregistré automatiquement, même hors ligne.'
                )}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleGate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-bold text-white hover:bg-[#163158]"
              >
                {gateOpen ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                {gateOpen ? pick('إغلاق البوابة', 'Fermer le portail') : pick('فتح البوابة', 'Ouvrir le portail')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ceremony')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Flag className="h-3.5 w-3.5 text-[#c8962e]" />
                {pick('تحية العلم', 'Salut au drapeau')}
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  {pick('سجل الزوار والأذون اليوم', 'Registre visiteurs & autorisations')}
                </h2>
                <span className="font-mono text-2xl font-bold tabular-nums text-[#0f223d]">
                  {activeVisitorsCount}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {pick(
                  'عدد الزوار المتواجدين حاليًا داخل المعهد. افتح قسم الحراسة والأمن لتسجيل زائر جديد أو وقت الخروج.',
                  'Nombre de visiteurs actuellement à l’intérieur. Ouvrez Sécurité pour enregistrer une entrée ou une sortie.'
                )}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('security')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-4 py-2 text-xs font-bold text-[#0b192c] hover:bg-[#d8a73e]"
              >
                <ShieldCheck className="h-4 w-4" />
                {pick('فتح قسم الحراسة والأمن', 'Ouvrir Sécurité')}
              </button>
            </div>
          </div>
        </section>
      ) : (
      <>
      {/* KPI Strip (gap-px hairlines work cleanly in both RTL & LTR) */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3 lg:grid-cols-5">
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {pick('إجمالي التلاميذ', 'Total élèves')}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
            {studentsCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="mt-1 text-xs font-semibold text-[#1f4478] hover:underline"
          >
            {pick(`${TOTAL_CLASSES} قسمًا`, `${TOTAL_CLASSES} classes`)}
          </button>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">{pick('الأساتذة', 'Enseignants')}</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
            {teachersCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('teachers')}
            className="mt-1 text-xs font-semibold text-[#1f4478] hover:underline"
          >
            {pick(`${SCHOOL_SUBJECTS.length} مادة رسمية`, `${SCHOOL_SUBJECTS.length} matières`)}
          </button>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {pick('القيمون والإداريون', 'Surveillants')}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
            {staffCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('staff')}
            className="mt-1 text-xs font-semibold text-[#1f4478] hover:underline"
          >
            {pick('إدارة الفريق', 'Voir l’équipe')}
          </button>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {pick('القاعات والمخابر', 'Salles & labos')}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
            {rooms.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('classrooms')}
            className="mt-1 text-xs font-semibold text-[#1f4478] hover:underline"
          >
            {pick('دليل 50 قاعة', 'Voir les 50 salles')}
          </button>
        </div>
        <div className="col-span-2 bg-white p-5 sm:col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">
            {pick('نسبة الحضور اليوم', 'Présence du jour')}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {attendanceRate}%
          </p>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="mt-1 text-xs font-semibold text-[#1f4478] hover:underline tabular-nums"
          >
            {presentStudentsCount} / {studentsCount}
          </button>
        </div>
      </section>

      {/* Analytics Row: 2 clean responsive charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Chart 1: 4-day attendance stacked bar chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pick('إحصائيات الحضور (آخر 4 أيام)', 'Statistiques de présence (4 jours)')}
              </h2>
              <p className="text-xs text-slate-500">
                {pick('توزيع الحضور والتأخر والغياب اليومي', 'Répartition présents, retards et absents')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1f4478] hover:underline whitespace-nowrap"
            >
              {pick('التقرير الشهري', 'Rapport mensuel')}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-4 gap-4 items-end h-44">
            {last4Days.map((d) => {
              const pH = d.rawCount ? Math.round((d.present / d.total) * 100) : 0;
              const lH = d.rawCount ? Math.round((d.late / d.total) * 100) : 0;
              const aH = d.rawCount ? Math.max(0, 100 - pH - lH) : 0;
              return (
                <div key={d.iso} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">
                    {d.rawCount ? `${Math.round(((d.present + d.late) / d.total) * 100)}%` : '—'}
                  </span>
                  <div className="flex h-32 w-full max-w-[52px] flex-col-reverse overflow-hidden rounded-md bg-slate-100">
                    {d.present > 0 && (
                      <div
                        className="w-full bg-[#0f223d]"
                        style={{ height: `${pH}%` }}
                        title={`${pick('حاضر', 'Présent')}: ${d.present}`}
                      />
                    )}
                    {d.late > 0 && (
                      <div
                        className="w-full bg-[#c8962e]"
                        style={{ height: `${lH}%` }}
                        title={`${pick('متأخر', 'Retard')}: ${d.late}`}
                      />
                    )}
                    {d.absent > 0 && (
                      <div
                        className="w-full bg-rose-500"
                        style={{ height: `${aH}%` }}
                        title={`${pick('غائب', 'Absent')}: ${d.absent}`}
                      />
                    )}
                  </div>
                  <span className="text-xs text-slate-600 tabular-nums">{d.label}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0f223d]" />
              {pick('حاضر', 'Présent')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#c8962e]" />
              {pick('متأخر', 'En retard')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
              {pick('غائب', 'Absent')}
            </span>
          </div>
        </div>

        {/* Chart 2: 50-classroom distribution horizontal bar chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pick('توزيع القاعات والمخابر (50)', 'Répartition des 50 salles')}
              </h2>
              <p className="text-xs text-slate-500">
                {pick('حسب نوع القاعة عبر الطوابق الثلاثة', 'Par type de salle sur les 3 niveaux')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('classrooms')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1f4478] hover:underline whitespace-nowrap"
            >
              {pick('إدارة القاعات', 'Gérer')}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {roomBars.map((bar) => (
              <div key={bar.cat}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {lang === 'fr' ? bar.meta.fr : bar.meta.ar}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {bar.count} ({bar.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, bar.pct)}%`,
                      backgroundColor: bar.meta.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Secondary operational summary: 3 balanced columns */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {pick('آخر المستجدات الإدارية', 'Activités récentes')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('staff')}
              className="text-xs font-semibold text-[#1f4478] hover:underline whitespace-nowrap"
            >
              {pick('عرض السجل', 'Voir tout')}
            </button>
          </div>
          {recentEvents.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              {pick('لا توجد أحداث مسجلة بعد.', 'Aucun événement enregistré.')}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {recentEvents.slice(0, 4).map((ev) => (
                <li key={ev.id} className="py-3 first:pt-1 last:pb-0">
                  <p className="text-sm leading-snug text-slate-800">{ev.text}</p>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                    {ev.date} · {ev.time}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {pick('الأنشطة القادمة', 'Prochaines activités')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('activities')}
              className="text-xs font-semibold text-[#1f4478] hover:underline whitespace-nowrap"
            >
              {pick('النوادي', 'Clubs')}
            </button>
          </div>
          {upcomingActivities.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              {pick('لا توجد أنشطة مبرمجة حاليًا.', 'Aucune activité prévue.')}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {upcomingActivities.slice(0, 4).map((act) => (
                <li key={act.id} className="py-3 first:pt-1 last:pb-0">
                  <p className="text-sm font-semibold text-slate-900">{act.name}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {act.category} · <span className="font-mono tabular-nums">{act.date}</span> ·{' '}
                    {act.location}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {pick('الامتحانات والمتابعة', 'Examens & suivi')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('affairs')}
              className="text-xs font-semibold text-[#1f4478] hover:underline whitespace-nowrap"
            >
              {pick(`الحوارات (${openDialoguesCount})`, `Dialogues (${openDialoguesCount})`)}
            </button>
          </div>
          {upcomingExams.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              {pick('لا توجد امتحانات مبرمجة.', 'Aucun examen programmé.')}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {upcomingExams.slice(0, 3).map((ex) => (
                <li key={ex.id} className="py-3 first:pt-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {ex.subject} — {ex.className}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {ex.type} · <span className="font-mono tabular-nums">{ex.date}</span> ·{' '}
                    {ex.roomName}
                  </p>
                </li>
              ))}
              <li className="pt-3">
                <button
                  type="button"
                  onClick={() => onNavigate('exams')}
                  className="text-xs font-semibold text-[#1f4478] hover:underline"
                >
                  {pick('فتح روزنامة الامتحانات', 'Voir les examens')}
                </button>
              </li>
            </ul>
          )}
        </div>
      </section>
      </>
      )}
    </div>
  );
}
