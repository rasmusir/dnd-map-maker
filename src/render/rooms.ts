import type { RoughCanvas } from 'roughjs/bin/canvas';
import type { Point, RoomElement } from '../core/types';
import { connectedComponents, unionBoundaryLoops, type Rect } from './roomUnion';
import { drawFloorTexture } from './floors';
import { INK } from './elements';

export interface RoomComponent {
  rooms: RoomElement[];
  /** Union outline loops; empty for single-room components */
  loops: Point[][];
}

const FILL = '#e8e8e8';
const OUTLINE_OPTS = {
  stroke: INK,
  strokeWidth: 1.5,
  roughness: 1,
  bowing: 0.5,
  seed: 42,
};

export function computeRoomComponents(rooms: RoomElement[]): RoomComponent[] {
  const rects: Rect[] = rooms.map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }));
  return connectedComponents(rects).map((idxs) => ({
    rooms: idxs.map((i) => rooms[i]),
    loops: idxs.length > 1 ? unionBoundaryLoops(idxs.map((i) => rects[i])) : [],
  }));
}

/**
 * Draw rooms as merged shapes: touching/overlapping rooms share one outline
 * with no internal lines. Fills are plain canvas rects (identical color, so
 * overlaps are invisible); outlines are sketched with Rough.js.
 */
export function drawRooms(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  components: RoomComponent[],
  selectedId: string | null,
  showLabels: boolean = true,
): void {
  ctx.save();
  ctx.fillStyle = FILL;
  for (const comp of components) {
    for (const r of comp.rooms) {
      ctx.fillRect(r.x, r.y, r.width, r.height);
    }
  }
  ctx.restore();

  // Floor textures sit above the fill and below the outlines
  for (const comp of components) {
    for (const r of comp.rooms) {
      drawFloorTexture(ctx, r);
    }
  }

  for (const comp of components) {
    if (comp.loops.length === 0) {
      for (const r of comp.rooms) {
        rc.rectangle(r.x, r.y, r.width, r.height, OUTLINE_OPTS);
      }
    } else {
      for (const loop of comp.loops) {
        rc.polygon(loop.map((p) => [p.x, p.y] as [number, number]), OUTLINE_OPTS);
      }
    }
  }

  if (showLabels) {
    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = '16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const comp of components) {
      for (const r of comp.rooms) {
        const text = r.label?.trim();
        if (!text) continue;
        // maxWidth condenses long labels instead of overflowing the room
        ctx.fillText(text, r.x + r.width / 2, r.y + r.height / 2, Math.max(r.width - 12, 24));
      }
    }
    ctx.restore();
  }

  if (selectedId) {
    const sel = components.flatMap((c) => c.rooms).find((r) => r.id === selectedId);
    if (sel) {
      ctx.save();
      ctx.strokeStyle = '#4a90d9';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(sel.x - 6, sel.y - 6, sel.width + 12, sel.height + 12);
      ctx.restore();
    }
  }
}
