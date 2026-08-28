export const WORLD = {
  gravity: 720,
  maxWind: 95,
  wormRadius: 9,
  walkSpeed: 92,
  maxClimb: 6,
  maxDrop: 8,
  jumpVy: -340,
  jumpVx: 78,
  fallDamageFrom: 420,
  chargeTime: 0.95,
  retreatTime: 3.2,
  settleStill: 0.55,
  waterRise: 18,
} as const;

export type MapLayout =
  | "ilha"
  | "cavernas"
  | "arquipelago"
  | "duas_ilhas"
  | "pontes"
  | "canyon"
  | "castelo"
  | "aleatorio";

export type MapTheme = "campo" | "deserto" | "neve" | "vulcao" | "praia" | "aleatorio";

export type AiLevel = "facil" | "medio" | "dificil";

export type ControlType = "human" | "ai";

export interface MatchConfig {
  wormsPerTeam: number;
  health: number;
  turnTime: number;
  layout: MapLayout;
  theme: MapTheme;
  wind: "off" | "normal" | "louco";
  crates: "off" | "normal" | "muitas";
  suddenDeath: boolean;
  suddenDeathRounds: number;
  teamA: ControlType;
  teamB: ControlType;
  aiLevel: AiLevel;
  aimAssist: boolean;
}

export const DEFAULT_CONFIG: MatchConfig = {
  wormsPerTeam: 4,
  health: 100,
  turnTime: 45,
  layout: "aleatorio",
  theme: "aleatorio",
  wind: "normal",
  crates: "normal",
  suddenDeath: true,
  suddenDeathRounds: 8,
  teamA: "human",
  teamB: "ai",
  aiLevel: "medio",
  aimAssist: false,
};

export const TEAM_META = [
  { name: "Azul", color: 0x3b82f6, colorCss: "#3b82f6", dark: 0x1d4ed8 },
  { name: "Vermelho", color: 0xef4444, colorCss: "#ef4444", dark: 0xb91c1c },
] as const;

export const NAMES_A = [
  "Zé", "Lili", "Nico", "Bia", "Tuco", "Nanda", "Dudu", "Mel",
];
export const NAMES_B = [
  "Rango", "Pipa", "Guto", "Fafa", "Bento", "Cris", "Lolo", "Vivi",
];
