import { useMapStore } from '../core/store';
import { drawGrid } from './grid';
import { drawElement, getRoughCanvas } from './elements';
import { computeRoomComponents, drawRooms, type RoomComponent } from './rooms';
import type { MapElement, RoomElement } from '../core/types';

type OverlayFn = (ctx: CanvasRenderingContext2D) => void;

function findRooms(elements: MapElement[]): RoomElement[] {
  return elements.filter((e): e is RoomElement => e.type === 'room');
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number = 0;
  private needsRender: boolean = true;
  private overlay: OverlayFn | null = null;
  private roomCacheRef: MapElement[] | null = null;
  private roomComponents: RoomComponent[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2D context');
    this.ctx = ctx;

    useMapStore.subscribe(() => {
      this.needsRender = true;
    });

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.loop();
  }

  setOverlay(fn: OverlayFn | null): void {
    this.overlay = fn;
    this.needsRender = true;
  }

  requestRender(): void {
    this.needsRender = true;
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.needsRender = true;
  }

  private loop(): void {
    if (this.needsRender) {
      this.needsRender = false;
      this.render();
    }
    this.rafId = requestAnimationFrame(() => this.loop());
  }

  /** Union geometry is cached per elements-array reference: pan/zoom is free. */
  private getRoomComponents(elements: MapElement[]): RoomComponent[] {
    if (this.roomCacheRef !== elements) {
      this.roomComponents = computeRoomComponents(findRooms(elements));
      this.roomCacheRef = elements;
    }
    return this.roomComponents;
  }

  render(): void {
    const { elements, camera, gridSize, selectedId } = useMapStore.getState();
    const dpr = window.devicePixelRatio || 1;
    const width = this.canvas.width / dpr;
    const height = this.canvas.height / dpr;

    this.ctx.save();
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawGrid(this.ctx, camera, gridSize, width, height);

    this.ctx.translate(camera.x, camera.y);
    this.ctx.scale(camera.zoom, camera.zoom);

    const rc = getRoughCanvas(this.canvas);
    drawRooms(rc, this.ctx, this.getRoomComponents(elements), selectedId);
    for (const el of elements) {
      if (el.type === 'room') continue;
      drawElement(rc, this.ctx, el, el.id === selectedId);
    }

    if (this.overlay) {
      this.overlay(this.ctx);
    }

    this.ctx.restore();
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}

/** Render a map to an offscreen canvas and return a PNG data URL. */
export function renderToPNG(
  elements: MapElement[],
  gridSize: number,
  padding: number = 40,
  includeLabels: boolean = true,
): string {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    switch (el.type) {
      case 'wall':
        minX = Math.min(minX, el.x1, el.x2);
        minY = Math.min(minY, el.y1, el.y2);
        maxX = Math.max(maxX, el.x1, el.x2);
        maxY = Math.max(maxY, el.y1, el.y2);
        break;
      case 'door':
        minX = Math.min(minX, el.x - el.width);
        minY = Math.min(minY, el.y - el.width);
        maxX = Math.max(maxX, el.x + el.width);
        maxY = Math.max(maxY, el.y + el.width);
        break;
      case 'room':
        minX = Math.min(minX, el.x);
        minY = Math.min(minY, el.y);
        maxX = Math.max(maxX, el.x + el.width);
        maxY = Math.max(maxY, el.y + el.height);
        break;
      case 'label':
        minX = Math.min(minX, el.x);
        minY = Math.min(minY, el.y - 20);
        maxX = Math.max(maxX, el.x + 200);
        maxY = Math.max(maxY, el.y + 20);
        break;
    }
  }

  if (minX === Infinity) {
    minX = 0;
    minY = 0;
    maxX = 800;
    maxY = 600;
  }

  minX = Math.floor(minX / gridSize) * gridSize - padding;
  minY = Math.floor(minY / gridSize) * gridSize - padding;
  maxX = Math.ceil(maxX / gridSize) * gridSize + padding;
  maxY = Math.ceil(maxY / gridSize) * gridSize + padding;

  const width = maxX - minX;
  const height = maxY - minY;

  const canvas = document.createElement('canvas');
  const dpr = 2;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get offscreen context');

  ctx.scale(dpr, dpr);
  ctx.translate(-minX, -minY);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(minX, minY, width, height);

  const rc = getRoughCanvas(canvas);
  drawRooms(rc, ctx, computeRoomComponents(findRooms(elements)), null, includeLabels);
  for (const el of elements) {
    if (el.type === 'room') continue;
    if (el.type === 'label' && !includeLabels) continue;
    drawElement(rc, ctx, el, false);
  }

  return canvas.toDataURL('image/png');
}
