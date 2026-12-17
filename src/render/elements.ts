import rough from 'roughjs';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import type { MapElement } from '../core/types';

const INK = '#1a1a1a';

const WALL_OPTS = {
  stroke: INK,
  strokeWidth: 2.5,
  roughness: 1.2,
  bowing: 0.5,
  seed: 42,
};

const THIN_OPTS = {
  stroke: INK,
  strokeWidth: 1.5,
  roughness: 1,
  bowing: 0.5,
  seed: 42,
};

const ROOM_OPTS = {
  stroke: INK,
  strokeWidth: 1.5,
  roughness: 1,
  bowing: 0.5,
  fill: '#e8e8e8',
  fillStyle: 'solid' as const,
  seed: 42,
};

const canvasCache = new WeakMap<HTMLCanvasElement, RoughCanvas>();

export function getRoughCanvas(canvas: HTMLCanvasElement): RoughCanvas {
  let rc = canvasCache.get(canvas);
  if (!rc) {
    rc = rough.canvas(canvas);
    canvasCache.set(canvas, rc);
  }
  return rc;
}

export function drawElement(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  el: MapElement,
  selected: boolean,
): void {
  ctx.save();

  switch (el.type) {
    case 'wall': {
      rc.line(el.x1, el.y1, el.x2, el.y2, WALL_OPTS);
      // Second pass for a denser, pen-like stroke
      rc.line(el.x1, el.y1, el.x2, el.y2, { ...WALL_OPTS, seed: 43, strokeWidth: 1.5 });
      break;
    }

    case 'door': {
      const halfW = el.width / 2;
      const cos = Math.cos(el.angle);
      const sin = Math.sin(el.angle);

      // Hinge post position (one side of the opening)
      const hingeX = el.x - cos * halfW;
      const hingeY = el.y - sin * halfW;
      // Latch post position (other side)
      const latchX = el.x + cos * halfW;
      const latchY = el.y + sin * halfW;

      // Door panel — shown swung open at 45 degrees
      const doorAngle = el.angle + Math.PI / 4;
      const panelX = hingeX + Math.cos(doorAngle) * el.width;
      const panelY = hingeY + Math.sin(doorAngle) * el.width;
      rc.line(hingeX, hingeY, panelX, panelY, THIN_OPTS);

      // Swing arc from the latch side to the open panel
      ctx.beginPath();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.arc(hingeX, hingeY, el.width, el.angle, doorAngle);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small posts marking the door opening in the wall
      rc.line(latchX, latchY, latchX, latchY, { ...THIN_OPTS, strokeWidth: 4 });
      break;
    }

    case 'room': {
      rc.rectangle(el.x, el.y, el.width, el.height, ROOM_OPTS);
      break;
    }

    case 'label': {
      ctx.fillStyle = INK;
      ctx.font = '16px Georgia, serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.text, el.x, el.y);
      break;
    }
  }

  if (selected) {
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    drawSelectionOutline(ctx, el);
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawSelectionOutline(ctx: CanvasRenderingContext2D, el: MapElement): void {
  const pad = 6;
  switch (el.type) {
    case 'wall': {
      const minX = Math.min(el.x1, el.x2) - pad;
      const minY = Math.min(el.y1, el.y2) - pad;
      const maxX = Math.max(el.x1, el.x2) + pad;
      const maxY = Math.max(el.y1, el.y2) + pad;
      ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
      break;
    }
    case 'door': {
      ctx.beginPath();
      ctx.arc(el.x, el.y, el.width + pad, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'room': {
      ctx.strokeRect(el.x - pad, el.y - pad, el.width + pad * 2, el.height + pad * 2);
      break;
    }
    case 'label': {
      const w = ctx.measureText(el.text).width;
      ctx.strokeRect(el.x - pad, el.y - 12 - pad, w + pad * 2, 24 + pad * 2);
      break;
    }
  }
}
