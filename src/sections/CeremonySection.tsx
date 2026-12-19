import { useState, useRef, useEffect } from 'react';
import { Play, Square, Upload, Check } from 'lucide-react';
import type { CeremonyRecord, Student, ToastMessage } from '../types/school';
import {
  CEREMONY_OFFICIAL_TIME,
  CEREMONY_OFFICIAL_TIME_FR,
  CEREMONY_STEPS,
  DIRECTOR_NAME,
  DIRECTOR_NAME_FR,
  SCHOOL_NAME,
  SCHOOL_NAME_FR,
} from '../data/constants';
import { useI18n } from '../i18n/translations';
import { TunisianFlag } from '../components/TunisianFlag';
import { SchoolScene3D } from '../components/SchoolScene3D';

interface CeremonySectionProps {
  clockText: string;
  students: Student[];
  presentStudentsCount: number;
  teachersCount: number;
  staffCount: number;
  gateOpen: boolean;
  ceremonyRunning: boolean;
  ceremonyStep: number; // -1 idle, 0..4 active step index
  flagHeight: number;
  onStartCeremony: (flagBearer: string, studentsCount: number) => void;
  onStopCeremony: () => void;
  history: CeremonyRecord[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

export function CeremonySection({
  clockText,
  students,
  presentStudentsCount,
  teachersCount,
  staffCount,
  gateOpen,
  ceremonyRunning,
  ceremonyStep,
  flagHeight,
  onStartCeremony,
  onStopCeremony,
  history,
  notify,
}: CeremonySectionProps) {
  const { pick } = useI18n();
  const [selectedBearerId, setSelectedBearerId] = useState(
    students[0] ? String(students[0].id) : ''
  );
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioName, setAudioName] = useState<string>('');
  const [audioNote, setAudioNote] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const flagBearerName =
    students.find((s) => String(s.id) === selectedBearerId)?.name ??
    pick('تلميذ من المعهد', 'Un élève du lycée');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const nextUrl = URL.createObjectURL(file);
    setAudioUrl(nextUrl);
    setAudioName(file.name);
    setAudioNote(pick(`تم تحميل الملف: ${file.name}`, `Fichier chargé : ${file.name}`));
  };

  const handleStart = () => {
    if (ceremonyRunning) {
      notify(pick('المراسم بدأت بالفعل.', 'La cérémonie est déjà en cours.'), 'info');
      return;
    }
    onStartCeremony(flagBearerName, presentStudentsCount);

    if (audioRef.current && audioUrl) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {
        setAudioNote(
          pick(
            'بدأت المراسم. اضغط زر التشغيل يدويًا للاستماع إلى النشيد الوطني.',
            'Cérémonie lancée. Cliquez sur lecture pour lancer l’hymne national.'
          )
        );
      });
    }
    notify(pick('بدأت مراسم تحية العلم الوطني في الساحة.', 'Cérémonie du salut au drapeau lancée.'), 'success');
  };

  const handleStop = () => {
    onStopCeremony();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    notify(pick('تم إنهاء محاكاة مراسم تحية العلم.', 'Simulation arrêtée.'), 'info');
  };

  const statusText = (() => {
    if (!ceremonyRunning && ceremonyStep === -1) {
      return pick('في انتظار بداية المراسم.', 'En attente du début de la cérémonie.');
    }
    if (!ceremonyRunning && ceremonyStep >= CEREMONY_STEPS.length - 1) {
      return pick('انتهت محاكاة مراسم تحية العلم بنجاح.', 'Cérémonie terminée avec succès.');
    }
    const step = CEREMONY_STEPS[ceremonyStep];
    return step
      ? pick(step.ar, step.fr)
      : pick('بدأت المراسم: الحاضرون مجتمعون في الساحة.', 'Rassemblement en cours.');
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pick('مراسم تحية العلم الوطني', 'Cérémonie du salut au drapeau')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {pick(SCHOOL_NAME, SCHOOL_NAME_FR)} · {pick('الموعد الرسمي', 'Horaire officiel')}:{' '}
          {pick(CEREMONY_OFFICIAL_TIME, CEREMONY_OFFICIAL_TIME_FR)} ·{' '}
          {pick(`المدير: ${DIRECTOR_NAME}`, `Directeur : ${DIRECTOR_NAME_FR}`)}
        </p>
      </div>

      {/* Hero split: dark-blue official ceremony card + synchronized 3D flagpole stage */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between rounded-xl bg-[#0f223d] p-6 text-center text-white lg:col-span-5">
          <div className="flex flex-col items-center">
            <div className="overflow-hidden rounded-md border border-white/20 shadow-lg">
              <TunisianFlag className="h-24 w-36" />
            </div>
            <h2 className="mt-5 text-xl font-extrabold">{pick(SCHOOL_NAME, SCHOOL_NAME_FR)}</h2>
            <p className="mt-1 text-xs text-slate-300">
              {pick(DIRECTOR_NAME, DIRECTOR_NAME_FR)} ·{' '}
              {pick(CEREMONY_OFFICIAL_TIME, CEREMONY_OFFICIAL_TIME_FR)}
            </p>
            <p className="mt-4 font-mono text-3xl font-semibold tabular-nums text-[#f0c254]" dir="ltr">
              {clockText}
            </p>
            <p className="mt-3 min-h-[2.5rem] text-sm leading-relaxed text-slate-200">
              {statusText}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStart}
              disabled={ceremonyRunning}
              className="inline-flex items-center gap-2 rounded-lg bg-[#c8962e] px-5 py-2.5 text-sm font-bold text-[#0b192c] hover:bg-[#d8a73e] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              {pick('بدء مراسم تحية العلم', 'Lancer la cérémonie')}
            </button>
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 whitespace-nowrap"
            >
              <Square className="h-4 w-4" />
              {pick('إنهاء المحاكاة', 'Arrêter')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          <SchoolScene3D
            className="h-[340px] w-full sm:h-[400px] lg:h-full lg:min-h-[380px]"
            initialPreset="flagpole"
            gateOpen={gateOpen}
            flagHeight={flagHeight}
            showAssembly={ceremonyRunning || ceremonyStep >= 0}
            compact
            statusLine={ceremonyRunning ? statusText : undefined}
          />
        </div>
      </section>

      {/* Attendance, steps, and anthem uploader */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-base font-bold text-slate-900">
            {pick('الحاضرون في الساحة', 'Présents dans la cour')}
          </h3>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">{pick('التلاميذ الحاضرون اليوم', 'Élèves présents')}</dt>
              <dd className="font-mono font-bold tabular-nums text-[#0f223d]">
                {presentStudentsCount}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">{pick('الأساتذة', 'Enseignants')}</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900">
                {teachersCount}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">{pick('القيمون والإداريون', 'Surveillants')}</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900">{staffCount}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600">{pick('المدير', 'Directeur')}</dt>
              <dd className="font-semibold text-slate-900">
                {pick(DIRECTOR_NAME, DIRECTOR_NAME_FR)}
              </dd>
            </div>
          </dl>

          <div className="mt-4">
            <label htmlFor="flag-bearer" className="block text-xs font-medium text-slate-600">
              {pick('التلميذ المكلف برفع العلم', 'Élève porte-drapeau')}
            </label>
            <select
              id="flag-bearer"
              value={selectedBearerId}
              onChange={(e) => setSelectedBearerId(e.target.value)}
              disabled={ceremonyRunning}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 disabled:opacity-60"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className})
                </option>
              ))}
              {students.length === 0 && (
                <option value="">{pick('تلميذ من المعهد', 'Élève du lycée')}</option>
              )}
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-base font-bold text-slate-900">
            {pick('تسلسل المراسم', 'Déroulement (5 étapes)')}
          </h3>
          <ol className="mt-4 divide-y divide-slate-100 text-sm">
            {CEREMONY_STEPS.map((step, idx) => {
              const isDone =
                ceremonyStep > idx ||
                (!ceremonyRunning && ceremonyStep === CEREMONY_STEPS.length - 1);
              const isCurrent = ceremonyRunning && ceremonyStep === idx;
              return (
                <li key={idx} className="flex items-center gap-3 py-3 first:pt-1 last:pb-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold ${
                      isDone
                        ? 'bg-emerald-100 text-emerald-700'
                        : isCurrent
                        ? 'bg-[#c8962e] text-[#0b192c]'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                  <span
                    className={
                      isCurrent
                        ? 'font-semibold text-[#0f223d]'
                        : isDone
                        ? 'text-emerald-700'
                        : 'text-slate-600'
                    }
                  >
                    {pick(step.ar, step.fr)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {pick('النشيد الوطني', 'Hymne national')}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {pick(
                'اختر ملفًا صوتيًا للنشيد الوطني التونسي (حماة الحمى) لتشغيله أثناء المراسم.',
                'Importez un fichier audio de l’hymne national tunisien (Humat al-Hima).'
              )}
            </p>
            <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm font-medium text-slate-800 hover:border-[#0f223d]">
              <Upload className="h-4 w-4 text-[#c8962e]" />
              <span className="truncate">
                {audioName || pick('اختر ملف النشيد الوطني الصوتي', 'Choisir un fichier audio')}
              </span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            <audio ref={audioRef} src={audioUrl ?? undefined} controls className="mt-4 w-full" />
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {audioNote ||
              pick(
                'يُشغّل التسجيل تلقائيًا بعد بدء المراسم وبإذن المستخدم.',
                'La lecture démarre automatiquement au lancement de la cérémonie.'
              )}
          </p>
        </div>
      </section>

      {/* Ceremony history */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-base font-bold text-slate-900">
          {pick('سجل المراسم السابقة', 'Historique des cérémonies')} (
          <span className="font-mono tabular-nums">{history.length}</span>)
        </h3>
        {history.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            {pick('لا توجد مراسم مسجلة بعد.', 'Aucune cérémonie enregistrée.')}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {history
              .slice()
              .reverse()
              .map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-semibold text-slate-900">{r.description}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {pick('رافع العلم', 'Porte-drapeau')}: {r.flagBearer} ·{' '}
                      {pick('الحضور', 'Présents')}:{' '}
                      <span className="font-mono tabular-nums">{r.studentsCount}</span> · {r.manager}
                    </p>
                  </div>
                  <p className="font-mono text-xs tabular-nums text-[#1f4478]" dir="ltr">
                    {r.date} · {r.time}
                  </p>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
