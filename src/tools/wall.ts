import { useMapStore } from '../core/store';
import { snapToGrid, generateId } from '../core/geometry';
import type { Point } from '../core/types';
import type { Tool } from './types';

export function createWallTool(): Tool {
  let start: Point | null = null;
  let current: Point | null = null;

  return {
    name: 'wall',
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
      if (start.x === current.x && start.y === current.y) {
        start = null;
        current = null;
        ctx.requestRender();
        return;
      }
      useMapStore.getState().addElement({
        id: generateId(),
        type: 'wall',
        x1: start.x,
        y1: start.y,
        x2: current.x,
        y2: current.y,
      });
      start = null;
      current = null;
      ctx.requestRender();
    },

    drawPreview(canvasCtx) {
      if (!start || !current) return;
      canvasCtx.save();
      canvasCtx.strokeStyle = '#4a90d9';
      canvasCtx.lineWidth = 2;
      canvasCtx.setLineDash([6, 4]);
      canvasCtx.beginPath();
      canvasCtx.moveTo(start.x, start.y);
      canvasCtx.lineTo(current.x, current.y);
      canvasCtx.stroke();
      canvasCtx.restore();
    },
  };
}
