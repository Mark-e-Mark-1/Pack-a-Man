import { moveActor, nearlyCentered, placeActor, type Actor } from "./actor";
import { GameAudio } from "./audio";
import {
  chooseGhostDir,
  createGhosts,
  ghostTarget,
  type Ghost,
  type GhostMode,
} from "./ghosts";
import { Input } from "./input";
import {
  PELLET,
  POWER,
  PATH,
  buildMaze,
  cloneMaze,
  countPellets,
} from "./maze";
import { drawFrame } from "./render";

const HIGH_KEY = "pack-a-man-high";

type Phase = "title" | "ready" | "playing" | "dying" | "clear" | "gameover";

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private input = new Input();
  private audio = new GameAudio();

  private maze = buildMaze();
  private pac!: Actor;
  private ghosts: Ghost[] = [];
  private score = 0;
  private high = Number(localStorage.getItem(HIGH_KEY) ?? 0);
  private lives = 3;
  private level = 1;
  private pelletsLeft = 0;
  private phase: Phase = "title";
  private phaseTimer = 0;
  private modeTimer = 0;
  private modeIndex = 0;
  private frightenedTimer = 0;
  private ghostEatCombo = 0;
  private releaseTimer = 0;
  private chompFlip = false;

  private readonly schedule: { mode: GhostMode; time: number }[] = [
    { mode: "scatter", time: 7 },
    { mode: "chase", time: 20 },
    { mode: "scatter", time: 7 },
    { mode: "chase", time: 20 },
    { mode: "scatter", time: 5 },
    { mode: "chase", time: 20 },
    { mode: "scatter", time: 5 },
    { mode: "chase", time: 9999 },
  ];

  private el = {
    score: document.getElementById("score")!,
    high: document.getElementById("high")!,
    level: document.getElementById("level")!,
    lives: document.getElementById("lives")!,
    overlay: document.getElementById("overlay")!,
    overlayTitle: document.getElementById("overlay-title")!,
    startBtn: document.getElementById("start-btn")!,
  };

  private last = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.canvas.tabIndex = 0;
    this.canvas.style.outline = "none";
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    this.ctx = ctx;

    this.el.high.textContent = String(this.high);
    this.el.startBtn.addEventListener("click", () => void this.start());
    this.canvas.addEventListener("click", () => this.canvas.focus({ preventScroll: true }));
    this.resetActors();
    this.pelletsLeft = countPellets(this.maze);
    this.updateHud();
    this.draw();
    requestAnimationFrame(this.frame);
  }

  private async start(): Promise<void> {
    await this.audio.unlock();
    this.audio.start();
    this.score = 0;
    this.lives = 3;
    this.level = 1;
    this.maze = cloneMaze(buildMaze());
    this.pelletsLeft = countPellets(this.maze);
    this.el.overlay.classList.add("hidden");
    this.el.startBtn.blur();
    this.canvas.focus({ preventScroll: true });
    this.beginLife("ready");
  }

  private beginLife(phase: Phase = "ready"): void {
    this.resetActors();
    this.modeIndex = 0;
    this.modeTimer = this.schedule[0]!.time;
    this.frightenedTimer = 0;
    this.ghostEatCombo = 0;
    this.releaseTimer = 0;
    this.setGhostMode("scatter", false);
    this.phase = phase;
    this.phaseTimer = phase === "ready" ? 1.2 : 0;
    this.updateHud();
  }

  private resetActors(): void {
    // Bottom center of the long horizontal lane (classic feel)
    this.pac = placeActor(14, 23, "left", 6.4 + (this.level - 1) * 0.15);
    this.ghosts = createGhosts(this.level);
  }

  private frame = (t: number): void => {
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
    this.last = t;
    this.update(dt);
    this.draw();
    requestAnimationFrame(this.frame);
  };

  private update(dt: number): void {
    if (this.input.desired) this.pac.nextDir = this.input.desired;

    if (this.phase === "title") return;

    if (
      this.phase === "ready" ||
      this.phase === "dying" ||
      this.phase === "clear" ||
      this.phase === "gameover"
    ) {
      this.phaseTimer -= dt;
      if (this.phaseTimer > 0) return;

      if (this.phase === "ready") {
        this.phase = "playing";
        return;
      }
      if (this.phase === "dying") {
        this.lives -= 1;
        this.updateHud();
        if (this.lives <= 0) {
          this.phase = "gameover";
          this.showOverlay("GAME OVER", true);
          return;
        }
        this.beginLife("ready");
        return;
      }
      if (this.phase === "clear") {
        this.level += 1;
        this.maze = cloneMaze(buildMaze());
        this.pelletsLeft = countPellets(this.maze);
        this.beginLife("ready");
        return;
      }
      return;
    }

    this.updateModes(dt);
    this.releaseTimer += dt;

    if (this.releaseTimer > 1.5 && this.ghosts[1]?.inHouse) this.leaveHouse(this.ghosts[1]);
    if (this.releaseTimer > 4 && this.ghosts[2]?.inHouse) this.leaveHouse(this.ghosts[2]);
    if (this.releaseTimer > 7 && this.ghosts[3]?.inHouse) this.leaveHouse(this.ghosts[3]);

    moveActor(this.pac, this.maze, dt, false);
    this.pac.mouth += dt * 14;
    this.eatTiles();

    const blinky = this.ghosts[0]!;
    for (const g of this.ghosts) {
      if (g.inHouse) continue;

      if (nearlyCentered(g)) {
        const target = ghostTarget(g, this.pac, blinky);
        const choice = chooseGhostDir(this.maze, g, target);
        g.nextDir = choice;
      }

      g.speed =
        g.mode === "frightened" ? 3.4 : g.mode === "eaten" ? 9 : 5.0 + (this.level - 1) * 0.12;
      moveActor(g, this.maze, dt, g.mode === "eaten");

      if (g.mode === "eaten" && g.progress === 0 && g.tx >= 11 && g.tx <= 16 && g.ty >= 13 && g.ty <= 15) {
        g.mode = this.currentGlobalMode();
        this.leaveHouse(g);
      }

      this.checkCollision(g);
    }

    if (this.pelletsLeft <= 0) {
      this.phase = "clear";
      this.phaseTimer = 2;
      this.audio.win();
    }
  }

  private leaveHouse(g: Ghost): void {
    g.inHouse = false;
    g.tx = 13;
    g.ty = 11;
    g.progress = 0;
    g.dir = "left";
    g.nextDir = null;
    g.x = 13 * 16 + 8;
    g.y = 11 * 16 + 8;
    g.mode = this.frightenedTimer > 0 ? "frightened" : this.currentGlobalMode();
  }

  private currentGlobalMode(): GhostMode {
    return this.schedule[Math.min(this.modeIndex, this.schedule.length - 1)]!.mode;
  }

  private updateModes(dt: number): void {
    if (this.frightenedTimer > 0) {
      this.frightenedTimer -= dt;
      if (this.frightenedTimer <= 0) {
        this.frightenedTimer = 0;
        this.ghostEatCombo = 0;
        this.setGhostMode(this.currentGlobalMode(), true);
      }
      return;
    }

    this.modeTimer -= dt;
    if (this.modeTimer <= 0) {
      this.modeIndex = Math.min(this.modeIndex + 1, this.schedule.length - 1);
      this.modeTimer = this.schedule[this.modeIndex]!.time;
      this.setGhostMode(this.currentGlobalMode(), true);
    }
  }

  private setGhostMode(mode: GhostMode, reverse: boolean): void {
    for (const g of this.ghosts) {
      if (g.mode === "eaten" || g.inHouse) continue;
      if (reverse && (g.mode === "chase" || g.mode === "scatter")) {
        const opp = { up: "down", down: "up", left: "right", right: "left" } as const;
        g.nextDir = opp[g.dir];
      }
      g.mode = mode;
    }
  }

  private eatTiles(): void {
    // Sample the tile Pac is leaving/occupying
    const tx = this.pac.tx;
    const ty = this.pac.ty;
    if (this.pac.progress > 0.5) return;
    const row = this.maze[ty];
    if (!row) return;
    const t = row[tx];
    if (t === PELLET) {
      row[tx] = PATH;
      this.pelletsLeft--;
      this.addScore(10);
      this.chompFlip = !this.chompFlip;
      if (this.chompFlip) this.audio.chomp();
    } else if (t === POWER) {
      row[tx] = PATH;
      this.pelletsLeft--;
      this.addScore(50);
      this.audio.power();
      this.frightenedTimer = Math.max(6, 9 - this.level * 0.5);
      this.ghostEatCombo = 0;
      for (const g of this.ghosts) {
        if (!g.inHouse && g.mode !== "eaten") {
          g.mode = "frightened";
          const opp = { up: "down", down: "up", left: "right", right: "left" } as const;
          g.nextDir = opp[g.dir];
        }
      }
    }
  }

  private checkCollision(g: Ghost): void {
    if (g.inHouse) return;
    const dist = Math.hypot(g.x - this.pac.x, g.y - this.pac.y);
    if (dist > 10) return;

    if (g.mode === "frightened") {
      g.mode = "eaten";
      this.ghostEatCombo += 1;
      const pts = 200 * 2 ** (this.ghostEatCombo - 1);
      this.addScore(pts);
      this.audio.eatGhost();
      return;
    }
    if (g.mode === "eaten") return;

    this.phase = "dying";
    this.phaseTimer = 1.4;
    this.audio.death();
  }

  private addScore(n: number): void {
    this.score += n;
    if (this.score > this.high) {
      this.high = this.score;
      localStorage.setItem(HIGH_KEY, String(this.high));
    }
    if (this.score >= 10000 && this.score - n < 10000) this.lives += 1;
    this.updateHud();
  }

  private updateHud(): void {
    this.el.score.textContent = String(this.score);
    this.el.high.textContent = String(this.high);
    this.el.level.textContent = String(this.level);
    this.el.lives.innerHTML = "";
    for (let i = 0; i < this.lives; i++) {
      const d = document.createElement("div");
      d.className = "life";
      this.el.lives.appendChild(d);
    }
  }

  private showOverlay(title: string, showBtn: boolean): void {
    this.el.overlayTitle.textContent = title;
    this.el.startBtn.textContent = "Play Again";
    this.el.startBtn.style.display = showBtn ? "inline-block" : "none";
    this.el.overlay.classList.remove("hidden");
  }

  private draw(): void {
    let msg: string | undefined;
    if (this.phase === "ready") msg = "READY!";
    if (this.phase === "clear") msg = "LEVEL CLEAR";

    drawFrame(this.ctx, this.maze, this.pac, this.ghosts, {
      frightenedTimer: this.frightenedTimer,
      pausedMessage: msg,
    });
  }
}
