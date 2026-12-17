import { useMapStore } from '../core/store';
import { snapToGrid, generateId } from '../core/geometry';
import type { Point } from '../core/types';
import type { Tool } from './types';

export function createRoomTool(): Tool {
  let start: Point | null = null;
  let current: Point | null = null;

  return {
    name: 'room',
    cursor: 'crosshair',

    onPointerDown(p, ctx) {
      const world = ctx.screenToWorld(p);
      start = snapToGrid(world, ctx.gridSize);
      current = start;
      ctx.requestRender();
    },

    onPointerMove(p, ctx) {
      if (!start) return;
      const world = ctx.screenToWorld(p);
      current = snapToGrid(world, ctx.gridSize);
      ctx.requestRender();
    },

    onCancel() {
      start = null;
      current = null;
    },

    onPointerUp(_p, ctx) {
      if (!start || !current) return;
      const x = Math.min(start.x, current.x);
      const y = Math.min(start.y, current.y);
      const w = Math.abs(current.x - start.x);
      const h = Math.abs(current.y - start.y);
      if (w > 0 && h > 0) {
        useMapStore.getState().addElement({
          id: generateId(),
          type: 'room',
          x,
          y,
          width: w,
          height: h,
        });
      }
      start = null;
      current = null;
      ctx.requestRender();
    },

    drawPreview(canvasCtx) {
      if (!start || !current) return;
      const x = Math.min(start.x, current.x);
      const y = Math.min(start.y, current.y);
      const w = Math.abs(current.x - start.x);
      const h = Math.abs(current.y - start.y);
      canvasCtx.save();
      canvasCtx.strokeStyle = '#4a90d9';
      canvasCtx.lineWidth = 1.5;
      canvasCtx.setLineDash([6, 4]);
      canvasCtx.fillStyle = 'rgba(74, 144, 217, 0.08)';
      canvasCtx.fillRect(x, y, w, h);
      canvasCtx.strokeRect(x, y, w, h);
      canvasCtx.restore();
    },
  };
}
