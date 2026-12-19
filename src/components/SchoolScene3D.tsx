import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Sun,
  Sunrise,
  DoorOpen,
  DoorClosed,
  Layers,
  Footprints,
  Orbit,
  LogOut,
  MessageSquare,
  RefreshCw,
  Loader2,
  Map as MapIcon,
} from 'lucide-react';
import type {
  BuildingZoneId,
  CameraPresetId,
  ControlMode,
  Language,
  LightingMode,
  NpcId,
  RoomInteriorId,
} from '../types/school';
import { buildSchoolScene, type SchoolSceneHandles } from '../three/buildSchoolScene';
import { buildExteriorWorldExtras, type ExteriorWorldExtras } from '../three/buildWorldExtras';
import { buildRoomInterior, type RoomInteriorHandle } from '../three/buildRoomInterior';
import { NPC_PROFILES, ROOM_INTERIOR_META, ROOM_PORTALS } from '../data/worldData';
import { useI18n } from '../i18n/translations';
import { SchoolScene2D } from './SchoolScene2D';

interface SchoolScene3DProps {
  className?: string;
  initialPreset?: CameraPresetId;
  activePreset?: CameraPresetId | null;
  onPresetConsumed?: () => void;
  gateOpen?: boolean;
  onToggleGate?: () => void;
  flagHeight?: number; // 0 (lowered) .. 1 (top of mast)
  showAssembly?: boolean;
  selectedZone?: BuildingZoneId | null;
  onSelectZone?: (zone: BuildingZoneId) => void;
  controlMode?: ControlMode;
  onControlModeChange?: (mode: ControlMode) => void;
  activeRoom?: RoomInteriorId | null;
  onEnterRoom?: (roomId: RoomInteriorId) => void;
  onExitRoom?: () => void;
  onSelectNpc?: (npcId: NpcId) => void;
  interactiveWorld?: boolean;
  showDock?: boolean;
  compact?: boolean;
  statusLine?: string;
  renderMode?: '3d' | '2d';
  onRenderModeChange?: (mode: '3d' | '2d') => void;
}

interface NearbyPrompt {
  key: string;
  kind: 'npc' | 'portal' | 'exit';
  labelAr: string;
  labelFr: string;
  npcId?: NpcId;
  portalId?: RoomInteriorId;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; labelAr: string; labelFr: string }
> = {
  overview: {
    pos: [-10.8, 10.6, 22.8],
    target: [1.8, 3.6, 5.2],
    labelAr: 'منظر عام',
    labelFr: 'Vue générale',
  },
  gate: {
    pos: [5.5, 4.4, 36.2],
    target: [0, 3.2, 24.0],
    labelAr: 'المدخل الرئيسي',
    labelFr: 'Portail',
  },
  flagpole: {
    pos: [7.8, 4.8, 15.8],
    target: [0, 5.2, 6.0],
    labelAr: 'الساحة والعلم',
    labelFr: 'Cour & drapeau',
  },
  teachers_room: {
    pos: [-1.5, 6.8, 17.5],
    target: [13.5, 4.6, 10.2],
    labelAr: 'قاعة الأساتذة',
    labelFr: 'Salle des profs',
  },
  library: {
    pos: [9.5, 10.6, 16.5],
    target: [0, 8.6, 1.0],
    labelAr: 'المكتبة',
    labelFr: 'Bibliothèque',
  },
  aerial: {
    pos: [0, 40, 34],
    target: [0, 1.5, 9],
    labelAr: 'منظر علوي',
    labelFr: 'Vue aérienne',
  },
};

const ZONE_TO_PRESET: Record<
  BuildingZoneId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  gate: CAMERA_PRESETS.gate,
  flagpole: CAMERA_PRESETS.flagpole,
  library: CAMERA_PRESETS.library,
  teachers_room: CAMERA_PRESETS.teachers_room,
  director_office: { pos: [0.5, 4.0, 11.2], target: [0, 2.2, 1.5] },
  supervisors_office: { pos: [-2.0, 5.0, 16.0], target: [-13.2, 2.4, 10.5] },
  ground: { pos: [11.5, 5.2, 20.5], target: [0, 2.1, 1.5] },
  first: { pos: [12.0, 8.2, 21.0], target: [0, 5.6, 1.0] },
  second: { pos: [12.0, 11.4, 21.0], target: [0, 9.0, 1.0] },
};

let cachedSoftwareGl: boolean | null = null;

function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

// Reusable scratch vectors (zero GC in render loop)
const _pointer = new THREE.Vector2();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _skyMorning = new THREE.Color('#c4d8e8');
const _skyNoon = new THREE.Color('#b5d0e4');
const _skyInterior = new THREE.Color('#dbe4ee');
const _sunMorning = new THREE.Color('#fff2da');
const _sunNoon = new THREE.Color('#fff7e8');
const _exteriorFog = new THREE.Fog('#c4d8e8', 85, 220);
const _camDesired = new THREE.Vector3();
const _lookDesired = new THREE.Vector3();

function shortestAngleDiff(a: number, b: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function SchoolScene3D({
  className = 'h-[540px] w-full',
  initialPreset = 'overview',
  activePreset = null,
  onPresetConsumed,
  gateOpen = false,
  onToggleGate,
  flagHeight = 1,
  showAssembly = false,
  onSelectZone,
  controlMode = 'orbit',
  onControlModeChange,
  activeRoom = null,
  onEnterRoom,
  onExitRoom,
  onSelectNpc,
  interactiveWorld = true,
  showDock = true,
  compact = false,
  statusLine,
  renderMode = '3d',
  onRenderModeChange,
}: SchoolScene3DProps) {
  const { lang, pick } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockOpen, setDockOpen] = useState(
    () => !compact && (typeof window === 'undefined' || window.innerWidth >= 768)
  );
  const [presetUi, setPresetUi] = useState<CameraPresetId>(initialPreset);
  const [lighting, setLighting] = useState<LightingMode>('morning');
  const [exploded, setExploded] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [autoFallback, setAutoFallback] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [nearbyPrompt, setNearbyPrompt] = useState<NearbyPrompt | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const onRenderModeChangeRef = useRef(onRenderModeChange);
  onRenderModeChangeRef.current = onRenderModeChange;
  const prevRenderModeRef = useRef(renderMode);
  const is2DActive = renderMode === '2d' || autoFallback !== null;

  // If the parent explicitly switches back from 2D to 3D, clear any previous auto-fallback
  useEffect(() => {
    if (renderMode === '3d' && prevRenderModeRef.current === '2d') {
      setAutoFallback(null);
      setWebglError(null);
      setContextLost(false);
    }
    prevRenderModeRef.current = renderMode;
  }, [renderMode]);

  // Input refs shared with animation loop
  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const nearbyKeyRef = useRef<string>('');
  const nearbyPromptRef = useRef<NearbyPrompt | null>(null);

  // Scene bridge refs so language/room effects can update live WebGL handles without remounting
  const extrasRef = useRef<ExteriorWorldExtras | null>(null);
  const interiorRef = useRef<RoomInteriorHandle | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const handlesRef = useRef<SchoolSceneHandles | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  // Player walk transform (in local loop, persisted across prop renders)
  const playerRef = useRef({
    x: 0,
    y: 0.14,
    z: 19.4,
    yaw: 0, // camera yaw: 0 looks toward -Z (into campus)
    facing: Math.PI, // avatar facing (+Z is local front of buildCharacterRig)
    walkPhase: 0,
    savedExteriorX: 0,
    savedExteriorZ: 19.4,
    snapCamera: true,
  });

  // Mutable state ref read inside animation loop
  const stateRef = useRef({
    lang: lang as Language,
    gateOpen,
    flagHeight,
    showAssembly,
    lighting: 'morning' as LightingMode,
    exploded: false,
    controlMode: controlMode as ControlMode,
    activeRoom: activeRoom as RoomInteriorId | null,
    interactiveWorld,
    onSelectZone,
    onEnterRoom,
    onExitRoom,
    onSelectNpc,
    transitionActive: false,
  });

  stateRef.current.lang = lang;
  stateRef.current.gateOpen = gateOpen;
  stateRef.current.flagHeight = flagHeight;
  stateRef.current.showAssembly = showAssembly;
  stateRef.current.lighting = lighting;
  stateRef.current.exploded = exploded;
  if (stateRef.current.controlMode !== 'walk' && controlMode === 'walk') {
    playerRef.current.snapCamera = true;
  }
  stateRef.current.controlMode = controlMode;
  stateRef.current.activeRoom = activeRoom;
  stateRef.current.interactiveWorld = interactiveWorld;
  stateRef.current.onSelectZone = onSelectZone;
  stateRef.current.onEnterRoom = onEnterRoom;
  stateRef.current.onExitRoom = onExitRoom;
  stateRef.current.onSelectNpc = onSelectNpc;

  const triggerCamera = (pos: [number, number, number], target: [number, number, number]) => {
    _targetPos.set(pos[0], pos[1], pos[2]);
    _targetLook.set(target[0], target[1], target[2]);
    stateRef.current.transitionActive = true;
  };

  useEffect(() => {
    if (!activePreset || activeRoom) return;
    const cfg = CAMERA_PRESETS[activePreset];
    if (cfg) {
      setPresetUi(activePreset);
      triggerCamera(cfg.pos, cfg.target);
    }
    onPresetConsumed?.();
  }, [activePreset, activeRoom, onPresetConsumed]);

  // Update floating sprite & plaque languages dynamically
  useEffect(() => {
    extrasRef.current?.updateLanguage(lang);
    interiorRef.current?.updateLanguage(lang);
  }, [lang]);

  // Swap between exterior campus and furnished room interior
  useEffect(() => {
    const scene = sceneRef.current;
    const handles = handlesRef.current;
    const controls = controlsRef.current;
    const camera = cameraRef.current;
    const extras = extrasRef.current;
    if (!scene || !handles || !controls || !camera) return;

    // Tear down any previous interior
    if (interiorRef.current) {
      scene.remove(interiorRef.current.group);
      interiorRef.current.dispose();
      interiorRef.current = null;
    }

    const p = playerRef.current;

    if (activeRoom) {
      // Save exterior spot to restore on exit
      if (handles.exteriorGroup.visible) {
        p.savedExteriorX = p.x;
        p.savedExteriorZ = p.z;
      }
      handles.exteriorGroup.visible = false;
      scene.fog = null;
      scene.background = _skyInterior;

      try {
        const roomHandle = buildRoomInterior(activeRoom, stateRef.current.lang);
        scene.add(roomHandle.group);
        interiorRef.current = roomHandle;
      } catch (err) {
        console.error('Failed to build room interior:', err);
        handles.exteriorGroup.visible = true;
        scene.background = handles.skyColor;
        scene.fog = _exteriorFog;
        stateRef.current.onExitRoom?.();
        return;
      }

      // Spawn player inside room facing the back wall (-Z), clear of the exit trigger
      p.x = 0;
      p.y = 0;
      p.z = 2.0;
      p.yaw = 0;
      p.facing = Math.PI;
      p.snapCamera = true;
      if (extras) {
        extras.playerRig.root.position.set(p.x, p.y, p.z);
        extras.playerRig.root.rotation.y = p.facing;
      }

      controls.minDistance = 1.8;
      controls.maxDistance = 4.6;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      controls.target.set(0, 1.45, -1.6);
      camera.position.set(0, 2.25, 4.6);
      stateRef.current.transitionActive = false;
      controls.update();

      document.fonts?.ready.then(() => {
        interiorRef.current?.updateLanguage(stateRef.current.lang);
      });
    } else {
      handles.exteriorGroup.visible = true;
      scene.background = handles.skyColor;
      scene.fog = _exteriorFog;

      p.x = p.savedExteriorX;
      p.y = 0.14;
      p.z = Math.max(2.0, Math.min(27.0, p.savedExteriorZ));
      if (Math.abs(p.x) < 1.55 && p.z > 4.6 && p.z < 7.7) {
        p.z = 4.2;
      }
      p.yaw = 0;
      p.facing = Math.PI;
      p.snapCamera = true;
      if (extras) {
        extras.playerRig.root.position.set(p.x, p.y, p.z);
        extras.playerRig.root.rotation.y = p.facing;
      }

      controls.minDistance = 6.5;
      controls.maxDistance = 82;
      controls.maxPolarAngle = Math.PI / 2 - 0.04;
      if (stateRef.current.controlMode === 'orbit') {
        const cfg = CAMERA_PRESETS[presetUi] ?? CAMERA_PRESETS.overview;
        camera.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        controls.target.set(cfg.target[0], cfg.target[1], cfg.target[2]);
        controls.update();
      }
    }

    nearbyKeyRef.current = '';
    nearbyPromptRef.current = null;
    setNearbyPrompt(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoom, retryKey]);

  // Execute active proximity interaction
  const activatePrompt = (prompt: NearbyPrompt | null) => {
    if (!prompt) return;
    if (prompt.kind === 'npc' && prompt.npcId) {
      stateRef.current.onSelectNpc?.(prompt.npcId);
    } else if (prompt.kind === 'portal' && prompt.portalId) {
      stateRef.current.onEnterRoom?.(prompt.portalId);
    } else if (prompt.kind === 'exit') {
      stateRef.current.onExitRoom?.();
    }
  };

  // Keyboard listener for Free-Roam walking and [E] interaction
  useEffect(() => {
    if (!interactiveWorld || is2DActive) return;
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const code = e.code;
      if (code === 'KeyE') {
        if (nearbyPromptRef.current) {
          e.preventDefault();
          activatePrompt(nearbyPromptRef.current);
        }
        return;
      }
      if (
        stateRef.current.controlMode === 'walk' &&
        (code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'KeyW' ||
          code === 'KeyA' ||
          code === 'KeyS' ||
          code === 'KeyD' ||
          code === 'ShiftLeft' ||
          code === 'ShiftRight')
      ) {
        if (code.startsWith('Arrow')) e.preventDefault();
        keysRef.current.add(code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      joyVecRef.current.x = 0;
      joyVecRef.current.y = 0;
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
  }, [interactiveWorld, is2DActive]);

  useEffect(() => {
    if (is2DActive) {
      setSceneReady(false);
      nearbyKeyRef.current = '';
      nearbyPromptRef.current = null;
      setNearbyPrompt(null);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    setWebglError(null);
    setContextLost(false);
    setSceneReady(false);

    let cancelled = false;
    let cleanupFn: (() => void) | null = null;

    const triggerFallback = (reason: string) => {
      if (cancelled) return;
      setSceneReady(false);
      setContextLost(false);
      setWebglError(null);
      setAutoFallback(reason);
      onRenderModeChangeRef.current?.('2d');
    };

    // Defer heavy WebGL setup by one animation frame so the loading UI paints immediately
    let watchdogTimer = 0;
    const initRaf = requestAnimationFrame(() => {
      if (cancelled || !container.isConnected) return;

      const isSoftwareGl = detectSoftwareGl();
      const isMobileDevice =
        typeof navigator !== 'undefined' &&
        /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

      // Auto-fallback to playable 2D mode if a budget phone GPU stalls on first frame
      watchdogTimer = window.setTimeout(() => {
        if (!cancelled) {
          triggerFallback('slow_device');
        }
      }, 7000);

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
      } catch {
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: false,
            powerPreference: 'low-power',
            failIfMajorPerformanceCaveat: false,
          });
        } catch {
          triggerFallback('webgl_unavailable');
          return;
        }
      }

    let envTarget: THREE.WebGLRenderTarget | null = null;
    let controls: OrbitControls | null = null;
    let handles: SchoolSceneHandles | null = null;
    let extras: ExteriorWorldExtras | null = null;
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let onControlStart: () => void;

    try {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.setPixelRatio(
        isSoftwareGl
          ? 1
          : Math.min(window.devicePixelRatio || 1, isMobileDevice ? 1.5 : 2)
      );
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const width = Math.max(Math.floor(container.clientWidth), 320);
      const height = Math.max(Math.floor(container.clientHeight), 240);
      renderer.setSize(width, height);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      sceneRef.current = scene;

      // Procedural RoomEnvironment reflection map on every device (non-fatal)
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envScene = new RoomEnvironment();
        envTarget = pmrem.fromScene(envScene, 0.04);
        scene.environment = envTarget.texture;
        scene.environmentIntensity = 0.45;
        envScene.dispose();
        pmrem.dispose();
      } catch {
        envTarget = null;
      }

      camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 280);
      const startCfg = CAMERA_PRESETS[initialPreset] ?? CAMERA_PRESETS.overview;
      camera.position.set(startCfg.pos[0], startCfg.pos[1], startCfg.pos[2]);
      cameraRef.current = camera;

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(startCfg.target[0], startCfg.target[1], startCfg.target[2]);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minDistance = 6.5;
      controls.maxDistance = 82;
      controls.maxPolarAngle = Math.PI / 2 - 0.04;
      controls.update();
      controlsRef.current = controls;

      onControlStart = () => {
        stateRef.current.transitionActive = false;
      };
      controls.addEventListener('start', onControlStart);

      handles = buildSchoolScene(scene, renderer.capabilities.getMaxAnisotropy());
      handlesRef.current = handles;
      scene.fog = _exteriorFog;

      // Mount NPCs, room portals, playground markings, and player avatar
      extras = buildExteriorWorldExtras(stateRef.current.lang);
      handles.exteriorGroup.add(extras.group);
      // Keep player avatar on root scene so it remains visible inside furnished room interiors
      scene.add(extras.playerRig.root);
      extras.group.visible = stateRef.current.interactiveWorld;
      extrasRef.current = extras;

      // If component mounted directly inside a room, build it immediately
      if (stateRef.current.activeRoom) {
        handles.exteriorGroup.visible = false;
        scene.fog = null;
        scene.background = _skyInterior;
        const roomHandle = buildRoomInterior(stateRef.current.activeRoom, stateRef.current.lang);
        scene.add(roomHandle.group);
        interiorRef.current = roomHandle;
        playerRef.current.x = 0;
        playerRef.current.y = 0;
        playerRef.current.z = 2.0;
        playerRef.current.yaw = 0;
        playerRef.current.facing = Math.PI;
        playerRef.current.snapCamera = true;
        extras.playerRig.root.position.set(0, 0, 2.0);
        controls.minDistance = 1.8;
        controls.maxDistance = 4.6;
        controls.target.set(0, 1.45, -1.6);
        camera.position.set(0, 2.25, 4.6);
        controls.update();
      } else if (stateRef.current.controlMode === 'walk' && stateRef.current.interactiveWorld) {
        // Place camera directly behind the avatar inside the blue gate for instant play
        const p = playerRef.current;
        p.snapCamera = true;
        extras.playerRig.root.position.set(p.x, p.y, p.z);
        extras.playerRig.root.rotation.y = p.facing;
        camera.position.set(
          p.x + Math.sin(p.yaw) * 4.2,
          p.y + 2.65,
          p.z + Math.cos(p.yaw) * 4.2
        );
        camera.lookAt(p.x, p.y + 1.45, p.z);
      }

      if (!isSoftwareGl && !isMobileDevice) {
        try {
          renderer.compile(scene, camera);
        } catch {
          // Non-fatal: shaders compile lazily on first draw
        }
      }
    } catch (err) {
      console.error('3D scene initialization failed:', err);
      controls?.dispose();
      extras?.dispose();
      handles?.dispose();
      envTarget?.dispose();
      try {
        renderer.dispose();
        renderer.forceContextLoss();
      } catch {
        // Ignore cleanup errors
      }
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      handlesRef.current = null;
      extrasRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      triggerFallback('init_failed');
      return;
    }

    const activeControls = controls;
    const activeHandles = handles;
    const activeExtras = extras;

    // Redraw Arabic signs & nameplates cleanly once Cairo font loads
    let disposed = false;
    document.fonts?.ready.then(() => {
      if (!disposed) {
        handles.textures.redrawArabicSigns();
        extras.updateLanguage(stateRef.current.lang);
        interiorRef.current?.updateLanguage(stateRef.current.lang);
      }
    });

    // Raycasting on dedicated layer 1 + drag yaw in Walk mode
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastDragX = 0;
    let isDraggingLook = false;
    let lookPointerId: number | null = null;
    let lastHover = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getRaycastList = (): THREE.Mesh[] => {
      if (stateRef.current.activeRoom && interiorRef.current) {
        return interiorRef.current.raycastTargets;
      }
      if (stateRef.current.interactiveWorld) {
        return [...extras.raycastTargets, ...handles.raycastTargets];
      }
      return handles.raycastTargets;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (joyPointerIdRef.current === e.pointerId) return;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastDragX = e.clientX;
      if (stateRef.current.controlMode === 'walk') {
        isDraggingLook = true;
        lookPointerId = e.pointerId;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingLook && lookPointerId === e.pointerId && stateRef.current.controlMode === 'walk') {
        const dx = e.clientX - lastDragX;
        lastDragX = e.clientX;
        playerRef.current.yaw -= dx * 0.0065;
        return;
      }
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastHover < 65) return;
      lastHover = now;
      updatePointer(e);
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(getRaycastList(), false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (lookPointerId === e.pointerId) {
        isDraggingLook = false;
        lookPointerId = null;
      }
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 8) return;

      const st = stateRef.current;
      updatePointer(e);
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(getRaycastList(), false);
      if (hits.length === 0) return;

      // Priority: interior exit -> NPC -> portal -> library plaque -> zone
      const exitHit = hits.find((h) => h.object.userData.isExit);
      if (exitHit && st.onExitRoom) {
        st.onExitRoom();
        return;
      }
      const npcHit = hits.find((h) => h.object.userData.npcId);
      if (npcHit && st.onSelectNpc) {
        st.onSelectNpc(npcHit.object.userData.npcId as NpcId);
        return;
      }
      const portalHit = hits.find((h) => h.object.userData.portalId);
      if (portalHit && st.onEnterRoom) {
        st.onEnterRoom(portalHit.object.userData.portalId as RoomInteriorId);
        return;
      }
      if (st.onSelectZone) {
        const libHit = hits.find((h) => h.object.userData.zoneId === 'library');
        const zoneId = (libHit ?? hits[0]).object.userData.zoneId as BuildingZoneId | undefined;
        if (zoneId) {
          st.onSelectZone(zoneId);
          if (st.controlMode === 'orbit') {
            const target = ZONE_TO_PRESET[zoneId];
            if (target) triggerCamera(target.pos, target.target);
          }
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (lookPointerId === e.pointerId) {
        isDraggingLook = false;
        lookPointerId = null;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);

    let contextLostTimer = 0;
    let firstFrame = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
      window.clearTimeout(contextLostTimer);
      contextLostTimer = window.setTimeout(() => {
        if (!disposed) {
          triggerFallback('context_lost');
        }
      }, 2500);
    };
    const onContextRestored = () => {
      window.clearTimeout(contextLostTimer);
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let lastW = Math.max(Math.floor(container.clientWidth), 320);
    let lastH = Math.max(Math.floor(container.clientHeight), 240);
    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.floor(container.clientWidth);
      const h = Math.floor(container.clientHeight);
      if (w < 2 || h < 2 || (w === lastW && h === lastH)) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (!isSoftwareGl && firstFrame) {
        const gl = renderer.getContext();
        if (!gl || !gl.isContextLost()) {
          try {
            renderer.render(scene, camera);
          } catch {
            // Next animation frame handles recovery
          }
        }
      }
    });
    resizeObserver.observe(container);

    // Animation state
    let currentGateAngle = gateOpen ? 1.52 : 0;
    let currentFlagNorm = flagHeight;
    let currentExplode = 0;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (gl && gl.isContextLost()) return;
      if (!gl || typeof gl.fenceSync !== 'function' || typeof gl.getSyncParameter !== 'function') {
        frameId = window.setTimeout(cb, 95);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    };

    const collidesExterior = (nx: number, nz: number, isGateOpen: boolean): boolean => {
      if (nx < -25.8 || nx > 25.8 || nz < -10.5 || nz > 29.8) return true;
      const r = 0.42;
      for (let i = 0; i < extras.colliders.length; i++) {
        const c = extras.colliders[i];
        if (c.isGate && isGateOpen) continue;
        if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) {
          return true;
        }
      }
      return false;
    };

    const tick = () => {
      if (disposed) return;
      const glCtx = renderer.getContext();
      if (glCtx && glCtx.isContextLost()) {
        frameId = window.setTimeout(tick, 200);
        return;
      }
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      if (!reducedMotion) elapsed += dt;

      const st = stateRef.current;
      const inRoom = st.activeRoom !== null && interiorRef.current !== null;
      extras.group.visible = st.interactiveWorld;

      // Exterior animations (skipped when inside a room)
      if (!inRoom) {
        const targetGate = st.gateOpen ? 1.52 : 0;
        currentGateAngle = THREE.MathUtils.damp(currentGateAngle, targetGate, 4.5, dt);
        handles.leftGatePivot.rotation.y = currentGateAngle;
        handles.rightGatePivot.rotation.y = -currentGateAngle;

        currentFlagNorm = THREE.MathUtils.damp(currentFlagNorm, st.flagHeight, 2.2, dt);
        handles.flagHolder.position.y = THREE.MathUtils.lerp(2.4, 10.35, currentFlagNorm);

        // Gentle coastal cloth wave on the Tunisian flag (clamp bx >= 0 to prevent NaN)
        const posAttr = handles.flagGeometry.attributes.position as THREE.BufferAttribute;
        const base = handles.flagBasePositions;
        const waveAmp = reducedMotion ? 0.04 : 0.14 + currentFlagNorm * 0.14;
        for (let i = 0; i < posAttr.count; i++) {
          const bx = base[i * 3];
          const by = base[i * 3 + 1];
          const factor = Math.pow(Math.max(0, bx / 3.45), 1.25);
          const wave =
            Math.sin(bx * 2.2 - elapsed * 4.2 + by * 0.7) * waveAmp * factor +
            Math.sin(bx * 4.5 - elapsed * 6.8) * (waveAmp * 0.25) * factor;
          posAttr.setZ(i, wave);
        }
        posAttr.needsUpdate = true;
        handles.flagGeometry.computeVertexNormals();

        // Floor separation (only in orbit mode)
        const wantExplode = st.exploded && st.controlMode === 'orbit';
        currentExplode = THREE.MathUtils.damp(currentExplode, wantExplode ? 2.1 : 0, 5.0, dt);
        const baseY = 0.12;
        const floorH = 3.6;
        handles.floorGroups[0].position.y = baseY;
        handles.floorGroups[1].position.y = baseY + floorH + currentExplode;
        handles.floorGroups[2].position.y = baseY + floorH * 2 + currentExplode * 2;
        handles.roofGroup.position.y = baseY + floorH * 3 + currentExplode * 2.9;

        handles.assemblyGroup.visible = st.showAssembly;

        // Lighting preset
        const isMorning = st.lighting === 'morning';
        handles.skyColor.lerp(isMorning ? _skyMorning : _skyNoon, Math.min(1, dt * 3));
        _exteriorFog.color.copy(handles.skyColor);
        handles.sunLight.color.lerp(isMorning ? _sunMorning : _sunNoon, Math.min(1, dt * 3));
        handles.sunLight.intensity = THREE.MathUtils.damp(
          handles.sunLight.intensity,
          isMorning ? 1.65 : 1.85,
          3,
          dt
        );
        handles.sunLight.position.x = THREE.MathUtils.damp(
          handles.sunLight.position.x,
          isMorning ? 38 : 16,
          2.5,
          dt
        );
        handles.sunLight.position.y = THREE.MathUtils.damp(
          handles.sunLight.position.y,
          isMorning ? 28 : 54,
          2.5,
          dt
        );

        // Subtle idle breathing/sway on exterior NPCs
        if (!reducedMotion && st.interactiveWorld) {
          for (let i = 0; i < extras.npcs.length; i++) {
            const rig = extras.npcs[i].rig;
            rig.body.position.y = Math.sin(elapsed * 2.0 + i * 1.3) * 0.018;
            rig.leftArm.rotation.x = Math.sin(elapsed * 1.6 + i) * 0.05;
            rig.rightArm.rotation.x = -Math.sin(elapsed * 1.6 + i) * 0.05;
          }
        }
      } else if (interiorRef.current?.npcRig && !reducedMotion) {
        interiorRef.current.npcRig.body.position.y = Math.sin(elapsed * 2.1) * 0.018;
      }

      // Camera & Free-Roam Walk physics
      const isWalk = st.controlMode === 'walk' && st.interactiveWorld;
      controls.enabled = !isWalk;
      extras.playerRig.root.visible = isWalk;

      if (isWalk) {
        const p = playerRef.current;
        const keys = keysRef.current;
        let moveForward = 0;
        let moveRight = 0;

        if (keys.has('KeyW') || keys.has('ArrowUp')) moveForward += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveForward -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveRight += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveRight -= 1;

        moveForward -= joyVecRef.current.y;
        moveRight += joyVecRef.current.x;

        const len = Math.hypot(moveForward, moveRight);
        const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
        const baseSpeed = inRoom ? 3.2 : 5.4;
        const speed = sprinting ? baseSpeed * 1.5 : baseSpeed;

        if (len > 0.08) {
          const nf = moveForward / Math.max(1, len);
          const nr = moveRight / Math.max(1, len);
          // Forward vector when yaw = 0 is (0, 0, -1)
          const sinY = Math.sin(p.yaw);
          const cosY = Math.cos(p.yaw);
          const vx = (-sinY * nf + cosY * nr) * speed * dt;
          const vz = (-cosY * nf - sinY * nr) * speed * dt;

          if (inRoom && interiorRef.current) {
            const b = interiorRef.current.bounds;
            p.x = Math.max(b.minX, Math.min(b.maxX, p.x + vx));
            p.z = Math.max(b.minZ, Math.min(b.maxZ, p.z + vz));
          } else {
            if (!collidesExterior(p.x + vx, p.z, st.gateOpen)) p.x += vx;
            if (!collidesExterior(p.x, p.z + vz, st.gateOpen)) p.z += vz;
          }

          const targetFacing = Math.atan2(vx, vz);
          p.facing += shortestAngleDiff(p.facing, targetFacing) * Math.min(1, dt * 12);
          p.walkPhase += dt * (sprinting ? 13 : 9);
        } else {
          p.walkPhase = 0;
        }

        // Animate player limbs
        const swing = len > 0.08 ? Math.sin(p.walkPhase) * 0.62 : 0;
        extras.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
          extras.playerRig.leftLeg.rotation.x,
          swing,
          14,
          dt
        );
        extras.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
          extras.playerRig.rightLeg.rotation.x,
          -swing,
          14,
          dt
        );
        extras.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
          extras.playerRig.leftArm.rotation.x,
          -swing * 0.75,
          14,
          dt
        );
        extras.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          extras.playerRig.rightArm.rotation.x,
          swing * 0.75,
          14,
          dt
        );

        extras.playerRig.root.position.set(p.x, p.y, p.z);
        extras.playerRig.root.rotation.y = p.facing;

        // 3rd-person chase camera behind player yaw
        const camDist = inRoom ? 2.6 : 4.2;
        const camHeight = inRoom ? 2.2 : 2.65;
        _camDesired.set(
          p.x + Math.sin(p.yaw) * camDist,
          p.y + camHeight,
          p.z + Math.cos(p.yaw) * camDist
        );
        if (inRoom) {
          _camDesired.x = Math.max(-5.3, Math.min(5.3, _camDesired.x));
          _camDesired.z = Math.max(-4.8, Math.min(5.0, _camDesired.z));
          _camDesired.y = Math.min(3.35, _camDesired.y);
        }
        if (p.snapCamera) {
          camera.position.copy(_camDesired);
          p.snapCamera = false;
        } else {
          camera.position.lerp(_camDesired, Math.min(1, dt * 8));
        }
        _lookDesired.set(p.x, p.y + 1.45, p.z);
        camera.lookAt(_lookDesired);

        // Proximity detection (NPCs, portals, room exit)
        let best: NearbyPrompt | null = null;
        let bestDist = Infinity;

        if (inRoom && interiorRef.current) {
          const room = interiorRef.current;
          if (room.npcId && room.npcPos) {
            const d = Math.hypot(p.x - room.npcPos.x, p.z - room.npcPos.z);
            if (d < 3.4 && d < bestDist) {
              bestDist = d;
              const prof = NPC_PROFILES[room.npcId];
              best = {
                key: `npc:${room.npcId}`,
                kind: 'npc',
                npcId: room.npcId,
                labelAr: `التحدث مع ${prof.nameAr}`,
                labelFr: `Parler à ${prof.nameFr}`,
              };
            }
          }
          const de = Math.hypot(p.x - room.exitPos.x, p.z - room.exitPos.z);
          if (de < 2.2 && de < bestDist) {
            bestDist = de;
            best = {
              key: 'exit',
              kind: 'exit',
              labelAr: 'خروج إلى الساحة',
              labelFr: 'Sortir vers la cour',
            };
          }
        } else {
          for (let i = 0; i < extras.npcs.length; i++) {
            const n = extras.npcs[i];
            const d = Math.hypot(p.x - n.pos.x, p.z - n.pos.z);
            if (d < 2.9 && d < bestDist) {
              bestDist = d;
              const prof = NPC_PROFILES[n.id];
              best = {
                key: `npc:${n.id}`,
                kind: 'npc',
                npcId: n.id,
                labelAr: `التحدث مع ${prof.nameAr}`,
                labelFr: `Parler à ${prof.nameFr}`,
              };
            }
          }
          for (let i = 0; i < extras.portals.length; i++) {
            const pt = extras.portals[i];
            const d = Math.hypot(p.x - pt.pos.x, p.z - pt.pos.z);
            if (d < 2.3 && d < bestDist) {
              bestDist = d;
              const meta = ROOM_PORTALS.find((r) => r.id === pt.id);
              best = {
                key: `portal:${pt.id}`,
                kind: 'portal',
                portalId: pt.id,
                labelAr: `دخول ${meta?.labelAr ?? ''}`,
                labelFr: `Entrer : ${meta?.labelFr ?? ''}`,
              };
            }
          }
        }

        const nextKey = best?.key ?? '';
        if (nextKey !== nearbyKeyRef.current) {
          nearbyKeyRef.current = nextKey;
          nearbyPromptRef.current = best;
          setNearbyPrompt(best);
        }
      } else {
        if (nearbyKeyRef.current !== '') {
          nearbyKeyRef.current = '';
          nearbyPromptRef.current = null;
          setNearbyPrompt(null);
        }
        if (st.transitionActive && !inRoom) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 4.8, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 4.8, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 4.8, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 5.2, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 5.2, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 5.2, dt);
          if (
            camera.position.distanceTo(_targetPos) < 0.12 &&
            controls.target.distanceTo(_targetLook) < 0.12
          ) {
            st.transitionActive = false;
          }
        }
        controls.update();
      }

      try {
        renderer.render(scene, camera);
        if (!firstFrame && !disposed) {
          firstFrame = true;
          window.clearTimeout(watchdogTimer);
          setSceneReady(true);
        }
      } catch (err) {
        console.error('3D frame render failed:', err);
        disposed = true;
        triggerFallback('render_failed');
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

      cleanupFn = () => {
        disposed = true;
        window.clearTimeout(watchdogTimer);
        window.clearTimeout(contextLostTimer);
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        resizeObserver.disconnect();
        activeControls.removeEventListener('start', onControlStart);
        activeControls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        if (interiorRef.current) {
          interiorRef.current.dispose();
          interiorRef.current = null;
        }
        activeExtras.dispose();
        extrasRef.current = null;
        activeHandles.dispose();
        handlesRef.current = null;
        sceneRef.current = null;
        cameraRef.current = null;
        controlsRef.current = null;
        envTarget?.dispose();
        try {
          const gl = renderer.getContext();
          renderer.dispose();
          if (gl && !gl.isContextLost()) {
            renderer.forceContextLoss();
          }
        } catch {
          // Ignore disposal errors
        }
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
      };
    });

    return () => {
      cancelled = true;
      window.clearTimeout(watchdogTimer);
      cancelAnimationFrame(initRaf);
      cleanupFn?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPreset, retryKey, is2DActive]);

  const handleSelectPreset = (id: CameraPresetId) => {
    setPresetUi(id);
    if (controlMode !== 'orbit') onControlModeChange?.('orbit');
    const cfg = CAMERA_PRESETS[id];
    triggerCamera(cfg.pos, cfg.target);
  };

  // Virtual thumb joystick handlers for touch/mobile free-roam
  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenterRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const maxR = 34;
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

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerIdRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  const roomMeta = activeRoom ? ROOM_INTERIOR_META[activeRoom] : null;

  const handleSwitchTo2D = (reason = 'manual_skip') => {
    setAutoFallback(reason);
    setWebglError(null);
    setContextLost(false);
    setSceneReady(false);
    onRenderModeChange?.('2d');
  };

  const handleSwitchTo3D = () => {
    setAutoFallback(null);
    setWebglError(null);
    setContextLost(false);
    setRetryKey((k) => k + 1);
    onRenderModeChange?.('3d');
  };

  if (is2DActive) {
    return (
      <SchoolScene2D
        className={className}
        gateOpen={gateOpen}
        onToggleGate={onToggleGate}
        showAssembly={showAssembly}
        activeRoom={activeRoom}
        onEnterRoom={onEnterRoom}
        onExitRoom={onExitRoom}
        onSelectNpc={onSelectNpc}
        interactiveWorld={interactiveWorld}
        statusLine={statusLine}
        fallbackReason={autoFallback}
        onSwitchTo3D={handleSwitchTo3D}
      />
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-slate-200 bg-[#0b192c] ${className}`}
    >
      {/* Isolated WebGL mount container */}
      <div
        ref={mountRef}
        className="h-full w-full touch-none select-none"
        aria-label={pick(
          'نموذج ثلاثي الأبعاد لمعهد شارع علي بالهوان بنابل',
          'Modèle 3D de l’Institut Rue Ali Belhouane – Nabeul'
        )}
      />

      {/* Active interior room header bar (no backdrop-blur) */}
      {roomMeta && sceneReady && !webglError && !contextLost && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto rounded-lg border border-white/15 bg-[#0b192c]/92 px-3.5 py-2 text-white shadow-lg">
            <p className="text-sm font-bold">{pick(roomMeta.titleAr, roomMeta.titleFr)}</p>
            <p className="text-xs text-slate-300">{pick(roomMeta.floorAr, roomMeta.floorFr)}</p>
          </div>
          {onExitRoom && (
            <button
              type="button"
              onClick={onExitRoom}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-3.5 py-2 text-xs font-bold text-[#0b192c] shadow-lg hover:bg-[#d8a73e] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              {pick('العودة إلى الساحة', 'Retour à la cour')}
            </button>
          )}
        </div>
      )}

      {/* Proximity interact prompt in Walk mode */}
      {nearbyPrompt && sceneReady && controlMode === 'walk' && !webglError && !contextLost && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-10 flex justify-end pe-4 sm:justify-center sm:px-3 ${
            dockOpen ? 'bottom-44 sm:bottom-24' : 'bottom-16'
          }`}
        >
          <button
            type="button"
            onClick={() => activatePrompt(nearbyPrompt)}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#f0c254]/70 bg-[#0b192c]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl hover:bg-[#163158] whitespace-nowrap shrink-0"
          >
            {nearbyPrompt.kind === 'npc' ? (
              <MessageSquare className="h-3.5 w-3.5 text-[#f0c254]" />
            ) : nearbyPrompt.kind === 'exit' ? (
              <LogOut className="h-3.5 w-3.5 text-[#f0c254]" />
            ) : (
              <DoorOpen className="h-3.5 w-3.5 text-[#f0c254]" />
            )}
            <span className="hidden font-mono text-[#f0c254] sm:inline">[E]</span>
            <span>{pick(nearbyPrompt.labelAr, nearbyPrompt.labelFr)}</span>
          </button>
        </div>
      )}

      {/* Touch / mobile virtual thumb joystick in Walk mode */}
      {sceneReady && controlMode === 'walk' && interactiveWorld && !webglError && !contextLost && (
        <div
          onPointerDown={onJoyDown}
          onPointerMove={onJoyMove}
          onPointerUp={onJoyUp}
          onPointerCancel={onJoyUp}
          aria-label={pick('عصا التحكم في الحركة', 'Joystick de déplacement')}
          className={`absolute start-4 z-10 flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/25 bg-[#0b192c]/80 md:opacity-75 ${
            dockOpen ? 'bottom-40 sm:bottom-24' : 'bottom-14'
          }`}
        >
          <ChevronUp className="pointer-events-none absolute top-1.5 h-3.5 w-3.5 text-white/35" />
          <ChevronDown className="pointer-events-none absolute bottom-1.5 h-3.5 w-3.5 text-white/35" />
          <ChevronLeft className="pointer-events-none absolute left-1.5 h-3.5 w-3.5 text-white/35" />
          <ChevronRight className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-white/35" />
          <div
            className="h-10 w-10 rounded-full bg-[#c8962e] shadow-md"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      )}

      {/* Crisp loading overlay shown until the first 3D frame renders */}
      {!sceneReady && !webglError && !contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0b192c] p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#f0c254]" />
          <p className="mt-4 text-sm font-semibold text-white">
            {pick(
              'جاري تشغيل المعهد ثلاثي الأبعاد...',
              'Chargement de la simulation 3D...'
            )}
          </p>
          <p className="mt-1.5 max-w-xs text-xs text-slate-300">
            {pick(
              'إذا كان هاتفك بطيئًا يمكنك اللعب مباشرة بالوضع الخفيف.',
              'Si le chargement est lent, passez au mode léger 2D.'
            )}
          </p>
          <button
            type="button"
            onClick={() => handleSwitchTo2D('manual_skip')}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#f0c254]/50 bg-[#163158] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e4070]"
          >
            <MapIcon className="h-3.5 w-3.5 text-[#f0c254]" />
            {pick('تشغيل الوضع الخفيف (2D) فورًا', 'Lancer le mode léger (2D)')}
          </button>
        </div>
      )}

      {(webglError || contextLost) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0b192c] p-6 text-center">
          <p className="text-base font-semibold text-white">
            {webglError ??
              pick(
                'تم إيقاف العرض ثلاثي الأبعاد مؤقتًا.',
                'L’affichage 3D est temporairement interrompu.'
              )}
          </p>
          <p className="mt-2 max-w-sm text-sm text-slate-300">
            {pick(
              'يمكنك إعادة تشغيل المشهد ثلاثي الأبعاد أو المتابعة فورًا في الوضع الخفيف 2D.',
              'Vous pouvez relancer la scène 3D ou jouer immédiatement en mode léger 2D.'
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleSwitchTo3D}
              className="inline-flex items-center gap-2 rounded-lg bg-[#c8962e] px-4 py-2 text-xs font-bold text-[#0b192c] hover:bg-[#d8a73e]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {pick('إعادة تشغيل العرض 3D', 'Relancer la vue 3D')}
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTo2D('context_lost')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#163158] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e4070]"
            >
              <MapIcon className="h-3.5 w-3.5 text-[#f0c254]" />
              {pick('الوضع الخفيف 2D', 'Mode léger 2D')}
            </button>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (no backdrop-blur over WebGL) */}
      {showDock && sceneReady && !webglError && !contextLost && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0b192c]/92 px-3 py-1 text-xs font-medium text-slate-100 hover:border-[#f0c254]/60 hover:text-[#f0c254] whitespace-nowrap shrink-0"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                {pick('إخفاء التحكم', 'Masquer')}
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                {pick('أدوات العرض', 'Contrôles 3D')}
              </>
            )}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0b192c]/92 px-3 py-2 shadow-xl">
              {/* Orbit vs Free-Roam Walk toggle */}
              {interactiveWorld && onControlModeChange && (
                <>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onControlModeChange('orbit')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                        controlMode === 'orbit'
                          ? 'bg-[#c8962e] font-semibold text-[#0b192c]'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Orbit className="h-3.5 w-3.5" />
                      {pick('كاميرا حرة', 'Orbite')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onControlModeChange('walk')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                        controlMode === 'walk'
                          ? 'bg-[#c8962e] font-semibold text-[#0b192c]'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Footprints className="h-3.5 w-3.5" />
                      {pick('التجول الحر', 'Exploration libre')}
                    </button>
                  </div>
                  <span className="hidden h-5 w-px bg-white/15 sm:inline-block" aria-hidden="true" />
                </>
              )}

              {/* Walk hint when walking, camera presets when orbiting exterior */}
              {controlMode === 'walk' ? (
                <>
                  <p className="hidden px-1 text-xs text-slate-200 sm:block">
                    {pick(
                      'التحرك: WASD / الأسهم · ركض: Shift · تفاعل: E · اسحب للتدوير',
                      'Déplacer : WASD / Flèches · Courir : Shift · Interagir : E · Glisser pour tourner'
                    )}
                  </p>
                  <p className="px-1 text-center text-xs text-slate-200 sm:hidden">
                    {pick(
                      'استعمل عصا التحكم للحركة واسحب الشاشة للتدوير',
                      'Utilisez le joystick pour avancer et glissez pour tourner'
                    )}
                  </p>
                </>
              ) : !activeRoom ? (
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectPreset(id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                        presetUi === id
                          ? 'bg-white font-semibold text-[#0b192c]'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {pick(CAMERA_PRESETS[id].labelAr, CAMERA_PRESETS[id].labelFr)}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="px-1 text-xs text-slate-200">
                  {pick(
                    'انقر على الشخصية للتحدث أو على باب الخروج للعودة',
                    'Cliquez sur un personnage pour parler ou sur la porte pour sortir'
                  )}
                </p>
              )}

              {!activeRoom && (
                <>
                  <span className="hidden h-5 w-px bg-white/15 sm:inline-block" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setLighting((m) => (m === 'morning' ? 'noon' : 'morning'))}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 whitespace-nowrap shrink-0"
                  >
                    {lighting === 'morning' ? (
                      <>
                        <Sunrise className="h-3.5 w-3.5 text-[#f0c254]" />
                        {pick('صباح', 'Matin')}
                      </>
                    ) : (
                      <>
                        <Sun className="h-3.5 w-3.5 text-[#f0c254]" />
                        {pick('ظهر', 'Midi')}
                      </>
                    )}
                  </button>

                  {controlMode === 'orbit' && (
                    <button
                      type="button"
                      onClick={() => setExploded((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                        exploded
                          ? 'border-[#f0c254] bg-[#c8962e]/20 text-[#f0c254]'
                          : 'border-white/15 text-slate-100 hover:bg-white/10'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {exploded
                        ? pick('ضم الطوابق', 'Regrouper')
                        : pick('فصل الطوابق', 'Séparer étages')}
                    </button>
                  )}

                  {onToggleGate && (
                    <button
                      type="button"
                      onClick={onToggleGate}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 whitespace-nowrap shrink-0"
                    >
                      {gateOpen ? (
                        <>
                          <DoorClosed className="h-3.5 w-3.5 text-emerald-400" />
                          {pick('إغلاق البوابة', 'Fermer portail')}
                        </>
                      ) : (
                        <>
                          <DoorOpen className="h-3.5 w-3.5 text-amber-300" />
                          {pick('فتح البوابة', 'Ouvrir portail')}
                        </>
                      )}
                    </button>
                  )}
                </>
              )}

              {statusLine && (
                <p className="w-full pt-0.5 text-center text-xs text-[#f0c254]">{statusLine}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
