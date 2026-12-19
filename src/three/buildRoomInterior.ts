import * as THREE from 'three';
import type { Language, NpcId, RoomInteriorId } from '../types/school';
import { NPC_PROFILES, ROOM_INTERIOR_META } from '../data/worldData';
import { buildCharacterRig, createNameplateSprite, type CharacterRig } from './buildCharacters';
import { drawTunisianFlagOnCanvas } from '../utils/tunisianFlag';

export interface RoomInteriorHandle {
  group: THREE.Group;
  npcRig: CharacterRig | null;
  npcId: NpcId | null;
  npcPos: THREE.Vector3 | null;
  exitPos: THREE.Vector3;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  raycastTargets: THREE.Mesh[];
  updateLanguage: (lang: Language) => void;
  dispose: () => void;
}

function makeBoardTexture(titleAr: string, lines: string[], bg = '#1e4a35'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 384);
  ctx.strokeStyle = '#8b5e34';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 750, 366);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 42px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(titleAr, 384, 88);

  ctx.font = '500 28px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillStyle = '#e2e8f0';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 384, 168 + idx * 62);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildRoomInterior(
  roomId: RoomInteriorId,
  lang: Language
): RoomInteriorHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const raycastTargets: THREE.Mesh[] = [];
  const labels: ((l: Language) => void)[] = [];
  const disposables: (() => void)[] = [];

  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const W = 12;
  const D = 11;
  const H = 3.8;

  // Room lighting
  const hemi = new THREE.HemisphereLight('#f4f9ff', '#c8bfa8', 1.15);
  group.add(hemi);
  const key = new THREE.DirectionalLight('#fff5e2', 1.2);
  key.position.set(4, 7, 5);
  group.add(key);

  const wallMat = tm(new THREE.MeshStandardMaterial({ color: '#f4ecdc', roughness: 0.88 }));
  const blueTrimMat = tm(new THREE.MeshStandardMaterial({ color: '#1b5399', roughness: 0.5 }));
  const floorMat = tm(new THREE.MeshStandardMaterial({ color: '#d7cfc2', roughness: 0.78 }));
  const woodMat = tm(new THREE.MeshStandardMaterial({ color: '#7c502c', roughness: 0.65 }));
  const darkWoodMat = tm(new THREE.MeshStandardMaterial({ color: '#4d2f1a', roughness: 0.55 }));
  const metalMat = tm(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.65 }));
  const glassMat = tm(new THREE.MeshStandardMaterial({ color: '#a8d8f8', emissive: '#7bc0eb', emissiveIntensity: 0.35, roughness: 0.15 }));
  const labTopMat = tm(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 }));
  const goldMat = tm(new THREE.MeshStandardMaterial({ color: '#c8962e', roughness: 0.3, metalness: 0.75 }));
  const proxyMat = tm(new THREE.MeshBasicMaterial({ visible: false }));

  // Floor & walls
  const floor = new THREE.Mesh(tg(new THREE.BoxGeometry(W, 0.2, D)), floorMat);
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(tg(new THREE.BoxGeometry(W, H, 0.25)), wallMat);
  backWall.position.set(0, H / 2, -D / 2);
  group.add(backWall);

  const frontWall = new THREE.Mesh(tg(new THREE.BoxGeometry(W, H, 0.25)), wallMat);
  frontWall.position.set(0, H / 2, D / 2);
  group.add(frontWall);

  const leftWall = new THREE.Mesh(tg(new THREE.BoxGeometry(0.25, H, D)), wallMat);
  leftWall.position.set(-W / 2, H / 2, 0);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(tg(new THREE.BoxGeometry(0.25, H, D)), wallMat);
  rightWall.position.set(W / 2, H / 2, 0);
  group.add(rightWall);

  // Subtle ceiling
  const ceiling = new THREE.Mesh(
    tg(new THREE.PlaneGeometry(W, D)),
    tm(new THREE.MeshStandardMaterial({ color: '#faf8f2', roughness: 0.92 }))
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  // Nabeul blue baseboard trim
  const trimBack = new THREE.Mesh(tg(new THREE.BoxGeometry(W, 0.22, 0.3)), blueTrimMat);
  trimBack.position.set(0, 0.11, -D / 2 + 0.04);
  group.add(trimBack);
  const trimLeft = new THREE.Mesh(tg(new THREE.BoxGeometry(0.3, 0.22, D)), blueTrimMat);
  trimLeft.position.set(-W / 2 + 0.04, 0.11, 0);
  group.add(trimLeft);
  const trimRight = new THREE.Mesh(tg(new THREE.BoxGeometry(0.3, 0.22, D)), blueTrimMat);
  trimRight.position.set(W / 2 - 0.04, 0.11, 0);
  group.add(trimRight);

  // Bright sunlit windows along right wall
  for (const wz of [-2.8, 0, 2.8]) {
    const wf = new THREE.Mesh(tg(new THREE.BoxGeometry(0.14, 1.85, 2.1)), blueTrimMat);
    wf.position.set(W / 2 - 0.15, 2.05, wz);
    group.add(wf);
    const wp = new THREE.Mesh(tg(new THREE.BoxGeometry(0.16, 1.65, 1.88)), glassMat);
    wp.position.set(W / 2 - 0.17, 2.05, wz);
    group.add(wp);
  }

  // Exit door on front wall (+Z)
  const door = new THREE.Mesh(tg(new THREE.BoxGeometry(2.1, 2.6, 0.2)), darkWoodMat);
  door.position.set(0, 1.3, D / 2 - 0.14);
  group.add(door);
  const exitMat = new THREE.Mesh(tg(new THREE.BoxGeometry(2.4, 0.04, 1.2)), goldMat);
  exitMat.position.set(0, 0.02, D / 2 - 0.9);
  group.add(exitMat);
  const exitSign = createNameplateSprite('خروج إلى الساحة', 'Sortir vers la cour', '[E]', '[E]', '#c8962e');
  exitSign.sprite.position.set(0, 3.05, D / 2 - 0.45);
  exitSign.sprite.scale.set(2.2, 0.58, 1);
  exitSign.update(lang);
  group.add(exitSign.sprite);
  labels.push(exitSign.update);
  disposables.push(exitSign.dispose);

  const exitProxy = new THREE.Mesh(tg(new THREE.BoxGeometry(2.8, 2.8, 1.2)), proxyMat);
  exitProxy.position.set(0, 1.4, D / 2 - 0.5);
  exitProxy.userData.isExit = true;
  exitProxy.layers.set(1);
  group.add(exitProxy);
  raycastTargets.push(exitProxy);

  // Room title plaque on back wall
  const meta = ROOM_INTERIOR_META[roomId];
  const boardTex = makeBoardTexture(
    meta.titleAr,
    roomId === 'classroom'
      ? ['الدوال العددية: f(x) = ax² + bx + c', 'معهد شارع علي بالهوان بنابل']
      : roomId === 'computer_lab'
      ? ['الخوارزميات والبرمجة — Python / HTML', 'الالتزام بقواعد المخبر']
      : roomId === 'science_lab' || roomId === 'physics_lab'
      ? ['الأشغال التطبيقية — السلامة أولًا', meta.floorAr]
      : [meta.floorAr, meta.floorFr],
    roomId === 'director_office' || roomId === 'library' ? '#122b4f' : '#1e4a35'
  );
  texs.push(boardTex);
  const board = new THREE.Mesh(
    tg(new THREE.PlaneGeometry(4.8, 1.85)),
    tm(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 }))
  );
  board.position.set(0, 2.25, -D / 2 + 0.16);
  group.add(board);

  // Helper to build a simple desk & chair
  const addDesk = (x: number, z: number, w = 1.6, d = 0.72, topMat: THREE.Material = woodMat) => {
    const top = new THREE.Mesh(tg(new THREE.BoxGeometry(w, 0.08, d)), topMat);
    top.position.set(x, 0.76, z);
    group.add(top);
    for (const lx of [-w / 2 + 0.1, w / 2 - 0.1]) {
      for (const lz of [-d / 2 + 0.1, d / 2 - 0.1]) {
        const leg = new THREE.Mesh(tg(new THREE.BoxGeometry(0.06, 0.74, 0.06)), metalMat);
        leg.position.set(x + lx, 0.37, z + lz);
        group.add(leg);
      }
    }
  };

  const addChair = (x: number, z: number, rotY = 0, mat: THREE.Material = blueTrimMat) => {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = rotY;
    const seat = new THREE.Mesh(tg(new THREE.BoxGeometry(0.46, 0.06, 0.46)), mat);
    seat.position.y = 0.46;
    c.add(seat);
    const back = new THREE.Mesh(tg(new THREE.BoxGeometry(0.46, 0.44, 0.06)), mat);
    back.position.set(0, 0.7, -0.2);
    c.add(back);
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(tg(new THREE.BoxGeometry(0.04, 0.44, 0.04)), metalMat);
        leg.position.set(lx, 0.22, lz);
        c.add(leg);
      }
    }
    group.add(c);
  };

  const addBookshelf = (x: number, z: number, rotY = 0) => {
    const sh = new THREE.Group();
    sh.position.set(x, 0, z);
    sh.rotation.y = rotY;
    const frame = new THREE.Mesh(tg(new THREE.BoxGeometry(2.0, 2.3, 0.42)), darkWoodMat);
    frame.position.y = 1.15;
    sh.add(frame);
    const palette = ['#b91c1c', '#1d4ed8', '#047857', '#d97706', '#f5f5f4', '#334155'];
    for (let row = 0; row < 4; row++) {
      const y = 0.42 + row * 0.5;
      for (let b = 0; b < 6; b++) {
        const bm = tm(new THREE.MeshStandardMaterial({ color: palette[(row * 3 + b) % palette.length], roughness: 0.7 }));
        const book = new THREE.Mesh(tg(new THREE.BoxGeometry(0.24, 0.34, 0.32)), bm);
        book.position.set(-0.75 + b * 0.3, y, 0.08);
        sh.add(book);
      }
    }
    group.add(sh);
  };

  // Room-specific furnishings
  if (roomId === 'director_office') {
    // Carpet
    const rug = new THREE.Mesh(
      tg(new THREE.BoxGeometry(6.8, 0.03, 5.2)),
      tm(new THREE.MeshStandardMaterial({ color: '#1b3b66', roughness: 0.92 }))
    );
    rug.position.set(0, 0.015, -0.6);
    group.add(rug);

    // Executive desk
    const deskBody = new THREE.Mesh(tg(new THREE.BoxGeometry(2.8, 0.78, 1.1)), darkWoodMat);
    deskBody.position.set(0, 0.39, -2.0);
    group.add(deskBody);
    addChair(0, -3.0, 0, darkWoodMat);
    addChair(-0.8, -0.7, Math.PI, blueTrimMat);
    addChair(0.8, -0.7, Math.PI, blueTrimMat);

    // Bookshelves along left wall
    addBookshelf(-5.4, -2.4, Math.PI / 2);
    addBookshelf(-5.4, 0.6, Math.PI / 2);

    // Exact official Tunisian flag on indoor stand beside desk
    const pole = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.03, 0.04, 2.7, 8)), goldMat);
    pole.position.set(3.2, 1.35, -3.4);
    group.add(pole);
    const stand = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 12)), darkWoodMat);
    stand.position.set(3.2, 0.04, -3.4);
    group.add(stand);
    const fc = document.createElement('canvas');
    fc.width = 512;
    fc.height = 340;
    drawTunisianFlagOnCanvas(fc.getContext('2d')!, 512, 340);
    const ftex = new THREE.CanvasTexture(fc);
    ftex.colorSpace = THREE.SRGBColorSpace;
    texs.push(ftex);
    const indoorFlag = new THREE.Mesh(
      tg(new THREE.PlaneGeometry(1.5, 1.0)),
      tm(new THREE.MeshStandardMaterial({ map: ftex, side: THREE.DoubleSide, roughness: 0.6 }))
    );
    indoorFlag.position.set(2.45, 2.15, -3.4);
    group.add(indoorFlag);
  } else if (roomId === 'teachers_room') {
    // Large central conference table
    addDesk(0, -0.5, 5.2, 1.8, woodMat);
    for (const cx of [-1.8, -0.6, 0.6, 1.8]) {
      addChair(cx, -1.85, 0);
      addChair(cx, 0.85, Math.PI);
    }
    addBookshelf(-5.4, -2.2, Math.PI / 2);
    addBookshelf(-5.4, 0.6, Math.PI / 2);
  } else if (roomId === 'supervisors_office') {
    addDesk(-2.2, -1.8, 2.0, 0.9, woodMat);
    addDesk(2.2, -1.8, 2.0, 0.9, woodMat);
    addChair(-2.2, -2.7, 0);
    addChair(2.2, -2.7, 0);
    addBookshelf(-5.4, -1.8, Math.PI / 2);
    addBookshelf(-5.4, 1.2, Math.PI / 2);
  } else if (roomId === 'library') {
    addBookshelf(-4.2, -2.6, 0);
    addBookshelf(4.2, -2.6, 0);
    addBookshelf(-5.4, 0.4, Math.PI / 2);
    addBookshelf(-5.4, 2.8, Math.PI / 2);
    addDesk(-1.6, 0.5, 2.2, 1.0, woodMat);
    addDesk(1.8, 0.5, 2.2, 1.0, woodMat);
    addChair(-2.1, 1.35, Math.PI);
    addChair(-1.1, 1.35, Math.PI);
    addChair(1.3, 1.35, Math.PI);
    addChair(2.3, 1.35, Math.PI);
    // Librarian counter
    addDesk(0, -2.8, 2.8, 0.85, darkWoodMat);
  } else if (roomId === 'computer_lab') {
    addDesk(0, -3.2, 1.8, 0.75, darkWoodMat);
    const screenMat = tm(new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#1d4ed8', emissiveIntensity: 0.45, roughness: 0.2 }));
    for (const rowZ of [-1.2, 0.8, 2.6]) {
      for (const colX of [-2.8, 0, 2.8]) {
        addDesk(colX, rowZ, 1.7, 0.72, woodMat);
        addChair(colX, rowZ + 0.62, Math.PI);
        const monitor = new THREE.Mesh(tg(new THREE.BoxGeometry(0.65, 0.4, 0.05)), screenMat);
        monitor.position.set(colX, 1.08, rowZ - 0.16);
        group.add(monitor);
      }
    }
  } else if (roomId === 'science_lab' || roomId === 'physics_lab' || roomId === 'tech_lab') {
    addDesk(0, -3.2, 2.6, 0.85, labTopMat);
    const flaskColors = ['#38bdf8', '#34d399', '#fbbf24', '#f87171'];
    let fi = 0;
    for (const rowZ of [-1.0, 1.4]) {
      for (const colX of [-2.4, 2.4]) {
        addDesk(colX, rowZ, 2.6, 0.95, labTopMat);
        addChair(colX - 0.7, rowZ + 0.78, Math.PI);
        addChair(colX + 0.7, rowZ + 0.78, Math.PI);
        const fm = tm(new THREE.MeshStandardMaterial({ color: flaskColors[fi++ % flaskColors.length], roughness: 0.15 }));
        const flask = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.06, 0.11, 0.24, 10)), fm);
        flask.position.set(colX - 0.3, 0.92, rowZ - 0.1);
        group.add(flask);
      }
    }
    addBookshelf(-5.4, -1.6, Math.PI / 2);
  } else {
    // Ordinary classroom
    addDesk(0, -3.1, 1.8, 0.75, darkWoodMat);
    for (const rowZ of [-1.1, 0.7, 2.5]) {
      for (const colX of [-3.0, 0, 3.0]) {
        addDesk(colX, rowZ, 1.6, 0.68, woodMat);
        addChair(colX - 0.38, rowZ + 0.58, Math.PI);
        addChair(colX + 0.38, rowZ + 0.58, Math.PI);
      }
    }
  }

  // Optional NPC standing inside the room
  let npcRig: CharacterRig | null = null;
  let npcPos: THREE.Vector3 | null = null;
  const npcId = meta.npcInside ?? null;
  if (npcId) {
    const p = NPC_PROFILES[npcId];
    npcRig = buildCharacterRig(
      { coat: p.coatColor, shirt: p.shirtColor, pants: p.pantsColor, hair: p.hairColor },
      { titleAr: p.nameAr, titleFr: p.nameFr, subAr: p.roleAr, subFr: p.roleFr }
    );
    npcRig.updateLabel?.(lang);
    npcPos = new THREE.Vector3(
      roomId === 'classroom' || roomId === 'computer_lab' ? 1.5 : 0,
      0,
      roomId === 'director_office' ? -2.9 : roomId === 'library' ? -3.6 : -2.6
    );
    npcRig.root.position.copy(npcPos);
    group.add(npcRig.root);
    if (npcRig.updateLabel) labels.push(npcRig.updateLabel);

    const npcProxy = new THREE.Mesh(tg(new THREE.BoxGeometry(1.1, 2.2, 1.1)), proxyMat);
    npcProxy.position.set(npcPos.x, 1.1, npcPos.z);
    npcProxy.userData.npcId = npcId;
    npcProxy.layers.set(1);
    group.add(npcProxy);
    raycastTargets.push(npcProxy);
  }

  return {
    group,
    npcRig,
    npcId,
    npcPos,
    exitPos: new THREE.Vector3(0, 0, D / 2 - 1.1),
    bounds: { minX: -W / 2 + 0.9, maxX: W / 2 - 0.9, minZ: -D / 2 + 1.2, maxZ: D / 2 - 0.9 },
    raycastTargets,
    updateLanguage: (nextLang) => {
      labels.forEach((fn) => fn(nextLang));
    },
    dispose: () => {
      npcRig?.dispose();
      disposables.forEach((fn) => fn());
      texs.forEach((t) => t.dispose());
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
