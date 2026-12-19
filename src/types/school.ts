export type Language = 'ar' | 'fr';

export type SectionId =
  | 'home'
  | 'building'
  | 'ceremony'
  | 'students'
  | 'teachers'
  | 'staff'
  | 'classrooms'
  | 'schedule'
  | 'attendance'
  | 'exams'
  | 'affairs'
  | 'library'
  | 'security'
  | 'activities'
  | 'administration';

export type BuildingZoneId =
  | 'gate'
  | 'flagpole'
  | 'ground'
  | 'first'
  | 'second'
  | 'library'
  | 'teachers_room'
  | 'director_office'
  | 'supervisors_office';

export type RoomInteriorId =
  | 'director_office'
  | 'supervisors_office'
  | 'teachers_room'
  | 'library'
  | 'classroom'
  | 'computer_lab'
  | 'science_lab'
  | 'physics_lab'
  | 'tech_lab';

export type NpcId =
  | 'director'
  | 'teacher'
  | 'supervisor'
  | 'librarian'
  | 'guard'
  | 'student';

export type CameraPresetId =
  | 'overview'
  | 'gate'
  | 'flagpole'
  | 'library'
  | 'teachers_room'
  | 'aerial';

export type LightingMode = 'morning' | 'noon';
export type ControlMode = 'orbit' | 'walk';

export type AttendanceStatus = 'حاضر' | 'غائب' | 'متأخر';

export type ClassroomCategory =
  | 'ordinary'
  | 'computer'
  | 'technology'
  | 'svt'
  | 'physics'
  | 'polyvalent';

export type RoomStatus = 'available' | 'occupied' | 'maintenance';

export interface SchoolClass {
  id: string;
  name: string;
  nameFr: string;
  level: 'الأولى ثانوي' | 'الثانية ثانوي' | 'الثالثة ثانوي' | 'الرابعة باكالوريا';
  track: string;
}

export interface SchoolRoom {
  id: number;
  code: string;
  name: string;
  nameFr: string;
  floor: 0 | 1 | 2;
  category: ClassroomCategory;
  capacity: number;
  equipmentAr: string;
  equipmentFr: string;
  status: RoomStatus;
  interiorId: RoomInteriorId;
}

export interface Student {
  id: number;
  studentCode: string;
  name: string;
  classId: string;
  className: string;
  dateOfBirth: string; // YYYY-MM-DD
  guardianPhone: string;
  email: string;
  status: 'مرسم' | 'منقطع';
}

export interface AttendanceRecord {
  id: string; // `${studentId}_${date}`
  studentId: number;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  reason?: string;
  justified?: boolean;
}

export interface Teacher {
  id: number;
  name: string;
  subject: string;
  assignedClasses: string[];
  phone: string;
  email: string;
}

export interface TeacherAbsence {
  id: number;
  teacherId: number;
  teacherName: string;
  subject: string;
  date: string;
  reason: string;
}

export interface StaffMember {
  id: number;
  name: string;
  role: string;
  zone: string;
  present: boolean;
  phone?: string;
}

export interface StaffEvent {
  id: number;
  text: string;
  date: string;
  time: string;
}

export interface ScheduleLesson {
  id: number;
  classId: string;
  className: string;
  teacherId: number;
  teacherName: string;
  subject: string;
  day: string;
  time: string;
  roomId: number;
  roomName: string;
}

export interface Exam {
  id: number;
  title: string;
  type: 'فرض مراقبة' | 'فرض تأليفي' | 'الأسبوع المغلق';
  classId: string;
  className: string;
  subject: string;
  date: string;
  time: string;
  roomName: string;
}

export type GradeExamType = 'فرض مراقبة' | 'فرض تأليفي' | 'شفاهي / تطبيقي' | 'امتحان';

export interface GradeRecord {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  subject: string;
  examType: GradeExamType;
  score: number; // 0..20
  coefficient?: number;
  trimester: 'الثلاثي الأول' | 'الثلاثي الثاني' | 'الثلاثي الثالث';
  date: string;
}

export interface LibraryBook {
  id: number;
  title: string;
  author: string;
  category: string;
  totalCopies: number;
}

export interface BookLoan {
  id: number;
  bookId: number;
  bookTitle: string;
  studentId: number;
  studentName: string;
  borrowDate: string;
  returned: boolean;
  returnDate?: string;
}

export interface VisitorLog {
  id: number;
  name: string;
  role: string;
  purpose: string;
  destination: string;
  entryTime: string;
  exitTime?: string;
  date: string;
}

export interface GatePass {
  id: number;
  personName: string;
  kind: 'تأخر' | 'خروج مبكر' | 'إذن إداري';
  note: string;
  time: string;
  date: string;
}

export interface CeremonyRecord {
  id: number;
  date: string;
  time: string;
  manager: string;
  flagBearer: string;
  studentsCount: number;
  description: string;
}

export interface ClubMember {
  studentId: number;
  studentName: string;
}

export interface SchoolClub {
  id: number;
  name: string;
  category: string;
  supervisor: string;
  description: string;
  members: ClubMember[];
}

export interface SchoolActivity {
  id: number;
  name: string;
  category: string;
  date: string;
  location: string;
  responsible: string;
  description: string;
  status: 'مبرمج' | 'منجز';
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'warning' | 'error' | 'info';
}

export interface DisciplineRecord {
  id: number;
  studentName: string;
  className: string;
  type: 'غياب' | 'تأخر' | 'مخالفة';
  details: string;
  date: string;
  time: string;
}

export interface TeacherPresenceEntry {
  id: number;
  teacherName: string;
  date: string;
  time: string;
}

export interface TeacherAnnouncement {
  id: number;
  text: string;
  date: string;
  time: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}
