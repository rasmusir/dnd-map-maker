import './style.css';
import { CanvasController } from './ui/canvas';
import { createToolbar } from './ui/toolbar';
import { createMenu } from './ui/menu';

const app = document.getElementById('app');
if (!app) throw new Error('#app not found');

// Menu bar (top)
const menuContainer = document.createElement('div');
app.appendChild(menuContainer);
createMenu(menuContainer);

// Toolbar
const toolbarContainer = document.createElement('div');
app.appendChild(toolbarContainer);
createToolbar(toolbarContainer);

// Canvas
const canvasContainer = document.createElement('div');
canvasContainer.className = 'canvas-container';
const canvas = document.createElement('canvas');
canvas.id = 'map-canvas';
canvasContainer.appendChild(canvas);
app.appendChild(canvasContainer);

// Help hint
const hint = document.createElement('div');
hint.className = 'help-hint';
hint.textContent =
  'One finger to draw • Pinch to zoom • Two-finger drag to pan • Scroll/Space+drag on desktop';
app.appendChild(hint);

// Boot
new CanvasController(canvas);
