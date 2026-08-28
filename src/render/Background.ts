import { Container, Graphics } from "pixi.js";
import type { ThemePalette } from "../terrain/themes";

export class Background {
  root = new Container();
  private sky = new Graphics();
  private far = new Graphics();
  private clouds = new Graphics();
  private sun = new Graphics();
  private t = 0;
  private w: number;
  private h: number;
  private pal: ThemePalette;
  private blobs: { x: number; y: number; s: number; v: number }[] = [];

  constructor(worldW: number, worldH: number, pal: ThemePalette, isNight: boolean) {
    this.w = worldW;
    this.h = worldH;
    this.pal = pal;
    this.root.addChild(this.sky, this.sun, this.far, this.clouds);
    this.drawSky(isNight);
    this.drawSun(isNight);
    this.drawHills();
    for (let i = 0; i < 9; i++) {
      this.blobs.push({
        x: Math.random() * worldW,
        y: 40 + Math.random() * 180,
        s: 30 + Math.random() * 50,
        v: 6 + Math.random() * 10,
      });
    }
  }

  private drawSky(night: boolean) {
    const g = this.sky;
    g.clear();
    const top = night ? 0x1a2744 : this.pal.skyTop;
    const bot = night ? 0x6a4060 : this.pal.skyBottom;
    g.rect(0, 0, this.w, this.h);
    g.fill({ color: bot });
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const y = (this.h * 0.7 * t);
      const c = mix(top, bot, t);
      g.rect(0, y, this.w, this.h / steps + 2);
      g.fill({ color: c, alpha: 1 - t * 0.15 });
    }
  }

  private drawSun(night: boolean) {
    this.sun.clear();
    if (night) {
      this.sun.circle(this.w * 0.82, 90, 28);
      this.sun.fill({ color: 0xf4f1c8, alpha: 0.9 });
      this.sun.circle(this.w * 0.83, 82, 22);
      this.sun.fill({ color: 0x1a2744, alpha: 1 });
      return;
    }
    this.sun.circle(this.w * 0.18, 110, 44);
    this.sun.fill({ color: 0xfff1a8, alpha: 0.95 });
    this.sun.circle(this.w * 0.18, 110, 70);
    this.sun.fill({ color: 0xffe48a, alpha: 0.18 });
  }

  private drawHills() {
    const g = this.far;
    g.clear();
    const hill = (color: number, base: number, amp: number, seed: number) => {
      g.moveTo(0, this.h);
      for (let x = 0; x <= this.w; x += 12) {
        const y = base + Math.sin(x * 0.003 + seed) * amp + Math.sin(x * 0.01 + seed * 2) * amp * 0.35;
        g.lineTo(x, y);
      }
      g.lineTo(this.w, this.h);
      g.closePath();
      g.fill({ color, alpha: 0.55 });
    };
    hill(this.pal.far, this.h * 0.58, 50, 1);
    hill(this.pal.mid, this.h * 0.66, 36, 2.2);
  }

  update(dt: number) {
    this.t += dt;
    const g = this.clouds;
    g.clear();
    for (const c of this.blobs) {
      c.x += c.v * dt;
      if (c.x > this.w + 80) c.x = -80;
      cloud(g, c.x, c.y + Math.sin(this.t * 0.4 + c.x) * 4, c.s);
    }
  }
}

function cloud(g: Graphics, x: number, y: number, s: number) {
  g.ellipse(x, y, s, s * 0.55);
  g.fill({ color: 0xffffff, alpha: 0.55 });
  g.ellipse(x - s * 0.5, y + 4, s * 0.7, s * 0.42);
  g.fill({ color: 0xffffff, alpha: 0.5 });
  g.ellipse(x + s * 0.45, y + 6, s * 0.6, s * 0.4);
  g.fill({ color: 0xffffff, alpha: 0.48 });
}

function mix(a: number, b: number, t: number) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}
