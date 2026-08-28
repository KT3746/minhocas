export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  musicOn = true;
  private musicTimer: number | null = null;
  private step = 0;

  unlock() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    void this.ctx.resume();
    this.startMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
  }

  private now() {
    return this.ctx?.currentTime ?? 0;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = "square",
    vol = 0.12,
    slide = 0,
  ) {
    if (!this.ctx || !this.master || this.muted) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, this.now());
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), this.now() + dur);
    g.gain.setValueAtTime(vol, this.now());
    g.gain.exponentialRampToValueAtTime(0.0001, this.now() + dur);
    o.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(this.now() + dur + 0.02);
  }

  private noise(dur: number, vol = 0.08) {
    if (!this.ctx || !this.master || this.muted) return;
    const n = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = n;
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    g.gain.setValueAtTime(vol, this.now());
    g.gain.exponentialRampToValueAtTime(0.0001, this.now() + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start();
  }

  click() {
    this.tone(520, 0.05, "square", 0.05);
  }
  jump() {
    this.tone(240, 0.12, "square", 0.08, 220);
  }
  charge() {
    this.tone(180, 0.06, "sawtooth", 0.03, 80);
  }
  fire() {
    this.tone(140, 0.16, "sawtooth", 0.1, -80);
    this.noise(0.12, 0.06);
  }
  explosion(big = false) {
    this.noise(big ? 0.45 : 0.22, big ? 0.16 : 0.1);
    this.tone(big ? 70 : 110, big ? 0.4 : 0.2, "triangle", 0.1, -50);
  }
  splash() {
    this.noise(0.25, 0.07);
    this.tone(420, 0.18, "sine", 0.05, -200);
  }
  hurt() {
    this.tone(180, 0.12, "square", 0.08, -90);
  }
  collect() {
    this.tone(523, 0.08, "sine", 0.07);
    this.tone(784, 0.12, "sine", 0.06);
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, "triangle", 0.08), i * 140));
  }
  lose() {
    [392, 330, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, "triangle", 0.08), i * 180));
  }
  tick() {
    this.tone(880, 0.04, "square", 0.04);
  }

  private startMusic() {
    if (this.musicTimer) return;
    const notes = [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 7, 4, 0, -5];
    const loop = () => {
      if (!this.ctx || !this.master || this.muted || !this.musicOn) {
        this.musicTimer = window.setTimeout(loop, 400);
        return;
      }
      const n = notes[this.step % notes.length]!;
      this.tone(220 * Math.pow(2, n / 12), 0.22, "triangle", 0.035);
      if (this.step % 4 === 0) this.tone(110, 0.1, "sine", 0.03);
      this.step++;
      this.musicTimer = window.setTimeout(loop, 280);
    };
    loop();
  }
}
