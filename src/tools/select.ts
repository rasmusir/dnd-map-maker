import { useMapStore } from '../core/store';
import { distToSegment, pointInRect, snapToGrid } from '../core/geometry';
import type { MapElement, Point } from '../core/types';
import type { Tool } from './types';
import { getHandles, handleAt, resizeRoom, type HandleId } from './handles';

const MIN_ROOM_SIZE = 20;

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

type DragState =
  | { mode: 'move'; id: string; offsetX: number; offsetY: number; moved: boolean }
  | { mode: 'resize'; id: string; handle: HandleId; moved: boolean };

export function createSelectTool(): Tool {
  let dragging: DragState | null = null;
  let hoverHandle: HandleId | null = null;

  return {
    name: 'select',
    cursor: 'default',

    onPointerDown(p, ctx, event) {
      const world = ctx.screenToWorld(p);
      const store = useMapStore.getState();
      const threshold = ctx.getHitThreshold(event);

      // Resize handles of the current selection take precedence over moving
      const selected = store.elements.find((e) => e.id === store.selectedId);
      if (selected) {
        const handle = handleAt(selected, world, threshold);
        if (handle) {
          dragging = { mode: 'resize', id: selected.id, handle, moved: false };
          ctx.requestRender();
          return;
        }
      }

      const hit = topmostAt(world, threshold);
      if (hit) {
        store.setSelectedId(hit.id);
        const elX = hit.type === 'wall' ? hit.x1 : hit.x;
        const elY = hit.type === 'wall' ? hit.y1 : hit.y;
        dragging = {
          mode: 'move',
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

    onPointerMove(p, ctx, event) {
      const store = useMapStore.getState();
      const world = ctx.screenToWorld(p);

      if (!dragging) {
        const selected = store.elements.find((e) => e.id === store.selectedId);
        const next = selected ? handleAt(selected, world, ctx.getHitThreshold(event)) : null;
        if (next !== hoverHandle) {
          hoverHandle = next;
          ctx.requestRender();
        }
        return;
      }

      const el = store.elements.find((e) => e.id === dragging!.id);
      if (!el) return;

      if (dragging.mode === 'move') {
        const snapped = snapToGrid(
          { x: world.x - dragging.offsetX, y: world.y - dragging.offsetY },
          ctx.gridSize,
        );
        const curX = el.type === 'wall' ? el.x1 : el.x;
        const curY = el.type === 'wall' ? el.y1 : el.y;
        const dx = snapped.x - curX;
        const dy = snapped.y - curY;
        if (dx === 0 && dy === 0) return;
        if (!dragging.moved) {
          store.checkpoint();
          dragging.moved = true;
        }
        if (el.type === 'wall') {
          // Apply the snapped anchor delta to both endpoints so the wall
          // keeps its shape and stays grid-aligned
          store.updateElementTransient(el.id, {
            x1: el.x1 + dx,
            y1: el.y1 + dy,
            x2: el.x2 + dx,
            y2: el.y2 + dy,
          } as Partial<MapElement>);
        } else {
          store.updateElementTransient(el.id, {
            x: snapped.x,
            y: snapped.y,
          } as Partial<MapElement>);
        }
      } else {
        const snapped = snapToGrid(world, ctx.gridSize);
        let updates: Partial<MapElement>;
        if (el.type === 'wall') {
          updates =
            dragging.handle === 'p1'
              ? ({ x1: snapped.x, y1: snapped.y } as Partial<MapElement>)
              : ({ x2: snapped.x, y2: snapped.y } as Partial<MapElement>);
        } else if (el.type === 'room') {
          updates = resizeRoom(el, dragging.handle, snapped, MIN_ROOM_SIZE);
        } else {
          return;
        }
        const changed = Object.entries(updates).some(
          ([k, v]) => (el as unknown as Record<string, unknown>)[k] !== v,
        );
        if (!changed) return;
        if (!dragging.moved) {
          store.checkpoint();
          dragging.moved = true;
        }
        store.updateElementTransient(el.id, updates);
      }
      ctx.requestRender();
    },

    onPointerUp(_p, ctx) {
      dragging = null;
      ctx.requestRender();
    },

    onCancel() {
      dragging = null;
      hoverHandle = null;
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

    drawPreview(canvasCtx) {
      const store = useMapStore.getState();
      const el = store.elements.find((e) => e.id === store.selectedId);
      if (!el) return;
      const handles = getHandles(el);
      if (handles.length === 0) return;
      const zoom = store.camera.zoom;
      const size = 10 / zoom;
      canvasCtx.save();
      canvasCtx.lineWidth = 1.5 / zoom;
      canvasCtx.strokeStyle = '#4a90d9';
      for (const h of handles) {
        canvasCtx.fillStyle = hoverHandle === h.id ? '#4a90d9' : '#ffffff';
        canvasCtx.fillRect(h.x - size / 2, h.y - size / 2, size, size);
        canvasCtx.strokeRect(h.x - size / 2, h.y - size / 2, size, size);
      }
      canvasCtx.restore();
    },
  };
}
