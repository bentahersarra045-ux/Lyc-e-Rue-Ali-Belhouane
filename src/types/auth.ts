import type { Language, SectionId } from './school';

export type UserRole =
  | 'director'
  | 'general_supervisor'
  | 'nadher'
  | 'first_supervisor'
  | 'supervisor'
  | 'dorm_supervisor'
  | 'certificates_office'
  | 'student_affairs_office'
  | 'teacher_absences_office'
  | 'printing_office'
  | 'admin'
  | 'economist'
  | 'accountant'
  | 'guard'
  | 'viewer';

export interface UserRoleGroup {
  id: string;
  labelAr: string;
  labelFr: string;
  roles: UserRole[];
}

export const USER_ROLE_GROUPS: UserRoleGroup[] = [
  {
    id: 'direction',
    labelAr: 'الإدارة العليا',
    labelFr: 'Direction',
    roles: ['director'],
  },
  {
    id: 'supervisors',
    labelAr: 'رتب القيمين',
    labelFr: 'Corps de surveillance',
    roles: ['general_supervisor', 'nadher', 'first_supervisor', 'supervisor', 'dorm_supervisor'],
  },
  {
    id: 'administration',
    labelAr: 'أعضاء ومكاتب الإدارة',
    labelFr: 'Bureaux administratifs',
    roles: [
      'certificates_office',
      'student_affairs_office',
      'teacher_absences_office',
      'printing_office',
      'admin',
    ],
  },
  {
    id: 'accounting',
    labelAr: 'خلية المحاسبة',
    labelFr: 'Cellule de comptabilité',
    roles: ['economist', 'accountant'],
  },
  {
    id: 'other',
    labelAr: 'الحراسة والاطلاع',
    labelFr: 'Sécurité et consultation',
    roles: ['guard', 'viewer'],
  },
];

export type AccountTier = 'director' | 'supervisor' | 'guard' | 'admin' | 'viewer';

export function isSupervisorRole(role: UserRole): boolean {
  return (
    role === 'general_supervisor' ||
    role === 'nadher' ||
    role === 'first_supervisor' ||
    role === 'supervisor' ||
    role === 'dorm_supervisor'
  );
}

export function getAccountTier(role: UserRole): AccountTier {
  if (role === 'director') return 'director';
  if (isSupervisorRole(role)) return 'supervisor';
  if (role === 'guard') return 'guard';
  if (role === 'viewer') return 'viewer';
  return 'admin';
}

export interface LocalUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  allowedClasses?: string[];
  passwordHash: string;
  salt: string;
  iterations: number;
  active: boolean;
  createdAt: string;
}

export type PublicUser = Omit<LocalUserRecord, 'passwordHash' | 'salt' | 'iterations'>;

export interface AuthSession {
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
  allowedClasses?: string[];
  isDemo: boolean;
  signedInAt: string;
}

export interface RolePermissions {
  allowedSections: SectionId[];
  canManageUsers: boolean;
  canEditStudents: boolean;
  canEditTeachers: boolean;
  canEditStaff: boolean;
  canEditClassesRooms: boolean;
  canEditSchedule: boolean;
  canEditAttendance: boolean;
  canEditExamsGrades: boolean;
  canEditLibrary: boolean;
  canEditSecurity: boolean;
  canToggleGate: boolean;
  canRunCeremony: boolean;
  canEditActivities: boolean;
  canEditAffairs: boolean;
  canDeleteAffairs: boolean;
  canIssueCouncil: boolean;
  canEditDiscipline: boolean;
  canExportData: boolean;
  canCreateBackup: boolean;
  canRestoreOrReset: boolean;
}

const ALL_SECTIONS: SectionId[] = [
  'home',
  'building',
  'ceremony',
  'students',
  'teachers',
  'staff',
  'classrooms',
  'schedule',
  'attendance',
  'exams',
  'affairs',
  'library',
  'security',
  'activities',
  'administration',
];

const SUPERVISOR_SECTIONS: SectionId[] = [
  'home',
  'building',
  'ceremony',
  'students',
  'staff',
  'classrooms',
  'schedule',
  'attendance',
  'affairs',
  'library',
  'security',
  'activities',
  'administration',
];

export const ROLE_LABELS: Record<UserRole, { ar: string; fr: string; descAr: string; descFr: string }> = {
  director: {
    ar: 'مدير المعهد',
    fr: 'Directeur',
    descAr: 'صلاحيات كاملة تشمل الحسابات وقرارات المجالس والنسخ الاحتياطي والاسترجاع.',
    descFr: 'Accès complet : comptes, décisions du conseil, sauvegardes et restauration.',
  },
  general_supervisor: {
    ar: 'القيم العام',
    fr: 'Surveillant général',
    descAr: 'الإشراف على القيمين والحضور والانضباط والحوارات وحراسة البوابة ومراسم تحية العلم.',
    descFr: 'Supervision des surveillants, absences, discipline, dialogues, portail et cérémonie.',
  },
  nadher: {
    ar: 'الناظر',
    fr: 'Censeur / Nadher',
    descAr: 'الإشراف البيداغوجي والتنظيمي على الجداول والأقسام والامتحانات والحضور والانضباط.',
    descFr: 'Supervision pédagogique et organisationnelle : emplois, salles, examens, absences et discipline.',
  },
  first_supervisor: {
    ar: 'قيم أول',
    fr: 'Premier surveillant',
    descAr: 'تسجيل الحضور والانضباط والحوارات والعقوبات ومتابعة البوابة والأنشطة.',
    descFr: 'Suivi des absences, discipline, dialogues, sanctions, portail et activités.',
  },
  supervisor: {
    ar: 'قيّم',
    fr: 'Surveillant',
    descAr: 'تسجيل الحضور والانضباط والحوارات والعقوبات وحراسة البوابة ومراسم تحية العلم.',
    descFr: 'Suivi des absences, discipline, dialogues, sanctions, portail et cérémonie.',
  },
  dorm_supervisor: {
    ar: 'قيم المبيت',
    fr: 'Surveillant d’internat',
    descAr: 'متابعة حضور التلاميذ بالمبيت والحوارات وأمن البوابة والأنشطة.',
    descFr: 'Suivi des présences à l’internat, dialogues, sécurité du portail et activités.',
  },
  certificates_office: {
    ar: 'مكتب الشهائد المدرسية',
    fr: 'Bureau des certificats scolaires',
    descAr: 'إعداد وتحيين بيانات التلاميذ والمراسلات المتعلقة بالشهائد المدرسية والتصدير.',
    descFr: 'Gestion des fiches élèves, correspondances liées aux certificats scolaires et exports.',
  },
  student_affairs_office: {
    ar: 'مكتب شؤون التلاميذ',
    fr: 'Bureau des affaires des élèves',
    descAr: 'متابعة ملفات التلاميذ والحضور والانضباط وشؤون الأولياء والمراسلات والتصدير.',
    descFr: 'Suivi des dossiers élèves, absences, discipline, affaires des parents et exports.',
  },
  teacher_absences_office: {
    ar: 'مكتب غيابات الأساتذة وشؤون التلاميذ',
    fr: 'Bureau des absences enseignants & élèves',
    descAr: 'تسجيل ومتابعة غيابات الأساتذة وملفات التلاميذ والحضور والمراسلات والتصدير.',
    descFr: 'Suivi des absences des enseignants, dossiers élèves, présences et exports.',
  },
  printing_office: {
    ar: 'مكتب الطباعة (الدروس والفروض)',
    fr: 'Bureau d’impression (cours & devoirs)',
    descAr: 'الاطلاع على الجداول والامتحانات والمكتبة وطباعة وتصدير الوثائق دون تعديل الأعداد.',
    descFr: 'Consultation des emplois, examens et bibliothèque pour impression et export sans modifier les notes.',
  },
  admin: {
    ar: 'إداري (كاتب إدارة)',
    fr: 'Administrateur',
    descAr: 'تسيير التلاميذ والأساتذة والأقسام والجداول والأعداد والحضور والمراسلات والتصدير.',
    descFr: 'Gestion des élèves, enseignants, classes, emplois, notes, absences et exports.',
  },
  economist: {
    ar: 'المقتصد (خلية المحاسبة)',
    fr: 'Économe (Comptabilité)',
    descAr: 'متابعة القاعات والمرافق وملفات الإطارات وإنشاء النسخ الاحتياطية وتصدير البيانات.',
    descFr: 'Suivi des locaux et équipements, effectifs, sauvegardes et exports.',
  },
  accountant: {
    ar: 'المحاسب (خلية المحاسبة)',
    fr: 'Comptable (Comptabilité)',
    descAr: 'الاطلاع على الإحصائيات وملفات الإطارات وإنشاء النسخ الاحتياطية وتصدير التقارير.',
    descFr: 'Consultation des statistiques et effectifs, sauvegardes et exports de rapports.',
  },
  guard: {
    ar: 'حارس / أمن',
    fr: 'Agent de sécurité',
    descAr: 'تسجيل دخول وخروج الزوار وأذونات البوابة وفتح/إغلاق البوابة الرئيسية.',
    descFr: 'Registre des visiteurs, autorisations de sortie et gestion du portail.',
  },
  viewer: {
    ar: 'مُطّلع (قراءة فقط)',
    fr: 'Lecteur (consultation)',
    descAr: 'الاطلاع على لوحة القيادة والمعهد ثلاثي الأبعاد دون صلاحية التعديل.',
    descFr: 'Consultation du tableau de bord et du campus 3D sans modification.',
  },
};

export function getRoleLabel(role: UserRole, lang: Language): string {
  return ROLE_LABELS[role]?.[lang] ?? role;
}

function makePermissions(
  allowedSections: SectionId[],
  overrides: Partial<Omit<RolePermissions, 'allowedSections'>> = {}
): RolePermissions {
  return {
    allowedSections,
    canManageUsers: false,
    canEditStudents: false,
    canEditTeachers: false,
    canEditStaff: false,
    canEditClassesRooms: false,
    canEditSchedule: false,
    canEditAttendance: false,
    canEditExamsGrades: false,
    canEditLibrary: false,
    canEditSecurity: false,
    canToggleGate: false,
    canRunCeremony: false,
    canEditActivities: false,
    canEditAffairs: false,
    canDeleteAffairs: false,
    canIssueCouncil: false,
    canEditDiscipline: false,
    canExportData: false,
    canCreateBackup: false,
    canRestoreOrReset: false,
    ...overrides,
  };
}

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'director':
      return makePermissions(ALL_SECTIONS, {
        canManageUsers: true,
        canEditStudents: true,
        canEditTeachers: true,
        canEditStaff: true,
        canEditClassesRooms: true,
        canEditSchedule: true,
        canEditAttendance: true,
        canEditExamsGrades: true,
        canEditLibrary: true,
        canEditSecurity: true,
        canToggleGate: true,
        canRunCeremony: true,
        canEditActivities: true,
        canEditAffairs: true,
        canDeleteAffairs: true,
        canIssueCouncil: true,
        canEditDiscipline: true,
        canExportData: true,
        canCreateBackup: true,
        canRestoreOrReset: true,
      });
    case 'admin':
      return makePermissions(ALL_SECTIONS, {
        canEditStudents: true,
        canEditTeachers: true,
        canEditStaff: true,
        canEditClassesRooms: true,
        canEditSchedule: true,
        canEditAttendance: true,
        canEditExamsGrades: true,
        canEditLibrary: true,
        canEditSecurity: true,
        canToggleGate: true,
        canRunCeremony: true,
        canEditActivities: true,
        canEditAffairs: true,
        canEditDiscipline: true,
        canExportData: true,
        canCreateBackup: true,
      });
    case 'nadher':
      return makePermissions(ALL_SECTIONS, {
        canEditStaff: true,
        canEditClassesRooms: true,
        canEditSchedule: true,
        canEditAttendance: true,
        canEditExamsGrades: true,
        canEditAffairs: true,
        canEditDiscipline: true,
        canRunCeremony: true,
        canEditActivities: true,
        canExportData: true,
      });
    case 'general_supervisor':
    case 'first_supervisor':
    case 'supervisor':
      return makePermissions(SUPERVISOR_SECTIONS, {
        canEditStaff: role === 'general_supervisor',
        canEditAttendance: true,
        canEditLibrary: true,
        canEditSecurity: true,
        canToggleGate: true,
        canRunCeremony: true,
        canEditActivities: true,
        canEditAffairs: true,
        canEditDiscipline: true,
        canExportData: true,
      });
    case 'dorm_supervisor':
      return makePermissions(
        ['home', 'building', 'ceremony', 'students', 'staff', 'attendance', 'affairs', 'security', 'activities'],
        {
          canEditAttendance: true,
          canEditAffairs: true,
          canEditSecurity: true,
          canToggleGate: true,
        }
      );
    case 'certificates_office':
      return makePermissions(
        ['home', 'building', 'students', 'classrooms', 'exams', 'affairs', 'administration'],
        {
          canEditStudents: true,
          canEditAffairs: true,
          canExportData: true,
        }
      );
    case 'student_affairs_office':
      return makePermissions(
        ['home', 'building', 'students', 'classrooms', 'schedule', 'attendance', 'exams', 'affairs', 'activities'],
        {
          canEditStudents: true,
          canEditAttendance: true,
          canEditAffairs: true,
          canEditDiscipline: true,
          canExportData: true,
        }
      );
    case 'teacher_absences_office':
      return makePermissions(
        ['home', 'building', 'students', 'teachers', 'schedule', 'attendance', 'affairs', 'library'],
        {
          canEditTeachers: true,
          canEditStudents: true,
          canEditAttendance: true,
          canEditAffairs: true,
          canExportData: true,
        }
      );
    case 'printing_office':
      return makePermissions(
        ['home', 'building', 'schedule', 'exams', 'library', 'classrooms', 'activities'],
        {
          canExportData: true,
        }
      );
    case 'economist':
      return makePermissions(
        ['home', 'building', 'staff', 'classrooms', 'students', 'teachers', 'administration'],
        {
          canEditClassesRooms: true,
          canExportData: true,
          canCreateBackup: true,
        }
      );
    case 'accountant':
      return makePermissions(
        ['home', 'building', 'staff', 'students', 'teachers', 'administration'],
        {
          canExportData: true,
          canCreateBackup: true,
        }
      );
    case 'guard':
      return makePermissions(['home', 'building', 'ceremony', 'security'], {
        canEditSecurity: true,
        canToggleGate: true,
        canExportData: true,
      });
    case 'viewer':
    default:
      return makePermissions(['home', 'building', 'ceremony', 'classrooms', 'schedule', 'activities']);
  }
}
