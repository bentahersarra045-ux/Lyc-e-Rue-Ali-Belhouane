import { createContext, useContext } from 'react';
import type { Language } from '../types/school';

export const SUBJECT_FR: Record<string, string> = {
  'العربية': 'Arabe',
  'الفرنسية': 'Français',
  'الإنجليزية': 'Anglais',
  'الرياضيات': 'Mathématiques',
  'الإعلامية': 'Informatique',
  'علوم الحياة والأرض': 'SVT',
  'الفيزياء': 'Physique-Chimie',
  'التكنولوجيا': 'Technologie',
  'التاريخ': 'Histoire',
  'الجغرافيا': 'Géographie',
  'التربية الإسلامية': 'Éducation islamique',
  'التربية المدنية': 'Éducation civique',
  'التربية البدنية': 'Éducation physique',
  'الفلسفة': 'Philosophie',
  'الاقتصاد والتصرف': 'Économie & Gestion',
  'الاقتصاد': 'Économie',
  'التصرف': 'Gestion',
  'الألمانية': 'Allemand',
  'الإيطالية': 'Italien',
};

export const DAY_FR: Record<string, string> = {
  'الاثنين': 'Lundi',
  'الثلاثاء': 'Mardi',
  'الأربعاء': 'Mercredi',
  'الخميس': 'Jeudi',
  'الجمعة': 'Vendredi',
  'السبت': 'Samedi',
};

export const ATTENDANCE_FR: Record<string, string> = {
  'حاضر': 'Présent',
  'غائب': 'Absent',
  'متأخر': 'En retard',
  'غير مسجل': 'Non pointé',
};

export const ROLE_FR: Record<string, string> = {
  'القيم العام': 'Surveillant général',
  'قيم عام': 'Surveillant général',
  'الناظر': 'Censeur / Nadher',
  'قيم أول': 'Premier surveillant',
  'قيم': 'Surveillant',
  'قيم المبيت': 'Surveillant d’internat',
  'مكتب الشهائد المدرسية': 'Bureau des certificats scolaires',
  'مكتب شؤون التلاميذ': 'Bureau des affaires des élèves',
  'مكتب غيابات الأساتذة وشؤون التلاميذ': 'Bureau des absences enseignants & élèves',
  'مكتب الطباعة (الدروس والفروض)': 'Bureau d’impression (cours & devoirs)',
  'كاتب إدارة': 'Secrétaire administratif',
  'المقتصد': 'Économe',
  'المحاسب': 'Comptable',
  'قيم مخبر': 'Préparateur de labo',
  'أمين مكتبة': 'Bibliothécaire',
  'حارس': 'Gardien',
};

export const ZONE_FR: Record<string, string> = {
  'مكتب القيمين': 'Bureau des surveillants',
  'مكتب الناظر': 'Bureau du censeur',
  'المبيت المدرسي': 'Internat',
  'مكتب الشهائد المدرسية': 'Bureau des certificats scolaires',
  'مكتب شؤون التلاميذ': 'Bureau des affaires des élèves',
  'مكتب غيابات الأساتذة وشؤون التلاميذ': 'Bureau des absences enseignants & élèves',
  'مكتب الطباعة (الدروس والفروض)': 'Bureau d’impression (cours & devoirs)',
  'خلية المحاسبة — المقتصد': 'Cellule comptabilité — Économe',
  'خلية المحاسبة — المحاسب': 'Cellule comptabilité — Comptable',
  'الإدارة والكتابة': 'Administration & secrétariat',
  'الطابق الأرضي': 'Rez-de-chaussée',
  'الطابق الأول': '1er étage',
  'الطابق الثاني': '2e étage',
  'الساحة الرئيسية': 'Cour principale',
  'البوابة الرئيسية': 'Portail principal',
  'المكتبة المدرسية': 'Bibliothèque scolaire',
  'قاعة الأساتذة': 'Salle des professeurs',
  'جناح المخابر': 'Aile des laboratoires',
};

export const NAV_LABELS: Record<string, { ar: string; fr: string }> = {
  home: { ar: 'لوحة القيادة', fr: 'Tableau de bord' },
  building: { ar: 'العالم ثلاثي الأبعاد', fr: 'Campus 3D' },
  ceremony: { ar: 'تحية العلم', fr: 'Salut au drapeau' },
  students: { ar: 'التلاميذ', fr: 'Élèves' },
  teachers: { ar: 'الأساتذة', fr: 'Enseignants' },
  staff: { ar: 'القيمون والإدارة', fr: 'Surveillants & admin' },
  classrooms: { ar: 'القاعات والمرافق', fr: 'Salles & locaux' },
  schedule: { ar: 'الجداول الدراسية', fr: 'Emplois du temps' },
  attendance: { ar: 'الحضور والغياب', fr: 'Présences' },
  exams: { ar: 'الامتحانات والنتائج', fr: 'Examens & résultats' },
  affairs: { ar: 'الحوارات وشؤون الأولياء', fr: 'Dialogues & parents' },
  library: { ar: 'المكتبة', fr: 'Bibliothèque' },
  security: { ar: 'الحراسة والأمن', fr: 'Sécurité' },
  activities: { ar: 'الأنشطة والنوادي', fr: 'Clubs & activités' },
  administration: { ar: 'الإدارة والتقارير', fr: 'Administration' },
};

export const GROUP_LABELS: Record<string, { ar: string; fr: string }> = {
  campus: { ar: 'المعهد والمحاكاة', fr: 'Campus & simulation' },
  academics: { ar: 'التسيير التربوي', fr: 'Scolarité' },
  facilities: { ar: 'القاعات والمرافق', fr: 'Locaux & vie scolaire' },
  admin: { ar: 'الإدارة والأولياء', fr: 'Administration' },
};

export const CLASSROOM_CATEGORY_LABELS: Record<string, { ar: string; fr: string; color: string }> = {
  ordinary: { ar: 'قاعات عادية', fr: 'Salles ordinaires', color: '#163158' },
  computer: { ar: 'قاعات الإعلامية', fr: 'Salles informatique', color: '#2563eb' },
  svt: { ar: 'مخابر علوم الحياة والأرض', fr: 'Labos SVT', color: '#059669' },
  physics: { ar: 'مخابر الفيزياء', fr: 'Labos de physique', color: '#d97706' },
  technology: { ar: 'قاعات التكنولوجيا', fr: 'Salles technologie', color: '#0891b2' },
  polyvalent: { ar: 'قاعات متعددة الاختصاصات', fr: 'Salles polyvalentes', color: '#64748b' },
};

export const ROOM_STATUS_LABELS: Record<string, { ar: string; fr: string; textClass: string }> = {
  available: { ar: 'متاحة', fr: 'Disponible', textClass: 'text-emerald-700' },
  occupied: { ar: 'مشغولة', fr: 'Occupée', textClass: 'text-amber-700' },
  maintenance: { ar: 'صيانة', fr: 'Maintenance', textClass: 'text-rose-700' },
};

export const FLOOR_TEXT: Record<0 | 1 | 2, { ar: string; fr: string }> = {
  0: { ar: 'الطابق الأرضي', fr: 'Rez-de-chaussée' },
  1: { ar: 'الطابق الأول', fr: '1er étage' },
  2: { ar: 'الطابق الثاني', fr: '2e étage' },
};

export interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  pick: <T>(ar: T, fr: T) => T;
}

export const I18nContext = createContext<I18nContextValue>({
  lang: 'ar',
  setLang: () => {},
  toggleLang: () => {},
  pick: (ar) => ar,
});

export function useI18n() {
  return useContext(I18nContext);
}

export function formatSubject(ar: string, lang: Language): string {
  return lang === 'fr' ? SUBJECT_FR[ar] ?? ar : ar;
}

export function formatDay(ar: string, lang: Language): string {
  return lang === 'fr' ? DAY_FR[ar] ?? ar : ar;
}

export function formatAttendance(ar: string, lang: Language): string {
  return lang === 'fr' ? ATTENDANCE_FR[ar] ?? ar : ar;
}

export function formatRole(ar: string, lang: Language): string {
  return lang === 'fr' ? ROLE_FR[ar] ?? ar : ar;
}

export function formatZone(ar: string, lang: Language): string {
  return lang === 'fr' ? ZONE_FR[ar] ?? ar : ar;
}
