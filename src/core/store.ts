import { create } from 'zustand';
import type { Camera, MapElement, ToolType } from './types';

interface HistoryEntry {
  elements: MapElement[];
}

interface MapState {
  elements: MapElement[];
  tool: ToolType;
  camera: Camera;
  gridSize: number;
  snapEnabled: boolean;
  selectedId: string | null;
  mapName: string;
  past: HistoryEntry[];
  future: HistoryEntry[];

  setTool: (tool: ToolType) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setCamera: (camera: Camera) => void;
  setSelectedId: (id: string | null) => void;
  setMapName: (name: string) => void;

  addElement: (el: MapElement) => void;
  updateElement: (id: string, updates: Partial<MapElement>) => void;
  /** Update without pushing history — used during drags, after checkpoint() */
  updateElementTransient: (id: string, updates: Partial<MapElement>) => void;
  /** Push the current elements onto the undo stack (once per drag gesture) */
  checkpoint: () => void;
  removeElement: (id: string) => void;
  setElements: (els: MapElement[]) => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

function snapshot(elements: MapElement[]): HistoryEntry {
  return { elements: JSON.parse(JSON.stringify(elements)) as MapElement[] };
}

export const useMapStore = create<MapState>((set, get) => ({
  elements: [],
  tool: 'select',
  camera: { x: 0, y: 0, zoom: 1 },
  gridSize: 40,
  snapEnabled: true,
  selectedId: null,
  mapName: 'Untitled Map',
  past: [],
  future: [],

  setTool: (tool) => set({ tool, selectedId: null }),
  setSnapEnabled: (snapEnabled) => set({ snapEnabled }),
  setCamera: (camera) => set({ camera }),
  setSelectedId: (selectedId) => set({ selectedId }),
  setMapName: (mapName) => set({ mapName }),

  addElement: (el) => {
    const { elements, past } = get();
    set({
      elements: [...elements, el],
      past: [...past.slice(-49), snapshot(elements)],
      future: [],
    });
  },

  updateElement: (id, updates) => {
    const { elements, past } = get();
    set({
      elements: elements.map((el) =>
        el.id === id ? ({ ...el, ...updates } as MapElement) : el,
      ),
      past: [...past.slice(-49), snapshot(elements)],
      future: [],
    });
  },

  updateElementTransient: (id, updates) => {
    const { elements } = get();
    set({
      elements: elements.map((el) =>
        el.id === id ? ({ ...el, ...updates } as MapElement) : el,
      ),
    });
  },

  checkpoint: () => {
    const { elements, past } = get();
    set({
      past: [...past.slice(-49), snapshot(elements)],
      future: [],
    });
  },

  removeElement: (id) => {
    const { elements, past } = get();
    set({
      elements: elements.filter((el) => el.id !== id),
      selectedId: get().selectedId === id ? null : get().selectedId,
      past: [...past.slice(-49), snapshot(elements)],
      future: [],
    });
  },

  setElements: (els) => {
    const { elements, past } = get();
    set({
      elements: els,
      past: [...past.slice(-49), snapshot(elements)],
      future: [],
    });
  },

  undo: () => {
    const { past, elements, future } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    set({
      elements: prev.elements,
      past: past.slice(0, -1),
      future: [snapshot(elements), ...future].slice(0, 50),
      selectedId: null,
    });
  },

  redo: () => {
    const { future, elements, past } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      elements: next.elements,
      past: [...past.slice(-49), snapshot(elements)],
      future: future.slice(1),
      selectedId: null,
    });
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,
}));
