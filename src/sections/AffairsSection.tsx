import { useState, useMemo } from 'react';
import {
  Send,
  Printer,
  Trash2,
  Plus,
  X,
  FileText,
  Scale,
  MessageSquarePlus,
  Download,
  Lock,
} from 'lucide-react';
import type { Student, StaffMember, ToastMessage, ConfirmOptions } from '../types/school';
import type {
  AdminDialogue,
  DisciplinarySanction,
  AdminCorrespondence,
  CouncilDecision,
  DialogueMessage,
  SanctionType,
  CorrespondenceKind,
  CouncilType,
} from '../types/affairs';
import {
  buildCorrespondenceTemplate,
  CORRESPONDENCE_KINDS,
  COUNCIL_DECISION_OPTIONS,
  COUNCIL_TYPES,
  DIALOGUE_TOPICS,
  SANCTION_TYPES,
} from '../data/affairsData';
import { DIRECTOR_NAME, getTodayISO, SCHOOL_NAME } from '../data/constants';
import { useI18n } from '../i18n/translations';

interface AffairsSectionProps {
  students: Student[];
  staff: StaffMember[];
  dialogues: AdminDialogue[];
  onAddDialogue: (d: Omit<AdminDialogue, 'id' | 'messages'>) => number;
  onAddDialogueMessage: (dialogueId: number, sender: DialogueMessage['sender'], text: string) => void;
  onUpdateDialogueStatus: (dialogueId: number, status: AdminDialogue['status']) => void;
  onDeleteDialogue: (id: number) => void;
  sanctions: DisciplinarySanction[];
  onAddSanction: (s: Omit<DisciplinarySanction, 'id'>) => void;
  onToggleSanctionNotified: (id: number) => void;
  onDeleteSanction: (id: number) => void;
  correspondence: AdminCorrespondence[];
  onAddCorrespondence: (c: Omit<AdminCorrespondence, 'id' | 'reference'>) => void;
  onUpdateCorrespondenceStatus: (id: number, status: AdminCorrespondence['status']) => void;
  onDeleteCorrespondence: (id: number) => void;
  decisions: CouncilDecision[];
  onAddDecision: (d: Omit<CouncilDecision, 'id' | 'decisionNumber' | 'director'>) => void;
  onDeleteDecision: (id: number) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  confirm: (opts: ConfirmOptions) => void;
  canEditAffairs?: boolean;
  canDeleteAffairs?: boolean;
  canIssueCouncil?: boolean;
  onExportSanctionsCsv?: () => void;
  onExportCorrespondenceCsv?: () => void;
}

type AffairsTab = 'dialogues' | 'sanctions' | 'correspondence' | 'council';

type PrintableDoc =
  | { kind: 'correspondence'; item: AdminCorrespondence }
  | { kind: 'decision'; item: CouncilDecision };

export function AffairsSection({
  students,
  staff,
  dialogues,
  onAddDialogue,
  onAddDialogueMessage,
  onUpdateDialogueStatus,
  onDeleteDialogue,
  sanctions,
  onAddSanction,
  onToggleSanctionNotified,
  onDeleteSanction,
  correspondence,
  onAddCorrespondence,
  onUpdateCorrespondenceStatus,
  onDeleteCorrespondence,
  decisions,
  onAddDecision,
  onDeleteDecision,
  notify,
  confirm,
  canEditAffairs = true,
  canDeleteAffairs = true,
  canIssueCouncil = true,
  onExportSanctionsCsv,
  onExportCorrespondenceCsv,
}: AffairsSectionProps) {
  const { pick } = useI18n();
  const [tab, setTab] = useState<AffairsTab>('dialogues');
  const [printDoc, setPrintDoc] = useState<PrintableDoc | null>(null);

  const defaultStudentId = students[0] ? String(students[0].id) : '';
  const conductorOptions = useMemo(
    () => [DIRECTOR_NAME, ...staff.map((m) => m.name)],
    [staff]
  );

  // --- Dialogues state ---
  const [dStudentId, setDStudentId] = useState(defaultStudentId);
  const [dParticipantType, setDParticipantType] =
    useState<AdminDialogue['participantType']>('ولي وتلميذ');
  const [dParticipantName, setDParticipantName] = useState('');
  const [dTopic, setDTopic] = useState(DIALOGUE_TOPICS[0]);
  const [dConductor, setDConductor] = useState(DIRECTOR_NAME);
  const [dSummary, setDSummary] = useState('');
  const [dOutcome, setDOutcome] = useState('');
  const [activeDialogueId, setActiveDialogueId] = useState<number | null>(
    dialogues[0]?.id ?? null
  );
  const [replySender, setReplySender] = useState<DialogueMessage['sender']>('الإدارة');
  const [replyText, setReplyText] = useState('');

  // --- Sanctions state ---
  const [sStudentId, setSStudentId] = useState(defaultStudentId);
  const [sType, setSType] = useState<SanctionType>('تنبيه كتابي');
  const [sReason, setSReason] = useState('');
  const [sDate, setSDate] = useState(getTodayISO());
  const [sIssuer, setSIssuer] = useState(DIRECTOR_NAME);
  const [sNotified, setSNotified] = useState(false);
  const [sNotes, setSNotes] = useState('');

  // --- Correspondence state ---
  const [cStudentId, setCStudentId] = useState(defaultStudentId);
  const [cKind, setCKind] = useState<CorrespondenceKind>('استدعاء ولي أمر');
  const [cRecipient, setCRecipient] = useState('');
  const [cSubject, setCSubject] = useState('');
  const [cBody, setCBody] = useState('');
  const [cStatus, setCStatus] = useState<AdminCorrespondence['status']>('مرسلة');

  // --- Council decisions state ---
  const [kStudentId, setKStudentId] = useState(defaultStudentId);
  const [kCouncilType, setKCouncilType] = useState<CouncilType>('مجلس التنبيه');
  const [kDecision, setKDecision] = useState(COUNCIL_DECISION_OPTIONS['مجلس التنبيه'][0]);
  const [kDuration, setKDuration] = useState('3');
  const [kMeetingDate, setKMeetingDate] = useState(getTodayISO());
  const [kMembers, setKMembers] = useState('القيم العام، ممثل الأساتذة، ممثل الأولياء');
  const [kJustification, setKJustification] = useState('');

  const activeDialogue = dialogues.find((d) => d.id === activeDialogueId) ?? dialogues[0] ?? null;
  const openDialogues = dialogues.filter((d) => d.status !== 'مغلق').length;

  const handleCreateDialogue = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === Number(dStudentId));
    if (!st || !dSummary.trim()) {
      notify('يرجى اختيار التلميذ وكتابة ملخص الحوار.', 'warning');
      return;
    }
    const now = new Date();
    const newId = onAddDialogue({
      studentId: st.id,
      studentName: st.name,
      className: st.className,
      participantType: dParticipantType,
      participantName: dParticipantName.trim() || 'غير محدد',
      topic: dTopic,
      date: getTodayISO(),
      time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      conductedBy: dConductor,
      summary: dSummary.trim(),
      outcome: dOutcome.trim() || 'جلسة قيد المتابعة.',
      status: 'مفتوح',
    });
    setActiveDialogueId(newId);
    setDParticipantName('');
    setDSummary('');
    setDOutcome('');
    notify('تم فتح محضر حوار إداري جديد.', 'success');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDialogue || !replyText.trim()) return;
    onAddDialogueMessage(activeDialogue.id, replySender, replyText.trim());
    setReplyText('');
  };

  const handleCreateSanction = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === Number(sStudentId));
    if (!st || !sReason.trim()) {
      notify('يرجى اختيار التلميذ وتحديد سبب العقوبة.', 'warning');
      return;
    }
    onAddSanction({
      studentId: st.id,
      studentName: st.name,
      className: st.className,
      type: sType,
      reason: sReason.trim(),
      date: sDate,
      issuedBy: sIssuer,
      notifiedParent: sNotified,
      notes: sNotes.trim(),
    });
    setSReason('');
    setSNotes('');
    setSNotified(false);
    notify(`تم تسجيل عقوبة (${sType}) في ملف التلميذ ${st.name}.`, 'warning');
  };

  const handleApplyTemplate = () => {
    const st = students.find((s) => s.id === Number(cStudentId));
    if (!st) {
      notify('يرجى اختيار التلميذ أولًا.', 'warning');
      return;
    }
    const tpl = buildCorrespondenceTemplate(cKind, st.name, st.className, cRecipient.trim());
    setCSubject(tpl.subject);
    setCBody(tpl.body);
    notify('تم تعبئة النموذج الرسمي للمراسلة.', 'info');
  };

  const handleCreateCorrespondence = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === Number(cStudentId));
    if (!st || !cSubject.trim() || !cBody.trim()) {
      notify('يرجى اختيار التلميذ وإدخال موضوع ونص المراسلة.', 'warning');
      return;
    }
    onAddCorrespondence({
      studentId: st.id,
      studentName: st.name,
      className: st.className,
      recipient: cRecipient.trim() || `ولي أمر ${st.name}`,
      kind: cKind,
      subject: cSubject.trim(),
      body: cBody.trim(),
      date: getTodayISO(),
      status: cStatus,
    });
    setCSubject('');
    setCBody('');
    setCRecipient('');
    notify('تم حفظ المراسلة الإدارية بنجاح.', 'success');
  };

  const handleCouncilTypeChange = (next: CouncilType) => {
    setKCouncilType(next);
    setKDecision(COUNCIL_DECISION_OPTIONS[next][0]);
  };

  const handleCreateDecision = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === Number(kStudentId));
    if (!st || !kJustification.trim()) {
      notify('يرجى اختيار التلميذ وكتابة حيثيات وأسباب القرار.', 'warning');
      return;
    }
    const isTemp = kDecision.includes('مؤقت');
    onAddDecision({
      studentId: st.id,
      studentName: st.name,
      className: st.className,
      councilType: kCouncilType,
      decision: kDecision,
      durationDays: isTemp ? Math.max(1, Number(kDuration) || 3) : undefined,
      meetingDate: kMeetingDate,
      justification: kJustification.trim(),
      members: kMembers.trim() || 'أعضاء المجلس التأديبي',
    });
    setKJustification('');
    notify(`تم إصدار قرار ${kCouncilType} للتلميذ ${st.name}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('الحوارات الإدارية وشؤون الأولياء', 'Dialogues administratifs & parents')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'متابعة شؤون التلاميذ والأولياء، توثيق الحوارات الإدارية، تسجيل العقوبات والمراسلات، وإصدار قرارات مجلس الإقالة أو التنبيه.',
              'Suivi des élèves et parents, entretiens, sanctions, correspondances officielles et décisions de conseil.'
            )}
          </p>
        </div>
        {(onExportSanctionsCsv || onExportCorrespondenceCsv) && (
          <div className="flex flex-wrap items-center gap-2">
            {onExportSanctionsCsv && (
              <button
                type="button"
                onClick={onExportSanctionsCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                {pick('العقوبات CSV', 'Sanctions CSV')}
              </button>
            )}
            {onExportCorrespondenceCsv && (
              <button
                type="button"
                onClick={onExportCorrespondenceCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                {pick('المراسلات CSV', 'Courriers CSV')}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">
            {pick('حوارات مفتوحة للمتابعة', 'Dialogues ouverts')}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0f223d]">
            {openDialogues}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">
            {pick('العقوبات المسجلة', 'Sanctions enregistrées')}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600">
            {sanctions.length}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">
            {pick('المراسلات الإدارية', 'Correspondances')}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {correspondence.length}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">
            {pick('قرارات المجلس', 'Décisions de conseil')}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-600">
            {decisions.length}
          </p>
        </div>
      </div>

      {/* Sub-navigation segmented tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            ['dialogues', pick(`الحوارات الإدارية (${dialogues.length})`, `Dialogues (${dialogues.length})`)],
            ['sanctions', pick(`العقوبات التأديبية (${sanctions.length})`, `Sanctions (${sanctions.length})`)],
            ['correspondence', pick(`المراسلات (${correspondence.length})`, `Courriers (${correspondence.length})`)],
            ['council', pick(`مجلس الإقالة والتنبيه (${decisions.length})`, `Conseil (${decisions.length})`)],
          ] as [AffairsTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              tab === id ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: ADMINISTRATIVE DIALOGUES */}
      {tab === 'dialogues' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateDialogue}
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 space-y-3.5 self-start"
          >
            <h2 className="text-base font-bold text-slate-900">فتح محضر حوار إداري</h2>
            <div>
              <label htmlFor="dg-st" className="block text-xs font-medium text-slate-500">
                التلميذ المعني
              </label>
              <select
                id="dg-st"
                value={dStudentId}
                onChange={(e) => setDStudentId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.className})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={dParticipantType}
                onChange={(e) =>
                  setDParticipantType(e.target.value as AdminDialogue['participantType'])
                }
                aria-label="الطرف الحاضر"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900"
              >
                <option>ولي وتلميذ</option>
                <option>ولي أمر</option>
                <option>تلميذ</option>
                <option>أستاذ وولي</option>
              </select>
              <input
                type="text"
                value={dParticipantName}
                onChange={(e) => setDParticipantName(e.target.value)}
                placeholder="اسم الولي / الحاضر"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <select
              value={dTopic}
              onChange={(e) => setDTopic(e.target.value)}
              aria-label="موضوع الحوار"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            >
              {DIALOGUE_TOPICS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <div>
              <label htmlFor="dg-cond" className="block text-xs font-medium text-slate-500">
                المشرف على الجلسة
              </label>
              <select
                id="dg-cond"
                value={dConductor}
                onChange={(e) => setDConductor(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
              >
                {conductorOptions.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              value={dSummary}
              onChange={(e) => setDSummary(e.target.value)}
              placeholder="ملخص الحوار والنقاط المثارة..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
            <textarea
              rows={2}
              value={dOutcome}
              onChange={(e) => setDOutcome(e.target.value)}
              placeholder="التعهد أو الإجراء المتفق عليه..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!canEditAffairs}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MessageSquarePlus className="h-4 w-4" />
              {canEditAffairs ? 'تسجيل جلسة الحوار' : pick('للقراءة فقط', 'Lecture seule')}
            </button>
          </form>

          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-900">سجل الجلسات والحوارات</h2>
              {dialogues.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">لا توجد حوارات مسجلة بعد.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {dialogues.slice().reverse().map((d) => {
                    const selected = activeDialogue?.id === d.id;
                    const stColor =
                      d.status === 'مغلق'
                        ? 'text-emerald-700'
                        : d.status === 'قيد المتابعة'
                        ? 'text-amber-700'
                        : 'text-[#1f4478]';
                    return (
                      <li
                        key={d.id}
                        className={`flex flex-wrap items-start justify-between gap-3 py-3.5 px-3 cursor-pointer ${
                          selected ? 'bg-slate-100' : 'hover:bg-slate-50'
                        }`}
                        onClick={() => setActiveDialogueId(d.id)}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">
                            {d.studentName} · <span className="font-normal text-slate-500">{d.className}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-slate-700">{d.topic}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {d.participantType}: {d.participantName} · المشرف: {d.conductedBy} ·{' '}
                            <span className="font-mono tabular-nums">{d.date} {d.time}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className={`text-xs font-semibold ${stColor}`}>{d.status}</span>
                          {canDeleteAffairs && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                confirm({
                                  title: 'حذف محضر الحوار',
                                  message: `هل تريد حذف محضر الحوار الخاص بالتلميذ ${d.studentName}؟`,
                                  confirmLabel: 'حذف',
                                  danger: true,
                                  onConfirm: () => {
                                    onDeleteDialogue(d.id);
                                    notify('تم حذف محضر الحوار.', 'info');
                                  },
                                });
                              }}
                              aria-label="حذف المحضر"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {activeDialogue && (
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      تفاصيل الجلسة — {activeDialogue.studentName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {activeDialogue.topic} · {activeDialogue.participantType}: {activeDialogue.participantName}
                    </p>
                  </div>
                  <select
                    value={activeDialogue.status}
                    onChange={(e) =>
                      onUpdateDialogueStatus(
                        activeDialogue.id,
                        e.target.value as AdminDialogue['status']
                      )
                    }
                    aria-label="تحديث حالة الجلسة"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#1f4478]"
                  >
                    <option>مفتوح</option>
                    <option>قيد المتابعة</option>
                    <option>مغلق</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                  <div>
                    <p className="text-xs font-medium text-slate-500">ملخص الجلسة</p>
                    <p className="mt-1 leading-relaxed text-slate-800">{activeDialogue.summary}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">التعهد / الإجراء المتخذ</p>
                    <p className="mt-1 leading-relaxed text-slate-800">{activeDialogue.outcome}</p>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <p className="text-xs font-semibold text-slate-500">محضر المداخلات والحوار</p>
                  <div className="mt-3 space-y-3 max-h-64 overflow-y-auto pl-1">
                    {activeDialogue.messages.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        أضف أول مداخلة لتوثيق مجريات الحوار بين الإدارة والولي والتلميذ.
                      </p>
                    ) : (
                      activeDialogue.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg px-4 py-3 text-sm ${
                            m.sender === 'الإدارة'
                              ? 'bg-[#eef3f9] text-slate-900'
                              : m.sender === 'الولي'
                              ? 'bg-slate-50 text-slate-800'
                              : 'bg-emerald-50/70 text-slate-800'
                          }`}
                        >
                          <p className="text-xs text-slate-500">
                            <span
                              className={`font-semibold ${
                                m.sender === 'الإدارة'
                                  ? 'text-[#1f4478]'
                                  : m.sender === 'الولي'
                                  ? 'text-blue-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {m.sender}
                            </span>{' '}
                            · <span className="font-mono tabular-nums">{m.time}</span>
                          </p>
                          <p className="mt-1 leading-relaxed">{m.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className="mt-4 flex flex-wrap gap-2">
                    <select
                      value={replySender}
                      onChange={(e) =>
                        setReplySender(e.target.value as DialogueMessage['sender'])
                      }
                      aria-label="المتحدث"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                    >
                      <option>الإدارة</option>
                      <option>الولي</option>
                      <option>التلميذ</option>
                    </select>
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="أضف مداخلة إلى محضر الحوار..."
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163158] whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" />
                      تسجيل
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DISCIPLINARY SANCTIONS */}
      {tab === 'sanctions' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateSanction}
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 space-y-4 self-start"
          >
            <h2 className="text-base font-bold text-slate-900">تسجيل عقوبة تأديبية</h2>
            <div>
              <label htmlFor="sn-st" className="block text-xs font-medium text-slate-500">
                التلميذ
              </label>
              <select
                id="sn-st"
                value={sStudentId}
                onChange={(e) => setSStudentId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.className})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sn-type" className="block text-xs font-medium text-slate-500">
                نوع العقوبة
              </label>
              <select
                id="sn-type"
                value={sType}
                onChange={(e) => setSType(e.target.value as SanctionType)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              >
                {SANCTION_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={sDate}
                onChange={(e) => setSDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2.5 font-mono text-sm text-slate-900"
              />
              <select
                value={sIssuer}
                onChange={(e) => setSIssuer(e.target.value)}
                aria-label="الجهة المصدرة"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm text-slate-900"
              >
                {conductorOptions.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              value={sReason}
              onChange={(e) => setSReason(e.target.value)}
              placeholder="سبب العقوبة والمخالفة المسجلة..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
            <input
              type="text"
              value={sNotes}
              onChange={(e) => setSNotes(e.target.value)}
              placeholder="ملاحظات إضافية"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sNotified}
                onChange={(e) => setSNotified(e.target.checked)}
                className="h-4 w-4 accent-[#0f223d]"
              />
              تم إعلام ولي الأمر
            </label>
            <button
              type="submit"
              disabled={!canEditAffairs}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {canEditAffairs ? 'تسجيل العقوبة' : pick('للقراءة فقط', 'Lecture seule')}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
            <h2 className="text-base font-bold text-slate-900">سجل العقوبات التأديبية</h2>
            {sanctions.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">لا توجد عقوبات مسجلة.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {sanctions.slice().reverse().map((s) => (
                  <li key={s.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900">
                        {s.studentName} · <span className="font-normal text-slate-500">{s.className}</span>
                      </p>
                      <p className="text-xs font-semibold text-rose-600">
                        {s.type}{' '}
                        <span className="font-normal text-slate-500">
                          · <span className="font-mono tabular-nums">{s.date}</span> · بإمضاء: {s.issuedBy}
                        </span>
                      </p>
                      <p className="text-sm text-slate-700">{s.reason}</p>
                      {s.notes && <p className="text-xs text-slate-500">{s.notes}</p>}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleSanctionNotified(s.id)}
                        className={`text-xs font-semibold hover:underline whitespace-nowrap ${
                          s.notifiedParent ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {s.notifiedParent ? 'تم إعلام الولي' : 'في انتظار إعلام الولي'}
                      </button>
                      {canDeleteAffairs && (
                        <button
                          type="button"
                          onClick={() => onDeleteSanction(s.id)}
                          aria-label="حذف العقوبة"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CORRESPONDENCE */}
      {tab === 'correspondence' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCorrespondence}
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 space-y-3.5 self-start"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">تحرير مراسلة إدارية</h2>
              <button
                type="button"
                onClick={handleApplyTemplate}
                className="text-xs font-semibold text-[#1f4478] hover:underline whitespace-nowrap"
              >
                تعبئة نموذج جاهز
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={cStudentId}
                onChange={(e) => setCStudentId(e.target.value)}
                aria-label="التلميذ"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm text-slate-900"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={cKind}
                onChange={(e) => setCKind(e.target.value as CorrespondenceKind)}
                aria-label="نوع المراسلة"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm text-slate-900"
              >
                {CORRESPONDENCE_KINDS.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={cRecipient}
                onChange={(e) => setCRecipient(e.target.value)}
                placeholder="اسم المرسل إليه (الولي)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
              <select
                value={cStatus}
                onChange={(e) =>
                  setCStatus(e.target.value as AdminCorrespondence['status'])
                }
                aria-label="حالة المراسلة"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm text-slate-900"
              >
                <option>مسودة</option>
                <option>مرسلة</option>
                <option>تم الاستلام</option>
              </select>
            </div>
            <input
              type="text"
              value={cSubject}
              onChange={(e) => setCSubject(e.target.value)}
              placeholder="موضوع المراسلة"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
            <textarea
              rows={7}
              value={cBody}
              onChange={(e) => setCBody(e.target.value)}
              placeholder="نص المراسلة الرسمية..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!canEditAffairs}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileText className="h-4 w-4" />
              {canEditAffairs ? 'حفظ المراسلة' : pick('للقراءة فقط', 'Lecture seule')}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900">أرشيف المراسلات الصادرة</h2>
            {correspondence.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">لا توجد مراسلات محفوظة.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {correspondence.slice().reverse().map((c) => (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-slate-500">
                        <span className="font-mono tabular-nums text-[#1f4478]">{c.reference}</span> · {c.kind} ·{' '}
                        <span className="font-mono tabular-nums">{c.date}</span>
                      </p>
                      <p className="text-sm font-semibold text-slate-900">{c.subject}</p>
                      <p className="text-xs text-slate-500">
                        إلى: {c.recipient} · بخصوص: {c.studentName} ({c.className})
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={c.status}
                        onChange={(e) =>
                          onUpdateCorrespondenceStatus(
                            c.id,
                            e.target.value as AdminCorrespondence['status']
                          )
                        }
                        aria-label="تحديث حالة المراسلة"
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-900"
                      >
                        <option>مسودة</option>
                        <option>مرسلة</option>
                        <option>تم الاستلام</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setPrintDoc({ kind: 'correspondence', item: c })}
                        aria-label="معاينة وطباعة المراسلة"
                        className="rounded-md border border-slate-200 p-1.5 text-[#1f4478] hover:bg-slate-100"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                      {canDeleteAffairs && (
                        <button
                          type="button"
                          onClick={() => onDeleteCorrespondence(c.id)}
                          aria-label="حذف المراسلة"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DISMISSAL OR WARNING COUNCIL DECISIONS */}
      {tab === 'council' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateDecision}
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 space-y-4 self-start"
          >
            <h2 className="text-base font-bold text-slate-900">
              إصدار قرار مجلس الإقالة أو التنبيه
            </h2>
            {!canIssueCouncil && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {pick(
                    'إصدار قرارات مجالس التأديب وحذفها مخوّل حصريًا لحساب مدير المعهد.',
                    'L’émission des décisions du conseil est réservée au compte directeur.'
                  )}
                </span>
              </div>
            )}
            <div>
              <label htmlFor="cn-st" className="block text-xs font-medium text-slate-500">
                التلميذ المعني
              </label>
              <select
                id="cn-st"
                value={kStudentId}
                onChange={(e) => setKStudentId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.className})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cn-type" className="block text-xs font-medium text-slate-500">
                  الهيئة المنعقدة
                </label>
                <select
                  id="cn-type"
                  value={kCouncilType}
                  onChange={(e) => handleCouncilTypeChange(e.target.value as CouncilType)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm text-slate-900"
                >
                  {COUNCIL_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cn-date" className="block text-xs font-medium text-slate-500">
                  تاريخ انعقاد المجلس
                </label>
                <input
                  id="cn-date"
                  type="date"
                  value={kMeetingDate}
                  onChange={(e) => setKMeetingDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2.5 font-mono text-sm text-slate-900"
                />
              </div>
            </div>
            <div>
              <label htmlFor="cn-dec" className="block text-xs font-medium text-slate-500">
                منطوق القرار
              </label>
              <select
                id="cn-dec"
                value={kDecision}
                onChange={(e) => setKDecision(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              >
                {COUNCIL_DECISION_OPTIONS[kCouncilType].map((opt) => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
            </div>
            {kDecision.includes('مؤقت') && (
              <div>
                <label htmlFor="cn-days" className="block text-xs font-medium text-slate-500">
                  مدة الإقصاء (بالأيام)
                </label>
                <input
                  id="cn-days"
                  type="number"
                  min="1"
                  max="15"
                  value={kDuration}
                  onChange={(e) => setKDuration(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-sm text-slate-900"
                />
              </div>
            )}
            <div>
              <label htmlFor="cn-mem" className="block text-xs font-medium text-slate-500">
                أعضاء المجلس الحاضرون
              </label>
              <input
                id="cn-mem"
                type="text"
                value={kMembers}
                onChange={(e) => setKMembers(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="cn-just" className="block text-xs font-medium text-slate-500">
                الحيثيات والأسباب الموجبة
              </label>
              <textarea
                id="cn-just"
                rows={4}
                value={kJustification}
                onChange={(e) => setKJustification(e.target.value)}
                placeholder="اذكر الوقائع وتقارير الأساتذة والقيم العام وأقوال التلميذ والولي..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <button
              type="submit"
              disabled={!canIssueCouncil}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Scale className="h-4 w-4" />
              {canIssueCouncil
                ? 'اعتماد وإصدار القرار الرسمي'
                : pick('محجوز لمدير المعهد', 'Réservé au directeur')}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900">سجل قرارات المجالس الصادرة</h2>
            {decisions.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                لم تُصدر أي قرارات من مجلس الإقالة أو التنبيه بعد.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {decisions.slice().reverse().map((d) => (
                  <li key={d.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">
                        <span className="font-mono tabular-nums text-[#1f4478]">{d.decisionNumber}</span> ·{' '}
                        <span className={d.councilType === 'مجلس الإقالة والتأديب' ? 'text-rose-600 font-semibold' : 'text-amber-700 font-semibold'}>
                          {d.councilType}
                        </span>{' '}
                        · <span className="font-mono tabular-nums">{d.meetingDate}</span>
                      </p>
                      <p className="text-sm font-bold text-slate-900">
                        {d.studentName} — <span className="font-normal text-slate-700">{d.className}</span>
                      </p>
                      <p className="text-sm font-semibold text-[#1f4478]">
                        {d.decision}
                        {d.durationDays ? ` (${d.durationDays} أيام)` : ''}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-500">{d.justification}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPrintDoc({ kind: 'decision', item: d })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#1f4478] hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        طباعة القرار
                      </button>
                      {canIssueCouncil && (
                        <button
                          type="button"
                          onClick={() =>
                            confirm({
                              title: 'حذف القرار',
                              message: `هل تريد حذف القرار رقم ${d.decisionNumber}؟`,
                              confirmLabel: 'حذف',
                              danger: true,
                              onConfirm: () => {
                                onDeleteDecision(d.id);
                                notify('تم حذف القرار من السجل.', 'info');
                              },
                            })
                          }
                          aria-label="حذف القرار"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Official Printable Document Modal (Correspondence or Council Decision) */}
      {printDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPrintDoc(null)}
        >
          <div
            className="print-only-sheet max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-8 text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
              <span className="text-sm font-semibold text-slate-600">معاينة الوثيقة الرسمية</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  طباعة
                </button>
                <button
                  type="button"
                  onClick={() => setPrintDoc(null)}
                  aria-label="إغلاق"
                  className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 text-xs font-semibold text-slate-700">
              <div>
                <p>الجمهورية التونسية</p>
                <p>وزارة التربية</p>
                <p>المندوبية الجهوية للتربية بنابل</p>
                <p className="mt-1 font-extrabold text-slate-900">{SCHOOL_NAME}</p>
              </div>
              <div className="text-left">
                <p>
                  المرجع:{' '}
                  {printDoc.kind === 'correspondence'
                    ? printDoc.item.reference
                    : printDoc.item.decisionNumber}
                </p>
                <p className="mt-1">
                  نابل في:{' '}
                  {printDoc.kind === 'correspondence'
                    ? printDoc.item.date
                    : printDoc.item.meetingDate}
                </p>
              </div>
            </div>

            {printDoc.kind === 'correspondence' ? (
              <div className="mt-8 space-y-5 text-sm leading-loose">
                <p className="text-base font-extrabold text-slate-900">
                  الموضوع: {printDoc.item.subject}
                </p>
                <p className="text-xs text-slate-600">
                  المرسل إليه: {printDoc.item.recipient} · التلميذ(ة): {printDoc.item.studentName} ({printDoc.item.className})
                </p>
                <div className="whitespace-pre-line border-t border-slate-200 pt-5 text-slate-800">
                  {printDoc.item.body}
                </div>
              </div>
            ) : (
              <div className="mt-8 space-y-5 text-sm leading-loose">
                <h2 className="text-center text-xl font-extrabold text-slate-900 underline underline-offset-8">
                  قرار {printDoc.item.councilType}
                </h2>
                <p className="text-slate-800">
                  إن {printDoc.item.councilType} بـ<strong>{SCHOOL_NAME}</strong> المنعقد بتاريخ{' '}
                  <strong>{printDoc.item.meetingDate}</strong> برئاسة السيد المدير{' '}
                  <strong>{printDoc.item.director}</strong> وبحضور كل من: {printDoc.item.members}.
                </p>
                <p className="text-slate-800">
                  بعد الاطلاع على ملف التلميذ(ة): <strong>{printDoc.item.studentName}</strong> المرسم(ة) بقسم{' '}
                  <strong>{printDoc.item.className}</strong>.
                </p>
                <div className="border border-slate-300 p-4 bg-slate-50">
                  <p className="font-bold text-slate-900">الحيثيات والأسباب:</p>
                  <p className="mt-1 whitespace-pre-line text-slate-800">
                    {printDoc.item.justification}
                  </p>
                </div>
                <div className="border-2 border-slate-900 p-4 text-center">
                  <p className="text-xs font-semibold text-slate-600">يقرر المجلس ما يلي</p>
                  <p className="mt-1 text-base font-extrabold text-slate-900">
                    {printDoc.item.decision}
                    {printDoc.item.durationDays
                      ? ` لمدة ${printDoc.item.durationDays} أيام`
                      : ''}
                  </p>
                </div>
                <div className="mt-12 flex justify-between pt-4 text-sm">
                  <div className="text-center">
                    <p className="font-bold text-slate-900">توقيع ولي الأمر (للإعلام)</p>
                    <p className="mt-8 text-xs text-slate-500">..........................</p>
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-slate-900">رئيس المجلس · مدير المعهد</p>
                    <p className="mt-1 text-slate-700">{printDoc.item.director}</p>
                    <p className="mt-6 text-xs text-slate-500">الختم والإمضاء</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
