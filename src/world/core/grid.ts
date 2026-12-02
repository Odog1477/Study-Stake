// Room grid maths. Pure TypeScript (no React, no three.js) so the same rules
// can be unit-tested and mirrored by server-side layout validation.
//
// World units are metres. The room's floor is centred on the origin, y = 0 is
// the floor surface, and the two visible walls sit on the -x and -z edges.

export const CELL = 0.5;

export interface RoomSize {
  /** Width along x, in cells. */
  cols: number;
  /** Depth along z, in cells. */
  rows: number;
}

export const STARTER_ROOM: RoomSize = { cols: 12, rows: 12 };

export const roomExtent = (r: RoomSize) => ({ w: r.cols * CELL, d: r.rows * CELL });

/** Centre of a cell in world space. */
export function cellToWorld(r: RoomSize, col: number, row: number) {
  const { w, d } = roomExtent(r);
  return { x: -w / 2 + (col + 0.5) * CELL, z: -d / 2 + (row + 0.5) * CELL };
}

/** Cell containing a world point, or null when outside the room. */
export function worldToCell(r: RoomSize, x: number, z: number) {
  const { w, d } = roomExtent(r);
  const col = Math.floor((x + w / 2) / CELL);
  const row = Math.floor((z + d / 2) / CELL);
  if (col < 0 || row < 0 || col >= r.cols || row >= r.rows) return null;
  return { col, row };
}

/** Clamp a world point to stay `margin` metres inside the room. */
export function clampToRoom(r: RoomSize, x: number, z: number, margin = 0.3) {
  const { w, d } = roomExtent(r);
  return {
    x: Math.min(w / 2 - margin, Math.max(-w / 2 + margin, x)),
    z: Math.min(d / 2 - margin, Math.max(-d / 2 + margin, z)),
  };
}
