import * as THREE from 'three';
import { drawTunisianFlagOnCanvas } from '../utils/tunisianFlag';

export interface SchoolTextures {
  flag: THREE.CanvasTexture;
  entranceSign: THREE.CanvasTexture;
  librarySign: THREE.CanvasTexture;
  noticeBoard: THREE.CanvasTexture;
  mural: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  plaster: THREE.CanvasTexture;
  courtyard: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  neighborFacade: THREE.CanvasTexture;
  nabeulTile: THREE.CanvasTexture;
  road: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  redrawArabicSigns: () => void;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Fast alpha-blended speckling via ImageData (avoids tens of thousands of CSS fillRect calls on mobile)
function addSpecks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  stepX: number,
  stepY: number,
  palette: [number, number, number, number][],
  sizeFn: (i: number) => [number, number]
) {
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const pLen = palette.length;
  for (let i = 0; i < count; i++) {
    const x0 = (i * stepX) % w;
    const y0 = (i * stepY) % h;
    const [sr, sg, sb, sa] = palette[i % pLen];
    const inv = 1 - sa;
    const [sw, sh] = sizeFn(i);
    for (let dy = 0; dy < sh; dy++) {
      const y = y0 + dy;
      if (y >= h) break;
      const row = y * w;
      for (let dx = 0; dx < sw; dx++) {
        const x = x0 + dx;
        if (x >= w) break;
        const idx = (row + x) * 4;
        data[idx] = sr * sa + data[idx] * inv;
        data[idx + 1] = sg * sa + data[idx + 1] * inv;
        data[idx + 2] = sb * sa + data[idx + 2] * inv;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function configureColorTexture(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, Math.max(1, maxAniso));
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function drawEntranceSign(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#f2f4f6';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#1b5399';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.strokeStyle = '#c8962e';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#1b5399';
  ctx.font = '700 34px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('الجمهورية التونسية  ·  وزارة التربية', w / 2, h * 0.32);

  ctx.strokeStyle = '#c8962e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.25, h * 0.48);
  ctx.lineTo(w * 0.75, h * 0.48);
  ctx.stroke();

  ctx.fillStyle = '#0f2744';
  ctx.font = '800 56px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('معهد شارع علي بالهوان بنابل', w / 2, h * 0.72);
}

function drawLibrarySign(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#243447';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 50px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('المكتبة المدرسية', w / 2, h * 0.54);
}

function drawNoticeBoard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Framed courtyard commemorative / info plaque mounted beside the flagpole (as in photo)
  ctx.fillStyle = '#dfe4e8';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(24, 24, w - 48, h - 48);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1e293b';
  ctx.font = '800 34px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('معهد شارع علي بالهوان', w / 2, h * 0.42);
  ctx.fillStyle = '#475569';
  ctx.font = '600 24px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('نابل · ساحة العلم', w / 2, h * 0.72);
}

function drawCourtyardMural(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Expressive abstract ochre-yellow, slate-charcoal & white upper-facade mural (upper-right in photo)
  ctx.fillStyle = '#d8dce0';
  ctx.fillRect(0, 0, w, h);

  // Soft muted background blocks
  ctx.fillStyle = '#c5ccd4';
  ctx.fillRect(0, 0, w * 0.45, h);
  ctx.fillStyle = '#5c6470';
  ctx.beginPath();
  ctx.moveTo(w * 0.35, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w * 0.22, h);
  ctx.closePath();
  ctx.fill();

  // Warm ochre-yellow sweeping organic crescent / silhouette on left
  ctx.fillStyle = '#d6a43c';
  ctx.beginPath();
  ctx.moveTo(w * 0.08, h * 0.05);
  ctx.quadraticCurveTo(w * 0.42, h * 0.0, w * 0.48, h * 0.46);
  ctx.quadraticCurveTo(w * 0.38, h * 0.88, w * 0.05, h * 0.94);
  ctx.closePath();
  ctx.fill();

  // Golden inner highlight
  ctx.fillStyle = '#e5be62';
  ctx.beginPath();
  ctx.ellipse(w * 0.24, h * 0.42, w * 0.14, h * 0.28, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Stylized pale light diagonal rays & dove/abstract forms on right
  ctx.fillStyle = '#e9ecef';
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h * 0.62);
  ctx.quadraticCurveTo(w * 0.62, h * 0.18, w * 0.88, h * 0.12);
  ctx.lineTo(w * 0.96, h * 0.38);
  ctx.quadraticCurveTo(w * 0.68, h * 0.56, w * 0.46, h * 0.88);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#d4a33c';
  ctx.beginPath();
  ctx.moveTo(w * 0.52, h * 0.72);
  ctx.quadraticCurveTo(w * 0.72, h * 0.58, w * 0.86, h * 0.86);
  ctx.lineTo(w * 0.48, h * 0.95);
  ctx.closePath();
  ctx.fill();

  // Charcoal expressive contour arcs
  ctx.strokeStyle = '#343a42';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h * 0.82);
  ctx.quadraticCurveTo(w * 0.42, h * 0.38, w * 0.76, h * 0.22);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.12);
  ctx.quadraticCurveTo(w * 0.58, h * 0.52, w * 0.82, h * 0.74);
  ctx.stroke();

  // Subtle recessed architectural border
  ctx.strokeStyle = '#b4bcc4';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);
}

export function createSchoolTextures(maxAniso: number): SchoolTextures {
  // 1. Exact official Tunisian flag (3:2)
  const [flagCanvas, flagCtx] = makeCanvas(768, 512);
  drawTunisianFlagOnCanvas(flagCtx, 768, 512);
  const flag = configureColorTexture(new THREE.CanvasTexture(flagCanvas), maxAniso);

  // 2. Main entrance Arabic sign
  const [signCanvas, signCtx] = makeCanvas(1024, 256);
  drawEntranceSign(signCtx, 1024, 256);
  const entranceSign = configureColorTexture(new THREE.CanvasTexture(signCanvas), maxAniso);

  // 3. 2nd floor Library plaque
  const [libCanvas, libCtx] = makeCanvas(512, 128);
  drawLibrarySign(libCtx, 512, 128);
  const librarySign = configureColorTexture(new THREE.CanvasTexture(libCanvas), maxAniso);

  // 4. Courtyard wall-mounted plaque beside flagpole
  const [nbCanvas, nbCtx] = makeCanvas(512, 256);
  drawNoticeBoard(nbCtx, 512, 256);
  const noticeBoard = configureColorTexture(new THREE.CanvasTexture(nbCanvas), maxAniso);

  // 5. Upper-wing artistic mural (ochre/slate/white)
  const [muralCanvas, muralCtx] = makeCanvas(768, 384);
  drawCourtyardMural(muralCtx, 768, 384);
  const mural = configureColorTexture(new THREE.CanvasTexture(muralCanvas), maxAniso);

  // 6. Facade clock face
  const [clockCanvas, clockCtx] = makeCanvas(256, 256);
  clockCtx.fillStyle = '#f2f4f6';
  clockCtx.beginPath();
  clockCtx.arc(128, 128, 122, 0, Math.PI * 2);
  clockCtx.fill();
  clockCtx.strokeStyle = '#334155';
  clockCtx.lineWidth = 10;
  clockCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const inner = i % 3 === 0 ? 86 : 98;
    clockCtx.strokeStyle = i % 3 === 0 ? '#0f172a' : '#64748b';
    clockCtx.lineWidth = i % 3 === 0 ? 6 : 3;
    clockCtx.beginPath();
    clockCtx.moveTo(128 + Math.cos(a) * inner, 128 + Math.sin(a) * inner);
    clockCtx.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
    clockCtx.stroke();
  }
  clockCtx.strokeStyle = '#0f172a';
  clockCtx.lineWidth = 8;
  clockCtx.lineCap = 'round';
  clockCtx.beginPath();
  clockCtx.moveTo(128, 128);
  clockCtx.lineTo(128 - 44, 128 + 38);
  clockCtx.stroke();
  clockCtx.lineWidth = 5;
  clockCtx.beginPath();
  clockCtx.moveTo(128, 128);
  clockCtx.lineTo(128 - 42, 128 - 70);
  clockCtx.stroke();
  const clockFace = configureColorTexture(new THREE.CanvasTexture(clockCanvas), maxAniso);

  // 7. Modernist cool off-white / pale concrete-gray stucco (matches real photo facade)
  const [plasterCanvas, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#dde1e5';
  pCtx.fillRect(0, 0, 256, 256);
  addSpecks(
    pCtx,
    256,
    256,
    4200,
    73,
    151,
    [
      [255, 255, 255, 0.22],
      [130, 138, 148, 0.11],
    ],
    () => [2, 2]
  );
  // Subtle vertical rain-weathering streak variation
  for (let i = 0; i < 18; i++) {
    const sx = (i * 47) % 256;
    pCtx.fillStyle = i % 2 === 0 ? 'rgba(120,126,134,0.035)' : 'rgba(255,255,255,0.04)';
    pCtx.fillRect(sx, 0, 6, 256);
  }
  const plaster = configureColorTexture(new THREE.CanvasTexture(plasterCanvas), maxAniso, 4, 2);

  // 8. Authentic warm pinkish-beige courtyard concrete paving with broad pale expansion strips
  const [courtCanvas, cCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#c8beb6';
  cCtx.fillRect(0, 0, 512, 512);
  // Subtle mottled dusty concrete surface variation
  addSpecks(
    cCtx,
    512,
    512,
    9000,
    89,
    173,
    [
      [218, 210, 202, 0.18],
      [154, 142, 134, 0.13],
      [186, 172, 162, 0.12],
    ],
    (i) => {
      const r = 1 + (i % 3);
      return [r, r];
    }
  );
  // Soft pale dusty patches (natural sun/foot traffic wear)
  for (let i = 0; i < 14; i++) {
    const px = (i * 137) % 512;
    const py = (i * 211) % 512;
    const g = cCtx.createRadialGradient(px, py, 4, px, py, 55 + (i % 4) * 18);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(214,205,196,0.18)' : 'rgba(148,136,126,0.1)');
    g.addColorStop(1, 'rgba(200,190,182,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(0, 0, 512, 512);
  }
  // Broad pale light-gray concrete expansion bands defining the large courtyard grid
  cCtx.fillStyle = 'rgba(222,216,210,0.68)';
  cCtx.fillRect(0, 0, 512, 14);
  cCtx.fillRect(0, 0, 14, 512);
  cCtx.fillRect(0, 252, 512, 8);
  cCtx.fillRect(252, 0, 8, 512);
  // Fine expansion joint seams
  cCtx.strokeStyle = 'rgba(116,108,102,0.42)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(1, 1, 510, 510);
  cCtx.beginPath();
  cCtx.moveTo(256, 0);
  cCtx.lineTo(256, 512);
  cCtx.moveTo(0, 256);
  cCtx.lineTo(512, 256);
  cCtx.stroke();
  const courtyard = configureColorTexture(new THREE.CanvasTexture(courtCanvas), maxAniso, 5, 4);

  // 9. Compacted sandy olive-brown dry soil for rectangular & circular tree beds
  const [soilCanvas, sCtx] = makeCanvas(512, 512);
  sCtx.fillStyle = '#8a8061';
  sCtx.fillRect(0, 0, 512, 512);
  addSpecks(
    sCtx,
    512,
    512,
    12000,
    67,
    199,
    [
      [164, 152, 118, 0.28],
      [92, 84, 60, 0.26],
      [118, 112, 78, 0.2],
      [84, 96, 52, 0.14],
    ],
    (i) => [2 + (i % 2), 2]
  );
  // Darker damp/shaded edge border vignette along curb
  const edgeGrad = sCtx.createRadialGradient(256, 256, 120, 256, 256, 360);
  edgeGrad.addColorStop(0, 'rgba(166,154,120,0.16)');
  edgeGrad.addColorStop(1, 'rgba(66,60,42,0.42)');
  sCtx.fillStyle = edgeGrad;
  sCtx.fillRect(0, 0, 512, 512);
  const soil = configureColorTexture(new THREE.CanvasTexture(soilCanvas), maxAniso, 1, 1);

  // 10. Tunisian Nabeul neighborhood apartment facade (white/sand plaster + small dark windows)
  const [nfCanvas, nfCtx] = makeCanvas(256, 256);
  nfCtx.fillStyle = '#e5e3de';
  nfCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const ry = 22 + row * 58;
    // Subtle floor line
    nfCtx.fillStyle = 'rgba(140,144,148,0.25)';
    nfCtx.fillRect(0, ry - 10, 256, 3);
    for (let col = 0; col < 4; col++) {
      const cx = 18 + col * 60;
      nfCtx.fillStyle = '#3c4550';
      nfCtx.fillRect(cx, ry, 28, 30);
      nfCtx.strokeStyle = '#c8c6c0';
      nfCtx.lineWidth = 2;
      nfCtx.strokeRect(cx, ry, 28, 30);
      nfCtx.fillStyle = '#62707e';
      nfCtx.fillRect(cx + 3, ry + 3, 10, 12);
    }
  }
  const neighborFacade = configureColorTexture(new THREE.CanvasTexture(nfCanvas), maxAniso, 2, 1);

  // 11. Subtle Nabeul tile trim (used only on front street perimeter wall)
  const [tileCanvas, tCtx] = makeCanvas(256, 64);
  tCtx.fillStyle = '#f2f4f6';
  tCtx.fillRect(0, 0, 256, 64);
  tCtx.fillStyle = '#1b5399';
  tCtx.fillRect(0, 0, 256, 8);
  tCtx.fillRect(0, 56, 256, 8);
  for (let i = 0; i < 4; i++) {
    const cx = i * 64 + 32;
    const cy = 32;
    tCtx.fillStyle = '#1d5ba6';
    tCtx.beginPath();
    tCtx.moveTo(cx, cy - 16);
    tCtx.lineTo(cx + 20, cy);
    tCtx.lineTo(cx, cy + 16);
    tCtx.lineTo(cx - 20, cy);
    tCtx.closePath();
    tCtx.fill();
    tCtx.fillStyle = '#d4a234';
    tCtx.beginPath();
    tCtx.arc(cx, cy, 6, 0, Math.PI * 2);
    tCtx.fill();
  }
  const nabeulTile = configureColorTexture(new THREE.CanvasTexture(tileCanvas), maxAniso, 10, 1);

  // 12. Avenue Ali Belhouane asphalt road
  const [roadCanvas, rCtx] = makeCanvas(512, 256);
  rCtx.fillStyle = '#434952';
  rCtx.fillRect(0, 0, 512, 256);
  addSpecks(
    rCtx,
    512,
    256,
    3000,
    97,
    53,
    [
      [255, 255, 255, 0.04],
      [0, 0, 0, 0.08],
    ],
    () => [2, 2]
  );
  rCtx.fillStyle = '#e7e4dc';
  for (let x = 24; x < 512; x += 96) {
    rCtx.fillRect(x, 122, 54, 12);
  }
  const road = configureColorTexture(new THREE.CanvasTexture(roadCanvas), maxAniso, 14, 1);

  // 13. Mediterranean dry-green surrounding garden grass
  const [grassCanvas, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#7c8d62';
  gCtx.fillRect(0, 0, 256, 256);
  addSpecks(
    gCtx,
    256,
    256,
    5000,
    61,
    113,
    [
      [92, 110, 66, 0.35],
      [138, 148, 108, 0.28],
      [168, 158, 120, 0.2],
    ],
    () => [3, 2]
  );
  const grass = configureColorTexture(new THREE.CanvasTexture(grassCanvas), maxAniso, 28, 28);

  // 14. Soft radial contact shadow decal
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csg = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  csg.addColorStop(0, 'rgba(20, 22, 26, 0.42)');
  csg.addColorStop(0.6, 'rgba(20, 22, 26, 0.16)');
  csg.addColorStop(1, 'rgba(20, 22, 26, 0)');
  csCtx.fillStyle = csg;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csCanvas);
  contactShadow.needsUpdate = true;

  const all = [
    flag,
    entranceSign,
    librarySign,
    noticeBoard,
    mural,
    clockFace,
    plaster,
    courtyard,
    soil,
    neighborFacade,
    nabeulTile,
    road,
    grass,
    contactShadow,
  ];

  return {
    flag,
    entranceSign,
    librarySign,
    noticeBoard,
    mural,
    clockFace,
    plaster,
    courtyard,
    soil,
    neighborFacade,
    nabeulTile,
    road,
    grass,
    contactShadow,
    redrawArabicSigns: () => {
      drawEntranceSign(signCtx, 1024, 256);
      entranceSign.needsUpdate = true;
      drawLibrarySign(libCtx, 512, 128);
      librarySign.needsUpdate = true;
      drawNoticeBoard(nbCtx, 512, 256);
      noticeBoard.needsUpdate = true;
    },
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
