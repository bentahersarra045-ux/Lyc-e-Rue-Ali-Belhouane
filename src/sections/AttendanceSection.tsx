import { useMemo, useState } from 'react';
import {
  CheckCheck,
  Printer,
  CalendarDays,
  BarChart3,
  FileWarning,
  Search,
  Phone,
  Download,
} from 'lucide-react';
import type { AttendanceRecord, AttendanceStatus, Student } from '../types/school';
import {
  ABSENCE_REASONS,
  DIRECTOR_NAME,
  DIRECTOR_NAME_FR,
  SCHOOL_NAME,
  SCHOOL_NAME_FR,
  getTodayISO,
} from '../data/constants';
import { formatAttendance, useI18n } from '../i18n/translations';
import { TunisianFlag } from '../components/TunisianFlag';

interface AttendanceSectionProps {
  students: Student[];
  attendance: AttendanceRecord[];
  onSetAttendance: (
    studentId: number,
    date: string,
    status: AttendanceStatus,
    reason?: string,
    justified?: boolean
  ) => void;
  onMarkAllPresent: (date: string, studentIds: number[]) => void;
  onExportCsv?: () => void;
}

function getReasonLabel(reason: string | undefined, lang: 'ar' | 'fr'): string {
  if (!reason || !reason.trim()) return lang === 'fr' ? 'Non précisé' : 'غير محدد';
  const preset = ABSENCE_REASONS.find((r) => r.ar === reason || r.fr === reason);
  if (preset) return lang === 'fr' ? preset.fr : preset.ar;
  return reason;
}

export function AttendanceSection({
  students,
  attendance,
  onSetAttendance,
  onMarkAllPresent,
  onExportCsv,
}: AttendanceSectionProps) {
  const { lang, pick } = useI18n();
  const [tab, setTab] = useState<'daily' | 'reasons' | 'stats'>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(getTodayISO().slice(0, 7));
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus | 'unmarked'>('all');
  const [reasonJustifiedFilter, setReasonJustifiedFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [reasonSearch, setReasonSearch] = useState('');

  const classes = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students]
  );

  const studentById = useMemo(() => {
    const map = new Map<number, Student>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const visibleStudents = useMemo(
    () =>
      classFilter === 'all' ? students : students.filter((s) => s.className === classFilter),
    [students, classFilter]
  );

  const recordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      map.set(`${r.studentId}_${r.date}`, r);
    }
    return map;
  }, [attendance]);

  const dailySummary = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let justifiedAbsent = 0;
    let unmarked = 0;
    for (const s of visibleStudents) {
      const rec = recordMap.get(`${s.id}_${selectedDate}`);
      if (rec?.status === 'حاضر') present += 1;
      else if (rec?.status === 'متأخر') late += 1;
      else if (rec?.status === 'غائب') {
        absent += 1;
        if (rec.justified) justifiedAbsent += 1;
      } else unmarked += 1;
    }
    const marked = present + late + absent;
    const total = visibleStudents.length;
    const rate = marked > 0 ? Math.round(((present + late) / marked) * 100) : 0;
    return {
      present,
      late,
      absent,
      justifiedAbsent,
      unjustifiedAbsent: absent - justifiedAbsent,
      unmarked,
      marked,
      total,
      rate,
    };
  }, [visibleStudents, recordMap, selectedDate]);

  const dailyFilteredStudents = useMemo(() => {
    if (statusFilter === 'all') return visibleStudents;
    return visibleStudents.filter((s) => {
      const st = recordMap.get(`${s.id}_${selectedDate}`)?.status;
      if (statusFilter === 'unmarked') return !st;
      return st === statusFilter;
    });
  }, [visibleStudents, statusFilter, recordMap, selectedDate]);

  const dailyExceptions = useMemo(() => {
    const list: { student: Student; record: AttendanceRecord }[] = [];
    for (const s of visibleStudents) {
      const rec = recordMap.get(`${s.id}_${selectedDate}`);
      if (rec && (rec.status === 'غائب' || rec.status === 'متأخر')) {
        list.push({ student: s, record: rec });
      }
    }
    return list;
  }, [visibleStudents, recordMap, selectedDate]);

  // All absences & lateness records log (for Tab 2)
  const absenceLog = useMemo(() => {
    const q = reasonSearch.trim().toLowerCase();
    return attendance
      .filter((r) => r.status === 'غائب' || r.status === 'متأخر')
      .map((r) => ({ record: r, student: studentById.get(r.studentId) }))
      .filter((item): item is { record: AttendanceRecord; student: Student } => Boolean(item.student))
      .filter(({ record, student }) => {
        if (classFilter !== 'all' && student.className !== classFilter) return false;
        if (reasonJustifiedFilter === 'yes' && !record.justified) return false;
        if (reasonJustifiedFilter === 'no' && record.justified) return false;
        if (
          q &&
          !student.name.toLowerCase().includes(q) &&
          !student.className.toLowerCase().includes(q) &&
          !(record.reason ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.record.date.localeCompare(a.record.date));
  }, [attendance, studentById, classFilter, reasonJustifiedFilter, reasonSearch]);

  // Monthly statistics (for Tab 3)
  const visibleIdSet = useMemo(() => new Set(visibleStudents.map((s) => s.id)), [visibleStudents]);

  const monthRecords = useMemo(
    () =>
      attendance.filter(
        (r) => r.date.startsWith(selectedMonth) && visibleIdSet.has(r.studentId)
      ),
    [attendance, selectedMonth, visibleIdSet]
  );

  const monthlyTotals = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let justifiedAbsent = 0;
    for (const r of monthRecords) {
      if (r.status === 'حاضر') present += 1;
      else if (r.status === 'متأخر') late += 1;
      else {
        absent += 1;
        if (r.justified) justifiedAbsent += 1;
      }
    }
    const total = present + late + absent;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return {
      present,
      late,
      absent,
      justifiedAbsent,
      unjustifiedAbsent: absent - justifiedAbsent,
      total,
      rate,
    };
  }, [monthRecords]);

  // Daily attendance rate series inside selected month
  const dailySeries = useMemo(() => {
    const byDate = new Map<string, { present: number; late: number; absent: number }>();
    for (const r of monthRecords) {
      const entry = byDate.get(r.date) ?? { present: 0, late: 0, absent: 0 };
      if (r.status === 'حاضر') entry.present += 1;
      else if (r.status === 'متأخر') entry.late += 1;
      else entry.absent += 1;
      byDate.set(r.date, entry);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, counts]) => {
        const total = counts.present + counts.late + counts.absent;
        const rate = total > 0 ? Math.round(((counts.present + counts.late) / total) * 100) : 0;
        return { date, ...counts, total, rate };
      });
  }, [monthRecords]);

  // Class-level attendance rate inside selected month (always across all students for school comparison)
  const classBreakdown = useMemo(() => {
    const map = new Map<string, { present: number; late: number; absent: number }>();
    for (const r of attendance) {
      if (!r.date.startsWith(selectedMonth)) continue;
      const st = studentById.get(r.studentId);
      if (!st) continue;
      const entry = map.get(st.className) ?? { present: 0, late: 0, absent: 0 };
      if (r.status === 'حاضر') entry.present += 1;
      else if (r.status === 'متأخر') entry.late += 1;
      else entry.absent += 1;
      map.set(st.className, entry);
    }
    return Array.from(map.entries())
      .map(([className, c]) => {
        const total = c.present + c.late + c.absent;
        const rate = total > 0 ? Math.round(((c.present + c.late) / total) * 100) : 0;
        return { className, ...c, total, rate };
      })
      .sort((a, b) => b.rate - a.rate);
  }, [attendance, selectedMonth, studentById]);

  // Absence & late reason distribution inside selected month
  const reasonBreakdown = useMemo(() => {
    const counts = new Map<string, { label: string; count: number; justified: number }>();
    let total = 0;
    for (const r of monthRecords) {
      if (r.status === 'حاضر') continue;
      total += 1;
      const key = r.reason?.trim() || 'غير محدد';
      const existing = counts.get(key) ?? { label: getReasonLabel(r.reason, lang), count: 0, justified: 0 };
      existing.count += 1;
      if (r.justified) existing.justified += 1;
      counts.set(key, existing);
    }
    return {
      total,
      rows: Array.from(counts.values()).sort((a, b) => b.count - a.count),
    };
  }, [monthRecords, lang]);

  // Per-student monthly report rows
  const monthlyRows = useMemo(() => {
    return visibleStudents.map((s) => {
      let present = 0;
      let late = 0;
      let absent = 0;
      let justified = 0;
      let latestReason = '';
      let latestDate = '';
      for (const r of monthRecords) {
        if (r.studentId !== s.id) continue;
        if (r.status === 'حاضر') present += 1;
        else if (r.status === 'متأخر') {
          late += 1;
          if (r.reason && r.date >= latestDate) {
            latestDate = r.date;
            latestReason = r.reason;
          }
        } else {
          absent += 1;
          if (r.justified) justified += 1;
          if (r.reason && r.date >= latestDate) {
            latestDate = r.date;
            latestReason = r.reason;
          }
        }
      }
      const total = present + late + absent;
      const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
      return {
        student: s,
        present,
        late,
        absent,
        justified,
        unjustified: absent - justified,
        total,
        rate,
        latestReason,
      };
    });
  }, [visibleStudents, monthRecords]);

  const statuses: { value: AttendanceStatus; activeClass: string }[] = [
    { value: 'حاضر', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
    { value: 'متأخر', activeClass: 'bg-amber-500 text-white border-amber-500' },
    { value: 'غائب', activeClass: 'bg-rose-600 text-white border-rose-600' },
  ];

  const handlePresetReason = (rec: AttendanceRecord, value: string) => {
    if (value === '__custom__') {
      onSetAttendance(rec.studentId, rec.date, rec.status, '', rec.justified ?? false);
      return;
    }
    const preset = ABSENCE_REASONS.find((r) => r.ar === value);
    onSetAttendance(
      rec.studentId,
      rec.date,
      rec.status,
      value,
      preset ? preset.justified : rec.justified ?? false
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('متابعة الحضور وغياب التلاميذ', 'Suivi des présences & absences')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'تسجيل الحضور والغياب مع سبب الغياب وحالة التبرير، واستخراج الإحصائيات اليومية والشهرية للمعهد.',
              'Pointage quotidien avec motif et justificatif d’absence, statistiques journalières et mensuelles imprimables.'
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
              {pick('تصدير CSV', 'Exporter CSV')}
            </button>
          )}
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('daily')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'daily' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {pick('السجل اليومي', 'Pointage quotidien')}
            </button>
            <button
              type="button"
              onClick={() => setTab('reasons')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'reasons' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileWarning className="h-3.5 w-3.5" />
              {pick(`أسباب الغياب (${absenceLog.length})`, `Motifs (${absenceLog.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'stats' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {pick('الإحصائيات والتقارير', 'Statistiques & rapports')}
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: DAILY ROLL CALL + ABSENCE REASONS */}
      {tab === 'daily' && (
        <div className="print-only-sheet space-y-5">
          {/* Print-only official header */}
          <div className="hidden items-center justify-between border-b-2 border-[#0f223d] pb-3 print:flex">
            <div className="text-xs">
              <p className="font-bold text-slate-900">{pick(SCHOOL_NAME, SCHOOL_NAME_FR)}</p>
              <p>{pick(`التقرير اليومي للحضور والغياب — ${selectedDate}`, `Rapport quotidien — ${selectedDate}`)}</p>
            </div>
            <TunisianFlag className="h-9 w-14 rounded border border-slate-200" />
            <p className="text-xs font-semibold text-slate-700">{pick(DIRECTOR_NAME, DIRECTOR_NAME_FR)}</p>
          </div>

          {/* Daily KPI strip */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">{pick('الحاضرون', 'Présents')}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {dailySummary.present}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">{pick('المتأخرون', 'En retard')}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
                {dailySummary.late}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">{pick('الغائبون', 'Absents')}</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-rose-600 tabular-nums">
                  {dailySummary.absent}
                </span>
                {dailySummary.absent > 0 && (
                  <span className="text-xs text-slate-500">
                    ({dailySummary.justifiedAbsent} {pick('مبرر', 'just.')} / {dailySummary.unjustifiedAbsent}{' '}
                    {pick('غير مبرر', 'non just.')})
                  </span>
                )}
              </p>
            </div>
            <div className="bg-white p-4">
              <p className="text-xs text-slate-500">{pick('نسبة الحضور بالمعهد', 'Taux de présence')}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
                {dailySummary.rate}%
              </p>
            </div>
          </div>

          {/* Daily distribution bar */}
          {dailySummary.total > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="mb-1.5 flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  {pick(`توزيع المواظبة ليوم ${selectedDate}`, `Répartition du ${selectedDate}`)}
                </span>
                <span className="font-mono tabular-nums">
                  {dailySummary.marked} / {dailySummary.total} {pick('مسجّل', 'pointés')}
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="bg-emerald-600"
                  style={{ width: `${(dailySummary.present / dailySummary.total) * 100}%` }}
                />
                <div
                  className="bg-amber-500"
                  style={{ width: `${(dailySummary.late / dailySummary.total) * 100}%` }}
                />
                <div
                  className="bg-rose-600"
                  style={{ width: `${(dailySummary.absent / dailySummary.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Roll call table */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="date"
                  aria-label={pick('التاريخ', 'Date')}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900"
                />
                <select
                  aria-label={pick('القسم', 'Classe')}
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                >
                  <option value="all">{pick('جميع الأقسام', 'Toutes les classes')}</option>
                  {classes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={pick('الحالة', 'Statut')}
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | AttendanceStatus | 'unmarked')
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                >
                  <option value="all">{pick('كل الحالات', 'Tous statuts')}</option>
                  <option value="حاضر">{pick('حاضر', 'Présent')}</option>
                  <option value="متأخر">{pick('متأخر', 'En retard')}</option>
                  <option value="غائب">{pick('غائب', 'Absent')}</option>
                  <option value="unmarked">{pick('غير مسجل', 'Non pointé')}</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  {pick('طباعة اليومي', 'Imprimer')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onMarkAllPresent(
                      selectedDate,
                      visibleStudents.map((s) => s.id)
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163158] whitespace-nowrap shrink-0"
                >
                  <CheckCheck className="h-4 w-4" />
                  {pick('تحديد الجميع حاضرين', 'Marquer tous présents')}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-start">{pick('التلميذ', 'Élève')}</th>
                    <th className="px-3 py-3 text-start">{pick('القسم', 'Classe')}</th>
                    <th className="px-3 py-3 text-start">{pick('الحالة', 'Statut')}</th>
                    <th className="px-3 py-3 text-start">{pick('سبب الغياب / التأخر', 'Motif')}</th>
                    <th className="no-print px-4 py-3 text-end">{pick('تسجيل', 'Pointage')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyFilteredStudents.map((s) => {
                    const rec = recordMap.get(`${s.id}_${selectedDate}`);
                    const current = rec?.status;
                    const needsReason = current === 'غائب' || current === 'متأخر';
                    const isPreset = ABSENCE_REASONS.some((r) => r.ar === (rec?.reason ?? ''));

                    return (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{s.name}</p>
                          <p className="font-mono text-[11px] text-slate-400">{s.studentCode}</p>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {s.className}
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                          <span
                            className={
                              current === 'حاضر'
                                ? 'text-emerald-700'
                                : current === 'متأخر'
                                ? 'text-amber-600'
                                : current === 'غائب'
                                ? 'text-rose-600'
                                : 'text-slate-400'
                            }
                          >
                            {formatAttendance(current ?? 'غير مسجل', lang)}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          {needsReason && rec ? (
                            <>
                              <div className="no-print flex flex-wrap items-center gap-1.5">
                                <select
                                  aria-label={pick(`سبب لـ ${s.name}`, `Motif pour ${s.name}`)}
                                  value={isPreset ? rec.reason : rec.reason ? '__custom__' : ''}
                                  onChange={(e) => handlePresetReason(rec, e.target.value)}
                                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 focus:bg-white"
                                >
                                  <option value="">{pick('اختر السبب...', 'Choisir un motif...')}</option>
                                  {ABSENCE_REASONS.map((r) => (
                                    <option key={r.ar} value={r.ar}>
                                      {pick(r.ar, r.fr)}
                                    </option>
                                  ))}
                                  <option value="__custom__">{pick('سبب مخصص...', 'Motif personnalisé...')}</option>
                                </select>
                                {(!isPreset || rec.reason === 'أخرى') && (
                                  <input
                                    type="text"
                                    value={rec.reason === 'أخرى' ? '' : rec.reason ?? ''}
                                    onChange={(e) =>
                                      onSetAttendance(
                                        s.id,
                                        selectedDate,
                                        rec.status,
                                        e.target.value,
                                        rec.justified ?? false
                                      )
                                    }
                                    placeholder={pick('اكتب السبب...', 'Préciser...')}
                                    className="w-36 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900"
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetAttendance(
                                      s.id,
                                      selectedDate,
                                      rec.status,
                                      rec.reason ?? '',
                                      !rec.justified
                                    )
                                  }
                                  className={`rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                                    rec.justified
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                      : 'border-rose-200 bg-rose-50 text-rose-700'
                                  }`}
                                >
                                  {rec.justified ? pick('مبرر', 'Justifié') : pick('غير مبرر', 'Non justifié')}
                                </button>
                              </div>
                              <span className="hidden text-xs text-slate-700 print:inline">
                                {(() => {
                                  const reasonText = getReasonLabel(rec.reason, lang);
                                  const justText = rec.justified
                                    ? pick('مبرر', 'Justifié')
                                    : pick('غير مبرر', 'Non justifié');
                                  return reasonText === justText ? reasonText : `${reasonText} (${justText})`;
                                })()}
                              </span>
                            </>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                        <td className="no-print px-4 py-3 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {statuses.map((st) => (
                              <button
                                key={st.value}
                                type="button"
                                onClick={() => onSetAttendance(s.id, selectedDate, st.value)}
                                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                                  current === st.value
                                    ? st.activeClass
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {formatAttendance(st.value, lang)}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Daily absences & lateness quick follow-up card */}
          {dailyExceptions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">
                {pick('قائمة الغائبين والمتأخرين ليوم', 'Absents & retards du')}{' '}
                <span dir="ltr" className="font-mono tabular-nums">
                  {selectedDate}
                </span>{' '}
                ({dailyExceptions.length})
              </h2>
              <ul className="mt-3 divide-y divide-slate-100">
                {dailyExceptions.map(({ student, record }) => {
                  const reasonText = getReasonLabel(record.reason, lang);
                  const justText = record.justified
                    ? pick('مبرر', 'Justifié')
                    : pick('غير مبرر', 'Non justifié');
                  return (
                  <li
                    key={record.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{student.name}</span>{' '}
                      <span className="text-slate-500">· {student.className}</span>
                      <p className="mt-0.5 text-slate-600">
                        <span
                          className={
                            record.status === 'غائب' ? 'font-semibold text-rose-600' : 'font-semibold text-amber-600'
                          }
                        >
                          {formatAttendance(record.status, lang)}
                        </span>{' '}
                        — {reasonText === justText ? reasonText : `${reasonText} (${justText})`}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span dir="ltr">{student.guardianPhone}</span>
                    </span>
                  </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ABSENCE REASONS LOG */}
      {tab === 'reasons' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pick('سجل الغيابات والتأخرات وأسبابها', 'Registre des absences, retards & motifs')}
              </h2>
              <p className="text-xs text-slate-500">
                {pick(
                  'مراجعة وتحديث أسباب الغياب وحالة التبرير مباشرة.',
                  'Consultez et mettez à jour les motifs et justificatifs.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={reasonSearch}
                  onChange={(e) => setReasonSearch(e.target.value)}
                  placeholder={pick('بحث بالاسم أو السبب...', 'Rechercher...')}
                  className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pe-3 ps-8 text-xs text-slate-800 focus:bg-white"
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="all">{pick('جميع الأقسام', 'Toutes les classes')}</option>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={reasonJustifiedFilter}
                onChange={(e) => setReasonJustifiedFilter(e.target.value as 'all' | 'yes' | 'no')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="all">{pick('الكل (مبرر / غير مبرر)', 'Tous')}</option>
                <option value="yes">{pick('مبرر فقط', 'Justifiés')}</option>
                <option value="no">{pick('غير مبرر فقط', 'Non justifiés')}</option>
              </select>
            </div>
          </div>

          {absenceLog.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              {pick('لا توجد حالات غياب أو تأخر مطابقة.', 'Aucune absence ou retard correspondant.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-start">{pick('التاريخ', 'Date')}</th>
                    <th className="px-3 py-2.5 text-start">{pick('التلميذ', 'Élève')}</th>
                    <th className="px-3 py-2.5 text-start">{pick('الحالة', 'Statut')}</th>
                    <th className="px-3 py-2.5 text-start">{pick('السبب', 'Motif')}</th>
                    <th className="px-3 py-2.5 text-center">{pick('التبرير', 'Justificatif')}</th>
                    <th className="px-3 py-2.5 text-end">{pick('هاتف الولي', 'Tél. parent')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {absenceLog.map(({ record, student }) => (
                    <tr key={record.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {record.date}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{student.name}</p>
                        <p className="text-xs text-slate-500">{student.className}</p>
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold whitespace-nowrap">
                        <span className={record.status === 'غائب' ? 'text-rose-600' : 'text-amber-600'}>
                          {formatAttendance(record.status, lang)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={record.reason ?? ''}
                          onChange={(e) =>
                            onSetAttendance(
                              record.studentId,
                              record.date,
                              record.status,
                              e.target.value,
                              record.justified ?? false
                            )
                          }
                          placeholder={pick('أضف سبب الغياب...', 'Ajouter un motif...')}
                          className="w-full min-w-[160px] rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 focus:bg-white"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onSetAttendance(
                              record.studentId,
                              record.date,
                              record.status,
                              record.reason ?? '',
                              !record.justified
                            )
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                            record.justified
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          {record.justified ? pick('مبرر', 'Justifié') : pick('غير مبرر', 'Non justifié')}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-end font-mono text-xs text-slate-600 whitespace-nowrap">
                        <span dir="ltr">{student.guardianPhone}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DAILY & MONTHLY STATISTICS + PRINTABLE REPORT */}
      {tab === 'stats' && (
        <div className="print-only-sheet space-y-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="month"
                aria-label={pick('الشهر', 'Mois')}
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900"
              />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
              >
                <option value="all">{pick('جميع الأقسام', 'Toutes les classes')}</option>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163158] whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              {pick('طباعة التقرير الشهري', 'Imprimer le rapport')}
            </button>
          </div>

          {/* Official title bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {pick('إحصائيات وتقرير المواظبة الشهري —', 'Statistiques & rapport mensuel d’assiduité —')}{' '}
                <span dir="ltr" className="font-mono tabular-nums">
                  {selectedMonth}
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                {pick(`${SCHOOL_NAME} · ${DIRECTOR_NAME}`, `${SCHOOL_NAME_FR} · ${DIRECTOR_NAME_FR}`)}
              </p>
            </div>
            <TunisianFlag className="h-9 w-14 rounded border border-slate-200" />
          </div>

          {/* Monthly KPI strip */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
            <div className="bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{pick('نسبة الحضور الشهرية', 'Taux mensuel')}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
                {monthlyTotals.total > 0 ? `${monthlyTotals.rate}%` : '—'}
              </p>
            </div>
            <div className="bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{pick('إجمالي الحضور', 'Total présences')}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {monthlyTotals.present}
              </p>
            </div>
            <div className="bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{pick('إجمالي التأخرات', 'Total retards')}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
                {monthlyTotals.late}
              </p>
            </div>
            <div className="bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{pick('إجمالي الغيابات', 'Total absences')}</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-rose-600 tabular-nums">
                  {monthlyTotals.absent}
                </span>
                {monthlyTotals.absent > 0 && (
                  <span className="text-xs text-slate-500">
                    ({monthlyTotals.justifiedAbsent} {pick('مبرر', 'just.')} /{' '}
                    {monthlyTotals.unjustifiedAbsent} {pick('غير مبرر', 'non just.')})
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Daily attendance trend chart (stacked bars per day in selected month) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                {pick('نسبة الحضور اليومي خلال الشهر', 'Évolution quotidienne du taux de présence')}
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
                  {pick('حاضر', 'Présent')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                  {pick('متأخر', 'Retard')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
                  {pick('غائب', 'Absent')}
                </span>
              </div>
            </div>

            {dailySeries.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                {pick('لا توجد بيانات حضور مسجلة لهذا الشهر.', 'Aucune donnée enregistrée pour ce mois.')}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto pb-1">
                <div className="flex min-w-[360px] items-end gap-3" style={{ height: 180 }}>
                  {dailySeries.map((d) => {
                    const pPct = (d.present / d.total) * 100;
                    const lPct = (d.late / d.total) * 100;
                    const aPct = (d.absent / d.total) * 100;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d.date);
                          setTab('daily');
                        }}
                        title={`${d.date} — ${d.rate}%`}
                        className="group flex h-full min-w-[44px] flex-1 flex-col items-center justify-end gap-1.5"
                      >
                        <span className="font-mono text-[11px] font-bold text-[#0f223d] tabular-nums">
                          {d.rate}%
                        </span>
                        <div className="flex h-[126px] w-full max-w-[42px] flex-col justify-end overflow-hidden rounded-md bg-slate-100 group-hover:ring-2 group-hover:ring-[#0f223d]/30">
                          {aPct > 0 && <div className="w-full bg-rose-500" style={{ height: `${aPct}%` }} />}
                          {lPct > 0 && <div className="w-full bg-amber-400" style={{ height: `${lPct}%` }} />}
                          {pPct > 0 && <div className="w-full bg-emerald-600" style={{ height: `${pPct}%` }} />}
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {d.date.slice(5)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Class breakdown + Absence reasons breakdown */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-900">
                {pick('نسبة الحضور حسب القسم', 'Taux de présence par classe')}
              </h3>
              {classBreakdown.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">—</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {classBreakdown.map((c) => (
                    <li key={c.className} className="text-xs">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-slate-800">{c.className}</span>
                        <span className="font-mono font-bold text-slate-700 tabular-nums">
                          {c.rate}%{' '}
                          <span className="font-normal text-slate-400">
                            ({c.absent} {pick('غ', 'abs')})
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            c.rate >= 90 ? 'bg-emerald-600' : c.rate >= 75 ? 'bg-amber-500' : 'bg-rose-600'
                          }`}
                          style={{ width: `${c.rate}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-900">
                {pick('توزيع أسباب الغياب والتأخر', 'Répartition des motifs')}
              </h3>
              {reasonBreakdown.rows.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {pick('لا توجد غيابات أو تأخرات مسجلة هذا الشهر.', 'Aucune absence ni retard ce mois.')}
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {reasonBreakdown.rows.map((row) => {
                    const pct = Math.round((row.count / reasonBreakdown.total) * 100);
                    return (
                      <li key={row.label} className="text-xs">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-slate-800">{row.label}</span>
                          <span className="font-mono font-bold text-slate-700 tabular-nums">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-[#1f4478]" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Per-student monthly breakdown table */}
          <div className="overflow-x-auto">
            <h3 className="mb-2.5 text-sm font-bold text-slate-900">
              {pick('الكشف الشهري التفصيلي للتلاميذ', 'Détail mensuel par élève')}
            </h3>
            <table className="w-full text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{pick('التلميذ', 'Élève')}</th>
                  <th className="px-3 py-2.5 text-start">{pick('القسم', 'Classe')}</th>
                  <th className="px-2.5 py-2.5 text-center">{pick('حاضر', 'Présent')}</th>
                  <th className="px-2.5 py-2.5 text-center">{pick('متأخر', 'Retard')}</th>
                  <th className="px-2.5 py-2.5 text-center">{pick('غائب', 'Absent')}</th>
                  <th className="px-2.5 py-2.5 text-center">{pick('غير مبرر', 'Non just.')}</th>
                  <th className="px-3 py-2.5 text-start">{pick('نسبة المواظبة', 'Taux')}</th>
                  <th className="px-3 py-2.5 text-start">{pick('آخر سبب مسجل', 'Dernier motif')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlyRows.map((row) => (
                  <tr key={row.student.id}>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{row.student.name}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">{row.student.className}</td>
                    <td className="px-2.5 py-2.5 text-center font-medium text-emerald-700 tabular-nums">
                      {row.present}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-medium text-amber-600 tabular-nums">
                      {row.late}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-medium text-rose-600 tabular-nums">
                      {row.absent}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-medium text-rose-700 tabular-nums">
                      {row.unjustified}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              row.rate >= 85
                                ? 'bg-emerald-600'
                                : row.rate >= 70
                                ? 'bg-amber-500'
                                : 'bg-rose-600'
                            }`}
                            style={{ width: `${row.rate}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          {row.total > 0 ? `${row.rate}%` : '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">
                      {row.latestReason ? getReasonLabel(row.latestReason, lang) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
