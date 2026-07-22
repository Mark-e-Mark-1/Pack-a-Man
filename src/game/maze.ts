/** Classic Pac-Man–style maze: 28 × 31 tiles */

export const COLS = 28;
export const ROWS = 31;
export const TILE = 16;

export const WALL = 1;
export const PATH = 0;
export const PELLET = 2;
export const POWER = 3;
export const GATE = 4;

/**
 * Legend:
 * # wall  . pellet  o power  = ghost gate  space empty path
 */
const RAW = [
  "############################",
  "#............##............#",
  "#.####.#####.##.#####.####.#",
  "#o####.#####.##.#####.####o#",
  "#.####.#####.##.#####.####.#",
  "#..........................#",
  "#.####.##.########.##.####.#",
  "#.####.##.########.##.####.#",
  "#......##....##....##......#",
  "######.##### ## #####.######",
  "     #.##### ## #####.#     ",
  "     #.##          ##.#     ",
  "     #.## ###==### ##.#     ",
  "######.## #      # ##.######",
  "      .   #      #   .      ",
  "######.## #      # ##.######",
  "     #.## ######## ##.#     ",
  "     #.##          ##.#     ",
  "     #.## ######## ##.#     ",
  "######.## ######## ##.######",
  "#............##............#",
  "#.####.#####.##.#####.####.#",
  "#.####.#####.##.#####.####.#",
  "#o..##................##..o#",
  "###.##.##.########.##.##.###",
  "###.##.##.########.##.##.###",
  "#......##....##....##......#",
  "#.##########.##.##########.#",
  "#.##########.##.##########.#",
  "#..........................#",
  "############################",
];

export type Dir = "up" | "down" | "left" | "right";

export const DIRS: Dir[] = ["up", "down", "left", "right"];

export const DIR_VEC: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export function buildMaze(): number[][] {
  return RAW.map((row) =>
    [...row].map((ch) => {
      if (ch === "#") return WALL;
      if (ch === ".") return PELLET;
      if (ch === "o") return POWER;
      if (ch === "=") return GATE;
      return PATH;
    }),
  );
}

export function cloneMaze(maze: number[][]): number[][] {
  return maze.map((r) => r.slice());
}

export function countPellets(maze: number[][]): number {
  let n = 0;
  for (const row of maze) {
    for (const t of row) if (t === PELLET || t === POWER) n++;
  }
  return n;
}

export function isWalkable(
  maze: number[][],
  tx: number,
  ty: number,
  allowGate = false,
): boolean {
  // Horizontal tunnel wrap
  if (ty >= 0 && ty < ROWS && (tx < 0 || tx >= COLS)) {
    return ty === 14; // tunnel row
  }
  if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) return false;
  const t = maze[ty]![tx]!;
  if (t === WALL) return false;
  if (t === GATE) return allowGate;
  return true;
}

export function wrapTileX(tx: number): number {
  if (tx < 0) return COLS - 1;
  if (tx >= COLS) return 0;
  return tx;
}
