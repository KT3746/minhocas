export const THEMES = {
  campo: {
    skyTop: 0x6ec8f5,
    skyBottom: 0xd7f1ff,
    far: 0x7fbf7a,
    mid: 0x5ea35a,
    grass: [52, 158, 74],
    grassDark: [34, 120, 56],
    dirt: [196, 149, 92],
    dirtDark: [138, 92, 48],
    rock: [122, 118, 110],
    water: [40, 120, 186],
    waterHi: [90, 190, 220],
  },
  deserto: {
    skyTop: 0xf4c27a,
    skyBottom: 0xffe9c2,
    far: 0xd9b36a,
    mid: 0xc49a4a,
    grass: [214, 184, 92],
    grassDark: [186, 148, 58],
    dirt: [222, 184, 112],
    dirtDark: [176, 124, 62],
    rock: [168, 132, 86],
    water: [48, 140, 168],
    waterHi: [110, 210, 214],
  },
  neve: {
    skyTop: 0xb9d4ea,
    skyBottom: 0xf4f8ff,
    far: 0xc5d6e6,
    mid: 0x9bb4c8,
    grass: [236, 244, 252],
    grassDark: [190, 214, 230],
    dirt: [210, 222, 232],
    dirtDark: [140, 158, 176],
    rock: [148, 164, 180],
    water: [70, 130, 170],
    waterHi: [180, 220, 240],
  },
  vulcao: {
    skyTop: 0x4a2c3a,
    skyBottom: 0xc45a3a,
    far: 0x5a3030,
    mid: 0x3a2020,
    grass: [90, 78, 70],
    grassDark: [62, 48, 44],
    dirt: [78, 58, 52],
    dirtDark: [42, 28, 26],
    rock: [58, 52, 50],
    water: [180, 50, 28],
    waterHi: [255, 140, 40],
  },
  praia: {
    skyTop: 0x4eb7e8,
    skyBottom: 0xe8fbff,
    far: 0x88d0c8,
    mid: 0x5bb8aa,
    grass: [90, 186, 92],
    grassDark: [46, 140, 70],
    dirt: [236, 210, 140],
    dirtDark: [196, 154, 86],
    rock: [176, 168, 150],
    water: [32, 150, 180],
    waterHi: [80, 220, 230],
  },
} as const;

export function rgb(c: readonly number[]): number {
  return (c[0]! << 16) | (c[1]! << 8) | c[2]!;
}

export type ThemeId = keyof typeof THEMES;
export type ThemePalette = (typeof THEMES)[ThemeId];
