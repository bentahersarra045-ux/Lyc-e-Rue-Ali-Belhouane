import * as THREE from 'three';
import type { BuildingZoneId } from '../types/school';
import { createSchoolTextures, type SchoolTextures } from './textures';

export interface SchoolSceneHandles {
  exteriorGroup: THREE.Group;
  textures: SchoolTextures;
  leftGatePivot: THREE.Group;
  rightGatePivot: THREE.Group;
  flagHolder: THREE.Group;
  flagGeometry: THREE.PlaneGeometry;
  flagBasePositions: Float32Array;
  floorGroups: [THREE.Group, THREE.Group, THREE.Group];
  roofGroup: THREE.Group;
  assemblyGroup: THREE.Group;
  raycastTargets: THREE.Mesh[];
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  skyColor: THREE.Color;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function buildSchoolScene(
  scene: THREE.Scene,
  maxAniso: number
): SchoolSceneHandles {
  const textures = createSchoolTextures(maxAniso);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Bright coastal Nabeul sky & soft horizon fog
  const skyColor = new THREE.Color('#c4d8e8');
  scene.background = skyColor;
  scene.fog = new THREE.Fog('#c4d8e8', 85, 220);

  const world = new THREE.Group();
  scene.add(world);

  // Balanced daylight lighting (calibrated with RoomEnvironment IBL at intensity 0.45)
  const hemiLight = new THREE.HemisphereLight('#dfeefb', '#9c9282', 0.78);
  hemiLight.position.set(0, 60, 0);
  world.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff2da', 1.68);
  sunLight.position.set(30, 38, 28);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 145;
  sunLight.shadow.camera.left = -40;
  sunLight.shadow.camera.right = 40;
  sunLight.shadow.camera.top = 38;
  sunLight.shadow.camera.bottom = -38;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.028;
  world.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#b4d0ea', 0.34);
  rimLight.position.set(-34, 24, -26);
  world.add(rimLight);

  // ---------------------------------------------------------------------------
  // Shared PBR Materials — matching the real modernist courtyard photograph
  // ---------------------------------------------------------------------------
  const stuccoMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plaster,
      color: '#e6e9ec',
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const pilasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plaster,
      color: '#d4d8dd',
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const recessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b8bec6',
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const parapetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c8cdd3',
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#adb2b8',
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const darkFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#46505b',
      roughness: 0.48,
      metalness: 0.45,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#394756',
      roughness: 0.22,
      metalness: 0.52,
    })
  );
  const louverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5a626b',
      roughness: 0.74,
      metalness: 0.2,
    })
  );
  const concreteLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e1e4e7',
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const concretePlinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#6e7276',
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8f8d87',
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const weatheredParapetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plaster,
      color: '#ccc6ba',
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const railingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4a5560',
      roughness: 0.42,
      metalness: 0.58,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d2d8de',
      roughness: 0.26,
      metalness: 0.86,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4a234',
      roughness: 0.24,
      metalness: 0.86,
    })
  );
  const gateMetalBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#164d94',
      roughness: 0.34,
      metalness: 0.66,
    })
  );
  const gateAccentBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#256bc2',
      roughness: 0.38,
      metalness: 0.56,
    })
  );
  const ivoryWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plaster,
      color: '#f2eee6',
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const nabeulBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1b5399',
      roughness: 0.54,
      metalness: 0.14,
    })
  );
  const tileFriezeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.nabeulTile,
      roughness: 0.46,
      metalness: 0.08,
    })
  );
  const doorWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3a4654',
      roughness: 0.52,
      metalness: 0.38,
    })
  );
  const expansionBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e3e0da',
      roughness: 0.9,
      metalness: 0.01,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.soil,
      color: '#c9c0a8',
      roughness: 0.96,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const whitewashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#efeee8',
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#6b6458',
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const palmBarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7c6954',
      roughness: 0.93,
      metalness: 0.0,
    })
  );
  const palmFrondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3f5a29',
      roughness: 0.84,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const cypressMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2e4125',
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const foliageWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true,
    })
  );

  // ---------------------------------------------------------------------------
  // 1. Extended Terrain, Courtyard Concrete & Avenue Ali Belhouane
  // ---------------------------------------------------------------------------
  const ground = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(360, 360)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.grass,
        color: '#9aa583',
        roughness: 0.95,
        metalness: 0.0,
      })
    )
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  // Back garden green lawn strip behind the central lycée block (visible in photo upper-right)
  const backGarden = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(66, 20)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.grass,
        color: '#7d8f58',
        roughness: 0.94,
        metalness: 0.0,
      })
    )
  );
  backGarden.rotation.x = -Math.PI / 2;
  backGarden.position.set(16, 0.03, -20);
  backGarden.receiveShadow = true;
  world.add(backGarden);

  // Low white perimeter garden wall behind the back green strip
  const farGardenWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(62, 1.9, 0.35)),
    ivoryWallMat
  );
  farGardenWall.position.set(18, 0.95, -29.5);
  farGardenWall.receiveShadow = true;
  world.add(farGardenWall);

  // Main campus courtyard concrete slab (top at y = 0.12)
  const courtyardSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(53.6, 0.12, 34.4)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.courtyard,
        color: '#dfd2c8',
        roughness: 0.89,
        metalness: 0.01,
      })
    )
  );
  courtyardSlab.position.set(0, 0.06, 7.2);
  courtyardSlab.receiveShadow = true;
  world.add(courtyardSlab);

  // Broad pale gray-white concrete expansion bands crisscrossing the courtyard (as in photo)
  const addBand = (w: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, d)), expansionBandMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.124, z);
    m.receiveShadow = true;
    world.add(m);
  };
  addBand(27.6, 0.65, 0, 5.4);
  addBand(27.6, 0.65, 0, 11.4);
  addBand(27.6, 0.65, 0, 19.2);
  addBand(0.7, 23.0, -2.55, 12.2);
  addBand(0.7, 23.0, 2.55, 12.2);
  addBand(0.6, 22.8, -11.9, 12.2);
  addBand(0.6, 22.8, 11.9, 12.2);

  // Front sidewalk, Avenue Ali Belhouane road & far sidewalk
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4d0c8',
      roughness: 0.9,
      metalness: 0.01,
    })
  );
  const frontSidewalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(110, 0.16, 4.4)), sidewalkMat);
  frontSidewalk.position.set(0, 0.08, 26.3);
  frontSidewalk.receiveShadow = true;
  world.add(frontSidewalk);

  const farSidewalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(110, 0.16, 4.4)), sidewalkMat);
  farSidewalk.position.set(0, 0.08, 39.2);
  farSidewalk.receiveShadow = true;
  world.add(farSidewalk);

  const road = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(160, 8.6)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.road,
        roughness: 0.9,
        metalness: 0.02,
      })
    )
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, 32.75);
  road.receiveShadow = true;
  world.add(road);

  // Zebra crosswalk opposite the main blue gate
  const stripeGeo = trackGeo(new THREE.PlaneGeometry(0.55, 3.2));
  const stripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e8e8e4',
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  for (let i = -3; i <= 3; i++) {
    const s = new THREE.Mesh(stripeGeo, stripeMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(i * 1.15, 0.03, 32.75);
    world.add(s);
  }

  // ---------------------------------------------------------------------------
  // 2. Modernist 3-Story U-Shaped Building (Explodable floorGroups[0..2] + roof)
  // ---------------------------------------------------------------------------
  const baseY = 0.12;
  const floorH = 3.6;
  const floorGroups: [THREE.Group, THREE.Group, THREE.Group] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];
  floorGroups.forEach((fg, idx) => {
    fg.position.y = baseY + idx * floorH;
    world.add(fg);
  });

  const roofGroup = new THREE.Group();
  roofGroup.position.y = baseY + floorH * 3;
  world.add(roofGroup);

  // Per-floor batched box instances (collapses ~750 window/clerestory/pilaster draw calls into 15)
  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  type BatchKey = 'recess' | 'glass' | 'frame' | 'louver' | 'pilaster';
  const batchMats: Record<BatchKey, THREE.Material> = {
    recess: recessMat,
    glass: glassMat,
    frame: darkFrameMat,
    louver: louverMat,
    pilaster: pilasterMat,
  };
  const floorBatches: Map<THREE.Group, Record<BatchKey, THREE.Matrix4[]>> = new Map();
  floorGroups.forEach((fg) => {
    floorBatches.set(fg, { recess: [], glass: [], frame: [], louver: [], pilaster: [] });
  });
  const _bParent = new THREE.Matrix4();
  const _bLocal = new THREE.Matrix4();
  const _bPos = new THREE.Vector3();
  const _bQuat = new THREE.Quaternion();
  const _bScale = new THREE.Vector3();
  const _bEuler = new THREE.Euler();

  const pushBox = (
    parent: THREE.Group,
    key: BatchKey,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    const bucket = floorBatches.get(parent);
    if (!bucket) return;
    _bPos.set(lx, ly, lz);
    _bQuat.identity();
    _bScale.set(sx, sy, sz);
    _bLocal.compose(_bPos, _bQuat, _bScale);
    bucket[key].push(new THREE.Matrix4().multiplyMatrices(_bParent, _bLocal));
  };

  const setBatchOrigin = (x: number, y: number, z: number, rotY = 0) => {
    _bPos.set(x, y, z);
    _bEuler.set(0, rotY, 0);
    _bQuat.setFromEuler(_bEuler);
    _bScale.set(1, 1, 1);
    _bParent.compose(_bPos, _bQuat, _bScale);
  };

  const addSlitWindow = (parent: THREE.Group, x: number, y: number, z: number, rotY = 0) => {
    setBatchOrigin(x, y, z, rotY);
    pushBox(parent, 'recess', 0, 0, -0.02, 0.58, 1.72, 0.18);
    pushBox(parent, 'glass', 0, 0, 0.035, 0.42, 1.56, 0.08);
    pushBox(parent, 'frame', 0, 0.81, 0.06, 0.5, 0.06, 0.14);
    pushBox(parent, 'frame', 0, -0.81, 0.06, 0.5, 0.06, 0.14);
    pushBox(parent, 'frame', -0.22, 0, 0.06, 0.055, 1.62, 0.14);
    pushBox(parent, 'frame', 0.22, 0, 0.06, 0.055, 1.62, 0.14);
  };

  const addClerestoryBand = (
    parent: THREE.Group,
    width: number,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) => {
    setBatchOrigin(x, y, z, rotY);
    pushBox(parent, 'louver', 0, 0, 0, width, 0.44, 0.12);
    pushBox(parent, 'glass', 0, 0, 0.04, width - 0.12, 0.3, 0.06);
    const count = Math.max(3, Math.floor(width / 0.68));
    for (let i = 1; i < count; i++) {
      const mx = -width / 2 + (width * i) / count;
      pushBox(parent, 'pilaster', mx, 0, 0.02, 0.06, 0.44, 0.16);
    }
    pushBox(parent, 'pilaster', 0, -0.25, 0.03, width + 0.06, 0.08, 0.18);
  };

  // Pilaster X coordinates along the 42m main central block
  // Central entrance bay [-2.2, 2.2] (4.4m), flanked by 3.8m bays across the courtyard
  const pilasterXs = [-20.8, -17.2, -13.6, -9.8, -6.0, -2.2, 2.2, 6.0, 9.8, 13.6, 17.2, 20.8];
  const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.38, floorH, 0.28));
  const wingPilasterXs = [-1.5, 2.1, 5.7, 9.3, 12.9, 16.5];

  for (let f = 0; f < 3; f++) {
    const fg = floorGroups[f];

    // Main central block mass (x ∈ [-21, 21], z ∈ [-9.5, 0.5])
    const mainBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(42.0, floorH, 10.0)), stuccoMat);
    mainBody.position.set(0, floorH / 2, -4.5);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    fg.add(mainBody);

    // West wing mass (x ∈ [-21, -13.6], z ∈ [-1.5, 16.5])
    const westWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.4, floorH, 18.0)), stuccoMat);
    westWing.position.set(-17.3, floorH / 2, 7.5);
    westWing.castShadow = true;
    westWing.receiveShadow = true;
    fg.add(westWing);

    // East wing mass (x ∈ [13.6, 21], z ∈ [-1.5, 16.5])
    const eastWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.4, floorH, 18.0)), stuccoMat);
    eastWing.position.set(17.3, floorH / 2, 7.5);
    eastWing.castShadow = true;
    eastWing.receiveShadow = true;
    fg.add(eastWing);

    // Projecting horizontal concrete floor-band spandrel at top of each floor
    const spandrelMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(42.3, 0.28, 10.26)), pilasterMat);
    spandrelMain.position.set(0, floorH - 0.14, -4.5);
    spandrelMain.castShadow = true;
    spandrelMain.receiveShadow = true;
    fg.add(spandrelMain);

    const spandrelW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.68, 0.28, 18.26)), pilasterMat);
    spandrelW.position.set(-17.3, floorH - 0.14, 7.5);
    spandrelW.castShadow = true;
    spandrelW.receiveShadow = true;
    fg.add(spandrelW);

    const spandrelE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.68, 0.28, 18.26)), pilasterMat);
    spandrelE.position.set(17.3, floorH - 0.14, 7.5);
    spandrelE.castShadow = true;
    spandrelE.receiveShadow = true;
    fg.add(spandrelE);

    // Vertical projecting concrete pilasters on the central courtyard facade (z = 0.5)
    for (const px of pilasterXs) {
      if (Math.abs(px) > 13.6 && Math.abs(px) < 20.8) continue;
      const pil = new THREE.Mesh(pilasterGeo, pilasterMat);
      pil.position.set(px, floorH / 2, 0.56);
      pil.castShadow = true;
      pil.receiveShadow = true;
      fg.add(pil);
    }

    // Courtyard-facing bays of central block (x ∈ [-13.6, 13.6])
    const courtyardBays: [number, number][] = [
      [-11.7, 3.3],
      [-7.9, 3.3],
      [-4.1, 3.3],
      [0, 3.9],
      [4.1, 3.3],
      [7.9, 3.3],
      [11.7, 3.3],
    ];
    courtyardBays.forEach(([bx, bw], bi) => {
      // High horizontal clerestory louver strip just below the spandrel
      addClerestoryBand(fg, bw, bx, floorH - 0.52, 0.52, 0);

      // Center bay special treatments
      if (bi === 3) {
        if (f === 0) {
          // Ground floor main entrance double doors
          const surround = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 2.75, 0.26)), pilasterMat);
          surround.position.set(0, 1.38, 0.52);
          fg.add(surround);

          const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 2.52, 0.14)), doorWoodMat);
          door.position.set(0, 1.26, 0.6);
          fg.add(door);

          const glassL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 1.55, 0.06)), glassMat);
          glassL.position.set(-0.52, 1.48, 0.66);
          fg.add(glassL);

          const glassR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 1.55, 0.06)), glassMat);
          glassR.position.set(0.52, 1.48, 0.66);
          fg.add(glassR);

          const mullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.52, 0.18)), steelMat);
          mullion.position.set(0, 1.26, 0.62);
          fg.add(mullion);
        } else if (f === 1) {
          addSlitWindow(fg, -1.25, 1.85, 0.52, 0);
          addSlitWindow(fg, 1.25, 1.85, 0.52, 0);
          // Subtle round school clock
          const clockRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 24)), darkFrameMat);
          clockRing.rotation.x = Math.PI / 2;
          clockRing.position.set(0, 1.95, 0.56);
          fg.add(clockRing);
          const clockFace = new THREE.Mesh(
            trackGeo(new THREE.CircleGeometry(0.4, 24)),
            trackMat(new THREE.MeshBasicMaterial({ map: textures.clockFace }))
          );
          clockFace.position.set(0, 1.95, 0.61);
          fg.add(clockFace);
        } else {
          // 2nd floor Library center bay: pair of taller reading windows + slate-navy library plaque
          addSlitWindow(fg, -1.35, 1.85, 0.52, 0);
          addSlitWindow(fg, 1.35, 1.85, 0.52, 0);
          const libBoard = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(2.4, 0.72, 0.1)),
            darkFrameMat
          );
          libBoard.position.set(0, 1.95, 0.56);
          fg.add(libBoard);
          const libFace = new THREE.Mesh(
            trackGeo(new THREE.PlaneGeometry(2.26, 0.58)),
            trackMat(new THREE.MeshBasicMaterial({ map: textures.librarySign }))
          );
          libFace.position.set(0, 1.95, 0.62);
          fg.add(libFace);
        }
        return;
      }

      // Ground floor bay 4 (x = 4.1): framed Arabic notice board & gooseneck floodlight behind flagpole (as in photo)
      if (f === 0 && bi === 4) {
        const boardFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 1.04, 0.1)), darkFrameMat);
        boardFrame.position.set(bx - 0.35, 1.72, 0.56);
        fg.add(boardFrame);
        const boardFace = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(1.56, 0.88)),
          trackMat(new THREE.MeshBasicMaterial({ map: textures.noticeBoard }))
        );
        boardFace.position.set(bx - 0.35, 1.72, 0.62);
        fg.add(boardFace);
        addSlitWindow(fg, bx + 1.08, 1.78, 0.52, 0);
        return;
      }

      // Signature asymmetric tall narrow recessed vertical slit windows (matching photo rhythm)
      const offsetDir = (bi + f) % 2 === 0 ? -1 : 1;
      addSlitWindow(fg, bx + offsetDir * 0.96, 1.82, 0.52, 0);
      if (bi === 0 || bi === 6) {
        addSlitWindow(fg, bx - offsetDir * 0.82, 1.82, 0.52, 0);
      }
    });

    // Side & inner courtyard walls of West wing (inner face at x = -13.6) and East wing (inner face at x = 13.6)
    for (const wz of wingPilasterXs) {
      if (wz < 0.8) continue;
      const pilW = new THREE.Mesh(pilasterGeo, pilasterMat);
      pilW.rotation.y = Math.PI / 2;
      pilW.position.set(-13.54, floorH / 2, wz);
      pilW.castShadow = true;
      pilW.receiveShadow = true;
      fg.add(pilW);

      // Skip center East-wing pilaster on 2nd floor so the mural spans cleanly without a divider
      if (!(f === 2 && Math.abs(wz - 9.3) < 0.05)) {
        const pilE = new THREE.Mesh(pilasterGeo, pilasterMat);
        pilE.rotation.y = Math.PI / 2;
        pilE.position.set(13.54, floorH / 2, wz);
        pilE.castShadow = true;
        pilE.receiveShadow = true;
        fg.add(pilE);
      }
    }

    const wingBayZs = [3.9, 7.5, 11.1, 14.7];
    wingBayZs.forEach((bz, bi) => {
      // West wing inner face (+X)
      addClerestoryBand(fg, 3.15, -13.58, floorH - 0.52, bz, Math.PI / 2);
      if (f === 0 && bi === 2) {
        const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 2.35, 0.14)), doorWoodMat);
        door.rotation.y = Math.PI / 2;
        door.position.set(-13.56, 1.18, 12.2);
        fg.add(door);
      } else {
        addSlitWindow(fg, -13.58, 1.82, bz + (bi % 2 === 0 ? -0.85 : 0.85), Math.PI / 2);
      }

      // East wing inner face (-X)
      const isMuralZone = f === 2 && (bi === 1 || bi === 2);
      if (!isMuralZone) {
        addClerestoryBand(fg, 3.15, 13.58, floorH - 0.52, bz, -Math.PI / 2);
      }
      if (f === 0 && bi === 2) {
        const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 2.35, 0.14)), doorWoodMat);
        door.rotation.y = -Math.PI / 2;
        door.position.set(13.56, 1.18, 12.2);
        fg.add(door);
      } else if (!isMuralZone) {
        addSlitWindow(fg, 13.58, 1.82, bz + (bi % 2 === 0 ? 0.85 : -0.85), -Math.PI / 2);
      }
    });

    // South end facades of West and East wings (facing z = 16.5 toward the street)
    [-17.3, 17.3].forEach((wx) => {
      addClerestoryBand(fg, 5.8, wx, floorH - 0.52, 16.52, 0);
      addSlitWindow(fg, wx - 1.9, 1.82, 16.52, 0);
      addSlitWindow(fg, wx + 1.9, 1.82, 16.52, 0);
      const pilL = new THREE.Mesh(pilasterGeo, pilasterMat);
      pilL.position.set(wx - 3.55, floorH / 2, 16.56);
      fg.add(pilL);
      const pilR = new THREE.Mesh(pilasterGeo, pilasterMat);
      pilR.position.set(wx + 3.55, floorH / 2, 16.56);
      fg.add(pilR);
    });

    // Back (north) facade minimal slits & clerestory for aerial/orbit completeness
    for (let bx = -16; bx <= 16; bx += 6.4) {
      addClerestoryBand(fg, 5.2, bx, floorH - 0.52, -9.52, Math.PI);
      addSlitWindow(fg, bx, 1.82, -9.52, Math.PI);
    }
  }

  // Finalize per-floor InstancedMesh batches
  floorBatches.forEach((buckets, fg) => {
    (Object.keys(buckets) as BatchKey[]).forEach((key) => {
      const list = buckets[key];
      if (list.length === 0) return;
      const im = new THREE.InstancedMesh(unitBoxGeo, batchMats[key], list.length);
      for (let i = 0; i < list.length; i++) {
        im.setMatrixAt(i, list[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      im.receiveShadow = key === 'pilaster' || key === 'recess';
      im.computeBoundingSphere();
      fg.add(im);
    });
  });

  // Curved gooseneck courtyard floodlight on 1st floor facade above the notice board (as in photo)
  const lampCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.75, 0.35, 0.55),
    new THREE.Vector3(3.75, 1.25, 0.85),
    new THREE.Vector3(3.75, 1.55, 1.48),
    new THREE.Vector3(3.75, 1.42, 1.72),
  ]);
  const lampArm = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(lampCurve, 14, 0.035, 8, false)), steelMat);
  lampArm.castShadow = true;
  floorGroups[1].add(lampArm);
  const lampHood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.28)), darkFrameMat);
  lampHood.position.set(3.75, 1.38, 1.76);
  lampHood.rotation.x = 0.35;
  floorGroups[1].add(lampHood);

  // Covered concrete arcade / walkway along ground floor of the central block (open at center)
  const addArcadeSection = (xMin: number, xMax: number) => {
    const w = xMax - xMin;
    const cx = (xMin + xMax) / 2;
    const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.26, 2.7)), concreteLightMat);
    slab.position.set(cx, 3.16, 1.85);
    slab.castShadow = true;
    slab.receiveShadow = true;
    floorGroups[0].add(slab);

    // Subtle shadowed fascia trim
    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.04, 0.34, 0.16)), pilasterMat);
    fascia.position.set(cx, 3.2, 3.16);
    fascia.castShadow = true;
    floorGroups[0].add(fascia);
  };
  addArcadeSection(-13.6, -2.35);
  addArcadeSection(2.35, 13.6);

  // Slim square white concrete arcade columns (clear of portals at z = 4.2 and students at z = 2.2)
  const colGeo = trackGeo(new THREE.BoxGeometry(0.28, 3.04, 0.28));
  for (const cx of [-12.0, -9.0, -6.0, -3.0, 3.0, 6.0, 9.0, 12.0]) {
    const col = new THREE.Mesh(colGeo, concreteLightMat);
    col.position.set(cx, 1.52, 2.95);
    col.castShadow = true;
    col.receiveShadow = true;
    floorGroups[0].add(col);
  }

  // East wing shallow entrance awning & West wing shallow entrance awning
  [-13.0, 13.0].forEach((ax) => {
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.2, 3.2)), pilasterMat);
    awning.position.set(ax, 2.98, 12.2);
    awning.castShadow = true;
    floorGroups[0].add(awning);
  });

  // Foreground elevated West-wing gallery balcony + weathered concrete parapet + dark-gray metal railing
  // (echoes the exact foreground-left parapet & railing from the real photo!)
  const balcSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.24, 15.8)), weatheredParapetMat);
  balcSlab.position.set(-13.02, 0.12, 8.6);
  balcSlab.castShadow = true;
  balcSlab.receiveShadow = true;
  floorGroups[1].add(balcSlab);

  const balcParapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.44, 15.8)), weatheredParapetMat);
  balcParapet.position.set(-12.52, 0.44, 8.6);
  balcParapet.castShadow = true;
  balcParapet.receiveShadow = true;
  floorGroups[1].add(balcParapet);

  const balcCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.08, 15.85)), curbMat);
  balcCap.position.set(-12.52, 0.68, 8.6);
  floorGroups[1].add(balcCap);

  const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.06, 15.8)), railingMat);
  topRail.position.set(-12.52, 1.18, 8.6);
  topRail.castShadow = true;
  floorGroups[1].add(topRail);

  const botRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.04, 15.8)), railingMat);
  botRail.position.set(-12.52, 0.78, 8.6);
  floorGroups[1].add(botRail);

  // Instanced dark-gray flat-bar vertical railing pickets
  const picketCount = 62;
  const pickets = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(0.035, 0.42, 0.035)),
    railingMat,
    picketCount
  );
  for (let i = 0; i < picketCount; i++) {
    const pz = 0.85 + (15.5 * i) / (picketCount - 1);
    _dummy.position.set(-12.52, 0.98, pz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    pickets.setMatrixAt(i, _dummy.matrix);
  }
  pickets.castShadow = true;
  pickets.computeBoundingSphere();
  floorGroups[1].add(pickets);

  // East wing upper recessed mural terrace (floorGroups[2], facing -X into courtyard — as in photo!)
  const muralFrameTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.24, 7.6)), concreteLightMat);
  muralFrameTop.position.set(13.18, 3.22, 9.3);
  muralFrameTop.castShadow = true;
  floorGroups[2].add(muralFrameTop);

  const muralLedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.28, 7.6)), pilasterMat);
  muralLedge.position.set(13.22, 0.22, 9.3);
  muralLedge.castShadow = true;
  floorGroups[2].add(muralLedge);

  const muralBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 2.55, 7.0)), concreteLightMat);
  muralBack.position.set(13.52, 1.78, 9.3);
  floorGroups[2].add(muralBack);

  const muralPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.8, 2.38)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.mural,
        roughness: 0.78,
        metalness: 0.02,
      })
    )
  );
  muralPlane.rotation.y = -Math.PI / 2;
  muralPlane.position.set(13.45, 1.78, 9.3);
  floorGroups[2].add(muralPlane);

  // Flat modernist roof decks & recessed light-gray concrete parapets
  const addFlatRoof = (w: number, d: number, x: number, z: number) => {
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.18, d)), roofMat);
    deck.position.set(x, 0.09, z);
    deck.receiveShadow = true;
    roofGroup.add(deck);

    const ph = 0.48;
    const pt = 0.34;
    const north = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.1, ph, pt)), parapetMat);
    north.position.set(x, ph / 2, z - d / 2 + pt / 2);
    roofGroup.add(north);

    const south = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.1, ph, pt)), parapetMat);
    south.position.set(x, ph / 2, z + d / 2 - pt / 2);
    roofGroup.add(south);

    const west = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pt, ph, d + 0.1)), parapetMat);
    west.position.set(x - w / 2 + pt / 2, ph / 2, z);
    roofGroup.add(west);

    const east = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pt, ph, d + 0.1)), parapetMat);
    east.position.set(x + w / 2 - pt / 2, ph / 2, z);
    roofGroup.add(east);
  };
  addFlatRoof(42.2, 10.2, 0, -4.5);
  addFlatRoof(7.6, 18.2, -17.3, 7.5);
  addFlatRoof(7.6, 18.2, 17.3, 7.5);

  // Minimalist rooftop staircase bulkheads (authentic Tunisian lycée skyline)
  [-17.3, 0, 17.3].forEach((bx) => {
    const bh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.35, 3.6)), parapetMat);
    bh.position.set(bx, 0.68, -4.8);
    bh.castShadow = true;
    roofGroup.add(bh);
  });

  // ---------------------------------------------------------------------------
  // 3. Courtyard Flagpole & Exact Official Waving Tunisian Flag at (0, 6.2)
  // ---------------------------------------------------------------------------
  const poleX = 0;
  const poleZ = 6.2;

  const poleShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 3.2)), contactShadowMat);
  poleShadow.rotation.x = -Math.PI / 2;
  poleShadow.position.set(poleX, 0.128, poleZ);
  world.add(poleShadow);

  // Minimalist low two-step white/gray concrete base (no giant blue medallion)
  const step1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.02, 0.14, 24)), concreteLightMat);
  step1.position.set(poleX, 0.19, poleZ);
  step1.castShadow = true;
  step1.receiveShadow = true;
  world.add(step1);

  const step2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 0.64, 0.14, 24)), pilasterMat);
  step2.position.set(poleX, 0.33, poleZ);
  step2.castShadow = true;
  step2.receiveShadow = true;
  world.add(step2);

  const poleHeight = 11.4;
  const poleMast = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.105, poleHeight, 14)),
    steelMat
  );
  poleMast.position.set(poleX, 0.4 + poleHeight / 2, poleZ);
  poleMast.castShadow = true;
  world.add(poleMast);

  const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 14, 14)), brassMat);
  finial.position.set(poleX, 0.4 + poleHeight + 0.08, poleZ);
  world.add(finial);

  const flagHolder = new THREE.Group();
  flagHolder.position.set(poleX + 0.08, 10.35, poleZ);
  world.add(flagHolder);

  const flagW = 3.45;
  const flagH = 2.3;
  const flagGeometry = trackGeo(new THREE.PlaneGeometry(flagW, flagH, 24, 14));
  flagGeometry.translate(flagW / 2, 0, 0);
  // Clamp any floating-point -0 / tiny negative X to 0 so Math.pow never produces NaN
  const fPos = flagGeometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    if (fPos.getX(i) < 0) fPos.setX(i, 0);
  }
  fPos.needsUpdate = true;
  flagGeometry.computeBoundingSphere();
  if (flagGeometry.boundingSphere) {
    flagGeometry.boundingSphere.radius += 0.65;
  }
  const flagBasePositions = new Float32Array(fPos.array as ArrayLike<number>);

  const flagMesh = new THREE.Mesh(
    flagGeometry,
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.flag,
        roughness: 0.62,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    )
  );
  flagMesh.frustumCulled = false;
  flagMesh.castShadow = true;
  flagHolder.add(flagMesh);

  // ---------------------------------------------------------------------------
  // 4. Two Rectangular Recessed Soil Garden Beds & Two Circular Ring Planters
  // ---------------------------------------------------------------------------
  const addSoilBed = (cx: number, cz: number, w: number, d: number) => {
    const soil = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - 0.16, d - 0.16)), soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(cx, 0.132, cz);
    soil.receiveShadow = true;
    world.add(soil);

    // Flush slim weathered concrete perimeter curb
    const ch = 0.055;
    const ct = 0.13;
    const north = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, ch, ct)), curbMat);
    north.position.set(cx, 0.12 + ch / 2, cz - d / 2 + ct / 2);
    north.receiveShadow = true;
    world.add(north);

    const south = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, ch, ct)), curbMat);
    south.position.set(cx, 0.12 + ch / 2, cz + d / 2 - ct / 2);
    south.receiveShadow = true;
    world.add(south);

    const west = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ct, ch, d - ct * 2)), curbMat);
    west.position.set(cx - w / 2 + ct / 2, 0.12 + ch / 2, cz);
    west.receiveShadow = true;
    world.add(west);

    const east = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ct, ch, d - ct * 2)), curbMat);
    east.position.set(cx + w / 2 - ct / 2, 0.12 + ch / 2, cz);
    east.receiveShadow = true;
    world.add(east);
  };

  // Bed A (West) & Bed B (East) — exact collider alignment
  addSoilBed(-7.2, 8.4, 7.6, 4.4);
  addSoilBed(7.2, 8.4, 7.6, 4.4);

  // Circular white concrete ring-bench planter profile (LatheGeometry — matches foreground-right of photo!)
  const ringProfile = [
    new THREE.Vector2(1.48, 0.0),
    new THREE.Vector2(1.94, 0.0),
    new THREE.Vector2(1.94, 0.12),
    new THREE.Vector2(2.04, 0.15),
    new THREE.Vector2(2.05, 0.46),
    new THREE.Vector2(1.99, 0.5),
    new THREE.Vector2(1.52, 0.5),
    new THREE.Vector2(1.48, 0.45),
    new THREE.Vector2(1.48, 0.0),
  ];
  const ringGeo = trackGeo(new THREE.LatheGeometry(ringProfile, 40));
  const plinthGeo = trackGeo(new THREE.CylinderGeometry(1.97, 1.92, 0.13, 36));
  const circleSoilGeo = trackGeo(new THREE.CircleGeometry(1.52, 32));
  const circleShadowGeo = trackGeo(new THREE.PlaneGeometry(5.2, 5.2));

  const addCircularPlanter = (cx: number, cz: number) => {
    const shadow = new THREE.Mesh(circleShadowGeo, contactShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(cx, 0.126, cz);
    world.add(shadow);

    const plinth = new THREE.Mesh(plinthGeo, concretePlinthMat);
    plinth.position.set(cx, 0.12 + 0.065, cz);
    plinth.receiveShadow = true;
    world.add(plinth);

    const ring = new THREE.Mesh(ringGeo, concreteLightMat);
    ring.position.set(cx, 0.12, cz);
    ring.castShadow = true;
    ring.receiveShadow = true;
    world.add(ring);

    const soil = new THREE.Mesh(circleSoilGeo, soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(cx, 0.12 + 0.34, cz);
    soil.receiveShadow = true;
    world.add(soil);
  };

  // Planter 1 (SW) & Planter 2 (SE)
  addCircularPlanter(-7.0, 16.0);
  addCircularPlanter(7.0, 16.0);

  // ---------------------------------------------------------------------------
  // 5. Whitewashed-Trunk Trimmed Ficus Trees (Composite + Instanced Foliage)
  // ---------------------------------------------------------------------------
  interface TreeSpec {
    x: number;
    z: number;
    baseY: number;
    scale: number;
    seed: number;
    openBowl: boolean;
  }
  const treeSpecs: TreeSpec[] = [
    { x: -9.1, z: 8.4, baseY: 0.13, scale: 1.02, seed: 11, openBowl: false },
    { x: -5.3, z: 8.4, baseY: 0.13, scale: 1.08, seed: 23, openBowl: false },
    { x: 5.3, z: 8.4, baseY: 0.13, scale: 1.0, seed: 37, openBowl: false },
    { x: 9.1, z: 8.4, baseY: 0.13, scale: 1.06, seed: 53, openBowl: false },
    { x: -7.0, z: 16.0, baseY: 0.45, scale: 1.12, seed: 71, openBowl: true },
    { x: 7.0, z: 16.0, baseY: 0.45, scale: 1.14, seed: 89, openBowl: true },
  ];

  // Deterministic pseudo-random helper
  const seeded = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  const leafShades = ['#243614', '#31491b', '#3e5c22', '#4d702a', '#5d8233'];
  const leafInstances: { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3; shade: string }[] = [];

  const trunkShadowGeo = trackGeo(new THREE.PlaneGeometry(4.4, 4.4));

  treeSpecs.forEach((t) => {
    const tg = new THREE.Group();
    tg.position.set(t.x, t.baseY, t.z);
    tg.scale.setScalar(t.scale);
    world.add(tg);

    // Soft ground contact shadow under the canopy
    const sh = new THREE.Mesh(trunkShadowGeo, contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    tg.add(sh);

    // Flared lime-whitewashed lower trunk + root buttress
    const flare = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 0.4, 10)), whitewashMat);
    flare.position.y = 0.19;
    flare.castShadow = true;
    flare.receiveShadow = true;
    tg.add(flare);

    const trunkH = t.openBowl ? 1.48 : 1.62;
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.2, trunkH, 10)),
      whitewashMat
    );
    trunk.position.y = 0.34 + trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tg.add(trunk);

    // 4-5 V-forked spreading primary limbs (whitewashed lower collar -> gray-brown bark upper)
    const limbCount = t.openBowl ? 5 : 4;
    for (let i = 0; i < limbCount; i++) {
      const ang = (i / limbCount) * Math.PI * 2 + t.seed * 0.17;
      const tilt = t.openBowl ? 0.72 + seeded(t.seed + i) * 0.14 : 0.62 + seeded(t.seed + i) * 0.14;
      const limbLen = 1.05 + seeded(t.seed + i * 3) * 0.28;

      const lower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, limbLen * 0.46, 7)), whitewashMat);
      lower.position.set(
        Math.cos(ang) * Math.sin(tilt) * (limbLen * 0.23),
        0.32 + trunkH + Math.cos(tilt) * (limbLen * 0.2),
        Math.sin(ang) * Math.sin(tilt) * (limbLen * 0.23)
      );
      lower.rotation.order = 'YXZ';
      lower.rotation.y = -ang + Math.PI / 2;
      lower.rotation.x = tilt;
      lower.castShadow = true;
      tg.add(lower);

      const upper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.08, limbLen * 0.66, 7)), barkMat);
      upper.position.set(
        Math.cos(ang) * Math.sin(tilt) * (limbLen * 0.72),
        0.32 + trunkH + Math.cos(tilt) * (limbLen * 0.64),
        Math.sin(ang) * Math.sin(tilt) * (limbLen * 0.72)
      );
      upper.rotation.order = 'YXZ';
      upper.rotation.y = -ang + Math.PI / 2;
      upper.rotation.x = tilt + 0.1;
      upper.castShadow = true;
      tg.add(upper);

      // Secondary spreading fork twigs reaching into the wide umbrella rim
      [-0.45, 0.45].forEach((da) => {
        const twigAng = ang + da;
        const twig = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.048, 0.78, 6)), barkMat);
        twig.position.set(
          Math.cos(twigAng) * 1.12,
          0.32 + trunkH + 0.86,
          Math.sin(twigAng) * 1.12
        );
        twig.rotation.order = 'YXZ';
        twig.rotation.y = -twigAng + Math.PI / 2;
        twig.rotation.x = tilt + 0.34;
        tg.add(twig);
      });
    }

    // Collect crisp, flat-shaded small leafy tufts into a single InstancedMesh
    if (t.openBowl) {
      // Iconic wide undulating ring/hollow-bowl crown (matches foreground-right tree in photo)
      const outerN = 46;
      for (let i = 0; i < outerN; i++) {
        const ang = (i / outerN) * Math.PI * 2 + (seeded(t.seed + i * 7) - 0.5) * 0.28;
        const rad = 1.18 + seeded(t.seed + i * 11) * 0.72;
        const cy = 2.86 + seeded(t.seed + i * 13) * 0.48;
        const sx = 0.38 + seeded(t.seed + i * 17) * 0.3;
        const sy = 0.28 + seeded(t.seed + i * 19) * 0.22;
        const sz = 0.38 + seeded(t.seed + i * 23) * 0.3;
        const shadeIdx = cy > 3.22 ? 4 : cy > 3.08 ? 3 : cy > 2.96 ? 2 : 1;
        leafInstances.push({
          pos: new THREE.Vector3(
            t.x + Math.cos(ang) * rad * t.scale,
            t.baseY + cy * t.scale,
            t.z + Math.sin(ang) * rad * t.scale
          ),
          rot: new THREE.Euler(seeded(i + t.seed) * 3.1, seeded(i * 5 + t.seed) * 3.1, seeded(i * 2 + t.seed) * 3.1),
          scale: new THREE.Vector3(sx * t.scale, sy * t.scale, sz * t.scale),
          shade: leafShades[shadeIdx],
        });
      }
      // Crisp shadowed underside skirt framing the open sunlit hollow bowl center
      const innerN = 20;
      for (let i = 0; i < innerN; i++) {
        const ang = (i / innerN) * Math.PI * 2 + 0.19;
        const rad = 0.85 + seeded(t.seed + i * 29) * 0.52;
        const cy = 2.6 + seeded(t.seed + i * 31) * 0.22;
        leafInstances.push({
          pos: new THREE.Vector3(
            t.x + Math.cos(ang) * rad * t.scale,
            t.baseY + cy * t.scale,
            t.z + Math.sin(ang) * rad * t.scale
          ),
          rot: new THREE.Euler(seeded(i * 3) * 2.5, ang, seeded(i * 4) * 2.5),
          scale: new THREE.Vector3(0.42 * t.scale, 0.26 * t.scale, 0.42 * t.scale),
          shade: leafShades[i % 2],
        });
      }
    } else {
      // Wide dense pruned flat-topped umbrella crown (matches the 4 rectangular-bed ficus trees)
      const count = 56;
      for (let i = 0; i < count; i++) {
        const ang = i * 2.39996 + t.seed;
        const rNorm = Math.sqrt((i + 0.35) / count);
        const rad = rNorm * 1.68;
        // Flat trimmed top with subtle inverted-cone tapered underside like the photo
        const isLowerRim = i % 4 === 0 && rNorm > 0.5;
        const cy = isLowerRim
          ? 2.72 + seeded(t.seed + i * 5) * 0.22
          : 3.08 + (1 - rNorm * rNorm * 0.35) * 0.26 + (seeded(t.seed + i * 5) - 0.5) * 0.24;
        const sx = 0.4 + seeded(t.seed + i * 7) * 0.28;
        const sy = 0.26 + seeded(t.seed + i * 11) * 0.2;
        const sz = 0.4 + seeded(t.seed + i * 13) * 0.28;
        const shadeIdx = isLowerRim ? 0 : cy > 3.24 ? 4 : cy > 3.12 ? 3 : cy > 3.0 ? 2 : 1;
        leafInstances.push({
          pos: new THREE.Vector3(
            t.x + Math.cos(ang) * rad * t.scale,
            t.baseY + cy * t.scale,
            t.z + Math.sin(ang) * rad * t.scale
          ),
          rot: new THREE.Euler(seeded(i + t.seed) * 3.1, seeded(i * 7 + t.seed) * 3.1, seeded(i * 3 + t.seed) * 3.1),
          scale: new THREE.Vector3(sx * t.scale, sy * t.scale, sz * t.scale),
          shade: leafShades[shadeIdx],
        });
      }
    }
  });

  const foliageMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.IcosahedronGeometry(0.92, 0)),
    foliageWhiteMat,
    leafInstances.length
  );
  leafInstances.forEach((inst, i) => {
    _dummy.position.copy(inst.pos);
    _dummy.rotation.copy(inst.rot);
    _dummy.scale.copy(inst.scale);
    _dummy.updateMatrix();
    foliageMesh.setMatrixAt(i, _dummy.matrix);
    _color.set(inst.shade);
    foliageMesh.setColorAt(i, _color);
  });
  foliageMesh.castShadow = true;
  foliageMesh.receiveShadow = true;
  if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
  foliageMesh.computeBoundingSphere();
  world.add(foliageMesh);

  // ---------------------------------------------------------------------------
  // 6. Front Street Perimeter Wall, Double Blue Metal Entrance Gate & Guardhouse
  // ---------------------------------------------------------------------------
  const wallZ = 24.0;
  const addFrontWallSegment = (xMin: number, xMax: number) => {
    const w = xMax - xMin;
    const cx = (xMin + xMax) / 2;

    const baseWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.35, 0.42)), ivoryWallMat);
    baseWall.position.set(cx, 0.12 + 0.675, wallZ);
    baseWall.castShadow = true;
    baseWall.receiveShadow = true;
    world.add(baseWall);

    // Subtle Nabeul ceramic tile frieze band along outer street side
    const frieze = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.1, 0.28, 0.46)), tileFriezeMat);
    frieze.position.set(cx, 0.12 + 1.12, wallZ);
    world.add(frieze);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.08, 0.12, 0.54)), concreteLightMat);
    cap.position.set(cx, 0.12 + 1.4, wallZ);
    world.add(cap);

    // Top iron railing bar & vertical pickets
    const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.06, 0.06)), gateMetalBlueMat);
    topBar.position.set(cx, 0.12 + 2.48, wallZ);
    world.add(topBar);

    const pCount = Math.floor(w / 0.42);
    const fencePickets = new THREE.InstancedMesh(
      trackGeo(new THREE.BoxGeometry(0.032, 1.05, 0.032)),
      gateMetalBlueMat,
      pCount
    );
    for (let i = 0; i < pCount; i++) {
      const px = xMin + 0.25 + ((w - 0.5) * i) / Math.max(1, pCount - 1);
      _dummy.position.set(px, 0.12 + 1.96, wallZ);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      fencePickets.setMatrixAt(i, _dummy.matrix);
    }
    fencePickets.computeBoundingSphere();
    world.add(fencePickets);
  };
  addFrontWallSegment(-26.8, -3.25);
  addFrontWallSegment(3.25, 26.8);

  // Side perimeter walls closing the West & East campus edges
  [-26.8, 26.8].forEach((sx) => {
    const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 2.55, 34.4)), ivoryWallMat);
    sw.position.set(sx, 0.12 + 1.275, 7.0);
    sw.castShadow = true;
    sw.receiveShadow = true;
    world.add(sw);
  });

  // Main gate monumental pillars & overhead lintel with Arabic sign
  [-3.25, 3.25].forEach((gx) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 4.45, 0.86)), ivoryWallMat);
    pillar.position.set(gx, 0.12 + 2.225, wallZ);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    world.add(pillar);

    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.34, 0.92)), nabeulBlueMat);
    band.position.set(gx, 0.12 + 3.65, wallZ);
    world.add(band);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.22, 1.04)), concreteLightMat);
    cap.position.set(gx, 0.12 + 4.5, wallZ);
    world.add(cap);
  });

  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 1.18, 1.12)), nabeulBlueMat);
  lintel.position.set(0, 0.12 + 4.98, wallZ);
  lintel.castShadow = true;
  world.add(lintel);

  const signMat = trackMat(new THREE.MeshBasicMaterial({ map: textures.entranceSign }));
  const signFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.7, 0.94)), signMat);
  signFront.position.set(0, 0.12 + 4.98, wallZ + 0.57);
  world.add(signFront);

  const signBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.7, 0.94)), signMat);
  signBack.rotation.y = Math.PI;
  signBack.position.set(0, 0.12 + 4.98, wallZ - 0.57);
  world.add(signBack);

  // Double blue metal entrance gate leaves (pivots at x = ±2.86, z = 24.0)
  const buildGateLeaf = (dir: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(dir * -2.86, 0.12, wallZ);
    world.add(pivot);

    const leafW = 2.8;
    const leafH = 3.25;
    const cx = dir * (leafW / 2);

    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, leafH, 0.08)), gateMetalBlueMat);
    frame.position.set(cx, leafH / 2, 0);
    frame.castShadow = true;
    pivot.add(frame);

    const lowerPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW - 0.28, 1.15, 0.12)), gateAccentBlueMat);
    lowerPanel.position.set(cx, 0.72, 0);
    pivot.add(lowerPanel);

    const upperPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW - 0.28, 1.55, 0.11)), gateMetalBlueMat);
    upperPanel.position.set(cx, 2.24, 0);
    pivot.add(upperPanel);

    const barGeo = trackGeo(new THREE.BoxGeometry(0.055, 1.6, 0.15));
    for (let i = 1; i <= 5; i++) {
      const bx = dir * (0.28 + ((leafW - 0.56) * i) / 6);
      const bar = new THREE.Mesh(barGeo, gateAccentBlueMat);
      bar.position.set(bx, 2.24, 0);
      pivot.add(bar);
    }

    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 10)), brassMat);
    handle.position.set(dir * (leafW - 0.22), 1.38, 0.12);
    pivot.add(handle);

    const medallion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16)), brassMat);
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(cx, 2.24, 0);
    pivot.add(medallion);

    return pivot;
  };
  const leftGatePivot = buildGateLeaf(1);
  const rightGatePivot = buildGateLeaf(-1);

  // Guardhouse inside the main gate at (6.8, 0.12, 21.2)
  const guardGroup = new THREE.Group();
  guardGroup.position.set(6.8, 0.12, 21.2);
  world.add(guardGroup);

  const ghBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 2.65, 2.6)), stuccoMat);
  ghBody.position.y = 1.325;
  ghBody.castShadow = true;
  ghBody.receiveShadow = true;
  guardGroup.add(ghBody);

  const ghRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.55, 0.26, 3.05)), parapetMat);
  ghRoof.position.y = 2.75;
  ghRoof.castShadow = true;
  guardGroup.add(ghRoof);

  const ghWinFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.95, 0.1)), glassMat);
  ghWinFront.position.set(0, 1.55, 1.28);
  guardGroup.add(ghWinFront);

  const ghWinSide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.95, 1.45)), glassMat);
  ghWinSide.position.set(-1.53, 1.55, 0);
  guardGroup.add(ghWinSide);

  // ---------------------------------------------------------------------------
  // 7. Authentic Nabeul Neighborhood Skyline (Apartments, Date Palms & Cypress)
  // ---------------------------------------------------------------------------
  const neighborBuildings: { x: number; z: number; w: number; h: number; d: number; tint: string }[] = [
    { x: -30, z: -38, w: 18, h: 17, d: 12, tint: '#e4e7ea' },
    { x: -8, z: -42, w: 16, h: 15, d: 11, tint: '#ece7dc' },
    { x: 14, z: -44, w: 22, h: 20, d: 13, tint: '#e2e5e8' },
    { x: 38, z: -40, w: 16, h: 18, d: 12, tint: '#dfd5c3' },
    { x: 54, z: -32, w: 14, h: 16, d: 12, tint: '#e6e8ea' },
    { x: -46, z: -16, w: 14, h: 15, d: 18, tint: '#e7e2d8' },
    { x: -48, z: 12, w: 14, h: 13, d: 18, tint: '#dfe3e6' },
    { x: 48, z: -6, w: 14, h: 16, d: 20, tint: '#e8e4dc' },
    { x: 50, z: 18, w: 14, h: 14, d: 16, tint: '#e1e5e8' },
  ];

  neighborBuildings.forEach((b) => {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.neighborFacade,
        color: b.tint,
        roughness: 0.9,
        metalness: 0.02,
      })
    );
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(b.w, b.h, b.d)), mat);
    mesh.position.set(b.x, b.h / 2, b.z);
    mesh.receiveShadow = true;
    world.add(mesh);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(b.w + 0.3, 0.35, b.d + 0.3)), parapetMat);
    roof.position.set(b.x, b.h + 0.17, b.z);
    world.add(roof);
  });

  // Tall Mediterranean date palms beyond the perimeter & along Avenue Ali Belhouane
  const frondGeo = trackGeo(new THREE.PlaneGeometry(0.95, 3.2, 2, 5));
  const frPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < frPos.count; i++) {
    const y = frPos.getY(i);
    const t = (y + 1.6) / 3.2; // 0 at stem base -> 1 at tip
    const taper = Math.sin(Math.max(0.05, Math.min(1, t)) * Math.PI);
    frPos.setX(i, frPos.getX(i) * (0.25 + taper * 0.9));
    frPos.setZ(i, -t * t * 1.15); // graceful droop
  }
  frondGeo.translate(0, 1.5, 0);
  frondGeo.computeVertexNormals();

  const addDatePalm = (x: number, z: number, height: number, lean = 0.05) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    world.add(pg);

    const segs = 5;
    for (let i = 0; i < segs; i++) {
      const sh = height / segs;
      const rBot = 0.28 - i * 0.025;
      const rTop = 0.25 - i * 0.025;
      const seg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rTop, rBot, sh + 0.06, 8)), palmBarkMat);
      seg.position.set(lean * i * i * 0.22, sh * (i + 0.5), 0);
      seg.rotation.z = -lean * (i + 0.5) * 0.35;
      pg.add(seg);
    }

    const crownX = lean * (segs - 1) * (segs - 1) * 0.22;
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Mesh(frondGeo, palmFrondMat);
      f.position.set(crownX, height, 0);
      f.rotation.order = 'YXZ';
      f.rotation.y = (i / 8) * Math.PI * 2;
      f.rotation.x = 0.72 + (i % 2) * 0.24;
      pg.add(f);
    }
  };

  addDatePalm(18, -22, 10.5, 0.06);
  addDatePalm(-24, -20, 12.2, -0.04);
  addDatePalm(33, -24, 11.4, 0.05);
  addDatePalm(-14, 26.8, 7.6, -0.03);
  addDatePalm(14, 26.8, 7.8, 0.03);
  addDatePalm(-24, 39.2, 8.2, 0.04);
  addDatePalm(24, 39.2, 8.0, -0.04);

  // Dark Mediterranean cypress & olive silhouettes in the far background garden
  const cypressSpots: [number, number, number][] = [
    [-2.5, -24, 9.2],
    [6.5, -25, 7.8],
    [28, -22, 8.6],
    [35, -18, 9.8],
    [-34, -24, 8.8],
    [-32, 6, 7.4],
    [32, -2, 8.2],
  ];
  const cypressGeo = trackGeo(new THREE.ConeGeometry(1.15, 1, 8));
  cypressSpots.forEach(([cx, cz, ch]) => {
    const c = new THREE.Mesh(cypressGeo, cypressMat);
    c.scale.set(1, ch, 1);
    c.position.set(cx, ch / 2 + 0.6, cz);
    world.add(c);
  });

  // ---------------------------------------------------------------------------
  // 8. Morning Flag Ceremony Assembly Group (hidden by default, zero overlap)
  // ---------------------------------------------------------------------------
  const assemblyGroup = new THREE.Group();
  assemblyGroup.visible = false;
  world.add(assemblyGroup);

  const aTotal = 34; // 2 blocks of 4x4 students + director + flag-bearer
  const aLegs = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.095, 0.68, 6)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#1b2432', roughness: 0.88 })),
    aTotal
  );
  const aTorso = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(0.38, 0.62, 0.22)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 })),
    aTotal
  );
  const aHead = new THREE.InstancedMesh(
    trackGeo(new THREE.SphereGeometry(0.155, 8, 8)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#d8b498', roughness: 0.78 })),
    aTotal
  );

  const aPalette = ['#1f2937', '#1e3a5f', '#4b5563', '#6b2137', '#334155', '#e5e7eb'];
  let ai = 0;
  const placeAssemblyPerson = (x: number, z: number, rotY: number, coat: string, sc = 1) => {
    _dummy.rotation.set(0, rotY, 0);
    _dummy.scale.setScalar(sc);
    _dummy.position.set(x, 0.12 + 0.34 * sc, z);
    _dummy.updateMatrix();
    aLegs.setMatrixAt(ai, _dummy.matrix);

    _dummy.position.set(x, 0.12 + 0.96 * sc, z);
    _dummy.updateMatrix();
    aTorso.setMatrixAt(ai, _dummy.matrix);
    _color.set(coat);
    aTorso.setColorAt(ai, _color);

    _dummy.position.set(x, 0.12 + 1.44 * sc, z);
    _dummy.updateMatrix();
    aHead.setMatrixAt(ai, _dummy.matrix);
    ai++;
  };

  for (const side of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const px = side * (1.35 + c * 0.85);
        const pz = 11.4 + r * 1.45;
        placeAssemblyPerson(px, pz, Math.PI, aPalette[(r * 4 + c + (side > 0 ? 2 : 0)) % aPalette.length], 0.96);
      }
    }
  }
  placeAssemblyPerson(0, 10.2, Math.PI, '#0f223d', 1.06); // Director
  placeAssemblyPerson(-1.25, 6.2, Math.PI / 2, '#164d94', 1.0); // Flag-bearer

  [aLegs, aTorso, aHead].forEach((m) => {
    m.castShadow = true;
    m.computeBoundingSphere();
    assemblyGroup.add(m);
  });
  if (aTorso.instanceColor) aTorso.instanceColor.needsUpdate = true;

  // ---------------------------------------------------------------------------
  // 9. Raycast Layer 1 Proxy Boxes for All 9 Clickable Building Zones
  // ---------------------------------------------------------------------------
  const raycastTargets: THREE.Mesh[] = [];
  const proxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const addZoneProxy = (
    zoneId: BuildingZoneId,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), proxyMat);
    m.position.set(x, y, z);
    m.userData.zoneId = zoneId;
    m.layers.set(1);
    world.add(m);
    raycastTargets.push(m);
  };

  addZoneProxy('gate', 8.5, 5.2, 2.2, 0, 2.7, 24.0);
  addZoneProxy('flagpole', 2.6, 12.2, 2.6, 0, 6.2, 6.2);
  addZoneProxy('director_office', 4.6, 3.4, 2.0, 0, 1.85, 0.8);
  addZoneProxy('supervisors_office', 2.4, 3.4, 4.8, -13.4, 1.85, 12.2);
  addZoneProxy('teachers_room', 2.4, 3.4, 4.8, 13.4, 1.85, 12.2);
  addZoneProxy('library', 8.0, 3.4, 2.4, 0, baseY + floorH * 2 + 1.8, 0.8);
  addZoneProxy('ground', 42.0, 3.4, 10.2, 0, baseY + 1.75, -4.5);
  addZoneProxy('first', 42.0, 3.4, 10.2, 0, baseY + floorH + 1.75, -4.5);
  addZoneProxy('second', 42.0, 3.4, 10.2, 0, baseY + floorH * 2 + 1.75, -4.5);

  return {
    exteriorGroup: world,
    textures,
    leftGatePivot,
    rightGatePivot,
    flagHolder,
    flagGeometry,
    flagBasePositions,
    floorGroups,
    roofGroup,
    assemblyGroup,
    raycastTargets,
    sunLight,
    hemiLight,
    skyColor,
    dispose: () => {
      scene.remove(world);
      textures.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
