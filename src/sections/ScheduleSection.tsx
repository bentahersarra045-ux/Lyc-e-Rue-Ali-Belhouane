import { useState, useMemo } from 'react';
import { CalendarPlus, Trash2 } from 'lucide-react';
import type { ScheduleLesson, SchoolRoom, Teacher, ToastMessage } from '../types/school';
import {
  SCHOOL_CLASSES,
  SCHOOL_SUBJECTS,
  TIME_SLOTS,
  WEEK_DAYS,
} from '../data/constants';
import { formatDay, formatSubject, useI18n } from '../i18n/translations';

interface ScheduleSectionProps {
  schedule: ScheduleLesson[];
  teachers: Teacher[];
  rooms: SchoolRoom[];
  onAddLesson: (lesson: Omit<ScheduleLesson, 'id'>) => void;
  onDeleteLesson: (id: number) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

function parseRangeMinutes(range: string): [number, number] | null {
  const parts = range.split('-').map((s) => s.trim());
  if (parts.length !== 2) return null;
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return NaN;
    return h * 60 + m;
  };
  const a = toMin(parts[0]);
  const b = toMin(parts[1]);
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return null;
  return [a, b];
}

function rangesOverlap(a: string, b: string): boolean {
  if (a === b) return true;
  const ra = parseRangeMinutes(a);
  const rb = parseRangeMinutes(b);
  if (!ra || !rb) return false;
  return ra[0] < rb[1] && rb[0] < ra[1];
}

export function ScheduleSection({
  schedule,
  teachers,
  rooms,
  onAddLesson,
  onDeleteLesson,
  notify,
}: ScheduleSectionProps) {
  const { lang, pick } = useI18n();
  const [classId, setClassId] = useState(
    SCHOOL_CLASSES.find((c) => c.id === '4/MATH/1')?.id ?? SCHOOL_CLASSES[0].id
  );
  const [teacherId, setTeacherId] = useState(teachers[0] ? String(teachers[0].id) : '');
  const [subject, setSubject] = useState(teachers[0] ? teachers[0].subject : SCHOOL_SUBJECTS[0]);
  const [day, setDay] = useState(WEEK_DAYS[0]);
  const [useCustomTime, setUseCustomTime] = useState(false);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0].value);
  const [customStart, setCustomStart] = useState('08:00');
  const [customEnd, setCustomEnd] = useState('10:00');
  const [roomId, setRoomId] = useState(rooms[0] ? String(rooms[0].id) : '');
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filterClass, setFilterClass] = useState(
    SCHOOL_CLASSES.find((c) => c.id === '4/MATH/1')?.id ?? ''
  );

  const handleTeacherChange = (nextId: string) => {
    setTeacherId(nextId);
    const t = teachers.find((x) => x.id === Number(nextId));
    if (t) setSubject(t.subject);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const tId = Number(teacherId);
    const rId = Number(roomId);
    if (!classId || !tId || !rId) {
      notify(
        pick('يرجى اختيار القسم والأستاذ والقاعة.', 'Choisissez la classe, l’enseignant et la salle.'),
        'warning'
      );
      return;
    }

    let timeValue = timeSlot;
    if (useCustomTime) {
      if (!customStart || !customEnd || customEnd <= customStart) {
        const msg = pick(
          'يرجى إدخال توقيت صحيح (ساعة النهاية بعد ساعة البداية).',
          'Horaire invalide : l’heure de fin doit dépasser l’heure de début.'
        );
        setMessage({ text: msg, tone: 'error' });
        notify(msg, 'warning');
        return;
      }
      timeValue = `${customStart}-${customEnd}`;
    }

    const teacher = teachers.find((t) => t.id === tId);
    const selectedClass = SCHOOL_CLASSES.find((c) => c.id === classId);
    const room = rooms.find((r) => r.id === rId);
    if (!teacher || !selectedClass || !room) {
      notify(pick('تعذر العثور على البيانات المختارة.', 'Données introuvables.'), 'error');
      return;
    }

    if (teacher.subject !== subject) {
      const msg = pick(
        `اختصاص الأستاذ (${teacher.subject}) لا يطابق المادة المختارة (${subject}).`,
        `La matière de l’enseignant (${formatSubject(teacher.subject, 'fr')}) ne correspond pas à (${formatSubject(subject, 'fr')}).`
      );
      setMessage({ text: msg, tone: 'error' });
      notify(msg, 'warning');
      return;
    }

    const conflict = schedule.find(
      (h) =>
        h.day === day &&
        rangesOverlap(h.time, timeValue) &&
        (h.classId === classId || h.teacherId === tId || h.roomId === rId)
    );
    if (conflict) {
      const reason =
        conflict.classId === classId
          ? pick(`القسم (${conflict.className}) لديه حصة أخرى`, `La classe (${conflict.className}) est déjà occupée`)
          : conflict.teacherId === tId
          ? pick(`الأستاذ (${conflict.teacherName}) مرتبط بقسم آخر`, `L’enseignant (${conflict.teacherName}) est déjà pris`)
          : pick(`القاعة (${conflict.roomName}) محجوزة لحصة أخرى`, `La salle (${conflict.roomName}) est déjà réservée`);
      const msg = pick(`يوجد تعارض في هذا التوقيت: ${reason}.`, `Conflit détecté : ${reason}.`);
      setMessage({ text: msg, tone: 'error' });
      notify(msg, 'error');
      return;
    }

    onAddLesson({
      classId,
      className: selectedClass.name,
      teacherId: tId,
      teacherName: teacher.name,
      subject,
      day,
      time: timeValue,
      roomId: rId,
      roomName: room.name,
    });
    setFilterClass(classId);
    setMessage({
      text: pick('تمت إضافة الحصة الدراسية بنجاح.', 'Séance ajoutée avec succès.'),
      tone: 'success',
    });
    notify(pick('تمت إضافة الحصة إلى الجدول.', 'Séance ajoutée à l’emploi du temps.'), 'success');
  };

  const filteredSchedule = useMemo(() => {
    if (!filterClass) return schedule;
    return schedule.filter((l) => l.classId === filterClass);
  }, [schedule, filterClass]);

  const allSlots = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of TIME_SLOTS) map.set(s.value, s.label);
    for (const l of filteredSchedule) {
      if (!map.has(l.time)) map.set(l.time, l.time.replace('-', ' - '));
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.value.localeCompare(b.value));
  }, [filteredSchedule]);

  const gridLookup = useMemo(() => {
    const map = new Map<string, ScheduleLesson[]>();
    for (const l of filteredSchedule) {
      const key = `${l.day}__${l.time}`;
      const arr = map.get(key) ?? [];
      arr.push(l);
      map.set(key, arr);
    }
    return map;
  }, [filteredSchedule]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('الجداول الدراسية', 'Emplois du temps')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'برمجة الحصص حسب القسم والأستاذ والمادة والقاعة مع كشف تلقائي لأي تعارض وتوقيت مخصص.',
              'Planification hebdomadaire avec détection automatique des conflits et horaires personnalisés.'
            )}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
              viewMode === 'grid' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {pick('الجدول الأسبوعي', 'Grille hebdomadaire')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
              viewMode === 'list' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {pick(`القائمة (${schedule.length})`, `Liste (${schedule.length})`)}
          </button>
        </div>
      </div>

      {/* Add lesson form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            {pick('إضافة حصة دراسية', 'Ajouter une séance')}
          </h2>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={useCustomTime}
              onChange={(e) => setUseCustomTime(e.target.checked)}
              className="rounded border-slate-300"
            />
            {pick('توقيت مخصص (بداية / نهاية)', 'Horaire personnalisé')}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="sc-class" className="block text-xs font-medium text-slate-600">
              {pick('القسم', 'Classe')}
            </label>
            <select
              id="sc-class"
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
            <label htmlFor="sc-teacher" className="block text-xs font-medium text-slate-600">
              {pick('الأستاذ', 'Enseignant')}
            </label>
            <select
              id="sc-teacher"
              value={teacherId}
              onChange={(e) => handleTeacherChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            >
              <option value="">{pick('اختر الأستاذ', 'Choisir un enseignant')}</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({formatSubject(t.subject, lang)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sc-subject" className="block text-xs font-medium text-slate-600">
              {pick('المادة', 'Matière')}
            </label>
            <select
              id="sc-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            >
              {SCHOOL_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {formatSubject(s, lang)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sc-day" className="block text-xs font-medium text-slate-600">
              {pick('اليوم', 'Jour')}
            </label>
            <select
              id="sc-day"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            >
              {WEEK_DAYS.map((d) => (
                <option key={d} value={d}>
                  {formatDay(d, lang)}
                </option>
              ))}
            </select>
          </div>

          {useCustomTime ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="sc-start" className="block text-xs font-medium text-slate-600">
                  {pick('من', 'Début')}
                </label>
                <input
                  id="sc-start"
                  type="time"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-sm text-slate-900 focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="sc-end" className="block text-xs font-medium text-slate-600">
                  {pick('إلى', 'Fin')}
                </label>
                <input
                  id="sc-end"
                  type="time"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-sm text-slate-900 focus:bg-white"
                />
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="sc-time" className="block text-xs font-medium text-slate-600">
                {pick('التوقيت', 'Créneau')}
              </label>
              <select
                id="sc-time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:bg-white"
              >
                {TIME_SLOTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="sc-room" className="block text-xs font-medium text-slate-600">
              {pick(`القاعة (${rooms.length})`, `Salle (${rooms.length})`)}
            </label>
            <select
              id="sc-room"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'fr' ? `${r.code} — ${r.nameFr}` : `${r.code} — ${r.name}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p
            className={`text-xs font-medium ${
              message?.tone === 'error'
                ? 'text-rose-600'
                : message?.tone === 'success'
                ? 'text-emerald-700'
                : 'text-slate-500'
            }`}
          >
            {message
              ? message.text
              : pick(
                  'يتحقق النظام تلقائيًا من تطابق الاختصاص وعدم تداخل القاعة أو الأستاذ أو القسم.',
                  'Vérification automatique de la matière et des chevauchements (salle, prof, classe).'
                )}
          </p>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163158] whitespace-nowrap"
          >
            <CalendarPlus className="h-4 w-4" />
            {pick('إضافة الحصة', 'Ajouter')}
          </button>
        </div>
      </form>

      {/* Schedule display */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            {pick('الجدول المسجل', 'Séances planifiées')}
          </h2>
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            aria-label={pick('تصفية الجدول حسب القسم', 'Filtrer par classe')}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
          >
            <option value="">{pick('كل الأقسام', 'Toutes les classes')}</option>
            {SCHOOL_CLASSES.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'fr' ? c.nameFr : c.name}
              </option>
            ))}
          </select>
        </div>

        {viewMode === 'grid' ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-start text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="w-28 px-2 py-2.5 text-start font-semibold">
                    {pick('التوقيت', 'Horaire')}
                  </th>
                  {WEEK_DAYS.map((d) => (
                    <th key={d} className="px-2 py-2.5 text-start font-semibold text-slate-900">
                      {formatDay(d, lang)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allSlots.map((slot) => (
                  <tr key={slot.value} className="align-top">
                    <td className="px-2 py-3 font-mono font-semibold tabular-nums text-[#0f223d] whitespace-nowrap">
                      {slot.label}
                    </td>
                    {WEEK_DAYS.map((d) => {
                      const lessons = gridLookup.get(`${d}__${slot.value}`) ?? [];
                      return (
                        <td
                          key={d}
                          className="min-w-[115px] border-s border-slate-100 bg-slate-50/40 p-2"
                        >
                          {lessons.length === 0 ? (
                            <span className="text-slate-300">—</span>
                          ) : (
                            <div className="space-y-2">
                              {lessons.map((l) => (
                                <div key={l.id} className="flex flex-col gap-0.5">
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-semibold text-slate-900">
                                      {formatSubject(l.subject, lang)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteLesson(l.id)}
                                      aria-label={pick('حذف الحصة', 'Supprimer')}
                                      className="text-slate-400 hover:text-rose-600"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                  {!filterClass && (
                                    <span className="font-medium text-[#1f4478]">{l.className}</span>
                                  )}
                                  <span className="text-slate-600">{l.teacherName}</span>
                                  <span className="text-slate-400">{l.roomName}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {filteredSchedule.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {pick('لا توجد حصص مسجلة بعد.', 'Aucune séance enregistrée.')}
              </p>
            ) : (
              filteredSchedule.map((l) => (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-900">
                      {formatSubject(l.subject, lang)} —{' '}
                      <span className="text-[#1f4478]">{l.className}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDay(l.day, lang)} ·{' '}
                      <span className="font-mono tabular-nums">{l.time}</span> · {l.teacherName} ·{' '}
                      {l.roomName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteLesson(l.id)}
                    aria-label={pick('حذف الحصة', 'Supprimer')}
                    className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
