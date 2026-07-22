import {
  COLS,
  DIR_VEC,
  OPPOSITE,
  TILE,
  type Dir,
  isWalkable,
} from "./maze";

/**
 * Actors live on tile centers and ease from one tile to the next.
 * This avoids the “skip past center / stuck in corridor” bugs of free physics.
 */
export interface Actor {
  /** Pixel position of sprite center (derived each frame from tile + progress). */
  x: number;
  y: number;
  /** Current tile. */
  tx: number;
  ty: number;
  /** 0 at current tile center, 1 arrived at next tile. */
  progress: number;
  dir: Dir;
  nextDir: Dir | null;
  /** tiles per second */
  speed: number;
  mouth: number;
}

export function placeActor(tx: number, ty: number, dir: Dir, speed: number): Actor {
  const c = tileCenter(tx, ty);
  return {
    x: c.x,
    y: c.y,
    tx,
    ty,
    progress: 0,
    dir,
    nextDir: null,
    speed,
    mouth: 0,
  };
}

export function tileCenter(tx: number, ty: number): { x: number; y: number } {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
}

export function toTile(px: number, py: number): { tx: number; ty: number } {
  return { tx: Math.floor(px / TILE), ty: Math.floor(py / TILE) };
}

export function snapToCenter(actor: Actor): void {
  actor.progress = 0;
  syncPixels(actor);
}

export function nearlyCentered(actor: Actor, eps = 0.15): boolean {
  return actor.progress <= eps || actor.progress >= 1 - eps;
}

function wrapTx(tx: number): number {
  if (tx < 0) return COLS - 1;
  if (tx >= COLS) return 0;
  return tx;
}

function walkable(
  maze: number[][],
  tx: number,
  ty: number,
  allowGate: boolean,
): boolean {
  if (ty === 14 && (tx < 0 || tx >= COLS)) return true;
  return isWalkable(maze, tx, ty, allowGate);
}

export function canEnter(
  maze: number[][],
  fromX: number,
  fromY: number,
  dir: Dir,
  allowGate: boolean,
): boolean {
  const { tx, ty } = toTile(fromX, fromY);
  return canGo(maze, tx, ty, dir, allowGate);
}

export function canGo(
  maze: number[][],
  tx: number,
  ty: number,
  dir: Dir,
  allowGate = false,
): boolean {
  const v = DIR_VEC[dir];
  const nx = tx + v.x;
  const ny = ty + v.y;
  if (ty === 14 && ny === 14 && (nx < 0 || nx >= COLS)) return true;
  return walkable(maze, nx, ny, allowGate);
}

function syncPixels(actor: Actor): void {
  const v = DIR_VEC[actor.dir];
  const from = tileCenter(actor.tx, actor.ty);
  // Tunnel: allow tx outside 0..COLS-1 visually via progress
  if (actor.ty === 14 && (actor.tx + v.x < 0 || actor.tx + v.x >= COLS) && actor.progress > 0) {
    actor.x = from.x + v.x * actor.progress * TILE;
    actor.y = from.y;
    return;
  }
  const nextTx = wrapTx(actor.tx + v.x);
  const nextTy = actor.ty + v.y;
  const to = tileCenter(nextTx, nextTy);
  // For tunnel wrap pixel path
  if (actor.ty === 14 && (actor.tx === 0 && v.x < 0)) {
    actor.x = from.x + v.x * actor.progress * TILE;
    actor.y = from.y;
    return;
  }
  if (actor.ty === 14 && (actor.tx === COLS - 1 && v.x > 0)) {
    actor.x = from.x + v.x * actor.progress * TILE;
    actor.y = from.y;
    return;
  }
  actor.x = from.x + (to.x - from.x) * actor.progress;
  actor.y = from.y + (to.y - from.y) * actor.progress;
}

export function moveActor(
  actor: Actor,
  maze: number[][],
  dt: number,
  allowGate = false,
): void {
  // Instant reverse mid-tile: flip and invert progress
  if (actor.nextDir && actor.nextDir === OPPOSITE[actor.dir] && actor.progress > 0) {
    const v = DIR_VEC[actor.dir];
    actor.tx = wrapTx(actor.tx + v.x);
    actor.ty = actor.ty + v.y;
    // if we wrapped oddly, clamp
    if (actor.ty === 14 && (actor.tx < 0 || actor.tx >= COLS)) {
      actor.tx = wrapTx(actor.tx);
    }
    actor.progress = 1 - actor.progress;
    actor.dir = actor.nextDir;
    actor.nextDir = null;
    syncPixels(actor);
  } else if (actor.nextDir && actor.nextDir === OPPOSITE[actor.dir] && actor.progress === 0) {
    actor.dir = actor.nextDir;
    actor.nextDir = null;
  }

  // At rest on a tile center: choose facing
  if (actor.progress === 0) {
    if (actor.nextDir && canGo(maze, actor.tx, actor.ty, actor.nextDir, allowGate)) {
      actor.dir = actor.nextDir;
      actor.nextDir = null;
    }
    // If current dir blocked, try to stay put (waiting for a valid turn)
    if (!canGo(maze, actor.tx, actor.ty, actor.dir, allowGate)) {
      syncPixels(actor);
      return;
    }
  }

  // Advance along current dir
  actor.progress += actor.speed * dt;

  while (actor.progress >= 1) {
    const v = DIR_VEC[actor.dir];
    actor.tx = actor.tx + v.x;
    actor.ty = actor.ty + v.y;

    // Tunnel wrap
    if (actor.ty === 14) {
      if (actor.tx < 0) actor.tx = COLS - 1;
      if (actor.tx >= COLS) actor.tx = 0;
    }

    actor.progress -= 1;

    // Arrived on new tile center (progress remainder)
    // Apply queued turn if possible
    if (actor.nextDir && canGo(maze, actor.tx, actor.ty, actor.nextDir, allowGate)) {
      actor.dir = actor.nextDir;
      actor.nextDir = null;
    }

    // If we can't continue forward, stop exactly on this tile
    if (!canGo(maze, actor.tx, actor.ty, actor.dir, allowGate)) {
      actor.progress = 0;
      break;
    }
  }

  syncPixels(actor);
}
