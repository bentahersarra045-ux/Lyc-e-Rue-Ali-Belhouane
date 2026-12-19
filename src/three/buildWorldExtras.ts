import * as THREE from 'three';
import type { Language, NpcId, RoomInteriorId } from '../types/school';
import { NPC_PROFILES, ROOM_PORTALS } from '../data/worldData';
import { buildCharacterRig, createNameplateSprite, type CharacterRig } from './buildCharacters';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  isGate?: boolean;
}

export interface ExteriorWorldExtras {
  group: THREE.Group;
  npcs: { id: NpcId; rig: CharacterRig; pos: THREE.Vector3 }[];
  portals: { id: RoomInteriorId; pos: THREE.Vector3 }[];
  playerRig: CharacterRig;
  raycastTargets: THREE.Mesh[];
  colliders: ColliderBox[];
  updateLanguage: (lang: Language) => void;
  dispose: () => void;
}

function createFacadePlaque(textAr: string, textFr: string, bg = '#122b4f'): {
  tex: THREE.CanvasTexture;
  draw: (lang: Language) => void;
} {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (lang: Language) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#d4a234';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.direction = lang === 'ar' ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 38px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(lang === 'ar' ? textAr : textFr, 256, 66);
    tex.needsUpdate = true;
  };
  draw('ar');
  return { tex, draw };
}

export function buildExteriorWorldExtras(lang: Language): ExteriorWorldExtras {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const labelUpdaters: ((l: Language) => void)[] = [];
  const disposables: (() => void)[] = [];
  const raycastTargets: THREE.Mesh[] = [];

  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const proxyMat = tm(new THREE.MeshBasicMaterial({ visible: false }));
  const matGold = tm(
    new THREE.MeshStandardMaterial({
      color: '#d4a234',
      emissive: '#9a6f14',
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.4,
    })
  );
  const matNavy = tm(new THREE.MeshStandardMaterial({ color: '#122b4f', roughness: 0.5 }));
  const lineWhite = tm(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 }));

  // 1. Subtle sports court tucked in the East side yard beside the Teachers' Room
  // (keeps the central courtyard true to the real photo's open paved promenade)
  const courtX = 18.8;
  const courtZ = 20.2;
  const courtPad = new THREE.Mesh(
    tg(new THREE.BoxGeometry(7.8, 0.025, 4.8)),
    tm(new THREE.MeshStandardMaterial({ color: '#7e8891', roughness: 0.88 }))
  );
  courtPad.position.set(courtX, 0.138, courtZ);
  group.add(courtPad);

  const borderGeoH = tg(new THREE.BoxGeometry(7.4, 0.03, 0.09));
  const borderGeoV = tg(new THREE.BoxGeometry(0.09, 0.03, 4.4));
  for (const dz of [-2.2, 2.2]) {
    const b = new THREE.Mesh(borderGeoH, lineWhite);
    b.position.set(courtX, 0.145, courtZ + dz);
    group.add(b);
  }
  for (const dx of [-3.7, 0, 3.7]) {
    const b = new THREE.Mesh(borderGeoV, lineWhite);
    b.position.set(courtX + dx, 0.145, courtZ);
    group.add(b);
  }

  // 2. Architectural facade plaques on key ground-floor wings
  const plaques: { ar: string; fr: string; pos: [number, number, number]; rotY: number }[] = [
    { ar: 'مكتب المدير والإدارة', fr: 'Direction', pos: [0, 3.05, 0.64], rotY: 0 },
    { ar: 'قاعة الأساتذة', fr: 'Salle des profs', pos: [13.5, 2.85, 12.2], rotY: -Math.PI / 2 },
    { ar: 'مكتب القيمين', fr: 'Surveillance', pos: [-13.5, 2.85, 12.2], rotY: Math.PI / 2 },
  ];
  for (const pl of plaques) {
    const p = createFacadePlaque(pl.ar, pl.fr, '#243447');
    p.draw(lang);
    texs.push(p.tex);
    labelUpdaters.push(p.draw);
    const mesh = new THREE.Mesh(
      tg(new THREE.PlaneGeometry(3.0, 0.66)),
      tm(new THREE.MeshStandardMaterial({ map: p.tex, roughness: 0.45 }))
    );
    mesh.position.set(pl.pos[0], pl.pos[1], pl.pos[2]);
    mesh.rotation.y = pl.rotY;
    group.add(mesh);
  }

  // 3. Interactive room entrance portals (mats + floating bilingual markers)
  const portals: { id: RoomInteriorId; pos: THREE.Vector3 }[] = [];
  for (const portal of ROOM_PORTALS) {
    const [px, py, pz] = portal.pos;
    const outer = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.95, 1.0, 0.04, 20)), matGold);
    outer.position.set(px, py, pz);
    group.add(outer);

    const inner = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.72, 0.72, 0.05, 20)), matNavy);
    inner.position.set(px, py + 0.005, pz);
    group.add(inner);

    const sp = createNameplateSprite(portal.labelAr, portal.labelFr, portal.subAr, portal.subFr, '#f0c254');
    sp.sprite.position.set(px, py + 1.55, pz);
    sp.sprite.scale.set(2.15, 0.58, 1);
    sp.update(lang);
    group.add(sp.sprite);
    labelUpdaters.push(sp.update);
    disposables.push(sp.dispose);

    const proxy = new THREE.Mesh(tg(new THREE.CylinderGeometry(1.1, 1.1, 2.4, 10)), proxyMat);
    proxy.position.set(px, py + 1.2, pz);
    proxy.userData.portalId = portal.id;
    proxy.layers.set(1);
    group.add(proxy);
    raycastTargets.push(proxy);

    portals.push({ id: portal.id, pos: new THREE.Vector3(px, py, pz) });
  }

  // 4. Six interactive 3D NPCs standing in the courtyard
  const npcs: { id: NpcId; rig: CharacterRig; pos: THREE.Vector3 }[] = [];
  (Object.keys(NPC_PROFILES) as NpcId[]).forEach((id) => {
    const p = NPC_PROFILES[id];
    const rig = buildCharacterRig(
      { coat: p.coatColor, shirt: p.shirtColor, pants: p.pantsColor, hair: p.hairColor },
      { titleAr: p.nameAr, titleFr: p.nameFr, subAr: p.roleAr, subFr: p.roleFr }
    );
    rig.root.position.set(p.exteriorPos[0], p.exteriorPos[1], p.exteriorPos[2]);
    rig.root.rotation.y = p.exteriorRotY;
    rig.updateLabel?.(lang);
    group.add(rig.root);
    if (rig.updateLabel) labelUpdaters.push(rig.updateLabel);

    const proxy = new THREE.Mesh(tg(new THREE.BoxGeometry(1.05, 2.3, 1.05)), proxyMat);
    proxy.position.set(p.exteriorPos[0], p.exteriorPos[1] + 1.15, p.exteriorPos[2]);
    proxy.userData.npcId = id;
    proxy.layers.set(1);
    group.add(proxy);
    raycastTargets.push(proxy);

    npcs.push({
      id,
      rig,
      pos: new THREE.Vector3(p.exteriorPos[0], p.exteriorPos[1], p.exteriorPos[2]),
    });
  });

  // 5. Player avatar (shown in Free-Roam Walk mode)
  const playerRig = buildCharacterRig({
    coat: '#b45309',
    shirt: '#ffffff',
    pants: '#0f223d',
    hair: '#1c1917',
  });
  playerRig.root.position.set(0, 0.14, 19.4);
  playerRig.root.visible = false;
  group.add(playerRig.root);

  // 5b. Ambient high-school students strolling/chatting under the East/West arcades & planters (as in photo)
  const ambientSpots: [number, number, number, string][] = [
    [11.8, 7.6, -1.2, '#1f2937'],
    [12.3, 8.2, 1.8, '#374151'],
    [11.5, 9.0, 0.4, '#4b5563'],
    [12.4, 9.6, -2.1, '#111827'],
    [9.8, 2.2, 0.3, '#1e293b'],
    [9.0, 2.1, -0.5, '#6b2137'],
    [8.2, 2.3, 0.8, '#e5e7eb'],
    [5.6, 2.2, 0.1, '#1f2937'],
    [-5.8, 2.1, -0.4, '#111827'],
    [-8.8, 2.2, 0.5, '#334155'],
    [-10.2, 15.6, 1.1, '#1f2937'],
    [-10.7, 16.4, -0.6, '#7f1d1d'],
    [9.6, 15.4, -1.4, '#374151'],
    [10.2, 16.2, 2.0, '#d1d5db'],
    [3.8, 12.6, 2.4, '#1e293b'],
    [-3.9, 12.2, -1.9, '#111827'],
    [-11.8, 8.4, 1.4, '#334155'],
    [-12.2, 9.2, -1.6, '#1f2937'],
  ];
  const ambCount = ambientSpots.length;
  const ambDummy = new THREE.Object3D();
  const ambColor = new THREE.Color();
  const ambLegs = new THREE.InstancedMesh(
    tg(new THREE.CylinderGeometry(0.11, 0.095, 0.68, 6)),
    tm(new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.88 })),
    ambCount
  );
  const ambTorso = new THREE.InstancedMesh(
    tg(new THREE.BoxGeometry(0.38, 0.6, 0.22)),
    tm(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 })),
    ambCount
  );
  const ambPack = new THREE.InstancedMesh(
    tg(new THREE.BoxGeometry(0.28, 0.36, 0.12)),
    tm(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9 })),
    ambCount
  );
  const ambHead = new THREE.InstancedMesh(
    tg(new THREE.SphereGeometry(0.155, 8, 8)),
    tm(new THREE.MeshStandardMaterial({ color: '#d8b498', roughness: 0.78 })),
    ambCount
  );
  ambientSpots.forEach(([sx, sz, rotY, jacket], i) => {
    const sc = 0.94 + (i % 4) * 0.04;
    ambDummy.rotation.set(0, rotY, 0);
    ambDummy.scale.setScalar(sc);
    ambDummy.position.set(sx, 0.12 + 0.34 * sc, sz);
    ambDummy.updateMatrix();
    ambLegs.setMatrixAt(i, ambDummy.matrix);

    ambDummy.position.set(sx, 0.12 + 0.96 * sc, sz);
    ambDummy.updateMatrix();
    ambTorso.setMatrixAt(i, ambDummy.matrix);
    ambColor.set(jacket);
    ambTorso.setColorAt(i, ambColor);

    ambDummy.position.set(sx - Math.sin(rotY) * 0.16 * sc, 0.12 + 0.98 * sc, sz - Math.cos(rotY) * 0.16 * sc);
    ambDummy.updateMatrix();
    ambPack.setMatrixAt(i, ambDummy.matrix);

    ambDummy.position.set(sx, 0.12 + 1.44 * sc, sz);
    ambDummy.updateMatrix();
    ambHead.setMatrixAt(i, ambDummy.matrix);
  });
  [ambLegs, ambTorso, ambPack, ambHead].forEach((m) => {
    m.castShadow = true;
    m.computeBoundingSphere();
    group.add(m);
  });
  if (ambTorso.instanceColor) ambTorso.instanceColor.needsUpdate = true;

  // 6. Simple AABB colliders keeping the walking player outside buildings, beds, planters & walls
  const colliders: ColliderBox[] = [
    // Main central building block
    { minX: -21.2, maxX: 21.2, minZ: -9.8, maxZ: 0.9 },
    // West & East wings (widened courtyard)
    { minX: -21.2, maxX: -13.3, minZ: -2.0, maxZ: 16.8 },
    { minX: 13.3, maxX: 21.2, minZ: -2.0, maxZ: 16.8 },
    // Two rectangular recessed soil garden beds (with 4 whitewashed ficus trees)
    { minX: -11.0, maxX: -3.4, minZ: 6.2, maxZ: 10.6 },
    { minX: 3.4, maxX: 11.0, minZ: 6.2, maxZ: 10.6 },
    // Two circular white concrete ring-bench planters (approximate AABB)
    { minX: -8.9, maxX: -5.1, minZ: 14.1, maxZ: 17.9 },
    { minX: 5.1, maxX: 8.9, minZ: 14.1, maxZ: 17.9 },
    // Minimalist flagpole base
    { minX: -1.0, maxX: 1.0, minZ: 5.2, maxZ: 7.2 },
    // Guardhouse inside gate
    { minX: 5.2, maxX: 8.4, minZ: 19.8, maxZ: 22.6 },
    // Front perimeter wall (left & right of gate opening)
    { minX: -27.5, maxX: -2.9, minZ: 23.4, maxZ: 24.7 },
    { minX: 2.9, maxX: 27.5, minZ: 23.4, maxZ: 24.7 },
    // Gate collider (active only when closed)
    { minX: -3.0, maxX: 3.0, minZ: 23.5, maxZ: 24.6, isGate: true },
  ];

  return {
    group,
    npcs,
    portals,
    playerRig,
    raycastTargets,
    colliders,
    updateLanguage: (nextLang) => {
      labelUpdaters.forEach((fn) => fn(nextLang));
    },
    dispose: () => {
      npcs.forEach((n) => n.rig.dispose());
      playerRig.dispose();
      disposables.forEach((fn) => fn());
      texs.forEach((t) => t.dispose());
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
