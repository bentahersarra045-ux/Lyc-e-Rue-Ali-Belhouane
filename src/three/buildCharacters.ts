import * as THREE from 'three';
import type { Language } from '../types/school';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  updateLabel?: (lang: Language) => void;
  dispose: () => void;
}

export interface CharacterColors {
  coat: string;
  shirt: string;
  pants: string;
  hair: string;
  skin?: string;
}

export function createNameplateSprite(
  titleAr: string,
  titleFr: string,
  subAr: string,
  subFr: string,
  accent = '#c8962e'
): { sprite: THREE.Sprite; update: (lang: Language) => void; dispose: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 140;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (lang: Language) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Rounded dark-blue institutional badge
    const r = 22;
    const x = 14;
    const y = 14;
    const w = canvas.width - 28;
    const h = canvas.height - 28;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(11, 25, 44, 0.9)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.direction = lang === 'ar' ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 32px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(lang === 'ar' ? titleAr : titleFr, canvas.width / 2, 54);

    ctx.fillStyle = '#f0c254';
    ctx.font = '600 24px "IBM Plex Sans Arabic", "Cairo", sans-serif';
    ctx.fillText(lang === 'ar' ? subAr : subFr, canvas.width / 2, 96);

    tex.needsUpdate = true;
  };

  draw('ar');

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.45, 0.68, 1);

  return {
    sprite,
    update: draw,
    dispose: () => {
      tex.dispose();
      mat.dispose();
    },
  };
}

export function buildCharacterRig(
  colors: CharacterColors,
  label?: { titleAr: string; titleFr: string; subAr: string; subFr: string }
): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const skinMat = tm(new THREE.MeshStandardMaterial({ color: colors.skin ?? '#dfbaa0', roughness: 0.72 }));
  const coatMat = tm(new THREE.MeshStandardMaterial({ color: colors.coat, roughness: 0.68 }));
  const shirtMat = tm(new THREE.MeshStandardMaterial({ color: colors.shirt, roughness: 0.78 }));
  const pantsMat = tm(new THREE.MeshStandardMaterial({ color: colors.pants, roughness: 0.82 }));
  const hairMat = tm(new THREE.MeshStandardMaterial({ color: colors.hair, roughness: 0.86 }));
  const shoeMat = tm(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.52 }));

  // Legs pivoted near hip (y = 0.74)
  const legGeo = tg(new THREE.CylinderGeometry(0.085, 0.072, 0.72, 8));
  legGeo.translate(0, -0.36, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.11, 0.76, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.11, 0.76, 0);
  rightLeg.castShadow = true;

  // Shoes attached to bottom of legs
  const shoeGeo = tg(new THREE.BoxGeometry(0.15, 0.09, 0.24));
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.71, 0.05);
  leftLeg.add(leftShoe);
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.71, 0.05);
  rightLeg.add(rightShoe);
  body.add(leftLeg, rightLeg);

  // Torso jacket & shirt collar
  const torso = new THREE.Mesh(tg(new THREE.BoxGeometry(0.42, 0.64, 0.24)), coatMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  body.add(torso);

  const collar = new THREE.Mesh(tg(new THREE.BoxGeometry(0.14, 0.28, 0.255)), shirtMat);
  collar.position.set(0, 1.24, 0.005);
  body.add(collar);

  // Arms pivoted at shoulder (y = 1.34)
  const armGeo = tg(new THREE.CylinderGeometry(0.068, 0.058, 0.56, 8));
  armGeo.translate(0, -0.26, 0);
  const leftArm = new THREE.Mesh(armGeo, coatMat);
  leftArm.position.set(-0.27, 1.34, 0);
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(armGeo, coatMat);
  rightArm.position.set(0.27, 1.34, 0);
  rightArm.castShadow = true;

  const handGeo = tg(new THREE.SphereGeometry(0.06, 7, 7));
  const lh = new THREE.Mesh(handGeo, skinMat);
  lh.position.set(0, -0.54, 0);
  leftArm.add(lh);
  const rh = new THREE.Mesh(handGeo, skinMat);
  rh.position.set(0, -0.54, 0);
  rightArm.add(rh);
  body.add(leftArm, rightArm);

  // Neck & head
  const neck = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8)), skinMat);
  neck.position.y = 1.44;
  body.add(neck);

  const head = new THREE.Mesh(tg(new THREE.SphereGeometry(0.175, 12, 12)), skinMat);
  head.position.y = 1.62;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    tg(new THREE.SphereGeometry(0.184, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    hairMat
  );
  hair.position.set(0, 1.65, -0.015);
  body.add(hair);

  // Optional floating nameplate sprite
  let labelHandle: ReturnType<typeof createNameplateSprite> | undefined;
  if (label) {
    labelHandle = createNameplateSprite(
      label.titleAr,
      label.titleFr,
      label.subAr,
      label.subFr
    );
    labelHandle.sprite.position.set(0, 2.28, 0);
    root.add(labelHandle.sprite);
  }

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    updateLabel: labelHandle?.update,
    dispose: () => {
      labelHandle?.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
