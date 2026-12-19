import type { UserRole } from './auth';

export type SyncAction = 'create' | 'update' | 'delete' | 'set';

export type SyncConnectionState =
  | 'online_synced'
  | 'syncing'
  | 'pending'
  | 'offline'
  | 'conflict';

export type RecordSyncState = 'synced' | 'pending' | 'conflict';

export interface SyncQueueItem {
  opId: string;
  collectionKey: string;
  recordId: string;
  action: SyncAction;
  summaryAr: string;
  summaryFr: string;
  payload: unknown;
  basePayload: unknown;
  baseVersion: number;
  baseUpdatedAt: string | null;
  clientUpdatedAt: string;
  deviceId: string;
  deviceLabel: string;
  actorName: string;
  actorRole: UserRole;
  status: 'pending' | 'failed';
  retries: number;
  lastError?: string;
}

export interface RecordSyncMeta {
  key: string; // `${collectionKey}::${recordId}`
  collectionKey: string;
  recordId: string;
  version: number;
  updatedAt: string;
  updatedBy: string;
  deviceId: string;
  syncState: RecordSyncState;
  snapshot: unknown;
}

export interface SyncConflict {
  id: string;
  collectionKey: string;
  recordId: string;
  label: string;
  detectedAt: string;
  localVersion: number;
  localUpdatedAt: string;
  localActor: string;
  localDevice: string;
  localData: unknown;
  remoteVersion: number;
  remoteUpdatedAt: string;
  remoteActor: string;
  remoteDevice: string;
  remoteData: unknown;
  baseData: unknown;
  diffFields: string[];
  status: 'open' | 'resolved';
  resolution?: 'local' | 'remote' | 'merged';
  resolvedAt?: string;
  resolvedBy?: string;
}

export type AuditCategory = 'data' | 'sync' | 'conflict' | 'auth' | 'backup';

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'sync'
  | 'resolve'
  | 'login'
  | 'logout'
  | 'role'
  | 'export'
  | 'import'
  | 'restore';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  deviceId: string;
  deviceLabel: string;
  category: AuditCategory;
  action: AuditAction;
  collectionKey?: string;
  recordId?: string;
  summaryAr: string;
  summaryFr: string;
  offline: boolean;
}

export interface DeviceSyncInfo {
  deviceId: string;
  label: string;
  isCurrent?: boolean;
  lastSeenAt: string;
  lastSyncedAt: string | null;
  online: boolean;
  pendingCount: number;
  conflictCount: number;
  lastActor: string;
  lastRole: UserRole;
  platform: string;
}

export interface SyncPackageV1 {
  format: 'iab_sync_delta_v1';
  exportedAt: string;
  sourceDevice: DeviceSyncInfo;
  exportedBy: string;
  exportedRole: UserRole;
  collections: Record<string, unknown>;
  meta: RecordSyncMeta[];
  operations: SyncQueueItem[];
  audit: AuditLogEntry[];
}

export const COLLECTION_LABELS: Record<string, { ar: string; fr: string }> = {
  school_gate_open: { ar: 'حالة البوابة الرئيسية', fr: 'État du portail' },
  school_classes_v1: { ar: 'الأقسام', fr: 'Classes' },
  school_students_v3: { ar: 'التلاميذ', fr: 'Élèves' },
  student_attendance_v4: { ar: 'الحضور والغياب', fr: 'Présences' },
  school_teachers_v3: { ar: 'الأساتذة', fr: 'Enseignants' },
  teacher_absences_v2: { ar: 'غيابات الأساتذة', fr: 'Absences enseignants' },
  school_staff_v2: { ar: 'القيمون والإدارة', fr: 'Surveillants & admin' },
  staff_events_v2: { ar: 'السجل اليومي للإدارة', fr: 'Journal administratif' },
  school_rooms_v3: { ar: 'القاعات والمرافق', fr: 'Salles & locaux' },
  school_schedule_v3: { ar: 'الجداول الدراسية', fr: 'Emplois du temps' },
  school_exams_v3: { ar: 'الامتحانات', fr: 'Examens' },
  school_grades_v3: { ar: 'الأعداد والمعدلات', fr: 'Notes & résultats' },
  library_books: { ar: 'كتب المكتبة', fr: 'Livres' },
  library_loans: { ar: 'إعارات المكتبة', fr: 'Prêts bibliothèque' },
  security_visitors: { ar: 'سجل الزوار', fr: 'Registre visiteurs' },
  security_passes: { ar: 'أذون البوابة', fr: 'Autorisations portail' },
  ceremony_history: { ar: 'سجل تحية العلم', fr: 'Salut au drapeau' },
  school_clubs: { ar: 'النوادي المدرسية', fr: 'Clubs scolaires' },
  school_activities: { ar: 'الأنشطة المدرسية', fr: 'Activités scolaires' },
  admin_dialogues_v3: { ar: 'الحوارات الإدارية', fr: 'Dialogues' },
  admin_sanctions: { ar: 'العقوبات التأديبية', fr: 'Sanctions' },
  admin_correspondence: { ar: 'المراسلات والاستدعاءات', fr: 'Correspondances' },
  council_decisions: { ar: 'قرارات المجالس', fr: 'Décisions de conseil' },
  school_missions_v2: { ar: 'مهام المدير', fr: 'Missions' },
  school_discipline_v1: { ar: 'سجل الانضباط', fr: 'Registre discipline' },
  teachers_room_presence_v1: { ar: 'حضور الأساتذة بالقاعة', fr: 'Présence salle profs' },
  teachers_room_announcements_v1: { ar: 'إعلانات الأساتذة', fr: 'Annonces enseignants' },
};

export const GUARD_ALLOWED_SYNC_KEYS: ReadonlySet<string> = new Set([
  'security_visitors',
  'security_passes',
  'school_gate_open',
  'ceremony_history',
]);

export const FIELD_LABELS_AR: Record<string, string> = {
  name: 'الاسم',
  studentCode: 'المعرّف',
  className: 'القسم',
  classId: 'رمز القسم',
  dateOfBirth: 'تاريخ الولادة',
  guardianPhone: 'هاتف الولي',
  email: 'البريد الإلكتروني',
  status: 'الحالة',
  reason: 'السبب',
  justified: 'مبرّر',
  date: 'التاريخ',
  time: 'الوقت',
  subject: 'المادة',
  phone: 'الهاتف',
  role: 'الصفة / الرتبة',
  zone: 'نقطة العمل',
  present: 'الحضور',
  score: 'العدد',
  coefficient: 'الضارب',
  trimester: 'الثلاثي',
  examType: 'نوع الفرض',
  purpose: 'سبب الزيارة',
  destination: 'الوجهة',
  entryTime: 'وقت الدخول',
  exitTime: 'وقت الخروج',
  personName: 'الاسم',
  kind: 'النوع',
  note: 'ملاحظة',
  details: 'التفاصيل',
  type: 'النوع',
  summary: 'الملخص',
  outcome: 'النتيجة',
  notes: 'ملاحظات',
  notifiedParent: 'إعلام الولي',
  title: 'العنوان',
  author: 'المؤلف',
  totalCopies: 'عدد النسخ',
  returned: 'مُرجع',
  returnDate: 'تاريخ الإرجاع',
  text: 'النص',
};
