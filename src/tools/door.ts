import { useMapStore } from '../core/store';
import { closestPointOnSegment, generateId } from '../core/geometry';
import type { Point } from '../core/types';
import type { Tool } from './types';

const DOOR_WIDTH = 30;

export function createDoorTool(): Tool {
  let hoverPos: Point | null = null;

  function findWall(p: Point, threshold: number) {
    const { elements } = useMapStore.getState();
    let best: { id: string; point: Point; angle: number; distance: number } | null = null;

    for (const el of elements) {
      if (el.type !== 'wall') continue;
      const result = closestPointOnSegment(p, { x: el.x1, y: el.y1 }, { x: el.x2, y: el.y2 });
      if (result.distance < threshold && (!best || result.distance < best.distance)) {
        const angle = Math.atan2(el.y2 - el.y1, el.x2 - el.x1);
        best = { id: el.id, point: result.point, angle, distance: result.distance };
      }
    }
    return best;
  }

  return {
    name: 'door',
    cursor: 'copy',

    onPointerDown(p, ctx, event) {
      const world = ctx.screenToWorld(p);
      const hit = findWall(world, ctx.getHitThreshold(event));
      if (hit) {
        useMapStore.getState().addElement({
          id: generateId(),
          type: 'door',
          x: hit.point.x,
          y: hit.point.y,
          angle: hit.angle,
          width: DOOR_WIDTH,
        });
      }
    },

    onPointerMove(p, ctx, event) {
      const world = ctx.screenToWorld(p);
      const hit = findWall(world, ctx.getHitThreshold(event));
      hoverPos = hit ? hit.point : null;
      ctx.requestRender();
    },

    onPointerUp() {
      // Nothing — doors are placed on pointer down
    },

    onCancel() {
      hoverPos = null;
    },

    drawPreview(canvasCtx) {
      if (!hoverPos) return;
      canvasCtx.save();
      canvasCtx.strokeStyle = '#4a90d9';
      canvasCtx.lineWidth = 1.5;
      canvasCtx.setLineDash([4, 4]);
      canvasCtx.beginPath();
      canvasCtx.arc(hoverPos.x, hoverPos.y, DOOR_WIDTH / 2 + 4, 0, Math.PI * 2);
      canvasCtx.stroke();
      canvasCtx.restore();
    },
  };
}
