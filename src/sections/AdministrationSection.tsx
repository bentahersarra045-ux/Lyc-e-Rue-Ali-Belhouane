import { useRef, useState, useMemo } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Upload,
  Printer,
  RotateCcw,
  DoorOpen,
  ShieldCheck,
  Database,
  ClipboardList,
  Trash2,
  FileText,
  History,
  Save,
  ShieldAlert,
  FileSpreadsheet,
  HardDrive,
  RefreshCw,
} from 'lucide-react';
import type {
  RoomInteriorId,
  StaffMember,
  Student,
  Teacher,
  SchoolRoom,
  SchoolClass,
  AttendanceRecord,
  SectionId,
  DisciplineRecord,
  ToastMessage,
} from '../types/school';
import type { AuthSession, PublicUser } from '../types/auth';
import type { BackupSnapshot } from '../utils/schoolDb';
import type { CsvExportKind } from '../utils/csvExport';
import {
  DIRECTOR_NAME,
  DIRECTOR_NAME_FR,
  SCHOOL_CLASSES,
  SCHOOL_NAME,
  SCHOOL_NAME_FR,
  STAFF_ROLE_GROUPS,
  getStaffRoleGroup,
  getTodayISO,
} from '../data/constants';
import { INITIAL_MISSIONS } from '../data/worldData';
import { formatRole, formatZone, useI18n } from '../i18n/translations';
import { TunisianFlag } from '../components/TunisianFlag';
import { UserManagementPanel } from '../components/UserManagementPanel';
import { PlayerStatsPanel } from '../components/PlayerStatsPanel';
import { PWAInstallButton } from '../components/PWAInstallButton';
import type { SyncCenterTab } from '../components/OfflineIndicator';

interface AdministrationSectionProps {
  students: Student[];
  teachers: Teacher[];
  staff: StaffMember[];
  rooms: SchoolRoom[];
  classes?: SchoolClass[];
  attendance: AttendanceRecord[];
  completedMissions: string[];
  onToggleMission: (id: string) => void;
  disciplineRecords: DisciplineRecord[];
  onAddDiscipline: (rec: Omit<DisciplineRecord, 'id' | 'date' | 'time'>) => void;
  onDeleteDiscipline: (id: number) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetData: () => void;
  onEnter3DRoom: (roomId: RoomInteriorId) => void;
  onNavigate: (section: SectionId) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  session: AuthSession;
  users: PublicUser[];
  onRefreshUsers: () => Promise<void>;
  onUpgradeDemoSession: (user: PublicUser) => void;
  canManageUsers: boolean;
  canCreateBackup: boolean;
  canRestoreOrReset: boolean;
  canEditDiscipline: boolean;
  canExportData: boolean;
  storageBackend: 'indexeddb' | 'localstorage';
  storagePersisted: boolean;
  lastSavedAt: string | null;
  backups: BackupSnapshot[];
  onCreateBackup: (label?: string) => Promise<void>;
  onRestoreBackup: (id: string) => void;
  onDeleteBackup: (id: string) => Promise<void>;
  onExportCsvKind: (kind: CsvExportKind) => void;
  pendingSyncCount?: number;
  openConflictsCount?: number;
  auditLogCount?: number;
  lastSyncedAt?: string | null;
  onOpenSyncCenter?: (tab?: SyncCenterTab) => void;
  onAudit?: (
    summaryAr: string,
    summaryFr: string,
    action: 'role' | 'create' | 'delete' | 'update'
  ) => void;
  onAccountCreated?: (user: PublicUser) => void;
  statsRefreshTrigger?: number;
}

const DISCIPLINE_TYPE_FR: Record<DisciplineRecord['type'], string> = {
  'غياب': 'Absence',
  'تأخر': 'Retard',
  'مخالفة': 'Infraction scolaire',
};

export function AdministrationSection({
  students,
  teachers,
  staff,
  rooms,
  classes,
  attendance,
  completedMissions,
  onToggleMission,
  disciplineRecords,
  onAddDiscipline,
  onDeleteDiscipline,
  onExportJson,
  onImportJson,
  onResetData,
  onEnter3DRoom,
  onNavigate,
  notify,
  session,
  users,
  onRefreshUsers,
  onUpgradeDemoSession,
  canManageUsers,
  canCreateBackup,
  canRestoreOrReset,
  canEditDiscipline,
  canExportData,
  storageBackend,
  storagePersisted,
  lastSavedAt,
  backups,
  onCreateBackup,
  onRestoreBackup,
  onDeleteBackup,
  onExportCsvKind,
  pendingSyncCount = 0,
  openConflictsCount = 0,
  auditLogCount = 0,
  lastSyncedAt = null,
  onOpenSyncCenter,
  onAudit,
  onAccountCreated,
  statsRefreshTrigger = 0,
}: AdministrationSectionProps) {
  const { lang, pick } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const today = getTodayISO();
  const activeClasses = classes && classes.length > 0 ? classes : SCHOOL_CLASSES;

  // Stage 12 — Discipline state
  const [discStudent, setDiscStudent] = useState('');
  const [discClass, setDiscClass] = useState('');
  const [discType, setDiscType] = useState<DisciplineRecord['type']>('غياب');
  const [discDetails, setDiscDetails] = useState('');
  const [reportGenerated, setReportGenerated] = useState(false);
  const [printTarget, setPrintTarget] = useState<'overview' | 'discipline'>('overview');

  const todayAtt = attendance.filter((r) => r.date === today);
  const presentToday = todayAtt.filter((r) => r.status === 'حاضر' || r.status === 'متأخر').length;
  const attRate = todayAtt.length > 0 ? Math.round((presentToday / todayAtt.length) * 100) : 0;
  const presentStaff = staff.filter((s) => s.present).length;
  const doneCount = INITIAL_MISSIONS.filter((m) => completedMissions.includes(m.id)).length;
  const missionPct = Math.round((doneCount / INITIAL_MISSIONS.length) * 100);

  const discStats = useMemo(() => {
    let absences = 0;
    let lates = 0;
    let infractions = 0;
    for (const r of disciplineRecords) {
      if (r.type === 'غياب') absences++;
      else if (r.type === 'تأخر') lates++;
      else infractions++;
    }
    return { total: disciplineRecords.length, absences, lates, infractions };
  }, [disciplineRecords]);

  const handleDiscStudentChange = (value: string) => {
    setDiscStudent(value);
    const match = students.find((s) => s.name === value.trim());
    if (match) setDiscClass(match.className);
  };

  const handleAddDiscipline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditDiscipline) {
      notify(pick('ليس لديك صلاحية تسجيل حالات الانضباط.', 'Action non autorisée.'), 'warning');
      return;
    }
    const trimmedName = discStudent.trim();
    if (!trimmedName || !discClass) {
      notify(
        pick('يرجى إدخال اسم التلميذ واختيار القسم.', 'Veuillez saisir l’élève et choisir la classe.'),
        'warning'
      );
      return;
    }
    onAddDiscipline({
      studentName: trimmedName,
      className: discClass,
      type: discType,
      details: discDetails.trim() || pick('دون ملاحظات إضافية', 'Aucune observation supplémentaire'),
    });
    setDiscStudent('');
    setDiscDetails('');
    notify(pick('تم تسجيل الحالة في سجل الانضباط.', 'Cas enregistré dans le registre.'), 'success');
  };

  const triggerPrint = (target: 'overview' | 'discipline') => {
    if (target === 'discipline') setReportGenerated(true);
    setPrintTarget(target);
    window.setTimeout(() => window.print(), 60);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('الإدارة والانضباط والتقارير', 'Administration, discipline & rapports')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'لوحة السيد المدير، سجل الانضباط المدرسي، التقرير اليومي للمدير، المهام اليومية والنسخ الاحتياطي.',
              'Tableau de la direction, registre de discipline, rapport quotidien, missions et sauvegarde.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEnter3DRoom('director_office')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <DoorOpen className="h-4 w-4 text-[#0f223d]" />
            {pick('دخول مكتب المدير 3D', 'Bureau du directeur 3D')}
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('overview')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163158] whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4" />
            {pick('طباعة التقرير الشامل', 'Imprimer le bilan')}
          </button>
        </div>
      </div>

      {/* Director printable overview */}
      <div
        className={`${
          printTarget === 'overview' ? 'print-only-sheet' : 'no-print'
        } rounded-xl border border-slate-200 bg-white p-6`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-4">
            <TunisianFlag className="h-11 w-16 shrink-0 rounded border border-slate-200" />
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {pick(
                  'الجمهورية التونسية · وزارة التربية · المندوبية الجهوية بنابل',
                  'République Tunisienne · Ministère de l’Éducation · CRE Nabeul'
                )}
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-[#0f223d]">
                {pick(SCHOOL_NAME, SCHOOL_NAME_FR)}
              </h2>
              <p className="text-sm font-medium text-slate-700">
                {pick(`مدير المعهد: ${DIRECTOR_NAME}`, `Directeur : ${DIRECTOR_NAME_FR}`)}
              </p>
            </div>
          </div>
          <div className="text-end text-xs text-slate-500 tabular-nums">
            <p>
              {pick('التاريخ', 'Date')}: {today}
            </p>
            <p className="mt-0.5">
              {pick('السنة الدراسية: 2026 / 2027', 'Année scolaire : 2026 / 2027')}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <p className="text-xs text-slate-500">{pick('التلاميذ المسجلون', 'Élèves inscrits')}</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {students.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{pick('الأقسام', 'Classes')}</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {activeClasses.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{pick('الأساتذة', 'Enseignants')}</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {teachers.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{pick('القيمون والإداريون', 'Surveillants')}</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {presentStaff}/{staff.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{pick('القاعات والمخابر', 'Salles & labos')}</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {rooms.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{pick('مواظبة اليوم', 'Présence du jour')}</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
              {attRate}%
            </p>
          </div>
        </div>
      </div>

      {/* Stage 12 — Discipline Log & Daily Director Report */}
      <section className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[#0f223d]" />
            <h2 className="text-lg font-bold text-slate-900">
              {pick('الإدارة والانضباط المدرسي', 'Discipline scolaire & suivi')}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setReportGenerated(true);
                notify(pick('تم إنشاء التقرير اليومي للمدير.', 'Rapport quotidien généré.'), 'info');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5 text-[#0f223d]" />
              {pick('إنشاء التقرير', 'Générer le rapport')}
            </button>
            <button
              type="button"
              onClick={() => triggerPrint('discipline')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-3.5 py-2 text-xs font-bold text-[#0b192c] hover:bg-[#d8a73e] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              {pick('طباعة التقرير', 'Imprimer le rapport')}
            </button>
          </div>
        </div>

        {/* Discipline KPI Strip */}
        <div className="no-print grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
          <div className="bg-white p-4">
            <p className="text-xs text-slate-500">{pick('إجمالي الحالات', 'Total cas')}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
              {discStats.total}
            </p>
          </div>
          <div className="bg-white p-4">
            <p className="text-xs text-slate-500">{pick('الغيابات', 'Absences')}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-rose-600 tabular-nums">
              {discStats.absences}
            </p>
          </div>
          <div className="bg-white p-4">
            <p className="text-xs text-slate-500">{pick('التأخرات', 'Retards')}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
              {discStats.lates}
            </p>
          </div>
          <div className="bg-white p-4">
            <p className="text-xs text-slate-500">{pick('المخالفات المدرسية', 'Infractions')}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {discStats.infractions}
            </p>
          </div>
        </div>

        <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Add Discipline Record Form */}
          <form
            onSubmit={handleAddDiscipline}
            className="self-start space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              {pick('تسجيل حالة تلميذ', 'Enregistrer un cas élève')}
            </h3>
            <div>
              <label htmlFor="disc-student" className="block text-xs font-medium text-slate-600">
                {pick('اسم التلميذ', 'Nom de l’élève')}
              </label>
              <input
                id="disc-student"
                type="text"
                list="disc-students-list"
                value={discStudent}
                onChange={(e) => handleDiscStudentChange(e.target.value)}
                placeholder={pick('ابحث أو اكتب اسم التلميذ', 'Choisir ou saisir un élève')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
              <datalist id="disc-students-list">
                {students.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.className}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="disc-class" className="block text-xs font-medium text-slate-600">
                {pick('القسم', 'Classe')}
              </label>
              <select
                id="disc-class"
                value={discClass}
                onChange={(e) => setDiscClass(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              >
                <option value="">{pick('اختر القسم', 'Choisir la classe')}</option>
                {activeClasses.map((c) => (
                  <option key={c.id} value={c.name}>
                    {lang === 'fr' ? `${c.nameFr} (${c.id})` : `${c.name} (${c.id})`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="disc-type" className="block text-xs font-medium text-slate-600">
                {pick('نوع الحالة', 'Type de cas')}
              </label>
              <select
                id="disc-type"
                value={discType}
                onChange={(e) => setDiscType(e.target.value as DisciplineRecord['type'])}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              >
                <option value="غياب">{pick('غياب', 'Absence')}</option>
                <option value="تأخر">{pick('تأخر', 'Retard')}</option>
                <option value="مخالفة">{pick('مخالفة مدرسية', 'Infraction scolaire')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="disc-details" className="block text-xs font-medium text-slate-600">
                {pick('تفاصيل الحالة', 'Détails')}
              </label>
              <textarea
                id="disc-details"
                rows={3}
                value={discDetails}
                onChange={(e) => setDiscDetails(e.target.value)}
                placeholder={pick('تفاصيل الحالة والإجراء المتخذ...', 'Détails et mesure prise...')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={!canEditDiscipline}
              className="w-full rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {canEditDiscipline
                ? pick('تسجيل الحالة', 'Enregistrer le cas')
                : pick('للقراءة فقط', 'Lecture seule')}
            </button>
          </form>

          {/* Discipline Records List */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <h3 className="text-base font-bold text-slate-900">
              {pick('سجل الانضباط', 'Registre de discipline')} (
              <span className="font-mono tabular-nums">{disciplineRecords.length}</span>)
            </h3>
            {disciplineRecords.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                {pick('لا توجد حالات مسجلة في سجل الانضباط بعد.', 'Aucun cas enregistré pour le moment.')}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {disciplineRecords
                  .slice()
                  .reverse()
                  .map((r) => {
                    const tone =
                      r.type === 'غياب'
                        ? 'text-rose-600'
                        : r.type === 'تأخر'
                        ? 'text-amber-600'
                        : 'text-[#0f223d]';
                    return (
                      <li key={r.id} className="flex items-start justify-between gap-3 py-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {r.studentName} ·{' '}
                            <span className="font-normal text-slate-600">{r.className}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            <span className={`font-semibold ${tone}`}>
                              {lang === 'fr' ? DISCIPLINE_TYPE_FR[r.type] : r.type}
                            </span>{' '}
                            · {r.details}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                            {r.date} · {r.time}
                          </p>
                        </div>
                        {canEditDiscipline && (
                          <button
                            type="button"
                            onClick={() => onDeleteDiscipline(r.id)}
                            aria-label={pick('حذف الحالة', 'Supprimer')}
                            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </li>
                    );
                  })}
              </ul>
            )}
          </div>
        </div>

        {/* Printable Daily Director Discipline Report */}
        {reportGenerated && (
          <div
            className={`${
              printTarget === 'discipline' ? 'print-only-sheet' : 'no-print'
            } rounded-xl border border-slate-200 bg-white p-6`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <TunisianFlag className="h-10 w-14 shrink-0 rounded border border-slate-200" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    {pick(
                      'الجمهورية التونسية · وزارة التربية · المندوبية الجهوية بنابل',
                      'République Tunisienne · Ministère de l’Éducation · CRE Nabeul'
                    )}
                  </p>
                  <h3 className="text-base font-bold text-[#0f223d]">
                    {pick('التقرير اليومي للمدير — الانضباط المدرسي', 'Rapport quotidien du directeur — Discipline')}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {pick(SCHOOL_NAME, SCHOOL_NAME_FR)} · {pick(DIRECTOR_NAME, DIRECTOR_NAME_FR)}
                  </p>
                </div>
              </div>
              <p className="font-mono text-xs text-slate-500 tabular-nums">{today}</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">{pick('إجمالي الحالات', 'Total')}</p>
                <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">{discStats.total}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{pick('الغيابات', 'Absences')}</p>
                <p className="font-mono text-lg font-bold text-rose-600 tabular-nums">{discStats.absences}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{pick('التأخرات', 'Retards')}</p>
                <p className="font-mono text-lg font-bold text-amber-600 tabular-nums">{discStats.lates}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{pick('المخالفات', 'Infractions')}</p>
                <p className="font-mono text-lg font-bold text-[#0f223d] tabular-nums">{discStats.infractions}</p>
              </div>
            </div>

            {disciplineRecords.length === 0 ? (
              <p className="mt-5 text-sm text-slate-600">
                {pick('لم تُسجل أي حالة انضباط في هذا التقرير.', 'Aucun incident enregistré dans ce rapport.')}
              </p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2 text-start">{pick('التلميذ', 'Élève')}</th>
                      <th className="px-3 py-2 text-start">{pick('القسم', 'Classe')}</th>
                      <th className="px-3 py-2 text-start">{pick('النوع', 'Type')}</th>
                      <th className="px-3 py-2 text-start">{pick('التفاصيل', 'Détails')}</th>
                      <th className="px-3 py-2 text-end">{pick('التاريخ', 'Date')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {disciplineRecords.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-semibold text-slate-900">{r.studentName}</td>
                        <td className="px-3 py-2 text-slate-700">{r.className}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800">
                          {lang === 'fr' ? DISCIPLINE_TYPE_FR[r.type] : r.type}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{r.details}</td>
                        <td className="px-3 py-2 text-end font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {r.date} {r.time}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-8 flex items-end justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
              <span>{pick('ختم وإمضاء القيم العام', 'Visa du surveillant général')}</span>
              <span className="font-semibold text-slate-900">
                {pick(`مدير المعهد: ${DIRECTOR_NAME}`, `Le Directeur : ${DIRECTOR_NAME_FR}`)}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Grid: Missions checklist + Admin Staff */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pick('مهام الإدارة والمحاكاة اليومية', 'Missions quotidiennes de gestion')}
              </h2>
              <p className="text-xs text-slate-500">
                {pick(
                  'تُنجز تلقائيًا عند التفاعل مع الشخصيات داخل العالم ثلاثي الأبعاد أو يدويًا.',
                  'Validées automatiquement dans le campus 3D ou manuellement.'
                )}
              </p>
            </div>
            <span className="font-mono text-sm font-bold text-[#0f223d] tabular-nums">
              {doneCount}/{INITIAL_MISSIONS.length}
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#c8962e] transition-all"
              style={{ width: `${missionPct}%` }}
            />
          </div>
          <ul className="mt-4 divide-y divide-slate-100">
            {INITIAL_MISSIONS.map((m) => {
              const done = completedMissions.includes(m.id);
              return (
                <li key={m.id} className="py-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleMission(m.id)}
                    className="flex w-full items-start gap-3 text-start hover:opacity-85"
                  >
                    {done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          done ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {pick(m.titleAr, m.titleFr)}
                      </p>
                      <p className="text-xs text-slate-500">{pick(m.hintAr, m.hintFr)}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0f223d]" />
              <h2 className="text-base font-bold text-slate-900">
                {pick('الإطار الإداري والقيّمين', 'Personnel administratif & surveillance')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('staff')}
              className="text-xs font-semibold text-[#1f4478] hover:underline"
            >
              {pick('إدارة القيمين والإدارة', 'Gérer l’équipe')}
            </button>
          </div>
          <div className="mt-4 max-h-[420px] space-y-4 overflow-y-auto pe-1">
            {STAFF_ROLE_GROUPS.map((group) => {
              const members = staff.filter((member) => getStaffRoleGroup(member.role).id === group.id);
              if (members.length === 0) return null;
              return (
                <div key={group.id}>
                  <p className="border-b border-slate-200 pb-1 text-[11px] font-bold text-[#0f223d]">
                    {pick(group.labelAr, group.labelFr)}{' '}
                    <span className="font-mono font-normal tabular-nums text-slate-500">
                      ({members.length})
                    </span>
                  </p>
                  <div className="divide-y divide-slate-100">
                    {members.map((member) => (
                      <div key={member.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{member.name}</p>
                          <p className="truncate text-xs text-slate-500">
                            {formatRole(member.role, lang)}
                            {member.zone !== member.role && ` · ${formatZone(member.zone, lang)}`}
                          </p>
                        </div>
                        <div className="shrink-0 text-end">
                          <p
                            className={`text-xs font-semibold ${
                              member.present ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {member.present ? pick('مباشر', 'Présent') : pick('غائب', 'Absent')}
                          </p>
                          {member.phone && (
                            <p className="font-mono text-xs text-slate-500" dir="ltr">
                              {member.phone}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* User Accounts & Permissions */}
      <UserManagementPanel
        session={session}
        users={users}
        classes={activeClasses}
        onRefreshUsers={onRefreshUsers}
        onUpgradeDemoSession={onUpgradeDemoSession}
        onAudit={onAudit}
        canManageUsers={canManageUsers}
        onAccountCreated={onAccountCreated}
        notify={notify}
      />

      {/* Cross-device Player, Account & Phone-Type Statistics */}
      {canManageUsers && (
        <PlayerStatsPanel onNotify={notify} refreshTrigger={statsRefreshTrigger} />
      )}

      {/* Sync Center, Conflicts & Audit Log summary */}
      {onOpenSyncCenter && (
        <div className="no-print rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-[#0f223d] p-2.5 text-[#f0c254]">
                <RefreshCw className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {pick('مركز المزامنة والتعارضات وسجل التدقيق', 'Synchronisation, conflits & audit')}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {pick(
                    'متابعة قائمة الانتظار دون إنترنت، تبادل حزم المزامنة الذكية (.sync.json) بين جهازين، ومراجعة سجل التدقيق.',
                    'Suivi de la file hors ligne, échange de paquets .sync.json entre appareils et journal d’audit.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenSyncCenter('queue')}
                className="rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163158]"
              >
                {pick('فتح مركز المزامنة', 'Ouvrir le centre')}
              </button>
              <button
                type="button"
                onClick={() => onOpenSyncCenter('audit')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                {pick('سجل التدقيق', 'Journal d’audit')}
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => onOpenSyncCenter('queue')}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-start hover:bg-slate-100"
            >
              <p className="text-[11px] font-medium text-slate-500">
                {pick('في انتظار المزامنة', 'En attente')}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700">
                {pendingSyncCount}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onOpenSyncCenter('conflicts')}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-start hover:bg-slate-100"
            >
              <p className="text-[11px] font-medium text-slate-500">
                {pick('تعارضات مفتوحة', 'Conflits ouverts')}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-rose-700">
                {openConflictsCount}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onOpenSyncCenter('audit')}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-start hover:bg-slate-100"
            >
              <p className="text-[11px] font-medium text-slate-500">
                {pick('عمليات التدقيق', 'Entrées d’audit')}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0f223d]">
                {auditLogCount}
              </p>
            </button>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-500">
                {pick('آخر مزامنة', 'Dernière synchro')}
              </p>
              <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-800" dir="ltr">
                {lastSyncedAt
                  ? new Date(lastSyncedAt).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                  : pick('لم تتم بعد', 'Jamais')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Data Backup, CSV Exports & Persistence */}
      <div className="no-print space-y-5 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-slate-100 p-2.5 text-[#0f223d]">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pick('قاعدة البيانات المحلية والنسخ الاحتياطي', 'Base de données locale & sauvegardes')}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <HardDrive className="h-3.5 w-3.5" />
                  {storageBackend === 'indexeddb'
                    ? pick('IndexedDB محلي دائم', 'IndexedDB local persistant')
                    : pick('تخزين محلي بديل (localStorage)', 'Stockage local (localStorage)')}
                </span>
                <span>
                  {storagePersisted
                    ? pick('الحماية من المسح التلقائي: مفعّلة', 'Stockage protégé : actif')
                    : pick('الحفظ التلقائي: مفعّل', 'Enregistrement auto : actif')}
                </span>
                {lastSavedAt && (
                  <span className="font-mono text-slate-500 tabular-nums" dir="ltr">
                    {pick('آخر حفظ:', 'Dernier :')} {lastSavedAt}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton variant="card" />
          </div>
        </div>

        {/* Privacy & Cross-device notice */}
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            {pick(
              'ملاحظة هامة: تُحفظ جميع السجلات والحسابات محليًا في IndexedDB على هذا الجهاز (نظرًا لعدم تفعيل قاعدة البيانات السحابية Firebase). للمزامنة الذكية ودمج التعديلات بين هاتفين أو حاسوبين دون مسح السجلات الجديدة، استعمل حزمة المزامنة (.sync.json) من مركز المزامنة أعلاه، أو تصدير/استيراد JSON أدناه للنسخ الاحتياطي الكامل. ويمكنك طلب تفعيل Firebase لاحقًا للمزامنة السحابية التلقائية عبر الإنترنت. يُرجى عدم إدخال بيانات تلاميذ حقيقية قبل ترخيص المؤسسة.',
              'Important : les données sont enregistrées localement dans IndexedDB (Firebase non activé). Pour fusionner les modifications entre deux appareils, utilisez le paquet .sync.json dans le centre de synchronisation ci-dessus, ou JSON complet ci-dessous. Ne saisissez pas de données réelles d’élèves sans autorisation officielle.'
            )}
          </p>
        </div>

        {/* JSON Export / Import / Reset */}
        <div className="flex flex-wrap items-center gap-2">
          {canExportData && (
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163158] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {pick('تصدير نسخة كاملة JSON', 'Exporter JSON complet')}
            </button>
          )}
          {canRestoreOrReset && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                {pick('استيراد نسخة JSON', 'Importer JSON')}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJson(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={onResetData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {pick('إعادة البيانات الافتراضية', 'Réinitialiser')}
              </button>
            </>
          )}
        </div>

        {/* CSV Exports Strip */}
        {canExportData && (
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#0f223d]" />
              {pick('تصدير الجداول بصيغة CSV (متوافق مع Excel)', 'Exports CSV (compatible Excel)')}
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['students', pick('التلاميذ', 'Élèves')],
                  ['teachers', pick('الأساتذة', 'Enseignants')],
                  ['classes', pick('الأقسام', 'Classes')],
                  ['attendance', pick('الحضور والغياب', 'Présences')],
                  ['grades', pick('الأعداد والنتائج', 'Notes')],
                  ['visitors', pick('الزوار والأذون', 'Visiteurs')],
                  ['sanctions', pick('العقوبات', 'Sanctions')],
                  ['correspondence', pick('المراسلات', 'Courriers')],
                ] as [CsvExportKind, string][]
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onExportCsvKind(kind)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
                >
                  <Download className="h-3 w-3 text-[#1f4478]" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Versioned Backup Snapshots */}
        <div className="border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <History className="h-3.5 w-3.5 text-[#0f223d]" />
              {pick(`نقاط الاسترجاع المحلية (${backups.length}/15)`, `Points de restauration (${backups.length}/15)`)}
            </div>
            {canCreateBackup && (
              <button
                type="button"
                disabled={backupBusy}
                onClick={async () => {
                  setBackupBusy(true);
                  try {
                    await onCreateBackup();
                  } finally {
                    setBackupBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f223d]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f223d] hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {backupBusy
                  ? pick('جاري الحفظ...', 'Sauvegarde...')
                  : pick('إنشاء نسخة فورية', 'Créer un instantané')}
              </button>
            )}
          </div>
          {backups.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              {pick(
                'لا توجد نقاط استرجاع محفوظة بعد. اضغط «إنشاء نسخة فورية» لحفظ نسخة داخل قاعدة البيانات.',
                'Aucun instantané enregistré. Cliquez sur « Créer un instantané » pour sauvegarder.'
              )}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/50">
              {backups.map((b) => {
                const kindLabel =
                  b.kind === 'manual'
                    ? pick('يدوية', 'Manuelle')
                    : b.kind === 'pre-restore'
                    ? pick('قبل الاسترجاع', 'Pré-restauration')
                    : pick('تلقائية', 'Automatique');
                const dt = new Date(b.createdAt);
                const formatted = Number.isNaN(dt.getTime())
                  ? b.createdAt
                  : `${dt.toLocaleDateString('fr-FR')} ${dt.toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`;
                return (
                  <li
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {b.label}{' '}
                        <span className="font-normal text-[#1f4478]">({kindLabel})</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        <span className="font-mono tabular-nums" dir="ltr">
                          {formatted}
                        </span>{' '}
                        · {b.createdBy} ·{' '}
                        {pick(
                          `${b.counts.students} تلميذ · ${b.counts.grades} عدد · ${b.counts.attendance} حضور · ${b.counts.visitors} زائر`,
                          `${b.counts.students} élèves · ${b.counts.grades} notes · ${b.counts.attendance} présences`
                        )}
                      </p>
                    </div>
                    {canRestoreOrReset && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRestoreBackup(b.id)}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f223d] hover:bg-slate-100"
                        >
                          {pick('استرجاع', 'Restaurer')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBackup(b.id)}
                          aria-label={pick('حذف النسخة', 'Supprimer')}
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
