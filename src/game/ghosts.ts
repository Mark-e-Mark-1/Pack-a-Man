import { canGo, placeActor, nearlyCentered, type Actor } from "./actor";
import {
  DIR_VEC,
  DIRS,
  OPPOSITE,
  type Dir,
  wrapTileX,
} from "./maze";

export type GhostName = "blinky" | "pinky" | "inky" | "clyde";
export type GhostMode = "scatter" | "chase" | "frightened" | "eaten";

export interface Ghost extends Actor {
  name: GhostName;
  color: string;
  mode: GhostMode;
  scatter: { tx: number; ty: number };
  inHouse: boolean;
  frightenedFlash: boolean;
}

export function createGhosts(level: number): Ghost[] {
  const spd = 5.0 + (level - 1) * 0.12;
  const mk = (
    name: GhostName,
    color: string,
    tx: number,
    ty: number,
    dir: Dir,
    scatter: { tx: number; ty: number },
    inHouse: boolean,
  ): Ghost => ({
    ...placeActor(tx, ty, dir, spd),
    name,
    color,
    mode: "scatter",
    scatter,
    inHouse,
    frightenedFlash: false,
  });

  return [
    mk("blinky", "#ff3b3b", 13, 11, "left", { tx: 25, ty: 0 }, false),
    mk("pinky", "#ff9be4", 13, 14, "up", { tx: 2, ty: 0 }, true),
    mk("inky", "#46e8ff", 11, 14, "up", { tx: 27, ty: 30 }, true),
    mk("clyde", "#ffb347", 15, 14, "up", { tx: 0, ty: 30 }, true),
  ];
}

export function ghostTarget(
  ghost: Ghost,
  pac: Actor,
  blinky: Ghost,
): { tx: number; ty: number } {
  const ptx = pac.tx;
  const pty = pac.ty;
  const pv = DIR_VEC[pac.dir];

  if (ghost.mode === "eaten") return { tx: 13, ty: 14 };
  if (ghost.mode === "frightened") return ghost.scatter;
  if (ghost.mode === "scatter") return ghost.scatter;

  switch (ghost.name) {
    case "blinky":
      return { tx: ptx, ty: pty };
    case "pinky":
      return { tx: wrapTileX(ptx + pv.x * 4), ty: pty + pv.y * 4 };
    case "inky": {
      const pivot = { tx: wrapTileX(ptx + pv.x * 2), ty: pty + pv.y * 2 };
      return {
        tx: wrapTileX(pivot.tx + (pivot.tx - blinky.tx)),
        ty: pivot.ty + (pivot.ty - blinky.ty),
      };
    }
    case "clyde": {
      const dist = Math.hypot(ghost.tx - ptx, ghost.ty - pty);
      if (dist > 8) return { tx: ptx, ty: pty };
      return ghost.scatter;
    }
  }
}

export function chooseGhostDir(
  maze: number[][],
  ghost: Ghost,
  target: { tx: number; ty: number },
): Dir {
  const allowGate = ghost.mode === "eaten" || ghost.inHouse;
  let best: Dir = ghost.dir;
  let bestDist = Infinity;

  const options = DIRS.filter((d) => d !== OPPOSITE[ghost.dir]);
  const walkable = options.filter((d) => canGo(maze, ghost.tx, ghost.ty, d, allowGate));
  const pool = walkable.length
    ? walkable
    : DIRS.filter((d) => canGo(maze, ghost.tx, ghost.ty, d, allowGate));

  if (ghost.mode === "frightened") {
    if (!pool.length) return ghost.dir;
    return pool[Math.floor(Math.random() * pool.length)]!;
  }

  const order: Record<Dir, number> = { up: 0, left: 1, down: 2, right: 3 };
  for (const d of pool) {
    const v = DIR_VEC[d];
    const nx = wrapTileX(ghost.tx + v.x);
    const ny = ghost.ty + v.y;
    const dist = (nx - target.tx) ** 2 + (ny - target.ty) ** 2;
    if (dist < bestDist || (dist === bestDist && order[d] < order[best]!)) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

export { nearlyCentered };
