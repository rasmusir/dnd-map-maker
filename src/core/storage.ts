import type { MapData } from './types';

const STORAGE_PREFIX = 'dnd-map-maker:';
const SLOT_LIST_KEY = `${STORAGE_PREFIX}slots`;

export interface SaveSlot {
  name: string;
  savedAt: number;
}

export function listSlots(): SaveSlot[] {
  try {
    const raw = localStorage.getItem(SLOT_LIST_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SaveSlot[];
  } catch {
    return [];
  }
}

function writeSlotList(slots: SaveSlot[]): void {
  localStorage.setItem(SLOT_LIST_KEY, JSON.stringify(slots));
}

export function saveToSlot(name: string, data: MapData): void {
  const key = `${STORAGE_PREFIX}map:${name}`;
  localStorage.setItem(key, JSON.stringify(data));
  const slots = listSlots().filter((s) => s.name !== name);
  slots.push({ name, savedAt: Date.now() });
  writeSlotList(slots);
}

export function loadFromSlot(name: string): MapData | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}map:${name}`);
    if (!raw) return null;
    return JSON.parse(raw) as MapData;
  } catch {
    return null;
  }
}

export function deleteSlot(name: string): void {
  localStorage.removeItem(`${STORAGE_PREFIX}map:${name}`);
  writeSlotList(listSlots().filter((s) => s.name !== name));
}

export function exportJSON(data: MapData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${data.name.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importJSON(file: File): Promise<MapData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string) as MapData;
        if (data.version !== 1 || !Array.isArray(data.elements)) {
          reject(new Error('Invalid map file'));
          return;
        }
        resolve(data);
      } catch {
        reject(new Error('Failed to parse map file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
