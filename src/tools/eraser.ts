import { useMapStore } from '../core/store';
import { distToSegment, pointInRect } from '../core/geometry';
import type { MapElement, Point } from '../core/types';
import type { Tool, ToolContext } from './types';

function hitTest(el: MapElement, p: Point, threshold: number): boolean {
  switch (el.type) {
    case 'wall':
      return distToSegment(p, { x: el.x1, y: el.y1 }, { x: el.x2, y: el.y2 }) < threshold;
    case 'door':
      return Math.hypot(p.x - el.x, p.y - el.y) < el.width / 2 + threshold;
    case 'room':
      return pointInRect(p, el.x, el.y, el.width, el.height);
    case 'label': {
      const w = el.text.length * 9;
      return pointInRect(p, el.x - 4, el.y - 14, w + 8, 28);
    }
  }
}

export function createEraserTool(): Tool {
  let erasing = false;

  function eraseAt(p: Point, ctx: ToolContext, event: PointerEvent): void {
    const world = ctx.screenToWorld(p);
    const threshold = ctx.getHitThreshold(event);
    const { elements } = useMapStore.getState();
    for (let i = elements.length - 1; i >= 0; i--) {
      if (hitTest(elements[i], world, threshold)) {
        useMapStore.getState().removeElement(elements[i].id);
        break;
      }
    }
  }

  return {
    name: 'eraser',
    cursor: 'not-allowed',

    onPointerDown(p, ctx, event) {
      erasing = true;
      eraseAt(p, ctx, event);
      ctx.requestRender();
    },

    onPointerMove(p, ctx, event) {
      if (!erasing) return;
      eraseAt(p, ctx, event);
    },

    onPointerUp() {
      erasing = false;
    },

    onCancel() {
      erasing = false;
    },
  };
}
