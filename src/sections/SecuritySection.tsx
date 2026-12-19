import { useState } from 'react';
import { DoorOpen, DoorClosed, LogOut, Plus, Printer, Download, Lock } from 'lucide-react';
import type { VisitorLog, GatePass, ToastMessage } from '../types/school';
import { DIRECTOR_NAME, DIRECTOR_NAME_FR, SCHOOL_NAME, SCHOOL_NAME_FR, getTodayISO } from '../data/constants';
import { useI18n } from '../i18n/translations';
import { TunisianFlag } from '../components/TunisianFlag';

interface SecuritySectionProps {
  gateOpen: boolean;
  onToggleGate: () => void;
  visitors: VisitorLog[];
  onAddVisitor: (v: Omit<VisitorLog, 'id' | 'entryTime' | 'date'>) => void;
  onExitVisitor: (id: number) => void;
  passes: GatePass[];
  onAddPass: (p: Omit<GatePass, 'id' | 'time' | 'date'>) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  canEdit?: boolean;
  canToggleGate?: boolean;
  onExportCsv?: () => void;
}

export function SecuritySection({
  gateOpen,
  onToggleGate,
  visitors,
  onAddVisitor,
  onExitVisitor,
  passes,
  onAddPass,
  notify,
  canEdit = true,
  canToggleGate = true,
  onExportCsv,
}: SecuritySectionProps) {
  const { pick } = useI18n();
  const [vName, setVName] = useState('');
  const [vRole, setVRole] = useState('ولي أمر');
  const [vPurpose, setVPurpose] = useState('');
  const [vDest, setVDest] = useState('الإدارة والكتابة');

  const [pName, setPName] = useState('');
  const [pKind, setPKind] = useState<GatePass['kind']>('تأخر');
  const [pNote, setPNote] = useState('');

  const insideCount = visitors.filter((v) => !v.exitTime).length;
  const today = getTodayISO();

  const handleAddVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      notify(pick('ليس لديك صلاحية تسجيل الزوار.', 'Action non autorisée pour votre rôle.'), 'warning');
      return;
    }
    if (!vName.trim() || !vPurpose.trim()) {
      notify(
        pick('يرجى إدخال اسم الزائر وسبب الزيارة.', 'Saisissez le nom du visiteur et le motif.'),
        'warning'
      );
      return;
    }
    onAddVisitor({
      name: vName.trim(),
      role: vRole,
      purpose: vPurpose.trim(),
      destination: vDest,
    });
    setVName('');
    setVPurpose('');
    notify(pick('تم تسجيل دخول الزائر.', 'Entrée visiteur enregistrée.'), 'success');
  };

  const handleAddPass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      notify(pick('ليس لديك صلاحية تسجيل الأذون.', 'Action non autorisée pour votre rôle.'), 'warning');
      return;
    }
    if (!pName.trim()) {
      notify(pick('يرجى إدخال الاسم.', 'Veuillez saisir le nom.'), 'warning');
      return;
    }
    onAddPass({
      personName: pName.trim(),
      kind: pKind,
      note: pNote.trim() || pick('تم التأشير من كشك الحراسة', 'Visé à la loge'),
    });
    setPName('');
    setPNote('');
    notify(pick('تم تسجيل الإذن بنجاح.', 'Autorisation enregistrée.'), 'success');
  };

  return (
    <div className="space-y-6">
      {/* Interactive shell */}
      <div className="no-print space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#0f223d] p-6 text-white">
          <div>
            <h1 className="text-2xl font-bold">{pick('الحراسة والأمن', 'Sécurité & portail')}</h1>
            <p className="mt-1 text-sm text-slate-300">
              {pick('حالة البوابة الزرقاء الرئيسية', 'État du portail principal')}:{' '}
              <span className={`font-semibold ${gateOpen ? 'text-emerald-400' : 'text-amber-300'}`}>
                {gateOpen ? pick('مفتوحة الآن', 'Ouvert') : pick('مغلقة', 'Fermé')}
              </span>{' '}
              · {pick('الزوار داخل المعهد', 'Visiteurs sur place')}:{' '}
              <span className="font-mono font-semibold tabular-nums text-white">{insideCount}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onExportCsv && (
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                {pick('تصدير CSV', 'Exporter CSV')}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              {pick('طباعة السجل', 'Imprimer')}
            </button>
            <button
              type="button"
              disabled={!canToggleGate}
              onClick={onToggleGate}
              className="inline-flex items-center gap-2 rounded-lg bg-[#c8962e] px-5 py-2.5 text-sm font-bold text-[#0b192c] hover:bg-[#d8a73e] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
            >
              {gateOpen ? (
                <>
                  <DoorClosed className="h-4 w-4" />
                  {pick('إغلاق البوابة الرئيسية', 'Fermer le portail')}
                </>
              ) : (
                <>
                  <DoorOpen className="h-4 w-4" />
                  {pick('فتح البوابة الرئيسية', 'Ouvrir le portail')}
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-4">
            <form
              onSubmit={handleAddVisitor}
              className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {pick('تسجيل دخول زائر', 'Enregistrer un visiteur')}
                </h2>
                {!canEdit && <Lock className="h-4 w-4 text-slate-400" />}
              </div>
              <input
                type="text"
                disabled={!canEdit}
                value={vName}
                onChange={(e) => setVName(e.target.value)}
                placeholder={pick('اسم الزائر', 'Nom du visiteur')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  disabled={!canEdit}
                  value={vRole}
                  onChange={(e) => setVRole(e.target.value)}
                  aria-label={pick('صفة الزائر', 'Qualité')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
                >
                  <option value="ولي أمر">{pick('ولي أمر', 'Parent d’élève')}</option>
                  <option value="متفقد بيداغوجي">{pick('متفقد بيداغوجي', 'Inspecteur')}</option>
                  <option value="مزود / صيانة">{pick('مزود / صيانة', 'Maintenance')}</option>
                  <option value="زائر إداري">{pick('زائر إداري', 'Visiteur admin')}</option>
                </select>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={vDest}
                  onChange={(e) => setVDest(e.target.value)}
                  placeholder={pick('الوجهة', 'Destination')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
                />
              </div>
              <input
                type="text"
                disabled={!canEdit}
                value={vPurpose}
                onChange={(e) => setVPurpose(e.target.value)}
                placeholder={pick('سبب الزيارة', 'Motif de la visite')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!canEdit}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {pick('تسجيل الدخول', 'Enregistrer l’entrée')}
              </button>
            </form>

            <form
              onSubmit={handleAddPass}
              className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {pick('إذن تأخر أو خروج مبكر', 'Billet de retard / sortie')}
                </h2>
                {!canEdit && <Lock className="h-4 w-4 text-slate-400" />}
              </div>
              <input
                type="text"
                disabled={!canEdit}
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder={pick('اسم التلميذ أو العون', 'Nom de l’élève ou agent')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              />
              <select
                disabled={!canEdit}
                value={pKind}
                onChange={(e) => setPKind(e.target.value as GatePass['kind'])}
                aria-label={pick('نوع الإذن', 'Type')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              >
                <option value="تأخر">{pick('تأخر', 'Retard')}</option>
                <option value="خروج مبكر">{pick('خروج مبكر', 'Sortie anticipée')}</option>
                <option value="إذن إداري">{pick('إذن إداري', 'Autorisation')}</option>
              </select>
              <input
                type="text"
                disabled={!canEdit}
                value={pNote}
                onChange={(e) => setPNote(e.target.value)}
                placeholder={pick('ملاحظة', 'Observation')}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!canEdit}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pick('تسجيل الإذن', 'Enregistrer')}
              </button>
            </form>
          </div>

          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">
                {pick('سجل الزوار', 'Registre des visiteurs')} (
                <span className="font-mono tabular-nums">{visitors.length}</span>)
              </h2>
              {visitors.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  {pick('لا يوجد زوار مسجلون.', 'Aucun visiteur enregistré.')}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {visitors
                    .slice()
                    .reverse()
                    .map((v) => (
                      <li
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {v.name} · <span className="font-normal text-slate-500">{v.role}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {v.purpose} · {pick('الوجهة', 'Destination')}: {v.destination}
                          </p>
                          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
                            {v.date} · {pick('دخول', 'Entrée')} {v.entryTime}
                            {v.exitTime ? ` · ${pick('خروج', 'Sortie')} ${v.exitTime}` : ''}
                          </p>
                        </div>
                        {v.exitTime ? (
                          <span className="text-xs font-medium text-slate-400">
                            {pick('غادر', 'Sorti')}
                          </span>
                        ) : canEdit ? (
                          <button
                            type="button"
                            onClick={() => {
                              onExitVisitor(v.id);
                              notify(pick(`تم تسجيل خروج ${v.name}.`, `Sortie de ${v.name} enregistrée.`), 'info');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <LogOut className="h-3.5 w-3.5 text-amber-600" />
                            {pick('تسجيل الخروج', 'Noter sortie')}
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-emerald-700">
                            {pick('بالداخل', 'Sur place')}
                          </span>
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">
                {pick('سجل الأذون والتأخرات', 'Billets & retards')} (
                <span className="font-mono tabular-nums">{passes.length}</span>)
              </h2>
              {passes.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  {pick('لا توجد أذون مسجلة.', 'Aucun billet enregistré.')}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {passes
                    .slice()
                    .reverse()
                    .map((p) => (
                      <li key={p.id} className="py-3 text-sm">
                        <p className="font-semibold text-slate-900">
                          {p.personName} · <span className="text-amber-700">{p.kind}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {p.note} ·{' '}
                          <span className="font-mono tabular-nums">
                            {p.date} · {p.time}
                          </span>
                        </p>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Printable Visitor & Gate Pass Register */}
      <div className="print-only-sheet hidden print:block rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-300 pb-4">
          <div className="flex items-center gap-3">
            <TunisianFlag className="h-10 w-14 shrink-0 rounded border border-slate-200" />
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {pick(
                  'الجمهورية التونسية · وزارة التربية · المندوبية الجهوية بنابل',
                  'République Tunisienne · Ministère de l’Éducation · CRE Nabeul'
                )}
              </p>
              <h2 className="text-base font-bold text-[#0f223d]">
                {pick('سجل الزوار وأذونات البوابة الرئيسية', 'Registre des visiteurs et autorisations')}
              </h2>
              <p className="text-xs text-slate-600">{pick(SCHOOL_NAME, SCHOOL_NAME_FR)}</p>
            </div>
          </div>
          <p className="font-mono text-xs text-slate-600 tabular-nums">{today}</p>
        </div>

        <h3 className="mt-5 text-sm font-bold text-slate-900">
          {pick(`1. سجل الزوار (${visitors.length})`, `1. Visiteurs (${visitors.length})`)}
        </h3>
        <table className="mt-2 w-full border-collapse text-start text-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-50 text-slate-700">
              <th className="px-2 py-1.5 text-start">{pick('الاسم', 'Nom')}</th>
              <th className="px-2 py-1.5 text-start">{pick('الصفة', 'Qualité')}</th>
              <th className="px-2 py-1.5 text-start">{pick('الوجهة', 'Destination')}</th>
              <th className="px-2 py-1.5 text-start">{pick('سبب الزيارة', 'Motif')}</th>
              <th className="px-2 py-1.5 text-start">{pick('التاريخ', 'Date')}</th>
              <th className="px-2 py-1.5 text-start">{pick('دخول', 'Entrée')}</th>
              <th className="px-2 py-1.5 text-start">{pick('خروج', 'Sortie')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visitors.map((v) => (
              <tr key={v.id}>
                <td className="px-2 py-1.5 font-semibold">{v.name}</td>
                <td className="px-2 py-1.5">{v.role}</td>
                <td className="px-2 py-1.5">{v.destination}</td>
                <td className="px-2 py-1.5">{v.purpose}</td>
                <td className="px-2 py-1.5 font-mono tabular-nums">{v.date}</td>
                <td className="px-2 py-1.5 font-mono tabular-nums">{v.entryTime}</td>
                <td className="px-2 py-1.5 font-mono tabular-nums">{v.exitTime ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 className="mt-6 text-sm font-bold text-slate-900">
          {pick(`2. سجل الأذون والتأخرات (${passes.length})`, `2. Billets & retards (${passes.length})`)}
        </h3>
        <table className="mt-2 w-full border-collapse text-start text-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-50 text-slate-700">
              <th className="px-2 py-1.5 text-start">{pick('الاسم', 'Nom')}</th>
              <th className="px-2 py-1.5 text-start">{pick('النوع', 'Type')}</th>
              <th className="px-2 py-1.5 text-start">{pick('الملاحظة', 'Observation')}</th>
              <th className="px-2 py-1.5 text-start">{pick('التاريخ', 'Date')}</th>
              <th className="px-2 py-1.5 text-start">{pick('التوقيت', 'Heure')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {passes.map((p) => (
              <tr key={p.id}>
                <td className="px-2 py-1.5 font-semibold">{p.personName}</td>
                <td className="px-2 py-1.5">{p.kind}</td>
                <td className="px-2 py-1.5">{p.note}</td>
                <td className="px-2 py-1.5 font-mono tabular-nums">{p.date}</td>
                <td className="px-2 py-1.5 font-mono tabular-nums">{p.time}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-8 flex items-end justify-between border-t border-slate-200 pt-4 text-xs text-slate-600">
          <span>{pick('إمضاء عون الحراسة', 'Signature de l’agent de sécurité')}</span>
          <span className="font-semibold text-slate-900">
            {pick(`مدير المعهد: ${DIRECTOR_NAME}`, `Le Directeur : ${DIRECTOR_NAME_FR}`)}
          </span>
        </div>
      </div>
    </div>
  );
}
