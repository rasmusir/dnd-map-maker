import { useMapStore } from '../core/store';
import type { ToolType } from '../core/types';

interface ToolButton {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: string;
}

const TOOL_BUTTONS: ToolButton[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: '➤' },
  { id: 'wall', label: 'Wall', shortcut: 'W', icon: '╱' },
  { id: 'door', label: 'Door', shortcut: 'D', icon: '⌐' },
  { id: 'room', label: 'Room', shortcut: 'R', icon: '▭' },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: '✕' },
];

export function createToolbar(container: HTMLElement): void {
  const toolbar = document.createElement('div');
  toolbar.className = 'toolbar';

  for (const btn of TOOL_BUTTONS) {
    const button = document.createElement('button');
    button.className = 'tool-button';
    button.dataset.tool = btn.id;
    button.title = `${btn.label} (${btn.shortcut})`;
    button.innerHTML = `
      <span class="tool-icon">${btn.icon}</span>
      <span class="tool-label">${btn.label}</span>
      <span class="tool-shortcut">${btn.shortcut}</span>
    `;
    button.addEventListener('click', () => {
      useMapStore.getState().setTool(btn.id);
    });
    toolbar.appendChild(button);
  }

  // Undo/redo buttons
  const separator = document.createElement('div');
  separator.className = 'toolbar-separator';
  toolbar.appendChild(separator);

  const undoBtn = document.createElement('button');
  undoBtn.className = 'tool-button';
  undoBtn.title = 'Undo (Ctrl+Z)';
  undoBtn.innerHTML = '<span class="tool-icon">↶</span><span class="tool-label">Undo</span>';
  undoBtn.addEventListener('click', () => useMapStore.getState().undo());
  toolbar.appendChild(undoBtn);

  const redoBtn = document.createElement('button');
  redoBtn.className = 'tool-button';
  redoBtn.title = 'Redo (Ctrl+Y)';
  redoBtn.innerHTML = '<span class="tool-icon">↷</span><span class="tool-label">Redo</span>';
  redoBtn.addEventListener('click', () => useMapStore.getState().redo());
  toolbar.appendChild(redoBtn);

  const snapSeparator = document.createElement('div');
  snapSeparator.className = 'toolbar-separator';
  toolbar.appendChild(snapSeparator);

  const snapBtn = document.createElement('button');
  snapBtn.className = 'tool-button';
  snapBtn.title = 'Toggle grid snapping';
  snapBtn.innerHTML = '<span class="tool-icon">🧲</span><span class="tool-label">Snap</span>';
  snapBtn.addEventListener('click', () => {
    const store = useMapStore.getState();
    store.setSnapEnabled(!store.snapEnabled);
  });
  toolbar.appendChild(snapBtn);

  container.appendChild(toolbar);

  // Sync active state with store
  useMapStore.subscribe((state) => {
    toolbar.querySelectorAll('.tool-button[data-tool]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.tool === state.tool);
    });
    undoBtn.classList.toggle('disabled', !state.canUndo());
    redoBtn.classList.toggle('disabled', !state.canRedo());
    snapBtn.classList.toggle('active', state.snapEnabled);
  });
}
