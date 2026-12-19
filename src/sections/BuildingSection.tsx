import { useState, useCallback, useEffect } from 'react';
import {
  ArrowUpRight,
  DoorOpen,
  Footprints,
  Orbit,
  MessageSquare,
  CheckCircle2,
  Circle,
  LogOut,
  Maximize2,
  X,
  Map as MapIcon,
  Box,
} from 'lucide-react';
import type {
  BuildingZoneId,
  CameraPresetId,
  ControlMode,
  NpcId,
  RoomInteriorId,
  SchoolRoom,
  SectionId,
} from '../types/school';
import { BUILDING_ZONES } from '../data/constants';
import { INITIAL_MISSIONS, NPC_PROFILES, ROOM_INTERIOR_META } from '../data/worldData';
import { SchoolScene3D } from '../components/SchoolScene3D';
import { NpcDialogueModal } from '../components/NpcDialogueModal';
import { useI18n } from '../i18n/translations';

interface BuildingSectionProps {
  rooms: SchoolRoom[];
  gateOpen: boolean;
  onToggleGate: () => void;
  flagHeight: number;
  showAssembly: boolean;
  initialMode?: ControlMode;
  initialRoom?: RoomInteriorId | null;
  onConsumeInitial?: () => void;
  completedMissions: string[];
  onCompleteMission: (id: string) => void;
  onNavigate: (section: SectionId) => void;
  onPlayModeChange?: (mode: '3d' | '2d') => void;
}

const ZONE_ORDER: BuildingZoneId[] = [
  'gate',
  'flagpole',
  'director_office',
  'supervisors_office',
  'teachers_room',
  'library',
  'ground',
  'first',
  'second',
];

const ZONE_PRESET_MAP: Record<BuildingZoneId, CameraPresetId> = {
  gate: 'gate',
  flagpole: 'flagpole',
  library: 'library',
  teachers_room: 'teachers_room',
  director_office: 'overview',
  supervisors_office: 'overview',
  ground: 'overview',
  first: 'overview',
  second: 'library',
};

const QUICK_ROOMS: RoomInteriorId[] = [
  'director_office',
  'supervisors_office',
  'teachers_room',
  'library',
  'classroom',
  'computer_lab',
  'science_lab',
  'physics_lab',
  'tech_lab',
];

const COURTYARD_PHOTO_URL = '/courtyard.jpg';

export function BuildingSection({
  rooms,
  gateOpen,
  onToggleGate,
  flagHeight,
  showAssembly,
  initialMode,
  initialRoom,
  onConsumeInitial,
  completedMissions,
  onCompleteMission,
  onNavigate,
  onPlayModeChange,
}: BuildingSectionProps) {
  const { pick } = useI18n();
  const [selectedZone, setSelectedZone] = useState<BuildingZoneId>('flagpole');
  const [pendingPreset, setPendingPreset] = useState<CameraPresetId | null>(null);
  const [controlMode, setControlMode] = useState<ControlMode>(initialMode ?? 'walk');
  const [activeRoom, setActiveRoom] = useState<RoomInteriorId | null>(initialRoom ?? null);
  const [activeNpc, setActiveNpc] = useState<NpcId | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d');

  useEffect(() => {
    if (initialMode !== undefined) setControlMode(initialMode);
    if (initialRoom !== undefined) setActiveRoom(initialRoom);
    if (initialMode !== undefined || initialRoom !== undefined) {
      onConsumeInitial?.();
    }
  }, [initialMode, initialRoom, onConsumeInitial]);

  useEffect(() => {
    if (!photoOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPhotoOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photoOpen]);

  const info = BUILDING_ZONES[selectedZone];
  const doneCount = INITIAL_MISSIONS.filter((m) => completedMissions.includes(m.id)).length;

  const handleChooseZone = (zoneId: BuildingZoneId) => {
    setSelectedZone(zoneId);
    setActiveRoom(null);
    setControlMode('orbit');
    setPendingPreset(ZONE_PRESET_MAP[zoneId]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnterRoom = useCallback(
    (roomId: RoomInteriorId) => {
      setActiveRoom(roomId);
      if (roomId === 'library') onCompleteMission('m-library');
      if (roomId === 'teachers_room') onCompleteMission('m-teachers');
      if (roomId === 'supervisors_office') onCompleteMission('m-supervisor');
      if (roomId === 'director_office') onCompleteMission('m-director');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [onCompleteMission]
  );

  const handleSelectNpc = useCallback(
    (npcId: NpcId) => {
      setActiveNpc(npcId);
      if (npcId === 'director') onCompleteMission('m-director');
    },
    [onCompleteMission]
  );

  const handlePresetConsumed = useCallback(() => {
    setPendingPreset(null);
  }, []);

  const groundCount = rooms.filter((r) => r.floor === 0).length;
  const firstCount = rooms.filter((r) => r.floor === 1).length;
  const secondCount = rooms.filter((r) => r.floor === 2).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pick('محاكاة المعهد ثلاثية الأبعاد', 'Simulation 3D du campus')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {pick(
              'تجوّل بحرية داخل الساحة، ادخل المكاتب والقاعات والمخابر والمكتبة، وتحدث مع الشخصيات لإنجاز مهام الإدارة.',
              'Déplacez-vous librement dans la cour, entrez dans les salles et bureaux, et parlez aux personnages pour gérer le lycée.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {renderMode === '3d' && (
            <>
              <button
                type="button"
                onClick={() => setControlMode('walk')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  controlMode === 'walk'
                    ? 'bg-[#0f223d] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Footprints className="h-4 w-4" />
                {pick('التجول الحر', 'Exploration libre')}
              </button>
              <button
                type="button"
                onClick={() => setControlMode('orbit')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  controlMode === 'orbit'
                    ? 'bg-[#0f223d] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Orbit className="h-4 w-4" />
                {pick('كاميرا حرة', 'Vue orbite')}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              const next = renderMode === '3d' ? '2d' : '3d';
              setRenderMode(next);
              onPlayModeChange?.(next);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0f223d] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {renderMode === '3d' ? (
              <>
                <MapIcon className="h-4 w-4 text-[#c8962e]" />
                {pick('وضع خفيف 2D', 'Mode léger 2D')}
              </>
            ) : (
              <>
                <Box className="h-4 w-4 text-[#c8962e]" />
                {pick('العودة لـ 3D', 'Mode 3D')}
              </>
            )}
          </button>
          {activeRoom && (
            <button
              type="button"
              onClick={() => setActiveRoom(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-3 py-2 text-xs font-bold text-[#0b192c] hover:bg-[#d8a73e] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              {pick('الخروج للساحة', 'Sortir')}
            </button>
          )}
        </div>
      </div>

      {/* Main unobstructed 3D/2D viewport */}
      <SchoolScene3D
        className="h-[500px] w-full sm:h-[580px]"
        initialPreset="overview"
        activePreset={pendingPreset}
        onPresetConsumed={handlePresetConsumed}
        gateOpen={gateOpen}
        onToggleGate={onToggleGate}
        flagHeight={flagHeight}
        showAssembly={showAssembly}
        selectedZone={selectedZone}
        onSelectZone={(z) => setSelectedZone(z)}
        controlMode={controlMode}
        onControlModeChange={setControlMode}
        activeRoom={activeRoom}
        onEnterRoom={handleEnterRoom}
        onExitRoom={() => setActiveRoom(null)}
        onSelectNpc={handleSelectNpc}
        renderMode={renderMode}
        onRenderModeChange={setRenderMode}
        interactiveWorld
      />

      {/* Quick room teleport bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            {pick('الدخول السريع إلى القاعات والمكاتب', 'Accès rapide aux salles & bureaux')}
          </h2>
          <span className="text-xs text-slate-500">
            {pick('انقر للدخول فورًا إلى التصميم الداخلي ثلاثي الأبعاد', 'Cliquez pour entrer dans l’intérieur 3D')}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_ROOMS.map((rId) => {
            const meta = ROOM_INTERIOR_META[rId];
            const active = activeRoom === rId;
            return (
              <button
                key={rId}
                type="button"
                onClick={() => handleEnterRoom(rId)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  active
                    ? 'border-[#0f223d] bg-[#0f223d] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0f223d] hover:bg-white'
                }`}
              >
                <DoorOpen className="h-3.5 w-3.5" />
                {pick(meta.titleAr.split('—')[0].trim(), meta.titleFr.split('—')[0].trim())}
              </button>
            );
          })}
        </div>
      </section>

      {/* Characters & Missions row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive NPCs */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-bold text-slate-900">
            {pick('الشخصيات داخل المعهد', 'Personnages du campus')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {pick('انقر على أي شخصية لبدء الحوار وتنفيذ إجراء إداري.', 'Cliquez pour engager un dialogue interactif.')}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(NPC_PROFILES) as NpcId[]).map((id) => {
              const p = NPC_PROFILES[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectNpc(id)}
                  className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-start hover:bg-slate-100"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-8 w-8 shrink-0 rounded-md"
                      style={{ backgroundColor: p.coatColor }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {pick(p.nameAr, p.nameFr)}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {pick(p.roleAr, p.roleFr)}
                      </p>
                    </div>
                  </div>
                  <MessageSquare className="h-4 w-4 shrink-0 text-[#1f4478]" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Playable Missions */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {pick('مهام المحاكاة', 'Missions de simulation')}
            </h2>
            <span className="text-xs font-bold text-[#0f223d] tabular-nums">
              {doneCount} / {INITIAL_MISSIONS.length}
            </span>
          </div>
          <ul className="mt-3 divide-y divide-slate-100">
            {INITIAL_MISSIONS.map((m) => {
              const done = completedMissions.includes(m.id);
              return (
                <li key={m.id} className="flex items-start gap-2.5 py-2.5">
                  {done ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        done ? 'text-slate-400 line-through' : 'text-slate-900'
                      }`}
                    >
                      {pick(m.titleAr, m.titleFr)}
                    </p>
                    <p className="text-xs text-slate-500">{pick(m.hintAr, m.hintFr)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Zone directory & inspector */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">
            {pick('مرافق المبنى', 'Zones du bâtiment')}
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            {ZONE_ORDER.map((zId) => {
              const z = BUILDING_ZONES[zId];
              const active = zId === selectedZone;
              return (
                <button
                  key={zId}
                  type="button"
                  onClick={() => handleChooseZone(zId)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-start ${
                    active
                      ? 'rounded-md bg-[#0f223d] text-white'
                      : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-semibold">{pick(z.titleAr, z.titleFr)}</span>
                  <span className={`text-xs shrink-0 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {pick(z.floorAr.split('·')[0], z.floorFr.split('·')[0])}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold text-[#c8962e]">
              {pick(info.floorAr, info.floorFr)}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {pick(info.titleAr, info.titleFr)}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {pick(info.summaryAr, info.summaryFr)}
            </p>

            <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">
                  {pick('الطابق الأرضي', 'Rez-de-chaussée')}
                </dt>
                <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {groundCount}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{pick('الطابق الأول', '1er étage')}</dt>
                <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {firstCount}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{pick('الطابق الثاني', '2e étage')}</dt>
                <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {secondCount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {info.interiorId && (
              <button
                type="button"
                onClick={() => handleEnterRoom(info.interiorId!)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163158] whitespace-nowrap"
              >
                <DoorOpen className="h-4 w-4" />
                {pick('دخول الفضاء 3D', 'Entrer en 3D')}
              </button>
            )}
            {info.linkedSection && (
              <button
                type="button"
                onClick={() => onNavigate(info.linkedSection!)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {pick('فتح القسم الإداري', 'Ouvrir le module')}
                <ArrowUpRight className="h-4 w-4" />
              </button>
            )}
          </div>

          <figure className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-200">
              <img
                src={COURTYARD_PHOTO_URL}
                alt={pick(
                  'الصورة الحقيقية لساحة معهد شارع علي بالهوان بنابل',
                  'Photo réelle de la cour du Lycée Rue Ali Belhouane – Nabeul'
                )}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotoOpen(true)}
                className="absolute bottom-2.5 end-2.5 inline-flex items-center gap-1.5 rounded-md bg-[#0b192c]/90 px-3 py-1.5 text-xs font-semibold text-white shadow hover:bg-[#163158]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                {pick('عرض بالحجم الكامل', 'Agrandir')}
              </button>
            </div>
            <figcaption className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                {pick('ساحة معهد شارع علي بالهوان بنابل', 'Cour du Lycée Rue Ali Belhouane')}
              </span>
              <span>
                {pick('نابل · تونس', 'Nabeul · Tunisie')}
              </span>
            </figcaption>
          </figure>
        </div>
      </section>

      {photoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pick('عرض صورة ساحة المعهد', 'Aperçu de la cour du lycée')}
          onClick={() => setPhotoOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-xl border border-white/15 bg-[#0b192c] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPhotoOpen(false)}
              aria-label={pick('إغلاق', 'Fermer')}
              className="absolute end-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0b192c]/90 text-white hover:bg-[#163158]"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={COURTYARD_PHOTO_URL}
              alt={pick(
                'الصورة الحقيقية لساحة معهد شارع علي بالهوان بنابل',
                'Photo réelle de la cour du Lycée Rue Ali Belhouane – Nabeul'
              )}
              className="max-h-[82vh] w-full object-contain"
            />
            <p className="border-t border-white/10 px-4 py-2.5 text-center text-xs text-slate-200">
              {pick(
                'ساحة معهد شارع علي بالهوان بنابل',
                'Cour du Lycée Rue Ali Belhouane – Nabeul'
              )}
            </p>
          </div>
        </div>
      )}

      <NpcDialogueModal
        npcId={activeNpc}
        onClose={() => setActiveNpc(null)}
        onNavigate={onNavigate}
        onEnterRoom={handleEnterRoom}
        onToggleGate={onToggleGate}
        onCompleteMission={onCompleteMission}
      />
    </div>
  );
}
