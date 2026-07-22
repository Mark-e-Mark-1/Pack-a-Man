import type { Dir } from "./maze";

/**
 * Sticky desired direction (classic Pac-Man feel).
 * Uses e.code so WASD work regardless of layout / focus quirks.
 */
export class Input {
  desired: Dir | null = null;
  private swipe: { x: number; y: number } | null = null;

  constructor() {
    window.addEventListener("keydown", this.onKey, { capture: true });
    window.addEventListener("touchstart", this.onTouchStart, { passive: true });
    window.addEventListener("touchend", this.onTouchEnd, { passive: true });

    document.querySelectorAll<HTMLButtonElement>("[data-dir]").forEach((btn) => {
      const apply = (e: Event) => {
        e.preventDefault();
        this.desired = btn.dataset.dir as Dir;
      };
      btn.addEventListener("pointerdown", apply);
      btn.addEventListener("click", apply);
    });

    if (window.matchMedia("(pointer: coarse)").matches) {
      document.getElementById("touch-pad")?.classList.add("visible");
    }
  }

  private onKey = (e: KeyboardEvent): void => {
    const byCode: Record<string, Dir> = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      KeyW: "up",
      KeyS: "down",
      KeyA: "left",
      KeyD: "right",
    };
    const byKey: Record<string, Dir> = {
      w: "up",
      W: "up",
      s: "down",
      S: "down",
      a: "left",
      A: "left",
      d: "right",
      D: "right",
    };
    const dir = byCode[e.code] ?? byKey[e.key];
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    this.desired = dir;
  };

  private onTouchStart = (e: TouchEvent): void => {
    const t = e.changedTouches[0];
    if (!t) return;
    if ((e.target as HTMLElement)?.closest?.(".tbtn, .cta, .overlay")) return;
    this.swipe = { x: t.clientX, y: t.clientY };
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (!this.swipe) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - this.swipe.x;
    const dy = t.clientY - this.swipe.y;
    this.swipe = null;
    if (Math.hypot(dx, dy) < 24) return;
    this.desired =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
  };
}
