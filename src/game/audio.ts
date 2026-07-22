export class GameAudio {
  private ctx: AudioContext | null = null;
  private unlocked = false;

  async unlock(): Promise<void> {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this.unlocked = true;
  }

  chomp(): void {
    this.blip(420, 280, 0.05, "square", 0.05);
  }

  power(): void {
    this.blip(180, 420, 0.25, "sawtooth", 0.08);
  }

  eatGhost(): void {
    this.arpeggio([523, 659, 784, 1046], 0.06, 0.1);
  }

  death(): void {
    this.blip(440, 80, 0.55, "sawtooth", 0.12);
  }

  start(): void {
    this.arpeggio([262, 330, 392, 523], 0.09, 0.1);
  }

  win(): void {
    this.arpeggio([392, 494, 587, 784, 988], 0.08, 0.1);
  }

  private blip(
    from: number,
    to: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    if (!this.unlocked || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private arpeggio(notes: number[], step: number, vol: number): void {
    notes.forEach((n, i) => {
      window.setTimeout(() => this.blip(n, n * 0.9, step * 1.2, "square", vol), i * step * 1000);
    });
  }
}
