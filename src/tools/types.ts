import type { Point } from '../core/types';

export interface ToolContext {
  /** Convert a screen-space point to world-space coordinates */
  screenToWorld: (p: Point) => Point;
  /** Current grid size in world units */
  gridSize: number;
  /** Request a re-render (for tool previews) */
  requestRender: () => void;
}

export interface Tool {
  name: string;
  cursor: string;
  onPointerDown: (p: Point, ctx: ToolContext, event: PointerEvent) => void;
  onPointerMove: (p: Point, ctx: ToolContext, event: PointerEvent) => void;
  onPointerUp: (p: Point, ctx: ToolContext, event: PointerEvent) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  /** Draw a preview overlay (in world space) while the tool is active */
  drawPreview?: (ctx: CanvasRenderingContext2D) => void;
}
