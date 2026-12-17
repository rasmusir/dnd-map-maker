import type { FloorType, RoomElement } from '../core/types';

const STROKE = '#c4c4c4';

/** Deterministic RNG so a room's texture is stable across frames and zoom. */
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;

/** One hand-drawn-ish stroke: jittered endpoints and a bowed midpoint. */
function sketchLine(
  ctx: CanvasRenderingContext2D,
  rand: Rand,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  amp: number = 1.5,
): void {
  const j = () => (rand() - 0.5) * 2 * amp;
  ctx.beginPath();
  ctx.moveTo(x1 + j(), y1 + j());
  ctx.quadraticCurveTo((x1 + x2) / 2 + j() * 1.5, (y1 + y2) / 2 + j() * 1.5, x2 + j(), y2 + j());
  ctx.stroke();
}

function drawWood(ctx: CanvasRenderingContext2D, room: RoomElement, rand: Rand): void {
  const plankH = 18;
  const plankW = 72;
  const bottom = room.y + room.height;
  const right = room.x + room.width;

  // Horizontal plank borders
  for (let y = room.y + plankH; y < bottom; y += plankH) {
    sketchLine(ctx, rand, room.x, y, right, y);
  }

  // Staggered vertical seams between planks
  let row = 0;
  for (let y = room.y; y < bottom; y += plankH, row++) {
    const y2 = Math.min(y + plankH, bottom);
    const offset = (row % 2) * (plankW / 2) + rand() * 12;
    for (let x = room.x + offset; x < right; x += plankW) {
      if (x <= room.x + 2) continue;
      sketchLine(ctx, rand, x, y + 2, x, y2 - 2, 1);
    }
  }
}

function drawPaved(ctx: CanvasRenderingContext2D, room: RoomElement, rand: Rand): void {
  const paveW = 36;
  const paveH = 22;
  const bottom = room.y + room.height;
  const right = room.x + room.width;

  let row = 0;
  for (let y = room.y; y < bottom; y += paveH, row++) {
    const y2 = Math.min(y + paveH, bottom);
    if (y > room.y) {
      sketchLine(ctx, rand, room.x, y, right, y);
    }
    const offset = (row % 2) * (paveW / 2);
    for (let x = room.x + offset; x < right; x += paveW) {
      if (x <= room.x + 2) continue;
      sketchLine(ctx, rand, x, y + 1, x, y2 - 1, 1);
    }
  }
}

function drawCobble(ctx: CanvasRenderingContext2D, room: RoomElement, rand: Rand): void {
  const rx = 9;
  const ry = 6;
  const sx = 22;
  const sy = 15;
  const right = room.x + room.width;
  const bottom = room.y + room.height;

  let row = 0;
  for (let y = room.y + sy / 2; y < bottom; y += sy, row++) {
    const offset = (row % 2) * (sx / 2);
    for (let x = room.x + sx / 2 + offset; x < right + sx / 2; x += sx) {
      ctx.beginPath();
      ctx.ellipse(
        x + (rand() - 0.5) * 3,
        y + (rand() - 0.5) * 3,
        rx + rand() * 1.5,
        ry + rand() * 1.5,
        (rand() - 0.5) * 0.3,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }
}

/** Draw a room's optional floor texture, clipped to the room's rectangle. */
export function drawFloorTexture(ctx: CanvasRenderingContext2D, room: RoomElement): void {
  const floor: FloorType | undefined = room.floor;
  if (!floor) return;
  const rand = mulberry32(hashString(room.id));

  ctx.save();
  ctx.beginPath();
  ctx.rect(room.x, room.y, room.width, room.height);
  ctx.clip();
  ctx.strokeStyle = STROKE;
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';

  switch (floor) {
    case 'wood':
      drawWood(ctx, room, rand);
      break;
    case 'cobble':
      drawCobble(ctx, room, rand);
      break;
    case 'paved':
      drawPaved(ctx, room, rand);
      break;
  }

  ctx.restore();
}
