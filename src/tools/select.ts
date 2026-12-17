import { useMapStore } from '../core/store';
import { distToSegment, pointInRect } from '../core/geometry';
import type { MapElement, Point } from '../core/types';
import type { Tool } from './types';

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

function topmostAt(p: Point, threshold: number): MapElement | null {
  const { elements } = useMapStore.getState();
  // Search in reverse so the most recently added element wins
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTest(elements[i], p, threshold)) return elements[i];
  }
  return null;
}

export function createSelectTool(): Tool {
  let dragging: { id: string; offsetX: number; offsetY: number; moved: boolean } | null = null;

  return {
    name: 'select',
    cursor: 'default',

    onPointerDown(p, ctx, event) {
      const world = ctx.screenToWorld(p);
      const hit = topmostAt(world, ctx.getHitThreshold(event));
      const store = useMapStore.getState();

      if (hit) {
        store.setSelectedId(hit.id);
        let elX = 0;
        let elY = 0;
        if (hit.type === 'wall') {
          elX = hit.x1;
          elY = hit.y1;
        } else {
          elX = hit.x;
          elY = hit.y;
        }
        dragging = {
          id: hit.id,
          offsetX: world.x - elX,
          offsetY: world.y - elY,
          moved: false,
        };
      } else {
        store.setSelectedId(null);
        dragging = null;
      }
      ctx.requestRender();
    },

    onPointerMove(p, ctx) {
      if (!dragging) return;
      const world = ctx.screenToWorld(p);
      const store = useMapStore.getState();
      const el = store.elements.find((e) => e.id === dragging!.id);
      if (!el) return;

      const newX = world.x - dragging.offsetX;
      const newY = world.y - dragging.offsetY;
      const dx = newX - (el.type === 'wall' ? el.x1 : el.x);
      const dy = newY - (el.type === 'wall' ? el.y1 : el.y);

      if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
        dragging.moved = true;
      }

      if (el.type === 'wall') {
        store.updateElement(el.id, {
          x1: el.x1 + dx,
          y1: el.y1 + dy,
          x2: el.x2 + dx,
          y2: el.y2 + dy,
        } as Partial<MapElement>);
      } else {
        store.updateElement(el.id, { x: newX, y: newY } as Partial<MapElement>);
      }
      ctx.requestRender();
    },

    onPointerUp(_p, ctx) {
      dragging = null;
      ctx.requestRender();
    },

    onCancel() {
      dragging = null;
    },

    onKeyDown(event) {
      const store = useMapStore.getState();
      if ((event.key === 'Delete' || event.key === 'Backspace') && store.selectedId) {
        store.removeElement(store.selectedId);
      }
      if (event.key === 'Escape') {
        store.setSelectedId(null);
      }
    },
  };
}
