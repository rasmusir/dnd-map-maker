import type { Point } from '../core/types';

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/** Deterministic pseudo-random in [0, 1) from (rounded) global coordinates. */
export function hash2(x: number, y: number, salt: number = 0): number {
  let h =
    Math.imul(Math.round(x) | 0, 374761393) ^
    Math.imul(Math.round(y) | 0, 668265263) ^
    Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export interface SketchOpts {
  /** Distance between interior vertices; defaults to 20 (divides the 40-unit grid) */
  step?: number;
  /** Jitter amplitude in world units */
  amp?: number;
  /** Decorrelates independent lines sharing coordinates */
  salt?: number;
}

function jitterPoint(x: number, y: number, amp: number, salt: number): Point {
  return {
    x: x + (hash2(x, y, salt * 2) - 0.5) * 2 * amp,
    y: y + (hash2(x, y, salt * 2 + 1) - 0.5) * 2 * amp,
  };
}

/**
 * Points for a horizontal hand-drawn line at global y, from x1 to x2.
 * Interior vertices sit on global step multiples and every vertex is
 * jittered by a hash of its global coordinates, so any two rooms
 * drawing the same global line produce identical geometry.
 */
export function hLinePoints(
  y: number,
  x1: number,
  x2: number,
  opts: SketchOpts = {},
): Point[] {
  const step = opts.step ?? 20;
  const amp = opts.amp ?? 1.5;
  const salt = opts.salt ?? 0;
  const pts: Point[] = [jitterPoint(x1, y, amp, salt)];
  for (let x = Math.ceil(x1 / step) * step; x < x2; x += step) {
    if (x <= x1) continue;
    pts.push(jitterPoint(x, y, amp, salt));
  }
  pts.push(jitterPoint(x2, y, amp, salt));
  return pts;
}

/** Vertical counterpart of hLinePoints. */
export function vLinePoints(
  x: number,
  y1: number,
  y2: number,
  opts: SketchOpts = {},
): Point[] {
  const step = opts.step ?? 20;
  const amp = opts.amp ?? 1.5;
  const salt = opts.salt ?? 0;
  const pts: Point[] = [jitterPoint(x, y1, amp, salt)];
  for (let y = Math.ceil(y1 / step) * step; y < y2; y += step) {
    if (y <= y1) continue;
    pts.push(jitterPoint(x, y, amp, salt));
  }
  pts.push(jitterPoint(x, y2, amp, salt));
  return pts;
}

export function strokePoints(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
}
