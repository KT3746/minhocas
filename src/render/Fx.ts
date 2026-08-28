import { Graphics } from "pixi.js";
import type { Particle, Projectile, Crate, FirePatch } from "../entities/types";
import { TEAM_META } from "../config";

export class FxLayer {
  gfx = new Graphics();

  draw(
    projectiles: Projectile[],
    crates: Crate[],
    particles: Particle[],
    fires: FirePatch[],
    t: number,
  ) {
    const g = this.gfx;
    g.clear();

    for (const f of fires) {
      const flicker = 0.75 + Math.sin(t * 12 + f.x) * 0.25;
      g.circle(f.x, f.y, f.r * flicker);
      g.fill({ color: 0xff7a18, alpha: 0.55 * (f.life / 6) });
      g.circle(f.x, f.y - 4, f.r * 0.55);
      g.fill({ color: 0xffee55, alpha: 0.5 * flicker });
    }

    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === "smoke") {
        g.circle(p.x, p.y, p.size * (1.4 - a * 0.4));
        g.fill({ color: p.color, alpha: 0.22 * a });
      } else if (p.kind === "ring") {
        g.circle(p.x, p.y, p.size * (1 - a) * 2 + 6);
        g.stroke({ color: 0xfff2c4, width: 3, alpha: a * 0.7 });
      } else {
        g.circle(p.x, p.y, p.size);
        g.fill({ color: p.color, alpha: 0.2 + a * 0.8 });
      }
    }

    for (const c of crates) {
      if (c.open) continue;
      const col = c.kind === "health" ? 0x4ade80 : 0xfbbf24;
      g.roundRect(c.x - 8, c.y - 8, 16, 16, 3);
      g.fill({ color: col });
      g.roundRect(c.x - 8, c.y - 8, 16, 16, 3);
      g.stroke({ color: 0x3a2a10, width: 2 });
      g.rect(c.x - 8, c.y - 2, 16, 4);
      g.fill({ color: 0x3a2a10, alpha: 0.35 });
      g.rect(c.x - 2, c.y - 8, 4, 16);
      g.fill({ color: 0x3a2a10, alpha: 0.35 });
    }

    for (const p of projectiles) {
      for (let i = 1; i < p.trail.length; i++) {
        const a = p.trail[i - 1]!;
        const b = p.trail[i]!;
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke({ color: 0xffffff, width: 1.5, alpha: i / p.trail.length * 0.45 });
      }
      drawProj(g, p, t);
    }
  }
}

function drawProj(g: Graphics, p: Projectile, t: number) {
  const team = TEAM_META[p.owner.team];
  if (p.kind === "bazooka" || p.kind === "homing" || p.kind === "airstrike") {
    const a = Math.atan2(p.vy, p.vx);
    g.moveTo(p.x + Math.cos(a) * 8, p.y + Math.sin(a) * 8);
    g.lineTo(p.x - Math.cos(a) * 7, p.y - Math.sin(a) * 7 + 3);
    g.lineTo(p.x - Math.cos(a) * 7, p.y - Math.sin(a) * 7 - 3);
    g.closePath();
    g.fill({ color: team.color });
    g.circle(p.x - Math.cos(a) * 8, p.y - Math.sin(a) * 8, 3 + Math.sin(t * 20));
    g.fill({ color: 0xffaa33, alpha: 0.8 });
  } else if (p.kind === "grenade" || p.kind === "cluster" || p.kind === "super" || p.kind === "clusterBit") {
    const col = p.kind === "super" ? 0xf4d35e : p.kind === "cluster" ? 0x7c3aed : 0x1f7a3f;
    g.circle(p.x, p.y, p.kind === "super" ? 7 : 5);
    g.fill({ color: col });
    g.rect(p.x - 1.5, p.y - 8, 3, 4);
    g.fill({ color: 0x5b3a1a });
  } else if (p.kind === "dinamite") {
    g.roundRect(p.x - 4, p.y - 8, 8, 14, 2);
    g.fill({ color: 0xd61f1f });
    g.moveTo(p.x, p.y - 8);
    g.lineTo(p.x + 3, p.y - 14);
    g.stroke({ color: 0x3a2a10, width: 2 });
    if (Math.sin(t * 20) > 0) {
      g.circle(p.x + 3, p.y - 14, 2.5);
      g.fill({ color: 0xffcc33 });
    }
  } else if (p.kind === "mine") {
    g.ellipse(p.x, p.y, 7, 4);
    g.fill({ color: 0x4b5563 });
    g.circle(p.x, p.y - 1, 2);
    g.fill({ color: p.armed ? 0xef4444 : 0x22c55e });
  } else if (p.kind === "fire") {
    g.circle(p.x, p.y, 5);
    g.fill({ color: 0x22c55e });
    g.circle(p.x - 2, p.y - 2, 2);
    g.fill({ color: 0xef4444, alpha: 0.8 });
  } else {
    g.circle(p.x, p.y, 2.4);
    g.fill({ color: 0x222 });
  }
}
