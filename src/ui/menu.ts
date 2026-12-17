import { useMapStore } from '../core/store';
import { renderToPNG } from '../render/renderer';
import {
  listSlots,
  saveToSlot,
  loadFromSlot,
  deleteSlot,
  exportJSON,
  importJSON,
} from '../core/storage';
import type { FloorType, MapData, MapElement } from '../core/types';

function getCurrentMapData(): MapData {
  const { elements, gridSize, mapName } = useMapStore.getState();
  return {
    version: 1,
    name: mapName,
    gridSize,
    elements: JSON.parse(JSON.stringify(elements)),
  };
}

function loadMapData(data: MapData): void {
  const store = useMapStore.getState();
  store.setMapName(data.name);
  store.setElements(data.elements);
}

export function createMenu(container: HTMLElement): void {
  const menu = document.createElement('div');
  menu.className = 'menu';

  // Map name input
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'map-name-input';
  nameInput.value = useMapStore.getState().mapName;
  nameInput.placeholder = 'Map name';
  nameInput.addEventListener('input', () => {
    useMapStore.getState().setMapName(nameInput.value);
  });
  menu.appendChild(nameInput);

  useMapStore.subscribe((state) => {
    if (nameInput.value !== state.mapName) {
      nameInput.value = state.mapName;
    }
  });

  // Room label editor — visible only while a room is selected
  const labelGroup = document.createElement('div');
  labelGroup.className = 'menu-group';
  labelGroup.style.display = 'none';
  const labelInput = document.createElement('input');
  labelInput.type = 'text';
  labelInput.className = 'map-name-input';
  labelInput.placeholder = 'Room label (optional)';
  labelInput.style.width = '150px';
  labelGroup.appendChild(labelInput);

  const floorSelect = document.createElement('select');
  floorSelect.className = 'slot-select';
  floorSelect.title = 'Floor texture';
  floorSelect.style.maxWidth = '130px';
  for (const [value, text] of [
    ['', 'No texture'],
    ['wood', 'Wood floor'],
    ['cobble', 'Cobblestone'],
    ['paved', 'Paved stone'],
  ]) {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = text;
    floorSelect.appendChild(opt);
  }
  labelGroup.appendChild(floorSelect);
  menu.appendChild(labelGroup);

  let editingRoomId: string | null = null;
  let labelCheckpointDone = false;

  useMapStore.subscribe((state) => {
    const sel = state.elements.find((e) => e.id === state.selectedId);
    const room = sel && sel.type === 'room' ? sel : null;
    const nextId = room ? room.id : null;
    if (nextId !== editingRoomId) {
      editingRoomId = nextId;
      labelCheckpointDone = false;
    }
    labelGroup.style.display = room ? 'flex' : 'none';
    if (room && document.activeElement !== labelInput) {
      labelInput.value = room.label ?? '';
    }
    if (room && document.activeElement !== floorSelect) {
      floorSelect.value = room.floor ?? '';
    }
  });

  floorSelect.addEventListener('change', () => {
    const store = useMapStore.getState();
    if (!editingRoomId) return;
    store.updateElement(editingRoomId, {
      floor: floorSelect.value === '' ? undefined : (floorSelect.value as FloorType),
    } as Partial<MapElement>);
  });

  labelInput.addEventListener('input', () => {
    const store = useMapStore.getState();
    if (!editingRoomId) return;
    if (!labelCheckpointDone) {
      store.checkpoint();
      labelCheckpointDone = true;
    }
    store.updateElementTransient(editingRoomId, {
      label: labelInput.value,
    } as Partial<MapElement>);
  });

  // Delete button — visible whenever any element is selected
  const deleteGroup = document.createElement('div');
  deleteGroup.className = 'menu-group';
  deleteGroup.style.display = 'none';
  const deleteSelectedBtn = createButton('Delete', () => {
    const store = useMapStore.getState();
    if (store.selectedId) {
      store.removeElement(store.selectedId);
      showToast('Deleted');
    }
  });
  deleteSelectedBtn.classList.add('btn-danger');
  deleteGroup.appendChild(deleteSelectedBtn);
  menu.appendChild(deleteGroup);

  useMapStore.subscribe((state) => {
    deleteGroup.style.display = state.selectedId ? 'flex' : 'none';
  });

  // Save button
  const saveBtn = createButton('Save', () => {
    const name = useMapStore.getState().mapName;
    saveToSlot(name, getCurrentMapData());
    showToast(`Saved "${name}"`);
    refreshSlots();
  });
  menu.appendChild(saveBtn);

  // Load button + slot dropdown
  const loadWrapper = document.createElement('div');
  loadWrapper.className = 'menu-group';

  const slotSelect = document.createElement('select');
  slotSelect.className = 'slot-select';

  const loadBtn = createButton('Load', () => {
    const name = slotSelect.value;
    if (!name) return;
    const data = loadFromSlot(name);
    if (data) {
      loadMapData(data);
      showToast(`Loaded "${name}"`);
    }
  });

  const deleteBtn = createButton('✕', () => {
    const name = slotSelect.value;
    if (!name) return;
    deleteSlot(name);
    showToast(`Deleted "${name}"`);
    refreshSlots();
  });
  deleteBtn.classList.add('btn-danger');

  function refreshSlots(): void {
    const slots = listSlots();
    slotSelect.innerHTML = '';
    if (slots.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '(no saved maps)';
      slotSelect.appendChild(opt);
    } else {
      for (const slot of slots) {
        const opt = document.createElement('option');
        opt.value = slot.name;
        opt.textContent = slot.name;
        slotSelect.appendChild(opt);
      }
    }
  }

  refreshSlots();

  loadWrapper.appendChild(slotSelect);
  loadWrapper.appendChild(loadBtn);
  loadWrapper.appendChild(deleteBtn);
  menu.appendChild(loadWrapper);

  // Export PNG
  const pngLabelsLabel = document.createElement('label');
  pngLabelsLabel.className = 'png-labels-toggle';
  pngLabelsLabel.title = 'Include room labels in the exported image';
  const pngLabelsCheckbox = document.createElement('input');
  pngLabelsCheckbox.type = 'checkbox';
  pngLabelsCheckbox.checked = true;
  pngLabelsLabel.appendChild(pngLabelsCheckbox);
  pngLabelsLabel.appendChild(document.createTextNode('Labels in PNG'));
  menu.appendChild(pngLabelsLabel);

  const pngBtn = createButton('Export PNG', () => {
    const { elements, gridSize, mapName } = useMapStore.getState();
    const dataUrl = renderToPNG(elements, gridSize, 40, pngLabelsCheckbox.checked);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${mapName.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.png`;
    a.click();
    showToast('PNG downloaded');
  });
  menu.appendChild(pngBtn);

  // Export JSON
  const exportBtn = createButton('Export JSON', () => {
    exportJSON(getCurrentMapData());
    showToast('JSON downloaded');
  });
  menu.appendChild(exportBtn);

  // Import JSON
  const importBtn = createButton('Import JSON', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = await importJSON(file);
        loadMapData(data);
        showToast(`Imported "${data.name}"`);
      } catch {
        showToast('Failed to import file');
      }
    });
    input.click();
  });
  menu.appendChild(importBtn);

  // Clear button
  const clearBtn = createButton('Clear', () => {
    if (confirm('Clear the entire map? This cannot be undone.')) {
      useMapStore.getState().setElements([]);
      showToast('Map cleared');
    }
  });
  clearBtn.classList.add('btn-danger');
  menu.appendChild(clearBtn);

  container.appendChild(menu);
}

function createButton(label: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.className = 'menu-button';
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

let toastTimeout: ReturnType<typeof setTimeout> | null = null;

function showToast(message: string): void {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('visible');
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast?.classList.remove('visible');
  }, 2000);
}
