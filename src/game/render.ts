import type { Actor } from "./actor";
import type { Ghost } from "./ghosts";
import {
  COLS,
  GATE,
  PATH,
  PELLET,
  POWER,
  ROWS,
  TILE,
  WALL,
} from "./maze";

const W = COLS * TILE;
const H = ROWS * TILE;

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  maze: number[][],
  pac: Actor,
  ghosts: Ghost[],
  opts: { frightenedTimer: number; pausedMessage?: string },
): void {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  drawMaze(ctx, maze);
  for (const g of ghosts) drawGhost(ctx, g, opts.frightenedTimer);
  drawPac(ctx, pac);

  if (opts.pausedMessage) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, H / 2 - 24, W, 48);
    ctx.fillStyle = "#ffe14a";
    ctx.font = "14px 'Press Start 2P', monospace";
    ctx.textAlign = "center";
    ctx.fillText(opts.pausedMessage, W / 2, H / 2 + 6);
  }
}

function drawMaze(ctx: CanvasRenderingContext2D, maze: number[][]): void {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = maze[y]![x]!;
      const px = x * TILE;
      const py = y * TILE;
      if (t === WALL) {
        ctx.fillStyle = "#1a2f8a";
        ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = "#4d7cff";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      } else if (t === GATE) {
        ctx.fillStyle = "#ffb6c8";
        ctx.fillRect(px + 1, py + TILE / 2 - 1, TILE - 2, 2);
      } else if (t === PELLET) {
        ctx.fillStyle = "#ffb8ae";
        ctx.beginPath();
        ctx.arc(px + TILE / 2, py + TILE / 2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === POWER) {
        ctx.fillStyle = "#ffb8ae";
        ctx.beginPath();
        ctx.arc(px + TILE / 2, py + TILE / 2, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === PATH) {
        // empty
      }
    }
  }
}

function drawPac(ctx: CanvasRenderingContext2D, pac: Actor): void {
  const mouth = 0.35 + Math.sin(pac.mouth) * 0.28;
  let start = mouth;
  let end = Math.PI * 2 - mouth;
  if (pac.dir === "right") {
    /* default */
  } else if (pac.dir === "left") {
    start = Math.PI + mouth;
    end = Math.PI - mouth;
  } else if (pac.dir === "up") {
    start = -Math.PI / 2 + mouth;
    end = -Math.PI / 2 - mouth + Math.PI * 2;
  } else {
    start = Math.PI / 2 + mouth;
    end = Math.PI / 2 - mouth + Math.PI * 2;
  }

  ctx.fillStyle = "#ffe14a";
  ctx.beginPath();
  ctx.moveTo(pac.x, pac.y);
  ctx.arc(pac.x, pac.y, 7, start, end, false);
  ctx.closePath();
  ctx.fill();
}

function drawGhost(
  ctx: CanvasRenderingContext2D,
  g: Ghost,
  frightenedTimer: number,
): void {
  const r = 7.5;
  let body = g.color;
  let eyes = true;

  if (g.mode === "eaten") {
    body = "transparent";
  } else if (g.mode === "frightened") {
    const flash = frightenedTimer < 2 && Math.floor(frightenedTimer * 8) % 2 === 0;
    body = flash ? "#fff" : "#3b5bff";
    g.frightenedFlash = flash;
  }

  if (g.mode !== "eaten") {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(g.x, g.y - 1, r, Math.PI, 0);
    ctx.lineTo(g.x + r, g.y + r);
    for (let i = 0; i < 3; i++) {
      const x0 = g.x + r - (i * (2 * r)) / 3;
      ctx.quadraticCurveTo(x0 - r / 3, g.y + r - 4, x0 - (2 * r) / 3, g.y + r);
    }
    ctx.closePath();
    ctx.fill();
  }

  if (eyes || g.mode === "eaten") {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(g.x - 3, g.y - 2, 2.4, 0, Math.PI * 2);
    ctx.arc(g.x + 3, g.y - 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    const look =
      g.dir === "left"
        ? -1
        : g.dir === "right"
          ? 1
          : 0;
    const lookY = g.dir === "up" ? -1 : g.dir === "down" ? 1 : 0;
    ctx.fillStyle = "#223";
    ctx.beginPath();
    ctx.arc(g.x - 3 + look, g.y - 2 + lookY, 1.1, 0, Math.PI * 2);
    ctx.arc(g.x + 3 + look, g.y - 2 + lookY, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}
