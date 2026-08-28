import type { Match } from "./Match";
import { dist } from "../math";
import { weaponById, type WeaponId } from "../weapons/catalog";
import type { Worm } from "../entities/types";

export class AIController {
  private think = 0;
  private decided = false;
  private angle = 0;
  private power = 0.7;
  private weapon: WeaponId = "bazooka";
  private walkDir = 0;
  private walkTime = 0;
  private fired = false;
  private chargeT = 0;

  reset() {
    this.think = 0;
    this.decided = false;
    this.fired = false;
    this.chargeT = 0;
    this.walkTime = 0;
    this.walkDir = 0;
  }

  update(match: Match, dt: number) {
    if (match.phase !== "aim") {
      if (match.phase === "retreat") match.walkActive(this.walkDir, false, dt);
      return;
    }
    const me = match.active;
    if (!me) return;
    if (this.think > 8) {
      match.endTurn(false);
      return;
    }
    const level = match.config.aiLevel;
    this.think += dt;

    if (!this.decided && this.think > 0.35) {
      this.plan(match, me, level);
      this.decided = true;
    }
    if (!this.decided) return;

    if (this.walkTime > 0) {
      this.walkTime -= dt;
      match.walkActive(this.walkDir, this.walkTime < 0.12 && this.walkTime > 0.04, dt);
      me.aim = this.angle;
      return;
    }

    me.aim = this.angle;
    me.facing = Math.cos(this.angle) >= 0 ? 1 : -1;
    const def = weaponById(this.weapon);
    if (match.weapon !== this.weapon) match.selectWeapon(this.weapon);

    if (def.use === "melee") {
      if (this.think > 0.8) match.fire(1);
      return;
    }
    if (def.id === "dinamite" || def.id === "mina") {
      if (this.think > 0.9) match.fire(1);
      return;
    }
    if (def.use === "target") {
      const t = closestEnemy(match, me);
      if (t && this.think > 0.9) match.fire(1, t.x, t.y - 80);
      return;
    }
    if (def.use === "skip") {
      match.fire(1);
      return;
    }

    if (!this.fired && this.think > 0.7) {
      if (match.charge === null) match.startCharge();
      this.chargeT += dt;
      const full = match.updateCharge(dt);
      if (full || this.chargeT >= this.power * 0.95) {
        match.releaseCharge();
        this.fired = true;
        this.walkDir = -Math.sign(Math.cos(this.angle)) || 1;
        this.walkTime = 0.4;
      }
    }
  }

  private plan(match: Match, me: Worm, level: string) {
    const enemy = closestEnemy(match, me);
    if (!enemy) {
      this.weapon = "pular";
      return;
    }
    const d = dist(me.x, me.y, enemy.x, enemy.y);
    const ammo = match.ammo[me.team];

    if (d < 28 && (ammo.taco === -1 || (ammo.taco ?? 0) > 0)) {
      this.weapon = "taco";
      this.angle = Math.atan2(enemy.y - me.y, enemy.x - me.x);
      return;
    }
    if (d < 40 && (ammo.dinamite ?? 0) > 0 && level !== "facil") {
      this.weapon = "dinamite";
      this.walkDir = Math.sign(enemy.x - me.x);
      this.walkTime = 0.35;
      return;
    }

    if ((ammo.aereo ?? 0) > 0 && level === "dificil" && clustered(match, enemy)) {
      this.weapon = "aereo";
      return;
    }

    this.weapon = (ammo.bazooka ?? -1) !== 0 ? "bazooka" : "grenade";
    if (d > 420 && (ammo.grenade ?? -1) !== 0) this.weapon = "grenade";

    const error = level === "facil" ? 0.28 : level === "medio" ? 0.12 : 0.035;
    let bestA = Math.atan2(enemy.y - me.y, enemy.x - me.x);
    let bestP = 0.75;
    let bestS = 9e9;
    const step = level === "dificil" ? 4 : 8;
    const facingRight = enemy.x >= me.x;
    for (let deg = -80; deg <= -8; deg += step) {
      const angle = facingRight ? (deg * Math.PI) / 180 : Math.PI - (deg * Math.PI) / 180;
      for (let p = 0.35; p <= 1.01; p += level === "facil" ? 0.2 : 0.08) {
        const s = match.simulateBazooka(me, angle, p, enemy.x, enemy.y);
        if (s < bestS) {
          bestS = s;
          bestA = angle;
          bestP = p;
        }
      }
    }
    this.angle = bestA + (Math.random() - 0.5) * error * 2;
    this.power = clamp01(bestP + (Math.random() - 0.5) * error);
    this.walkDir = Math.random() < 0.4 ? Math.sign(enemy.x - me.x) : 0;
    this.walkTime = this.walkDir ? 0.25 : 0;
  }
}

function closestEnemy(match: Match, me: Worm): Worm | null {
  let best: Worm | null = null;
  let bd = 1e9;
  for (const w of match.living()) {
    if (w.team === me.team) continue;
    const d = dist(me.x, me.y, w.x, w.y);
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}

function clustered(match: Match, t: Worm) {
  let n = 0;
  for (const w of match.living()) {
    if (w.team === t.team && dist(w.x, w.y, t.x, t.y) < 70) n++;
  }
  return n >= 2;
}

function clamp01(v: number) {
  return Math.max(0.2, Math.min(1, v));
}
