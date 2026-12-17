import type { FloorType, RoomElement } from '../core/types';
import { hash2, hLinePoints, strokePoints, vLinePoints } from './sketch.ts';

const STROKE = '#c4c4c4';

const mod2 = (n: number): number => ((n % 2) + 2) % 2;

/*
 * All layout functions below are pure functions of GLOBAL grid indices.
 * A feature (plank row, seam, stone) therefore looks identical no matter
 * which room draws it, so neighboring rooms with the same floor tile
 * seamlessly across their shared edges.
 */

const PLANK_H = 18;
const PLANK_W = 72;

/** Global y of plank row boundary k; spacing varies between 10 and 26 units. */
export function plankRowY(k: number): number {
  return k * PLANK_H + (hash2(k, 0, 21) - 0.5) * 5;
}

/** Global x of seam m within plank row k. */
export function plankSeamX(k: number, m: number): number {
  const offset = mod2(k) * (PLANK_W / 2) + hash2(k, 0, 22) * 12;
  return m * PLANK_W + offset;
}

const PAVE_H = 22;
const PAVE_W = 36;

export function paveRowY(k: number): number {
  return k * PAVE_H + (hash2(k, 0, 31) - 0.5) * 2.5;
}

export function paveSeamX(k: number, m: number): number {
  const offset = mod2(k) * (PAVE_W / 2) + (hash2(k, 0, 32) - 0.5) * 4;
  return m * PAVE_W + offset;
}

const COBBLE_SX = 22;
const COBBLE_SY = 15;

/** Global geometry of the cobblestone at column c, row r. */
export function cobbleStone(c: number, r: number) {
  return {
    x: c * COBBLE_SX + COBBLE_SX / 2 + mod2(r) * (COBBLE_SX / 2) + (hash2(c, r, 11) - 0.5) * 2.5,
    y: r * COBBLE_SY + COBBLE_SY / 2 + (hash2(c, r, 12) - 0.5) * 2,
    rx: 9 + hash2(c, r, 13) * 1.5,
    ry: 6 + hash2(c, r, 14) * 1,
    rot: (hash2(c, r, 15) - 0.5) * 0.25,
  };
}

function drawWood(ctx: CanvasRenderingContext2D, room: RoomElement): void {
  const right = room.x + room.width;
  const bottom = room.y + room.height;
  const k0 = Math.floor(room.y / PLANK_H) - 1;
  const k1 = Math.ceil(bottom / PLANK_H) + 1;

  for (let k = k0; k <= k1; k++) {
    const y = plankRowY(k);
    if (y > room.y && y < bottom) {
      strokePoints(ctx, hLinePoints(y, room.x, right, { salt: 1000 + k, amp: 1.2 }));
    }

    const yTop = plankRowY(k);
    const yBot = plankRowY(k + 1);
    const m0 = Math.floor(room.x / PLANK_W) - 1;
    const m1 = Math.ceil(right / PLANK_W) + 1;
    for (let m = m0; m <= m1; m++) {
      const x = plankSeamX(k, m);
      if (x <= room.x + 2 || x >= right - 2) continue;
      strokePoints(
        ctx,
        vLinePoints(x, Math.max(yTop + 2, room.y), Math.min(yBot - 2, bottom), {
          salt: 2000 + k * 7 + m,
          amp: 0.8,
          step: 16,
        }),
      );
    }
  }
}

function drawPaved(ctx: CanvasRenderingContext2D, room: RoomElement): void {
  const right = room.x + room.width;
  const bottom = room.y + room.height;
  const k0 = Math.floor(room.y / PAVE_H) - 1;
  const k1 = Math.ceil(bottom / PAVE_H) + 1;

  for (let k = k0; k <= k1; k++) {
    const y = paveRowY(k);
    if (y > room.y && y < bottom) {
      strokePoints(ctx, hLinePoints(y, room.x, right, { salt: 3000 + k, amp: 0.9 }));
    }

    const yTop = paveRowY(k);
    const yBot = paveRowY(k + 1);
    const m0 = Math.floor(room.x / PAVE_W) - 1;
    const m1 = Math.ceil(right / PAVE_W) + 1;
    for (let m = m0; m <= m1; m++) {
      const x = paveSeamX(k, m);
      if (x <= room.x + 2 || x >= right - 2) continue;
      strokePoints(
        ctx,
        vLinePoints(x, Math.max(yTop + 1, room.y), Math.min(yBot - 1, bottom), {
          salt: 4000 + k * 7 + m,
          amp: 0.7,
          step: 16,
        }),
      );
    }
  }
}

function drawCobble(ctx: CanvasRenderingContext2D, room: RoomElement): void {
  const right = room.x + room.width;
  const bottom = room.y + room.height;
  const r0 = Math.floor(room.y / COBBLE_SY) - 1;
  const r1 = Math.ceil(bottom / COBBLE_SY) + 1;
  const c0 = Math.floor(room.x / COBBLE_SX) - 1;
  const c1 = Math.ceil(right / COBBLE_SX) + 1;

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const s = cobbleStone(c, r);
      if (s.x + s.rx < room.x || s.x - s.rx > right || s.y + s.ry < room.y || s.y - s.ry > bottom) {
        continue;
      }
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, s.rot, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Draw a room's optional floor texture, clipped to the room's rectangle. */
export function drawFloorTexture(ctx: CanvasRenderingContext2D, room: RoomElement): void {
  const floor: FloorType | undefined = room.floor;
  if (!floor) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(room.x, room.y, room.width, room.height);
  ctx.clip();
  ctx.strokeStyle = STROKE;
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (floor) {
    case 'wood':
      drawWood(ctx, room);
      break;
    case 'cobble':
      drawCobble(ctx, room);
      break;
    case 'paved':
      drawPaved(ctx, room);
      break;
  }

  ctx.restore();
}
