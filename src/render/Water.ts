import { Container, Graphics } from "pixi.js";
import { rgb, type ThemePalette } from "../terrain/themes";

export class WaterLayer {
  root = new Container();
  private gfx = new Graphics();
  private t = 0;
  private w: number;
  private h: number;
  private pal: ThemePalette;
  y: number;

  constructor(worldW: number, worldH: number, waterY: number, pal: ThemePalette) {
    this.w = worldW;
    this.h = worldH;
    this.y = waterY;
    this.pal = pal;
    this.root.addChild(this.gfx);
  }

  update(dt: number) {
    this.t += dt;
    const g = this.gfx;
    g.clear();
    const y = this.y;
    g.moveTo(0, this.h);
    g.lineTo(0, y);
    const step = 10;
    for (let x = 0; x <= this.w; x += step) {
      const wave =
        Math.sin(x * 0.02 + this.t * 2.1) * 3.2 +
        Math.sin(x * 0.051 + this.t * 1.4) * 1.8;
      g.lineTo(x, y + wave);
    }
    g.lineTo(this.w, this.h);
    g.closePath();
    g.fill({ color: rgb(this.pal.water), alpha: 0.72 });
    g.moveTo(0, y);
    for (let x = 0; x <= this.w; x += step) {
      const wave = Math.sin(x * 0.02 + this.t * 2.1) * 3.2;
      g.lineTo(x, y + wave);
    }
    g.stroke({ color: rgb(this.pal.waterHi), width: 2, alpha: 0.55 });
    g.rect(0, y + 18, this.w, this.h);
    g.fill({ color: 0x08203a, alpha: 0.18 });
  }
}
