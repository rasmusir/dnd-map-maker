import { useMapStore } from '../core/store';
import { Renderer } from '../render/renderer';
import type { Point, ToolType } from '../core/types';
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

export class CanvasController {
  private canvas: HTMLCanvasElement;
  private renderer: Renderer;
  private isPanning: boolean = false;
  private lastPanPoint: Point = { x: 0, y: 0 };
  private spaceDown: boolean = false;
  private activePointerId: number | null = null;
  private isDragging: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);

    // Wire the active tool's preview into the render loop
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
      gridSize: useMapStore.getState().gridSize,
      requestRender: () => this.renderer.requestRender(),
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
    this.canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));

    useMapStore.subscribe((state) => {
      this.canvas.style.cursor = this.spaceDown ? 'grab' : tools[state.tool].cursor;
      this.renderer.requestRender();
    });
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.button === 1 || (e.button === 0 && this.spaceDown)) {
      this.isPanning = true;
      this.lastPanPoint = { x: e.clientX, y: e.clientY };
      this.canvas.style.cursor = 'grabbing';
      this.canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }

    if (e.button !== 0) return;

    this.activePointerId = e.pointerId;
    this.isDragging = true;
    this.canvas.setPointerCapture(e.pointerId);
    this.tool.onPointerDown({ x: e.clientX, y: e.clientY }, this.ctx, e);
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.isPanning) {
      const { camera, setCamera } = useMapStore.getState();
      const dx = e.clientX - this.lastPanPoint.x;
      const dy = e.clientY - this.lastPanPoint.y;
      setCamera({ ...camera, x: camera.x + dx, y: camera.y + dy });
      this.lastPanPoint = { x: e.clientX, y: e.clientY };
      return;
    }

    if (this.activePointerId === e.pointerId || this.isDragging) {
      this.tool.onPointerMove({ x: e.clientX, y: e.clientY }, this.ctx, e);
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.isPanning) {
      this.isPanning = false;
      this.canvas.style.cursor = this.tool.cursor;
      return;
    }

    if (this.activePointerId === e.pointerId) {
      this.activePointerId = null;
      this.isDragging = false;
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
    const newZoom = Math.min(4, Math.max(0.25, camera.zoom * zoomFactor));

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
