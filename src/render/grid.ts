import type { Camera } from '../core/types';

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  gridSize: number,
  width: number,
  height: number,
): void {
  ctx.save();
  ctx.fillStyle = '#fafaf8';
  ctx.fillRect(0, 0, width, height);

  const scaledGrid = gridSize * camera.zoom;
  if (scaledGrid < 8) {
    ctx.restore();
    return;
  }

  // World-space bounds visible on screen
  const worldLeft = -camera.x / camera.zoom;
  const worldTop = -camera.y / camera.zoom;
  const worldRight = (width - camera.x) / camera.zoom;
  const worldBottom = (height - camera.y) / camera.zoom;

  const startX = Math.floor(worldLeft / gridSize) * gridSize;
  const startY = Math.floor(worldTop / gridSize) * gridSize;

  ctx.strokeStyle = '#e0e0dc';
  ctx.lineWidth = 1;
  ctx.beginPath();

  for (let x = startX; x <= worldRight; x += gridSize) {
    const sx = x * camera.zoom + camera.x;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
  }
  for (let y = startY; y <= worldBottom; y += gridSize) {
    const sy = y * camera.zoom + camera.y;
    ctx.moveTo(0, sy);
    ctx.lineTo(width, sy);
  }
  ctx.stroke();

  // Heavier lines every 5 cells
  ctx.strokeStyle = '#c8c8c4';
  ctx.beginPath();
  for (let x = startX; x <= worldRight; x += gridSize * 5) {
    const sx = x * camera.zoom + camera.x;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
  }
  for (let y = startY; y <= worldBottom; y += gridSize * 5) {
    const sy = y * camera.zoom + camera.y;
    ctx.moveTo(0, sy);
    ctx.lineTo(width, sy);
  }
  ctx.stroke();

  ctx.restore();
}
