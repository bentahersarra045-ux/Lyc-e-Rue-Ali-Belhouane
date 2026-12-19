import { useEffect, useRef, useState } from 'react';
import {
  Box,
  DoorClosed,
  DoorOpen,
  LogOut,
  MessageSquare,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { NpcId, RoomInteriorId } from '../types/school';
import { NPC_PROFILES, ROOM_INTERIOR_META, ROOM_PORTALS } from '../data/worldData';
import { useI18n } from '../i18n/translations';

interface SchoolScene2DProps {
  className?: string;
  gateOpen?: boolean;
  onToggleGate?: () => void;
  showAssembly?: boolean;
  activeRoom?: RoomInteriorId | null;
  onEnterRoom?: (roomId: RoomInteriorId) => void;
  onExitRoom?: () => void;
  onSelectNpc?: (npcId: NpcId) => void;
  interactiveWorld?: boolean;
  statusLine?: string;
  fallbackReason?: string | null;
  onSwitchTo3D?: () => void;
}

interface NearbyPrompt {
  key: string;
  kind: 'npc' | 'portal' | 'exit';
  labelAr: string;
  labelFr: string;
  npcId?: NpcId;
  portalId?: RoomInteriorId;
}

interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  isGate?: boolean;
}

const EXTERIOR_COLLIDERS: Collider[] = [
  { minX: -21.2, maxX: 21.2, minZ: -9.8, maxZ: 0.9 },
  { minX: -21.2, maxX: -13.3, minZ: -2.0, maxZ: 16.8 },
  { minX: 13.3, maxX: 21.2, minZ: -2.0, maxZ: 16.8 },
  { minX: -11.0, maxX: -3.4, minZ: 6.2, maxZ: 10.6 },
  { minX: 3.4, maxX: 11.0, minZ: 6.2, maxZ: 10.6 },
  { minX: -8.9, maxX: -5.1, minZ: 14.1, maxZ: 17.9 },
  { minX: 5.1, maxX: 8.9, minZ: 14.1, maxZ: 17.9 },
  { minX: -1.0, maxX: 1.0, minZ: 5.2, maxZ: 7.2 },
  { minX: 5.2, maxX: 8.4, minZ: 19.8, maxZ: 22.6 },
  { minX: -27.5, maxX: -2.9, minZ: 23.4, maxZ: 24.7 },
  { minX: 2.9, maxX: 27.5, minZ: 23.4, maxZ: 24.7 },
  { minX: -3.0, maxX: 3.0, minZ: 23.5, maxZ: 24.6, isGate: true },
];

const RECT_BEDS = [
  { x: -10.8, z: 6.4, w: 7.2, d: 4.0 },
  { x: 3.6, z: 6.4, w: 7.2, d: 4.0 },
];

const ROUND_PLANTERS = [
  { x: -7.0, z: 16.0, r: 1.85 },
  { x: 7.0, z: 16.0, r: 1.85 },
];

const FICUS_TREES = [
  { x: -9.0, z: 8.4, r: 1.85, openBowl: false },
  { x: -5.4, z: 8.4, r: 1.85, openBowl: false },
  { x: 5.4, z: 8.4, r: 1.85, openBowl: false },
  { x: 9.0, z: 8.4, r: 1.85, openBowl: false },
  { x: -7.0, z: 16.0, r: 2.15, openBowl: true },
  { x: 7.0, z: 16.0, r: 2.15, openBowl: true },
];

const AMBIENT_SPOTS: [number, number, string][] = [
  [11.8, 7.6, '#1f2937'],
  [12.3, 8.3, '#374151'],
  [9.8, 2.2, '#1e293b'],
  [9.0, 2.1, '#6b2137'],
  [8.2, 2.3, '#e5e7eb'],
  [-5.8, 2.1, '#111827'],
  [-8.8, 2.2, '#334155'],
  [-10.2, 15.6, '#1f2937'],
  [9.6, 15.4, '#374151'],
  [3.8, 12.6, '#1e293b'],
  [-3.9, 12.2, '#111827'],
  [-11.8, 8.4, '#334155'],
];

const ROOM_NPC_POS = { x: 0, z: -2.4 };
const ROOM_EXIT_POS = { x: 0, z: 4.1 };
const ROOM_BOUNDS = { minX: -5.2, maxX: 5.2, minZ: -3.9, maxZ: 4.4 };

function collidesExterior(nx: number, nz: number, isGateOpen: boolean): boolean {
  if (nx < -25.8 || nx > 25.8 || nz < -10.5 || nz > 29.8) return true;
  const r = 0.5;
  for (let i = 0; i < EXTERIOR_COLLIDERS.length; i++) {
    const c = EXTERIOR_COLLIDERS[i];
    if (c.isGate && isGateOpen) continue;
    if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) {
      return true;
    }
  }
  return false;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function SchoolScene2D({
  className = 'h-[500px] w-full',
  gateOpen = false,
  onToggleGate,
  showAssembly = false,
  activeRoom = null,
  onEnterRoom,
  onExitRoom,
  onSelectNpc,
  interactiveWorld = true,
  statusLine,
  fallbackReason,
  onSwitchTo3D,
}: SchoolScene2DProps) {
  const { lang, pick } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [nearbyPrompt, setNearbyPrompt] = useState<NearbyPrompt | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const nearbyKeyRef = useRef('');
  const nearbyPromptRef = useRef<NearbyPrompt | null>(null);
  const walkTargetRef = useRef<{ x: number; z: number } | null>(null);
  const viewRef = useRef({ scale: 18, ox: 0, oy: 0 });

  const playerRef = useRef({
    x: 0,
    z: 19.4,
    savedX: 0,
    savedZ: 19.4,
  });

  const stateRef = useRef({
    lang,
    gateOpen,
    showAssembly,
    activeRoom,
    interactiveWorld,
    onEnterRoom,
    onExitRoom,
    onSelectNpc,
  });
  stateRef.current = {
    lang,
    gateOpen,
    showAssembly,
    activeRoom,
    interactiveWorld,
    onEnterRoom,
    onExitRoom,
    onSelectNpc,
  };

  useEffect(() => {
    const p = playerRef.current;
    walkTargetRef.current = null;
    if (activeRoom) {
      p.x = 0;
      p.z = 2.0;
    } else {
      p.x = p.savedX;
      p.z = Math.max(2.0, Math.min(26.0, p.savedZ));
    }
    nearbyKeyRef.current = '';
    nearbyPromptRef.current = null;
    setNearbyPrompt(null);
  }, [activeRoom]);

  const activatePrompt = (prompt: NearbyPrompt | null) => {
    if (!prompt) return;
    const p = playerRef.current;
    if (prompt.kind === 'npc' && prompt.npcId) {
      stateRef.current.onSelectNpc?.(prompt.npcId);
    } else if (prompt.kind === 'portal' && prompt.portalId) {
      p.savedX = p.x;
      p.savedZ = p.z;
      stateRef.current.onEnterRoom?.(prompt.portalId);
    } else if (prompt.kind === 'exit') {
      stateRef.current.onExitRoom?.();
    }
  };

  useEffect(() => {
    if (!interactiveWorld) return;
    const isTyping = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const t = el.tagName;
      return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.code === 'KeyE' && nearbyPromptRef.current) {
        e.preventDefault();
        activatePrompt(nearbyPromptRef.current);
        return;
      }
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        keysRef.current.add(e.code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    const onBlur = () => {
      keysRef.current.clear();
      joyVecRef.current = { x: 0, y: 0 };
      setJoyKnob({ x: 0, y: 0 });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [interactiveWorld]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let cssW = Math.max(wrap.clientWidth, 300);
    let cssH = Math.max(wrap.clientHeight, 260);

    const resize = () => {
      cssW = Math.max(wrap.clientWidth, 300);
      cssH = Math.max(wrap.clientHeight, 260);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const drawLabel = (text: string, sx: number, sy: number, border = '#cbd5e1', bg = 'rgba(11,25,44,0.88)') => {
      const compact = cssW < 520;
      ctx.font = compact
        ? '700 9.5px "Cairo", "IBM Plex Sans Arabic", sans-serif'
        : '700 11px "Cairo", "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = stateRef.current.lang === 'ar' ? 'rtl' : 'ltr';
      const tw = ctx.measureText(text).width;
      const pw = tw + (compact ? 8 : 12);
      const ph = compact ? 16 : 20;
      const cx = Math.max(pw / 2 + 4, Math.min(cssW - pw / 2 - 4, sx));
      drawRoundedRect(ctx, cx - pw / 2, sy - ph / 2, pw, ph, 4);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(text, cx, sy + 0.5);
    };

    const drawExterior = () => {
      const st = stateRef.current;
      const p = playerRef.current;

      // Fit full courtyard width & reserve clean header space at top on narrow phones
      const compact = cssW < 520;
      const baseScale = Math.min(cssW / 44, cssH / 38);
      const scale = compact ? Math.max(cssW / 32, 10.6) : Math.max(baseScale, 13.5);
      const followX = compact ? Math.max(-5, Math.min(5, p.x * 0.28)) : 0;
      const followZ = compact ? 9.8 : 11.4;
      const topReserve = compact ? 30 : 20;
      const ox = cssW / 2 - followX * scale;
      const oy = (cssH + topReserve) / 2 - followZ * scale;
      viewRef.current = { scale, ox, oy };

      const toX = (wx: number) => ox + wx * scale;
      const toY = (wz: number) => oy + wz * scale;

      // Surrounding dry grass
      ctx.fillStyle = '#8b9b70';
      ctx.fillRect(0, 0, cssW, cssH);

      // Street (Avenue Ali Belhouane)
      ctx.fillStyle = '#474e57';
      ctx.fillRect(0, toY(27.0), cssW, cssH - toY(27.0) + 100);
      ctx.fillStyle = '#e5e2da';
      for (let i = -3; i <= 3; i++) {
        ctx.fillRect(toX(i * 1.15 - 0.25), toY(28.0), 0.5 * scale, 2.2 * scale);
      }

      // Courtyard pinkish-beige concrete slab
      ctx.fillStyle = '#c8beb6';
      ctx.fillRect(toX(-26), toY(-10), 52 * scale, 34 * scale);

      // Pale concrete expansion grid bands
      ctx.fillStyle = 'rgba(230,224,218,0.72)';
      [-13.5, -2.2, 2.2, 13.5].forEach((gx) => {
        ctx.fillRect(toX(gx - 0.22), toY(0.8), 0.44 * scale, 23.2 * scale);
      });
      [4.5, 11.8, 19.2].forEach((gz) => {
        ctx.fillRect(toX(-14), toY(gz - 0.2), 28 * scale, 0.4 * scale);
      });

      // East mini sports court
      ctx.fillStyle = '#7e8891';
      ctx.fillRect(toX(14.9), toY(17.8), 7.8 * scale, 4.8 * scale);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(toX(15.2), toY(18.1), 7.2 * scale, 4.2 * scale);

      // Covered central arcade walkway
      ctx.fillStyle = '#d4d8dd';
      ctx.fillRect(toX(-13.6), toY(0.5), 11.2 * scale, 2.6 * scale);
      ctx.fillRect(toX(2.4), toY(0.5), 11.2 * scale, 2.6 * scale);

      // U-shaped modernist school building roof
      ctx.fillStyle = '#cfd5dc';
      ctx.fillRect(toX(-21), toY(-9.5), 42 * scale, 10.0 * scale);
      ctx.fillRect(toX(-21), toY(-1.5), 7.4 * scale, 18.0 * scale);
      ctx.fillRect(toX(13.6), toY(-1.5), 7.4 * scale, 18.0 * scale);
      ctx.strokeStyle = '#8b95a1';
      ctx.lineWidth = 2;
      ctx.strokeRect(toX(-21), toY(-9.5), 42 * scale, 10.0 * scale);
      ctx.strokeRect(toX(-21), toY(0.5), 7.4 * scale, 16.0 * scale);
      ctx.strokeRect(toX(13.6), toY(0.5), 7.4 * scale, 16.0 * scale);

      // Ochre mural accent bar on east wing inner edge
      ctx.fillStyle = '#d6a43c';
      ctx.fillRect(toX(13.6), toY(6.0), 0.7 * scale, 7.0 * scale);

      // Building roof title
      drawLabel(
        st.lang === 'ar' ? 'المبنى الرئيسي · المكتبة (ط2)' : 'Bâtiment principal · Biblio (2e)',
        toX(0),
        toY(-4.5),
        '#94a3b8',
        'rgba(15,34,61,0.92)'
      );
      if (!compact) {
        drawLabel(
          st.lang === 'ar' ? 'الجناح الغربي' : 'Aile ouest',
          toX(-17.3),
          toY(8.5),
          '#94a3b8',
          'rgba(30,41,59,0.85)'
        );
        drawLabel(
          st.lang === 'ar' ? 'الجناح الشرقي' : 'Aile est',
          toX(17.3),
          toY(8.5),
          '#d6a43c',
          'rgba(30,41,59,0.85)'
        );
      }

      // Two rectangular recessed soil beds
      RECT_BEDS.forEach((b) => {
        ctx.fillStyle = '#8a8061';
        ctx.fillRect(toX(b.x), toY(b.z), b.w * scale, b.d * scale);
        ctx.strokeStyle = '#d8dce0';
        ctx.lineWidth = Math.max(2, 0.25 * scale);
        ctx.strokeRect(toX(b.x), toY(b.z), b.w * scale, b.d * scale);
      });

      // Two circular white concrete ring-bench planters
      ROUND_PLANTERS.forEach((rp) => {
        ctx.beginPath();
        ctx.arc(toX(rp.x), toY(rp.z), rp.r * scale, 0, Math.PI * 2);
        ctx.fillStyle = '#8a8061';
        ctx.fill();
        ctx.lineWidth = Math.max(3, 0.42 * scale);
        ctx.strokeStyle = '#e2e6ea';
        ctx.stroke();
      });

      // Pruned green ficus trees
      FICUS_TREES.forEach((t) => {
        const tx = toX(t.x);
        const ty = toY(t.z);
        const tr = t.r * scale;
        ctx.beginPath();
        ctx.arc(tx, ty + 2, tr * 1.02, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15,23,42,0.18)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fillStyle = '#4c6d31';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(tx - tr * 0.14, ty - tr * 0.14, tr * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = '#62883f';
        ctx.fill();
        if (t.openBowl) {
          ctx.beginPath();
          ctx.arc(tx, ty, tr * 0.36, 0, Math.PI * 2);
          ctx.fillStyle = '#8a8061';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(tx, ty, tr * 0.14, 0, Math.PI * 2);
          ctx.fillStyle = '#f1f5f9';
          ctx.fill();
        }
      });

      // Front perimeter wall & guardhouse
      ctx.fillStyle = '#f1f4f6';
      ctx.fillRect(toX(-26), toY(23.7), 23.0 * scale, 0.7 * scale);
      ctx.fillRect(toX(3.0), toY(23.7), 23.0 * scale, 0.7 * scale);
      ctx.fillStyle = '#1b5399';
      ctx.fillRect(toX(-26), toY(24.0), 23.0 * scale, 0.25 * scale);
      ctx.fillRect(toX(3.0), toY(24.0), 23.0 * scale, 0.25 * scale);

      // Guardhouse
      ctx.fillStyle = '#dfe4e8';
      ctx.fillRect(toX(5.3), toY(20.0), 3.0 * scale, 2.5 * scale);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(toX(5.3), toY(20.0), 3.0 * scale, 2.5 * scale);

      // Double blue metal entrance gate
      ctx.strokeStyle = '#164d94';
      ctx.lineWidth = Math.max(3, 0.32 * scale);
      ctx.beginPath();
      if (st.gateOpen) {
        ctx.moveTo(toX(-3.0), toY(24.0));
        ctx.lineTo(toX(-3.0), toY(21.2));
        ctx.moveTo(toX(3.0), toY(24.0));
        ctx.lineTo(toX(3.0), toY(21.2));
      } else {
        ctx.moveTo(toX(-3.0), toY(24.0));
        ctx.lineTo(toX(3.0), toY(24.0));
      }
      ctx.stroke();

      // Flagpole + waving Tunisian flag
      ctx.beginPath();
      ctx.arc(toX(0), toY(6.2), 0.95 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const wave = Math.sin(elapsed * 4) * 3;
      const fx = toX(0);
      const fy = toY(6.2);
      const fw = 2.4 * scale;
      const fh = 1.5 * scale;
      ctx.fillStyle = '#e70013';
      ctx.fillRect(fx, fy - fh / 2 + wave * 0.2, fw, fh);
      ctx.beginPath();
      ctx.arc(fx + fw * 0.5, fy + wave * 0.2, fh * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + fw * 0.52, fy + wave * 0.2, fh * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#e70013';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx, fy, 0.2 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#c8962e';
      ctx.fill();

      // Assembly formation during ceremony
      if (st.showAssembly) {
        ctx.fillStyle = '#0f223d';
        for (let row = 0; row < 4; row++) {
          for (let col = -4; col <= 4; col++) {
            if (col === 0 && row < 2) continue;
            ctx.beginPath();
            ctx.arc(toX(col * 0.8), toY(11.8 + row * 0.9), 0.26 * scale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Ambient students
      AMBIENT_SPOTS.forEach(([ax, az, col]) => {
        ctx.beginPath();
        ctx.arc(toX(ax), toY(az), 0.34 * scale, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      });

      // Interactive room portals (gold rings) — sort by X so compact north labels alternate cleanly
      const sortedPortals = [...ROOM_PORTALS].sort((a, b) => a.pos[0] - b.pos[0]);
      let northIdx = 0;
      sortedPortals.forEach((portal) => {
        const px = toX(portal.pos[0]);
        const py = toY(portal.pos[2]);
        ctx.beginPath();
        ctx.arc(px, py, 0.9 * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(212,162,52,0.28)';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#c8962e';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, 0.42 * scale, 0, Math.PI * 2);
        ctx.fillStyle = '#0f223d';
        ctx.fill();
        const rawLabel = st.lang === 'ar' ? portal.labelAr : portal.labelFr;
        const label = compact
          ? rawLabel
              .replace(/\s*\([^)]*\)/g, '')
              .replace('مخبر الإعلامية', 'الإعلامية')
              .replace('مخابر العلوم', 'العلوم')
              .replace('العلوم والفيزياء', 'العلوم')
              .replace('قاعة تدريس', 'قاعة')
          : rawLabel;
        const isNorth = portal.pos[2] < 4;
        const lift = compact && isNorth ? (northIdx++ % 2 === 0 ? 1.5 : 3.2) : 1.3;
        drawLabel(label, px, py - lift * scale, '#f0c254', 'rgba(15,34,61,0.92)');
      });

      // 6 interactive NPCs
      (Object.keys(NPC_PROFILES) as NpcId[]).forEach((id) => {
        const npc = NPC_PROFILES[id];
        const nx = toX(npc.exteriorPos[0]);
        const ny = toY(npc.exteriorPos[2]);
        ctx.beginPath();
        ctx.arc(nx, ny, 0.56 * scale, 0, Math.PI * 2);
        ctx.fillStyle = npc.coatColor;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        const fullName = st.lang === 'ar' ? npc.nameAr : npc.nameFr;
        const label = compact ? fullName.replace(/^السيد\s+|^السيدة\s+/, '') : fullName;
        const xNudge = compact && id === 'director' ? -16 : compact && id === 'librarian' ? 16 : 0;
        drawLabel(label, nx + xNudge, ny + 1.35 * scale, '#93c5fd', 'rgba(11,25,44,0.9)');
      });

      // Walk-to-tap indicator
      if (walkTargetRef.current && st.interactiveWorld) {
        const wt = walkTargetRef.current;
        const pulse = 0.5 + 0.12 * Math.sin(elapsed * 8);
        ctx.beginPath();
        ctx.arc(toX(wt.x), toY(wt.z), pulse * scale, 0, Math.PI * 2);
        ctx.strokeStyle = '#f0c254';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Player avatar (amber/navy marker)
      if (st.interactiveWorld) {
        const px = toX(p.x);
        const py = toY(p.z);
        ctx.beginPath();
        ctx.arc(px, py, 0.72 * scale, 0, Math.PI * 2);
        ctx.fillStyle = '#d97706';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        drawLabel(st.lang === 'ar' ? 'أنت' : 'Vous', px, py - 1.2 * scale, '#f0c254', '#0f223d');
      }
    };

    const drawInterior = (roomId: RoomInteriorId) => {
      const st = stateRef.current;
      const p = playerRef.current;
      const meta = ROOM_INTERIOR_META[roomId];
      const scale = Math.min(cssW / 14, cssH / 12);
      const ox = cssW / 2;
      const oy = cssH / 2 - 0.1 * scale;
      viewRef.current = { scale, ox, oy };
      const toX = (wx: number) => ox + wx * scale;
      const toY = (wz: number) => oy + wz * scale;

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, cssW, cssH);

      // Room floor
      ctx.fillStyle = roomId === 'library' ? '#e7dfd3' : '#e5eaf0';
      ctx.fillRect(toX(-5.8), toY(-4.6), 11.6 * scale, 9.6 * scale);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      ctx.strokeRect(toX(-5.8), toY(-4.6), 11.6 * scale, 9.6 * scale);

      // Blackboard / main focal wall
      ctx.fillStyle = roomId === 'director_office' ? '#0f223d' : '#1e4a35';
      ctx.fillRect(toX(-3.2), toY(-4.5), 6.4 * scale, 0.35 * scale);

      // Furniture layout
      ctx.fillStyle = roomId === 'computer_lab' || roomId === 'science_lab' || roomId === 'physics_lab'
        ? '#cbd5e1'
        : '#9a6b3f';
      if (roomId === 'director_office' || roomId === 'supervisors_office') {
        ctx.fillRect(toX(-1.8), toY(-1.8), 3.6 * scale, 1.1 * scale);
        ctx.fillRect(toX(-5.0), toY(-3.8), 1.0 * scale, 5.2 * scale);
        ctx.fillRect(toX(4.0), toY(-3.8), 1.0 * scale, 5.2 * scale);
      } else if (roomId === 'library') {
        [-4.2, 4.2].forEach((bx) => {
          ctx.fillRect(toX(bx - 0.6), toY(-3.8), 1.2 * scale, 6.8 * scale);
        });
        ctx.fillRect(toX(-1.8), toY(-1.2), 3.6 * scale, 1.4 * scale);
        ctx.fillRect(toX(-1.8), toY(1.0), 3.6 * scale, 1.4 * scale);
      } else {
        for (let r = 0; r < 3; r++) {
          for (let c = -1; c <= 1; c++) {
            if (c === 0) continue;
            ctx.fillRect(toX(c * 2.3 - 1.1), toY(-1.4 + r * 1.65), 2.2 * scale, 0.75 * scale);
          }
        }
      }

      // Exit mat
      ctx.fillStyle = '#c8962e';
      ctx.fillRect(toX(-1.2), toY(4.45), 2.4 * scale, 0.5 * scale);
      drawLabel(st.lang === 'ar' ? 'خروج للساحة' : 'Sortir', toX(0), toY(3.9), '#f0c254', '#0f223d');

      // Resident NPC
      if (meta.npcInside) {
        const npc = NPC_PROFILES[meta.npcInside];
        const nx = toX(ROOM_NPC_POS.x);
        const ny = toY(ROOM_NPC_POS.z);
        ctx.beginPath();
        ctx.arc(nx, ny, 0.55 * scale, 0, Math.PI * 2);
        ctx.fillStyle = npc.coatColor;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        drawLabel(st.lang === 'ar' ? npc.nameAr : npc.nameFr, nx, ny - 0.9 * scale, '#93c5fd', '#0f223d');
      }

      // Player
      if (st.interactiveWorld) {
        ctx.beginPath();
        ctx.arc(toX(p.x), toY(p.z), 0.56 * scale, 0, Math.PI * 2);
        ctx.fillStyle = '#d97706';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      elapsed += dt;

      const st = stateRef.current;
      const p = playerRef.current;

      if (st.interactiveWorld) {
        const keys = keysRef.current;
        let dx = joyVecRef.current.x;
        let dz = joyVecRef.current.y;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) dz -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) dz += 1;

        if (Math.hypot(dx, dz) > 0.08) {
          walkTargetRef.current = null;
        } else if (walkTargetRef.current) {
          const tx = walkTargetRef.current.x - p.x;
          const tz = walkTargetRef.current.z - p.z;
          const dist = Math.hypot(tx, tz);
          if (dist < 0.35) {
            walkTargetRef.current = null;
          } else {
            dx = tx / dist;
            dz = tz / dist;
          }
        }

        const len = Math.hypot(dx, dz);
        if (len > 0.08) {
          const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
          const speed = (st.activeRoom ? 4.2 : 7.0) * (sprint ? 1.45 : 1);
          const vx = (dx / Math.max(1, len)) * speed * dt;
          const vz = (dz / Math.max(1, len)) * speed * dt;
          if (st.activeRoom) {
            p.x = Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, p.x + vx));
            p.z = Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, p.z + vz));
          } else {
            if (!collidesExterior(p.x + vx, p.z, st.gateOpen)) p.x += vx;
            if (!collidesExterior(p.x, p.z + vz, st.gateOpen)) p.z += vz;
          }
        }

        // Proximity prompts
        let best: NearbyPrompt | null = null;
        let bestDist = Infinity;
        if (st.activeRoom) {
          const meta = ROOM_INTERIOR_META[st.activeRoom];
          if (meta.npcInside) {
            const d = Math.hypot(p.x - ROOM_NPC_POS.x, p.z - ROOM_NPC_POS.z);
            if (d < 2.6 && d < bestDist) {
              bestDist = d;
              const prof = NPC_PROFILES[meta.npcInside];
              best = {
                key: `npc:${meta.npcInside}`,
                kind: 'npc',
                npcId: meta.npcInside,
                labelAr: `التحدث مع ${prof.nameAr}`,
                labelFr: `Parler à ${prof.nameFr}`,
              };
            }
          }
          const de = Math.hypot(p.x - ROOM_EXIT_POS.x, p.z - ROOM_EXIT_POS.z);
          if (de < 2.0 && de < bestDist) {
            best = {
              key: 'exit',
              kind: 'exit',
              labelAr: 'خروج إلى الساحة',
              labelFr: 'Sortir vers la cour',
            };
          }
        } else {
          (Object.keys(NPC_PROFILES) as NpcId[]).forEach((id) => {
            const n = NPC_PROFILES[id];
            const d = Math.hypot(p.x - n.exteriorPos[0], p.z - n.exteriorPos[2]);
            if (d < 2.8 && d < bestDist) {
              bestDist = d;
              best = {
                key: `npc:${id}`,
                kind: 'npc',
                npcId: id,
                labelAr: `التحدث مع ${n.nameAr}`,
                labelFr: `Parler à ${n.nameFr}`,
              };
            }
          });
          ROOM_PORTALS.forEach((pt) => {
            const d = Math.hypot(p.x - pt.pos[0], p.z - pt.pos[2]);
            if (d < 2.4 && d < bestDist) {
              bestDist = d;
              best = {
                key: `portal:${pt.id}`,
                kind: 'portal',
                portalId: pt.id,
                labelAr: `دخول ${pt.labelAr}`,
                labelFr: `Entrer : ${pt.labelFr}`,
              };
            }
          });
        }
        const nextKey = best?.key ?? '';
        if (nextKey !== nearbyKeyRef.current) {
          nearbyKeyRef.current = nextKey;
          nearbyPromptRef.current = best;
          setNearbyPrompt(best);
        }
      }

      if (st.activeRoom) {
        drawInterior(st.activeRoom);
      } else {
        drawExterior();
      }

      rafId = requestAnimationFrame(tick);
    };

    tick();
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    if (!st.interactiveWorld) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { scale, ox, oy } = viewRef.current;
    const wx = (sx - ox) / scale;
    const wz = (sy - oy) / scale;

    if (st.activeRoom) {
      const meta = ROOM_INTERIOR_META[st.activeRoom];
      if (meta.npcInside && Math.hypot(wx - ROOM_NPC_POS.x, wz - ROOM_NPC_POS.z) < 1.35) {
        st.onSelectNpc?.(meta.npcInside);
        return;
      }
      if (Math.hypot(wx - ROOM_EXIT_POS.x, wz - ROOM_EXIT_POS.z) < 1.6) {
        st.onExitRoom?.();
        return;
      }
      walkTargetRef.current = {
        x: Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, wx)),
        z: Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, wz)),
      };
      return;
    }

    // Direct tap on an NPC or room portal
    for (const id of Object.keys(NPC_PROFILES) as NpcId[]) {
      const n = NPC_PROFILES[id];
      if (Math.hypot(wx - n.exteriorPos[0], wz - n.exteriorPos[2]) < 1.45) {
        st.onSelectNpc?.(id);
        return;
      }
    }
    for (const pt of ROOM_PORTALS) {
      if (Math.hypot(wx - pt.pos[0], wz - pt.pos[2]) < 1.55) {
        playerRef.current.savedX = playerRef.current.x;
        playerRef.current.savedZ = playerRef.current.z;
        st.onEnterRoom?.(pt.id);
        return;
      }
    }

    walkTargetRef.current = { x: wx, z: wz };
  };

  const updateJoy = (cx: number, cy: number) => {
    const maxR = 32;
    const dx = cx - joyCenterRef.current.x;
    const dy = cy - joyCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 1 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 1 ? Math.sin(angle) * clamped : 0;
    joyVecRef.current = { x: kx / maxR, y: ky / maxR };
    setJoyKnob({ x: kx, y: ky });
  };

  const roomMeta = activeRoom ? ROOM_INTERIOR_META[activeRoom] : null;

  return (
    <div
      ref={wrapRef}
      className={`relative overflow-hidden rounded-xl border border-slate-200 bg-[#0b192c] ${className}`}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasTap}
        className="block h-full w-full cursor-pointer touch-none select-none"
        aria-label={pick(
          'خريطة تفاعلية لمعهد شارع علي بالهوان بنابل',
          'Carte interactive du Lycée Rue Ali Belhouane – Nabeul'
        )}
      />

      {/* Top overlay: compact single-row bar on mobile */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex items-center justify-between gap-2">
        {roomMeta ? (
          <div className="pointer-events-auto min-w-0 truncate rounded-lg border border-white/15 bg-[#0b192c]/92 px-3 py-1.5 text-white shadow">
            <p className="truncate text-xs font-bold sm:text-sm">{pick(roomMeta.titleAr, roomMeta.titleFr)}</p>
            <p className="hidden text-[11px] text-slate-300 sm:block">{pick(roomMeta.floorAr, roomMeta.floorFr)}</p>
          </div>
        ) : (
          <div className="pointer-events-auto min-w-0 truncate rounded-lg border border-white/15 bg-[#0b192c]/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 shadow">
            <span className="sm:hidden">
              {fallbackReason
                ? pick('وضع 2D تلقائي · انقر للمشي', 'Mode 2D auto · touchez')
                : pick('انقر للمشي أو التفاعل', 'Touchez pour marcher')}
            </span>
            <span className="hidden sm:inline">
              {fallbackReason
                ? pick(
                    'تم تشغيل الوضع الخفيف (2D) تلقائيًا ليعمل بسلاسة — انقر على أي مكان للمشي.',
                    'Mode léger 2D activé automatiquement — touchez pour vous déplacer.'
                  )
                : pick(
                    'الوضع الخفيف (2D) — انقر على الساحة للمشي أو على الشخصيات والقاعات للتفاعل.',
                    'Mode léger 2D — touchez la cour pour marcher ou interagir.'
                  )}
            </span>
          </div>
        )}

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {roomMeta && onExitRoom && (
            <button
              type="button"
              onClick={onExitRoom}
              className="inline-flex items-center gap-1 rounded-lg bg-[#c8962e] px-2.5 py-1.5 text-xs font-bold text-[#0b192c] shadow hover:bg-[#d8a73e] whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              {pick('الساحة', 'Cour')}
            </button>
          )}
          {!roomMeta && onToggleGate && (
            <button
              type="button"
              onClick={onToggleGate}
              aria-label={gateOpen ? pick('إغلاق البوابة', 'Fermer le portail') : pick('فتح البوابة', 'Ouvrir le portail')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0b192c]/90 px-2.5 py-1.5 text-xs font-semibold text-white shadow hover:bg-[#163158] whitespace-nowrap"
            >
              {gateOpen ? (
                <>
                  <DoorClosed className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">{pick('إغلاق البوابة', 'Fermer')}</span>
                </>
              ) : (
                <>
                  <DoorOpen className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden sm:inline">{pick('فتح البوابة', 'Ouvrir')}</span>
                </>
              )}
            </button>
          )}
          {onSwitchTo3D && (
            <button
              type="button"
              onClick={onSwitchTo3D}
              className="inline-flex items-center gap-1 rounded-lg border border-[#f0c254]/50 bg-[#0b192c]/92 px-2.5 py-1.5 text-[11px] font-bold text-[#f0c254] shadow hover:bg-[#163158] whitespace-nowrap sm:px-3 sm:text-xs"
            >
              <Box className="h-3.5 w-3.5" />
              <span className="sm:hidden">3D</span>
              <span className="hidden sm:inline">{pick('تشغيل 3D', 'Mode 3D')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Proximity prompt */}
      {nearbyPrompt && interactiveWorld && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-end pe-4 sm:justify-center sm:pe-0">
          <button
            type="button"
            onClick={() => activatePrompt(nearbyPrompt)}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#f0c254]/80 bg-[#0b192c]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl hover:bg-[#163158] whitespace-nowrap"
          >
            {nearbyPrompt.kind === 'npc' ? (
              <MessageSquare className="h-3.5 w-3.5 text-[#f0c254]" />
            ) : nearbyPrompt.kind === 'exit' ? (
              <LogOut className="h-3.5 w-3.5 text-[#f0c254]" />
            ) : (
              <DoorOpen className="h-3.5 w-3.5 text-[#f0c254]" />
            )}
            <span>{pick(nearbyPrompt.labelAr, nearbyPrompt.labelFr)}</span>
          </button>
        </div>
      )}

      {/* Virtual thumb joystick */}
      {interactiveWorld && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            joyPointerIdRef.current = e.pointerId;
            const rect = e.currentTarget.getBoundingClientRect();
            joyCenterRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
            updateJoy(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            updateJoy(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            joyPointerIdRef.current = null;
            joyVecRef.current = { x: 0, y: 0 };
            setJoyKnob({ x: 0, y: 0 });
          }}
          onPointerCancel={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            joyPointerIdRef.current = null;
            joyVecRef.current = { x: 0, y: 0 };
            setJoyKnob({ x: 0, y: 0 });
          }}
          aria-label={pick('عصا التحكم في الحركة', 'Joystick de déplacement')}
          className="absolute bottom-4 start-4 z-10 flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/30 bg-[#0b192c]/80 shadow-lg"
        >
          <ChevronUp className="pointer-events-none absolute top-1.5 h-3.5 w-3.5 text-white/50" />
          <ChevronDown className="pointer-events-none absolute bottom-1.5 h-3.5 w-3.5 text-white/50" />
          <ChevronLeft className="pointer-events-none absolute left-1.5 h-3.5 w-3.5 text-white/50" />
          <ChevronRight className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-white/50" />
          <div
            className="h-10 w-10 rounded-full bg-[#c8962e] shadow-md"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      )}

      {statusLine && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
          <p className="rounded-lg bg-[#0b192c]/90 px-3 py-1.5 text-xs font-medium text-[#f0c254] shadow">
            {statusLine}
          </p>
        </div>
      )}
    </div>
  );
}
