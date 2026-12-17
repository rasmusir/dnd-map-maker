import type { MapElement, Point, RoomElement } from '../core/types';

export type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'p1' | 'p2';

export interface Handle {
  id: HandleId;
  x: number;
  y: number;
}

/** Resize handles for the selected element. Rooms get 8, walls get 2 endpoints. */
export function getHandles(el: MapElement): Handle[] {
  switch (el.type) {
    case 'room':
      return [
        { id: 'nw', x: el.x, y: el.y },
        { id: 'n', x: el.x + el.width / 2, y: el.y },
        { id: 'ne', x: el.x + el.width, y: el.y },
        { id: 'e', x: el.x + el.width, y: el.y + el.height / 2 },
        { id: 'se', x: el.x + el.width, y: el.y + el.height },
        { id: 's', x: el.x + el.width / 2, y: el.y + el.height },
        { id: 'sw', x: el.x, y: el.y + el.height },
        { id: 'w', x: el.x, y: el.y + el.height / 2 },
      ];
    case 'wall':
      return [
        { id: 'p1', x: el.x1, y: el.y1 },
        { id: 'p2', x: el.x2, y: el.y2 },
      ];
    default:
      return [];
  }
}

export function handleAt(el: MapElement, p: Point, threshold: number): HandleId | null {
  for (const h of getHandles(el)) {
    if (Math.hypot(p.x - h.x, p.y - h.y) <= threshold) return h.id;
  }
  return null;
}

/**
 * Compute a room's new bounds when a handle is dragged to point p.
 * Edges driven by the handle move to p; the opposite edges stay put.
 * Dimensions are clamped to minSize without flipping the rectangle.
 */
export function resizeRoom(
  room: RoomElement,
  handle: HandleId,
  p: Point,
  minSize: number,
): { x: number; y: number; width: number; height: number } {
  let left = room.x;
  let top = room.y;
  let right = room.x + room.width;
  let bottom = room.y + room.height;

  switch (handle) {
    case 'nw':
      left = p.x;
      top = p.y;
      break;
    case 'n':
      top = p.y;
      break;
    case 'ne':
      right = p.x;
      top = p.y;
      break;
    case 'e':
      right = p.x;
      break;
    case 'se':
      right = p.x;
      bottom = p.y;
      break;
    case 's':
      bottom = p.y;
      break;
    case 'sw':
      left = p.x;
      bottom = p.y;
      break;
    case 'w':
      left = p.x;
      break;
    default:
      return { x: room.x, y: room.y, width: room.width, height: room.height };
  }

  if (right - left < minSize) {
    if (handle === 'nw' || handle === 'w' || handle === 'sw') left = right - minSize;
    else right = left + minSize;
  }
  if (bottom - top < minSize) {
    if (handle === 'nw' || handle === 'n' || handle === 'ne') top = bottom - minSize;
    else bottom = top + minSize;
  }

  return { x: left, y: top, width: right - left, height: bottom - top };
}
