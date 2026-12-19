import { useState, useMemo } from 'react';
import { Printer, CheckCircle2, Trash2, Plus, UserPlus, X } from 'lucide-react';
import type {
  SchoolClub,
  SchoolActivity,
  Student,
  ToastMessage,
  ConfirmOptions,
} from '../types/school';
import {
  ACTIVITY_CATEGORIES,
  CLUB_CATEGORIES,
  DIRECTOR_NAME,
  DIRECTOR_NAME_FR,
  getTodayISO,
  SCHOOL_NAME,
  SCHOOL_NAME_FR,
} from '../data/constants';
import { useI18n } from '../i18n/translations';

interface ActivitiesSectionProps {
  clubs: SchoolClub[];
  onAddClub: (club: Omit<SchoolClub, 'id' | 'members'>) => void;
  onDeleteClub: (id: number) => void;
  onJoinClub: (clubId: number, studentId: number) => boolean;
  onRemoveMember: (clubId: number, studentId: number) => void;
  activities: SchoolActivity[];
  onAddActivity: (activity: Omit<SchoolActivity, 'id' | 'status'>) => void;
  onCompleteActivity: (id: number) => void;
  onDeleteActivity: (id: number) => void;
  students: Student[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  confirm: (opts: ConfirmOptions) => void;
}

export function ActivitiesSection({
  clubs,
  onAddClub,
  onDeleteClub,
  onJoinClub,
  onRemoveMember,
  activities,
  onAddActivity,
  onCompleteActivity,
  onDeleteActivity,
  students,
  notify,
  confirm,
}: ActivitiesSectionProps) {
  const { pick } = useI18n();
  const [clubName, setClubName] = useState('');
  const [clubCategory, setClubCategory] = useState(CLUB_CATEGORIES[0]);
  const [clubSupervisor, setClubSupervisor] = useState('');
  const [clubDesc, setClubDesc] = useState('');

  const [joinStudentId, setJoinStudentId] = useState(students[0] ? String(students[0].id) : '');
  const [joinClubId, setJoinClubId] = useState(clubs[0] ? String(clubs[0].id) : '');

  const [actName, setActName] = useState('');
  const [actCategory, setActCategory] = useState(ACTIVITY_CATEGORIES[0]);
  const [actDate, setActDate] = useState(getTodayISO());
  const [actLocation, setActLocation] = useState('');
  const [actResponsible, setActResponsible] = useState('');
  const [actDesc, setActDesc] = useState('');

  const [filterCat, setFilterCat] = useState('');
  const [showReport, setShowReport] = useState(false);

  const today = getTodayISO();

  const stats = useMemo(() => {
    const membersCount = clubs.reduce((sum, c) => sum + c.members.length, 0);
    const upcoming = activities.filter((a) => a.date >= today && a.status === 'مبرمج').length;
    return {
      clubsCount: clubs.length,
      activitiesCount: activities.length,
      membersCount,
      upcoming,
    };
  }, [clubs, activities, today]);

  const filteredActivities = useMemo(() => {
    return activities
      .filter((a) => !filterCat || a.category === filterCat)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [activities, filterCat]);

  const handleCreateClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubName.trim() || !clubSupervisor.trim()) {
      notify(pick('يرجى إدخال اسم النادي والمشرف.', 'Saisissez le nom du club et l’encadrant.'), 'warning');
      return;
    }
    onAddClub({
      name: clubName.trim(),
      category: clubCategory,
      supervisor: clubSupervisor.trim(),
      description: clubDesc.trim(),
    });
    setClubName('');
    setClubSupervisor('');
    setClubDesc('');
    notify(pick('تم إنشاء النادي بنجاح.', 'Club créé avec succès.'), 'success');
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const sId = Number(joinStudentId);
    const cId = Number(joinClubId);
    if (!sId || !cId) {
      notify(pick('يرجى اختيار تلميذ ونادٍ.', 'Choisissez un élève et un club.'), 'warning');
      return;
    }
    const ok = onJoinClub(cId, sId);
    if (!ok) {
      notify(pick('التلميذ مسجل في هذا النادي مسبقًا.', 'Élève déjà inscrit dans ce club.'), 'warning');
      return;
    }
    notify(pick('تم تسجيل التلميذ في النادي.', 'Inscription confirmée.'), 'success');
  };

  const handleCreateActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actName.trim() || !actDate || !actLocation.trim() || !actResponsible.trim()) {
      notify(pick('يرجى إكمال بيانات النشاط.', 'Veuillez compléter les informations.'), 'warning');
      return;
    }
    if (actDate < today) {
      notify(pick('تاريخ النشاط لا يمكن أن يكون في الماضي.', 'La date ne peut pas être passée.'), 'warning');
      return;
    }
    onAddActivity({
      name: actName.trim(),
      category: actCategory,
      date: actDate,
      location: actLocation.trim(),
      responsible: actResponsible.trim(),
      description: actDesc.trim(),
    });
    setActName('');
    setActLocation('');
    setActResponsible('');
    setActDesc('');
    notify(pick('تمت برمجة النشاط بنجاح.', 'Activité programmée.'), 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('الأنشطة والنوادي المدرسية', 'Clubs & activités scolaires')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'إنشاء النوادي، تسجيل التلاميذ المشاركين، وبرمجة الأنشطة والرحلات مع طباعة تقرير الحياة المدرسية.',
              'Création de clubs, inscription des élèves, planification et impression du bilan.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowReport(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163158] whitespace-nowrap"
        >
          <Printer className="h-4 w-4 text-[#f0c254]" />
          {pick('معاينة وطباعة التقرير', 'Aperçu & imprimer')}
        </button>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('عدد النوادي', 'Clubs')}</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0f223d]">
            {stats.clubsCount}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('عدد الأنشطة', 'Activités')}</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {stats.activitiesCount}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('عدد المشاركات', 'Membres')}</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {stats.membersCount}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('الأنشطة القادمة', 'À venir')}</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {stats.upcoming}
          </p>
        </div>
      </div>

      {/* Forms grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreateClub}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            {pick('إنشاء نادٍ مدرسي', 'Créer un club')}
          </h2>
          <input
            type="text"
            value={clubName}
            onChange={(e) => setClubName(e.target.value)}
            placeholder={pick('اسم النادي', 'Nom du club')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
          />
          <select
            value={clubCategory}
            onChange={(e) => setClubCategory(e.target.value)}
            aria-label={pick('تصنيف النادي', 'Catégorie')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
          >
            {CLUB_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            value={clubSupervisor}
            onChange={(e) => setClubSupervisor(e.target.value)}
            placeholder={pick('اسم المشرف', 'Encadrant')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
          />
          <textarea
            rows={3}
            value={clubDesc}
            onChange={(e) => setClubDesc(e.target.value)}
            placeholder={pick('وصف النادي وأهدافه', 'Description et objectifs')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-900 focus:bg-white"
          />
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163158]"
          >
            <Plus className="h-4 w-4" />
            {pick('إنشاء النادي', 'Créer')}
          </button>
        </form>

        <form
          onSubmit={handleJoin}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            {pick('تسجيل تلميذ في نادٍ', 'Inscrire un élève')}
          </h2>
          <div>
            <label htmlFor="jc-st" className="block text-xs font-medium text-slate-600">
              {pick('التلميذ', 'Élève')}
            </label>
            <select
              id="jc-st"
              value={joinStudentId}
              onChange={(e) => setJoinStudentId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="jc-club" className="block text-xs font-medium text-slate-600">
              {pick('النادي', 'Club')}
            </label>
            <select
              id="jc-club"
              value={joinClubId}
              onChange={(e) => setJoinClubId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            >
              <option value="">{pick('اختر النادي', 'Choisir un club')}</option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            {pick(
              'يمنع النظام تسجيل التلميذ نفسه مرتين في النادي ذاته، ويمكن إزالة العضوية في أي وقت.',
              'Les inscriptions en double sont bloquées automatiquement.'
            )}
          </p>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <UserPlus className="h-4 w-4 text-[#0f223d]" />
            {pick('تسجيل المشاركة', 'Inscrire')}
          </button>
        </form>

        <form
          onSubmit={handleCreateActivity}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            {pick('تنظيم نشاط مدرسي', 'Organiser une activité')}
          </h2>
          <input
            type="text"
            value={actName}
            onChange={(e) => setActName(e.target.value)}
            placeholder={pick('عنوان النشاط', 'Titre de l’activité')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={actCategory}
              onChange={(e) => setActCategory(e.target.value)}
              aria-label={pick('نوع النشاط', 'Catégorie')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:bg-white"
            >
              {ACTIVITY_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              type="date"
              min={today}
              value={actDate}
              onChange={(e) => setActDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 font-mono text-xs text-slate-900 focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={actLocation}
              onChange={(e) => setActLocation(e.target.value)}
              placeholder={pick('مكان النشاط', 'Lieu')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            />
            <input
              type="text"
              value={actResponsible}
              onChange={(e) => setActResponsible(e.target.value)}
              placeholder={pick('المسؤول', 'Responsable')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            />
          </div>
          <textarea
            rows={2}
            value={actDesc}
            onChange={(e) => setActDesc(e.target.value)}
            placeholder={pick('تفاصيل النشاط', 'Détails')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-900 focus:bg-white"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-[#0f223d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163158]"
          >
            {pick('إضافة النشاط', 'Ajouter')}
          </button>
        </form>
      </div>

      {/* Lists grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">
            {pick('النوادي المسجلة', 'Clubs enregistrés')}
          </h2>
          {clubs.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              {pick('لا توجد نوادٍ مسجلة بعد.', 'Aucun club enregistré.')}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {clubs.map((club) => (
                <li key={club.id} className="space-y-1.5 py-4 first:pt-1 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{club.name}</h3>
                      <p className="text-xs text-slate-500">
                        <span className="font-semibold text-[#1f4478]">{club.category}</span> ·{' '}
                        {pick('المشرف', 'Encadrant')}: {club.supervisor} ·{' '}
                        {pick('الأعضاء', 'Membres')}:{' '}
                        <span className="font-mono tabular-nums">{club.members.length}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        confirm({
                          title: pick('حذف النادي', 'Supprimer le club'),
                          message: pick(`هل تريد حذف ${club.name}؟`, `Supprimer ${club.name} ?`),
                          confirmLabel: pick('حذف', 'Supprimer'),
                          danger: true,
                          onConfirm: () => {
                            onDeleteClub(club.id);
                            notify(pick('تم حذف النادي.', 'Club supprimé.'), 'info');
                          },
                        })
                      }
                      aria-label={pick(`حذف ${club.name}`, `Supprimer ${club.name}`)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {club.description || pick('لا يوجد وصف.', 'Aucune description.')}
                  </p>
                  <div className="pt-1 text-xs text-slate-500">
                    <span>{pick('الأعضاء: ', 'Membres : ')}</span>
                    {club.members.length === 0 ? (
                      <span>{pick('لا يوجد أعضاء بعد', 'Aucun membre')}</span>
                    ) : (
                      club.members.map((m, i) => (
                        <span key={m.studentId}>
                          {i > 0 && '، '}
                          <span className="font-medium text-slate-800">{m.studentName}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveMember(club.id, m.studentId)}
                            aria-label={pick(`إزالة ${m.studentName}`, `Retirer ${m.studentName}`)}
                            className="ms-1 text-rose-500 hover:text-rose-700"
                          >
                            ×
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              {pick('الأنشطة والرحلات', 'Activités & sorties')}
            </h2>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              aria-label={pick('تصفية الأنشطة', 'Filtrer')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="">{pick('كل الأنشطة', 'Toutes')}</option>
              {ACTIVITY_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {filteredActivities.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              {pick('لا توجد أنشطة مطابقة.', 'Aucune activité correspondante.')}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {filteredActivities.map((act) => (
                <li key={act.id} className="space-y-1.5 py-4 first:pt-1 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{act.name}</h3>
                      <p className="text-xs text-slate-500">
                        {act.category} · <span className="font-mono tabular-nums">{act.date}</span> ·{' '}
                        {act.location}
                      </p>
                      <p className="text-xs text-slate-500">
                        {pick('المسؤول', 'Responsable')}: {act.responsible} ·{' '}
                        <span
                          className={
                            act.status === 'منجز'
                              ? 'font-semibold text-emerald-700'
                              : 'font-semibold text-amber-600'
                          }
                        >
                          {act.status === 'منجز' ? pick('منجز', 'Réalisée') : pick('مبرمج', 'Prévue')}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteActivity(act.id)}
                      aria-label={pick(`حذف ${act.name}`, `Supprimer ${act.name}`)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {act.description && (
                    <p className="text-xs leading-relaxed text-slate-600">{act.description}</p>
                  )}
                  {act.status === 'مبرمج' && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onCompleteActivity(act.id);
                          notify(pick('تم تسجيل إنجاز النشاط.', 'Activité marquée réalisée.'), 'success');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {pick('تسجيل إنجاز النشاط', 'Marquer réalisée')}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* In-app Printable Report Modal */}
      {showReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowReport(false)}
        >
          <div
            className="print-only-sheet max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-8 text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
              <span className="text-sm font-semibold text-slate-600">
                {pick('معاينة التقرير الرسمي', 'Aperçu du rapport')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163158]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {pick('طباعة', 'Imprimer')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReport(false)}
                  aria-label={pick('إغلاق', 'Fermer')}
                  className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="border-b-2 border-slate-900 pb-4 text-center">
              <p className="text-xs font-semibold text-slate-600">
                {pick('الجمهورية التونسية · وزارة التربية', 'République Tunisienne · Ministère de l’Éducation')}
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                {pick(SCHOOL_NAME, SCHOOL_NAME_FR)}
              </h2>
              <p className="mt-1 text-sm font-bold text-slate-700">
                {pick('تقرير الأنشطة والنوادي المدرسية', 'Rapport des clubs et activités scolaires')}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {pick('التاريخ', 'Date')}: {new Date().toLocaleDateString('fr-FR')}
              </p>
            </div>

            <div className="mt-6">
              <h3 className="border-b border-slate-200 pb-1 text-base font-bold text-slate-900">
                {pick(`أولًا: النوادي المدرسية (${clubs.length})`, `1. Clubs scolaires (${clubs.length})`)}
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {clubs.map((c) => (
                  <li key={c.id} className="border-b border-slate-100 pb-2">
                    <strong>{c.name}</strong> — {c.category} · {pick('المشرف', 'Encadrant')}:{' '}
                    {c.supervisor} · {pick('عدد الأعضاء', 'Membres')}: {c.members.length}
                  </li>
                ))}
                {clubs.length === 0 && (
                  <li className="text-slate-500">{pick('لا توجد نوادٍ مسجلة.', 'Aucun club.')}</li>
                )}
              </ul>
            </div>

            <div className="mt-6">
              <h3 className="border-b border-slate-200 pb-1 text-base font-bold text-slate-900">
                {pick(`ثانيًا: الأنشطة والرحلات (${activities.length})`, `2. Activités et sorties (${activities.length})`)}
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {activities.map((a) => (
                  <li key={a.id} className="border-b border-slate-100 pb-2">
                    <strong>{a.name}</strong> — {a.category} · {a.date} · {a.location} · {a.status}
                  </li>
                ))}
                {activities.length === 0 && (
                  <li className="text-slate-500">{pick('لا توجد أنشطة مسجلة.', 'Aucune activité.')}</li>
                )}
              </ul>
            </div>

            <div className="mt-10 flex justify-end text-sm">
              <div className="text-center">
                <p className="font-bold text-slate-900">{pick('مدير المعهد', 'Le Directeur')}</p>
                <p className="mt-1 text-slate-700">{pick(DIRECTOR_NAME, DIRECTOR_NAME_FR)}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
