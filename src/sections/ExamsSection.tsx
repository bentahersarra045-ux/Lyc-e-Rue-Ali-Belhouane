import { useState, useMemo, useEffect } from 'react';
import {
  Trash2,
  Plus,
  CalendarRange,
  Printer,
  FileSpreadsheet,
  ClipboardEdit,
  Award,
  Pencil,
  X,
  Search,
  Download,
} from 'lucide-react';
import type {
  AttendanceRecord,
  Exam,
  GradeExamType,
  GradeRecord,
  SchoolRoom,
  Student,
  ToastMessage,
} from '../types/school';
import {
  CLOSED_WEEK_END,
  CLOSED_WEEK_START,
  DIRECTOR_NAME,
  DIRECTOR_NAME_FR,
  SCHOOL_CITY,
  SCHOOL_CLASSES,
  SCHOOL_NAME,
  SCHOOL_NAME_FR,
  SCHOOL_SUBJECTS,
  getCouncilMention,
  getExamTypeWeight,
  getGradeAppreciation,
  getSubjectCoefficient,
  getTodayISO,
} from '../data/constants';
import { formatSubject, useI18n } from '../i18n/translations';
import { TunisianFlag } from '../components/TunisianFlag';

interface ExamsSectionProps {
  exams: Exam[];
  onAddExam: (exam: Omit<Exam, 'id'>) => void;
  onDeleteExam: (id: number) => void;
  grades: GradeRecord[];
  onAddGrade: (grade: Omit<GradeRecord, 'id'>) => void;
  onUpdateGrade: (id: number, patch: Partial<Omit<GradeRecord, 'id'>>) => void;
  onDeleteGrade: (id: number) => void;
  students: Student[];
  attendance?: AttendanceRecord[];
  rooms: SchoolRoom[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  onExportCsv?: () => void;
}

const EXAM_TYPE_FR: Record<Exam['type'], string> = {
  'الأسبوع المغلق': 'Semaine bloquée',
  'فرض تأليفي': 'Devoir de synthèse',
  'فرض مراقبة': 'Devoir de contrôle',
};

const GRADE_TYPE_LABELS: Record<GradeExamType, { ar: string; fr: string; weight: number }> = {
  'فرض مراقبة': { ar: 'فرض مراقبة', fr: 'Devoir de contrôle', weight: 1 },
  'شفاهي / تطبيقي': { ar: 'شفاهي / تطبيقي', fr: 'Oral / TP', weight: 1 },
  'فرض تأليفي': { ar: 'فرض تأليفي', fr: 'Devoir de synthèse', weight: 2 },
  'امتحان': { ar: 'امتحان', fr: 'Examen', weight: 2 },
};

const TRIMESTERS: { value: GradeRecord['trimester']; ar: string; fr: string }[] = [
  { value: 'الثلاثي الأول', ar: 'الثلاثي الأول', fr: 'Trimestre 1' },
  { value: 'الثلاثي الثاني', ar: 'الثلاثي الثاني', fr: 'Trimestre 2' },
  { value: 'الثلاثي الثالث', ar: 'الثلاثي الثالث', fr: 'Trimestre 3' },
];

type PeriodFilter = GradeRecord['trimester'] | 'السنوي';

interface SubjectBreakdown {
  subject: string;
  controlScores: number[];
  synthScores: number[];
  average: number;
  coefficient: number;
  weightedPoints: number;
  count: number;
}

interface StudentReportSummary {
  studentId: number;
  studentName: string;
  studentCode: string;
  className: string;
  dateOfBirth: string;
  subjects: SubjectBreakdown[];
  totalCoeff: number;
  totalPoints: number;
  generalAverage: number;
  gradesCount: number;
  rank: number;
}

function triggerPrintAfterPaint() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.print();
    });
  });
}

export function ExamsSection({
  exams,
  onAddExam,
  onDeleteExam,
  grades,
  onAddGrade,
  onUpdateGrade,
  onDeleteGrade,
  students,
  attendance = [],
  rooms,
  notify,
  onExportCsv,
}: ExamsSectionProps) {
  const { lang, pick } = useI18n();
  const [tab, setTab] = useState<'results' | 'grades' | 'schedule'>('results');
  const [printScope, setPrintScope] = useState<'bulletin' | 'ranking'>('bulletin');

  // Exam schedule form
  const [title, setTitle] = useState('');
  const [type, setType] = useState<Exam['type']>('الأسبوع المغلق');
  const [classId, setClassId] = useState(
    SCHOOL_CLASSES.find((c) => c.id === '4/MATH/1')?.id ?? SCHOOL_CLASSES[0].id
  );
  const [subject, setSubject] = useState(SCHOOL_SUBJECTS[3]);
  const [date, setDate] = useState('2026-12-08');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('10:00');
  const [roomName, setRoomName] = useState(rooms[23]?.name ?? rooms[0]?.name ?? 'قاعة عادية 1');
  const [filterClass, setFilterClass] = useState('');
  const [filterType, setFilterType] = useState<'' | Exam['type']>('');

  // Grade entry & edit form
  const [editingGradeId, setEditingGradeId] = useState<number | null>(null);
  const [studentInput, setStudentInput] = useState(students[0]?.name ?? '');
  const [gClassFallback, setGClassFallback] = useState(
    SCHOOL_CLASSES.find((c) => c.id === '4/MATH/1')?.name ?? SCHOOL_CLASSES[0].name
  );
  const [gSubject, setGSubject] = useState(SCHOOL_SUBJECTS[3]);
  const [gType, setGType] = useState<GradeExamType>('فرض مراقبة');
  const [trimester, setTrimester] = useState<GradeRecord['trimester']>('الثلاثي الأول');
  const [score, setScore] = useState('');
  const [coeffInput, setCoeffInput] = useState(() =>
    String(getSubjectCoefficient(SCHOOL_SUBJECTS[3], students[0]?.className ?? ''))
  );

  // Grade log filters
  const [gradeFilterTrimester, setGradeFilterTrimester] = useState<'' | GradeRecord['trimester']>('');
  const [gradeFilterSubject, setGradeFilterSubject] = useState('');
  const [gradeSearch, setGradeSearch] = useState('');

  // Results & report card filters
  const [resultPeriod, setResultPeriod] = useState<PeriodFilter>('الثلاثي الأول');
  const [resultClassFilter, setResultClassFilter] = useState('all');
  const [resultSearch, setResultSearch] = useState('');
  const [selectedReportKey, setSelectedReportKey] = useState<string>('');
  const [directorNote, setDirectorNote] = useState('');

  const matchedGradeStudent = useMemo(
    () => students.find((s) => s.name === studentInput.trim()),
    [students, studentInput]
  );

  // Keep default Tunisian coefficient synced when changing subject or student (unless editing existing row)
  useEffect(() => {
    if (editingGradeId !== null) return;
    const cls = matchedGradeStudent?.className ?? gClassFallback;
    setCoeffInput(String(getSubjectCoefficient(gSubject, cls)));
  }, [gSubject, matchedGradeStudent, gClassFallback, editingGradeId]);

  const filteredExams = useMemo(() => {
    return exams
      .filter((ex) => {
        if (filterClass && ex.classId !== filterClass) return false;
        if (filterType && ex.type !== filterType) return false;
        return true;
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [exams, filterClass, filterType]);

  const filteredGrades = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase();
    return grades
      .filter((g) => {
        if (gradeFilterTrimester && g.trimester !== gradeFilterTrimester) return false;
        if (gradeFilterSubject && g.subject !== gradeFilterSubject) return false;
        if (
          q &&
          !g.studentName.toLowerCase().includes(q) &&
          !g.className.toLowerCase().includes(q) &&
          !g.subject.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .slice()
      .reverse();
  }, [grades, gradeFilterTrimester, gradeFilterSubject, gradeSearch]);

  const gradeLogStats = useMemo(() => {
    if (filteredGrades.length === 0) return null;
    const scores = filteredGrades.map((g) => g.score);
    const sum = scores.reduce((a, b) => a + b, 0);
    return {
      avg: sum / scores.length,
      max: Math.max(...scores),
      min: Math.min(...scores),
    };
  }, [filteredGrades]);

  // Distinct classes appearing in students or grades
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => set.add(s.className));
    grades.forEach((g) => set.add(g.className));
    return Array.from(set).sort();
  }, [students, grades]);

  // Build weighted Tunisian report summaries for the selected trimester (or annual average)
  const studentReports = useMemo<StudentReportSummary[]>(() => {
    const periodGrades =
      resultPeriod === 'السنوي' ? grades : grades.filter((g) => g.trimester === resultPeriod);

    const byStudent = new Map<string, GradeRecord[]>();
    for (const g of periodGrades) {
      const key = `${g.studentId}_${g.studentName}`;
      const list = byStudent.get(key) ?? [];
      list.push(g);
      byStudent.set(key, list);
    }

    const q = resultSearch.trim().toLowerCase();
    const list: StudentReportSummary[] = [];

    for (const [, stGrades] of byStudent) {
      const first = stGrades[0];
      const studentObj =
        students.find((s) => s.id === first.studentId) ??
        students.find((s) => s.name === first.studentName);
      const className = studentObj?.className ?? first.className;

      if (resultClassFilter !== 'all' && className !== resultClassFilter) continue;
      if (
        q &&
        !first.studentName.toLowerCase().includes(q) &&
        !(studentObj?.studentCode ?? '').toLowerCase().includes(q) &&
        !className.toLowerCase().includes(q)
      ) {
        continue;
      }

      const bySubject = new Map<string, GradeRecord[]>();
      for (const g of stGrades) {
        const arr = bySubject.get(g.subject) ?? [];
        arr.push(g);
        bySubject.set(g.subject, arr);
      }

      const subjects: SubjectBreakdown[] = [];
      let totalCoeff = 0;
      let totalPoints = 0;

      for (const [subj, sGrades] of bySubject) {
        const controlScores: number[] = [];
        const synthScores: number[] = [];
        let weightedSum = 0;
        let weightSum = 0;

        for (const sg of sGrades) {
          const w = getExamTypeWeight(sg.examType);
          weightedSum += sg.score * w;
          weightSum += w;
          if (w === 2) synthScores.push(sg.score);
          else controlScores.push(sg.score);
        }

        const average = weightSum > 0 ? weightedSum / weightSum : 0;
        // Prefer latest explicit coefficient recorded for this subject, else official Tunisian track coeff
        const explicitCoeff = [...sGrades]
          .reverse()
          .find((sg) => typeof sg.coefficient === 'number' && sg.coefficient > 0)?.coefficient;
        const coefficient = explicitCoeff ?? getSubjectCoefficient(subj, className);
        const weightedPoints = average * coefficient;

        subjects.push({
          subject: subj,
          controlScores,
          synthScores,
          average,
          coefficient,
          weightedPoints,
          count: sGrades.length,
        });

        totalCoeff += coefficient;
        totalPoints += weightedPoints;
      }

      subjects.sort((a, b) => b.coefficient - a.coefficient || a.subject.localeCompare(b.subject));
      const generalAverage = totalCoeff > 0 ? totalPoints / totalCoeff : 0;

      list.push({
        studentId: studentObj?.id ?? first.studentId,
        studentName: studentObj?.name ?? first.studentName,
        studentCode: studentObj?.studentCode ?? '—',
        className,
        dateOfBirth: studentObj?.dateOfBirth ?? '—',
        subjects,
        totalCoeff,
        totalPoints,
        generalAverage,
        gradesCount: stGrades.length,
        rank: 0,
      });
    }

    list.sort((a, b) => b.generalAverage - a.generalAverage || a.studentName.localeCompare(b.studentName));
    list.forEach((item, idx) => {
      item.rank = idx + 1;
    });
    return list;
  }, [grades, students, resultPeriod, resultClassFilter, resultSearch]);

  const activeReport = useMemo(() => {
    if (studentReports.length === 0) return null;
    const found = studentReports.find((r) => `${r.studentId}_${r.studentName}` === selectedReportKey);
    return found ?? studentReports[0];
  }, [studentReports, selectedReportKey]);

  const activeReportAttendance = useMemo(() => {
    if (!activeReport) return { present: 0, late: 0, absent: 0 };
    let present = 0;
    let late = 0;
    let absent = 0;
    for (const a of attendance) {
      if (a.studentId !== activeReport.studentId) continue;
      if (a.status === 'حاضر') present += 1;
      else if (a.status === 'متأخر') late += 1;
      else absent += 1;
    }
    return { present, late, absent };
  }, [attendance, activeReport]);

  const rankingKpis = useMemo(() => {
    if (studentReports.length === 0) return null;
    const sum = studentReports.reduce((acc, r) => acc + r.generalAverage, 0);
    const passed = studentReports.filter((r) => r.generalAverage >= 10).length;
    return {
      count: studentReports.length,
      avg: sum / studentReports.length,
      passRate: Math.round((passed / studentReports.length) * 100),
      passed,
      top: studentReports[0],
    };
  }, [studentReports]);

  const handleTypeChange = (next: Exam['type']) => {
    setType(next);
    if (next === 'الأسبوع المغلق' && (date < CLOSED_WEEK_START || date > CLOSED_WEEK_END)) {
      setDate('2026-12-08');
    }
  };

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    const cls = SCHOOL_CLASSES.find((c) => c.id === classId);
    if (!title.trim() || !cls || !date) {
      notify(
        pick('يرجى إدخال عنوان الامتحان والقسم والتاريخ.', 'Saisissez le titre, la classe et la date.'),
        'warning'
      );
      return;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      notify(
        pick('ساعة نهاية الامتحان يجب أن تكون بعد ساعة البداية.', 'L’heure de fin doit dépasser le début.'),
        'warning'
      );
      return;
    }
    if (type === 'الأسبوع المغلق' && (date < CLOSED_WEEK_START || date > CLOSED_WEEK_END)) {
      notify(
        pick(
          `تاريخ الأسبوع المغلق يجب أن يكون بين ${CLOSED_WEEK_START} و ${CLOSED_WEEK_END}.`,
          `La semaine bloquée s’étend du ${CLOSED_WEEK_START} au ${CLOSED_WEEK_END}.`
        ),
        'error'
      );
      return;
    }
    onAddExam({
      title: title.trim(),
      type,
      classId: cls.id,
      className: cls.name,
      subject,
      date,
      time: `${startTime}-${endTime}`,
      roomName,
    });
    setTitle('');
    notify(pick('تمت برمجة الامتحان بنجاح.', 'Examen programmé avec succès.'), 'success');
  };

  const resetGradeForm = () => {
    setEditingGradeId(null);
    setScore('');
  };

  const handleSubmitGrade = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = studentInput.trim();
    const num = Number(score);
    const coeff = Number(coeffInput);
    if (!trimmed || score === '' || Number.isNaN(num) || num < 0 || num > 20) {
      notify(
        pick('يرجى إدخال اسم التلميذ وعدد صحيح بين 0 و 20.', 'Saisissez un élève et une note entre 0 et 20.'),
        'warning'
      );
      return;
    }
    const safeCoeff = !Number.isNaN(coeff) && coeff >= 0.5 && coeff <= 10 ? Math.round(coeff * 100) / 100 : 1;
    const matched = students.find((s) => s.name === trimmed);
    const payload: Omit<GradeRecord, 'id'> = {
      studentId: matched ? matched.id : Date.now(),
      studentName: matched ? matched.name : trimmed,
      className: matched ? matched.className : gClassFallback,
      subject: gSubject,
      examType: gType,
      score: Math.round(num * 100) / 100,
      coefficient: safeCoeff,
      trimester,
      date: getTodayISO(),
    };

    if (editingGradeId !== null) {
      onUpdateGrade(editingGradeId, payload);
      notify(
        pick(`تم تحديث العدد (${payload.score}/20) للتلميذ ${trimmed}.`, `Note mise à jour pour ${trimmed}.`),
        'success'
      );
      resetGradeForm();
    } else {
      onAddGrade(payload);
      notify(
        pick(`تم تسجيل العدد ${payload.score}/20 للتلميذ ${trimmed}.`, `Note ${payload.score}/20 enregistrée pour ${trimmed}.`),
        'success'
      );
      setScore('');
    }
  };

  const startEditGrade = (g: GradeRecord) => {
    setEditingGradeId(g.id);
    setStudentInput(g.studentName);
    setGClassFallback(g.className);
    setGSubject(g.subject);
    setGType(g.examType);
    setTrimester(g.trimester);
    setScore(String(g.score));
    setCoeffInput(String(g.coefficient ?? getSubjectCoefficient(g.subject, g.className)));
    setTab('grades');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openGradeEntryForStudent = (studentName: string) => {
    setEditingGradeId(null);
    setStudentInput(studentName);
    setScore('');
    if (resultPeriod !== 'السنوي') setTrimester(resultPeriod);
    setTab('grades');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrint = (scope: 'bulletin' | 'ranking') => {
    setPrintScope(scope);
    triggerPrintAfterPaint();
  };

  const formatPeriodLabel = (p: PeriodFilter) => {
    if (p === 'السنوي') return pick('المعدل السنوي العام', 'Moyenne annuelle');
    const found = TRIMESTERS.find((t) => t.value === p);
    return found ? pick(found.ar, found.fr) : p;
  };

  const formatGradeType = (t: GradeExamType) => {
    const info = GRADE_TYPE_LABELS[t];
    return info ? pick(info.ar, info.fr) : t;
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('إدارة الامتحانات والنتائج المدرسية', 'Examens, notes & résultats scolaires')}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>
              {pick(
                'إدخال أعداد الفروض والامتحانات، حساب المعدلات العامة بالضوارب، وطباعة كشوف الأعداد الرسمية.',
                'Saisie des notes de devoirs et examens, calcul des moyennes pondérées et impression des bulletins.'
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#1f4478] tabular-nums">
              <CalendarRange className="h-3.5 w-3.5" />
              {pick('الأسبوع المغلق:', 'Semaine bloquée :')}{' '}
              <span dir="ltr">
                {CLOSED_WEEK_START} → {CLOSED_WEEK_END}
              </span>
            </span>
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
              {pick('تصدير الأعداد CSV', 'Exporter CSV')}
            </button>
          )}
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('results')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'results' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {pick('المعدلات وكشوف الأعداد', 'Moyennes & bulletins')}
            </button>
            <button
              type="button"
              onClick={() => setTab('grades')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'grades' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardEdit className="h-3.5 w-3.5" />
              {pick(`إدخال الأعداد (${grades.length})`, `Notes (${grades.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setTab('schedule')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'schedule' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              {pick(`روزنامة الامتحانات (${exams.length})`, `Calendrier (${exams.length})`)}
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: AVERAGES, RANKINGS & PRINTABLE REPORT CARDS */}
      {tab === 'results' && (
        <div className="space-y-6">
          {/* Controls */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label={pick('الفترة الدراسية', 'Période')}
                value={resultPeriod}
                onChange={(e) => setResultPeriod(e.target.value as PeriodFilter)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900"
              >
                {TRIMESTERS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {pick(t.ar, t.fr)}
                  </option>
                ))}
                <option value="السنوي">{pick('المعدل السنوي', 'Moyenne annuelle')}</option>
              </select>

              <select
                aria-label={pick('تصفية حسب القسم', 'Filtrer par classe')}
                value={resultClassFilter}
                onChange={(e) => setResultClassFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
              >
                <option value="all">{pick('جميع الأقسام', 'Toutes les classes')}</option>
                {availableClasses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={resultSearch}
                  onChange={(e) => setResultSearch(e.target.value)}
                  placeholder={pick('ابحث عن تلميذ...', 'Rechercher un élève...')}
                  className="rounded-lg border border-slate-200 bg-slate-50 py-2 pe-3 ps-9 text-sm text-slate-900 focus:bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handlePrint('ranking')}
                disabled={studentReports.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Printer className="h-4 w-4" />
                {pick('طباعة جدول المعدلات', 'Imprimer le classement')}
              </button>
              <button
                type="button"
                onClick={() => handlePrint('bulletin')}
                disabled={!activeReport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163158] disabled:opacity-50 whitespace-nowrap"
              >
                <Printer className="h-4 w-4" />
                {pick('طباعة كشف الأعداد', 'Imprimer le bulletin')}
              </button>
            </div>
          </div>

          {/* KPI strip */}
          {rankingKpis && (
            <div className="no-print grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
              <div className="bg-white p-4">
                <p className="text-xs text-slate-500">{pick('التلاميذ المصنفون', 'Élèves classés')}</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {rankingKpis.count}
                </p>
              </div>
              <div className="bg-white p-4">
                <p className="text-xs text-slate-500">{pick('المعدل العام', 'Moyenne générale')}</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
                  {rankingKpis.avg.toFixed(2)} <span className="text-sm font-normal text-slate-500">/ 20</span>
                </p>
              </div>
              <div className="bg-white p-4">
                <p className="text-xs text-slate-500">
                  {pick('نسبة النجاح (10 فما فوق)', 'Taux de réussite (≥ 10)')}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {rankingKpis.passRate}%{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({rankingKpis.passed}/{rankingKpis.count})
                  </span>
                </p>
              </div>
              <div className="bg-white p-4">
                <p className="text-xs text-slate-500">{pick('أعلى معدل مسجل', 'Meilleure moyenne')}</p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-bold text-[#b27f1d] tabular-nums">
                    {rankingKpis.top.generalAverage.toFixed(2)}
                  </span>
                  <span className="truncate text-xs font-medium text-slate-600">
                    {rankingKpis.top.studentName}
                  </span>
                </p>
              </div>
            </div>
          )}

          {studentReports.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-700">
                {pick(
                  'لا توجد أعداد مسجلة لحساب المعدلات في هذه الفترة بعد.',
                  'Aucune note enregistrée pour calculer les moyennes sur cette période.'
                )}
              </p>
              <button
                type="button"
                onClick={() => setTab('grades')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163158]"
              >
                <Plus className="h-4 w-4" />
                {pick('الانتقال إلى إدخال الأعداد', 'Saisir des notes')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Ranked averages table */}
              <div
                className={`${
                  printScope === 'ranking' ? 'print-only-sheet' : 'no-print'
                } rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5`}
              >
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {pick('جدول المعدلات العامة والترتيب', 'Classement & moyennes générales')}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {pick(`${SCHOOL_NAME} · `, `${SCHOOL_NAME_FR} · `)}
                      {formatPeriodLabel(resultPeriod)}
                    </p>
                  </div>
                  <Award className="no-print h-5 w-5 text-[#c8962e]" />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-start text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-2.5 py-2 text-center">#</th>
                        <th className="px-2.5 py-2 text-start">{pick('التلميذ', 'Élève')}</th>
                        <th className="px-2.5 py-2 text-center">{pick('المعدل', 'Moy.')}</th>
                        <th className="px-2.5 py-2 text-start">{pick('الملاحظة', 'Mention')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {studentReports.map((r) => {
                        const key = `${r.studentId}_${r.studentName}`;
                        const isSelected =
                          activeReport && `${activeReport.studentId}_${activeReport.studentName}` === key;
                        const app = getGradeAppreciation(r.generalAverage);
                        return (
                          <tr
                            key={key}
                            onClick={() => setSelectedReportKey(key)}
                            className={`cursor-pointer ${
                              isSelected ? 'bg-[#0f223d]/6' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-2.5 py-2.5 text-center font-mono text-xs font-bold text-slate-600 tabular-nums">
                              {r.rank}
                            </td>
                            <td className="px-2.5 py-2.5">
                              <p className="font-semibold text-slate-900">{r.studentName}</p>
                              <p className="text-xs text-slate-500">
                                {r.className} · {r.subjects.length} {pick('مواد', 'mat.')}
                              </p>
                            </td>
                            <td className="px-2.5 py-2.5 text-center">
                              <span
                                className={`font-mono text-sm font-bold tabular-nums ${
                                  r.generalAverage >= 10 ? 'text-[#0f223d]' : 'text-rose-600'
                                }`}
                              >
                                {r.generalAverage.toFixed(2)}
                              </span>
                            </td>
                            <td className={`px-2.5 py-2.5 text-xs font-semibold ${app.colorClass}`}>
                              {pick(app.labelAr, app.labelFr)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  {pick(
                    'صيغة الاحتساب التونسية: الفرض التأليفي/الامتحان بضارب 2، وفرض المراقبة بضارب 1، ثم المعدل العام الموزون بضوارب المواد.',
                    'Formule tunisienne : synthèse/examen (×2), contrôle (×1), puis moyenne générale pondérée par les coefficients.'
                  )}
                </p>
              </div>

              {/* Official printable report card (كشف الأعداد) */}
              {activeReport && (
                <div
                  className={`${
                    printScope === 'bulletin' ? 'print-only-sheet' : 'no-print'
                  } rounded-xl border border-slate-200 bg-white p-6 xl:col-span-7`}
                >
                  {/* Official Ministry & School Header */}
                  <div className="flex items-start justify-between gap-4 border-b-2 border-[#0f223d] pb-4">
                    <div className="text-xs leading-relaxed text-slate-700">
                      <p className="font-bold text-slate-900">
                        {pick('الجمهورية التونسية', 'République Tunisienne')}
                      </p>
                      <p>{pick('وزارة التربية', 'Ministère de l’Éducation')}</p>
                      <p>
                        {pick(
                          `المندوبية الجهوية للتربية ب${SCHOOL_CITY}`,
                          `Commissariat régional de l’éducation – Nabeul`
                        )}
                      </p>
                      <p className="font-bold text-[#0f223d]">{pick(SCHOOL_NAME, SCHOOL_NAME_FR)}</p>
                    </div>
                    <TunisianFlag className="h-12 w-18 shrink-0 rounded border border-slate-200" />
                    <div className="text-end text-xs leading-relaxed text-slate-700">
                      <p className="font-bold text-slate-900">
                        {pick('السنة الدراسية: 2026 / 2027', 'Année scolaire : 2026 / 2027')}
                      </p>
                      <p className="font-semibold text-[#1f4478]">{formatPeriodLabel(resultPeriod)}</p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">{getTodayISO()}</p>
                    </div>
                  </div>

                  {/* Title & quick action */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-[#0f223d]">
                        {pick('كشف الأعداد والنتائج المدرسية', 'Bulletin de notes & résultats')}
                      </h2>
                    </div>
                    <div className="no-print flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openGradeEntryForStudent(activeReport.studentName)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {pick('إضافة عدد', 'Ajouter note')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrint('bulletin')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163158]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {pick('طباعة الكشف', 'Imprimer')}
                      </button>
                    </div>
                  </div>

                  {/* Student identity metadata */}
                  <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-4">
                    <div>
                      <dt className="text-slate-500">{pick('الاسم واللقب', 'Nom et prénom')}</dt>
                      <dd className="mt-0.5 font-bold text-slate-900">{activeReport.studentName}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">{pick('المعرف الوحيد', 'Identifiant')}</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                        {activeReport.studentCode}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">{pick('القسم', 'Classe')}</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900">{activeReport.className}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">{pick('الرتبة', 'Rang')}</dt>
                      <dd className="mt-0.5 font-mono font-bold text-[#0f223d] tabular-nums">
                        {activeReport.rank} / {studentReports.length}
                      </dd>
                    </div>
                  </dl>

                  {/* Subject grades breakdown table */}
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-300 text-start text-xs sm:text-sm">
                      <thead className="bg-[#0f223d] text-white">
                        <tr>
                          <th className="border border-slate-600 px-3 py-2 text-start">
                            {pick('المادة', 'Matière')}
                          </th>
                          <th className="border border-slate-600 px-2 py-2 text-center">
                            {pick('مراقبة (×1)', 'Contrôle (×1)')}
                          </th>
                          <th className="border border-slate-600 px-2 py-2 text-center">
                            {pick('تأليفي (×2)', 'Synthèse (×2)')}
                          </th>
                          <th className="border border-slate-600 px-2 py-2 text-center">
                            {pick('المعدل', 'Moy.')}
                          </th>
                          <th className="border border-slate-600 px-2 py-2 text-center">
                            {pick('الضارب', 'Coeff.')}
                          </th>
                          <th className="border border-slate-600 px-2 py-2 text-center">
                            {pick('المجموع', 'Points')}
                          </th>
                          <th className="border border-slate-600 px-2.5 py-2 text-start">
                            {pick('الملاحظة', 'Appréciation')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeReport.subjects.map((sub) => {
                          const app = getGradeAppreciation(sub.average);
                          return (
                            <tr key={sub.subject} className="odd:bg-white even:bg-slate-50/70">
                              <td className="border border-slate-200 px-3 py-2 font-semibold text-slate-900">
                                {formatSubject(sub.subject, lang)}
                              </td>
                              <td className="border border-slate-200 px-2 py-2 text-center font-mono text-xs text-slate-700 tabular-nums">
                                {sub.controlScores.length > 0
                                  ? sub.controlScores.map((v) => v.toFixed(2)).join(' · ')
                                  : '—'}
                              </td>
                              <td className="border border-slate-200 px-2 py-2 text-center font-mono text-xs text-slate-700 tabular-nums">
                                {sub.synthScores.length > 0
                                  ? sub.synthScores.map((v) => v.toFixed(2)).join(' · ')
                                  : '—'}
                              </td>
                              <td
                                className={`border border-slate-200 px-2 py-2 text-center font-mono font-bold tabular-nums ${
                                  sub.average >= 10 ? 'text-slate-900' : 'text-rose-600'
                                }`}
                              >
                                {sub.average.toFixed(2)}
                              </td>
                              <td className="border border-slate-200 px-2 py-2 text-center font-mono text-xs text-slate-600 tabular-nums">
                                {sub.coefficient}
                              </td>
                              <td className="border border-slate-200 px-2 py-2 text-center font-mono text-xs font-semibold text-slate-800 tabular-nums">
                                {sub.weightedPoints.toFixed(2)}
                              </td>
                              <td className={`border border-slate-200 px-2.5 py-2 text-xs font-semibold ${app.colorClass}`}>
                                {pick(app.labelAr, app.labelFr)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-slate-100 font-bold text-slate-900">
                        <tr>
                          <td colSpan={4} className="border border-slate-300 px-3 py-2.5 text-start">
                            {pick('المجموع العام والضوارب', 'Total général & coefficients')}
                          </td>
                          <td className="border border-slate-300 px-2 py-2.5 text-center font-mono tabular-nums">
                            {activeReport.totalCoeff}
                          </td>
                          <td className="border border-slate-300 px-2 py-2.5 text-center font-mono tabular-nums">
                            {activeReport.totalPoints.toFixed(2)}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-2.5 text-xs text-[#0f223d]">
                            {pick(
                              `النتيجة: ${activeReport.generalAverage >= 10 ? 'ناجح' : 'دون المعدل'}`,
                              activeReport.generalAverage >= 10 ? 'Admis' : 'Insuffisant'
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* General average highlight + council decision + attendance */}
                  {(() => {
                    const mention = getCouncilMention(activeReport.generalAverage);
                    return (
                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border-2 border-[#0f223d] bg-[#0f223d]/5 p-3 text-center">
                          <p className="text-xs font-semibold text-slate-600">
                            {pick('المعدل العام', 'Moyenne générale')}
                          </p>
                          <p className="mt-1 font-mono text-2xl font-extrabold text-[#0f223d] tabular-nums">
                            {activeReport.generalAverage.toFixed(2)}{' '}
                            <span className="text-sm font-semibold text-slate-600">/ 20</span>
                          </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                          <p className="text-xs font-semibold text-slate-600">
                            {pick('قرار وملاحظة المجلس', 'Décision du conseil')}
                          </p>
                          <p className={`mt-2 text-sm font-bold ${mention.colorClass}`}>
                            {pick(mention.ar, mention.fr)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                          <p className="text-xs font-semibold text-slate-600">
                            {pick('ملخص المواظبة', 'Assiduité')}
                          </p>
                          <p className="mt-2 text-xs font-semibold text-slate-800 tabular-nums">
                            {pick(
                              `غياب: ${activeReportAttendance.absent} · تأخر: ${activeReportAttendance.late}`,
                              `Abs. : ${activeReportAttendance.absent} · Ret. : ${activeReportAttendance.late}`
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Director observation (editable on screen, plain text on print) */}
                  <div className="mt-4">
                    <label htmlFor="director-note" className="block text-xs font-semibold text-slate-600">
                      {pick('ملاحظة مدير المعهد:', 'Observation du directeur :')}
                    </label>
                    <textarea
                      id="director-note"
                      rows={2}
                      value={directorNote}
                      onChange={(e) => setDirectorNote(e.target.value)}
                      placeholder={pick(
                        'اكتب ملاحظة اختيارية تظهر في كشف الأعداد المطبوع...',
                        'Saisissez une observation facultative pour le bulletin imprimé...'
                      )}
                      className="no-print mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
                    />
                    {directorNote.trim() && (
                      <p className="hidden mt-1 rounded border border-slate-200 p-2 text-xs text-slate-800 print:block">
                        {directorNote}
                      </p>
                    )}
                  </div>

                  {/* Signature row */}
                  <div className="mt-6 grid grid-cols-3 gap-4 border-t border-slate-200 pt-4 text-center text-xs text-slate-600">
                    <div>
                      <p className="font-semibold text-slate-800">{pick('القيم العام', 'Le surveillant général')}</p>
                      <p className="mt-6 text-[11px] text-slate-400">________________</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{pick('إمضاء الولي', 'Signature du parent')}</p>
                      <p className="mt-6 text-[11px] text-slate-400">________________</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{pick('مدير المعهد', 'Le directeur')}</p>
                      <p className="mt-0.5 font-medium text-slate-700">{pick(DIRECTOR_NAME, DIRECTOR_NAME_FR)}</p>
                      <p className="mt-3 text-[11px] text-slate-400">{pick('الختم والإمضاء', 'Cachet & signature')}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GRADES ENTRY & LOG */}
      {tab === 'grades' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitGrade}
            className="self-start space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {editingGradeId !== null
                  ? pick('تعديل عدد مسجل', 'Modifier une note')
                  : pick('تسجيل عدد جديد', 'Saisir une note')}
              </h2>
              {editingGradeId !== null && (
                <button
                  type="button"
                  onClick={resetGradeForm}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-3.5 w-3.5" />
                  {pick('إلغاء', 'Annuler')}
                </button>
              )}
            </div>

            <div>
              <label htmlFor="gr-st" className="block text-xs font-medium text-slate-600">
                {pick('التلميذ', 'Élève')}
              </label>
              <input
                id="gr-st"
                type="text"
                list="grades-students-list"
                value={studentInput}
                onChange={(e) => setStudentInput(e.target.value)}
                placeholder={pick('اختر أو اكتب اسم التلميذ', 'Choisir ou saisir un élève')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
              <datalist id="grades-students-list">
                {students.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.className}
                  </option>
                ))}
              </datalist>
            </div>

            {!matchedGradeStudent && (
              <div>
                <label htmlFor="gr-cls" className="block text-xs font-medium text-slate-600">
                  {pick('القسم', 'Classe')}
                </label>
                <select
                  id="gr-cls"
                  value={gClassFallback}
                  onChange={(e) => setGClassFallback(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
                >
                  {SCHOOL_CLASSES.map((c) => (
                    <option key={c.id} value={c.name}>
                      {lang === 'fr' ? c.nameFr : c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="gr-sub" className="block text-xs font-medium text-slate-600">
                {pick('المادة', 'Matière')}
              </label>
              <select
                id="gr-sub"
                value={gSubject}
                onChange={(e) => setGSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              >
                {SCHOOL_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {formatSubject(s, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="gr-type" className="block text-xs font-medium text-slate-600">
                  {pick('نوع الفرض', 'Type')}
                </label>
                <select
                  id="gr-type"
                  value={gType}
                  onChange={(e) => setGType(e.target.value as GradeExamType)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:bg-white"
                >
                  {(Object.keys(GRADE_TYPE_LABELS) as GradeExamType[]).map((k) => (
                    <option key={k} value={k}>
                      {pick(GRADE_TYPE_LABELS[k].ar, GRADE_TYPE_LABELS[k].fr)} (×{GRADE_TYPE_LABELS[k].weight})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="gr-tri" className="block text-xs font-medium text-slate-600">
                  {pick('الثلاثي', 'Trimestre')}
                </label>
                <select
                  id="gr-tri"
                  value={trimester}
                  onChange={(e) => setTrimester(e.target.value as GradeRecord['trimester'])}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:bg-white"
                >
                  {TRIMESTERS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {pick(t.ar, t.fr)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="gr-score" className="block text-xs font-medium text-slate-600">
                  {pick('العدد (من 20)', 'Note (/ 20)')}
                </label>
                <input
                  id="gr-score"
                  type="number"
                  min="0"
                  max="20"
                  step="0.25"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  placeholder="15.75"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="gr-coeff" className="block text-xs font-medium text-slate-600">
                  {pick('ضارب المادة', 'Coefficient')}
                </label>
                <input
                  id="gr-coeff"
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={coeffInput}
                  onChange={(e) => setCoeffInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158]"
            >
              {editingGradeId !== null
                ? pick('حفظ التعديل', 'Enregistrer la modification')
                : pick('حفظ العدد', 'Enregistrer la note')}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {pick('سجل الأعداد المسجلة', 'Registre des notes')}
                </h2>
                {gradeLogStats && (
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {pick(
                      `المعدل: ${gradeLogStats.avg.toFixed(2)}/20 · الأعلى: ${gradeLogStats.max.toFixed(2)} · الأدنى: ${gradeLogStats.min.toFixed(2)}`,
                      `Moyenne : ${gradeLogStats.avg.toFixed(2)}/20 · Max : ${gradeLogStats.max.toFixed(2)} · Min : ${gradeLogStats.min.toFixed(2)}`
                    )}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={gradeSearch}
                  onChange={(e) => setGradeSearch(e.target.value)}
                  placeholder={pick('بحث عن تلميذ...', 'Rechercher...')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:bg-white"
                />
                <select
                  value={gradeFilterTrimester}
                  onChange={(e) => setGradeFilterTrimester(e.target.value as '' | GradeRecord['trimester'])}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">{pick('كل الثلاثيات', 'Tous trimestres')}</option>
                  {TRIMESTERS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {pick(t.ar, t.fr)}
                    </option>
                  ))}
                </select>
                <select
                  value={gradeFilterSubject}
                  onChange={(e) => setGradeFilterSubject(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">{pick('كل المواد', 'Toutes matières')}</option>
                  {SCHOOL_SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {formatSubject(s, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredGrades.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                {pick('لا توجد أعداد مطابقة للتصفية الحالية.', 'Aucune note correspondante.')}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-start text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start">{pick('التلميذ', 'Élève')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('المادة', 'Matière')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('الفرض', 'Devoir')}</th>
                      <th className="px-3 py-2.5 text-center">{pick('الضارب', 'Coeff.')}</th>
                      <th className="px-3 py-2.5 text-center">{pick('العدد', 'Note')}</th>
                      <th className="px-3 py-2.5 text-start">{pick('الملاحظة', 'Appréciation')}</th>
                      <th className="px-3 py-2.5 text-end">{pick('إجراء', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredGrades.map((g) => {
                      const app = getGradeAppreciation(g.score);
                      const coeff = g.coefficient ?? getSubjectCoefficient(g.subject, g.className);
                      return (
                        <tr key={g.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900">{g.studentName}</p>
                            <p className="text-xs text-slate-500">{g.className}</p>
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-700">
                            {formatSubject(g.subject, lang)}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-500">
                            {formatGradeType(g.examType)} · {g.trimester}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono text-xs text-slate-600 tabular-nums">
                            {coeff}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900">
                            {g.score.toFixed(2)}
                          </td>
                          <td className={`px-3 py-2.5 text-xs font-semibold ${app.colorClass}`}>
                            {lang === 'fr' ? app.labelFr : app.labelAr}
                          </td>
                          <td className="px-3 py-2.5 text-end whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => startEditGrade(g)}
                              aria-label={pick('تعديل العدد', 'Modifier')}
                              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0f223d]"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteGrade(g.id)}
                              aria-label={pick('حذف العدد', 'Supprimer')}
                              className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EXAM SCHEDULE */}
      {tab === 'schedule' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddExam}
            className="self-start space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              {pick('برمجة فرض أو امتحان', 'Programmer un examen')}
            </h2>
            <div>
              <label htmlFor="ex-title" className="block text-xs font-medium text-slate-600">
                {pick('عنوان الامتحان', 'Intitulé')}
              </label>
              <input
                id="ex-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={pick('مثال: فرض تأليفي عدد 1', 'Ex : Devoir de synthèse n°1')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ex-type" className="block text-xs font-medium text-slate-600">
                  {pick('النوع', 'Type')}
                </label>
                <select
                  id="ex-type"
                  value={type}
                  onChange={(e) => handleTypeChange(e.target.value as Exam['type'])}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:bg-white"
                >
                  <option value="الأسبوع المغلق">{pick('الأسبوع المغلق', 'Semaine bloquée')}</option>
                  <option value="فرض تأليفي">{pick('فرض تأليفي', 'Synthèse')}</option>
                  <option value="فرض مراقبة">{pick('فرض مراقبة', 'Contrôle')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="ex-sub" className="block text-xs font-medium text-slate-600">
                  {pick('المادة', 'Matière')}
                </label>
                <select
                  id="ex-sub"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:bg-white"
                >
                  {SCHOOL_SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {formatSubject(s, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ex-cls" className="block text-xs font-medium text-slate-600">
                {pick('القسم', 'Classe')}
              </label>
              <select
                id="ex-cls"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              >
                {SCHOOL_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'fr' ? `${c.nameFr} (${c.id})` : `${c.name} (${c.id})`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ex-date" className="block text-xs font-medium text-slate-600">
                {pick('التاريخ', 'Date')}{' '}
                {type === 'الأسبوع المغلق' && (
                  <span className="font-mono text-[11px] text-[#1f4478]">
                    ({CLOSED_WEEK_START}..{CLOSED_WEEK_END})
                  </span>
                )}
              </label>
              <input
                id="ex-date"
                type="date"
                min={type === 'الأسبوع المغلق' ? CLOSED_WEEK_START : undefined}
                max={type === 'الأسبوع المغلق' ? CLOSED_WEEK_END : undefined}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ex-start" className="block text-xs font-medium text-slate-600">
                  {pick('ساعة البداية', 'Début')}
                </label>
                <input
                  id="ex-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-sm text-slate-900 focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="ex-end" className="block text-xs font-medium text-slate-600">
                  {pick('ساعة النهاية', 'Fin')}
                </label>
                <input
                  id="ex-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-sm text-slate-900 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ex-room" className="block text-xs font-medium text-slate-600">
                {pick('القاعة', 'Salle')}
              </label>
              <select
                id="ex-room"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.name}>
                    {lang === 'fr' ? `${r.code} — ${r.nameFr}` : `${r.code} — ${r.name}`}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158]"
            >
              <Plus className="h-4 w-4" />
              {pick('إضافة الامتحان', 'Ajouter l’examen')}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                {pick('الامتحانات المبرمجة', 'Examens programmés')}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as '' | Exam['type'])}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">{pick('كل الأنواع', 'Tous types')}</option>
                  <option value="الأسبوع المغلق">{pick('الأسبوع المغلق', 'Semaine bloquée')}</option>
                  <option value="فرض تأليفي">{pick('فرض تأليفي', 'Synthèse')}</option>
                  <option value="فرض مراقبة">{pick('فرض مراقبة', 'Contrôle')}</option>
                </select>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">{pick('كل الأقسام', 'Toutes les classes')}</option>
                  {SCHOOL_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'fr' ? c.nameFr : c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredExams.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                {pick('لا توجد امتحانات مطابقة حاليًا.', 'Aucun examen correspondant.')}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {filteredExams.map((ex) => (
                  <li key={ex.id} className="flex items-start justify-between gap-4 py-3.5">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{ex.title}</p>
                      <p className="mt-1 text-xs text-slate-600">
                        <span className="font-semibold text-[#b27f1d]">
                          {lang === 'fr' ? EXAM_TYPE_FR[ex.type] : ex.type}
                        </span>{' '}
                        · {formatSubject(ex.subject, lang)} · {ex.className}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">{ex.date}</span> ·{' '}
                        <span className="font-mono tabular-nums">{ex.time}</span> · {ex.roomName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteExam(ex.id)}
                      aria-label={pick('حذف الامتحان', 'Supprimer')}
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
      )}
    </div>
  );
}
