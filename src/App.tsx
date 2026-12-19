import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  Building2,
  Flag,
  GraduationCap,
  Users,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  DoorOpen,
  FileSpreadsheet,
  BookOpen,
  ShieldCheck,
  Trophy,
  MessageSquareText,
  Landmark,
  Menu,
  X,
  RotateCcw,
  Languages,
  LogOut,
  LogIn,
  UserPlus,
} from 'lucide-react';
import type {
  Language,
  SectionId,
  ControlMode,
  RoomInteriorId,
  RoomStatus,
  SchoolClass,
  Student,
  AttendanceRecord,
  AttendanceStatus,
  Teacher,
  TeacherAbsence,
  StaffMember,
  StaffEvent,
  SchoolRoom,
  ScheduleLesson,
  Exam,
  GradeRecord,
  LibraryBook,
  BookLoan,
  VisitorLog,
  GatePass,
  CeremonyRecord,
  SchoolClub,
  SchoolActivity,
  DisciplineRecord,
  TeacherPresenceEntry,
  TeacherAnnouncement,
  ToastMessage,
  ConfirmOptions,
} from './types/school';
import type {
  AdminDialogue,
  DisciplinarySanction,
  AdminCorrespondence,
  CouncilDecision,
  DialogueMessage,
} from './types/affairs';
import type { AuthSession, PublicUser } from './types/auth';
import { getRoleLabel, getRolePermissions, isSupervisorRole } from './types/auth';
import type {
  AuditAction,
  AuditCategory,
  AuditLogEntry,
  DeviceSyncInfo,
  RecordSyncMeta,
  SyncConflict,
  SyncConnectionState,
  SyncQueueItem,
} from './types/sync';
import { GUARD_ALLOWED_SYNC_KEYS } from './types/sync';
import {
  APP_TITLE_AR,
  APP_TITLE_FR,
  DIRECTOR_NAME,
  DIRECTOR_NAME_FR,
  getTodayISO,
  INITIAL_SCHOOL_ROOMS,
  SCHOOL_CITY,
  SCHOOL_CLASSES,
  SCHOOL_NAME,
  SCHOOL_NAME_FR,
  SCHOOL_SHORT_NAME,
  SCHOOL_SHORT_NAME_FR,
} from './data/constants';
import {
  INITIAL_ACTIVITIES,
  INITIAL_ATTENDANCE,
  INITIAL_BOOKS,
  INITIAL_CEREMONY_HISTORY,
  INITIAL_CLUBS,
  INITIAL_EXAMS,
  INITIAL_GRADES,
  INITIAL_LOANS,
  INITIAL_PASSES,
  INITIAL_SCHEDULE,
  INITIAL_STAFF,
  INITIAL_STAFF_EVENTS,
  INITIAL_STUDENTS,
  INITIAL_TEACHER_ABSENCES,
  INITIAL_TEACHERS,
  INITIAL_VISITORS,
} from './data/seedData';
import {
  INITIAL_CORRESPONDENCE,
  INITIAL_COUNCIL_DECISIONS,
  INITIAL_DIALOGUES,
  INITIAL_SANCTIONS,
} from './data/affairsData';
import { GROUP_LABELS, I18nContext, NAV_LABELS } from './i18n/translations';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  appendAuditEntries,
  deleteBackup,
  kvGetAll,
  kvSet,
  kvSetMany,
  listAuditLog,
  listBackups,
  listConflicts,
  listDevices,
  listRecordMeta,
  listSyncQueue,
  putConflicts,
  putDevices,
  putRecordMeta,
  putSyncQueueItems,
  removeSyncQueueItems,
  requestPersistentStorage,
  saveBackup,
  type BackupSnapshot,
} from './utils/schoolDb';
import {
  applyOperationToCollection,
  buildSyncPackage,
  convertPackageToOperations,
  detectPlatformLabel,
  DEVICE_ID_STORAGE_KEY,
  DEVICE_LABEL_STORAGE_KEY,
  diffCollectionChange,
  downloadJsonFile,
  generateSyncId,
  LAST_SYNC_STORAGE_KEY,
  makeAuditEntry,
  mergeIncomingOperations,
  metaKey,
  openSyncChannel,
  parseSyncPackage,
  threeWayMerge,
  type SyncActorContext,
  type SyncPeerMessage,
} from './utils/syncEngine';
import { clearSession, listUsers, loadStoredSession, saveSession } from './utils/localAuth';
import { flushPlayerAnalyticsOutbox, trackPlayerEvent } from './utils/playerAnalytics';
import { exportToCsv, type CsvExportKind } from './utils/csvExport';
import { ToastContainer } from './components/ToastContainer';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TunisianFlag } from './components/TunisianFlag';
import { AuthGate } from './components/AuthGate';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator, type SyncCenterTab } from './components/OfflineIndicator';
import { SyncStatusBadge } from './components/SyncStatusBadge';
import { SyncCenterPanel } from './components/SyncCenterPanel';
import { HomeSection } from './sections/HomeSection';
import { BuildingSection } from './sections/BuildingSection';
import { StudentsSection } from './sections/StudentsSection';
import { TeachersSection } from './sections/TeachersSection';
import { StaffSection } from './sections/StaffSection';
import { ClassroomsSection } from './sections/ClassroomsSection';
import { ScheduleSection } from './sections/ScheduleSection';
import { AttendanceSection } from './sections/AttendanceSection';
import { ExamsSection } from './sections/ExamsSection';
import { LibrarySection } from './sections/LibrarySection';
import { SecuritySection } from './sections/SecuritySection';
import { CeremonySection } from './sections/CeremonySection';
import { ActivitiesSection } from './sections/ActivitiesSection';
import { AffairsSection } from './sections/AffairsSection';
import { AdministrationSection } from './sections/AdministrationSection';

interface NavItem {
  id: SectionId;
  icon: typeof LayoutDashboard;
  group: 'campus' | 'academics' | 'facilities' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', icon: LayoutDashboard, group: 'campus' },
  { id: 'building', icon: Building2, group: 'campus' },
  { id: 'ceremony', icon: Flag, group: 'campus' },
  { id: 'students', icon: GraduationCap, group: 'academics' },
  { id: 'teachers', icon: Users, group: 'academics' },
  { id: 'staff', icon: Briefcase, group: 'academics' },
  { id: 'schedule', icon: CalendarDays, group: 'academics' },
  { id: 'attendance', icon: ClipboardCheck, group: 'academics' },
  { id: 'exams', icon: FileSpreadsheet, group: 'academics' },
  { id: 'classrooms', icon: DoorOpen, group: 'facilities' },
  { id: 'library', icon: BookOpen, group: 'facilities' },
  { id: 'security', icon: ShieldCheck, group: 'facilities' },
  { id: 'activities', icon: Trophy, group: 'facilities' },
  { id: 'affairs', icon: MessageSquareText, group: 'admin' },
  { id: 'administration', icon: Landmark, group: 'admin' },
];

const GROUP_ORDER: NavItem['group'][] = ['campus', 'academics', 'facilities', 'admin'];

const INITIAL_TEACHER_ANNOUNCEMENTS: TeacherAnnouncement[] = [
  {
    id: 1,
    text: 'اجتماع تنسيقي للأساتذة يوم الخميس على الساعة 12:00 بقاعة الأساتذة حول الأسبوع المغلق (7–12 ديسمبر).',
    date: new Date().toLocaleDateString('fr-FR'),
    time: '08:00',
  },
];

const isLanguage = (v: unknown): v is Language => v === 'ar' || v === 'fr';
const isRecordArray = <T,>(
  v: unknown,
  check: (item: Record<string, unknown>) => boolean
): v is T[] =>
  Array.isArray(v) &&
  v.every(
    (item) =>
      item !== null && typeof item === 'object' && !Array.isArray(item) && check(item as Record<string, unknown>)
  );

// Strict runtime validators for IndexedDB hydration, legacy localStorage migration, and JSON imports
const isClasses = (v: unknown): v is SchoolClass[] =>
  isRecordArray(v, (x) => typeof x.id === 'string' && typeof x.name === 'string' && typeof x.level === 'string');
const isStudents = (v: unknown): v is Student[] =>
  isRecordArray(v, (x) => typeof x.name === 'string' && typeof x.classId === 'string');
const isAttendance = (v: unknown): v is AttendanceRecord[] =>
  isRecordArray(v, (x) => typeof x.date === 'string' && typeof x.status === 'string');
const isTeachers = (v: unknown): v is Teacher[] =>
  isRecordArray(v, (x) => typeof x.name === 'string' && typeof x.subject === 'string');
const isTeacherAbsences = (v: unknown): v is TeacherAbsence[] =>
  isRecordArray(v, (x) => typeof x.teacherName === 'string' && typeof x.date === 'string');
const isStaff = (v: unknown): v is StaffMember[] =>
  isRecordArray(v, (x) => typeof x.name === 'string' && typeof x.role === 'string');
const isStaffEvents = (v: unknown): v is StaffEvent[] =>
  isRecordArray(v, (x) => typeof x.text === 'string' && typeof x.date === 'string');
const isRooms = (v: unknown): v is SchoolRoom[] =>
  isRecordArray(v, (x) => typeof x.name === 'string' && typeof x.category === 'string');
const isSchedule = (v: unknown): v is ScheduleLesson[] =>
  isRecordArray(v, (x) => typeof x.classId === 'string' && typeof x.day === 'string');
const isExams = (v: unknown): v is Exam[] =>
  isRecordArray(v, (x) => typeof x.subject === 'string' && typeof x.date === 'string');
const isGrades = (v: unknown): v is GradeRecord[] =>
  isRecordArray(v, (x) => typeof x.studentName === 'string');
const isBooks = (v: unknown): v is LibraryBook[] =>
  isRecordArray(v, (x) => typeof x.title === 'string');
const isLoans = (v: unknown): v is BookLoan[] =>
  isRecordArray(v, (x) => typeof x.bookTitle === 'string' && typeof x.studentName === 'string');
const isVisitors = (v: unknown): v is VisitorLog[] =>
  isRecordArray(v, (x) => typeof x.name === 'string');
// Fixed: GatePass uses personName (previously checked studentName which wiped saved passes on reload)
const isPasses = (v: unknown): v is GatePass[] =>
  isRecordArray(v, (x) => typeof x.personName === 'string');
const isCeremonyHistory = (v: unknown): v is CeremonyRecord[] =>
  isRecordArray(v, (x) => typeof x.date === 'string');
const isClubs = (v: unknown): v is SchoolClub[] =>
  isRecordArray(v, (x) => typeof x.name === 'string' && Array.isArray(x.members));
const isActivities = (v: unknown): v is SchoolActivity[] =>
  isRecordArray(v, (x) => typeof x.name === 'string' && typeof x.date === 'string');
const isDialogues = (v: unknown): v is AdminDialogue[] =>
  isRecordArray(v, (x) => typeof x.studentName === 'string' && Array.isArray(x.messages));
const isSanctions = (v: unknown): v is DisciplinarySanction[] =>
  isRecordArray(v, (x) => typeof x.studentName === 'string');
const isCorrespondence = (v: unknown): v is AdminCorrespondence[] =>
  isRecordArray(v, (x) => typeof x.reference === 'string');
const isDecisions = (v: unknown): v is CouncilDecision[] =>
  isRecordArray(v, (x) => typeof x.decisionNumber === 'string');
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');
const isDisciplineRecords = (v: unknown): v is DisciplineRecord[] =>
  isRecordArray(v, (x) => typeof x.studentName === 'string' && typeof x.type === 'string');
const isTeacherPresence = (v: unknown): v is TeacherPresenceEntry[] =>
  isRecordArray(v, (x) => typeof x.teacherName === 'string');
const isTeacherAnnouncements = (v: unknown): v is TeacherAnnouncement[] =>
  isRecordArray(v, (x) => typeof x.text === 'string');

const ALL_DB_KEYS = [
  'school_gate_open',
  'school_classes_v1',
  'school_students_v3',
  'student_attendance_v4',
  'school_teachers_v3',
  'teacher_absences_v2',
  'school_staff_v2',
  'staff_events_v2',
  'school_rooms_v3',
  'school_schedule_v3',
  'school_exams_v3',
  'school_grades_v3',
  'library_books',
  'library_loans',
  'security_visitors',
  'security_passes',
  'ceremony_history',
  'school_clubs',
  'school_activities',
  'admin_dialogues_v3',
  'admin_sanctions',
  'admin_correspondence',
  'council_decisions',
  'school_missions_v2',
  'school_discipline_v1',
  'teachers_room_presence_v1',
  'teachers_room_announcements_v1',
] as const;

function readLegacyLocal<T>(key: string, validate: (v: unknown) => v is T): T | undefined {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return validate(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export default function App() {
  const [lang, setLang] = useLocalStorage<Language>('school_lang_v1', 'ar', isLanguage);
  const [activeSection, setActiveSection] = useState<SectionId>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clockText, setClockText] = useState(() => new Date().toLocaleTimeString('fr-FR'));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmOpts, setConfirmOpts] = useState<ConfirmOptions | null>(null);

  // Storage & auth readiness
  const [dbHydrated, setDbHydrated] = useState(false);
  const [statsRefreshTick, setStatsRefreshTick] = useState(0);
  const lastTrackedPlayRef = useRef<{ mode: '3d' | '2d'; at: number } | null>(null);
  const visitTrackedRef = useRef(false);
  const [authReady, setAuthReady] = useState(false);
  const [storageBackend, setStorageBackend] = useState<'indexeddb' | 'localstorage'>('indexeddb');
  const [storagePersisted, setStoragePersisted] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [backups, setBackups] = useState<BackupSnapshot[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [session, setSession] = useState<AuthSession>({
    userId: 'demo-director',
    username: 'demo',
    displayName: 'وضع اللعب المفتوح',
    role: 'director',
    isDemo: true,
    signedInAt: new Date().toISOString(),
  });

  const isOnline = useOnlineStatus();
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [devices, setDevices] = useState<DeviceSyncInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>('');
  const [deviceLabel, setDeviceLabel] = useState<string>('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncCenterOpen, setSyncCenterOpen] = useState<boolean>(false);
  const [syncCenterTab, setSyncCenterTab] = useState<SyncCenterTab>('queue');

  const lastSavedRef = useRef<Record<string, unknown>>({});
  const pendingAutoBackupRef = useRef(false);
  const lastAutoBackupMsRef = useRef(Date.now());
  const metaMapRef = useRef<Map<string, RecordSyncMeta>>(new Map());
  const isApplyingRemoteRef = useRef<boolean>(false);
  const tabIdRef = useRef<string>(generateSyncId('tab'));
  const syncChannelRef = useRef<{ post: (msg: SyncPeerMessage) => void; close: () => void } | null>(null);
  const syncQueueRef = useRef<SyncQueueItem[]>([]);
  const conflictsRef = useRef<SyncConflict[]>([]);
  const collectionsRef = useRef<Record<string, unknown>>({});
  const prevOnlineRef = useRef<boolean>(isOnline);
  const actorCtxRef = useRef<SyncActorContext>({
    deviceId: '',
    deviceLabel: '',
    actorName: 'وضع اللعب المفتوح',
    actorRole: 'director',
    offline: !isOnline,
  });
  const deviceInfoRef = useRef<DeviceSyncInfo>({
    deviceId: '',
    label: '',
    isCurrent: true,
    lastSeenAt: new Date().toISOString(),
    lastSyncedAt: null,
    online: isOnline,
    pendingCount: 0,
    conflictCount: 0,
    lastActor: 'وضع اللعب المفتوح',
    lastRole: 'director',
    platform: detectPlatformLabel().platform,
  });

  // Pending 3D jump targets
  const [pending3DMode, setPending3DMode] = useState<ControlMode | undefined>(undefined);
  const [pending3DRoom, setPending3DRoom] = useState<RoomInteriorId | null | undefined>(undefined);

  // Persisted school state (backed by IndexedDB via kvGetAll / kvSetMany)
  const [gateOpen, setGateOpen] = useState<boolean>(true);
  const [classes, setClasses] = useState<SchoolClass[]>(SCHOOL_CLASSES);
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [teachers, setTeachers] = useState<Teacher[]>(INITIAL_TEACHERS);
  const [teacherAbsences, setTeacherAbsences] = useState<TeacherAbsence[]>(INITIAL_TEACHER_ABSENCES);
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [staffEvents, setStaffEvents] = useState<StaffEvent[]>(INITIAL_STAFF_EVENTS);
  const [rooms, setRooms] = useState<SchoolRoom[]>(INITIAL_SCHOOL_ROOMS);
  const [schedule, setSchedule] = useState<ScheduleLesson[]>(INITIAL_SCHEDULE);
  const [exams, setExams] = useState<Exam[]>(INITIAL_EXAMS);
  const [grades, setGrades] = useState<GradeRecord[]>(INITIAL_GRADES);
  const [books, setBooks] = useState<LibraryBook[]>(INITIAL_BOOKS);
  const [loans, setLoans] = useState<BookLoan[]>(INITIAL_LOANS);
  const [visitors, setVisitors] = useState<VisitorLog[]>(INITIAL_VISITORS);
  const [passes, setPasses] = useState<GatePass[]>(INITIAL_PASSES);
  const [ceremonyHistory, setCeremonyHistory] = useState<CeremonyRecord[]>(INITIAL_CEREMONY_HISTORY);
  const [clubs, setClubs] = useState<SchoolClub[]>(INITIAL_CLUBS);
  const [activities, setActivities] = useState<SchoolActivity[]>(INITIAL_ACTIVITIES);
  const [dialogues, setDialogues] = useState<AdminDialogue[]>(INITIAL_DIALOGUES);
  const [sanctions, setSanctions] = useState<DisciplinarySanction[]>(INITIAL_SANCTIONS);
  const [correspondence, setCorrespondence] = useState<AdminCorrespondence[]>(INITIAL_CORRESPONDENCE);
  const [decisions, setDecisions] = useState<CouncilDecision[]>(INITIAL_COUNCIL_DECISIONS);
  const [completedMissions, setCompletedMissions] = useState<string[]>([]);
  const [disciplineRecords, setDisciplineRecords] = useState<DisciplineRecord[]>([]);
  const [teacherPresenceLog, setTeacherPresenceLog] = useState<TeacherPresenceEntry[]>([]);
  const [teacherAnnouncements, setTeacherAnnouncements] = useState<TeacherAnnouncement[]>(
    INITIAL_TEACHER_ANNOUNCEMENTS
  );

  // Live ceremony state
  const [ceremonyRunning, setCeremonyRunning] = useState(false);
  const [ceremonyStep, setCeremonyStep] = useState<number>(-1);
  const [flagHeight, setFlagHeight] = useState<number>(1);
  const ceremonyTimersRef = useRef<number[]>([]);

  const pick = useCallback(<T,>(ar: T, fr: T): T => (lang === 'fr' ? fr : ar), [lang]);
  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'));
  }, [setLang]);

  const i18nValue = useMemo(
    () => ({ lang, setLang, toggleLang, pick }),
    [lang, setLang, toggleLang, pick]
  );

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hydrate all 27 collections from IndexedDB (migrating legacy localStorage once) + load auth & backups
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [
        { values, backend },
        persisted,
        loadedBackups,
        loadedUsers,
        loadedQueue,
        loadedMeta,
        loadedConflicts,
        loadedAudit,
        loadedDevices,
      ] = await Promise.all([
        kvGetAll([...ALL_DB_KEYS, DEVICE_ID_STORAGE_KEY, DEVICE_LABEL_STORAGE_KEY, LAST_SYNC_STORAGE_KEY]),
        requestPersistentStorage(),
        listBackups(),
        listUsers(),
        listSyncQueue(),
        listRecordMeta(),
        listConflicts(),
        listAuditLog(),
        listDevices(),
      ]);
      if (cancelled) return;

      const toMigrate: Record<string, unknown> = {};
      const resolve = <T,>(key: string, fallback: T, validate: (v: unknown) => v is T): T => {
        const fromDb = values[key];
        if (fromDb !== undefined && validate(fromDb)) {
          return fromDb;
        }
        const fromLegacy = backend === 'indexeddb' ? readLegacyLocal(key, validate) : undefined;
        if (fromLegacy !== undefined) {
          toMigrate[key] = fromLegacy;
          return fromLegacy;
        }
        return fallback;
      };

      const vGate = resolve('school_gate_open', true, (v): v is boolean => typeof v === 'boolean');
      const vClasses = resolve('school_classes_v1', SCHOOL_CLASSES, isClasses);
      const vStudents = resolve('school_students_v3', INITIAL_STUDENTS, isStudents);
      const vAttendance = resolve('student_attendance_v4', INITIAL_ATTENDANCE, isAttendance);
      const vTeachers = resolve('school_teachers_v3', INITIAL_TEACHERS, isTeachers);
      const vTeacherAbs = resolve('teacher_absences_v2', INITIAL_TEACHER_ABSENCES, isTeacherAbsences);
      const vStaff = resolve('school_staff_v2', INITIAL_STAFF, isStaff);
      const vStaffEvents = resolve('staff_events_v2', INITIAL_STAFF_EVENTS, isStaffEvents);
      const vRooms = resolve('school_rooms_v3', INITIAL_SCHOOL_ROOMS, isRooms);
      const vSchedule = resolve('school_schedule_v3', INITIAL_SCHEDULE, isSchedule);
      const vExams = resolve('school_exams_v3', INITIAL_EXAMS, isExams);
      const vGrades = resolve('school_grades_v3', INITIAL_GRADES, isGrades);
      const vBooks = resolve('library_books', INITIAL_BOOKS, isBooks);
      const vLoans = resolve('library_loans', INITIAL_LOANS, isLoans);
      const vVisitors = resolve('security_visitors', INITIAL_VISITORS, isVisitors);
      const vPasses = resolve('security_passes', INITIAL_PASSES, isPasses);
      const vCeremony = resolve('ceremony_history', INITIAL_CEREMONY_HISTORY, isCeremonyHistory);
      const vClubs = resolve('school_clubs', INITIAL_CLUBS, isClubs);
      const vActivities = resolve('school_activities', INITIAL_ACTIVITIES, isActivities);
      const vDialogues = resolve('admin_dialogues_v3', INITIAL_DIALOGUES, isDialogues);
      const vSanctions = resolve('admin_sanctions', INITIAL_SANCTIONS, isSanctions);
      const vCorrespondence = resolve('admin_correspondence', INITIAL_CORRESPONDENCE, isCorrespondence);
      const vDecisions = resolve('council_decisions', INITIAL_COUNCIL_DECISIONS, isDecisions);
      const vMissions = resolve('school_missions_v2', [] as string[], isStringArray);
      const vDiscipline = resolve('school_discipline_v1', [] as DisciplineRecord[], isDisciplineRecords);
      const vPresence = resolve('teachers_room_presence_v1', [] as TeacherPresenceEntry[], isTeacherPresence);
      const vAnnounce = resolve(
        'teachers_room_announcements_v1',
        INITIAL_TEACHER_ANNOUNCEMENTS,
        isTeacherAnnouncements
      );

      // Snapshot hydrated references so the auto-save effect does not immediately re-write unchanged keys
      lastSavedRef.current = {
        school_gate_open: vGate,
        school_classes_v1: vClasses,
        school_students_v3: vStudents,
        student_attendance_v4: vAttendance,
        school_teachers_v3: vTeachers,
        teacher_absences_v2: vTeacherAbs,
        school_staff_v2: vStaff,
        staff_events_v2: vStaffEvents,
        school_rooms_v3: vRooms,
        school_schedule_v3: vSchedule,
        school_exams_v3: vExams,
        school_grades_v3: vGrades,
        library_books: vBooks,
        library_loans: vLoans,
        security_visitors: vVisitors,
        security_passes: vPasses,
        ceremony_history: vCeremony,
        school_clubs: vClubs,
        school_activities: vActivities,
        admin_dialogues_v3: vDialogues,
        admin_sanctions: vSanctions,
        admin_correspondence: vCorrespondence,
        council_decisions: vDecisions,
        school_missions_v2: vMissions,
        school_discipline_v1: vDiscipline,
        teachers_room_presence_v1: vPresence,
        teachers_room_announcements_v1: vAnnounce,
      };

      if (Object.keys(toMigrate).length > 0) {
        await kvSetMany(toMigrate);
      }

      setGateOpen(vGate);
      setClasses(vClasses);
      setStudents(vStudents);
      setAttendance(vAttendance);
      setTeachers(vTeachers);
      setTeacherAbsences(vTeacherAbs);
      setStaff(vStaff);
      setStaffEvents(vStaffEvents);
      setRooms(vRooms);
      setSchedule(vSchedule);
      setExams(vExams);
      setGrades(vGrades);
      setBooks(vBooks);
      setLoans(vLoans);
      setVisitors(vVisitors);
      setPasses(vPasses);
      setCeremonyHistory(vCeremony);
      setClubs(vClubs);
      setActivities(vActivities);
      setDialogues(vDialogues);
      setSanctions(vSanctions);
      setCorrespondence(vCorrespondence);
      setDecisions(vDecisions);
      setCompletedMissions(vMissions);
      setDisciplineRecords(vDiscipline);
      setTeacherPresenceLog(vPresence);
      setTeacherAnnouncements(vAnnounce);

      setStorageBackend(backend);
      setStoragePersisted(persisted);
      setBackups(loadedBackups);
      setUsers(loadedUsers);

      // Restore saved real session if active; otherwise open directly without blocking
      const stored = loadStoredSession();
      const guestFallback: AuthSession =
        loadedUsers.length === 0
          ? {
              userId: 'demo-director',
              username: 'demo',
              displayName: 'وضع اللعب المفتوح',
              role: 'director',
              isDemo: true,
              signedInAt: new Date().toISOString(),
            }
          : {
              userId: 'guest-player',
              username: 'guest',
              displayName: 'زائر',
              role: 'viewer',
              isDemo: true,
              signedInAt: new Date().toISOString(),
            };

      let activeSession: AuthSession = guestFallback;
      if (stored && !stored.isDemo) {
        const matched = loadedUsers.find((u) => u.id === stored.userId && u.active);
        if (matched) {
          activeSession = {
            userId: matched.id,
            username: matched.username,
            displayName: matched.displayName,
            role: matched.role,
            allowedClasses: matched.allowedClasses,
            isDemo: false,
            signedInAt: stored.signedInAt || new Date().toISOString(),
          };
        } else {
          clearSession();
        }
      }
      setSession(activeSession);

      // Hydrate offline-first sync stores & stable device identity
      const platformInfo = detectPlatformLabel();
      let vDeviceId =
        typeof values[DEVICE_ID_STORAGE_KEY] === 'string' && values[DEVICE_ID_STORAGE_KEY]
          ? String(values[DEVICE_ID_STORAGE_KEY])
          : '';
      if (!vDeviceId) {
        vDeviceId = generateSyncId('dev');
        await kvSet(DEVICE_ID_STORAGE_KEY, vDeviceId);
      }
      let vDeviceLabel =
        typeof values[DEVICE_LABEL_STORAGE_KEY] === 'string' && values[DEVICE_LABEL_STORAGE_KEY]
          ? String(values[DEVICE_LABEL_STORAGE_KEY])
          : '';
      if (!vDeviceLabel) {
        vDeviceLabel = platformInfo.labelAr;
        await kvSet(DEVICE_LABEL_STORAGE_KEY, vDeviceLabel);
      }
      const vLastSynced =
        typeof values[LAST_SYNC_STORAGE_KEY] === 'string'
          ? String(values[LAST_SYNC_STORAGE_KEY])
          : null;

      metaMapRef.current = new Map(loadedMeta.map((m) => [m.key, m]));
      const nowIso = new Date().toISOString();
      const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
      const openConflictCount = loadedConflicts.filter((c) => c.status === 'open').length;
      const selfDevice: DeviceSyncInfo = {
        deviceId: vDeviceId,
        label: vDeviceLabel,
        isCurrent: true,
        lastSeenAt: nowIso,
        lastSyncedAt: vLastSynced,
        online: onlineNow,
        pendingCount: loadedQueue.length,
        conflictCount: openConflictCount,
        lastActor: activeSession.displayName,
        lastRole: activeSession.role,
        platform: platformInfo.platform,
      };
      const mergedDevices = [
        selfDevice,
        ...loadedDevices
          .filter((d) => d.deviceId !== vDeviceId)
          .map((d) => ({ ...d, isCurrent: false })),
      ].sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
      await putDevices([selfDevice]);

      actorCtxRef.current = {
        deviceId: vDeviceId,
        deviceLabel: vDeviceLabel,
        actorName: activeSession.displayName,
        actorRole: activeSession.role,
        offline: !onlineNow,
      };
      deviceInfoRef.current = selfDevice;
      syncQueueRef.current = loadedQueue;
      conflictsRef.current = loadedConflicts;
      collectionsRef.current = { ...lastSavedRef.current };

      setDeviceId(vDeviceId);
      setDeviceLabel(vDeviceLabel);
      setLastSyncedAt(vLastSynced);
      setSyncQueue(loadedQueue);
      setConflicts(loadedConflicts);
      setAuditLog(loadedAudit);
      setDevices(mergedDevices);

      setDbHydrated(true);
      setAuthReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep refs synchronized with latest React state for BroadcastChannel & async sync handlers
  collectionsRef.current = {
    school_gate_open: gateOpen,
    school_classes_v1: classes,
    school_students_v3: students,
    student_attendance_v4: attendance,
    school_teachers_v3: teachers,
    teacher_absences_v2: teacherAbsences,
    school_staff_v2: staff,
    staff_events_v2: staffEvents,
    school_rooms_v3: rooms,
    school_schedule_v3: schedule,
    school_exams_v3: exams,
    school_grades_v3: grades,
    library_books: books,
    library_loans: loans,
    security_visitors: visitors,
    security_passes: passes,
    ceremony_history: ceremonyHistory,
    school_clubs: clubs,
    school_activities: activities,
    admin_dialogues_v3: dialogues,
    admin_sanctions: sanctions,
    admin_correspondence: correspondence,
    council_decisions: decisions,
    school_missions_v2: completedMissions,
    school_discipline_v1: disciplineRecords,
    teachers_room_presence_v1: teacherPresenceLog,
    teachers_room_announcements_v1: teacherAnnouncements,
  };
  syncQueueRef.current = syncQueue;
  conflictsRef.current = conflicts;
  if (deviceId) {
    const platform = detectPlatformLabel().platform;
    actorCtxRef.current = {
      deviceId,
      deviceLabel,
      actorName: session.displayName,
      actorRole: session.role,
      offline: !isOnline,
    };
    deviceInfoRef.current = {
      deviceId,
      label: deviceLabel,
      isCurrent: true,
      lastSeenAt: new Date().toISOString(),
      lastSyncedAt,
      online: isOnline,
      pendingCount: syncQueue.length,
      conflictCount: conflicts.filter((c) => c.status === 'open').length,
      lastActor: session.displayName,
      lastRole: session.role,
      platform,
    };
  }

  const appendAudit = useCallback((entries: AuditLogEntry[]) => {
    if (entries.length === 0) return;
    setAuditLog((prev) => {
      const seen = new Set(prev.map((e) => e.id));
      const fresh = entries.filter((e) => !seen.has(e.id));
      if (fresh.length === 0) return prev;
      return [...fresh, ...prev]
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 800);
    });
    void appendAuditEntries(entries);
  }, []);

  const recordAudit = useCallback(
    (
      category: AuditCategory,
      action: AuditAction,
      summaryAr: string,
      summaryFr: string,
      extra?: { collectionKey?: string; recordId?: string }
    ) => {
      if (!actorCtxRef.current.deviceId) return;
      const entry = makeAuditEntry(
        {
          ...actorCtxRef.current,
          offline: typeof navigator !== 'undefined' ? !navigator.onLine : actorCtxRef.current.offline,
        },
        { category, action, summaryAr, summaryFr, ...extra }
      );
      appendAudit([entry]);
    },
    [appendAudit]
  );

  const upsertDevice = useCallback((dev: DeviceSyncInfo) => {
    if (!dev.deviceId) return;
    setDevices((prev) => {
      const next = [...prev.filter((d) => d.deviceId !== dev.deviceId), dev].sort((a, b) =>
        b.lastSeenAt.localeCompare(a.lastSeenAt)
      );
      return next;
    });
    void putDevices([dev]);
  }, []);

  const applyPatchedCollections = useCallback((patched: Record<string, unknown>) => {
    const accepted: Record<string, unknown> = {};
    const accept = <T,>(
      key: string,
      validate: (v: unknown) => v is T,
      setter: (val: T) => void
    ) => {
      if (!(key in patched)) return;
      const val = patched[key];
      if (validate(val)) {
        accepted[key] = val;
        setter(val);
      }
    };

    isApplyingRemoteRef.current = true;
    accept('school_gate_open', (v): v is boolean => typeof v === 'boolean', setGateOpen);
    accept('school_classes_v1', isClasses, setClasses);
    accept('school_students_v3', isStudents, setStudents);
    accept('student_attendance_v4', isAttendance, setAttendance);
    accept('school_teachers_v3', isTeachers, setTeachers);
    accept('teacher_absences_v2', isTeacherAbsences, setTeacherAbsences);
    accept('school_staff_v2', isStaff, setStaff);
    accept('staff_events_v2', isStaffEvents, setStaffEvents);
    accept('school_rooms_v3', isRooms, setRooms);
    accept('school_schedule_v3', isSchedule, setSchedule);
    accept('school_exams_v3', isExams, setExams);
    accept('school_grades_v3', isGrades, setGrades);
    accept('library_books', isBooks, setBooks);
    accept('library_loans', isLoans, setLoans);
    accept('security_visitors', isVisitors, setVisitors);
    accept('security_passes', isPasses, setPasses);
    accept('ceremony_history', isCeremonyHistory, setCeremonyHistory);
    accept('school_clubs', isClubs, setClubs);
    accept('school_activities', isActivities, setActivities);
    accept('admin_dialogues_v3', isDialogues, setDialogues);
    accept('admin_sanctions', isSanctions, setSanctions);
    accept('admin_correspondence', isCorrespondence, setCorrespondence);
    accept('council_decisions', isDecisions, setDecisions);
    accept('school_missions_v2', isStringArray, setCompletedMissions);
    accept('school_discipline_v1', isDisciplineRecords, setDisciplineRecords);
    accept('teachers_room_presence_v1', isTeacherPresence, setTeacherPresenceLog);
    accept('teachers_room_announcements_v1', isTeacherAnnouncements, setTeacherAnnouncements);

    if (Object.keys(accepted).length === 0) {
      isApplyingRemoteRef.current = false;
      return;
    }
    for (const [k, v] of Object.entries(accepted)) {
      lastSavedRef.current[k] = v;
      collectionsRef.current[k] = v;
    }
    void kvSetMany(accepted).then(() => {
      setLastSavedAt(
        new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    });
  }, []);

  // Auto-save any changed collection to IndexedDB once hydrated, diff records, log audit, queue offline or broadcast online
  useEffect(() => {
    if (!dbHydrated) return;
    const current = { ...collectionsRef.current };

    if (isApplyingRemoteRef.current) {
      isApplyingRemoteRef.current = false;
      for (const [k, v] of Object.entries(current)) {
        lastSavedRef.current[k] = v;
      }
      return;
    }

    const changed: Record<string, unknown> = {};
    const prevValues: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(current)) {
      if (lastSavedRef.current[k] !== v) {
        prevValues[k] = lastSavedRef.current[k];
        lastSavedRef.current[k] = v;
        changed[k] = v;
      }
    }

    if (Object.keys(changed).length === 0) return;
    pendingAutoBackupRef.current = true;
    void kvSetMany(changed).then(() => {
      setLastSavedAt(
        new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    });

    if (!actorCtxRef.current.deviceId) return;
    const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : isOnline;
    const ctx: SyncActorContext = { ...actorCtxRef.current, offline: !onlineNow };

    const allOps: SyncQueueItem[] = [];
    const allMeta: RecordSyncMeta[] = [];
    const allAudit: AuditLogEntry[] = [];
    for (const [k, nextVal] of Object.entries(changed)) {
      const diff = diffCollectionChange(k, prevValues[k], nextVal, metaMapRef.current, ctx);
      allOps.push(...diff.operations);
      allMeta.push(...diff.updatedMeta);
      allAudit.push(...diff.auditEntries);
    }

    if (allOps.length === 0 && allMeta.length === 0 && allAudit.length === 0) return;

    for (const m of allMeta) {
      metaMapRef.current.set(m.key, m);
    }
    if (allMeta.length > 0) void putRecordMeta(allMeta);
    if (allAudit.length > 0) appendAudit(allAudit);

    const nowIso = new Date().toISOString();
    if (!onlineNow) {
      // Coalesce queued edits for the same record while preserving original baseVersion/basePayload
      const removedIds: string[] = [];
      const toPut: SyncQueueItem[] = [];
      let nextQueue = [...syncQueueRef.current];
      for (const op of allOps) {
        const idx = nextQueue.findIndex(
          (q) => q.collectionKey === op.collectionKey && q.recordId === op.recordId
        );
        if (idx >= 0) {
          const prevOp = nextQueue[idx];
          removedIds.push(prevOp.opId);
          if (prevOp.action === 'create' && op.action === 'delete') {
            nextQueue.splice(idx, 1);
            continue;
          }
          const mergedOp: SyncQueueItem = {
            ...op,
            action: prevOp.action === 'create' ? 'create' : op.action,
            basePayload: prevOp.basePayload,
            baseVersion: prevOp.baseVersion,
            baseUpdatedAt: prevOp.baseUpdatedAt,
          };
          nextQueue[idx] = mergedOp;
          toPut.push(mergedOp);
        } else {
          nextQueue.push(op);
          toPut.push(op);
        }
      }
      syncQueueRef.current = nextQueue;
      setSyncQueue(nextQueue);
      if (removedIds.length > 0) void removeSyncQueueItems(removedIds);
      if (toPut.length > 0) void putSyncQueueItems(toPut);
      upsertDevice({
        ...deviceInfoRef.current,
        online: false,
        lastSeenAt: nowIso,
        pendingCount: nextQueue.length,
      });
    } else if (allOps.length > 0) {
      setLastSyncedAt(nowIso);
      void kvSet(LAST_SYNC_STORAGE_KEY, nowIso);
      const updatedDev: DeviceSyncInfo = {
        ...deviceInfoRef.current,
        online: true,
        lastSeenAt: nowIso,
        lastSyncedAt: nowIso,
      };
      deviceInfoRef.current = updatedDev;
      upsertDevice(updatedDev);
      syncChannelRef.current?.post({
        type: 'DELTA',
        senderId: ctx.deviceId,
        tabId: tabIdRef.current,
        device: updatedDev,
        operations: allOps,
        meta: allMeta,
        audit: allAudit,
      });
    }
  }, [
    dbHydrated,
    isOnline,
    appendAudit,
    upsertDevice,
    gateOpen,
    classes,
    students,
    attendance,
    teachers,
    teacherAbsences,
    staff,
    staffEvents,
    rooms,
    schedule,
    exams,
    grades,
    books,
    loans,
    visitors,
    passes,
    ceremonyHistory,
    clubs,
    activities,
    dialogues,
    sanctions,
    correspondence,
    decisions,
    completedMissions,
    disciplineRecords,
    teacherPresenceLog,
    teacherAnnouncements,
  ]);

  // Flush queued offline edits when online (automatic on reconnect or manual button)
  const flushSyncQueue = useCallback(
    async (manual = false) => {
      const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
      if (!onlineNow || !actorCtxRef.current.deviceId) {
        if (manual) {
          notify(
            pick(
              'لا يمكن المزامنة حاليًا — أنت دون إنترنت. التعديلات محفوظة محليًا.',
              'Hors ligne — vos modifications restent enregistrées localement.'
            ),
            'warning'
          );
        }
        return;
      }
      const queued = syncQueueRef.current;
      if (queued.length === 0) {
        if (manual) {
          const nowIso = new Date().toISOString();
          setLastSyncedAt(nowIso);
          void kvSet(LAST_SYNC_STORAGE_KEY, nowIso);
          const updatedDev: DeviceSyncInfo = {
            ...deviceInfoRef.current,
            online: true,
            lastSeenAt: nowIso,
            lastSyncedAt: nowIso,
          };
          deviceInfoRef.current = updatedDev;
          upsertDevice(updatedDev);
          syncChannelRef.current?.post({
            type: 'PING',
            tabId: tabIdRef.current,
            device: updatedDev,
          });
          notify(pick('جميع التعديلات متزامنة بالفعل.', 'Tout est déjà synchronisé.'), 'success');
        }
        return;
      }

      setIsSyncing(true);
      try {
        const flushed: SyncQueueItem[] = [];
        const blocked: SyncQueueItem[] = [];
        const updatedMeta: RecordSyncMeta[] = [];

        for (const op of queued) {
          const mk = metaKey(op.collectionKey, op.recordId);
          const existing = metaMapRef.current.get(mk);
          if (existing?.syncState === 'conflict') {
            blocked.push(op);
            continue;
          }
          flushed.push(op);
          if (existing) {
            const nextMeta: RecordSyncMeta = { ...existing, syncState: 'synced' };
            metaMapRef.current.set(mk, nextMeta);
            updatedMeta.push(nextMeta);
          }
        }

        if (flushed.length > 0) {
          await removeSyncQueueItems(flushed.map((o) => o.opId));
          if (updatedMeta.length > 0) await putRecordMeta(updatedMeta);
          syncQueueRef.current = blocked;
          setSyncQueue(blocked);

          const nowIso = new Date().toISOString();
          setLastSyncedAt(nowIso);
          await kvSet(LAST_SYNC_STORAGE_KEY, nowIso);

          const syncAudit = makeAuditEntry(
            { ...actorCtxRef.current, offline: false },
            {
              category: 'sync',
              action: 'sync',
              summaryAr: `مزامنة ${flushed.length} تعديل معلّق بعد عودة الاتصال`,
              summaryFr: `Synchronisation de ${flushed.length} modification(s) en attente`,
            }
          );
          appendAudit([syncAudit]);

          const updatedDev: DeviceSyncInfo = {
            ...deviceInfoRef.current,
            online: true,
            lastSeenAt: nowIso,
            lastSyncedAt: nowIso,
            pendingCount: blocked.length,
          };
          deviceInfoRef.current = updatedDev;
          upsertDevice(updatedDev);

          syncChannelRef.current?.post({
            type: 'DELTA',
            senderId: actorCtxRef.current.deviceId,
            tabId: tabIdRef.current,
            device: updatedDev,
            operations: flushed,
            meta: updatedMeta,
            audit: [syncAudit],
          });

          notify(
            pick(
              `تمت مزامنة ${flushed.length} تعديل معلّق بنجاح.`,
              `${flushed.length} modification(s) synchronisée(s).`
            ),
            'success'
          );
        } else if (manual && blocked.length > 0) {
          notify(
            pick(
              'بعض التعديلات متوقفة بسبب تعارض مفتوح. يرجى حلّها أولًا.',
              'Certaines modifications sont bloquées par un conflit ouvert.'
            ),
            'warning'
          );
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [appendAudit, notify, pick, upsertDevice]
  );

  // Auto-flush on reconnect (offline -> online) or on startup if online with queued items
  useEffect(() => {
    if (!dbHydrated || !deviceId) return;
    const wasOnline = prevOnlineRef.current;
    prevOnlineRef.current = isOnline;
    if (isOnline && (!wasOnline || syncQueueRef.current.length > 0)) {
      void flushSyncQueue(false);
    } else if (!isOnline) {
      upsertDevice({
        ...deviceInfoRef.current,
        online: false,
        lastSeenAt: new Date().toISOString(),
      });
    }
  }, [dbHydrated, deviceId, isOnline, flushSyncQueue, upsertDevice]);

  // Real-time multi-tab / multi-window sync via BroadcastChannel
  useEffect(() => {
    if (!dbHydrated || !deviceId) return;
    const toPeerDevice = (dev: DeviceSyncInfo, remoteTabId?: string): DeviceSyncInfo => {
      if (remoteTabId && dev.deviceId === actorCtxRef.current.deviceId) {
        return {
          ...dev,
          deviceId: `${dev.deviceId}::${remoteTabId}`,
          label: `${dev.label} (${remoteTabId.slice(-4)})`,
          isCurrent: false,
        };
      }
      return { ...dev, isCurrent: false };
    };

    const channel = openSyncChannel((msg) => {
      if ('tabId' in msg && msg.tabId && msg.tabId === tabIdRef.current) return;
      if (msg.type === 'PING') {
        upsertDevice(toPeerDevice(msg.device, msg.tabId));
        channel.post({
          type: 'PONG',
          tabId: tabIdRef.current,
          device: deviceInfoRef.current,
        });
        return;
      }
      if (msg.type === 'PONG') {
        upsertDevice(toPeerDevice(msg.device, msg.tabId));
        return;
      }
      if (msg.type === 'CONFLICT_RESOLVED') {
        setConflicts((prev) =>
          prev.map((c) => (c.id === msg.conflictId ? { ...c, status: 'resolved' } : c))
        );
        return;
      }
      if (msg.type === 'DELTA') {
        const result = mergeIncomingOperations(
          collectionsRef.current,
          metaMapRef.current,
          msg.operations,
          msg.device.lastRole
        );
        if (result.updatedMeta.length > 0) {
          for (const m of result.updatedMeta) {
            metaMapRef.current.set(m.key, m);
          }
          void putRecordMeta(result.updatedMeta);
        }
        if (Object.keys(result.patchedCollections).length > 0) {
          applyPatchedCollections(result.patchedCollections);
        }
        if (result.newConflicts.length > 0) {
          setConflicts((prev) => {
            const next = [...result.newConflicts, ...prev];
            conflictsRef.current = next;
            return next;
          });
          void putConflicts(result.newConflicts);
          notify(
            pick(
              `تم رصد ${result.newConflicts.length} تعارض في المزامنة. افتح مركز المزامنة للمراجعة.`,
              `${result.newConflicts.length} conflit(s) de synchronisation détecté(s).`
            ),
            'warning'
          );
        }
        if (msg.audit.length > 0) {
          appendAudit(msg.audit);
        }
        upsertDevice(toPeerDevice(msg.device, msg.tabId));
        if (result.appliedCount > 0) {
          const nowIso = new Date().toISOString();
          setLastSyncedAt(nowIso);
          void kvSet(LAST_SYNC_STORAGE_KEY, nowIso);
        }
      }
    });

    syncChannelRef.current = channel;
    channel.post({
      type: 'PING',
      tabId: tabIdRef.current,
      device: deviceInfoRef.current,
    });

    return () => {
      channel.close();
      syncChannelRef.current = null;
    };
  }, [dbHydrated, deviceId, appendAudit, applyPatchedCollections, notify, pick, upsertDevice]);

  const handleOpenSyncCenter = useCallback((tab: SyncCenterTab = 'queue') => {
    setSyncCenterTab(tab);
    setSyncCenterOpen(true);
  }, []);

  const handleRenameDevice = useCallback(
    (nextLabel: string) => {
      const cleaned = nextLabel.trim();
      if (!cleaned || !deviceId) return;
      setDeviceLabel(cleaned);
      void kvSet(DEVICE_LABEL_STORAGE_KEY, cleaned);
      const updatedDev: DeviceSyncInfo = {
        ...deviceInfoRef.current,
        label: cleaned,
        lastSeenAt: new Date().toISOString(),
      };
      deviceInfoRef.current = updatedDev;
      actorCtxRef.current = { ...actorCtxRef.current, deviceLabel: cleaned };
      upsertDevice(updatedDev);
      syncChannelRef.current?.post({
        type: 'PONG',
        tabId: tabIdRef.current,
        device: updatedDev,
      });
    },
    [deviceId, upsertDevice]
  );

  const handleResolveConflict = useCallback(
    (conflictId: string, choice: 'local' | 'remote' | 'merged') => {
      const target = conflictsRef.current.find((c) => c.id === conflictId && c.status === 'open');
      if (!target) return;
      const ctx = actorCtxRef.current;
      const nowIso = new Date().toISOString();

      const winningData =
        choice === 'local'
          ? target.localData
          : choice === 'remote'
          ? target.remoteData
          : threeWayMerge(
              target.baseData,
              target.localData,
              target.remoteData,
              target.localUpdatedAt,
              target.remoteUpdatedAt
            );

      const action: SyncQueueItem['action'] =
        target.recordId === '__singleton__'
          ? 'set'
          : winningData === null || winningData === undefined
          ? 'delete'
          : 'update';
      const nextVersion = Math.max(target.localVersion, target.remoteVersion) + 1;

      const resolvedOp: SyncQueueItem = {
        opId: generateSyncId('res'),
        collectionKey: target.collectionKey,
        recordId: target.recordId,
        action,
        summaryAr: `حل تعارض (${choice === 'local' ? 'نسختي' : choice === 'remote' ? 'الأخرى' : 'دمج تلقائي'}): ${target.label}`,
        summaryFr: `Conflit résolu (${choice}) : ${target.label}`,
        payload: winningData,
        basePayload: target.baseData,
        baseVersion: nextVersion - 1,
        baseUpdatedAt: nowIso,
        clientUpdatedAt: nowIso,
        deviceId: ctx.deviceId,
        deviceLabel: ctx.deviceLabel,
        actorName: ctx.actorName,
        actorRole: ctx.actorRole,
        status: 'pending',
        retries: 0,
      };

      const nextCol = applyOperationToCollection(
        collectionsRef.current[target.collectionKey],
        resolvedOp
      );
      applyPatchedCollections({ [target.collectionKey]: nextCol });

      const mk = metaKey(target.collectionKey, target.recordId);
      const nextMeta: RecordSyncMeta = {
        key: mk,
        collectionKey: target.collectionKey,
        recordId: target.recordId,
        version: nextVersion,
        updatedAt: nowIso,
        updatedBy: ctx.actorName,
        deviceId: ctx.deviceId,
        syncState: 'synced',
        snapshot: winningData ?? null,
      };
      metaMapRef.current.set(mk, nextMeta);
      void putRecordMeta([nextMeta]);

      const matchingQueued = syncQueueRef.current
        .filter((q) => q.collectionKey === target.collectionKey && q.recordId === target.recordId)
        .map((q) => q.opId);
      if (matchingQueued.length > 0) {
        const remaining = syncQueueRef.current.filter((q) => !matchingQueued.includes(q.opId));
        syncQueueRef.current = remaining;
        setSyncQueue(remaining);
        void removeSyncQueueItems(matchingQueued);
      }

      const resolvedConflict: SyncConflict = {
        ...target,
        status: 'resolved',
        resolution: choice,
        resolvedAt: nowIso,
        resolvedBy: ctx.actorName,
      };
      setConflicts((prev) => {
        const next = prev.map((c) => (c.id === conflictId ? resolvedConflict : c));
        conflictsRef.current = next;
        return next;
      });
      void putConflicts([resolvedConflict]);

      const auditEntry = makeAuditEntry(
        { ...ctx, offline: typeof navigator !== 'undefined' ? !navigator.onLine : false },
        {
          category: 'conflict',
          action: 'resolve',
          collectionKey: target.collectionKey,
          recordId: target.recordId,
          summaryAr: resolvedOp.summaryAr,
          summaryFr: resolvedOp.summaryFr,
        }
      );
      appendAudit([auditEntry]);

      syncChannelRef.current?.post({
        type: 'DELTA',
        senderId: ctx.deviceId,
        tabId: tabIdRef.current,
        device: deviceInfoRef.current,
        operations: [resolvedOp],
        meta: [nextMeta],
        audit: [auditEntry],
      });
      syncChannelRef.current?.post({
        type: 'CONFLICT_RESOLVED',
        senderId: ctx.deviceId,
        tabId: tabIdRef.current,
        conflictId,
      });

      notify(pick('تم حل التعارض واعتماد النسخة بنجاح.', 'Conflit résolu avec succès.'), 'success');
    },
    [appendAudit, applyPatchedCollections, notify, pick]
  );

  const handleExportSyncPackage = useCallback(() => {
    const canSync = (!session.isDemo || users.length === 0) && session.role !== 'viewer';
    if (!canSync) {
      notify(
        pick('سجّل الدخول بحساب مخوّل لتصدير حزمة المزامنة.', 'Connectez-vous pour exporter le paquet.'),
        'warning'
      );
      return;
    }
    const pkg = buildSyncPackage(
      deviceInfoRef.current,
      session.displayName,
      session.role,
      collectionsRef.current,
      Array.from(metaMapRef.current.values()),
      syncQueueRef.current,
      auditLog
    );
    downloadJsonFile(pkg, `sync-ali-belhouane-${getTodayISO()}.sync.json`);
    recordAudit(
      'sync',
      'export',
      `تصدير حزمة مزامنة ذكية (.sync.json) من ${deviceInfoRef.current.label}`,
      `Export d’un paquet .sync.json depuis ${deviceInfoRef.current.label}`
    );
    notify(
      pick('تم تصدير حزمة المزامنة (.sync.json) بنجاح.', 'Paquet .sync.json exporté avec succès.'),
      'success'
    );
  }, [auditLog, notify, pick, recordAudit, session, users.length]);

  const handleImportSyncPackage = useCallback(
    (file: File) => {
      const canSync = (!session.isDemo || users.length === 0) && session.role !== 'viewer';
      if (!canSync) {
        notify(
          pick('سجّل الدخول بحساب مخوّل لاستيراد حزمة المزامنة.', 'Connectez-vous pour importer le paquet.'),
          'warning'
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsedRaw: unknown = JSON.parse(String(reader.result ?? '{}'));
          const pkg = parseSyncPackage(parsedRaw);
          if (!pkg) {
            notify(
              pick(
                'صيغة الملف غير صالحة. يرجى اختيار ملف مزامنة (.sync.json) صادر من التطبيق.',
                'Format invalide. Choisissez un fichier .sync.json valide.'
              ),
              'error'
            );
            return;
          }
          const rawOps = convertPackageToOperations(
            pkg,
            collectionsRef.current,
            metaMapRef.current
          );
          // Enforce role scope on BOTH exporter and current importer
          const effectiveOps =
            session.role === 'guard'
              ? rawOps.filter((o) => GUARD_ALLOWED_SYNC_KEYS.has(o.collectionKey))
              : rawOps;

          const result = mergeIncomingOperations(
            collectionsRef.current,
            metaMapRef.current,
            effectiveOps,
            pkg.exportedRole
          );

          if (result.updatedMeta.length > 0) {
            for (const m of result.updatedMeta) {
              metaMapRef.current.set(m.key, m);
            }
            void putRecordMeta(result.updatedMeta);
          }
          if (Object.keys(result.patchedCollections).length > 0) {
            applyPatchedCollections(result.patchedCollections);
          }
          if (result.newConflicts.length > 0) {
            setConflicts((prev) => {
              const next = [...result.newConflicts, ...prev];
              conflictsRef.current = next;
              return next;
            });
            void putConflicts(result.newConflicts);
          }

          const nowIso = new Date().toISOString();
          if (pkg.sourceDevice.deviceId && pkg.sourceDevice.deviceId !== actorCtxRef.current.deviceId) {
            upsertDevice({
              ...pkg.sourceDevice,
              isCurrent: false,
              lastSyncedAt: pkg.exportedAt || nowIso,
              lastSeenAt: pkg.exportedAt || nowIso,
            });
          }

          const importAudit = makeAuditEntry(
            { ...actorCtxRef.current, offline: typeof navigator !== 'undefined' ? !navigator.onLine : false },
            {
              category: 'sync',
              action: 'import',
              summaryAr: `استيراد حزمة مزامنة من ${pkg.sourceDevice.label}: تطبيق ${result.appliedCount} تعديل · ${result.newConflicts.length} تعارض`,
              summaryFr: `Import .sync.json (${pkg.sourceDevice.label}) : ${result.appliedCount} appliqué(s), ${result.newConflicts.length} conflit(s)`,
            }
          );
          const filteredPeerAudit =
            session.role === 'guard'
              ? pkg.audit.filter((a) => !a.collectionKey || GUARD_ALLOWED_SYNC_KEYS.has(a.collectionKey))
              : pkg.audit;
          appendAudit([importAudit, ...filteredPeerAudit.slice(0, 100)]);

          setLastSyncedAt(nowIso);
          void kvSet(LAST_SYNC_STORAGE_KEY, nowIso);
          upsertDevice({
            ...deviceInfoRef.current,
            lastSyncedAt: nowIso,
            lastSeenAt: nowIso,
          });

          if (result.appliedCount > 0) {
            syncChannelRef.current?.post({
              type: 'DELTA',
              senderId: actorCtxRef.current.deviceId,
              tabId: tabIdRef.current,
              device: deviceInfoRef.current,
              operations: effectiveOps,
              meta: result.updatedMeta,
              audit: [importAudit],
            });
          }

          if (result.newConflicts.length > 0) {
            setSyncCenterTab('conflicts');
            setSyncCenterOpen(true);
            notify(
              pick(
                `تم دمج ${result.appliedCount} تعديل ورصد ${result.newConflicts.length} تعارض يحتاج إلى اختيار.`,
                `${result.appliedCount} appliqué(s), ${result.newConflicts.length} conflit(s) à résoudre.`
              ),
              'warning'
            );
          } else {
            notify(
              pick(
                `تم دمج حزمة المزامنة بنجاح (${result.appliedCount} تعديل جديد).`,
                `Paquet fusionné avec succès (${result.appliedCount} nouveau(x)).`
              ),
              'success'
            );
          }
        } catch {
          notify(
            pick('تعذر قراءة ملف المزامنة. تأكد من سلامة JSON.', 'Impossible de lire le fichier de synchronisation.'),
            'error'
          );
        }
      };
      reader.readAsText(file);
    },
    [appendAudit, applyPatchedCollections, notify, pick, session.role, session.isDemo, upsertDevice, users.length]
  );

  // Build snapshot payload helper
  const buildPayload = useCallback(
    () => ({
      exportedAt: new Date().toISOString(),
      school: APP_TITLE_FR,
      gateOpen,
      classes,
      students,
      attendance,
      teachers,
      teacherAbsences,
      staff,
      staffEvents,
      rooms,
      schedule,
      exams,
      grades,
      books,
      loans,
      visitors,
      passes,
      ceremonyHistory,
      clubs,
      activities,
      dialogues,
      sanctions,
      correspondence,
      decisions,
      disciplineRecords,
      teacherPresenceLog,
      teacherAnnouncements,
      completedMissions,
    }),
    [
      gateOpen,
      classes,
      students,
      attendance,
      teachers,
      teacherAbsences,
      staff,
      staffEvents,
      rooms,
      schedule,
      exams,
      grades,
      books,
      loans,
      visitors,
      passes,
      ceremonyHistory,
      clubs,
      activities,
      dialogues,
      sanctions,
      correspondence,
      decisions,
      disciplineRecords,
      teacherPresenceLog,
      teacherAnnouncements,
      completedMissions,
    ]
  );

  const createSnapshot = useCallback(
    async (kind: BackupSnapshot['kind'], customLabel?: string) => {
      const now = new Date();
      const snapshot: BackupSnapshot = {
        id: `bak_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now.toISOString(),
        label:
          customLabel ??
          (kind === 'manual'
            ? pick('نسخة احتياطية يدوية', 'Sauvegarde manuelle')
            : kind === 'pre-restore'
            ? pick('نسخة أمان قبل الاسترجاع', 'Sécurité avant restauration')
            : pick('نسخة تلقائية دورية', 'Sauvegarde automatique')),
        kind,
        createdBy: session?.displayName ?? pick('النظام', 'Système'),
        counts: {
          students: students.length,
          teachers: teachers.length,
          staff: staff.length,
          classes: classes.length,
          attendance: attendance.length,
          grades: grades.length,
          visitors: visitors.length,
          sanctions: sanctions.length,
        },
        payload: buildPayload(),
      };
      const updated = await saveBackup(snapshot);
      setBackups(updated);
      return snapshot;
    },
    [
      buildPayload,
      pick,
      session,
      students.length,
      teachers.length,
      staff.length,
      classes.length,
      attendance.length,
      grades.length,
      visitors.length,
      sanctions.length,
    ]
  );

  // Periodic automatic backup (every 30 minutes if edits occurred)
  useEffect(() => {
    if (!dbHydrated || !session) return;
    const id = window.setInterval(() => {
      if (pendingAutoBackupRef.current && Date.now() - lastAutoBackupMsRef.current >= 30 * 60 * 1000) {
        pendingAutoBackupRef.current = false;
        lastAutoBackupMsRef.current = Date.now();
        void createSnapshot('auto');
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [dbHydrated, session, createSnapshot]);

  // Auth handlers
  const makeGuestSession = useCallback(
    (usersCount: number): AuthSession =>
      usersCount === 0
        ? {
            userId: 'demo-director',
            username: 'demo',
            displayName: 'وضع اللعب المفتوح',
            role: 'director',
            isDemo: true,
            signedInAt: new Date().toISOString(),
          }
        : {
            userId: 'guest-player',
            username: 'guest',
            displayName: 'زائر',
            role: 'viewer',
            isDemo: true,
            signedInAt: new Date().toISOString(),
          },
    []
  );

  const openAuthModal = useCallback((mode: 'login' | 'register') => {
    setAuthMode(mode);
    setShowAuthModal(true);
    setMobileMenuOpen(false);
  }, []);

  const handleAuthenticated = useCallback(
    (nextSession: AuthSession, remember: boolean, createdUser?: PublicUser) => {
      saveSession(nextSession, remember);
      setSession(nextSession);
      if (createdUser) {
        setUsers((prev) => [...prev, createdUser]);
        void trackPlayerEvent({
          eventType: 'account_created',
          accountName: createdUser.displayName,
          accountRole: createdUser.role,
        }).then(() => setStatsRefreshTick((t) => t + 1));
      }
      setShowAuthModal(false);
      recordAudit(
        'auth',
        createdUser ? 'create' : 'login',
        createdUser
          ? `إنشاء وتسجيل دخول حساب: ${nextSession.displayName}`
          : `تسجيل دخول: ${nextSession.displayName}`,
        createdUser
          ? `Création et connexion : ${nextSession.displayName}`
          : `Connexion : ${nextSession.displayName}`
      );
    },
    [recordAudit]
  );

  const handleRefreshUsers = useCallback(async () => {
    const fresh = await listUsers();
    setUsers(fresh);
    setSession((prev) => {
      if (prev.isDemo) {
        return makeGuestSession(fresh.length);
      }
      const matched = fresh.find((u) => u.id === prev.userId && u.active);
      if (!matched) {
        clearSession();
        return makeGuestSession(fresh.length);
      }
      const prevScope = JSON.stringify(prev.allowedClasses ?? []);
      const nextScope = JSON.stringify(matched.allowedClasses ?? []);
      if (
        matched.role !== prev.role ||
        matched.displayName !== prev.displayName ||
        prevScope !== nextScope
      ) {
        const synced: AuthSession = {
          ...prev,
          role: matched.role,
          displayName: matched.displayName,
          allowedClasses: matched.allowedClasses,
        };
        saveSession(synced, true);
        return synced;
      }
      return prev;
    });
  }, [makeGuestSession]);

  const handleUpgradeDemoSession = useCallback((user: PublicUser) => {
    const real: AuthSession = {
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      allowedClasses: user.allowedClasses,
      isDemo: false,
      signedInAt: new Date().toISOString(),
    };
    saveSession(real, true);
    setSession(real);
  }, []);

  const handleSignOut = useCallback(() => {
    recordAudit(
      'auth',
      'logout',
      `تسجيل خروج: ${session.displayName}`,
      `Déconnexion : ${session.displayName}`
    );
    clearSession();
    setSession(makeGuestSession(users.length));
    setMobileMenuOpen(false);
    setAuthMode(users.length > 0 ? 'login' : 'register');
    setShowAuthModal(true);
  }, [makeGuestSession, recordAudit, session.displayName, users.length]);

  const permissions = useMemo(() => getRolePermissions(session.role), [session.role]);

  const guard = useCallback(
    (allowed: boolean): boolean => {
      if (allowed) return true;
      notify(
        session.isDemo && users.length > 0
          ? pick(
              'أنشئ حسابك الخاص أو سجّل الدخول لتنفيذ هذا الإجراء.',
              'Créez votre compte ou connectez-vous pour effectuer cette action.'
            )
          : pick('ليس لديك صلاحية تنفيذ هذا الإجراء.', 'Action non autorisée pour votre rôle.'),
        'warning'
      );
      return false;
    },
    [notify, pick, session.isDemo, users.length]
  );

  // Redirect if current section is no longer permitted for role
  useEffect(() => {
    if (session && !permissions.allowedSections.includes(activeSection)) {
      setActiveSection('home');
    }
  }, [session, permissions.allowedSections, activeSection]);

  // Track initial device visit once per session and flush queued offline analytics when back online
  const recordGamePlay = useCallback((mode: '3d' | '2d') => {
    const now = Date.now();
    const prev = lastTrackedPlayRef.current;
    if (prev && prev.mode === mode && now - prev.at < 20_000) return;
    lastTrackedPlayRef.current = { mode, at: now };
    void trackPlayerEvent({ eventType: 'game_played', playMode: mode }).then(() =>
      setStatsRefreshTick((t) => t + 1)
    );
  }, []);

  useEffect(() => {
    if (!dbHydrated || visitTrackedRef.current) return;
    visitTrackedRef.current = true;
    const sessionKey = 'player_analytics_visit_logged_v1';
    let alreadyLogged = false;
    try {
      alreadyLogged = window.sessionStorage.getItem(sessionKey) === '1';
      if (!alreadyLogged) window.sessionStorage.setItem(sessionKey, '1');
    } catch {
      // ignore storage errors
    }
    if (!alreadyLogged) {
      void trackPlayerEvent({ eventType: 'visit' }).then(() =>
        setStatsRefreshTick((t) => t + 1)
      );
    } else if (isOnline) {
      void flushPlayerAnalyticsOutbox().then((n) => {
        if (n > 0) setStatsRefreshTick((t) => t + 1);
      });
    }
  }, [dbHydrated, isOnline]);

  useEffect(() => {
    if (!dbHydrated || !isOnline) return;
    void flushPlayerAnalyticsOutbox().then((n) => {
      if (n > 0) setStatsRefreshTick((t) => t + 1);
    });
  }, [dbHydrated, isOnline]);

  // Sync HTML lang, dir, and document title
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = lang === 'ar' ? APP_TITLE_AR : APP_TITLE_FR;
  }, [lang]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString('fr-FR'));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      ceremonyTimersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const completeMission = useCallback((id: string) => {
    setCompletedMissions((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const toggleMission = useCallback(
    (id: string) => {
      if (!guard(permissions.canEditDiscipline)) return;
      setCompletedMissions((prev) =>
        prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
      );
    },
    [guard, permissions.canEditDiscipline]
  );

  const logEvent = useCallback((text: string) => {
    const now = new Date();
    setStaffEvents((prev) => [
      ...prev,
      {
        id: Date.now() + Math.floor(Math.random() * 1000),
        text,
        date: now.toLocaleDateString('fr-FR'),
        time: now.toLocaleTimeString('fr-FR'),
      },
    ]);
  }, []);

  const handleToggleGate = useCallback(() => {
    if (!guard(permissions.canToggleGate)) return;
    setGateOpen((prev) => {
      const next = !prev;
      if (session.role !== 'guard') {
        logEvent(next ? 'فتح البوابة الرئيسية للمعهد.' : 'إغلاق البوابة الرئيسية للمعهد.');
      }
      return next;
    });
    completeMission('m-gate');
  }, [guard, permissions.canToggleGate, logEvent, completeMission, session.role]);

  const handleNavigate = useCallback(
    (section: SectionId) => {
      if (!permissions.allowedSections.includes(section)) {
        notify(pick('هذا القسم غير متاح لصلاحيتك الحالية.', 'Section non accessible pour votre rôle.'), 'warning');
        return;
      }
      setActiveSection(section);
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0 });
      if (section === 'building') {
        recordGamePlay('3d');
      }
    },
    [permissions.allowedSections, notify, pick, recordGamePlay]
  );

  const handleEnter3DRoom = useCallback(
    (roomId: RoomInteriorId) => {
      setPending3DMode('walk');
      setPending3DRoom(roomId);
      setActiveSection('building');
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0 });
      recordGamePlay('3d');
      if (roomId === 'library') completeMission('m-library');
      if (roomId === 'teachers_room') completeMission('m-teachers');
      if (roomId === 'director_office') completeMission('m-director');
      if (roomId === 'supervisors_office') completeMission('m-supervisor');
    },
    [completeMission, recordGamePlay]
  );

  const handleStartFreeRoam = useCallback(() => {
    setPending3DMode('walk');
    setPending3DRoom(null);
    setActiveSection('building');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0 });
    recordGamePlay('3d');
  }, [recordGamePlay]);

  const handleConsumeInitial = useCallback(() => {
    setPending3DMode(undefined);
    setPending3DRoom(undefined);
  }, []);

  // Ceremony simulation controls
  const clearCeremonyTimers = () => {
    ceremonyTimersRef.current.forEach((t) => window.clearTimeout(t));
    ceremonyTimersRef.current = [];
  };

  const handleStartCeremony = (flagBearer: string, studentsCount: number) => {
    if (!guard(permissions.canRunCeremony)) return;
    clearCeremonyTimers();
    setCeremonyRunning(true);
    setCeremonyStep(0);
    setFlagHeight(0.14);
    completeMission('m-ceremony');

    const now = new Date();
    const record: CeremonyRecord = {
      id: Date.now(),
      date: now.toLocaleDateString('fr-FR'),
      time: now.toLocaleTimeString('fr-FR'),
      manager: DIRECTOR_NAME,
      flagBearer,
      studentsCount,
      description: 'تنظيم مراسم تحية العلم والنشيد الوطني.',
    };
    setCeremonyHistory((prev) => [...prev, record]);
    logEvent(`تنظيم مراسم تحية العلم في الساحة (رافع العلم: ${flagBearer}).`);

    ceremonyTimersRef.current = [
      window.setTimeout(() => setCeremonyStep(1), 2800),
      window.setTimeout(() => {
        setCeremonyStep(2);
        setFlagHeight(1);
      }, 5600),
      window.setTimeout(() => setCeremonyStep(3), 10000),
      window.setTimeout(() => {
        setCeremonyStep(4);
        setCeremonyRunning(false);
      }, 15000),
    ];
  };

  const handleStopCeremony = () => {
    clearCeremonyTimers();
    setCeremonyRunning(false);
    setCeremonyStep(-1);
    setFlagHeight(1);
  };

  // Shared attendance handlers
  const handleSetAttendance = useCallback(
    (
      studentId: number,
      date: string,
      status: AttendanceStatus,
      reason?: string,
      justified?: boolean
    ) => {
      if (!guard(permissions.canEditAttendance)) return;
      const key = `${studentId}_${date}`;
      setAttendance((prev) => {
        const existing = prev.find((r) => r.id === key);
        const filtered = prev.filter((r) => r.id !== key);
        if (status === 'حاضر') {
          return [...filtered, { id: key, studentId, date, status }];
        }
        const nextReason = reason !== undefined ? reason : existing?.reason ?? '';
        const nextJustified = justified !== undefined ? justified : existing?.justified ?? false;
        return [
          ...filtered,
          { id: key, studentId, date, status, reason: nextReason, justified: nextJustified },
        ];
      });
    },
    [guard, permissions.canEditAttendance]
  );

  const handleMarkAllPresent = useCallback(
    (date: string, studentIds: number[]) => {
      if (!guard(permissions.canEditAttendance)) return;
      setAttendance((prev) => {
        const idSet = new Set(studentIds.map((id) => `${id}_${date}`));
        const rest = prev.filter((r) => !idSet.has(r.id));
        return [
          ...rest,
          ...studentIds.map((studentId) => ({
            id: `${studentId}_${date}`,
            studentId,
            date,
            status: 'حاضر' as const,
          })),
        ];
      });
    },
    [guard, permissions.canEditAttendance]
  );

  // Apply validated payload (used by JSON import and backup restore)
  const applyValidatedPayload = useCallback((data: Record<string, unknown>) => {
    if (typeof data.gateOpen === 'boolean') setGateOpen(data.gateOpen);
    if (isClasses(data.classes)) setClasses(data.classes);
    if (isStudents(data.students)) setStudents(data.students);
    if (isAttendance(data.attendance)) setAttendance(data.attendance);
    if (isTeachers(data.teachers)) setTeachers(data.teachers);
    if (isTeacherAbsences(data.teacherAbsences)) setTeacherAbsences(data.teacherAbsences);
    if (isStaff(data.staff)) setStaff(data.staff);
    if (isStaffEvents(data.staffEvents)) setStaffEvents(data.staffEvents);
    if (isRooms(data.rooms)) setRooms(data.rooms);
    if (isSchedule(data.schedule)) setSchedule(data.schedule);
    if (isExams(data.exams)) setExams(data.exams);
    if (isGrades(data.grades)) setGrades(data.grades);
    if (isBooks(data.books)) setBooks(data.books);
    if (isLoans(data.loans)) setLoans(data.loans);
    if (isVisitors(data.visitors)) setVisitors(data.visitors);
    if (isPasses(data.passes)) setPasses(data.passes);
    if (isCeremonyHistory(data.ceremonyHistory)) setCeremonyHistory(data.ceremonyHistory);
    if (isClubs(data.clubs)) setClubs(data.clubs);
    if (isActivities(data.activities)) setActivities(data.activities);
    if (isDialogues(data.dialogues)) setDialogues(data.dialogues);
    if (isSanctions(data.sanctions)) setSanctions(data.sanctions);
    if (isCorrespondence(data.correspondence)) setCorrespondence(data.correspondence);
    if (isDecisions(data.decisions)) setDecisions(data.decisions);
    if (isDisciplineRecords(data.disciplineRecords)) setDisciplineRecords(data.disciplineRecords);
    if (isTeacherPresence(data.teacherPresenceLog)) setTeacherPresenceLog(data.teacherPresenceLog);
    if (isTeacherAnnouncements(data.teacherAnnouncements)) setTeacherAnnouncements(data.teacherAnnouncements);
    if (isStringArray(data.completedMissions)) setCompletedMissions(data.completedMissions);
  }, []);

  // JSON Export / Import
  const handleExportJson = () => {
    if (!guard(permissions.canExportData && session.role !== 'guard')) return;
    const payload = buildPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `institut-ali-belhouane-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    recordAudit('backup', 'export', 'تصدير نسخة احتياطية كاملة JSON', 'Export JSON complet');
    notify(pick('تم تصدير النسخة الاحتياطية بنجاح.', 'Sauvegarde JSON exportée.'), 'success');
  };

  const handleImportJson = (file: File) => {
    if (!guard(permissions.canRestoreOrReset)) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result ?? '{}'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('invalid');
        }
        const data = parsed as Record<string, unknown>;
        const matchedKeys = Object.keys(data).filter((k) =>
          [
            'gateOpen',
            'classes',
            'students',
            'attendance',
            'teachers',
            'teacherAbsences',
            'staff',
            'staffEvents',
            'rooms',
            'schedule',
            'exams',
            'grades',
            'books',
            'loans',
            'visitors',
            'passes',
            'ceremonyHistory',
            'clubs',
            'activities',
            'dialogues',
            'sanctions',
            'correspondence',
            'decisions',
            'disciplineRecords',
            'teacherPresenceLog',
            'teacherAnnouncements',
            'completedMissions',
          ].includes(k)
        );
        if (matchedKeys.length === 0) throw new Error('empty');

        setConfirmOpts({
          title: pick('تأكيد استيراد النسخة الاحتياطية', 'Confirmer l’importation JSON'),
          message: pick(
            `سيتم استبدال السجلات الحالية بملف «${file.name}» (${matchedKeys.length} مجموعة بيانات). سيتم حفظ نقطة استرجاع تلقائية قبل التطبيق.`,
            `Les données actuelles seront remplacées par « ${file.name} » (${matchedKeys.length} ensembles). Un point de restauration sera créé avant l’import.`
          ),
          confirmLabel: pick('استيراد الآن', 'Importer'),
          danger: true,
          onConfirm: () => {
            void (async () => {
              await createSnapshot('pre-restore');
              applyValidatedPayload(data);
              recordAudit('backup', 'import', `استيراد نسخة JSON: ${file.name}`, `Import JSON : ${file.name}`);
              notify(pick('تم استيراد النسخة الاحتياطية بنجاح.', 'Sauvegarde importée avec succès.'), 'success');
            })();
          },
        });
      } catch {
        notify(pick('تعذر قراءة ملف JSON. تأكد من سلامته.', 'Fichier JSON invalide.'), 'error');
      }
    };
    reader.readAsText(file);
  };

  // Backup snapshot actions
  const handleCreateManualBackup = async (label?: string) => {
    if (!guard(permissions.canCreateBackup)) return;
    await createSnapshot('manual', label);
    recordAudit('backup', 'create', 'إنشاء نقطة استرجاع محلية يدوية', 'Création d’un instantané local');
    notify(pick('تم إنشاء نقطة استرجاع جديدة.', 'Instantané enregistré.'), 'success');
  };

  const handleRestoreBackup = (id: string) => {
    if (!guard(permissions.canRestoreOrReset)) return;
    const target = backups.find((b) => b.id === id);
    if (!target) return;
    setConfirmOpts({
      title: pick('استرجاع نسخة محفوظة', 'Restaurer un instantané'),
      message: pick(
        `هل تريد استرجاع «${target.label}»؟ سيتم حفظ نسخة أمان من وضعك الحالي قبل الاسترجاع.`,
        `Restaurer « ${target.label} » ? Une copie de sécurité de l’état actuel sera sauvegardée.`
      ),
      confirmLabel: pick('استرجاع', 'Restaurer'),
      danger: true,
      onConfirm: () => {
        void (async () => {
          await createSnapshot('pre-restore');
          applyValidatedPayload(target.payload);
          notify(pick('تم استرجاع النسخة الاحتياطية بنجاح.', 'Instantané restauré.'), 'success');
        })();
      },
    });
  };

  const handleDeleteBackup = async (id: string) => {
    if (!guard(permissions.canRestoreOrReset)) return;
    const updated = await deleteBackup(id);
    setBackups(updated);
    notify(pick('تم حذف نقطة الاسترجاع.', 'Instantané supprimé.'), 'info');
  };

  // CSV Exports (UTF-8 BOM Excel-compatible)
  const handleExportCsvKind = useCallback(
    (kind: CsvExportKind) => {
      if (!guard(permissions.canExportData && (session.role !== 'guard' || kind === 'visitors'))) return;
      const stamp = getTodayISO();
      switch (kind) {
        case 'students':
          exportToCsv(
            `eleves-${stamp}.csv`,
            ['المعرف', 'الاسم', 'القسم', 'تاريخ الولادة', 'هاتف الولي', 'البريد', 'الوضعية'],
            students.map((s) => [s.studentCode, s.name, s.className, s.dateOfBirth, s.guardianPhone, s.email, s.status])
          );
          break;
        case 'teachers':
          exportToCsv(
            `enseignants-${stamp}.csv`,
            ['الاسم', 'المادة', 'الأقسام المسندة', 'الهاتف', 'البريد'],
            teachers.map((t) => [t.name, t.subject, t.assignedClasses.join(' / '), t.phone, t.email])
          );
          break;
        case 'classes':
          exportToCsv(
            `classes-${stamp}.csv`,
            ['الرمز', 'الاسم بالعربية', 'الاسم بالفرنسية', 'المستوى', 'الشعبة'],
            classes.map((c) => [c.id, c.name, c.nameFr, c.level, c.track])
          );
          break;
        case 'attendance': {
          const stMap = new Map(students.map((s) => [s.id, s]));
          exportToCsv(
            `presences-${stamp}.csv`,
            ['التاريخ', 'التلميذ', 'القسم', 'الحالة', 'السبب', 'مبرّر'],
            attendance.map((r) => {
              const st = stMap.get(r.studentId);
              return [
                r.date,
                st?.name ?? `#${r.studentId}`,
                st?.className ?? '',
                r.status,
                r.reason ?? '',
                r.justified ? 'نعم' : 'لا',
              ];
            })
          );
          break;
        }
        case 'grades':
          exportToCsv(
            `notes-${stamp}.csv`,
            ['التلميذ', 'القسم', 'المادة', 'النوع', 'العدد', 'الضارب', 'الثلاثي', 'التاريخ'],
            grades.map((g) => [g.studentName, g.className, g.subject, g.examType, g.score, g.coefficient ?? '', g.trimester, g.date])
          );
          break;
        case 'visitors':
          exportToCsv(
            `visiteurs-billets-${stamp}.csv`,
            ['الفئة', 'الاسم', 'الصفة / النوع', 'الوجهة', 'السبب / الملاحظة', 'التاريخ', 'الدخول / الوقت', 'الخروج'],
            [
              ...visitors.map((v) => ['زائر', v.name, v.role, v.destination, v.purpose, v.date, v.entryTime, v.exitTime ?? '']),
              ...passes.map((p) => ['إذن بوابة', p.personName, p.kind, '', p.note, p.date, p.time, '']),
            ]
          );
          break;
        case 'sanctions':
          exportToCsv(
            `sanctions-${stamp}.csv`,
            ['التلميذ', 'القسم', 'نوع العقوبة', 'السبب', 'التاريخ', 'صادرة عن', 'إعلام الولي', 'ملاحظات'],
            sanctions.map((s) => [
              s.studentName,
              s.className,
              s.type,
              s.reason,
              s.date,
              s.issuedBy,
              s.notifiedParent ? 'نعم' : 'لا',
              s.notes,
            ])
          );
          break;
        case 'correspondence':
          exportToCsv(
            `correspondances-${stamp}.csv`,
            ['المرجع', 'التلميذ', 'القسم', 'المرسل إليه', 'النوع', 'الموضوع', 'التاريخ', 'الحالة'],
            correspondence.map((c) => [c.reference, c.studentName, c.className, c.recipient, c.kind, c.subject, c.date, c.status])
          );
          break;
      }
      notify(pick('تم تصدير ملف CSV بنجاح.', 'Fichier CSV exporté.'), 'success');
    },
    [guard, permissions.canExportData, session.role, students, teachers, classes, attendance, grades, visitors, passes, sanctions, correspondence, notify, pick]
  );

  // Role-based data isolation: Guard privacy & optional Supervisor allowedClasses scoping
  const isGuard = session.role === 'guard';
  const isScopedSupervisor =
    isSupervisorRole(session.role) &&
    !session.isDemo &&
    Array.isArray(session.allowedClasses) &&
    session.allowedClasses.length > 0;
  const allowedClassIdSet = useMemo(
    () => new Set(isScopedSupervisor ? session.allowedClasses ?? [] : []),
    [isScopedSupervisor, session.allowedClasses]
  );
  const visibleClasses = useMemo(
    () => (isScopedSupervisor ? classes.filter((c) => allowedClassIdSet.has(c.id)) : classes),
    [isScopedSupervisor, classes, allowedClassIdSet]
  );
  const allowedClassNameSet = useMemo(
    () => new Set(visibleClasses.map((c) => c.name)),
    [visibleClasses]
  );
  const visibleStudents = useMemo(
    () => (isScopedSupervisor ? students.filter((s) => allowedClassIdSet.has(s.classId)) : students),
    [isScopedSupervisor, students, allowedClassIdSet]
  );
  const visibleStudentIdSet = useMemo(
    () => new Set(visibleStudents.map((s) => s.id)),
    [visibleStudents]
  );
  const visibleAttendance = useMemo(
    () =>
      isScopedSupervisor
        ? attendance.filter((a) => visibleStudentIdSet.has(a.studentId))
        : attendance,
    [isScopedSupervisor, attendance, visibleStudentIdSet]
  );
  const visibleSchedule = useMemo(
    () => (isScopedSupervisor ? schedule.filter((l) => allowedClassIdSet.has(l.classId)) : schedule),
    [isScopedSupervisor, schedule, allowedClassIdSet]
  );
  const visibleExams = useMemo(
    () => (isScopedSupervisor ? exams.filter((e) => allowedClassIdSet.has(e.classId)) : exams),
    [isScopedSupervisor, exams, allowedClassIdSet]
  );
  const visibleGrades = useMemo(
    () => (isScopedSupervisor ? grades.filter((g) => visibleStudentIdSet.has(g.studentId)) : grades),
    [isScopedSupervisor, grades, visibleStudentIdSet]
  );
  const visibleDialogues = useMemo(
    () =>
      isScopedSupervisor
        ? dialogues.filter(
            (d) => visibleStudentIdSet.has(d.studentId) || allowedClassNameSet.has(d.className)
          )
        : dialogues,
    [isScopedSupervisor, dialogues, visibleStudentIdSet, allowedClassNameSet]
  );
  const visibleSanctions = useMemo(
    () =>
      isScopedSupervisor
        ? sanctions.filter(
            (s) => visibleStudentIdSet.has(s.studentId) || allowedClassNameSet.has(s.className)
          )
        : sanctions,
    [isScopedSupervisor, sanctions, visibleStudentIdSet, allowedClassNameSet]
  );
  const visibleCorrespondence = useMemo(
    () =>
      isScopedSupervisor
        ? correspondence.filter(
            (c) => visibleStudentIdSet.has(c.studentId) || allowedClassNameSet.has(c.className)
          )
        : correspondence,
    [isScopedSupervisor, correspondence, visibleStudentIdSet, allowedClassNameSet]
  );
  const visibleDiscipline = useMemo(
    () =>
      isScopedSupervisor
        ? disciplineRecords.filter((d) => !d.className || allowedClassNameSet.has(d.className))
        : disciplineRecords,
    [isScopedSupervisor, disciplineRecords, allowedClassNameSet]
  );

  // Derived today metrics (respecting supervisor class scope when active)
  const today = getTodayISO();
  const presentStudentsCount = useMemo(
    () =>
      visibleAttendance.filter(
        (r) => r && r.date === today && (r.status === 'حاضر' || r.status === 'متأخر')
      ).length,
    [visibleAttendance, today]
  );
  const upcomingActivities = useMemo(
    () =>
      activities
        .filter((a) => a && typeof a.date === 'string' && a.date >= today && a.status === 'مبرمج')
        .sort((a, b) => String(a.date).localeCompare(String(b.date))),
    [activities, today]
  );
  const upcomingExams = useMemo(
    () =>
      visibleExams
        .filter((e) => e && typeof e.date === 'string')
        .sort((a, b) => String(a.date).localeCompare(String(b.date))),
    [visibleExams]
  );
  const openDialoguesCount = useMemo(
    () => visibleDialogues.filter((d) => d && d.status !== 'مغلق').length,
    [visibleDialogues]
  );
  const activeVisitorsCount = useMemo(
    () => visitors.filter((v) => v && !v.exitTime).length,
    [visitors]
  );

  // Scoped sync badge counts (guards see only visitor/gate/ceremony counts)
  const rolePendingCount = useMemo(
    () =>
      isGuard
        ? syncQueue.filter((q) => GUARD_ALLOWED_SYNC_KEYS.has(q.collectionKey)).length
        : syncQueue.length,
    [isGuard, syncQueue]
  );
  const roleOpenConflictsCount = useMemo(
    () =>
      conflicts.filter(
        (c) =>
          c.status === 'open' && (!isGuard || GUARD_ALLOWED_SYNC_KEYS.has(c.collectionKey))
      ).length,
    [isGuard, conflicts]
  );
  const syncConnectionState: SyncConnectionState =
    roleOpenConflictsCount > 0
      ? 'conflict'
      : !isOnline
      ? 'offline'
      : isSyncing
      ? 'syncing'
      : rolePendingCount > 0
      ? 'pending'
      : 'online_synced';

  const handleResetAll = () => {
    if (!guard(permissions.canRestoreOrReset)) return;
    setConfirmOpts({
      title: pick('استعادة البيانات الافتراضية', 'Réinitialiser les données'),
      message: pick(
        'هل تريد إعادة جميع السجلات (التلاميذ، الأساتذة، الأقسام، الجداول، القاعات، الحوارات، الانضباط، النوادي) إلى حالتها الأولية؟ سيتم حفظ نسخة أمان تلقائية قبل التصفير.',
        'Voulez-vous restaurer toutes les données par défaut ? Une copie de sécurité sera enregistrée avant.'
      ),
      confirmLabel: pick('استعادة البيانات', 'Réinitialiser'),
      danger: true,
      onConfirm: () => {
        void (async () => {
          await createSnapshot('pre-restore');
          setGateOpen(true);
          setClasses(SCHOOL_CLASSES);
          setStudents(INITIAL_STUDENTS);
          setAttendance(INITIAL_ATTENDANCE);
          setTeachers(INITIAL_TEACHERS);
          setTeacherAbsences(INITIAL_TEACHER_ABSENCES);
          setStaff(INITIAL_STAFF);
          setStaffEvents(INITIAL_STAFF_EVENTS);
          setRooms(INITIAL_SCHOOL_ROOMS);
          setSchedule(INITIAL_SCHEDULE);
          setExams(INITIAL_EXAMS);
          setGrades(INITIAL_GRADES);
          setBooks(INITIAL_BOOKS);
          setLoans(INITIAL_LOANS);
          setVisitors(INITIAL_VISITORS);
          setPasses(INITIAL_PASSES);
          setCeremonyHistory(INITIAL_CEREMONY_HISTORY);
          setClubs(INITIAL_CLUBS);
          setActivities(INITIAL_ACTIVITIES);
          setDialogues(INITIAL_DIALOGUES);
          setSanctions(INITIAL_SANCTIONS);
          setCorrespondence(INITIAL_CORRESPONDENCE);
          setDecisions(INITIAL_COUNCIL_DECISIONS);
          setCompletedMissions([]);
          setDisciplineRecords([]);
          setTeacherPresenceLog([]);
          setTeacherAnnouncements(INITIAL_TEACHER_ANNOUNCEMENTS);
          handleStopCeremony();
          notify(pick('تمت استعادة البيانات الافتراضية بنجاح.', 'Données restaurées.'), 'info');
        })();
      },
    });
  };

  // Minimal boot splash while IndexedDB & auth hydrate (<30ms)
  if (!dbHydrated || !authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0f223d] p-6 text-white">
        <TunisianFlag className="h-10 w-16 rounded border border-white/25" />
        <p className="font-display text-lg font-bold">{pick(SCHOOL_NAME, SCHOOL_NAME_FR)}</p>
        <p className="text-xs text-slate-300">
          {pick('جاري تحميل قاعدة البيانات المحلية...', 'Chargement de la base locale...')}
        </p>
      </div>
    );
  }

  const sessionLabel =
    session.userId === 'demo-director'
      ? pick('وضع اللعب المفتوح', 'Accès ouvert')
      : session.userId === 'guest-player'
      ? pick('زائر / لاعب', 'Visiteur / Joueur')
      : session.displayName;

  const currentTitle = NAV_LABELS[activeSection]?.[lang] ?? NAV_LABELS.home[lang];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 overflow-hidden rounded border border-white/20">
            <TunisianFlag className="h-6 w-9" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-extrabold text-white">
              {pick(SCHOOL_SHORT_NAME, SCHOOL_SHORT_NAME_FR)}
            </p>
            <p className="truncate text-xs text-slate-300">
              {pick(`${SCHOOL_CITY} · منظومة الإدارة`, 'Nabeul · Gestion')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={pick('إغلاق القائمة', 'Fermer le menu')}
          className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label={pick('القائمة الرئيسية', 'Navigation')}>
        {GROUP_ORDER.map((grpKey) => {
          const items = NAV_ITEMS.filter(
            (item) => item.group === grpKey && permissions.allowedSections.includes(item.id)
          );
          if (items.length === 0) return null;
          return (
            <div key={grpKey}>
              <p className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                {GROUP_LABELS[grpKey][lang]}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNavigate(item.id)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap ${
                          active
                            ? 'bg-white/14 text-[#f0c254]'
                            : 'text-slate-200 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${active ? 'text-[#f0c254]' : 'text-slate-400'}`}
                        />
                        <span className="truncate">{NAV_LABELS[item.id][lang]}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="space-y-2.5 border-t border-white/10 px-4 py-3.5 text-xs text-slate-300">
        <div className="rounded-lg bg-white/[0.06] px-3 py-2">
          <p className="truncate font-semibold text-white">{sessionLabel}</p>
          <p className="truncate text-[11px] text-[#f0c254]">{getRoleLabel(session.role, lang)}</p>
        </div>

        {session.isDemo ? (
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {pick('إنشاء حسابك الخاص', 'Créer mon compte')}
            </button>
            {users.length > 0 && (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
              >
                <LogIn className="h-3.5 w-3.5" />
                {pick('تسجيل الدخول', 'Se connecter')}
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
          >
            <LogIn className="h-3.5 w-3.5" />
            {pick('تبديل أو إضافة حساب', 'Changer de compte')}
          </button>
        )}

        <PWAInstallButton variant="sidebar" />

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {!session.isDemo ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              {pick('خروج', 'Déconnexion')}
            </button>
          ) : (
            <span className="text-[10px] text-slate-400">
              {pick('الحساب اختياري', 'Compte facultatif')}
            </span>
          )}
          {permissions.canRestoreOrReset && (
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-[#f0c254]"
            >
              <RotateCcw className="h-3 w-3" />
              {pick('إعادة ضبط', 'Réinit.')}
            </button>
          )}
        </div>
        <p className="truncate text-[10px] text-slate-400">
          {pick(`المدير: ${DIRECTOR_NAME}`, `Dir. : ${DIRECTOR_NAME_FR}`)}
        </p>
      </div>
    </div>
  );

  return (
    <I18nContext.Provider value={i18nValue}>
      <div className="flex min-h-screen bg-[#f1f4f8] text-slate-900">
        {/* Desktop sidebar */}
        <aside className="no-print hidden w-[264px] shrink-0 border-e border-white/10 bg-[#0f223d] text-white lg:sticky lg:top-0 lg:block lg:h-screen">
          {renderSidebarContent()}
        </aside>

        {/* Mobile slide-over drawer */}
        {mobileMenuOpen && (
          <div
            className="no-print fixed inset-0 z-40 flex bg-slate-950/60 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <aside
              className="h-full w-[280px] max-w-[85vw] border-e border-white/10 bg-[#0f223d] text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Main content area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={pick('فتح القائمة', 'Ouvrir le menu')}
                className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <p className="truncate font-display text-base font-bold text-[#0f223d] whitespace-nowrap">
                {currentTitle}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <SyncStatusBadge
                state={syncConnectionState}
                pendingCount={rolePendingCount}
                conflictCount={roleOpenConflictsCount}
                onClick={() =>
                  handleOpenSyncCenter(roleOpenConflictsCount > 0 ? 'conflicts' : 'queue')
                }
              />

              <time
                className="hidden font-mono text-sm font-semibold tabular-nums text-[#0f223d] lg:inline whitespace-nowrap"
                dir="ltr"
                aria-label={pick('الساعة الحالية', 'Heure actuelle')}
              >
                {clockText}
              </time>

              <PWAInstallButton variant="header" />

              {session.isDemo && (
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="hidden items-center gap-1.5 rounded-lg border border-[#c8962e]/60 bg-[#fdf8ec] px-3 py-1.5 text-xs font-bold text-[#0f223d] hover:bg-[#f7eccd] sm:inline-flex whitespace-nowrap shrink-0"
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#c8962e]" />
                  {pick('إنشاء حسابك', 'Créer un compte')}
                </button>
              )}

              <button
                type="button"
                onClick={toggleLang}
                aria-label={pick('تغيير اللغة إلى الفرنسية', 'Passer en arabe')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#0f223d] hover:bg-slate-100 sm:px-3 whitespace-nowrap shrink-0"
              >
                <Languages className="h-3.5 w-3.5" />
                {lang === 'ar' ? 'FR' : 'العربية'}
              </button>

              <button
                type="button"
                onClick={() => handleNavigate(activeSection === 'building' ? 'ceremony' : 'building')}
                className="inline-flex rounded-lg bg-[#0f223d] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#163158] sm:px-3.5 sm:py-2 whitespace-nowrap shrink-0"
              >
                {activeSection === 'building'
                  ? pick('تحية العلم', 'Cérémonie')
                  : pick('اللعبة 3D', 'Jeu 3D')}
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {session.isDemo && users.length > 0 && activeSection !== 'building' && (
              <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c8962e]/40 bg-[#fdf8ec] px-4 py-2.5 text-xs text-slate-800">
                <p>
                  {pick(
                    'أنت تتصفح بوضع الزائر. يمكنك تشغيل اللعبة ثلاثية الأبعاد مباشرةً، أو إنشاء حسابك الخاص لفتح بقية الأقسام.',
                    'Mode visiteur actif. Jouez directement en 3D ou créez votre propre compte pour accéder aux autres sections.'
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="rounded-lg bg-[#0f223d] px-3 py-1.5 font-semibold text-white hover:bg-[#163158]"
                  >
                    {pick('إنشاء حسابك', 'Créer un compte')}
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    {pick('دخول', 'Connexion')}
                  </button>
                </div>
              </div>
            )}
            {activeSection === 'home' && (
              <HomeSection
                onNavigate={handleNavigate}
                onStartFreeRoam={handleStartFreeRoam}
                gateOpen={gateOpen}
                onToggleGate={handleToggleGate}
                studentsCount={isGuard ? 0 : visibleStudents.length}
                presentStudentsCount={isGuard ? 0 : presentStudentsCount}
                teachersCount={isGuard ? 0 : teachers.length}
                staffCount={isGuard ? 0 : staff.length}
                rooms={rooms}
                attendance={isGuard ? [] : visibleAttendance}
                openDialoguesCount={isGuard ? 0 : openDialoguesCount}
                activeVisitorsCount={activeVisitorsCount}
                upcomingActivities={isGuard ? [] : upcomingActivities}
                upcomingExams={isGuard ? [] : upcomingExams}
                recentEvents={isGuard ? [] : staffEvents.slice().reverse()}
                hideAcademicData={isGuard}
              />
            )}

            {activeSection === 'building' && (
              <BuildingSection
                rooms={rooms}
                gateOpen={gateOpen}
                onToggleGate={handleToggleGate}
                flagHeight={flagHeight}
                showAssembly={ceremonyRunning || ceremonyStep >= 0}
                initialMode={pending3DMode}
                initialRoom={pending3DRoom}
                onConsumeInitial={handleConsumeInitial}
                completedMissions={completedMissions}
                onCompleteMission={completeMission}
                onNavigate={handleNavigate}
                onPlayModeChange={recordGamePlay}
              />
            )}

            {activeSection === 'students' && (
              <StudentsSection
                students={visibleStudents}
                classes={visibleClasses}
                canEdit={permissions.canEditStudents}
                onExportCsv={permissions.canExportData ? () => handleExportCsvKind('students') : undefined}
                onAddStudent={(st) => {
                  if (!guard(permissions.canEditStudents)) return;
                  setStudents((prev) => [...prev, { ...st, id: Date.now() }]);
                }}
                onUpdateStudent={(st) => {
                  if (!guard(permissions.canEditStudents)) return;
                  setStudents((prev) => prev.map((x) => (x.id === st.id ? st : x)));
                }}
                onDeleteStudent={(id) => {
                  if (!guard(permissions.canEditStudents)) return;
                  setStudents((prev) => prev.filter((s) => s.id !== id));
                  setAttendance((prev) => prev.filter((a) => a.studentId !== id));
                }}
                attendance={visibleAttendance}
                onSetAttendance={handleSetAttendance}
                onMarkAllPresent={handleMarkAllPresent}
                onNavigate={handleNavigate}
                notify={notify}
                confirm={setConfirmOpts}
              />
            )}

            {activeSection === 'teachers' && (
              <TeachersSection
                teachers={teachers}
                onAddTeacher={(t) => {
                  if (!guard(permissions.canEditTeachers)) return;
                  setTeachers((prev) => [...prev, { ...t, id: Date.now() }]);
                }}
                onUpdateTeacher={(t) => {
                  if (!guard(permissions.canEditTeachers)) return;
                  setTeachers((prev) => prev.map((x) => (x.id === t.id ? t : x)));
                }}
                onDeleteTeacher={(id) => {
                  if (!guard(permissions.canEditTeachers)) return;
                  setTeachers((prev) => prev.filter((t) => t.id !== id));
                  setSchedule((prev) => prev.filter((l) => l.teacherId !== id));
                }}
                absences={teacherAbsences}
                onAddAbsence={(teacherId, date, reason) => {
                  if (!guard(permissions.canEditTeachers)) return;
                  const t = teachers.find((x) => x.id === teacherId);
                  if (!t) return;
                  setTeacherAbsences((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      teacherId,
                      teacherName: t.name,
                      subject: t.subject,
                      date,
                      reason,
                    },
                  ]);
                  logEvent(`تسجيل غياب الأستاذ ${t.name} (${t.subject}) بتاريخ ${date}.`);
                }}
                onDeleteAbsence={(id) => {
                  if (!guard(permissions.canEditTeachers)) return;
                  setTeacherAbsences((prev) => prev.filter((a) => a.id !== id));
                }}
                notify={notify}
                confirm={setConfirmOpts}
              />
            )}

            {activeSection === 'staff' && (
              <StaffSection
                staff={staff}
                canEdit={permissions.canEditStaff}
                onAddStaff={(m) => {
                  if (!guard(permissions.canEditStaff)) return;
                  setStaff((prev) => [...prev, { ...m, id: Date.now() }]);
                }}
                onTogglePresence={(id) => {
                  if (!guard(permissions.canEditStaff)) return;
                  setStaff((prev) =>
                    prev.map((m) => (m.id === id ? { ...m, present: !m.present } : m))
                  );
                }}
                onUpdateRole={(id, role) => {
                  if (!guard(permissions.canEditStaff)) return;
                  setStaff((prev) => prev.map((m) => (m.id === id ? { ...m, role } : m)));
                }}
                onUpdateZone={(id, zone) => {
                  if (!guard(permissions.canEditStaff)) return;
                  setStaff((prev) => prev.map((m) => (m.id === id ? { ...m, zone } : m)));
                }}
                onDeleteStaff={(id) => {
                  if (!guard(permissions.canEditStaff)) return;
                  setStaff((prev) => prev.filter((m) => m.id !== id));
                }}
                events={staffEvents}
                onAddEvent={(text) => {
                  if (!guard(permissions.canEditStaff || permissions.canEditDiscipline)) return;
                  logEvent(text);
                }}
                notify={notify}
                confirm={setConfirmOpts}
              />
            )}

            {activeSection === 'classrooms' && (
              <ClassroomsSection
                rooms={rooms}
                classes={visibleClasses}
                canEdit={permissions.canEditClassesRooms}
                onAddClass={(cls) => {
                  if (!guard(permissions.canEditClassesRooms)) return;
                  setClasses((prev) => [...prev, cls]);
                  notify(pick(`تمت إضافة القسم ${cls.name}.`, `Classe ${cls.nameFr} ajoutée.`), 'success');
                }}
                onDeleteClass={(id) => {
                  if (!guard(permissions.canEditClassesRooms)) return;
                  setClasses((prev) => prev.filter((c) => c.id !== id));
                  notify(pick('تم حذف القسم.', 'Classe supprimée.'), 'info');
                }}
                onExportClassesCsv={
                  permissions.canExportData ? () => handleExportCsvKind('classes') : undefined
                }
                onChangeRoomStatus={(roomId: number, status: RoomStatus) => {
                  if (!guard(permissions.canEditClassesRooms)) return;
                  setRooms((prev) => prev.map((r) => (r.id === roomId ? { ...r, status } : r)));
                }}
                onEnter3DRoom={handleEnter3DRoom}
                onNavigate={handleNavigate}
              />
            )}

            {activeSection === 'schedule' && (
              <ScheduleSection
                schedule={visibleSchedule}
                teachers={teachers}
                rooms={rooms}
                onAddLesson={(lesson) => {
                  if (!guard(permissions.canEditSchedule)) return;
                  setSchedule((prev) => [...prev, { ...lesson, id: Date.now() }]);
                }}
                onDeleteLesson={(id) => {
                  if (!guard(permissions.canEditSchedule)) return;
                  setSchedule((prev) => prev.filter((l) => l.id !== id));
                }}
                notify={notify}
              />
            )}

            {activeSection === 'attendance' && (
              <AttendanceSection
                students={visibleStudents}
                attendance={visibleAttendance}
                onSetAttendance={handleSetAttendance}
                onMarkAllPresent={handleMarkAllPresent}
                onExportCsv={
                  permissions.canExportData ? () => handleExportCsvKind('attendance') : undefined
                }
              />
            )}

            {activeSection === 'exams' && (
              <ExamsSection
                exams={visibleExams}
                onAddExam={(ex) => {
                  if (!guard(permissions.canEditExamsGrades)) return;
                  setExams((prev) => [...prev, { ...ex, id: Date.now() }]);
                }}
                onDeleteExam={(id) => {
                  if (!guard(permissions.canEditExamsGrades)) return;
                  setExams((prev) => prev.filter((e) => e.id !== id));
                }}
                grades={visibleGrades}
                onAddGrade={(g) => {
                  if (!guard(permissions.canEditExamsGrades)) return;
                  setGrades((prev) => [...prev, { ...g, id: Date.now() }]);
                }}
                onUpdateGrade={(id, patch) => {
                  if (!guard(permissions.canEditExamsGrades)) return;
                  setGrades((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
                }}
                onDeleteGrade={(id) => {
                  if (!guard(permissions.canEditExamsGrades)) return;
                  setGrades((prev) => prev.filter((g) => g.id !== id));
                }}
                students={visibleStudents}
                attendance={visibleAttendance}
                rooms={rooms}
                notify={notify}
                onExportCsv={
                  permissions.canExportData ? () => handleExportCsvKind('grades') : undefined
                }
              />
            )}

            {activeSection === 'affairs' && (
              <AffairsSection
                students={visibleStudents}
                staff={staff}
                canEditAffairs={permissions.canEditAffairs}
                canDeleteAffairs={permissions.canDeleteAffairs}
                canIssueCouncil={permissions.canIssueCouncil}
                onExportSanctionsCsv={
                  permissions.canExportData ? () => handleExportCsvKind('sanctions') : undefined
                }
                onExportCorrespondenceCsv={
                  permissions.canExportData ? () => handleExportCsvKind('correspondence') : undefined
                }
                dialogues={visibleDialogues}
                onAddDialogue={(d) => {
                  if (!guard(permissions.canEditAffairs)) return -1;
                  const newId = Date.now();
                  setDialogues((prev) => [...prev, { ...d, id: newId, messages: [] }]);
                  logEvent(`فتح حوار إداري بخصوص التلميذ ${d.studentName} (${d.topic}).`);
                  return newId;
                }}
                onAddDialogueMessage={(dialogueId, sender: DialogueMessage['sender'], text) => {
                  if (!guard(permissions.canEditAffairs)) return;
                  const time = new Date().toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  setDialogues((prev) =>
                    prev.map((d) =>
                      d.id === dialogueId
                        ? { ...d, messages: [...d.messages, { id: Date.now(), sender, text, time }] }
                        : d
                    )
                  );
                }}
                onUpdateDialogueStatus={(dialogueId, status) => {
                  if (!guard(permissions.canEditAffairs)) return;
                  setDialogues((prev) =>
                    prev.map((d) => (d.id === dialogueId ? { ...d, status } : d))
                  );
                }}
                onDeleteDialogue={(id) => {
                  if (!guard(permissions.canDeleteAffairs)) return;
                  setDialogues((prev) => prev.filter((d) => d.id !== id));
                }}
                sanctions={visibleSanctions}
                onAddSanction={(s) => {
                  if (!guard(permissions.canEditAffairs)) return;
                  setSanctions((prev) => [...prev, { ...s, id: Date.now() }]);
                  logEvent(`تسجيل عقوبة (${s.type}) في حق التلميذ ${s.studentName}.`);
                }}
                onToggleSanctionNotified={(id) => {
                  if (!guard(permissions.canEditAffairs)) return;
                  setSanctions((prev) =>
                    prev.map((s) =>
                      s.id === id ? { ...s, notifiedParent: !s.notifiedParent } : s
                    )
                  );
                }}
                onDeleteSanction={(id) => {
                  if (!guard(permissions.canDeleteAffairs)) return;
                  setSanctions((prev) => prev.filter((s) => s.id !== id));
                }}
                correspondence={visibleCorrespondence}
                onAddCorrespondence={(c) => {
                  if (!guard(permissions.canEditAffairs)) return;
                  const year = new Date().getFullYear();
                  const seq = String(correspondence.length + 1).padStart(3, '0');
                  const reference = `م-${year}/${seq}`;
                  setCorrespondence((prev) => [...prev, { ...c, id: Date.now(), reference }]);
                  logEvent(`تحرير مراسلة إدارية (${c.kind}) — ${reference}.`);
                }}
                onUpdateCorrespondenceStatus={(id, status) => {
                  if (!guard(permissions.canEditAffairs)) return;
                  setCorrespondence((prev) =>
                    prev.map((c) => (c.id === id ? { ...c, status } : c))
                  );
                }}
                onDeleteCorrespondence={(id) => {
                  if (!guard(permissions.canDeleteAffairs)) return;
                  setCorrespondence((prev) => prev.filter((c) => c.id !== id));
                }}
                decisions={decisions}
                onAddDecision={(d) => {
                  if (!guard(permissions.canIssueCouncil)) return;
                  const year = new Date().getFullYear();
                  const seq = String(decisions.length + 1).padStart(2, '0');
                  const decisionNumber = `ق-${year}/${seq}`;
                  setDecisions((prev) => [
                    ...prev,
                    { ...d, id: Date.now(), decisionNumber, director: DIRECTOR_NAME },
                  ]);
                  logEvent(
                    `إصدار قرار ${d.councilType} (${decisionNumber}) للتلميذ ${d.studentName}: ${d.decision}.`
                  );
                }}
                onDeleteDecision={(id) => {
                  if (!guard(permissions.canIssueCouncil)) return;
                  setDecisions((prev) => prev.filter((d) => d.id !== id));
                }}
                notify={notify}
                confirm={setConfirmOpts}
              />
            )}

            {activeSection === 'library' && (
              <LibrarySection
                books={books}
                onAddBook={(b) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  setBooks((prev) => [...prev, { ...b, id: Date.now() }]);
                }}
                onDeleteBook={(id) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  setBooks((prev) => prev.filter((b) => b.id !== id));
                }}
                loans={loans}
                onBorrowBook={(bookId, studentId, studentName) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  const book = books.find((b) => b.id === bookId);
                  if (!book) return;
                  setLoans((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      bookId,
                      bookTitle: book.title,
                      studentId,
                      studentName,
                      borrowDate: getTodayISO(),
                      returned: false,
                    },
                  ]);
                  completeMission('m-library');
                }}
                onReturnBook={(loanId) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  setLoans((prev) =>
                    prev.map((l) =>
                      l.id === loanId ? { ...l, returned: true, returnDate: getTodayISO() } : l
                    )
                  );
                }}
                students={students}
                teachers={teachers}
                teacherPresenceLog={teacherPresenceLog}
                onAddTeacherPresence={(teacherName) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  const now = new Date();
                  setTeacherPresenceLog((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      teacherName,
                      date: now.toLocaleDateString('fr-FR'),
                      time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                    },
                  ]);
                  completeMission('m-teachers');
                }}
                onDeleteTeacherPresence={(id) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  setTeacherPresenceLog((prev) => prev.filter((p) => p.id !== id));
                }}
                teacherAnnouncements={teacherAnnouncements}
                onAddAnnouncement={(text) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  const now = new Date();
                  setTeacherAnnouncements((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      text,
                      date: now.toLocaleDateString('fr-FR'),
                      time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                    },
                  ]);
                  completeMission('m-teachers');
                }}
                onDeleteAnnouncement={(id) => {
                  if (!guard(permissions.canEditLibrary)) return;
                  setTeacherAnnouncements((prev) => prev.filter((a) => a.id !== id));
                }}
                onEnter3DRoom={handleEnter3DRoom}
                notify={notify}
              />
            )}

            {activeSection === 'security' && (
              <SecuritySection
                gateOpen={gateOpen}
                onToggleGate={handleToggleGate}
                canEdit={permissions.canEditSecurity}
                canToggleGate={permissions.canToggleGate}
                onExportCsv={
                  permissions.canExportData ? () => handleExportCsvKind('visitors') : undefined
                }
                visitors={visitors}
                onAddVisitor={(v) => {
                  if (!guard(permissions.canEditSecurity)) return;
                  const entryTime = new Date().toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  setVisitors((prev) => [
                    ...prev,
                    { ...v, id: Date.now(), entryTime, date: getTodayISO() },
                  ]);
                }}
                onExitVisitor={(id) => {
                  if (!guard(permissions.canEditSecurity)) return;
                  const exitTime = new Date().toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  setVisitors((prev) =>
                    prev.map((v) => (v.id === id ? { ...v, exitTime } : v))
                  );
                }}
                passes={passes}
                onAddPass={(p) => {
                  if (!guard(permissions.canEditSecurity)) return;
                  const time = new Date().toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  setPasses((prev) => [...prev, { ...p, id: Date.now(), time, date: getTodayISO() }]);
                }}
                notify={notify}
              />
            )}

            {activeSection === 'ceremony' && (
              <CeremonySection
                clockText={clockText}
                students={isGuard ? [] : visibleStudents}
                presentStudentsCount={isGuard ? 0 : presentStudentsCount}
                teachersCount={isGuard ? 0 : teachers.length}
                staffCount={isGuard ? 0 : staff.length}
                gateOpen={gateOpen}
                ceremonyRunning={ceremonyRunning}
                ceremonyStep={ceremonyStep}
                flagHeight={flagHeight}
                onStartCeremony={handleStartCeremony}
                onStopCeremony={handleStopCeremony}
                history={ceremonyHistory}
                notify={notify}
              />
            )}

            {activeSection === 'activities' && (
              <ActivitiesSection
                clubs={clubs}
                onAddClub={(c) => {
                  if (!guard(permissions.canEditActivities)) return;
                  setClubs((prev) => [...prev, { ...c, id: Date.now(), members: [] }]);
                }}
                onDeleteClub={(id) => {
                  if (!guard(permissions.canEditActivities)) return;
                  setClubs((prev) => prev.filter((c) => c.id !== id));
                }}
                onJoinClub={(clubId, studentId) => {
                  if (!guard(permissions.canEditActivities)) return false;
                  const club = clubs.find((c) => c.id === clubId);
                  const st = students.find((s) => s.id === studentId);
                  if (!club || !st) return false;
                  if (club.members.some((m) => m.studentId === st.id)) return false;
                  setClubs((prev) =>
                    prev.map((c) =>
                      c.id === clubId
                        ? {
                            ...c,
                            members: [...c.members, { studentId: st.id, studentName: st.name }],
                          }
                        : c
                    )
                  );
                  return true;
                }}
                onRemoveMember={(clubId, studentId) => {
                  if (!guard(permissions.canEditActivities)) return;
                  setClubs((prev) =>
                    prev.map((c) =>
                      c.id === clubId
                        ? { ...c, members: c.members.filter((m) => m.studentId !== studentId) }
                        : c
                    )
                  );
                }}
                activities={activities}
                onAddActivity={(a) => {
                  if (!guard(permissions.canEditActivities)) return;
                  setActivities((prev) => [...prev, { ...a, id: Date.now(), status: 'مبرمج' }]);
                }}
                onCompleteActivity={(id) => {
                  if (!guard(permissions.canEditActivities)) return;
                  setActivities((prev) =>
                    prev.map((a) => (a.id === id ? { ...a, status: 'منجز' } : a))
                  );
                }}
                onDeleteActivity={(id) => {
                  if (!guard(permissions.canEditActivities)) return;
                  setActivities((prev) => prev.filter((a) => a.id !== id));
                }}
                students={students}
                notify={notify}
                confirm={setConfirmOpts}
              />
            )}

            {activeSection === 'administration' && (
              <AdministrationSection
                students={visibleStudents}
                teachers={teachers}
                staff={staff}
                rooms={rooms}
                classes={classes}
                attendance={visibleAttendance}
                completedMissions={completedMissions}
                onToggleMission={toggleMission}
                disciplineRecords={visibleDiscipline}
                onAddDiscipline={(rec) => {
                  if (!guard(permissions.canEditDiscipline)) return;
                  const now = new Date();
                  setDisciplineRecords((prev) => [
                    ...prev,
                    {
                      ...rec,
                      id: Date.now(),
                      date: getTodayISO(),
                      time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                    },
                  ]);
                  logEvent(`تسجيل حالة انضباط (${rec.type}) للتلميذ ${rec.studentName}.`);
                  completeMission('m-supervisor');
                }}
                onDeleteDiscipline={(id) => {
                  if (!guard(permissions.canEditDiscipline)) return;
                  setDisciplineRecords((prev) => prev.filter((r) => r.id !== id));
                }}
                onExportJson={handleExportJson}
                onImportJson={handleImportJson}
                onResetData={handleResetAll}
                onEnter3DRoom={handleEnter3DRoom}
                onNavigate={handleNavigate}
                notify={notify}
                session={session}
                users={users}
                onRefreshUsers={handleRefreshUsers}
                onUpgradeDemoSession={handleUpgradeDemoSession}
                canManageUsers={permissions.canManageUsers}
                canCreateBackup={permissions.canCreateBackup}
                canRestoreOrReset={permissions.canRestoreOrReset}
                canEditDiscipline={permissions.canEditDiscipline}
                canExportData={permissions.canExportData}
                storageBackend={storageBackend}
                storagePersisted={storagePersisted}
                lastSavedAt={lastSavedAt}
                backups={backups}
                onCreateBackup={handleCreateManualBackup}
                onRestoreBackup={handleRestoreBackup}
                onDeleteBackup={handleDeleteBackup}
                onExportCsvKind={handleExportCsvKind}
                pendingSyncCount={rolePendingCount}
                openConflictsCount={roleOpenConflictsCount}
                auditLogCount={auditLog.length}
                lastSyncedAt={lastSyncedAt}
                onOpenSyncCenter={handleOpenSyncCenter}
                onAudit={(summaryAr, summaryFr, action) =>
                  recordAudit('auth', action, summaryAr, summaryFr)
                }
                onAccountCreated={(created) => {
                  void trackPlayerEvent({
                    eventType: 'account_created',
                    accountName: created.displayName,
                    accountRole: created.role,
                  }).then(() => setStatsRefreshTick((t) => t + 1));
                }}
                statsRefreshTrigger={statsRefreshTick}
              />
            )}
          </main>
        </div>

        {showAuthModal && (
          <AuthGate
            existingUsersCount={users.length}
            initialMode={authMode}
            onAuthenticated={handleAuthenticated}
            onContinueAsGuest={() => setShowAuthModal(false)}
            onAccountsCleared={async () => {
              await handleRefreshUsers();
              recordAudit(
                'auth',
                'delete',
                'إزالة الحسابات المحلية والعودة لوضع اللعب المفتوح',
                'Suppression des comptes locaux'
              );
              notify(
                pick(
                  'تم حذف الحساب القديم بنجاح. يمكنك الآن إنشاء حسابك الجديد.',
                  'Ancien compte supprimé. Vous pouvez maintenant créer un nouveau compte.'
                ),
                'success'
              );
            }}
          />
        )}

        {syncCenterOpen && (
          <SyncCenterPanel
            open={syncCenterOpen}
            initialTab={syncCenterTab}
            onClose={() => setSyncCenterOpen(false)}
            session={session}
            connectionState={syncConnectionState}
            isOnline={isOnline}
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            currentDeviceId={deviceId}
            currentDeviceLabel={deviceLabel}
            onRenameDevice={handleRenameDevice}
            queue={syncQueue}
            conflicts={conflicts}
            devices={devices}
            auditLog={auditLog}
            onSyncNow={() => void flushSyncQueue(true)}
            onResolveConflict={handleResolveConflict}
            onExportSyncPackage={handleExportSyncPackage}
            onImportSyncPackage={handleImportSyncPackage}
            canSyncPackage={(!session.isDemo || users.length === 0) && session.role !== 'viewer'}
            canResolveConflicts={(!session.isDemo || users.length === 0) && session.role !== 'viewer'}
          />
        )}

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <ConfirmDialog options={confirmOpts} onClose={() => setConfirmOpts(null)} />
        <OfflineIndicator
          pendingCount={rolePendingCount}
          conflictCount={roleOpenConflictsCount}
          isSyncing={isSyncing}
          onOpenSyncCenter={handleOpenSyncCenter}
        />
      </div>
    </I18nContext.Provider>
  );
}
