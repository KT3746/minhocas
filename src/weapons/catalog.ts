import { WORLD } from "../config";

export type WeaponId =
  | "bazooka"
  | "grenade"
  | "cluster"
  | "dinamite"
  | "espingarda"
  | "uzi"
  | "aereo"
  | "guiado"
  | "teleporte"
  | "taco"
  | "mina"
  | "super"
  | "fogo"
  | "empurrão"
  | "pular";

export type WeaponUse = "projectile" | "instant" | "target" | "melee" | "skip";

export interface WeaponDef {
  id: WeaponId;
  name: string;
  hint: string;
  icon: string;
  use: WeaponUse;
  ammo: number; // -1 infinite
  blast: number;
  dmg: number;
  speed: number;
  fuse?: number;
  bounce?: number;
  shots?: number;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: "bazooka",
    name: "Bazuca",
    hint: "Clássica. Segure para força.",
    icon: "🚀",
    use: "projectile",
    ammo: -1,
    blast: 46,
    dmg: 45,
    speed: 620,
  },
  {
    id: "grenade",
    name: "Granada",
    hint: "Quica. R troca o timer.",
    icon: "💣",
    use: "projectile",
    ammo: -1,
    blast: 42,
    dmg: 50,
    speed: 480,
    fuse: 3,
    bounce: 0.55,
  },
  {
    id: "cluster",
    name: "Cacho",
    hint: "Parte em bombinhas.",
    icon: "🍇",
    use: "projectile",
    ammo: 2,
    blast: 28,
    dmg: 22,
    speed: 460,
    fuse: 3,
    bounce: 0.4,
  },
  {
    id: "dinamite",
    name: "Dinamite",
    hint: "Deixa no chão e corre.",
    icon: "🧨",
    use: "instant",
    ammo: 2,
    blast: 62,
    dmg: 75,
    speed: 0,
    fuse: 3,
  },
  {
    id: "espingarda",
    name: "Espingarda",
    hint: "Dois cliques: dois tiros retos.",
    icon: "🔫",
    use: "projectile",
    ammo: 3,
    blast: 18,
    dmg: 28,
    speed: 1100,
    shots: 2,
  },
  {
    id: "uzi",
    name: "Metralhadora",
    hint: "Clique uma vez: rajada automática.",
    icon: "💨",
    use: "projectile",
    ammo: 2,
    blast: 10,
    dmg: 8,
    speed: 980,
    shots: 12,
  },
  {
    id: "aereo",
    name: "Ataque aéreo",
    hint: "Clique no mapa para o alvo.",
    icon: "✈️",
    use: "target",
    ammo: 1,
    blast: 32,
    dmg: 30,
    speed: 280,
  },
  {
    id: "guiado",
    name: "Míssil guiado",
    hint: "Dirija com A/D ou o mouse.",
    icon: "🎯",
    use: "projectile",
    ammo: 1,
    blast: 40,
    dmg: 50,
    speed: 340,
  },
  {
    id: "teleporte",
    name: "Teleporte",
    hint: "Clique onde quer aparecer.",
    icon: "✨",
    use: "target",
    ammo: 3,
    blast: 0,
    dmg: 0,
    speed: 0,
  },
  {
    id: "taco",
    name: "Taco",
    hint: "Tapa que voa longe.",
    icon: "🏏",
    use: "melee",
    ammo: -1,
    blast: 8,
    dmg: 25,
    speed: 0,
  },
  {
    id: "mina",
    name: "Mina",
    hint: "Armadilha no chão.",
    icon: "⚪",
    use: "instant",
    ammo: 2,
    blast: 38,
    dmg: 45,
    speed: 0,
    fuse: 0.4,
  },
  {
    id: "super",
    name: "Mega bomba",
    hint: "Um só uso. Caos.",
    icon: "⭐",
    use: "projectile",
    ammo: 1,
    blast: 88,
    dmg: 80,
    speed: 420,
    fuse: 4,
    bounce: 0.45,
  },
  {
    id: "fogo",
    name: "Molotov",
    hint: "Deixa fogo no chão.",
    icon: "🔥",
    use: "projectile",
    ammo: 2,
    blast: 26,
    dmg: 18,
    speed: 430,
    fuse: 2.2,
    bounce: 0.2,
  },
  {
    id: "empurrão",
    name: "Empurrão",
    hint: "Só um toque.",
    icon: "👉",
    use: "melee",
    ammo: -1,
    blast: 0,
    dmg: 0,
    speed: 0,
  },
  {
    id: "pular",
    name: "Passar a vez",
    hint: "Encerra o turno.",
    icon: "⏭️",
    use: "skip",
    ammo: -1,
    blast: 0,
    dmg: 0,
    speed: 0,
  },
];

export function defaultAmmo(): Record<WeaponId, number> {
  const o = {} as Record<WeaponId, number>;
  for (const w of WEAPONS) o[w.id] = w.ammo;
  return o;
}

export function weaponById(id: WeaponId): WeaponDef {
  return WEAPONS.find((w) => w.id === id)!;
}

export function powerSpeed(def: WeaponDef, charge: number): number {
  const p = Math.max(0.12, Math.min(1, charge));
  return def.speed * (0.28 + 0.72 * p);
}

export function knockFrom(blast: number, dmg: number): number {
  return WORLD.gravity * 0.12 + blast * 4.2 + dmg * 1.1;
}
