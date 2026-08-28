import { Texture, Sprite } from "pixi.js";
import { THEMES, type ThemeId, type ThemePalette } from "./themes";
import { generateMask } from "./generate";
import type { MapLayout } from "../config";
import { clamp, fbm2, hash2 } from "../math";

export class Terrain {
  width: number;
  height: number;
  waterY: number;
  solid: Uint8Array;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData;
  sprite: Sprite;
  theme: ThemeId;
  palette: ThemePalette;

  constructor(layout: MapLayout, theme: ThemeId, seed: number) {
    const gen = generateMask(layout, seed);
    this.width = gen.width;
    this.height = gen.height;
    this.waterY = gen.waterY;
    this.solid = gen.solid;
    this.theme = theme;
    this.palette = THEMES[theme];

    this.canvas = document.createElement("canvas");
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
    this.image = this.ctx.createImageData(this.width, this.height);
    this.paintAll();
    this.ctx.putImageData(this.image, 0, 0);

    const tex = Texture.from(this.canvas);
    this.sprite = new Sprite(tex);
    this.sprite.roundPixels = false;
  }

  private paintAll() {
    const { width: w, height: h, solid, image, palette } = this;
    const d = image.data;
    const depth = new Uint8Array(w * h);
    for (let x = 0; x < w; x++) {
      let dep = 0;
      for (let y = 0; y < h; y++) {
        const i = y * w + x;
        if (!solid[i]) {
          dep = 0;
          continue;
        }
        const openAbove = y === 0 || !solid[i - w];
        dep = openAbove ? 1 : Math.min(255, dep + 1);
        depth[i] = dep;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const p = i * 4;
        if (!solid[i]) {
          d[p] = d[p + 1] = d[p + 2] = d[p + 3] = 0;
          continue;
        }
        const dep = depth[i]!;
        const n = fbm2(x * 0.035, y * 0.035, 11, 3);
        const speckle = hash2(x, y, 3);
        let c: readonly number[];
        if (dep <= 6) {
          c = n > 0.55 ? palette.grassDark : palette.grass;
        } else if (dep <= 16) {
          c = n > 0.62 ? palette.dirtDark : palette.dirt;
        } else if (y > this.waterY + 8) {
          c = speckle > 0.7 ? palette.rock : palette.dirtDark;
        } else {
          c = n > 0.72 ? palette.rock : n > 0.45 ? palette.dirt : palette.dirtDark;
        }
        if (speckle > 0.965) c = palette.rock;
        const edge =
          (x > 0 && !solid[i - 1]) ||
          (x < w - 1 && !solid[i + 1]) ||
          (y > 0 && !solid[i - w]) ||
          (y < h - 1 && !solid[i + w]);
        let shade = 1 - Math.min(0.16, dep / 140) + (n - 0.5) * 0.1;
        if (edge) shade *= 0.72;
        d[p] = clamp(c[0]! * shade, 0, 255);
        d[p + 1] = clamp(c[1]! * shade, 0, 255);
        d[p + 2] = clamp(c[2]! * shade, 0, 255);
        d[p + 3] = 255;
      }
    }
  }

  isSolid(x: number, y: number): boolean {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return false;
    return this.solid[iy * this.width + ix] !== 0;
  }

  circleBlocked(x: number, y: number, r: number): boolean {
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      if (this.isSolid(x + Math.cos(a) * r, y + Math.sin(a) * r)) return true;
    }
    if (this.isSolid(x, y)) return true;
    return false;
  }

  surfaceY(x: number, fromY = 0): number {
    const ix = clamp(x | 0, 0, this.width - 1);
    for (let y = Math.max(0, fromY | 0); y < this.height; y++) {
      if (this.solid[y * this.width + ix]) return y;
    }
    return this.height;
  }

  normal(x: number, y: number): { x: number; y: number } {
    let nx = 0;
    let ny = 0;
    for (let oy = -3; oy <= 3; oy++) {
      for (let ox = -3; ox <= 3; ox++) {
        if (!ox && !oy) continue;
        if (this.isSolid(x + ox, y + oy)) {
          nx -= ox;
          ny -= oy;
        }
      }
    }
    const l = Math.hypot(nx, ny) || 1;
    return { x: nx / l, y: ny / l };
  }

  destroyCircle(cx: number, cy: number, radius: number): { x: number; y: number; color: number }[] {
    const chunks: { x: number; y: number; color: number }[] = [];
    const r = Math.max(4, radius);
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r - 1));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + r + 1));
    const y0 = Math.max(0, Math.floor(cy - r - 1));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + r + 1));
    const d = this.image.data;
    const w = this.width;

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const dist2 = dx * dx + dy * dy;
        if (dist2 > r2) continue;
        const i = y * w + x;
        if (!this.solid[i]) continue;
        const p = i * 4;
        if (chunks.length < 48 && ((x + y) & 3) === 0) {
          chunks.push({
            x,
            y,
            color: (d[p]! << 16) | (d[p + 1]! << 8) | d[p + 2]!,
          });
        }
        this.solid[i] = 0;
        d[p + 3] = 0;
      }
    }

    this.ctx.putImageData(this.image, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    const src = this.sprite.texture.source as { update?: () => void };
    src.update?.();
    return chunks;
  }

  spawnPoints(count: number, minDist: number, rng: { range: (a: number, b: number) => number }): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = [];
    let gap = minDist;
    for (let attempt = 0; attempt < 800 && pts.length < count; attempt++) {
      const x = rng.range(50, this.width - 50);
      const y = this.surfaceY(x);
      if (y < 40 || y > this.waterY - 24) continue;
      if (!this.isSolid(x, y) || this.isSolid(x, y - 14)) continue;
      if (pts.some((p) => Math.abs(p.x - x) < gap)) continue;
      pts.push({ x, y: y - 10 });
      if (attempt > 400) gap *= 0.85;
    }
    return pts;
  }
}
