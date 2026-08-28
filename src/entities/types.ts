export type WormState = "idle" | "walk" | "air" | "dead" | "drown";

export class Worm {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  facing = 1;
  aim = -0.4;
  health: number;
  maxHealth: number;
  team: 0 | 1;
  name: string;
  state: WormState = "idle";
  radius = 9;
  grounded = false;
  blink = 0;
  flash = 0;
  bury = 0;
  walkPhase = 0;
  stepped = false;
  lastGroundY = 0;
  fallFrom = 0;
  dead = false;
  drownT = 0;
  burnAcc = 0;

  constructor(x: number, y: number, team: 0 | 1, name: string, health: number) {
    this.x = x;
    this.y = y;
    this.team = team;
    this.name = name;
    this.health = health;
    this.maxHealth = health;
    this.facing = team === 0 ? 1 : -1;
    this.lastGroundY = y;
    this.fallFrom = y;
  }

  get alive() {
    return !this.dead && this.health > 0 && this.state !== "drown";
  }
}

export type ProjKind =
  | "bazooka"
  | "grenade"
  | "cluster"
  | "clusterBit"
  | "dinamite"
  | "bullet"
  | "shot"
  | "airstrike"
  | "homing"
  | "mine"
  | "super"
  | "fire";

export interface Projectile {
  kind: ProjKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  radius: number;
  bounce: number;
  owner: Worm;
  dmg: number;
  blast: number;
  steer: boolean;
  trail: { x: number; y: number }[];
  armed?: boolean;
  life?: number;
}

export type CrateKind = "health" | "weapon";

export interface Crate {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: CrateKind;
  weaponId?: string;
  hp: number;
  grounded: boolean;
  open: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: number;
  kind: "chunk" | "spark" | "smoke" | "splash" | "ring";
  g: number;
}

export interface FirePatch {
  x: number;
  y: number;
  life: number;
  r: number;
}
