import { Container } from "pixi.js";
import { clamp, lerp } from "../math";

export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  tx = 0;
  ty = 0;
  tzoom = 1;
  shake = 0;
  viewW = 1280;
  viewH = 720;
  worldW = 2400;
  worldH = 820;

  follow(x: number, y: number, zoom = this.tzoom) {
    this.tx = x;
    this.ty = y;
    this.tzoom = zoom;
  }

  bump(amount: number) {
    this.shake = Math.max(this.shake, amount);
  }

  showAll() {
    const z = Math.min(this.viewW / this.worldW, this.viewH / (this.worldH * 0.92)) * 0.98;
    this.tzoom = clamp(z, 0.38, 1);
    this.tx = this.worldW / 2;
    this.ty = this.worldH / 2 - 20;
  }

  update(dt: number, world: Container) {
    this.x = lerp(this.x, this.tx, 1 - Math.pow(0.001, dt));
    this.y = lerp(this.y, this.ty, 1 - Math.pow(0.001, dt));
    this.zoom = lerp(this.zoom, this.tzoom, 1 - Math.pow(0.0008, dt));
    this.shake = Math.max(0, this.shake - dt * 18);
    const z = this.zoom;
    let px = this.viewW / 2 - this.x * z;
    let py = this.viewH / 2 - this.y * z;
    const minX = this.viewW - this.worldW * z;
    const minY = this.viewH - this.worldH * z;
    if (this.worldW * z > this.viewW) px = clamp(px, minX, 0);
    else px = (this.viewW - this.worldW * z) / 2;
    if (this.worldH * z > this.viewH) py = clamp(py, minY, 0);
    else py = (this.viewH - this.worldH * z) / 2;
    if (this.shake > 0.2) {
      px += (Math.random() - 0.5) * this.shake * 2.4;
      py += (Math.random() - 0.5) * this.shake * 2.4;
    }
    world.position.set(px, py);
    world.scale.set(z);
  }

  screenToWorld(sx: number, sy: number, world: Container): { x: number; y: number } {
    const z = world.scale.x || 1;
    return {
      x: (sx - world.position.x) / z,
      y: (sy - world.position.y) / z,
    };
  }
}
