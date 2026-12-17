import type { Point } from '../core/types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const EPS = 1e-6;

/**
 * Two rectangles are connected when they overlap with positive area or share
 * an edge segment. Touching only at a corner does not count.
 */
export function rectsConnect(a: Rect, b: Rect): boolean {
  const xOverlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const yOverlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return (xOverlap > EPS && yOverlap >= -EPS) || (yOverlap > EPS && xOverlap >= -EPS);
}

/** Group rectangle indices into connected components (union-find). */
export function connectedComponents(rects: Rect[]): number[][] {
  const n = rects.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while (parent[root] !== root) root = parent[root];
    while (parent[i] !== root) {
      const next = parent[i];
      parent[i] = root;
      i = next;
    }
    return root;
  };

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (rectsConnect(rects[i], rects[j])) {
        const ri = find(i);
        const rj = find(j);
        if (ri !== rj) parent[ri] = rj;
      }
    }
  }

  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const group = groups.get(root);
    if (group) group.push(i);
    else groups.set(root, [i]);
  }
  return [...groups.values()];
}

interface Edge {
  a: Point;
  b: Point;
}

function pointKey(p: Point): string {
  return `${p.x},${p.y}`;
}

/** Remove points that lie on a straight run between their neighbors. */
function mergeCollinear(loop: Point[]): Point[] {
  const n = loop.length;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const prev = loop[(i - 1 + n) % n];
    const cur = loop[i];
    const next = loop[(i + 1) % n];
    const cross =
      (cur.x - prev.x) * (next.y - cur.y) - (cur.y - prev.y) * (next.x - cur.x);
    if (Math.abs(cross) > EPS) out.push(cur);
  }
  return out;
}

/**
 * Compute the outline loops of the union of axis-aligned rectangles.
 *
 * The rectangles are decomposed into a grid of cells formed by their edge
 * coordinates. Boundary edges sit between a covered cell and an uncovered
 * one; chaining those edges yields the outer outline plus one loop per hole.
 * Coordinates are rounded to 0.01 world units to avoid float-noise slivers.
 */
export function unionBoundaryLoops(rects: Rect[]): Point[][] {
  const round = (v: number) => Math.round(v * 100) / 100;
  const rs = rects.map((r) => ({
    x0: round(r.x),
    y0: round(r.y),
    x1: round(r.x + r.w),
    y1: round(r.y + r.h),
  }));

  const xs = [...new Set(rs.flatMap((r) => [r.x0, r.x1]))].sort((a, b) => a - b);
  const ys = [...new Set(rs.flatMap((r) => [r.y0, r.y1]))].sort((a, b) => a - b);
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  if (nx <= 0 || ny <= 0) return [];

  const covered: boolean[][] = Array.from({ length: nx }, () => Array(ny).fill(false));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      covered[i][j] = rs.some((r) => cx > r.x0 && cx < r.x1 && cy > r.y0 && cy < r.y1);
    }
  }

  const cellCovered = (i: number, j: number): boolean =>
    i >= 0 && j >= 0 && i < nx && j < ny && covered[i][j];

  const edges: Edge[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      if (!covered[i][j]) continue;
      const x0 = xs[i];
      const x1 = xs[i + 1];
      const y0 = ys[j];
      const y1 = ys[j + 1];
      if (!cellCovered(i, j - 1)) edges.push({ a: { x: x0, y: y0 }, b: { x: x1, y: y0 } });
      if (!cellCovered(i, j + 1)) edges.push({ a: { x: x0, y: y1 }, b: { x: x1, y: y1 } });
      if (!cellCovered(i - 1, j)) edges.push({ a: { x: x0, y: y0 }, b: { x: x0, y: y1 } });
      if (!cellCovered(i + 1, j)) edges.push({ a: { x: x1, y: y0 }, b: { x: x1, y: y1 } });
    }
  }

  const adjacency = new Map<string, number[]>();
  edges.forEach((e, idx) => {
    for (const p of [e.a, e.b]) {
      const k = pointKey(p);
      const list = adjacency.get(k);
      if (list) list.push(idx);
      else adjacency.set(k, [idx]);
    }
  });

  const used = new Array<boolean>(edges.length).fill(false);
  const loops: Point[][] = [];

  for (let start = 0; start < edges.length; start++) {
    if (used[start]) continue;
    const startPoint = edges[start].a;
    let currentPoint = startPoint;
    let currentEdge = start;
    const loop: Point[] = [];

    while (true) {
      used[currentEdge] = true;
      const e = edges[currentEdge];
      const nextPoint = pointKey(e.a) === pointKey(currentPoint) ? e.b : e.a;
      loop.push(currentPoint);
      currentPoint = nextPoint;
      if (pointKey(currentPoint) === pointKey(startPoint)) break;
      const candidates = (adjacency.get(pointKey(currentPoint)) ?? []).filter((i) => !used[i]);
      if (candidates.length === 0) break;
      currentEdge = candidates[0];
    }

    const merged = mergeCollinear(loop);
    if (merged.length >= 4) loops.push(merged);
  }

  return loops;
}
