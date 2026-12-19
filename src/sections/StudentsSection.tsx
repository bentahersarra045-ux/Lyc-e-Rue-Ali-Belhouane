import { useState, useMemo } from 'react';
import { Search, Trash2, UserPlus, Pencil, Eye, X, CheckCheck, Download } from 'lucide-react';
import type {
  Student,
  SchoolClass,
  AttendanceRecord,
  AttendanceStatus,
  ConfirmOptions,
  ToastMessage,
  SectionId,
} from '../types/school';
import { getTodayISO, SCHOOL_CLASSES } from '../data/constants';
import { formatAttendance, useI18n } from '../i18n/translations';

interface StudentsSectionProps {
  students: Student[];
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onUpdateStudent: (student: Student) => void;
  onDeleteStudent: (id: number) => void;
  attendance: AttendanceRecord[];
  onSetAttendance: (studentId: number, date: string, status: AttendanceStatus) => void;
  onMarkAllPresent: (date: string, studentIds: number[]) => void;
  onNavigate: (section: SectionId) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  confirm: (opts: ConfirmOptions) => void;
  classes?: SchoolClass[];
  canEdit?: boolean;
  onExportCsv?: () => void;
}

const ATTENDANCE_OPTIONS: AttendanceStatus[] = ['حاضر', 'متأخر', 'غائب'];

export function StudentsSection({
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  attendance,
  onSetAttendance,
  onMarkAllPresent,
  onNavigate,
  notify,
  confirm,
  classes,
  canEdit = true,
  onExportCsv,
}: StudentsSectionProps) {
  const { lang, pick } = useI18n();
  const activeClasses = classes && classes.length > 0 ? classes : SCHOOL_CLASSES;
  const [editingId, setEditingId] = useState<number | null>(null);
  const [studentCode, setStudentCode] = useState('');
  const [name, setName] = useState('');
  const [classId, setClassId] = useState(activeClasses[0].id);
  const [dateOfBirth, setDateOfBirth] = useState('2009-01-15');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'مرسم' | 'منقطع'>('مرسم');

  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [activeTab, setActiveTab] = useState<'list' | 'attendance'>('list');

  const attendanceMap = useMemo(() => {
    const map = new Map<number, AttendanceStatus>();
    for (const r of attendance) {
      if (r.date === selectedDate) map.set(r.studentId, r.status);
    }
    return map;
  }, [attendance, selectedDate]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filterClass && s.classId !== filterClass) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.guardianPhone.includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [students, search, filterClass]);

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    for (const s of students) {
      const st = attendanceMap.get(s.id);
      if (st === 'حاضر') present++;
      else if (st === 'متأخر') late++;
      else if (st === 'غائب') absent++;
    }
    return { present, late, absent };
  }, [students, attendanceMap]);

  const resetForm = () => {
    setEditingId(null);
    setStudentCode('');
    setName('');
    setClassId(activeClasses[0].id);
    setDateOfBirth('2009-01-15');
    setGuardianPhone('');
    setEmail('');
    setStatus('مرسم');
  };

  const startEdit = (s: Student) => {
    setEditingId(s.id);
    setStudentCode(s.studentCode);
    setName(s.name);
    setClassId(s.classId);
    setDateOfBirth(s.dateOfBirth);
    setGuardianPhone(s.guardianPhone);
    setEmail(s.email);
    setStatus(s.status);
    setActiveTab('list');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      notify(pick('ليس لديك صلاحية تعديل سجل التلاميذ.', 'Modification non autorisée.'), 'warning');
      return;
    }
    const trimmed = name.trim();
    const cls = activeClasses.find((c) => c.id === classId);
    if (!trimmed || !cls) {
      notify(pick('يرجى إدخال اسم التلميذ واختيار القسم.', 'Veuillez saisir le nom et la classe.'), 'warning');
      return;
    }
    const nextCode =
      studentCode.trim() ||
      `STD-2026-${String(students.length + 1).padStart(3, '0')}`;

    const payload = {
      studentCode: nextCode,
      name: trimmed,
      classId: cls.id,
      className: cls.name,
      dateOfBirth: dateOfBirth || '2009-01-01',
      guardianPhone: guardianPhone.trim() || '—',
      email: email.trim() || '—',
      status,
    };

    if (editingId !== null) {
      onUpdateStudent({ id: editingId, ...payload });
      notify(pick(`تم تحديث بيانات التلميذ ${trimmed}.`, `Fiche de ${trimmed} mise à jour.`), 'success');
    } else {
      onAddStudent(payload);
      notify(pick(`تم تسجيل التلميذ ${trimmed} بنجاح.`, `Élève ${trimmed} ajouté avec succès.`), 'success');
    }
    resetForm();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('إدارة التلاميذ', 'Gestion des élèves')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              `إضافة وتعديل ومعاينة ملفات التلاميذ عبر ${activeClasses.length} قسمًا مع البحث والتصفية ومتابعة الحضور.`,
              `Ajouter, modifier et consulter les dossiers des élèves sur ${activeClasses.length} classes.`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              activeTab === 'list'
                ? 'bg-[#0f223d] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {pick(`سجل التلاميذ (${students.length})`, `Liste (${students.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              activeTab === 'attendance'
                ? 'bg-[#0f223d] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {pick('حضور اليوم', 'Présences du jour')}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('إجمالي التلاميذ', 'Total élèves')}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">{students.length}</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('حاضرون', 'Présents')} ({selectedDate})</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">{counts.present}</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('متأخرون', 'En retard')}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">{counts.late}</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">{pick('غائبون', 'Absents')}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-600 tabular-nums">{counts.absent}</p>
        </div>
      </div>

      {activeTab === 'list' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Add / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="self-start space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId !== null
                  ? pick('تعديل بيانات التلميذ', 'Modifier un élève')
                  : pick('إضافة تلميذ جديد', 'Nouvel élève')}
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
              <label htmlFor="st-code" className="block text-xs font-medium text-slate-600">
                {pick('المعرف الوحيد للتلميذ (اختياري)', 'ID Élève (optionnel)')}
              </label>
              <input
                id="st-code"
                type="text"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="STD-2026-013"
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="st-name" className="block text-xs font-medium text-slate-600">
                {pick('الاسم واللقب', 'Nom complet')}
              </label>
              <input
                id="st-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={pick('مثال: رامي العرفاوي', 'Ex : Rami Arfaoui')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="st-class" className="block text-xs font-medium text-slate-600">
                {pick(`القسم (${activeClasses.length} قسمًا)`, `Classe (${activeClasses.length} classes)`)}
              </label>
              <select
                id="st-class"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              >
                {activeClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'fr' ? `${c.nameFr} — ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="st-dob" className="block text-xs font-medium text-slate-600">
                  {pick('تاريخ الولادة', 'Date de naissance')}
                </label>
                <input
                  id="st-dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="st-status" className="block text-xs font-medium text-slate-600">
                  {pick('الوضعية', 'Statut')}
                </label>
                <select
                  id="st-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'مرسم' | 'منقطع')}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:bg-white"
                >
                  <option value="مرسم">{pick('مرسم', 'Inscrit')}</option>
                  <option value="منقطع">{pick('منقطع', 'Sorti')}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="st-phone" className="block text-xs font-medium text-slate-600">
                {pick('هاتف الولي', 'Téléphone parent')}
              </label>
              <input
                id="st-phone"
                type="text"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                placeholder="22 000 000"
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="st-email" className="block text-xs font-medium text-slate-600">
                {pick('البريد الإلكتروني', 'Email')}
              </label>
              <input
                id="st-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="eleve@exemple.tn"
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={!canEdit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {!canEdit
                ? pick('للقراءة فقط حسب صلاحيتك', 'Lecture seule')
                : editingId !== null
                ? pick('حفظ التعديلات', 'Enregistrer')
                : pick('تسجيل التلميذ', 'Ajouter l’élève')}
            </button>
          </form>

          {/* Roster Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={pick('بحث بالاسم أو المعرف أو القسم...', 'Rechercher nom, ID, classe...')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pe-3 ps-9 text-sm text-slate-900 focus:bg-white"
                />
              </div>
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
              >
                <option value="">{pick('كل الأقسام', 'Toutes les classes')}</option>
                {activeClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'fr' ? c.nameFr : c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 overflow-x-auto">
              {filteredStudents.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  {pick('لا توجد نتائج مطابقة.', 'Aucun élève trouvé.')}
                </p>
              ) : (
                <table className="w-full text-start text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start">{pick('المعرف', 'ID')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('التلميذ', 'Élève')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('القسم', 'Classe')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('الهاتف', 'Téléphone')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('الحضور', 'Présence')}</th>
                      <th className="px-3 py-2.5 text-end">{pick('إجراءات', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((s) => {
                      const st = attendanceMap.get(s.id) ?? 'غير مسجل';
                      const tone =
                        st === 'حاضر'
                          ? 'text-emerald-700'
                          : st === 'متأخر'
                          ? 'text-amber-600'
                          : st === 'غائب'
                          ? 'text-rose-600'
                          : 'text-slate-400';
                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap">
                            {s.studentCode}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900">{s.name}</p>
                            <p className="text-xs text-slate-500 tabular-nums">{s.dateOfBirth}</p>
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-700">{s.className}</td>
                          <td className="px-3 py-2.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap" dir="ltr">
                            {s.guardianPhone}
                          </td>
                          <td className={`px-3 py-2.5 text-xs font-semibold whitespace-nowrap ${tone}`}>
                            {formatAttendance(st, lang)}
                          </td>
                          <td className="px-3 py-2.5 text-end whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setViewingStudent(s)}
                                aria-label={pick('معاينة', 'Voir')}
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              {canEdit && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(s)}
                                    aria-label={pick('تعديل', 'Modifier')}
                                    className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1f4478]"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      confirm({
                                        title: pick('حذف التلميذ', 'Supprimer l’élève'),
                                        message: pick(
                                          `هل تريد حذف التلميذ ${s.name} من السجل؟`,
                                          `Voulez-vous supprimer ${s.name} ?`
                                        ),
                                        confirmLabel: pick('حذف', 'Supprimer'),
                                        danger: true,
                                        onConfirm: () => {
                                          onDeleteStudent(s.id);
                                          notify(pick('تم حذف التلميذ.', 'Élève supprimé.'), 'info');
                                        },
                                      })
                                    }
                                    aria-label={pick('حذف', 'Supprimer')}
                                    className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900"
              />
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="text-xs font-semibold text-[#1f4478] hover:underline"
              >
                {pick('فتح التقرير الشهري الكامل', 'Ouvrir le rapport mensuel')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onMarkAllPresent(
                  selectedDate,
                  filteredStudents.map((s) => s.id)
                );
                notify(pick('تم تسجيل حضور الجميع.', 'Tous marqués présents.'), 'success');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163158]"
            >
              <CheckCheck className="h-4 w-4" />
              {pick('تحديد الكل حاضرًا', 'Tous présents')}
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {filteredStudents.map((s) => {
              const current = attendanceMap.get(s.id);
              return (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-500">
                      {s.studentCode} · {s.className}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5">
                    {ATTENDANCE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => onSetAttendance(s.id, selectedDate, opt)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                          current === opt
                            ? opt === 'حاضر'
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : opt === 'متأخر'
                              ? 'border-amber-500 bg-amber-500 text-white'
                              : 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {formatAttendance(opt, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* View Student Profile Modal */}
      {viewingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setViewingStudent(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0f223d] px-5 py-4 text-white">
              <div>
                <p className="font-mono text-xs text-[#f0c254]">{viewingStudent.studentCode}</p>
                <h3 className="text-base font-bold">{viewingStudent.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="rounded p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-4 p-5 text-sm">
              <div>
                <dt className="text-xs text-slate-500">{pick('القسم', 'Classe')}</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">{viewingStudent.className}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{pick('تاريخ الولادة', 'Naissance')}</dt>
                <dd className="mt-0.5 font-mono text-slate-900 tabular-nums">
                  {viewingStudent.dateOfBirth}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{pick('هاتف الولي', 'Téléphone')}</dt>
                <dd className="mt-0.5 font-mono text-slate-900 tabular-nums" dir="ltr">
                  {viewingStudent.guardianPhone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{pick('الوضعية', 'Statut')}</dt>
                <dd className="mt-0.5 font-semibold text-emerald-700">{viewingStudent.status}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">{pick('البريد الإلكتروني', 'Email')}</dt>
                <dd className="mt-0.5 text-slate-800" dir="ltr">
                  {viewingStudent.email}
                </dd>
              </div>
            </dl>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  startEdit(viewingStudent);
                  setViewingStudent(null);
                }}
                className="rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163158]"
              >
                {pick('تعديل الملف', 'Modifier')}
              </button>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {pick('إغلاق', 'Fermer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
