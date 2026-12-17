import { useMapStore } from '../core/store';
import { distToSegment, pointInRect } from '../core/geometry';
import type { MapElement, Point } from '../core/types';
import type { Tool } from './types';

const HIT_THRESHOLD = 10;

function hitTest(el: MapElement, p: Point): boolean {
  switch (el.type) {
    case 'wall':
      return distToSegment(p, { x: el.x1, y: el.y1 }, { x: el.x2, y: el.y2 }) < HIT_THRESHOLD;
    case 'door':
      return Math.hypot(p.x - el.x, p.y - el.y) < el.width / 2 + HIT_THRESHOLD;
    case 'room':
      return pointInRect(p, el.x, el.y, el.width, el.height);
    case 'label': {
      const w = el.text.length * 9;
      return pointInRect(p, el.x - 4, el.y - 14, w + 8, 28);
    }
  }
}

export function createEraserTool(): Tool {
  return {
    name: 'eraser',
    cursor: 'not-allowed',

    onPointerDown(p, ctx) {
      const world = ctx.screenToWorld(p);
      const { elements } = useMapStore.getState();
      for (let i = elements.length - 1; i >= 0; i--) {
        if (hitTest(elements[i], world)) {
          useMapStore.getState().removeElement(elements[i].id);
          break;
        }
      }
      ctx.requestRender();
    },

    onPointerMove(p, ctx) {
      // Support drag-to-erase
      if (p.x === 0 && p.y === 0) return;
      const world = ctx.screenToWorld(p);
      const { elements } = useMapStore.getState();
      for (let i = elements.length - 1; i >= 0; i--) {
        if (hitTest(elements[i], world)) {
          useMapStore.getState().removeElement(elements[i].id);
          break;
        }
      }
    },

    onPointerUp() {
      // Nothing
    },
  };
}
