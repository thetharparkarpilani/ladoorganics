/**
 * Pre-rendered offscreen sprite stamps for zero-GC, GPU-friendly 60fps/120fps
 * farm particle effects (golden pollen motes, glowing fireflies, 4-point star
 * glitter). Drawn once at mount so each rAF frame uses cheap drawImage() calls
 * instead of per-particle shadowBlur, gradients, or path tessellation.
 */

export interface FarmSpriteAtlas {
  pollen: HTMLCanvasElement;
  firefly: HTMLCanvasElement;
  starMorning: HTMLCanvasElement;
  starNight: HTMLCanvasElement;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return [c, c.getContext("2d")];
}

function renderOrb(
  size: number,
  coreColor: string,
  midColor: string,
  edgeColor: string
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size);
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, coreColor);
  g.addColorStop(0.28, midColor);
  g.addColorStop(1, edgeColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function renderStar(size: number, coreColor: string, glowColor: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size);
  if (!ctx) return c;
  const r = size * 0.5;

  // Soft outer halo
  const halo = ctx.createRadialGradient(r, r, 0, r, r, r);
  halo.addColorStop(0, glowColor);
  halo.addColorStop(0.42, glowColor.replace(/[\d.]+\)$/, "0.18)"));
  halo.addColorStop(1, "rgba(255, 240, 180, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point luxury star core
  ctx.save();
  ctx.translate(r, r);
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  const outer = r * 0.72;
  const inner = r * 0.19;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return c;
}

export function createFarmSpriteAtlas(): FarmSpriteAtlas {
  return {
    pollen: renderOrb(
      32,
      "rgba(255, 248, 214, 0.96)",
      "rgba(233, 199, 107, 0.52)",
      "rgba(233, 199, 107, 0)"
    ),
    firefly: renderOrb(
      40,
      "rgba(255, 248, 196, 1)",
      "rgba(182, 232, 134, 0.58)",
      "rgba(120, 200, 96, 0)"
    ),
    starMorning: renderStar(40, "rgba(255, 246, 206, 0.98)", "rgba(233, 199, 107, 0.52)"),
    starNight: renderStar(40, "rgba(255, 250, 224, 1)", "rgba(255, 224, 128, 0.68)"),
  };
}

export function isConstrainedDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const cores = navigator.hardwareConcurrency || 8;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return cores <= 4 || Boolean(conn?.saveData);
}
