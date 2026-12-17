# D&D Map Maker

A hand-drawn, black-and-white dungeon map maker that runs entirely in the browser. Draw walls, doors, rooms, and furniture with a sketchy aesthetic. Save maps to localStorage or export as PNG.

## Features

- **Hand-drawn aesthetic** — all shapes rendered with a sketchy, pencil-on-paper look via [Rough.js](https://roughjs.com)
- **Wall tool** — click-drag to draw straight walls, snaps to grid
- **Door tool** — click on a wall to place a door with swing arc
- **Room tool** — drag rectangles for rooms and areas; touching or overlapping rooms merge into one shared outline (boolean union), so connected rooms render as a single shape with no internal lines
- **Select tool** — click to select, drag to move (snaps to grid), Delete to remove
- **Resize handles** — selected rooms show eight handles and walls show two endpoint handles; drag to resize, snapped to grid. Each drag is a single undo step
- **Snap toggle** — toolbar button switches grid snapping on/off for drawing, moving, and resizing
- **Room labels** — select a room to give it an optional label, rendered at its center; the "Labels in PNG" checkbox controls whether labels appear in exported images
- **Floor textures** — optional hand-drawn wood, cobblestone, or paved stone flooring per room, chosen from the dropdown next to the room label. Textures are anchored to global world coordinates, so neighboring rooms with the same floor tile seamlessly
- **Delete button** — appears in the top menu whenever an element is selected (handy on touch devices without a Delete key)
- **Eraser tool** — click elements to delete them
- **Pan & zoom** — scroll to zoom, middle-drag or space-drag to pan
- **Undo / redo** — Ctrl+Z / Ctrl+Y
- **Save / Load** — multiple localStorage slots plus JSON export/import
- **Export PNG** — download a rendered image of your map
- **Fully offline** — no server, no network calls

## Tech Stack

- [Vite](https://vitejs.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [HTML Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API) for rendering
- [Rough.js](https://roughjs.com/) for hand-drawn graphics
- [Zustand](https://zustand-demo.pmnd.rs/) for state management

## Getting Started

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The built static files land in `dist/` and can be served from any static file server or opened directly.
