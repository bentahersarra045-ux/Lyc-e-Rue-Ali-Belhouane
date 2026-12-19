import { useMemo, useState } from 'react';
import {
  DoorOpen,
  Search,
  Building2,
  ArrowUpRight,
  Monitor,
  FlaskConical,
  BookOpen,
  Users,
  Cpu,
  Atom,
  Plus,
  Trash2,
  Download,
  Layers,
} from 'lucide-react';
import type {
  ClassroomCategory,
  RoomInteriorId,
  RoomStatus,
  SchoolClass,
  SchoolRoom,
  SectionId,
} from '../types/school';
import {
  CLASSROOM_CATEGORY_LABELS,
  FLOOR_TEXT,
  ROOM_STATUS_LABELS,
  useI18n,
} from '../i18n/translations';
import { SCHOOL_CLASSES } from '../data/constants';
import { SCHOOL_FACILITIES } from '../data/worldData';

interface ClassroomsSectionProps {
  rooms: SchoolRoom[];
  onChangeRoomStatus: (roomId: number, status: RoomStatus) => void;
  onEnter3DRoom: (interiorId: RoomInteriorId) => void;
  onNavigate: (section: SectionId) => void;
  classes?: SchoolClass[];
  onAddClass?: (cls: SchoolClass) => void;
  onDeleteClass?: (id: string) => void;
  onExportClassesCsv?: () => void;
  canEdit?: boolean;
}

const CATEGORY_ORDER: ClassroomCategory[] = [
  'ordinary',
  'computer',
  'svt',
  'physics',
  'technology',
  'polyvalent',
];

const FACILITY_ICONS: Record<string, typeof BookOpen> = {
  'fac-library': BookOpen,
  'fac-teachers': Users,
  'fac-computer': Monitor,
  'fac-tech': Cpu,
  'fac-svt': FlaskConical,
  'fac-physics': Atom,
};

const LEVEL_OPTIONS: SchoolClass['level'][] = [
  'الأولى ثانوي',
  'الثانية ثانوي',
  'الثالثة ثانوي',
  'الرابعة باكالوريا',
];

export function ClassroomsSection({
  rooms,
  onChangeRoomStatus,
  onEnter3DRoom,
  onNavigate,
  classes,
  onAddClass,
  onDeleteClass,
  onExportClassesCsv,
  canEdit = true,
}: ClassroomsSectionProps) {
  const { lang, pick } = useI18n();
  const [view, setView] = useState<'rooms' | 'classes'>('rooms');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ClassroomCategory | 'all'>('all');
  const [floorFilter, setFloorFilter] = useState<'all' | '0' | '1' | '2'>('all');

  const activeClasses = classes && classes.length > 0 ? classes : SCHOOL_CLASSES;
  const [classSearch, setClassSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | SchoolClass['level']>('all');
  const [newClassId, setNewClassId] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [newClassNameFr, setNewClassNameFr] = useState('');
  const [newClassLevel, setNewClassLevel] = useState<SchoolClass['level']>('الأولى ثانوي');
  const [newClassTrack, setNewClassTrack] = useState('جذع مشترك');

  const filteredClasses = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    return activeClasses.filter((c) => {
      if (levelFilter !== 'all' && c.level !== levelFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.nameFr.toLowerCase().includes(q) ||
        c.track.toLowerCase().includes(q)
      );
    });
  }, [activeClasses, classSearch, levelFilter]);

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !onAddClass) return;
    const id = newClassId.trim().toUpperCase().replace(/\s+/g, '/');
    const name = newClassName.trim();
    if (!id || !name) return;
    if (activeClasses.some((c) => c.id.toLowerCase() === id.toLowerCase())) return;
    onAddClass({
      id,
      name,
      nameFr: newClassNameFr.trim() || id,
      level: newClassLevel,
      track: newClassTrack.trim() || 'عام',
    });
    setNewClassId('');
    setNewClassName('');
    setNewClassNameFr('');
  };

  const counts = useMemo(() => {
    const byCat: Record<ClassroomCategory, number> = {
      ordinary: 0,
      computer: 0,
      technology: 0,
      svt: 0,
      physics: 0,
      polyvalent: 0,
    };
    let available = 0;
    let occupied = 0;
    let maintenance = 0;
    let totalSeats = 0;
    for (const r of rooms) {
      byCat[r.category] += 1;
      totalSeats += r.capacity;
      if (r.status === 'available') available += 1;
      else if (r.status === 'occupied') occupied += 1;
      else maintenance += 1;
    }
    return { byCat, available, occupied, maintenance, totalSeats };
  }, [rooms]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (floorFilter !== 'all' && String(r.floor) !== floorFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.nameFr.toLowerCase().includes(q) ||
        r.equipmentAr.toLowerCase().includes(q) ||
        r.equipmentFr.toLowerCase().includes(q)
      );
    });
  }, [rooms, search, categoryFilter, floorFilter]);

  const cycleStatus = (r: SchoolRoom) => {
    const next: RoomStatus =
      r.status === 'available'
        ? 'occupied'
        : r.status === 'occupied'
        ? 'maintenance'
        : 'available';
    onChangeRoomStatus(r.id, next);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {view === 'rooms'
              ? pick(`القاعات والمرافق المدرسية (${rooms.length} قاعة)`, `Salles de classe & locaux (${rooms.length} salles)`)
              : pick(`الأقسام الدراسية (${activeClasses.length} قسمًا)`, `Classes scolaires (${activeClasses.length} classes)`)}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {view === 'rooms'
              ? pick(
                  '35 قاعة عادية · 4 إعلامية · 2 تكنولوجيا · 4 علوم حياة وأرض · 3 فيزياء · 2 متعددة الاختصاصات',
                  '35 ordinaires · 4 informatique · 2 technologie · 4 SVT · 3 physique · 2 polyvalentes'
                )
              : pick(
                  'إدارة الأقسام المحفوظة في قاعدة البيانات المحلية (إضافة، تصفية، حذف، وتصدير CSV).',
                  'Gestion des classes enregistrées en base locale (ajout, filtre, suppression et export CSV).'
                )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setView('rooms')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                view === 'rooms' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              {pick(`القاعات (${rooms.length})`, `Salles (${rooms.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setView('classes')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                view === 'classes' ? 'bg-[#0f223d] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              {pick(`الأقسام (${activeClasses.length})`, `Classes (${activeClasses.length})`)}
            </button>
          </div>
          {view === 'classes' && onExportClassesCsv && (
            <button
              type="button"
              onClick={onExportClassesCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {pick('تصدير CSV', 'Exporter CSV')}
            </button>
          )}
          <button
            type="button"
            onClick={() => onEnter3DRoom('classroom')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158] whitespace-nowrap shrink-0"
          >
            <DoorOpen className="h-4 w-4" />
            {pick('معاينة قاعة ثلاثية الأبعاد', 'Visiter une salle en 3D')}
          </button>
        </div>
      </div>

      {view === 'classes' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
            {LEVEL_OPTIONS.map((lvl) => (
              <div key={lvl} className="bg-white p-4">
                <p className="text-xs font-medium text-slate-500">{lvl}</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#0f223d] tabular-nums">
                  {activeClasses.filter((c) => c.level === lvl).length}
                </p>
              </div>
            ))}
          </div>

          {canEdit && onAddClass && (
            <form
              onSubmit={handleCreateClass}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-6"
            >
              <input
                type="text"
                required
                dir={newClassId ? 'ltr' : undefined}
                value={newClassId}
                onChange={(e) => setNewClassId(e.target.value)}
                placeholder={pick('الرمز (4/MATH/3)', 'Code (ex: 4/MATH/3)')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
              />
              <input
                type="text"
                required
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder={pick('اسم القسم بالعربية', 'Nom en arabe')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
              />
              <input
                type="text"
                dir={newClassNameFr ? 'ltr' : undefined}
                value={newClassNameFr}
                onChange={(e) => setNewClassNameFr(e.target.value)}
                placeholder={pick('الاسم بالفرنسية (اختياري)', 'Nom en français')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
              />
              <select
                value={newClassLevel}
                onChange={(e) => setNewClassLevel(e.target.value as SchoolClass['level'])}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
              >
                {LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newClassTrack}
                onChange={(e) => setNewClassTrack(e.target.value)}
                placeholder={pick('الشعبة', 'Section / filière')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#163158]"
              >
                <Plus className="h-3.5 w-3.5" />
                {pick('إضافة قسم', 'Ajouter')}
              </button>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={classSearch}
                  onChange={(e) => setClassSearch(e.target.value)}
                  placeholder={pick('ابحث بالرمز أو الاسم أو الشعبة...', 'Rechercher une classe...')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pe-3 ps-9 text-sm text-slate-900 focus:bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLevelFilter('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    levelFilter === 'all' ? 'bg-[#0f223d] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {pick('الكل', 'Tous')}
                </button>
                {LEVEL_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      levelFilter === lvl ? 'bg-[#0f223d] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-start">{pick('الرمز', 'Code')}</th>
                    <th className="px-4 py-3 text-start">{pick('القسم (عربي)', 'Nom (AR)')}</th>
                    <th className="px-4 py-3 text-start">{pick('القسم (فرنسي)', 'Nom (FR)')}</th>
                    <th className="px-4 py-3 text-start">{pick('المستوى', 'Niveau')}</th>
                    <th className="px-4 py-3 text-start">{pick('الشعبة', 'Filière')}</th>
                    {canEdit && onDeleteClass && (
                      <th className="px-4 py-3 text-end">{pick('إجراء', 'Action')}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClasses.map((cls) => (
                    <tr key={cls.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-start font-mono text-xs font-semibold text-[#0f223d] whitespace-nowrap">
                        <span dir="ltr" className="inline-block">{cls.id}</span>
                      </td>
                      <td className="px-4 py-2.5 text-start font-semibold text-slate-900">{cls.name}</td>
                      <td className="px-4 py-2.5 text-start text-xs text-slate-600">
                        <span dir="ltr" className="inline-block">{cls.nameFr}</span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-700 whitespace-nowrap">{cls.level}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">{cls.track}</td>
                      {canEdit && onDeleteClass && (
                        <td className="px-4 py-2.5 text-end">
                          <button
                            type="button"
                            onClick={() => onDeleteClass(cls.id)}
                            aria-label={pick('حذف القسم', 'Supprimer')}
                            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredClasses.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                        {pick('لا توجد أقسام مطابقة.', 'Aucune classe correspondante.')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500 tabular-nums">
              {pick(
                `عرض ${filteredClasses.length} من أصل ${activeClasses.length} قسمًا`,
                `Affichage de ${filteredClasses.length} sur ${activeClasses.length} classes`
              )}
            </div>
          </div>
        </div>
      ) : (
      <>
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{pick('إجمالي القاعات', 'Total salles')}</p>
          <p className="mt-1 text-2xl font-bold text-[#0f223d] tabular-nums">{rooms.length}</p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {counts.totalSeats} {pick('مقعدًا إجمالًا', 'places assises')}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{pick('قاعات متاحة', 'Disponibles')}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">{counts.available}</p>
          <p className="mt-0.5 text-xs text-slate-500">{pick('جاهزة للتدريس', 'Prêtes pour cours')}</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{pick('قاعات مشغولة', 'Occupées')}</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{counts.occupied}</p>
          <p className="mt-0.5 text-xs text-slate-500">{pick('حصص جارية', 'Cours en cours')}</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{pick('في الصيانة', 'En maintenance')}</p>
          <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">{counts.maintenance}</p>
          <p className="mt-0.5 text-xs text-slate-500">{pick('تحت التهيئة', 'Intervention technique')}</p>
        </div>
      </div>

      {/* Category breakdown filter strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            {pick('توزيع القاعات حسب الاختصاص', 'Répartition par catégorie')}
          </h2>
          {categoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className="text-xs font-semibold text-[#1f4478] hover:underline"
            >
              {pick('عرض الكل (50)', 'Tout afficher (50)')}
            </button>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORY_ORDER.map((cat) => {
            const meta = CLASSROOM_CATEGORY_LABELS[cat];
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(active ? 'all' : cat)}
                className={`rounded-lg p-3 text-start transition-colors ${
                  active ? 'bg-[#0f223d] text-white' : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: active ? '#f0c254' : meta.color }}
                  />
                  <span className="text-xl font-bold tabular-nums">{counts.byCat[cat]}</span>
                </div>
                <p className={`mt-2 text-xs font-medium leading-snug ${active ? 'text-slate-100' : 'text-slate-600'}`}>
                  {lang === 'fr' ? meta.fr : meta.ar}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Key School Facilities */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#0f223d]" />
          <h2 className="text-base font-bold text-slate-900">
            {pick('المرافق الرئيسية والمخابر', 'Principaux locaux et laboratoires')}
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SCHOOL_FACILITIES.map((fac) => {
            const Icon = FACILITY_ICONS[fac.id] ?? Building2;
            return (
              <div
                key={fac.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-slate-100 p-2.5 text-[#0f223d]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {pick(fac.titleAr, fac.titleFr)}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {pick(fac.locationAr, fac.locationFr)}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[#0f223d] tabular-nums">
                    ×{fac.count}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onEnter3DRoom(fac.interiorId)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f4478] hover:underline"
                  >
                    <DoorOpen className="h-3.5 w-3.5" />
                    {pick('دخول 3D', 'Visiter en 3D')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (fac.sectionId === 'classrooms') {
                        const mapCat: Record<string, ClassroomCategory> = {
                          'fac-computer': 'computer',
                          'fac-tech': 'technology',
                          'fac-svt': 'svt',
                          'fac-physics': 'physics',
                        };
                        setCategoryFilter(mapCat[fac.id] ?? 'all');
                      } else {
                        onNavigate(fac.sectionId);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    {fac.sectionId === 'classrooms'
                      ? pick('تصفية القاعات', 'Filtrer')
                      : pick('فتح القسم', 'Ouvrir module')}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter & 50-room directory table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pick('ابحث بالرمز أو الاسم أو التجهيز...', 'Rechercher code, nom, équipement...')}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pe-3 ps-9 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['all', '0', '1', '2'] as const).map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setFloorFilter(fl)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  floorFilter === fl
                    ? 'bg-[#0f223d] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {fl === 'all'
                  ? pick('كل الطوابق', 'Tous les étages')
                  : pick(FLOOR_TEXT[Number(fl) as 0 | 1 | 2].ar, FLOOR_TEXT[Number(fl) as 0 | 1 | 2].fr)}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 text-start">{pick('الرمز', 'Code')}</th>
                <th className="px-4 py-3 text-start">{pick('القاعة', 'Salle')}</th>
                <th className="px-4 py-3 text-start">{pick('النوع', 'Catégorie')}</th>
                <th className="px-4 py-3 text-start">{pick('الطابق', 'Étage')}</th>
                <th className="px-4 py-3 text-start">{pick('الطاقة', 'Capacité')}</th>
                <th className="px-4 py-3 text-start">{pick('الحالة', 'Statut')}</th>
                <th className="px-4 py-3 text-end">{pick('إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((room) => {
                const cat = CLASSROOM_CATEGORY_LABELS[room.category];
                const st = ROOM_STATUS_LABELS[room.status];
                const fl = FLOOR_TEXT[room.floor];
                return (
                  <tr key={room.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0f223d] whitespace-nowrap">
                      {room.code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{pick(room.name, room.nameFr)}</p>
                      <p className="text-xs text-slate-500">{pick(room.equipmentAr, room.equipmentFr)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {lang === 'fr' ? cat.fr : cat.ar}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {lang === 'fr' ? fl.fr : fl.ar}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 tabular-nums whitespace-nowrap">
                      {room.capacity}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => cycleStatus(room)}
                        title={pick('انقر لتغيير الحالة', 'Cliquer pour changer le statut')}
                        className={`text-xs font-semibold hover:underline ${st.textClass}`}
                      >
                        {lang === 'fr' ? st.fr : st.ar}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-end whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEnter3DRoom(room.interiorId)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#0f223d] hover:text-[#0f223d]"
                      >
                        <DoorOpen className="h-3.5 w-3.5" />
                        3D
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    {pick('لا توجد قاعات مطابقة لمعايير البحث.', 'Aucune salle ne correspond aux filtres.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500 tabular-nums">
          {pick(`عرض ${filtered.length} من أصل ${rooms.length} قاعة`, `Affichage de ${filtered.length} sur ${rooms.length} salles`)}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
