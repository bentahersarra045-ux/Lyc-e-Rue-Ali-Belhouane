import { useEffect, useState } from 'react';
import { X, ArrowUpRight, DoorOpen, MessageSquare, KeyRound } from 'lucide-react';
import type { NpcId, RoomInteriorId, SectionId } from '../types/school';
import { NPC_PROFILES, type NpcAction } from '../data/worldData';
import { useI18n } from '../i18n/translations';

interface NpcDialogueModalProps {
  npcId: NpcId | null;
  onClose: () => void;
  onNavigate: (section: SectionId) => void;
  onEnterRoom: (roomId: RoomInteriorId) => void;
  onToggleGate: () => void;
  onCompleteMission: (missionId: string) => void;
}

export function NpcDialogueModal({
  npcId,
  onClose,
  onNavigate,
  onEnterRoom,
  onToggleGate,
  onCompleteMission,
}: NpcDialogueModalProps) {
  const { pick } = useI18n();
  const [selectedReply, setSelectedReply] = useState<string | null>(null);

  useEffect(() => {
    setSelectedReply(null);
  }, [npcId]);

  if (!npcId) return null;
  const profile = NPC_PROFILES[npcId];

  const handleAction = (action: NpcAction) => {
    setSelectedReply(pick(action.replyAr, action.replyFr));
    if (action.completeMissionId) {
      onCompleteMission(action.completeMissionId);
    }
    if (action.toggleGate) {
      onToggleGate();
    }
    if (action.enterRoom) {
      onEnterRoom(action.enterRoom);
      onClose();
    } else if (action.navigateTo) {
      onNavigate(action.navigateTo);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={pick(profile.nameAr, profile.nameFr)}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-[#0f223d] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/20 text-sm font-bold text-white"
              style={{ backgroundColor: profile.coatColor }}
            >
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-snug">
                {pick(profile.nameAr, profile.nameFr)}
              </h3>
              <p className="text-xs text-[#f0c254]">{pick(profile.roleAr, profile.roleFr)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label={pick('إغلاق', 'Fermer')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Dialogue message */}
        <div className="space-y-4 p-5">
          <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-800">
            {selectedReply ?? pick(profile.greetingAr, profile.greetingFr)}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500">
              {pick('اختر إجراءً أو ردًا:', 'Choisir une action :')}
            </p>
            {profile.actions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => handleAction(action)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-start text-sm font-medium text-slate-800 hover:border-[#1f4478] hover:bg-slate-50 hover:text-[#0f223d]"
              >
                <span>{pick(action.labelAr, action.labelFr)}</span>
                {action.enterRoom ? (
                  <DoorOpen className="h-4 w-4 shrink-0 text-[#1f4478]" />
                ) : action.toggleGate ? (
                  <KeyRound className="h-4 w-4 shrink-0 text-[#c8962e]" />
                ) : (
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500" />
                )}
              </button>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              {pick('إنهاء الحوار', 'Fermer la discussion')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
