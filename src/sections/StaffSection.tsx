import { useMemo, useState } from 'react';
import { Trash2, UserPlus, Plus } from 'lucide-react';
import type { StaffMember, StaffEvent, ConfirmOptions, ToastMessage } from '../types/school';
import {
  ROLE_DEFAULT_ZONE,
  STAFF_ROLES,
  STAFF_ROLE_GROUPS,
  STAFF_ZONES,
  getStaffRoleGroup,
  type StaffRoleGroupId,
} from '../data/constants';
import { formatRole, formatZone, useI18n } from '../i18n/translations';

interface StaffSectionProps {
  staff: StaffMember[];
  onAddStaff: (member: Omit<StaffMember, 'id'>) => void;
  onTogglePresence: (id: number) => void;
  onUpdateRole?: (id: number, role: string) => void;
  onUpdateZone: (id: number, zone: string) => void;
  onDeleteStaff: (id: number) => void;
  canEdit?: boolean;
  events: StaffEvent[];
  onAddEvent: (text: string) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  confirm: (opts: ConfirmOptions) => void;
}

type FilterGroup = 'all' | StaffRoleGroupId;

export function StaffSection({
  staff,
  onAddStaff,
  onTogglePresence,
  onUpdateRole,
  onUpdateZone,
  onDeleteStaff,
  canEdit = true,
  events,
  onAddEvent,
  notify,
  confirm,
}: StaffSectionProps) {
  const { lang, pick } = useI18n();
  const [name, setName] = useState('');
  const [role, setRole] = useState('قيم');
  const [zone, setZone] = useState('الساحة الرئيسية');
  const [phone, setPhone] = useState('');
  const [eventText, setEventText] = useState('');
  const [activeGroup, setActiveGroup] = useState<FilterGroup>('all');

  const presentCount = staff.filter((m) => m.present).length;

  const groupCounts = useMemo(() => {
    const counts: Record<StaffRoleGroupId, number> = {
      supervisors: 0,
      administration: 0,
      accounting: 0,
      support: 0,
    };
    for (const m of staff) {
      counts[getStaffRoleGroup(m.role).id] += 1;
    }
    return counts;
  }, [staff]);

  const filteredStaff = useMemo(() => {
    if (activeGroup === 'all') return staff;
    return staff.filter((m) => getStaffRoleGroup(m.role).id === activeGroup);
  }, [staff, activeGroup]);

  const accountingHalves = useMemo(() => {
    return {
      economist: staff.filter((m) => m.role === 'المقتصد'),
      accountant: staff.filter((m) => m.role === 'المحاسب'),
    };
  }, [staff]);

  const handleRoleSelect = (nextRole: string) => {
    setRole(nextRole);
    const suggested = ROLE_DEFAULT_ZONE[nextRole];
    if (suggested) setZone(suggested);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const trimmed = name.trim();
    if (!trimmed) {
      notify(pick('يرجى إدخال اسم القيم أو الإداري.', 'Veuillez saisir le nom du membre.'), 'warning');
      return;
    }
    onAddStaff({ name: trimmed, role, zone, present: true, phone: phone.trim() || undefined });
    setName('');
    setPhone('');
    notify(
      pick(`تمت إضافة ${trimmed} (${role}).`, `${trimmed} (${formatRole(role, 'fr')}) ajouté.`),
      'success'
    );
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = eventText.trim();
    if (!trimmed) return;
    onAddEvent(trimmed);
    setEventText('');
    notify(pick('تم توثيق الحدث في السجل اليومي.', 'Événement enregistré dans le journal.'), 'success');
  };

  const renderRoleOptions = (currentRole?: string) => (
    <>
      {currentRole && !STAFF_ROLES.includes(currentRole) && (
        <option value={currentRole}>{formatRole(currentRole, lang)}</option>
      )}
      {STAFF_ROLE_GROUPS.map((group) => (
        <optgroup key={group.id} label={pick(group.labelAr, group.labelFr)}>
          {group.roles.map((r) => (
            <option key={r} value={r}>
              {formatRole(r, lang)}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );

  const renderZoneOptions = (currentZone?: string) => (
    <>
      {currentZone && !STAFF_ZONES.includes(currentZone) && (
        <option value={currentZone}>{formatZone(currentZone, lang)}</option>
      )}
      {STAFF_ZONES.map((z) => (
        <option key={z} value={z}>
          {formatZone(z, lang)}
        </option>
      ))}
    </>
  );

  const groupSubtitle = (id: StaffRoleGroupId) => {
    switch (id) {
      case 'supervisors':
        return pick('القيم العام · الناظر · أول · قيم · مبيت', 'Général · Censeur · 1er · Internat');
      case 'administration':
        return pick('الشهائد · التلاميذ · الغيابات · الطباعة', 'Certificats · Élèves · Absences · Impression');
      case 'accounting':
        return pick('المقتصد · المحاسب', 'Économe · Comptable');
      case 'support':
        return pick('المكتبة · المخبر · الحراسة', 'Bibliothèque · Labo · Sécurité');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('القيمون والإدارة وخلية المحاسبة', 'Surveillants, administration & comptabilité')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'تنظيم رتب القيمين ومكاتب الإدارة وخلية المحاسبة (المقتصد والمحاسب)، متابعة الحضور اليومي وتوثيق السجل الإداري.',
              'Organisation des grades de surveillance, bureaux administratifs et cellule de comptabilité (économe & comptable).'
            )}
          </p>
        </div>
        <p className="text-xs font-medium text-slate-600">
          {pick('الحاضرون الآن', 'Présents')}:{' '}
          <span className="font-mono font-bold tabular-nums text-emerald-700">{presentCount}</span> /{' '}
          <span className="font-mono font-semibold tabular-nums text-slate-900">{staff.length}</span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STAFF_ROLE_GROUPS.map((group) => {
          const isActive = activeGroup === group.id;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => setActiveGroup(isActive ? 'all' : group.id)}
              aria-pressed={isActive}
              className={`rounded-xl border p-4 text-start transition-colors ${
                isActive
                  ? 'border-[#0f223d] bg-[#0f223d]/[0.04]'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  {pick(group.labelAr, group.labelFr)}
                </span>
                <span className="font-mono text-xl font-bold tabular-nums text-[#0f223d]">
                  {groupCounts[group.id]}
                </span>
              </div>
              <p className="mt-1.5 truncate text-[11px] text-slate-500">
                {groupSubtitle(group.id)}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <form
            onSubmit={handleAdd}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-bold text-slate-900">
              {pick('إضافة إطار أو قيّم', 'Ajouter un membre')}
            </h2>
            <div>
              <label htmlFor="sf-name" className="block text-xs font-medium text-slate-600">
                {pick('الاسم واللقب', 'Nom complet')}
              </label>
              <input
                id="sf-name"
                type="text"
                value={name}
                disabled={!canEdit}
                onChange={(e) => setName(e.target.value)}
                placeholder={pick('مثال: سليم بالحاج', 'Ex : Slim Belhaj')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="sf-role" className="block text-xs font-medium text-slate-600">
                {pick('الرتبة / الخطة / المكتب', 'Grade / Fonction / Bureau')}
              </label>
              <select
                id="sf-role"
                value={role}
                disabled={!canEdit}
                onChange={(e) => handleRoleSelect(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              >
                {renderRoleOptions()}
              </select>
            </div>
            <div>
              <label htmlFor="sf-zone" className="block text-xs font-medium text-slate-600">
                {pick('منطقة المراقبة / المكتب', 'Zone / Bureau affecté')}
              </label>
              <select
                id="sf-zone"
                value={zone}
                disabled={!canEdit}
                onChange={(e) => setZone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              >
                {renderZoneOptions()}
              </select>
            </div>
            <div>
              <label htmlFor="sf-phone" className="block text-xs font-medium text-slate-600">
                {pick('الهاتف (اختياري)', 'Téléphone (optionnel)')}
              </label>
              <input
                id="sf-phone"
                type="text"
                value={phone}
                disabled={!canEdit}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98 000 000"
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white disabled:opacity-60"
              />
            </div>
            <button
              type="submit"
              disabled={!canEdit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {pick('إضافة إلى الفريق', 'Ajouter à l’équipe')}
            </button>
          </form>

          <form
            onSubmit={handleAddEvent}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-bold text-slate-900">
              {pick('تدوين حدث في السجل', 'Ajouter au journal')}
            </h2>
            <textarea
              rows={3}
              value={eventText}
              onChange={(e) => setEventText(e.target.value)}
              placeholder={pick(
                'اكتب ملاحظة أو حدثًا يوميًا داخل المعهد...',
                'Saisissez une note ou un événement...'
              )}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:bg-white"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4 text-[#0f223d]" />
              {pick('إضافة للسجل', 'Enregistrer')}
            </button>
          </form>
        </div>

        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                {pick('قائمة القيمين والإداريين', 'Liste du personnel')}
              </h2>
              <div
                role="tablist"
                aria-label={pick('تصفية حسب الصنف', 'Filtrer par catégorie')}
                className="flex flex-wrap gap-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeGroup === 'all'}
                  onClick={() => setActiveGroup('all')}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    activeGroup === 'all'
                      ? 'bg-[#0f223d] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {pick('الكل', 'Tous')}{' '}
                  <span className="font-mono tabular-nums opacity-80">({staff.length})</span>
                </button>
                {STAFF_ROLE_GROUPS.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    role="tab"
                    aria-selected={activeGroup === group.id}
                    onClick={() => setActiveGroup(group.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      activeGroup === group.id
                        ? 'bg-[#0f223d] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pick(group.shortAr, group.shortFr)}{' '}
                    <span className="font-mono tabular-nums opacity-80">
                      ({groupCounts[group.id]})
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {activeGroup === 'accounting' && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-bold text-[#0f223d]">
                    {pick('القسم الأول: المقتصد', 'Volet 1 : Économe')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {pick('التصرف المادي والمرافق والتجهيزات', 'Gestion matérielle, locaux et équipements')}
                  </p>
                  <div className="mt-2 space-y-1 text-xs text-slate-800">
                    {accountingHalves.economist.length > 0 ? (
                      accountingHalves.economist.map((m) => (
                        <p key={m.id} className="flex items-center justify-between gap-2 font-semibold">
                          <span>{m.name}</span>
                          {m.phone && (
                            <span className="font-mono font-normal text-slate-500 whitespace-nowrap" dir="ltr">
                              {m.phone}
                            </span>
                          )}
                        </p>
                      ))
                    ) : (
                      <p className="text-slate-400">{pick('غير معيّن بعد', 'Non assigné')}</p>
                    )}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-bold text-[#0f223d]">
                    {pick('القسم الثاني: المحاسب', 'Volet 2 : Comptable')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {pick('المتابعة المالية والميزانية والحسابات', 'Suivi financier, budget et comptabilité')}
                  </p>
                  <div className="mt-2 space-y-1 text-xs text-slate-800">
                    {accountingHalves.accountant.length > 0 ? (
                      accountingHalves.accountant.map((m) => (
                        <p key={m.id} className="flex items-center justify-between gap-2 font-semibold">
                          <span>{m.name}</span>
                          {m.phone && (
                            <span className="font-mono font-normal text-slate-500 whitespace-nowrap" dir="ltr">
                              {m.phone}
                            </span>
                          )}
                        </p>
                      ))
                    ) : (
                      <p className="text-slate-400">{pick('غير معيّن بعد', 'Non assigné')}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-start text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-start">{pick('الاسم', 'Nom')}</th>
                    <th className="px-3 py-2.5 text-start">
                      {pick('الرتبة ونقطة العمل', 'Grade et affectation')}
                    </th>
                    <th className="px-3 py-2.5 text-start">{pick('الحالة', 'Statut')}</th>
                    <th className="px-3 py-2.5 text-end">{pick('إجراء', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStaff.map((m) => {
                    const group = getStaffRoleGroup(m.role);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="min-w-[145px] px-3 py-2.5 align-top">
                          <p className="font-semibold text-slate-900">{m.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {pick(group.shortAr, group.shortFr)}
                          </p>
                          {m.phone && (
                            <p className="mt-0.5 w-fit font-mono text-xs text-slate-500 whitespace-nowrap" dir="ltr">
                              {m.phone}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <div className="flex flex-col gap-1.5">
                            {onUpdateRole && canEdit ? (
                              <select
                                value={m.role}
                                onChange={(e) => onUpdateRole(m.id, e.target.value)}
                                aria-label={pick(`تغيير رتبة ${m.name}`, `Fonction de ${m.name}`)}
                                className="w-full min-w-[200px] max-w-[290px] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#0f223d]"
                              >
                                {renderRoleOptions(m.role)}
                              </select>
                            ) : (
                              <span className="text-xs font-medium text-slate-800">
                                {formatRole(m.role, lang)}
                              </span>
                            )}
                            <select
                              value={m.zone}
                              disabled={!canEdit}
                              onChange={(e) => onUpdateZone(m.id, e.target.value)}
                              aria-label={pick(`تغيير نقطة عمل ${m.name}`, `Zone de ${m.name}`)}
                              className="w-full min-w-[200px] max-w-[290px] rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 focus:bg-white disabled:opacity-70"
                            >
                              {renderZoneOptions(m.zone)}
                            </select>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top pt-3.5">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => onTogglePresence(m.id)}
                            className={`whitespace-nowrap text-xs font-semibold hover:underline disabled:cursor-default disabled:no-underline ${
                              m.present ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {m.present ? pick('حاضر', 'Présent') : pick('غائب', 'Absent')}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-end align-top pt-2.5">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() =>
                              confirm({
                                title: pick('حذف من الفريق', 'Retirer du personnel'),
                                message: pick(
                                  `هل تريد حذف ${m.name} من قائمة القيمين والإداريين؟`,
                                  `Voulez-vous supprimer ${m.name} de la liste ?`
                                ),
                                confirmLabel: pick('حذف', 'Supprimer'),
                                danger: true,
                                onConfirm: () => {
                                  onDeleteStaff(m.id);
                                  notify(pick('تم حذف العنصر من القائمة.', 'Membre retiré.'), 'info');
                                },
                              })
                            }
                            aria-label={pick(`حذف ${m.name}`, `Supprimer ${m.name}`)}
                            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStaff.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                        {pick('لا يوجد إطارات مسجلون ضمن هذا الصنف.', 'Aucun membre dans cette catégorie.')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">
              {pick('السجل اليومي للأحداث الإدارية', 'Journal des activités')} (
              <span className="font-mono tabular-nums">{events.length}</span>)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {pick(
                'تُسجَّل تلقائيًا مراسم تحية العلم والعقوبات وقرارات المجالس المدرسية هنا.',
                'Les cérémonies, sanctions et décisions de conseil sont journalisées ici automatiquement.'
              )}
            </p>
            {events.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                {pick('السجل فارغ حاليًا.', 'Le journal est vide.')}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {events
                  .slice()
                  .reverse()
                  .map((ev) => (
                    <li key={ev.id} className="py-3">
                      <p className="text-sm text-slate-800">{ev.text}</p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                        {ev.date} · {ev.time}
                      </p>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
