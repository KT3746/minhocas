const KEY = "minhocas-save-v1";

export interface SaveData {
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  damage: number;
  drowned: number;
  crates: number;
  achievements: string[];
  config: Record<string, unknown>;
}

const EMPTY: SaveData = {
  matches: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  damage: 0,
  drowned: 0,
  crates: 0,
  achievements: [],
  config: {},
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY, achievements: [] };
    return { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    return { ...EMPTY, achievements: [] };
  }
}

export function writeSave(s: SaveData) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export const ACHIEVEMENTS: { id: string; name: string; desc: string }[] = [
  { id: "first", name: "Primeira batalha", desc: "Terminou uma partida" },
  { id: "win", name: "General da terra", desc: "Venceu uma partida" },
  { id: "perfect", name: "Time intacto", desc: "Venceu sem perder ninguém" },
  { id: "drown", name: "Molhou o pé", desc: "Alguém se afogou" },
  { id: "crate", name: "Presente do céu", desc: "Pegou uma caixa" },
  { id: "maps", name: "Explorador", desc: "Jogou 10 partidas" },
  { id: "veteran", name: "Veterano", desc: "Jogou 30 partidas" },
];

export function unlock(s: SaveData, id: string): boolean {
  if (s.achievements.includes(id)) return false;
  s.achievements.push(id);
  return true;
}
