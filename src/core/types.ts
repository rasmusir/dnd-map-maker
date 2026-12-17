export interface Point {
  x: number;
  y: number;
}

export type ElementType = 'wall' | 'door' | 'room' | 'label';

export interface BaseElement {
  id: string;
  type: ElementType;
}

export interface WallElement extends BaseElement {
  type: 'wall';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DoorElement extends BaseElement {
  type: 'door';
  x: number;
  y: number;
  /** Rotation in radians — direction the door faces along the wall */
  angle: number;
  /** Width of the door opening in grid units */
  width: number;
}

export type FloorType = 'wood' | 'cobble' | 'paved';

export interface RoomElement extends BaseElement {
  type: 'room';
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional label rendered at the room's center */
  label?: string;
  /** Optional hand-drawn floor texture */
  floor?: FloorType;
}

export interface LabelElement extends BaseElement {
  type: 'label';
  x: number;
  y: number;
  text: string;
}

export type MapElement = WallElement | DoorElement | RoomElement | LabelElement;

export interface MapData {
  version: 1;
  name: string;
  gridSize: number;
  elements: MapElement[];
}

export type ToolType = 'select' | 'wall' | 'door' | 'room' | 'eraser';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}
