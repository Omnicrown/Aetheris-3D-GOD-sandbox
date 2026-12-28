import { BiomeId, WATER_LEVEL } from './data';
import { WorldData, mulberry32, sampleHeight, sampleLava, sampleSlope } from './worldGen';

export type PropKind =
  | 'pine'
  | 'broad'
  | 'blossom'
  | 'bush'
  | 'palm'
  | 'mushroom'
  | 'rock'
  | 'crystal'
  | 'grass';

export const PROP_MIN_SCALE = 0.75;
export const PROP_MAX_SCALE = 1.45;
export const PROP_MAX_TILT_RAD = 0.08;
export const MAX_TOTAL_PROPS = 1150;
export const HARD_PROP_CAP = 1250;
export const LARGE_TREE_SHADOW_SCALE = 1.05;

export const PROP_PALETTES = {
  pine: ['#2d6a4f', '#40916c'],
  broadGreen: ['#52b788', '#40916c'],
  broadAutumn: ['#f4a261', '#e79552'],
  blossom: ['#ff8fab', '#ffc2d1'],
} as const;

export interface PropLayoutSlot {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  kind: PropKind;
  colorHex: string;
}

export interface PropLayoutSummary {
  total: number;
  counts: Record<PropKind, number>;
  shadowCastingTrees: number;
  nonShadowProps: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const rr = Math.round(clamp(r, 0, 255));
  const gg = Math.round(clamp(g, 0, 255));
  const bb = Math.round(clamp(b, 0, 255));
  return `#${((1 << 24) | (rr << 16) | (gg << 8) | bb).toString(16).slice(1)}`;
}

/**
 * Produces a subtly shifted shade of a target hex color so grove members look
 * cohesive around the palette swatches while avoiding uniform flat color.
 */
export function shadeHex(hex: string, rng: () => number, amount = 0.09): string {
  const [r, g, b] = hexToRgb(hex);
  const delta = (rng() * 2 - 1) * amount;
  const mul = 1 + delta;
  const warm = (rng() - 0.5) * 10;
  return rgbToHex(r * mul + warm * 0.5, g * mul + warm * 0.15, b * mul - warm * 0.3);
}

/**
 * Generates randomized Y rotation, slight tilt vector capped at <= 0.08 rad,
 * and scale in [0.75, 1.45] for natural overlapping tree canopies.
 */
export function samplePropTransform(
  rng: () => number,
  scaleBias = 0
): { rotY: number; tiltX: number; tiltZ: number; scale: number } {
  const rotY = rng() * Math.PI * 2;
  const tiltAngle = rng() * Math.PI * 2;
  const tiltMag = rng() * PROP_MAX_TILT_RAD;
  const tiltX = Math.cos(tiltAngle) * tiltMag;
  const tiltZ = Math.sin(tiltAngle) * tiltMag;
  const raw = PROP_MIN_SCALE + rng() * (PROP_MAX_SCALE - PROP_MIN_SCALE) + scaleBias;
  const scale = clamp(raw, PROP_MIN_SCALE, PROP_MAX_SCALE);
  return { rotY, tiltX, tiltZ, scale };
}

export function isLargeShadowTree(kind: PropKind, scale: number): boolean {
  return (
    (kind === 'pine' || kind === 'broad' || kind === 'blossom' || kind === 'palm') &&
    scale >= LARGE_TREE_SHADOW_SCALE
  );
}

function sampleBiomeAt(world: WorldData, x: number, z: number): BiomeId {
  const ix = clamp(Math.round(((x + world.half) / world.size) * world.res), 0, world.res);
  const iz = clamp(Math.round(((z + world.half) / world.size) * world.res), 0, world.res);
  return world.biomes[iz * (world.res + 1) + ix];
}

function isValidLand(world: WorldData, x: number, z: number, allowLava = false): boolean {
  const maxR = world.half * 0.85;
  if (Math.abs(x) > maxR || Math.abs(z) > maxR) return false;
  const y = sampleHeight(world, x, z);
  if (y < WATER_LEVEL + 0.32) return false;
  if (!allowLava && sampleLava(world, x, z) > 0.25) return false;
  if (sampleSlope(world, x, z) > (allowLava ? 0.62 : 0.72)) return false;
  return true;
}

/**
 * Generates biome-grouped, tight-grove prop placements capped by preset propCap (<= HARD_PROP_CAP).
 * Pure deterministic function for a given world & seed.
 */
export function generatePropLayout(
  world: WorldData,
  seed: number,
  maxTotal = world.propCap ?? MAX_TOTAL_PROPS
): PropLayoutSlot[] {
  const cap = clamp(Math.floor(maxTotal), 100, HARD_PROP_CAP);
  const rng = mulberry32(seed + 31415);

  const slots: PropLayoutSlot[] = [];
  const counts: Record<PropKind, number> = {
    pine: 0,
    broad: 0,
    blossom: 0,
    bush: 0,
    palm: 0,
    mushroom: 0,
    rock: 0,
    crystal: 0,
    grass: 0,
  };

  const forestDensity = clamp(world.forestDensity ?? 1.0, 0, 1.8);
  const fCap = Math.min(cap, Math.round(cap * Math.max(0.25, forestDensity)));

  // Per-type budgets sum neatly inside cap while scaling lushness by forestDensity
  const budgets: Record<PropKind, number> = {
    pine: Math.round(fCap * 0.22 * (forestDensity > 1 ? 1.08 : 1)),
    broad: Math.round(fCap * 0.21 * (forestDensity > 1 ? 1.08 : 1)),
    blossom: Math.round(fCap * 0.08 * (forestDensity > 1 ? 1.1 : 1)),
    bush: Math.round(fCap * 0.14 * Math.min(1.25, Math.max(0, forestDensity))),
    palm: Math.round(fCap * 0.05 * Math.min(1.25, Math.max(0, forestDensity))),
    mushroom: Math.round(fCap * 0.045 * Math.min(1.25, Math.max(0, forestDensity))),
    rock: Math.round(cap * 0.105),
    crystal: Math.round(cap * 0.03),
    grass: Math.round(fCap * 0.12 * Math.min(1.3, Math.max(0, forestDensity))),
  };
  if (forestDensity <= 0.01) {
    budgets.pine = 0;
    budgets.broad = 0;
    budgets.blossom = 0;
    budgets.bush = 0;
    budgets.palm = 0;
    budgets.mushroom = 0;
    budgets.grass = 0;
  }

  const push = (kind: PropKind, x: number, z: number, colorHex: string, scaleBias = 0): boolean => {
    if (slots.length >= cap || counts[kind] >= budgets[kind]) return false;
    const allowLava = kind === 'rock' || kind === 'crystal';
    if (!isValidLand(world, x, z, allowLava)) return false;
    const tf = samplePropTransform(rng, scaleBias);
    slots.push({
      x,
      z,
      scale: tf.scale,
      rotY: tf.rotY,
      tiltX: tf.tiltX,
      tiltZ: tf.tiltZ,
      kind,
      colorHex,
    });
    counts[kind]++;
    return true;
  };

  const spawnGrove = (
    cx: number,
    cz: number,
    radius: number,
    treeCount: number,
    bushCount: number,
    treePicker: () => { kind: PropKind; colorHex: string },
    bushColorPicker: () => string
  ) => {
    for (let i = 0; i < treeCount; i++) {
      const a = rng() * Math.PI * 2;
      // sqrt bias keeps outer ring overlapping naturally while center stays dense
      const d = Math.pow(rng(), 0.7) * radius;
      const picked = treePicker();
      // Slightly larger trees toward the heart of each grove
      const centerBias = (1 - d / Math.max(0.1, radius)) * 0.2 - 0.05;
      push(picked.kind, cx + Math.cos(a) * d, cz + Math.sin(a) * d, picked.colorHex, centerBias);
    }
    for (let j = 0; j < bushCount; j++) {
      const a = rng() * Math.PI * 2;
      const d = radius * (0.45 + rng() * 0.78);
      push('bush', cx + Math.cos(a) * d, cz + Math.sin(a) * d, bushColorPicker(), -0.14);
    }
  };

  const maxR = world.half * 0.84;

  // Pass 1: Collect candidate grove centers per biome so trees cluster naturally
  const pineGroveCenters: Array<{ x: number; z: number; biome: BiomeId }> = [];
  const broadGroveCenters: Array<{ x: number; z: number; biome: BiomeId }> = [];
  const blossomGroveCenters: Array<{ x: number; z: number }> = [];
  const palmCenters: Array<{ x: number; z: number }> = [];
  const mushroomCenters: Array<{ x: number; z: number }> = [];

  for (let i = 0; i < 1600; i++) {
    const x = (rng() * 2 - 1) * maxR;
    const z = (rng() * 2 - 1) * maxR;
    if (!isValidLand(world, x, z, false)) continue;
    const b = sampleBiomeAt(world, x, z);

    if ((b === 'forest' || b === 'tundra') && pineGroveCenters.length < 44) {
      pineGroveCenters.push({ x, z, biome: b });
    }
    if ((b === 'forest' || b === 'rainforest' || b === 'plains' || b === 'savannah' || b === 'swamp') && broadGroveCenters.length < 46) {
      broadGroveCenters.push({ x, z, biome: b });
    }
    if ((b === 'sakura' || b === 'mushroom') && blossomGroveCenters.length < 24) {
      blossomGroveCenters.push({ x, z });
    }
    if ((b === 'beach' || b === 'rainforest') && sampleHeight(world, x, z) < WATER_LEVEL + 1.5 && palmCenters.length < 22) {
      palmCenters.push({ x, z });
    }
    if ((b === 'mushroom' || b === 'swamp') && mushroomCenters.length < 18) {
      mushroomCenters.push({ x, z });
    }
  }

  // Fallback blossom pockets near land if procedural seed generated minimal sakura biome
  if (blossomGroveCenters.length < 6) {
    for (let i = 0; i < 400 && blossomGroveCenters.length < 10; i++) {
      const x = (rng() * 2 - 1) * world.half * 0.65;
      const z = (rng() * 2 - 1) * world.half * 0.65;
      if (!isValidLand(world, x, z, false)) continue;
      const b = sampleBiomeAt(world, x, z);
      if (b === 'plains' || b === 'forest' || b === 'sakura' || b === 'mushroom') {
        blossomGroveCenters.push({ x, z });
      }
    }
  }

  // Tight Pine groves (#2d6a4f & #40916c)
  for (const g of pineGroveCenters) {
    if (counts.pine >= budgets.pine) break;
    spawnGrove(
      g.x,
      g.z,
      g.biome === 'tundra' ? 3.8 : 4.6,
      g.biome === 'tundra' ? 5 : 8,
      2,
      () => {
        const base = rng() < 0.54 ? PROP_PALETTES.pine[0] : PROP_PALETTES.pine[1];
        return { kind: 'pine', colorHex: shadeHex(base, rng, 0.08) };
      },
      () => shadeHex(rng() < 0.5 ? '#2d6a4f' : '#40916c', rng, 0.1)
    );
  }

  // Tight Broadleaf groves (#52b788 & autumn #f4a261)
  for (const g of broadGroveCenters) {
    if (counts.broad >= budgets.broad) break;
    const autumnChance = g.biome === 'forest' ? 0.34 : g.biome === 'savannah' ? 0.52 : 0.12;
    spawnGrove(
      g.x,
      g.z,
      g.biome === 'rainforest' ? 4.8 : 4.2,
      g.biome === 'rainforest' ? 8 : 6,
      3,
      () => {
        const isAutumn = rng() < autumnChance;
        const base = isAutumn
          ? PROP_PALETTES.broadAutumn[rng() < 0.62 ? 0 : 1]
          : PROP_PALETTES.broadGreen[rng() < 0.65 ? 0 : 1];
        return { kind: 'broad', colorHex: shadeHex(base, rng, 0.09) };
      },
      () =>
        shadeHex(
          rng() < autumnChance * 0.7 ? '#f4a261' : rng() < 0.55 ? '#52b788' : '#40916c',
          rng,
          0.1
        )
    );
  }

  // Tight Blossom Cluster groves for the magic / sakura biome (#ff8fab & #ffc2d1)
  for (const g of blossomGroveCenters) {
    if (counts.blossom >= budgets.blossom) break;
    spawnGrove(
      g.x,
      g.z,
      4.1,
      6,
      3,
      () => {
        const base = rng() < 0.55 ? PROP_PALETTES.blossom[0] : PROP_PALETTES.blossom[1];
        return { kind: 'blossom', colorHex: shadeHex(base, rng, 0.06) };
      },
      () => shadeHex(rng() < 0.52 ? '#ff8fab' : '#ffc2d1', rng, 0.08)
    );
  }

  // Coastal palms
  for (const g of palmCenters) {
    if (counts.palm >= budgets.palm) break;
    for (let i = 0; i < 3; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * 2.8;
      push('palm', g.x + Math.cos(a) * d, g.z + Math.sin(a) * d, shadeHex('#40916c', rng, 0.1));
    }
  }

  // Giant fungal hollow mushrooms
  for (const g of mushroomCenters) {
    if (counts.mushroom >= budgets.mushroom) break;
    for (let i = 0; i < 4; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * 3.4;
      const col = rng() < 0.45 ? '#d04fd4' : '#8f43dc';
      push('mushroom', g.x + Math.cos(a) * d, g.z + Math.sin(a) * d, shadeHex(col, rng, 0.12));
    }
  }

  // Pass 2: Rocks, crystals, meadow grass & remaining understory bushes
  for (let i = 0; i < 2000 && slots.length < cap; i++) {
    const x = (rng() * 2 - 1) * maxR;
    const z = (rng() * 2 - 1) * maxR;
    const y = sampleHeight(world, x, z);
    if (y < WATER_LEVEL + 0.28) continue;
    const b = sampleBiomeAt(world, x, z);
    const r = rng();

    if (
      (b === 'highland' || b === 'volcanic' || b === 'desert' || b === 'tundra' || b === 'snow' || b === 'beach') &&
      counts.rock < budgets.rock &&
      r < 0.55
    ) {
      const rockHex =
        b === 'desert'
          ? '#9c7d5b'
          : b === 'volcanic'
          ? '#3b3536'
          : b === 'snow'
          ? '#7b8794'
          : '#6c757d';
      push('rock', x, z, shadeHex(rockHex, rng, 0.14));
      // Add a tight companion boulder for natural rocky outcrops
      if (rng() < 0.45 && counts.rock < budgets.rock) {
        push('rock', x + (rng() - 0.5) * 2.8, z + (rng() - 0.5) * 2.8, shadeHex(rockHex, rng, 0.14), -0.18);
      }
    } else if (
      (b === 'plains' || b === 'forest' || b === 'sakura' || b === 'rainforest' || b === 'savannah') &&
      r < 0.72
    ) {
      if (counts.bush < budgets.bush && rng() < 0.34) {
        const bushHex =
          b === 'sakura'
            ? rng() < 0.5
              ? '#ff8fab'
              : '#ffc2d1'
            : b === 'savannah'
            ? '#f4a261'
            : rng() < 0.5
            ? '#52b788'
            : '#40916c';
        push('bush', x, z, shadeHex(bushHex, rng, 0.1), -0.1);
      } else if (counts.grass < budgets.grass) {
        const grassHex = b === 'savannah' ? '#c9a653' : rng() < 0.5 ? '#52b788' : '#40916c';
        push('grass', x, z, shadeHex(grassHex, rng, 0.1));
      }
    } else if (b === 'volcanic' && counts.crystal < budgets.crystal && rng() < 0.18) {
      push('crystal', x, z, '#ff6b2b');
    }
  }

  // Sci-fi crystal monolith cluster + northern frozen satellite isle ice spires
  const scaleFactor = world.half / 90;
  const crystalCenter = { x: -world.peakPos.x * 0.45, z: -world.peakPos.z * 0.45 + 10 * scaleFactor };
  for (let i = 0; i < 8 && counts.crystal < budgets.crystal; i++) {
    const a = rng() * Math.PI * 2;
    const d = (1.5 + rng() * 8.5) * clamp(scaleFactor, 0.55, 1.8);
    const cx = crystalCenter.x + Math.cos(a) * d;
    const cz = crystalCenter.z + Math.sin(a) * d;
    if (sampleHeight(world, cx, cz) > WATER_LEVEL + 0.5) {
      push('crystal', cx, cz, shadeHex('#63f5d2', rng, 0.1));
    }
  }
  const iceIsleX = -world.half * 0.62;
  const iceIsleZ = -world.half * 0.5;
  for (let i = 0; i < 8 && counts.crystal < budgets.crystal; i++) {
    const a = rng() * Math.PI * 2;
    const d = (1.5 + rng() * 8.5) * clamp(scaleFactor, 0.55, 1.8);
    const cx = iceIsleX + Math.cos(a) * d;
    const cz = iceIsleZ + Math.sin(a) * d;
    if (sampleHeight(world, cx, cz) > WATER_LEVEL + 0.6) {
      push('crystal', cx, cz, '#b8ecff');
    }
  }

  return slots;
}

export function summarizePropLayout(slots: PropLayoutSlot[]): PropLayoutSummary {
  const counts: Record<PropKind, number> = {
    pine: 0,
    broad: 0,
    blossom: 0,
    bush: 0,
    palm: 0,
    mushroom: 0,
    rock: 0,
    crystal: 0,
    grass: 0,
  };
  let shadowCastingTrees = 0;
  let nonShadowProps = 0;
  for (const s of slots) {
    counts[s.kind]++;
    if (isLargeShadowTree(s.kind, s.scale)) shadowCastingTrees++;
    else nonShadowProps++;
  }
  return {
    total: slots.length,
    counts,
    shadowCastingTrees,
    nonShadowProps,
  };
}
