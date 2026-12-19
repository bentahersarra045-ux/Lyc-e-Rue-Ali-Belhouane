export interface DialogueMessage {
  id: number;
  sender: 'الإدارة' | 'الولي' | 'التلميذ';
  text: string;
  time: string;
}

export interface AdminDialogue {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  participantType: 'ولي أمر' | 'تلميذ' | 'ولي وتلميذ' | 'أستاذ وولي';
  participantName: string;
  topic: string;
  date: string;
  time: string;
  conductedBy: string;
  summary: string;
  outcome: string;
  status: 'مفتوح' | 'قيد المتابعة' | 'مغلق';
  messages: DialogueMessage[];
}

export type SanctionType =
  | 'تنبيه شفهي'
  | 'تنبيه كتابي'
  | 'إنذار'
  | 'توبيخ'
  | 'إقصاء مؤقت'
  | 'إحالة على مجلس التأديب';

export interface DisciplinarySanction {
  id: number;
  studentId: number;
  studentName: string;
  className: string;
  type: SanctionType;
  reason: string;
  date: string;
  issuedBy: string;
  notifiedParent: boolean;
  notes: string;
}

export type CorrespondenceKind =
  | 'استدعاء ولي أمر'
  | 'إشعار غياب'
  | 'إعلام بعقوبة'
  | 'مراسلة إدارية'
  | 'إشعار تشجيع';

export interface AdminCorrespondence {
  id: number;
  reference: string;
  studentId: number;
  studentName: string;
  className: string;
  recipient: string;
  kind: CorrespondenceKind;
  subject: string;
  body: string;
  date: string;
  status: 'مسودة' | 'مرسلة' | 'تم الاستلام';
}

export type CouncilType = 'مجلس التنبيه' | 'مجلس الإقالة والتأديب';

export interface CouncilDecision {
  id: number;
  decisionNumber: string;
  studentId: number;
  studentName: string;
  className: string;
  councilType: CouncilType;
  decision: string;
  durationDays?: number;
  meetingDate: string;
  justification: string;
  director: string;
  members: string;
}
