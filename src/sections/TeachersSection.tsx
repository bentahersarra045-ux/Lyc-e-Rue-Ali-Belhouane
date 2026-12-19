import { useState, useMemo } from 'react';
import { Trash2, UserPlus, CalendarX2, Search, Pencil } from 'lucide-react';
import type { Teacher, TeacherAbsence, ConfirmOptions, ToastMessage } from '../types/school';
import { getTodayISO, SCHOOL_CLASSES, SCHOOL_SUBJECTS } from '../data/constants';
import { formatSubject, useI18n } from '../i18n/translations';

interface TeachersSectionProps {
  teachers: Teacher[];
  onAddTeacher: (teacher: Omit<Teacher, 'id'>) => void;
  onUpdateTeacher: (teacher: Teacher) => void;
  onDeleteTeacher: (id: number) => void;
  absences: TeacherAbsence[];
  onAddAbsence: (teacherId: number, date: string, reason: string) => void;
  onDeleteAbsence: (id: number) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  confirm: (opts: ConfirmOptions) => void;
}

export function TeachersSection({
  teachers,
  onAddTeacher,
  onUpdateTeacher,
  onDeleteTeacher,
  absences,
  onAddAbsence,
  onDeleteAbsence,
  notify,
  confirm,
}: TeachersSectionProps) {
  const { lang, pick } = useI18n();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [assignedClasses, setAssignedClasses] = useState<string[]>([]);

  const [absentTeacherId, setAbsentTeacherId] = useState('');
  const [absenceDate, setAbsenceDate] = useState(getTodayISO());
  const [absenceReason, setAbsenceReason] = useState('');
  const [search, setSearch] = useState('');

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        formatSubject(t.subject, 'fr').toLowerCase().includes(q) ||
        t.assignedClasses.some((c) => c.toLowerCase().includes(q))
    );
  }, [teachers, search]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSubject('');
    setPhone('');
    setEmail('');
    setAssignedClasses([]);
  };

  const startEdit = (t: Teacher) => {
    setEditingId(t.id);
    setName(t.name);
    setSubject(t.subject);
    setPhone(t.phone);
    setEmail(t.email);
    setAssignedClasses(t.assignedClasses);
  };

  const toggleClass = (clsName: string) => {
    setAssignedClasses((prev) =>
      prev.includes(clsName) ? prev.filter((c) => c !== clsName) : [...prev, clsName]
    );
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !subject) {
      notify(pick('يرجى إدخال اسم الأستاذ واختصاصه.', 'Veuillez saisir le nom et la matière.'), 'warning');
      return;
    }
    const payload = {
      name: trimmed,
      subject,
      assignedClasses,
      phone: phone.trim() || '—',
      email: email.trim() || '—',
    };
    if (editingId !== null) {
      onUpdateTeacher({ id: editingId, ...payload });
      notify(pick(`تم تحديث بيانات الأستاذ ${trimmed}.`, `Fiche de ${trimmed} mise à jour.`), 'success');
    } else {
      onAddTeacher(payload);
      notify(pick(`تمت إضافة الأستاذ ${trimmed}.`, `Enseignant ${trimmed} ajouté.`), 'success');
    }
    resetForm();
  };

  const handleAddAbsence = (e: React.FormEvent) => {
    e.preventDefault();
    const id = Number(absentTeacherId);
    if (!id || !absenceDate) {
      notify(pick('يرجى اختيار الأستاذ والتاريخ.', 'Choisissez un enseignant et une date.'), 'warning');
      return;
    }
    onAddAbsence(id, absenceDate, absenceReason.trim() || pick('غياب مسجل', 'Absence enregistrée'));
    setAbsentTeacherId('');
    setAbsenceReason('');
    notify(pick('تم تسجيل غياب الأستاذ بنجاح.', 'Absence enregistrée.'), 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pick('إدارة الأساتذة', 'Gestion des enseignants')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {pick(
            `إضافة وتعديل الأساتذة وإسناد الأقسام عبر ${SCHOOL_SUBJECTS.length} مادة رسمية مع متابعة سجل الغيابات.`,
            `Ajouter, modifier les enseignants, affecter les classes (${SCHOOL_SUBJECTS.length} matières) et suivre les absences.`
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Forms column */}
        <div className="space-y-6 lg:col-span-4">
          <form
            onSubmit={handleSaveTeacher}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId !== null
                  ? pick('تعديل أستاذ', 'Modifier l’enseignant')
                  : pick('إضافة أستاذ', 'Nouvel enseignant')}
              </h2>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  {pick('إلغاء', 'Annuler')}
                </button>
              )}
            </div>

            <div>
              <label htmlFor="t-name" className="block text-xs font-medium text-slate-600">
                {pick('اسم الأستاذ', 'Nom complet')}
              </label>
              <input
                id="t-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={pick('مثال: وليد الجندوبي', 'Ex : Walid Jendoubi')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="t-subject" className="block text-xs font-medium text-slate-600">
                {pick('الاختصاص', 'Matière')}
              </label>
              <select
                id="t-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              >
                <option value="">{pick('اختر الاختصاص', 'Choisir la matière')}</option>
                {SCHOOL_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {formatSubject(s, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="t-phone" className="block text-xs font-medium text-slate-600">
                {pick('الهاتف', 'Téléphone')}
              </label>
              <input
                id="t-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98 000 000"
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="t-email" className="block text-xs font-medium text-slate-600">
                {pick('البريد الإلكتروني', 'Email')}
              </label>
              <input
                id="t-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prof@iab-nabeul.tn"
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600">
                {pick(
                  `الأقسام المسندة (${assignedClasses.length})`,
                  `Classes affectées (${assignedClasses.length})`
                )}
              </p>
              <div className="mt-1.5 max-h-32 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                {SCHOOL_CLASSES.map((c) => {
                  const checked = assignedClasses.includes(c.name);
                  return (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-slate-700 hover:bg-white"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleClass(c.name)}
                        className="rounded border-slate-300"
                      />
                      <span>{lang === 'fr' ? c.nameFr : c.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158]"
            >
              <UserPlus className="h-4 w-4" />
              {editingId !== null
                ? pick('حفظ التعديلات', 'Enregistrer')
                : pick('إضافة الأستاذ', 'Ajouter')}
            </button>
          </form>

          <form
            onSubmit={handleAddAbsence}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-bold text-slate-900">
              {pick('تسجيل غياب أستاذ', 'Signaler une absence')}
            </h2>
            <select
              value={absentTeacherId}
              onChange={(e) => setAbsentTeacherId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            >
              <option value="">{pick('اختر الأستاذ', 'Choisir un enseignant')}</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {formatSubject(t.subject, lang)}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={absenceDate}
              onChange={(e) => setAbsenceDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900"
            />
            <input
              type="text"
              value={absenceReason}
              onChange={(e) => setAbsenceReason(e.target.value)}
              placeholder={pick('السبب أو الملاحظة...', 'Motif ou note...')}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <CalendarX2 className="h-4 w-4 text-amber-600" />
              {pick('تسجيل الغياب', 'Enregistrer l’absence')}
            </button>
          </form>
        </div>

        {/* Lists column */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                {pick('قائمة الأساتذة', 'Liste des enseignants')} (
                <span className="font-mono tabular-nums">{teachers.length}</span>)
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={pick('بحث بالاسم أو المادة...', 'Rechercher...')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pe-3 ps-9 text-sm text-slate-900 focus:bg-white"
                />
              </div>
            </div>

            {filteredTeachers.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                {pick('لا يوجد أساتذة مطابقون للبحث.', 'Aucun enseignant trouvé.')}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start">{pick('الأستاذ', 'Enseignant')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('المادة', 'Matière')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('الأقسام المسندة', 'Classes')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('الاتصال', 'Contact')}</th>
                      <th className="px-3 py-2.5 text-end">{pick('إجراء', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTeachers.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-semibold text-slate-900">{t.name}</td>
                        <td className="px-3 py-2.5 text-xs font-semibold text-[#1f4478] whitespace-nowrap">
                          {formatSubject(t.subject, lang)}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {t.assignedClasses.length > 0 ? t.assignedClasses.join(' · ') : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          <p className="font-mono tabular-nums" dir="ltr">
                            {t.phone}
                          </p>
                          <p className="text-slate-400" dir="ltr">
                            {t.email}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(t)}
                              aria-label={pick('تعديل', 'Modifier')}
                              className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1f4478]"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                confirm({
                                  title: pick('حذف الأستاذ', 'Supprimer l’enseignant'),
                                  message: pick(
                                    `هل تريد حذف الأستاذ ${t.name}؟ سيتم أيضًا حذف حصصه من الجدول الدراسي.`,
                                    `Supprimer ${t.name} ? Ses séances seront retirées de l’emploi du temps.`
                                  ),
                                  confirmLabel: pick('حذف', 'Supprimer'),
                                  danger: true,
                                  onConfirm: () => {
                                    onDeleteTeacher(t.id);
                                    notify(pick('تم حذف الأستاذ.', 'Enseignant supprimé.'), 'info');
                                  },
                                })
                              }
                              aria-label={pick('حذف', 'Supprimer')}
                              className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">
              {pick('سجل غيابات الأساتذة', 'Absences enregistrées')} (
              <span className="font-mono tabular-nums">{absences.length}</span>)
            </h2>
            {absences.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                {pick('لا توجد غيابات مسجلة.', 'Aucune absence enregistrée.')}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {absences
                  .slice()
                  .reverse()
                  .map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {a.teacherName} ·{' '}
                          <span className="text-slate-500">{formatSubject(a.subject, lang)}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono tabular-nums">{a.date}</span> · {a.reason}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteAbsence(a.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
