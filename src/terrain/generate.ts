import type { MapLayout } from "../config";
import { fbm2, hash2, RNG } from "../math";

export interface GenResult {
  width: number;
  height: number;
  waterY: number;
  solid: Uint8Array;
}

function fillBelow(solid: Uint8Array, w: number, h: number, x: number, y0: number) {
  const xs = Math.max(0, Math.min(w - 1, x | 0));
  const start = Math.max(0, Math.min(h, y0 | 0));
  for (let y = start; y < h; y++) solid[y * w + xs] = 1;
}

function disk(solid: Uint8Array, w: number, h: number, cx: number, cy: number, r: number, val: number) {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) solid[y * w + x] = val;
    }
  }
}

function rect(solid: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number, val: number) {
  const xa = Math.max(0, Math.floor(Math.min(x0, x1)));
  const xb = Math.min(w - 1, Math.floor(Math.max(x0, x1)));
  const ya = Math.max(0, Math.floor(Math.min(y0, y1)));
  const yb = Math.min(h - 1, Math.floor(Math.max(y0, y1)));
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) solid[y * w + x] = val;
  }
}

function heightIsland(x: number, w: number, waterY: number, seed: number, roughness: number): number {
  const nx = x / w;
  const envelope = Math.pow(Math.sin(nx * Math.PI), 0.55);
  const n =
    fbm2(x * 0.0042, 2.2, seed, 5) * 210 * roughness +
    fbm2(x * 0.012, 8.1, seed + 3, 3) * 70 * roughness;
  const dips = Math.pow(fbm2(x * 0.0025, 20, seed + 9, 2), 3) * 90;
  return waterY - 28 - envelope * (90 + n) + dips * (1 - envelope);
}

export function generateMask(layout: MapLayout, seed: number): GenResult {
  const rng = new RNG(seed);
  let width = 2400;
  let height = 820;
  if (layout === "arquipelago") width = 2800;
  if (layout === "cavernas") {
    width = 2100;
    height = 900;
  }
  if (layout === "castelo") width = 2200;
  if (layout === "canyon") {
    width = 2000;
    height = 880;
  }

  const waterY = height - 92;
  const solid = new Uint8Array(width * height);

  const paintHeight = (fn: (x: number) => number) => {
    for (let x = 0; x < width; x++) fillBelow(solid, width, height, x, fn(x));
  };

  if (layout === "ilha") {
    paintHeight((x) => heightIsland(x, width, waterY, seed, 1));
    carveCaves(solid, width, height, waterY, seed, 0.22);
    addBumps(solid, width, height, rng, 6);
  } else if (layout === "duas_ilhas") {
    const gap0 = width * 0.42;
    const gap1 = width * 0.58;
    paintHeight((x) => {
      const t = x < gap0 ? x / gap0 : x > gap1 ? (x - gap1) / (width - gap1) : 0;
      if (x >= gap0 && x <= gap1) return height;
      const env = Math.pow(Math.sin(Math.max(0, Math.min(1, t)) * Math.PI), 0.5);
      const n = fbm2(x * 0.005, 1, seed, 4) * 160;
      return waterY - 20 - env * (100 + n);
    });
    addBumps(solid, width, height, rng, 4);
  } else if (layout === "arquipelago") {
    paintHeight((x) => {
      const islands = 0.55 + 0.45 * Math.sin((x / width) * Math.PI * 5.2 + seed);
      const env = Math.pow(Math.max(0, islands - 0.35) / 0.65, 1.2) * Math.pow(Math.sin((x / width) * Math.PI), 0.4);
      const n = fbm2(x * 0.006, 4, seed, 4) * 140;
      if (env < 0.08) return height;
      return waterY - 18 - env * (90 + n);
    });
    for (let i = 0; i < 8; i++) {
      const cx = rng.range(80, width - 80);
      const cy = rng.range(waterY - 280, waterY - 80);
      disk(solid, width, height, cx, cy, rng.range(28, 55), 1);
    }
  } else if (layout === "cavernas") {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const n = fbm2(x * 0.008, y * 0.01, seed, 5);
        const edge = Math.min(x, width - 1 - x, y) / 80;
        const floor = y > waterY - 30 ? 1 : 0;
        const ceiling = y < 70 ? 0 : 1;
        const cave = n > 0.52 && edge > 0.35 && y < waterY - 10;
        solid[y * width + x] = floor || (ceiling && !cave) ? 1 : 0;
      }
    }
    for (let i = 0; i < 14; i++) {
      disk(
        solid,
        width,
        height,
        rng.range(120, width - 120),
        rng.range(120, waterY - 80),
        rng.range(36, 70),
        0,
      );
    }
    paintHeight((x) => height - 40 + fbm2(x * 0.01, 3, seed, 3) * 20);
  } else if (layout === "pontes") {
    paintHeight((x) => {
      const left = x < width * 0.38;
      const right = x > width * 0.62;
      const env = left
        ? Math.pow(Math.sin((x / (width * 0.38)) * Math.PI), 0.5)
        : right
          ? Math.pow(Math.sin(((x - width * 0.62) / (width * 0.38)) * Math.PI), 0.5)
          : 0;
      const n = fbm2(x * 0.005, 2, seed, 4) * 130;
      if (!left && !right) return height;
      return waterY - 24 - env * (120 + n);
    });
    const bridgeY = waterY - 160 + rng.int(-20, 20);
    rect(solid, width, height, width * 0.34, bridgeY, width * 0.66, bridgeY + 14, 1);
    rect(solid, width, height, width * 0.48, bridgeY - 70, width * 0.52, bridgeY, 1);
  } else if (layout === "canyon") {
    paintHeight((x) => {
      const nx = x / width;
      const walls = Math.pow(Math.abs(nx - 0.5) * 2, 1.6);
      const n = fbm2(x * 0.006, 6, seed, 4) * 90;
      return waterY - 10 - walls * 340 - n * 0.4;
    });
    carveCaves(solid, width, height, waterY, seed, 0.12);
  } else if (layout === "castelo") {
    paintHeight((x) => heightIsland(x, width, waterY, seed, 0.55));
    const baseY = waterY - 70;
    const cx = width * 0.5;
    rect(solid, width, height, cx - 220, baseY - 210, cx + 220, baseY, 1);
    for (let i = -2; i <= 2; i++) {
      const tx = cx + i * 90;
      rect(solid, width, height, tx - 22, baseY - 250, tx + 22, baseY - 200, 1);
      rect(solid, width, height, tx - 28, baseY - 262, tx + 28, baseY - 248, 1);
    }
    rect(solid, width, height, cx - 40, baseY - 120, cx + 40, baseY, 0);
    rect(solid, width, height, cx - 180, baseY - 170, cx - 100, baseY - 90, 0);
    rect(solid, width, height, cx + 100, baseY - 170, cx + 180, baseY - 90, 0);
    disk(solid, width, height, cx - 320, baseY - 40, 70, 1);
    disk(solid, width, height, cx + 320, baseY - 40, 70, 1);
  } else {
    paintHeight((x) => heightIsland(x, width, waterY, seed, 1));
  }

  // Keep a little beach / sea floor so water looks grounded
  for (let x = 0; x < width; x++) {
    for (let y = height - 18; y < height; y++) solid[y * width + x] = 1;
  }

  return { width, height, waterY, solid };
}

function carveCaves(
  solid: Uint8Array,
  w: number,
  h: number,
  waterY: number,
  seed: number,
  amount: number,
) {
  for (let y = 80; y < waterY - 30; y++) {
    for (let x = 40; x < w - 40; x++) {
      if (!solid[y * w + x]) continue;
      const n = fbm2(x * 0.01, y * 0.014, seed + 40, 4);
      if (n > 0.62 - amount * 0.2 && hash2(x, y, seed) > 0.25) {
        solid[y * w + x] = 0;
      }
    }
  }
}

function addBumps(solid: Uint8Array, w: number, h: number, rng: RNG, count: number) {
  for (let i = 0; i < count; i++) {
    const cx = rng.range(80, w - 80);
    let cy = 40;
    for (let y = 0; y < h; y++) {
      if (solid[y * w + (cx | 0)]) {
        cy = y;
        break;
      }
    }
    disk(solid, w, h, cx, cy, rng.range(22, 48), 1);
  }
}
