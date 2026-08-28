import { WORLD, type MatchConfig, NAMES_A, NAMES_B } from "../config";
import { RNG, clamp, dist } from "../math";
import { Terrain } from "../terrain/Terrain";
import type { ThemeId } from "../terrain/themes";
import type { MapLayout } from "../config";
import { Worm, type Projectile, type Crate, type Particle, type FirePatch, type ProjKind } from "../entities/types";
import { WEAPONS, defaultAmmo, weaponById, type WeaponId, type WeaponDef, powerSpeed } from "../weapons/catalog";

export type Phase = "intro" | "aim" | "retreat" | "watch" | "settle" | "over";

export interface TeamAmmo {
  [k: string]: number;
}

const LAYOUTS: MapLayout[] = ["ilha", "cavernas", "arquipelago", "duas_ilhas", "pontes", "canyon", "castelo"];
const THEMES: ThemeId[] = ["campo", "deserto", "neve", "vulcao", "praia"];

export class Match {
  config: MatchConfig;
  rng: RNG;
  seed: number;
  terrain: Terrain;
  worms: Worm[] = [];
  projectiles: Projectile[] = [];
  crates: Crate[] = [];
  particles: Particle[] = [];
  fires: FirePatch[] = [];
  wind = 0;
  waterY: number;
  phase: Phase = "intro";
  teamTurn: 0 | 1 = 0;
  wormCursor = [0, 0];
  timeLeft = 45;
  retreatLeft = 0;
  introT = 2.2;
  charge: number | null = null;
  weapon: WeaponId = "bazooka";
  fuse = 3;
  targeting = false;
  shotgunLeft = 0;
  uziLeft = 0;
  uziAcc = 0;
  ammo: [TeamAmmo, TeamAmmo];
  round = 1;
  turnsInRound = 0;
  sudden = false;
  winner: 0 | 1 | null = null;
  follow: { x: number; y: number } | null = null;
  lastEvent = "";
  lastBlast = 0;
  stats = {
    shots: 0,
    damage: 0,
    suicides: 0,
    crates: 0,
    drowned: 0,
  };
  private stillTimer = 0;
  private crateTurns = 0;
  movedThisTurn = false;

  constructor(config: MatchConfig, seed = (Math.random() * 1e9) | 0) {
    this.config = config;
    this.seed = seed;
    this.rng = new RNG(seed);
    const layout = config.layout === "aleatorio" ? this.rng.pick(LAYOUTS) : config.layout;
    const theme = config.theme === "aleatorio" ? this.rng.pick(THEMES) : config.theme;
    this.terrain = new Terrain(layout, theme as ThemeId, seed);
    this.waterY = this.terrain.waterY;
    this.ammo = [defaultAmmo(), defaultAmmo()];
    this.timeLeft = config.turnTime;
    this.rollWind();
    this.spawnWorms();
    this.phase = "intro";
  }

  get active(): Worm | null {
    const list = this.living(this.teamTurn);
    if (!list.length) return null;
    const idx = this.wormCursor[this.teamTurn] % list.length;
    return list[idx] ?? list[0]!;
  }

  living(team?: 0 | 1): Worm[] {
    return this.worms.filter((w) => w.alive && (team === undefined || w.team === team));
  }

  control(team: 0 | 1) {
    return team === 0 ? this.config.teamA : this.config.teamB;
  }

  private spawnWorms() {
    const namesA = this.rng.shuffle([...NAMES_A]);
    const namesB = this.rng.shuffle([...NAMES_B]);
    const pts = this.terrain.spawnPoints(this.config.wormsPerTeam * 2 + 6, 80, this.rng);
    const used: { x: number; y: number }[] = [];
    const take = (team: 0 | 1, i: number) => {
      const p = pts.find((pt) => used.every((u) => Math.abs(u.x - pt.x) > 36)) ?? {
        x: 120 + team * (this.terrain.width - 240) + i * 30,
        y: 80,
      };
      used.push(p);
      const name = (team === 0 ? namesA : namesB)[i] ?? (team === 0 ? "Azul" : "Red");
      const sy = this.terrain.surfaceY(p.x);
      const y = sy > 40 && sy < this.waterY - 12 ? sy - 10 : p.y;
      this.worms.push(new Worm(p.x, y, team, name, this.config.health));
    };
    for (let i = 0; i < this.config.wormsPerTeam; i++) {
      take(0, i);
      take(1, i);
    }
  }

  rollWind() {
    if (this.config.wind === "off") {
      this.wind = 0;
      return;
    }
    const max = this.config.wind === "louco" ? WORLD.maxWind * 1.6 : WORLD.maxWind;
    this.wind = (this.rng.next() * 2 - 1) * max;
    if (this.rng.chance(0.12)) this.wind = 0;
  }

  beginTurn() {
    this.phase = "aim";
    this.timeLeft = this.config.turnTime;
    this.charge = null;
    this.targeting = false;
    this.shotgunLeft = 0;
    this.uziLeft = 0;
    this.follow = null;
    this.stillTimer = 0;
    this.movedThisTurn = false;
    const list = this.living(this.teamTurn);
    if (!list.length) {
      this.checkWin();
      return;
    }
    this.wormCursor[this.teamTurn] = this.wormCursor[this.teamTurn] % list.length;
    const w = this.active;
    if (w) {
      this.lastEvent = `Vez de ${w.name} (${this.teamTurn === 0 ? "Azul" : "Vermelho"})`;
      this.follow = { x: w.x, y: w.y };
    }
    this.pickDefaultWeapon();
  }

  private pickDefaultWeapon() {
    const ammo = this.ammo[this.teamTurn];
    const cur = ammo[this.weapon];
    if (cur === -1 || (cur ?? 0) > 0) {
      this.targeting = weaponById(this.weapon).use === "target";
      return;
    }
    this.weapon = "bazooka";
    this.targeting = false;
  }

  cycleWeapon(dir: number) {
    const usable = WEAPONS.filter((w) => {
      if (w.id === "pular") return false;
      const a = this.ammo[this.teamTurn][w.id];
      return a === -1 || (a ?? 0) > 0;
    });
    const i = usable.findIndex((w) => w.id === this.weapon);
    const n = usable[(i + dir + usable.length) % usable.length];
    if (n) this.weapon = n.id;
    this.targeting = weaponById(this.weapon).use === "target";
  }

  selectWeapon(id: WeaponId) {
    if (id === "pular") {
      if (this.phase === "aim") this.endTurn(false);
      return;
    }
    const a = this.ammo[this.teamTurn][id];
    if (a !== -1 && (a ?? 0) <= 0) return;
    this.weapon = id;
    this.targeting = weaponById(id).use === "target";
    this.charge = null;
  }

  consumeAmmo(id: WeaponId) {
    const a = this.ammo[this.teamTurn][id];
    if (a === undefined || a < 0) return;
    this.ammo[this.teamTurn][id] = Math.max(0, a - 1);
  }

  update(dt: number) {
    const t = Math.min(dt, 1 / 25);
    if (this.phase === "intro") {
      this.introT -= t;
      if (this.introT <= 0) this.beginTurn();
    }
    if (this.phase === "aim") {
      this.timeLeft -= t;
      if (this.timeLeft <= 0) this.endTurn(false);
    }
    if (this.phase === "retreat") {
      this.retreatLeft -= t;
      this.timeLeft = this.retreatLeft;
      if (this.retreatLeft <= 0) this.phase = "watch";
    }

    const acting = this.active;
    this.updateUzi(t);
    this.updateProjectiles(t);
    this.updateWorms(t);
    this.updateCrates(t);
    this.updateFires(t);
    this.updateParticles(t);

    if ((this.phase === "aim" || this.phase === "retreat") && acting && !acting.alive) {
      this.charge = null;
      this.phase = "watch";
    }

    if (this.phase === "watch" || this.phase === "settle") {
      const busy =
        this.projectiles.some((p) => p.kind !== "mine") ||
        this.worms.some((w) => w.alive && !w.grounded && w.state !== "dead" && w.state !== "drown");
      if (!busy) {
        this.stillTimer += t;
        if (this.stillTimer > WORLD.settleStill) this.finishWatch();
      } else {
        this.stillTimer += t;
        if (this.stillTimer > 10) {
          for (const w of this.worms) {
            if (w.alive && !w.grounded) {
              w.vy = 0;
              w.vx = 0;
              w.grounded = true;
              w.state = "idle";
            }
          }
          this.projectiles = this.projectiles.filter((p) => p.kind === "mine");
          this.finishWatch();
        }
      }
    } else this.stillTimer = 0;

    this.checkWin();
  }

  private finishWatch() {
    if (this.phase === "over") return;
    this.turnsInRound++;
    if (this.turnsInRound >= 2) {
      this.turnsInRound = 0;
      this.round++;
      if (this.config.suddenDeath && this.round > this.config.suddenDeathRounds && !this.sudden) {
        this.sudden = true;
        this.lastEvent = "Morte súbita! A água sobe.";
      }
      if (this.sudden) {
        this.waterY = Math.max(80, this.waterY - WORLD.waterRise);
        this.terrain.waterY = this.waterY;
      }
    }
    this.crateTurns++;
    const crateEvery = this.config.crates === "muitas" ? 1 : this.config.crates === "normal" ? 2 : 99;
    if (this.config.crates !== "off" && this.crateTurns >= crateEvery) {
      this.crateTurns = 0;
      this.dropCrate();
    }
    this.teamTurn = this.teamTurn === 0 ? 1 : 0;
    this.rollWind();
    this.beginTurn();
  }

  private dropCrate() {
    const x = this.rng.range(80, this.terrain.width - 80);
    const kind: Crate["kind"] = this.rng.chance(0.35) ? "health" : "weapon";
    const extras: WeaponId[] = ["cluster", "dinamite", "espingarda", "uzi", "aereo", "guiado", "mina", "super", "fogo", "teleporte"];
    this.crates.push({
      x,
      y: 20,
      vx: 0,
      vy: 40,
      kind,
      weaponId: kind === "weapon" ? this.rng.pick(extras) : undefined,
      hp: 25,
      grounded: false,
      open: false,
    });
    this.lastEvent = "Uma caixa caiu do céu!";
  }

  walkActive(dir: number, jump: boolean, dt: number) {
    const w = this.active;
    if (!w || !w.alive) return;
    if (this.phase !== "aim" && this.phase !== "retreat") return;
    if (this.charge !== null && this.phase === "aim") return;
    w.facing = dir < 0 ? -1 : dir > 0 ? 1 : w.facing;
    if (dir !== 0 && w.grounded) {
      this.moveWalk(w, dir, dt);
      w.state = "walk";
      w.stepped = true;
      w.walkPhase += dt * 12;
      if (this.phase === "aim") this.movedThisTurn = true;
    }
    if (jump && w.grounded) {
      w.vy = WORLD.jumpVy;
      w.vx += w.facing * WORLD.jumpVx * 0.45;
      w.grounded = false;
      w.state = "air";
      w.fallFrom = w.y;
      if (this.phase === "aim") this.movedThisTurn = true;
    }
  }

  setAimFromVector(dx: number, dy: number) {
    const w = this.active;
    if (!w) return;
    w.aim = Math.atan2(dy, dx);
    if (Math.cos(w.aim) !== 0) w.facing = Math.cos(w.aim) >= 0 ? 1 : -1;
  }

  nudgeAim(delta: number) {
    const w = this.active;
    if (!w) return;
    w.aim += delta * w.facing;
  }

  startCharge() {
    if (this.phase !== "aim" || this.charge !== null) return;
    const def = weaponById(this.weapon);
    if (def.use === "target" || def.use === "skip" || def.use === "melee" || def.use === "instant") return;
    if (def.id === "espingarda" || def.id === "uzi") return;
    this.charge = 0.05;
  }

  updateCharge(dt: number): boolean {
    if (this.charge === null) return false;
    this.charge = Math.min(1, this.charge + dt / WORLD.chargeTime);
    return this.charge >= 1;
  }

  releaseCharge() {
    if (this.charge === null) return;
    const p = this.charge;
    this.charge = null;
    this.fire(p);
  }

  fire(power: number, worldX?: number, worldY?: number) {
    const w = this.active;
    if (!w || this.phase !== "aim") return;
    const def = weaponById(this.weapon);
    const ammo = this.ammo[this.teamTurn][def.id];
    if (ammo !== -1 && (ammo ?? 0) <= 0) return;

    if (def.use === "skip") {
      this.endTurn(false);
      return;
    }
    if (def.use === "melee") {
      this.melee(w, def);
      this.consumeAmmo(def.id);
      this.afterShot(false);
      return;
    }
    if (def.id === "dinamite") {
      const p = this.spawnProj(w, "dinamite", 0, 40, def, def.fuse ?? 3);
      p.x = w.x + w.facing * 10;
      p.y = w.y + 2;
      this.consumeAmmo(def.id);
      this.afterShot(true);
      return;
    }
    if (def.id === "mina") {
      const p = this.spawnProj(w, "mine", w.facing * 30, 0, def, 0);
      p.x = w.x + w.facing * 16;
      p.y = w.y + 6;
      p.armed = false;
      p.fuse = 0.8;
      this.consumeAmmo(def.id);
      this.afterShot(true);
      return;
    }
    if (def.id === "teleporte" && worldX !== undefined && worldY !== undefined) {
      const blocked =
        this.terrain.circleBlocked(worldX, worldY, w.radius) ||
        worldY > this.waterY - 16 ||
        worldY < 20;
      const overlap = this.living().some((o) => o !== w && dist(worldX, worldY, o.x, o.y) < w.radius * 2);
      if (!blocked && !overlap) {
        w.x = worldX;
        w.y = worldY;
        w.vx = 0;
        w.vy = 0;
        w.grounded = false;
        this.burst(w.x, w.y, 0xccddff, 18);
        this.consumeAmmo(def.id);
        this.afterShot(true);
      } else {
        this.lastEvent = "Não dá para teleportar aí.";
      }
      return;
    }
    if (def.id === "aereo" && worldX !== undefined) {
      this.doAirstrike(w, worldX, w.facing);
      this.consumeAmmo(def.id);
      this.afterShot(false);
      return;
    }
    if (def.id === "espingarda") {
      this.spawnBullet(w, def, "shot");
      if (this.shotgunLeft <= 0) {
        this.consumeAmmo(def.id);
        this.shotgunLeft = 1;
        this.lastEvent = "Ainda tem um tiro na espingarda.";
      } else {
        this.shotgunLeft = 0;
        this.afterShot(true);
      }
      return;
    }
    if (def.id === "uzi") {
      this.uziLeft = 10;
      this.uziAcc = 0;
      this.consumeAmmo(def.id);
      this.stats.shots++;
      this.phase = "retreat";
      this.retreatLeft = WORLD.retreatTime;
      return;
    }

    const spd = powerSpeed(def, power);
    const kind = (def.id === "grenade" ? "grenade" : def.id === "cluster" ? "cluster" : def.id === "guiado" ? "homing" : def.id === "super" ? "super" : def.id === "fogo" ? "fire" : "bazooka") as ProjKind;
    const fuse =
      def.id === "grenade" || def.id === "cluster" || def.id === "super" ? this.fuse : (def.fuse ?? 0);
    this.spawnProj(w, kind, Math.cos(w.aim) * spd, Math.sin(w.aim) * spd, def, fuse);
    this.consumeAmmo(def.id);
    this.stats.shots++;
    this.afterShot(true);
  }

  private afterShot(retreat: boolean) {
    this.charge = null;
    this.targeting = false;
    if (retreat) {
      this.phase = "retreat";
      this.retreatLeft = WORLD.retreatTime;
    } else {
      this.phase = "watch";
    }
  }

  endTurn(_shot: boolean) {
    this.charge = null;
    this.targeting = false;
    this.phase = "watch";
  }

  private melee(w: Worm, def: WeaponDef) {
    const reach = def.id === "taco" ? 26 : 18;
    const force = def.id === "taco" ? 520 : 280;
    for (const o of this.living()) {
      if (o === w) continue;
      if (dist(w.x, w.y, o.x, o.y) < reach + o.radius) {
        const ang = Math.atan2(o.y - w.y, o.x - w.x) || w.aim;
        o.vx += Math.cos(w.aim) * force * 0.7 + Math.cos(ang) * 40;
        o.vy += Math.sin(w.aim) * force * 0.45 - 180;
        o.grounded = false;
        o.state = "air";
        if (def.dmg) this.hurt(o, def.dmg, w);
      }
    }
  }

  private spawnBullet(w: Worm, def: WeaponDef, kind: ProjKind) {
    const spread = kind === "shot" ? 0.04 : 0.08;
    const a = w.aim + (this.rng.next() - 0.5) * spread;
    this.spawnProj(w, kind, Math.cos(a) * def.speed, Math.sin(a) * def.speed, def, 0);
    this.stats.shots++;
  }

  private updateUzi(dt: number) {
    if (this.uziLeft <= 0) return;
    this.uziAcc += dt;
    while (this.uziAcc > 0.045 && this.uziLeft > 0) {
      this.uziAcc -= 0.045;
      this.uziLeft--;
      const w = this.active;
      if (w && w.alive) this.spawnBullet(w, weaponById("uzi"), "bullet");
    }
  }

  private doAirstrike(owner: Worm, tx: number, dir: number) {
    for (let i = 0; i < 5; i++) {
      const x = tx + (i - 2) * 28 * dir;
      const p = this.makeProj(owner, "airstrike", x, 8, dir * 40, 220, weaponById("aereo"), 0);
      this.projectiles.push(p);
    }
  }

  private spawnProj(w: Worm, kind: ProjKind, vx: number, vy: number, def: WeaponDef, fuse: number): Projectile {
    const p = this.makeProj(w, kind, w.x + Math.cos(w.aim) * 14, w.y - 4 + Math.sin(w.aim) * 14, vx, vy, def, fuse);
    this.projectiles.push(p);
    this.follow = p;
    return p;
  }

  private makeProj(owner: Worm, kind: ProjKind, x: number, y: number, vx: number, vy: number, def: WeaponDef, fuse: number): Projectile {
    return {
      kind,
      x,
      y,
      vx,
      vy,
      fuse,
      radius: kind === "mine" ? 6 : kind === "super" ? 7 : 4,
      bounce: def.bounce ?? 0,
      owner,
      dmg: def.dmg,
      blast: def.blast,
      steer: kind === "homing",
      trail: [],
      armed: kind === "mine" ? false : true,
      life: 0,
    };
  }

  private updateProjectiles(dt: number) {
    const next: Projectile[] = [];
    for (const p of this.projectiles) {
      if (p.steer) {
        // homing towards current pointer is done in Game; slight nose lift default
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const ang = Math.atan2(p.vy, p.vx);
        p.vx = Math.cos(ang) * Math.min(520, sp + 40 * dt);
        p.vy = Math.sin(ang) * Math.min(520, sp + 40 * dt);
      }
      if (p.kind !== "mine" && p.kind !== "dinamite") {
        p.vy += WORLD.gravity * dt;
        p.vx += this.wind * dt * 0.55;
      } else {
        p.vy += WORLD.gravity * dt;
      }
      if (p.fuse > 0) p.fuse -= dt;
      p.life = (p.life ?? 0) + dt;

      const steps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * dt / 3));
      let explode = false;
      for (let s = 0; s < steps; s++) {
        p.x += (p.vx * dt) / steps;
        p.y += (p.vy * dt) / steps;
        if (p.y > this.waterY + 8) {
          this.splash(p.x, this.waterY);
          explode = true;
          break;
        }
        if (this.terrain.circleBlocked(p.x, p.y, p.radius)) {
          if (p.kind === "dinamite" || p.kind === "mine") {
            const n = this.terrain.normal(p.x, p.y);
            p.x += n.x * 2;
            p.y += n.y * 2;
            p.vx = 0;
            p.vy = 0;
          } else if (p.bounce > 0 && p.fuse > 0.05) {
            const n = this.terrain.normal(p.x, p.y);
            const vn = p.vx * n.x + p.vy * n.y;
            p.vx = (p.vx - 2 * vn * n.x) * p.bounce;
            p.vy = (p.vy - 2 * vn * n.y) * p.bounce;
            p.x += n.x * 3;
            p.y += n.y * 3;
            if (Math.hypot(p.vx, p.vy) < 40) {
              p.vx = 0;
              p.vy = 0;
            }
          } else {
            explode = true;
            break;
          }
        }
        if (p.kind !== "mine" && p.kind !== "dinamite") {
          const grace = (p.life ?? 0) < 0.18;
          for (const w of this.living()) {
            if (dist(p.x, p.y, w.x, w.y) >= w.radius + p.radius + 1) continue;
            if (w === p.owner && grace) continue;
            explode = true;
            break;
          }
        }
        if (p.kind === "mine" && p.armed) {
          for (const w of this.living()) {
            if (dist(p.x, p.y, w.x, w.y) < 22) explode = true;
          }
        }
      }

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 10) p.trail.shift();
      if (p.kind === "mine" && !p.armed && p.fuse <= 0) p.armed = true;

      const timed = (p.kind === "grenade" || p.kind === "cluster" || p.kind === "clusterBit" || p.kind === "dinamite" || p.kind === "super" || p.kind === "fire") && p.fuse <= 0;
      if (explode || timed) {
        next.push(...this.detonate(p));
      } else if (p.x > -40 && p.x < this.terrain.width + 40 && p.y > -200) {
        next.push(p);
        if (p.kind !== "mine") this.follow = p;
      }
    }
    this.projectiles = next;
  }

  steerHoming(mx: number, my: number, left: boolean, right: boolean, dt: number) {
    for (const p of this.projectiles) {
      if (!p.steer) continue;
      let a = Math.atan2(p.vy, p.vx);
      if (left) a -= 2.6 * dt;
      if (right) a += 2.6 * dt;
      if (!left && !right) {
        const want = Math.atan2(my - p.y, mx - p.x);
        let d = want - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        a += clamp(d, -2.4 * dt, 2.4 * dt);
      }
      const sp = Math.max(280, Math.hypot(p.vx, p.vy));
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp;
    }
  }

  private detonate(p: Projectile): Projectile[] {
    if (p.kind === "cluster") {
      this.explode(p.x, p.y, p.blast * 0.6, p.dmg * 0.4, p.owner);
      const bits: Projectile[] = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.4 + this.rng.range(-0.1, 0.1);
        const sp = 180 + this.rng.range(0, 80);
        bits.push({
          kind: "clusterBit",
          x: p.x,
          y: p.y - 4,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          fuse: 0.7 + i * 0.05,
          radius: 3,
          bounce: 0.3,
          owner: p.owner,
          dmg: 18,
          blast: 22,
          steer: false,
          trail: [],
          life: 0,
        });
      }
      return bits;
    }
    this.explode(p.x, p.y, p.blast, p.dmg, p.owner);
    if (p.kind === "fire") {
      for (let i = 0; i < 6; i++) {
        this.fires.push({ x: p.x + (i - 2.5) * 10, y: p.y, life: 5.5, r: 10 });
      }
    }
    return [];
  }

  explode(x: number, y: number, blast: number, dmg: number, owner: Worm | null) {
    this.lastBlast = blast;
    const chunks = this.terrain.destroyCircle(x, y, blast);
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, size: blast, color: 0xffe08a, kind: "ring", g: 0,
    });
    for (const c of chunks) {
      this.particles.push({
        x: c.x,
        y: c.y,
        vx: this.rng.range(-140, 140),
        vy: this.rng.range(-220, -20),
        life: this.rng.range(0.4, 0.9),
        max: 0.9,
        size: this.rng.range(2, 5),
        color: c.color,
        kind: "chunk",
        g: WORLD.gravity,
      });
    }
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x,
        y,
        vx: this.rng.range(-50, 50),
        vy: this.rng.range(-80, -10),
        life: 0.6,
        max: 0.6,
        size: this.rng.range(6, 14),
        color: 0x333333,
        kind: "smoke",
        g: -40,
      });
    }
    for (const w of this.worms) {
      if (w.dead || w.state === "drown") continue;
      const d = dist(x, y, w.x, w.y);
      const reach = blast + w.radius + 8;
      if (d < reach) {
        const falloff = 1 - d / reach;
        const hurt = dmg * (0.35 + 0.65 * falloff);
        const k = (220 + dmg * 3) * falloff;
        const ang = Math.atan2(w.y - y, w.x - x) || -Math.PI / 2;
        w.vx += Math.cos(ang) * k;
        w.vy += Math.sin(ang) * k * 0.85 - 40;
        w.grounded = false;
        w.state = "air";
        this.hurt(w, hurt, owner);
      }
    }
    for (const c of this.crates) {
      if (c.open) continue;
      if (dist(x, y, c.x, c.y) < blast + 8) {
        c.open = true;
        this.lastEvent = "Uma caixa explodiu!";
      }
    }
  }

  hurt(w: Worm, amount: number, owner: Worm | null, opts?: { raw?: boolean }) {
    if (!w.alive) return;
    const dmg = opts?.raw ? amount : Math.max(1, Math.round(amount));
    if (dmg <= 0) return;
    w.health -= dmg;
    w.flash = 0.25;
    this.stats.damage += dmg;
    if (owner && owner.team === w.team && owner !== w) this.lastEvent = `${w.name} se feriu com fogo amigo`;
    if (w.health <= 0) {
      w.health = 0;
      w.dead = true;
      w.state = "dead";
      w.vx *= 0.3;
      if (owner === w) this.stats.suicides++;
      this.lastEvent = `${w.name} caiu em combate`;
      this.burst(w.x, w.y, TEAM_COLOR(w.team), 16);
    }
  }

  private updateWorms(dt: number) {
    for (const w of this.worms) {
      if (w.flash > 0) w.flash -= dt;
      if (w.state === "drown") {
        w.drownT += dt;
        w.y += 28 * dt;
        w.stepped = false;
        continue;
      }
      if (w.dead) {
        this.standOrFall(w, dt);
        if (w.y - w.radius > this.waterY) {
          w.state = "drown";
          this.splash(w.x, this.waterY);
        }
        w.stepped = false;
        continue;
      }
      if (!w.grounded || w.state === "air") {
        w.vy += WORLD.gravity * dt;
        w.vx *= 1 - dt * 0.35;
        this.moveAir(w, dt);
      } else {
        w.vx = 0;
        this.stick(w);
        if (!w.stepped) w.state = "idle";
      }
      w.stepped = false;
      if (w.y - w.radius > this.waterY) {
        if (!w.dead) this.stats.drowned++;
        w.state = "drown";
        w.health = 0;
        w.dead = true;
        this.splash(w.x, this.waterY);
        this.lastEvent = `${w.name} se afogou`;
      }
    }
  }

  private stick(w: Worm) {
    for (let i = 0; i < 28; i++) {
      if (this.terrain.circleBlocked(w.x, w.y, w.radius)) w.y -= 1;
      else break;
    }
    if (!this.terrain.circleBlocked(w.x, w.y + 2, w.radius)) {
      w.grounded = false;
      w.state = "air";
      w.fallFrom = w.y;
    }
  }

  private moveWalk(w: Worm, dir: number, dt: number) {
    const step = WORLD.walkSpeed * dt * Math.sign(dir);
    const dx = step;
    let nx = w.x + dx;
    let ny = w.y;
    let ok = false;
    for (let climb = 0; climb <= WORLD.maxClimb; climb++) {
      if (!this.terrain.circleBlocked(nx, ny - climb, w.radius)) {
        ny -= climb;
        ok = true;
        break;
      }
    }
    if (!ok) return;
    let drop = 0;
    while (drop <= WORLD.maxDrop && !this.terrain.circleBlocked(nx, ny + 1, w.radius)) {
      ny += 1;
      drop++;
    }
    if (drop > WORLD.maxDrop) {
      w.x = nx;
      w.y = ny;
      w.grounded = false;
      w.state = "air";
      w.fallFrom = w.y;
      return;
    }
    w.x = nx;
    w.y = ny;
    w.grounded = true;
  }

  private moveAir(w: Worm, dt: number) {
    const steps = Math.max(1, Math.ceil(Math.hypot(w.vx, w.vy) * dt / 3));
    for (let i = 0; i < steps; i++) {
      const ox = w.x;
      const oy = w.y;
      w.x += (w.vx * dt) / steps;
      w.y += (w.vy * dt) / steps;
      if (this.terrain.circleBlocked(w.x, w.y, w.radius)) {
        w.x = ox;
        w.y = oy;
        if (this.terrain.circleBlocked(ox + (w.vx * dt) / steps, oy, w.radius)) w.vx *= -0.18;
        if (this.terrain.circleBlocked(ox, oy + (w.vy * dt) / steps, w.radius)) {
          if (w.vy > 0) {
            if (w.vy > WORLD.fallDamageFrom) {
              const extra = (w.vy - WORLD.fallDamageFrom) / 22;
              this.hurt(w, extra, null);
            }
            w.vy = 0;
            w.vx *= 0.5;
            w.grounded = true;
            w.state = w.dead ? "dead" : "idle";
          } else {
            w.vy = Math.abs(w.vy) * 0.15;
          }
        }
        break;
      }
    }
    if (w.x < 10) {
      w.x = 10;
      w.vx = Math.abs(w.vx) * 0.3;
    }
    if (w.x > this.terrain.width - 10) {
      w.x = this.terrain.width - 10;
      w.vx = -Math.abs(w.vx) * 0.3;
    }
  }

  private standOrFall(w: Worm, dt: number) {
    if (this.terrain.circleBlocked(w.x, w.y + 2, w.radius - 1)) {
      w.grounded = true;
      w.vx = 0;
      w.vy = 0;
    } else {
      w.grounded = false;
      w.vy += WORLD.gravity * dt;
      this.moveAir(w, dt);
    }
  }

  private updateCrates(dt: number) {
    for (const c of this.crates) {
      if (c.open) continue;
      if (!c.grounded) {
        c.vy += WORLD.gravity * dt * 0.8;
        c.y += c.vy * dt;
        if (this.terrain.isSolid(c.x, c.y + 8) || c.y > this.waterY) {
          if (c.y > this.waterY) {
            c.open = true;
            this.splash(c.x, this.waterY);
          } else {
            c.grounded = true;
            c.vy = 0;
            while (this.terrain.isSolid(c.x, c.y + 7)) c.y -= 1;
          }
        }
      }
      for (const w of this.living()) {
        if (dist(w.x, w.y, c.x, c.y) < 16) {
          c.open = true;
          this.stats.crates++;
          if (c.kind === "health") {
            w.health = Math.min(w.maxHealth, w.health + 25);
            this.lastEvent = `${w.name} recuperou vida!`;
          } else if (c.weaponId) {
            const ammo = this.ammo[w.team];
            const cur = ammo[c.weaponId] ?? 0;
            ammo[c.weaponId] = cur < 0 ? cur : cur + 1;
            const nm = weaponById(c.weaponId as WeaponId).name;
            this.lastEvent = `${w.name} achou ${nm}!`;
          }
          this.burst(c.x, c.y, 0xfbbf24, 12);
        }
      }
    }
    this.crates = this.crates.filter((c) => !c.open);
  }

  private updateFires(dt: number) {
    for (const f of this.fires) {
      f.life -= dt;
      while (this.terrain.isSolid(f.x, f.y)) f.y -= 1;
      while (!this.terrain.isSolid(f.x, f.y + 2) && f.y < this.waterY) f.y += 1;
      if (f.y >= this.waterY) f.life = 0;
      for (const w of this.living()) {
        if (dist(w.x, w.y, f.x, f.y) < f.r + w.radius) {
          w.burnAcc += 14 * dt;
          if (w.burnAcc >= 1) {
            const tick = Math.floor(w.burnAcc);
            w.burnAcc -= tick;
            this.hurt(w, tick, null, { raw: true });
          }
        }
      }
    }
    this.fires = this.fires.filter((f) => f.life > 0);
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "chunk" && this.terrain.isSolid(p.x, p.y)) {
        p.vy *= -0.2;
        p.vx *= 0.5;
        p.y -= 2;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  splash(x: number, y: number) {
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x,
        y,
        vx: this.rng.range(-70, 70),
        vy: this.rng.range(-160, -40),
        life: 0.5,
        max: 0.5,
        size: 2.5,
        color: 0x7ad7ff,
        kind: "splash",
        g: WORLD.gravity,
      });
    }
  }

  burst(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(40, 160);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.45, max: 0.45, size: 2.5, color, kind: "spark", g: 120,
      });
    }
  }

  checkWin() {
    if (this.phase === "over") return;
    const a = this.living(0).length;
    const b = this.living(1).length;
    if (a === 0 && b === 0) {
      this.winner = null;
      this.phase = "over";
      this.lastEvent = "Empate! Todo mundo saiu de cena.";
    } else if (a === 0) {
      this.winner = 1;
      this.phase = "over";
      this.lastEvent = "Time Vermelho venceu!";
    } else if (b === 0) {
      this.winner = 0;
      this.phase = "over";
      this.lastEvent = "Time Azul venceu!";
    }
  }

  aimPreview(power = 0.72): { x: number; y: number }[] {
    const w = this.active;
    if (!w) return [];
    const def = weaponById(this.weapon);
    if (def.use !== "projectile" || def.id === "espingarda" || def.id === "uzi") return [];
    const spd = powerSpeed(def, power);
    let x = w.x + Math.cos(w.aim) * 14;
    let y = w.y - 4 + Math.sin(w.aim) * 14;
    let vx = Math.cos(w.aim) * spd;
    let vy = Math.sin(w.aim) * spd;
    const pts: { x: number; y: number }[] = [];
    const dt = 1 / 40;
    for (let i = 0; i < 42; i++) {
      vy += WORLD.gravity * dt;
      vx += this.wind * dt * 0.55;
      x += vx * dt;
      y += vy * dt;
      if (i % 3 === 0) pts.push({ x, y });
      if (this.terrain.isSolid(x, y) || y > this.waterY) break;
    }
    return pts;
  }

  simulateBazooka(from: Worm, angle: number, power: number, targetX: number, targetY: number): number {
    const def = weaponById("bazooka");
    const spd = powerSpeed(def, power);
    let x = from.x + Math.cos(angle) * 14;
    let y = from.y - 4 + Math.sin(angle) * 14;
    let vx = Math.cos(angle) * spd;
    let vy = Math.sin(angle) * spd;
    const dt = 1 / 36;
    for (let i = 0; i < 90; i++) {
      vy += WORLD.gravity * dt;
      vx += this.wind * dt * 0.55;
      x += vx * dt;
      y += vy * dt;
      if (this.terrain.isSolid(x, y) || y > this.waterY) break;
      for (const w of this.living()) {
        if (w.team === from.team) continue;
        if (dist(x, y, w.x, w.y) < 16) return dist(x, y, targetX, targetY) * 0.2;
      }
    }
    return dist(x, y, targetX, targetY);
  }
}

function TEAM_COLOR(team: 0 | 1) {
  return team === 0 ? 0x3b82f6 : 0xef4444;
}
