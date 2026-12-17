import { useMapStore } from '../core/store';
import { snapToGrid } from '../core/geometry';
import { Renderer } from '../render/renderer';
import type { Camera, Point, ToolType } from '../core/types';
import type { Tool, ToolContext } from '../tools/types';
import { createWallTool } from '../tools/wall';
import { createDoorTool } from '../tools/door';
import { createRoomTool } from '../tools/room';
import { createSelectTool } from '../tools/select';
import { createEraserTool } from '../tools/eraser';

const tools: Record<ToolType, Tool> = {
  select: createSelectTool(),
  wall: createWallTool(),
  door: createDoorTool(),
  room: createRoomTool(),
  eraser: createEraserTool(),
};

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;

interface PinchGesture {
  startDist: number;
  startMid: Point;
  startCamera: Camera;
}

export class CanvasController {
  private canvas: HTMLCanvasElement;
  private renderer: Renderer;
  private isPanning: boolean = false;
  private lastPanPoint: Point = { x: 0, y: 0 };
  private spaceDown: boolean = false;
  private activePointerId: number | null = null;
  private pointers = new Map<number, Point>();
  private gesture: PinchGesture | null = null;
  private suppressTool = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);

    this.renderer.setOverlay((ctx) => {
      this.tool.drawPreview?.(ctx);
    });

    this.bindEvents();
  }

  private get tool(): Tool {
    return tools[useMapStore.getState().tool];
  }

  private get ctx(): ToolContext {
    return {
      screenToWorld: (p) => this.screenToWorld(p),
      snapPoint: (p) => {
        const state = useMapStore.getState();
        return state.snapEnabled ? snapToGrid(p, state.gridSize) : p;
      },
      requestRender: () => this.renderer.requestRender(),
      getHitThreshold: (event) => {
        const base = event.pointerType === 'touch' ? 28 : 10;
        return base / useMapStore.getState().camera.zoom;
      },
    };
  }

  private screenToWorld(p: Point): Point {
    const { camera } = useMapStore.getState();
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (p.x - rect.left - camera.x) / camera.zoom,
      y: (p.y - rect.top - camera.y) / camera.zoom,
    };
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
    this.canvas.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    this.canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));

    useMapStore.subscribe((state) => {
      this.canvas.style.cursor = this.spaceDown ? 'grab' : tools[state.tool].cursor;
      this.renderer.requestRender();
    });
  }

  private onPointerDown(e: PointerEvent): void {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (e.pointerType === 'mouse' && (e.button === 1 || (e.button === 0 && this.spaceDown))) {
      this.isPanning = true;
      this.lastPanPoint = { x: e.clientX, y: e.clientY };
      this.canvas.style.cursor = 'grabbing';
      this.canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }

    this.canvas.setPointerCapture(e.pointerId);

    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.gesture = {
        startDist: Math.max(Math.hypot(b.x - a.x, b.y - a.y), 1),
        startMid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        startCamera: { ...useMapStore.getState().camera },
      };
      this.suppressTool = true;
      this.activePointerId = null;
      this.tool.onCancel?.();
      this.renderer.requestRender();
      return;
    }

    if (this.pointers.size === 1 && !this.suppressTool && e.button === 0) {
      this.activePointerId = e.pointerId;
      this.tool.onPointerDown({ x: e.clientX, y: e.clientY }, this.ctx, e);
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.pointers.has(e.pointerId)) {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.gesture && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const { startDist, startMid, startCamera } = this.gesture;
      const rect = this.canvas.getBoundingClientRect();
      const newZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, startCamera.zoom * (dist / startDist)),
      );
      const worldX = (startMid.x - rect.left - startCamera.x) / startCamera.zoom;
      const worldY = (startMid.y - rect.top - startCamera.y) / startCamera.zoom;
      useMapStore.getState().setCamera({
        x: mid.x - rect.left - worldX * newZoom,
        y: mid.y - rect.top - worldY * newZoom,
        zoom: newZoom,
      });
      return;
    }

    if (this.isPanning) {
      const { camera, setCamera } = useMapStore.getState();
      const dx = e.clientX - this.lastPanPoint.x;
      const dy = e.clientY - this.lastPanPoint.y;
      setCamera({ ...camera, x: camera.x + dx, y: camera.y + dy });
      this.lastPanPoint = { x: e.clientX, y: e.clientY };
      return;
    }

    const isActivePointer = this.activePointerId === e.pointerId && !this.suppressTool;
    const isHoverMouse = e.pointerType === 'mouse' && this.activePointerId === null;
    if (isActivePointer || isHoverMouse) {
      this.tool.onPointerMove({ x: e.clientX, y: e.clientY }, this.ctx, e);
    }
  }

  private onPointerUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);

    if (this.gesture) {
      if (this.pointers.size < 2) this.gesture = null;
      if (this.pointers.size === 0) this.suppressTool = false;
      return;
    }
    if (this.suppressTool) {
      if (this.pointers.size === 0) this.suppressTool = false;
      return;
    }

    if (this.isPanning) {
      this.isPanning = false;
      this.canvas.style.cursor = this.tool.cursor;
      return;
    }

    if (this.activePointerId === e.pointerId) {
      this.activePointerId = null;
      this.tool.onPointerUp({ x: e.clientX, y: e.clientY }, this.ctx, e);
    }
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const { camera, setCamera } = useMapStore.getState();
    const rect = this.canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * zoomFactor));

    const worldX = (mouseX - camera.x) / camera.zoom;
    const worldY = (mouseY - camera.y) / camera.zoom;
    const newX = mouseX - worldX * newZoom;
    const newY = mouseY - worldY * newZoom;

    setCamera({ x: newX, y: newY, zoom: newZoom });
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (e.code === 'Space' && !this.spaceDown) {
      this.spaceDown = true;
      this.canvas.style.cursor = 'grab';
      e.preventDefault();
      return;
    }

    const store = useMapStore.getState();

    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      store.undo();
      e.preventDefault();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
      store.redo();
      e.preventDefault();
      return;
    }

    switch (e.key) {
      case 'v':
        store.setTool('select');
        break;
      case 'w':
        store.setTool('wall');
        break;
      case 'd':
        store.setTool('door');
        break;
      case 'r':
        store.setTool('room');
        break;
      case 'e':
        store.setTool('eraser');
        break;
    }

    this.tool.onKeyDown?.(e);
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.code === 'Space') {
      this.spaceDown = false;
      this.canvas.style.cursor = this.tool.cursor;
    }
  }

  destroy(): void {
    this.renderer.destroy();
  }
}
