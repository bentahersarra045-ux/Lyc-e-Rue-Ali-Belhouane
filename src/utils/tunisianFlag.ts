/**
 * Exact official Flag of Tunisia (Law No. 99-56 of 30 June 1999).
 * Ratio 3:2. Red field (#E70013), centered white circle (diameter = H/2),
 * centered red crescent enclosing a red 5-pointed star pointing toward the hoist.
 * (Distinct from Turkey's flag: Tunisia uses a RED crescent and star inside a WHITE disk.)
 */
export const TUNISIA_RED = '#E70013';
export const TUNISIA_WHITE = '#FFFFFF';

export function drawTunisianFlagOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  // 1. Official crimson red background
  ctx.fillStyle = TUNISIA_RED;
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const unit = height / 80; // Official reference canvas: 120 x 80

  // 2. Centered pure white circle (r = 20 units -> diameter = H/2)
  ctx.beginPath();
  ctx.arc(cx, cy, 20 * unit, 0, Math.PI * 2);
  ctx.fillStyle = TUNISIA_WHITE;
  ctx.fill();

  // 3. Red outer disk of the crescent (r = 15 units -> 3/16 H)
  ctx.beginPath();
  ctx.arc(cx, cy, 15 * unit, 0, Math.PI * 2);
  ctx.fillStyle = TUNISIA_RED;
  ctx.fill();

  // 4. White inner cutout shifted toward the fly (+4 units -> 1/20 H, r = 12 units -> 3/20 H)
  ctx.beginPath();
  ctx.arc(cx + 4 * unit, cy, 12 * unit, 0, Math.PI * 2);
  ctx.fillStyle = TUNISIA_WHITE;
  ctx.fill();

  // 5. Red 5-pointed star centered at (cx + 4, cy), outer r = 9 units (9/80 H),
  //    one vertex pointing straight left (Math.PI) into the crescent belly
  const starCx = cx + 4 * unit;
  const starCy = cy;
  const outerR = 9 * unit;
  const innerR = outerR * (Math.sin(Math.PI / 10) / Math.sin((3 * Math.PI) / 10));

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = starCx + Math.cos(angle) * r;
    const py = starCy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = TUNISIA_RED;
  ctx.fill();
}

export function getTunisianStarPoints(): string {
  // In official viewBox="-60 -40 120 80"
  const cx = 4;
  const cy = 0;
  const outerR = 9;
  const innerR = outerR * (Math.sin(Math.PI / 10) / Math.sin((3 * Math.PI) / 10));
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(3)},${(cy + Math.sin(angle) * r).toFixed(3)}`);
  }
  return pts.join(' ');
}
