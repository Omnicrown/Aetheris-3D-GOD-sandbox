import {
  BIOMES,
  BiomeId,
  DEFAULT_WORLD_PRESET,
  GRID_RES,
  MAX_HEIGHT,
  MIN_HEIGHT,
  SEASONS,
  SeasonId,
  WATER_LEVEL,
  WORLD_PRESETS,
  WORLD_SIZE,
  WorldAlgorithm,
  WorldPresetId,
} from './data';

export interface WorldBuildConfig {
  seed?: number;
  algorithm?: WorldAlgorithm;
  preset?: WorldPresetId;
  worldSize?: number;
  halfExtent?: number;
  gridSegments?: number;
  maxRealms?: number;
  propCap?: number;
  waterLevelOffset?: number;
  mountainHeightScale?: number;
  forestDensity?: number;
  startingRealms?: number;
  startBlank?: boolean;
}

export interface ResolvedWorldConfig {
  seed: number;
  algorithm: WorldAlgorithm;
  preset: WorldPresetId;
  worldSize: number;
  halfExtent: number;
  gridSegments: number;
  maxRealms: number;
  propCap: number;
  waterLevelOffset: number;
  mountainHeightScale: number;
  forestDensity: number;
  startingRealms: number;
  startBlank: boolean;
}

export function resolveWorldConfig(
  input: WorldBuildConfig = {},
  fallback: Partial<ResolvedWorldConfig> = {}
): ResolvedWorldConfig {
  const presetId: WorldPresetId =
    input.preset && input.preset in WORLD_PRESETS
      ? input.preset
      : fallback.preset && fallback.preset in WORLD_PRESETS
      ? fallback.preset
      : DEFAULT_WORLD_PRESET;
  const preset = WORLD_PRESETS[presetId];
  const worldSize =
    input.worldSize ?? (input.halfExtent ? input.halfExtent * 2 : preset.worldSize);
  const halfExtent = input.halfExtent ?? worldSize / 2;
  const maxRealms = input.maxRealms ?? preset.maxRealms;
  const startBlank = input.startBlank ?? false;
  const rawStarting = input.startingRealms ?? maxRealms;
  const startingRealms = startBlank ? 0 : Math.max(0, Math.min(maxRealms, Math.round(rawStarting)));
  return {
    seed:
      input.seed !== undefined && Number.isFinite(input.seed)
        ? Math.max(1, Math.floor(Math.abs(input.seed)))
        : fallback.seed ?? 4271,
    algorithm: input.algorithm ?? fallback.algorithm ?? 'archipelago',
    preset: presetId,
    worldSize,
    halfExtent,
    gridSegments: input.gridSegments ?? preset.gridSegments,
    maxRealms,
    propCap: input.propCap ?? preset.propCap,
    waterLevelOffset: clamp(input.waterLevelOffset ?? 0, -2.5, 2.5),
    mountainHeightScale: clamp(input.mountainHeightScale ?? 1.0, 0.5, 1.8),
    forestDensity: clamp(input.forestDensity ?? 1.0, 0, 1.8),
    startingRealms,
    startBlank,
  };
}

export interface WorldData {
  seed: number;
  algorithm: WorldAlgorithm;
  presetId?: WorldPresetId;
  maxRealms?: number;
  propCap?: number;
  waterLevelOffset?: number;
  mountainHeightScale?: number;
  forestDensity?: number;
  res: number;
  size: number;
  half: number;
  heights: Float32Array;
  moisture: Float32Array;
  temperature: Float32Array;
  lava: Float32Array; // 0..1 molten lava intensity overlay
  paintedBiome: Array<BiomeId | null>; // explicit user biome overrides
  biomes: BiomeId[];
  riverPoints: Array<{ x: number; z: number }>;
  peakPos: { x: number; z: number; y: number };
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const v00 = hash2D(ix, iz, seed);
  const v10 = hash2D(ix + 1, iz, seed);
  const v01 = hash2D(ix, iz + 1, seed);
  const v11 = hash2D(ix + 1, iz + 1, seed);

  const nx0 = v00 + (v10 - v00) * fx;
  const nx1 = v01 + (v11 - v01) * fx;
  return nx0 + (nx1 - nx0) * fz;
}

export function fbm2D(
  x: number,
  z: number,
  seed: number,
  octaves = 5,
  lacunarity = 2.05,
  gain = 0.5
): number {
  let amp = 1.0;
  let freq = 1.0;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq, seed + i * 1013) * amp;
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

export function ridged2D(x: number, z: number, seed: number, octaves = 4): number {
  let amp = 1.0;
  let freq = 1.0;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq, seed + i * 2027);
    const r = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += r * r * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function classifyBiome(
  height: number,
  moisture: number,
  temperature: number,
  slope: number
): BiomeId {
  if (height < WATER_LEVEL - 2.4) return 'deep_ocean';
  if (height < WATER_LEVEL - 0.15) return 'shallow_water';
  if (height < WATER_LEVEL + 0.95) return 'beach';

  const elevationTemp = temperature - height * 0.032;
  if (height > 12.0 || (height > 10.8 && elevationTemp < 0.18 && slope < 0.62)) {
    return 'snow';
  }
  if (temperature < 0.24 && height <= 6.6 && slope < 0.55) {
    return 'tundra';
  }
  if (height > 6.6 || slope > 0.52) {
    return 'highland';
  }
  if (moisture < 0.35 && temperature > 0.42) {
    return 'desert';
  }
  if (moisture >= 0.35 && moisture <= 0.46 && temperature > 0.68) {
    return 'savannah';
  }
  if (moisture > 0.8 && temperature > 0.72) {
    return 'rainforest';
  }
  if (moisture > 0.78 && height < WATER_LEVEL + 2.35 && slope < 0.22) {
    return 'swamp';
  }
  if (moisture > 0.46) {
    return 'forest';
  }
  return 'plains';
}

export function gridIndex(ix: number, iz: number, res: number): number {
  return iz * (res + 1) + ix;
}

export function generateWorld(
  seed = 4271,
  res = GRID_RES,
  size = WORLD_SIZE,
  algorithm: WorldAlgorithm = 'archipelago',
  presetMeta?: {
    presetId?: WorldPresetId;
    maxRealms?: number;
    propCap?: number;
    waterLevelOffset?: number;
    mountainHeightScale?: number;
    forestDensity?: number;
  }
): WorldData {
  const half = size / 2;
  const s = half / 90; // normalized scale relative to base 180-unit world so dist/halfExtent stays proportional
  const waterLevelOffset = clamp(presetMeta?.waterLevelOffset ?? 0, -2.5, 2.5);
  const mountainHeightScale = clamp(presetMeta?.mountainHeightScale ?? 1.0, 0.5, 1.8);
  const forestDensity = clamp(presetMeta?.forestDensity ?? 1.0, 0, 1.8);
  const stride = res + 1;
  const count = stride * stride;
  const heights = new Float32Array(count);
  const moisture = new Float32Array(count);
  const temperature = new Float32Array(count);
  const lava = new Float32Array(count);
  const paintedBiome: Array<BiomeId | null> = new Array(count).fill(null);
  const biomes: BiomeId[] = new Array(count);

  const rng = mulberry32(seed);
  // Position primary craggy alpine range in the north/northeast backdrop relative to opening view
  const peakAngle = -0.82 + (rng() - 0.5) * 0.45;
  const peakDistNorm = 0.32 + rng() * 0.08;
  const peakDist = half * peakDistNorm;
  const peakCenterX = algorithm === 'atoll' ? 0 : Math.cos(peakAngle) * peakDist;
  const peakCenterZ = algorithm === 'atoll' ? 0 : Math.sin(peakAngle) * peakDist;

  // Secondary craggy peaks along an alpine ridge arc (proportional to halfExtent)
  const flankX = peakCenterX - Math.sin(peakAngle) * (half * 0.217);
  const flankZ = peakCenterZ + Math.cos(peakAngle) * (half * 0.217);
  const eastCragX = peakCenterX + Math.sin(peakAngle) * (half * 0.194);
  const eastCragZ = peakCenterZ - Math.cos(peakAngle) * (half * 0.194);

  // Inland turquoise lagoon/lake nestled in central-west valley
  const lakeX = -peakCenterX * 0.36;
  const lakeZ = -peakCenterZ * 0.14 + half * 0.067;

  // Meandering river flowing from alpine foothills through emerald valley to southern cove
  const riverStartX = peakCenterX * 0.42 - half * 0.089;
  const riverStartZ = peakCenterZ * 0.42 + half * 0.1;
  const riverDirX = -Math.cos(peakAngle - 0.25);
  const riverDirZ = -Math.sin(peakAngle - 0.25);
  const perpX = -riverDirZ;
  const perpZ = riverDirX;
  const riverPoints: Array<{ x: number; z: number }> = [];
  const riverSteps = 56;
  for (let i = 0; i <= riverSteps; i++) {
    const t = i / riverSteps;
    const dist = t * half * 1.18;
    const meander =
      Math.sin(t * Math.PI * 2.2 + seed * 0.05) * (half * 0.117) * Math.sin(t * Math.PI * 0.9) +
      Math.sin(t * Math.PI * 4.5) * (half * 0.029) * t;
    const rx = riverStartX + riverDirX * dist + perpX * meander;
    const rz = riverStartZ + riverDirZ * dist + perpZ * meander;
    riverPoints.push({ x: rx, z: rz });
  }

  // Three scenic satellite islands + rocky sea stacks around the archipelago (proportional to halfExtent)
  const satIce = { x: -half * 0.62, z: -half * 0.5, rad: half * 0.172, height: 9.2 };
  const satEast = { x: half * 0.67, z: half * 0.14, rad: half * 0.15, height: 5.8 };
  const satSouth = { x: -half * 0.24, z: half * 0.68, rad: half * 0.136, height: 4.8 };
  const seaStacks: Array<{ x: number; z: number; rad: number; height: number }> = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.55 + (rng() - 0.5) * 0.35;
    const d = half * (0.58 + rng() * 0.14);
    seaStacks.push({
      x: Math.cos(a) * d,
      z: Math.sin(a) * d,
      rad: half * (0.038 + rng() * 0.024),
      height: 3.6 + rng() * 2.4,
    });
  }

  let peakPos = { x: peakCenterX, z: peakCenterZ, y: -999 };
  // Noise space normalized by halfExtent so continent geometry scales proportionally at every preset size
  const invHalf = 1 / half;

  for (let iz = 0; iz <= res; iz++) {
    const z = (iz / res) * size - half;
    const nz = z * invHalf;
    for (let ix = 0; ix <= res; ix++) {
      const x = (ix / res) * size - half;
      const nx = x * invHalf;
      const idx = gridIndex(ix, iz, res);

      const warpX = (fbm2D(nx * 1.98, nz * 1.98, seed + 17, 3) - 0.5) * (half * 0.289);
      const warpZ = (fbm2D(nx * 1.98, nz * 1.98, seed + 53, 3) - 0.5) * (half * 0.289);
      const wx = x + warpX;
      const wz = z + warpZ;
      const wnx = wx * invHalf;
      const wnz = wz * invHalf;
      const angle = Math.atan2(nz, nx);
      const coveMod = 1.0 + 0.15 * Math.sin(angle * 3.0 + seed * 0.1) + 0.09 * Math.cos(angle * 5.0 - seed * 0.2);

      const base = fbm2D(nx * 2.16, nz * 2.16, seed, 5);
      const ridge = ridged2D(nx * 3.78, nz * 3.78, seed + 99, 4);
      const crag = Math.pow(ridge, 0.8);
      const detail = (valueNoise2D(nx * 9.9, nz * 9.9, seed + 303) - 0.5) * 0.72;

      const dPeakN = Math.hypot(x - peakCenterX, z - peakCenterZ) * invHalf;
      const dFlankN = Math.hypot(x - flankX, z - flankZ) * invHalf;
      const dEastN = Math.hypot(x - eastCragX, z - eastCragZ) * invHalf;

      let h = -7.0;
      let minRiverDistN = Infinity;
      for (let p = 0; p < riverPoints.length; p++) {
        const rp = riverPoints[p];
        const d = Math.hypot(x - rp.x, z - rp.z) * invHalf;
        if (d < minRiverDistN) minRiverDistN = d;
      }

      if (algorithm === 'continents') {
        // Two broad continents separated by a deep diagonal ocean trench
        const cWest = Math.hypot((wnx + 0.42) * 1.1, wnz * 0.82) / (0.46 * coveMod);
        const cEast = Math.hypot((wnx - 0.44) * 1.05, (wnz + 0.05) * 0.8) / (0.46 * coveMod);
        const mWest = clamp(1.0 - Math.pow(Math.max(0, cWest), 2.3), 0, 1);
        const mEast = clamp(1.0 - Math.pow(Math.max(0, cEast), 2.3), 0, 1);
        const mask = Math.max(mWest, mEast);
        const westRange = Math.exp(-Math.pow((nx + 0.45) / 0.156, 2)) * (5.2 + crag * 9.5) * mWest;
        const eastPeak = Math.exp(-Math.pow(Math.hypot(nx - 0.42, nz + 0.12) / 0.144, 2)) * (7.2 + crag * 11.2) * mEast;
        h = -7.6 + mask * (8.4 + base * 4.8) + westRange + eastPeak + detail * mask;
        // Deep ocean trench between continents
        const trenchD = Math.abs(nx + nz * 0.28 + (warpX * invHalf) * 0.25);
        if (trenchD < 0.133) {
          h -= (1 - trenchD / 0.133) * 3.8;
        }
      } else if (algorithm === 'pangaea') {
        // Vast supercontinent with plateau highlands, volcanic northern ridge, and central inland sea
        const rNorm = Math.hypot(wnx * 0.92, wnz * 0.95) / (0.82 * coveMod);
        const mask = clamp(1.0 - Math.pow(Math.max(0, rNorm), 2.6), 0, 1);
        const mainSpire = Math.exp(-(dPeakN * dPeakN) / (2 * 0.144 * 0.144)) * (8.5 + crag * 13.0);
        const flankSpire = Math.exp(-(dFlankN * dFlankN) / (2 * 0.117 * 0.117)) * (6.2 + crag * 9.5);
        h = -6.8 + mask * (8.2 + base * 5.0) + mask * (mainSpire + flankSpire) + detail * mask;
        // Inland sea
        const dSeaN = Math.hypot((nx + 0.133) * 0.85, (nz - 0.133) * 1.1);
        if (dSeaN < 0.172) {
          const seaT = clamp(1.0 - dSeaN / 0.172, 0, 1);
          h = h * (1 - seaT * 0.92) + -2.6 * (seaT * 0.92);
        }
        // Carve river
        if (minRiverDistN < 0.083 && dPeakN > 0.144) {
          const carve = Math.pow(1.0 - minRiverDistN / 0.083, 1.55);
          h = h * (1 - carve * 0.92) + -1.55 * (carve * 0.92);
        }
      } else if (algorithm === 'atoll') {
        // Ring atoll with central volcanic caldera island and turquoise barrier lagoon
        const distN = Math.hypot(wnx, wnz);
        const ringBand = Math.exp(-Math.pow((distN - 0.56) / 0.128, 2)) * (6.4 + base * 3.8 + crag * 2.4);
        const calderaDistN = Math.hypot(nx, nz);
        const cone = Math.exp(-Math.pow(calderaDistN / 0.183, 2)) * (13.5 + crag * 7.5);
        const craterDip = calderaDistN < 0.083 ? (1 - calderaDistN / 0.083) * 9.0 : 0;
        h = -6.2 + ringBand + cone - craterDip + detail;
        if (calderaDistN < 0.05) {
          lava[idx] = clamp(1 - calderaDistN / 0.05, 0, 0.95);
        }
      } else {
        // Default: Archipelago Islands
        const rNorm = Math.hypot(wnx, wnz) / (0.64 * coveMod);
        const islandMask = clamp(1.0 - Math.pow(Math.max(0, rNorm), 2.35), 0, 1);
        const mainSpire = Math.exp(-(dPeakN * dPeakN) / (2 * 0.124 * 0.124)) * (9.5 + crag * 12.8);
        const flankSpire = Math.exp(-(dFlankN * dFlankN) / (2 * 0.096 * 0.096)) * (6.2 + crag * 9.8);
        const eastSpire = Math.exp(-(dEastN * dEastN) / (2 * 0.087 * 0.087)) * (5.2 + crag * 8.2);

        h =
          -6.8 +
          islandMask * (7.6 + base * 4.4) +
          clamp(islandMask * 1.45, 0, 1) * (mainSpire + flankSpire + eastSpire) +
          detail * islandMask;

        const addSat = (sx: number, sz: number, rad: number, height: number, ridgeAmt: number) => {
          const sd = Math.hypot(x + warpX * 0.25 - sx, z + warpZ * 0.25 - sz) / rad;
          if (sd < 1.35) {
            const m = clamp(1.0 - Math.pow(Math.max(0, sd), 2.1), 0, 1);
            const sh = -5.6 + m * (6.0 + height + ridge * ridgeAmt + base * 1.8);
            if (sh > h) h = sh;
          }
        };
        addSat(satIce.x, satIce.z, satIce.rad, satIce.height, 4.6);
        addSat(satEast.x, satEast.z, satEast.rad, satEast.height, 2.2);
        addSat(satSouth.x, satSouth.z, satSouth.rad, satSouth.height, 1.8);
        for (const st of seaStacks) {
          const sd = Math.hypot(x - st.x, z - st.z) / st.rad;
          if (sd < 1.15) {
            const m = clamp(1.0 - sd * sd, 0, 1);
            const sh = -4.0 + m * (4.4 + st.height + crag * 1.8);
            if (sh > h) h = sh;
          }
        }

        // Carve inland turquoise lake basin
        const dLakeN = Math.hypot((x - lakeX) * 0.92, (z - lakeZ) * 1.15) * invHalf;
        if (dLakeN < 0.128 && dPeakN > 0.156 && dFlankN > 0.133) {
          const tLake = clamp(1.0 - dLakeN / 0.128, 0, 1);
          const bowl = tLake * tLake * (3 - 2 * tLake);
          h = h * (1 - bowl * 0.92) + -1.45 * (bowl * 0.92);
        }

        // Carve meandering river smoothly through lowlands
        if (minRiverDistN < 0.091 && dPeakN > 0.15 && dFlankN > 0.128 && dEastN > 0.122) {
          const riverInfluence = 1.0 - minRiverDistN / 0.091;
          const carve = Math.pow(riverInfluence, 1.55);
          const targetRiverBed = -1.65;
          h = h * (1 - carve * 0.95) + targetRiverBed * (carve * 0.95);
        }
      }

      // Apply user-configured water level offset and mountain height multiplier
      if (waterLevelOffset !== 0) {
        h -= waterLevelOffset;
      }
      if (mountainHeightScale !== 1.0 && h > WATER_LEVEL + 1.0) {
        h = WATER_LEVEL + 1.0 + (h - (WATER_LEVEL + 1.0)) * mountainHeightScale;
      }

      // Smooth outer ocean drop-off using normalized distance (dist / halfExtent)
      const normDist = Math.hypot(x, z) * invHalf;
      const edgeFade = clamp((normDist - 0.84) / 0.14, 0, 1);
      h = h * (1 - edgeFade) + -7.6 * edgeFade;

      h = clamp(h, MIN_HEIGHT, MAX_HEIGHT);
      heights[idx] = h;

      const mNoise = fbm2D(nx * 1.8 + 40, nz * 1.8 - 25, seed + 777, 4);
      const riverWet = algorithm === 'archipelago' && minRiverDistN < 0.222 ? (1 - minRiverDistN / 0.222) * 0.38 : 0;
      moisture[idx] = clamp(mNoise + riverWet, 0, 1);

      const tNoise = fbm2D(nx * 1.35 - 30, nz * 1.35 + 50, seed + 1231, 3);
      const lat = clamp((z + half) / size, 0, 1);
      let temp = clamp(0.28 + lat * 0.56 + (tNoise - 0.5) * 0.42, 0, 1);
      if (algorithm === 'archipelago') {
        const dIce = Math.hypot(x - satIce.x, z - satIce.z);
        if (dIce < satIce.rad * 1.2) {
          const coldBlend = clamp(1.0 - dIce / (satIce.rad * 1.2), 0, 1);
          temp = temp * (1 - coldBlend) + 0.06 * coldBlend;
        }
      }
      temperature[idx] = temp;

      if (h > peakPos.y) {
        peakPos = { x, z, y: h };
      }
    }
  }

  // Keep local alias unused warning free while documenting reference scale
  void s;

  const world: WorldData = {
    seed,
    algorithm,
    presetId: presetMeta?.presetId,
    maxRealms: presetMeta?.maxRealms,
    propCap: presetMeta?.propCap,
    waterLevelOffset,
    mountainHeightScale,
    forestDensity,
    res,
    size,
    half,
    heights,
    moisture,
    temperature,
    lava,
    paintedBiome,
    biomes,
    riverPoints,
    peakPos,
  };

  recomputeBiomes(world);
  return world;
}

export function recomputeBiomes(world: WorldData): void {
  const { res, size, half, heights, moisture, temperature, lava, paintedBiome, biomes, seed, algorithm } = world;
  const invHalf = 1 / half;
  const satEastX = half * 0.67;
  const satEastZ = half * 0.14;
  for (let iz = 0; iz <= res; iz++) {
    const z = (iz / res) * size - half;
    const nz = z * invHalf;
    for (let ix = 0; ix <= res; ix++) {
      const x = (ix / res) * size - half;
      const nx = x * invHalf;
      const idx = gridIndex(ix, iz, res);
      if (lava[idx] > 0.45 && heights[idx] >= WATER_LEVEL - 0.1) {
        biomes[idx] = 'lava';
      } else if (paintedBiome[idx] && heights[idx] >= WATER_LEVEL - 0.05) {
        biomes[idx] = paintedBiome[idx]!;
      } else {
        const slope = sampleSlope(world, x, z);
        let b = classifyBiome(heights[idx], moisture[idx], temperature[idx], slope);
        // Carve natural cherry-blossom, fungal, and volcanic ashland regions proportionally to halfExtent
        if (algorithm === 'atoll' && Math.hypot(nx, nz) < 0.178 && heights[idx] > WATER_LEVEL + 1.2 && b !== 'lava') {
          b = 'volcanic';
        } else if (
          (b === 'forest' || b === 'plains') &&
          heights[idx] > WATER_LEVEL + 1.15 &&
          heights[idx] < 5.6 &&
          slope < 0.44
        ) {
          const sakuraZone = fbm2D(nx * 2.34 + 90, nz * 2.34 - 65, seed + 4099, 3);
          const fungalZone = fbm2D(nx * 2.52 - 70, nz * 2.52 + 80, seed + 5113, 3);
          const dEastSatN = Math.hypot(x - satEastX, z - satEastZ) * invHalf;
          if (sakuraZone > 0.63 || (algorithm === 'archipelago' && dEastSatN < 0.122)) {
            b = 'sakura';
          } else if (fungalZone > 0.64 && moisture[idx] > 0.48) {
            b = 'mushroom';
          }
        }
        biomes[idx] = b;
      }
    }
  }
}

export interface WorldStatsSummary {
  landPct: number;
  waterPct: number;
  avgTempC: number;
  biomeCounts: Partial<Record<BiomeId, number>>;
}

export function computeWorldStats(world: WorldData, season: SeasonId = 'spring'): WorldStatsSummary {
  const total = world.biomes.length || 1;
  let land = 0;
  let tempSum = 0;
  const biomeCounts: Partial<Record<BiomeId, number>> = {};
  const seasonOffset = SEASONS.find((s) => s.id === season)?.tempOffset ?? 0;

  for (let i = 0; i < world.biomes.length; i++) {
    const b = world.biomes[i];
    biomeCounts[b] = (biomeCounts[b] ?? 0) + 1;
    if (b !== 'deep_ocean' && b !== 'shallow_water') land++;
    tempSum += BIOMES[b].baseTemp + seasonOffset;
  }

  const landPct = Math.round((land / total) * 100);
  return {
    landPct,
    waterPct: 100 - landPct,
    avgTempC: Math.round((tempSum / total) * 10) / 10,
    biomeCounts,
  };
}

export interface SerializedWorldData {
  seed: number;
  algorithm: WorldAlgorithm;
  presetId?: WorldPresetId;
  maxRealms?: number;
  propCap?: number;
  res: number;
  size: number;
  heights: number[];
  moisture: number[];
  temperature: number[];
  lava: number[];
  paintedBiome: Array<BiomeId | null>;
  riverPoints: Array<{ x: number; z: number }>;
  peakPos: { x: number; z: number; y: number };
}

export function serializeWorld(world: WorldData): SerializedWorldData {
  return {
    seed: world.seed,
    algorithm: world.algorithm,
    presetId: world.presetId,
    maxRealms: world.maxRealms,
    propCap: world.propCap,
    res: world.res,
    size: world.size,
    heights: Array.from(world.heights, (v) => Math.round(v * 100) / 100),
    moisture: Array.from(world.moisture, (v) => Math.round(v * 100) / 100),
    temperature: Array.from(world.temperature, (v) => Math.round(v * 100) / 100),
    lava: Array.from(world.lava, (v) => Math.round(v * 100) / 100),
    paintedBiome: world.paintedBiome,
    riverPoints: world.riverPoints,
    peakPos: world.peakPos,
  };
}

export function deserializeWorld(data: SerializedWorldData): WorldData {
  const count = (data.res + 1) * (data.res + 1);
  const world: WorldData = {
    seed: data.seed,
    algorithm: data.algorithm ?? 'archipelago',
    presetId: data.presetId,
    maxRealms: data.maxRealms,
    propCap: data.propCap,
    res: data.res,
    size: data.size,
    half: data.size / 2,
    heights: new Float32Array(data.heights),
    moisture: new Float32Array(data.moisture),
    temperature: new Float32Array(data.temperature),
    lava: new Float32Array(data.lava),
    paintedBiome: Array.isArray(data.paintedBiome) ? data.paintedBiome : new Array(count).fill(null),
    biomes: new Array(count),
    riverPoints: data.riverPoints ?? [],
    peakPos: data.peakPos ?? { x: 0, z: 0, y: 12 },
  };
  recomputeBiomes(world);
  return world;
}

export function sampleHeight(world: WorldData, x: number, z: number): number {
  const { res, size, half, heights } = world;
  const fx = clamp(((x + half) / size) * res, 0, res - 0.0001);
  const fz = clamp(((z + half) / size) * res, 0, res - 0.0001);

  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = fx - ix;
  const tz = fz - iz;

  const h00 = heights[gridIndex(ix, iz, res)];
  const h10 = heights[gridIndex(ix + 1, iz, res)];
  const h01 = heights[gridIndex(ix, iz + 1, res)];
  const h11 = heights[gridIndex(ix + 1, iz + 1, res)];

  const hx0 = h00 + (h10 - h00) * tx;
  const hx1 = h01 + (h11 - h01) * tx;
  return hx0 + (hx1 - hx0) * tz;
}

export function sampleLava(world: WorldData, x: number, z: number): number {
  const { res, size, half, lava } = world;
  const ix = Math.round(clamp(((x + half) / size) * res, 0, res));
  const iz = Math.round(clamp(((z + half) / size) * res, 0, res));
  return lava[gridIndex(ix, iz, res)];
}

export function sampleSlope(world: WorldData, x: number, z: number): number {
  const eps = world.size / world.res;
  const hxL = sampleHeight(world, x - eps, z);
  const hxR = sampleHeight(world, x + eps, z);
  const hzD = sampleHeight(world, x, z - eps);
  const hzU = sampleHeight(world, x, z + eps);
  const dx = (hxR - hxL) / (2 * eps);
  const dz = (hzU - hzD) / (2 * eps);
  return Math.hypot(dx, dz);
}

export function sampleBiome(world: WorldData, x: number, z: number): BiomeId {
  const { res, size, half, biomes } = world;
  const ix = Math.round(clamp(((x + half) / size) * res, 0, res));
  const iz = Math.round(clamp(((z + half) / size) * res, 0, res));
  return biomes[gridIndex(ix, iz, res)];
}

export function getBiomeColor(
  biomeId: BiomeId,
  x: number,
  z: number,
  lavaAmount = 0,
  slope = 0,
  height = 0,
  normalY?: number
): [number, number, number] {
  if (biomeId === 'lava' || lavaAmount > 0.35) {
    const crack = ridged2D(x * 0.25, z * 0.25, 777, 2);
    const glow = clamp((crack - 0.35) * 1.9, 0, 1) * Math.max(0.35, lavaAmount);
    const baseR = 0.14;
    const baseG = 0.08;
    const baseB = 0.07;
    return [
      baseR + (1.0 - baseR) * glow,
      baseG + (0.38 - baseG) * glow,
      baseB + (0.04 - baseB) * glow * 0.4,
    ];
  }

  const ny = normalY !== undefined ? normalY : 1 / Math.sqrt(1 + slope * slope);
  const b = BIOMES[biomeId];
  const blend = valueNoise2D(x * 0.14, z * 0.14, 911);
  let r = b.color[0] + (b.colorAlt[0] - b.color[0]) * blend;
  let g = b.color[1] + (b.colorAlt[1] - b.color[1]) * blend;
  let bl = b.color[2] + (b.colorAlt[2] - b.color[2]) * blend;

  // Upgraded elevation & slope palette for core natural terrain
  const sandR = 0.914;
  const sandG = 0.847;
  const sandB = 0.651; // #e9d8a6
  const emeraldR = 0.298;
  const emeraldG = 0.604;
  const emeraldB = 0.165; // #4c9a2a
  const oliveR = 0.416;
  const oliveG = 0.600;
  const oliveB = 0.306; // #6a994e
  const slateR = 0.424;
  const slateG = 0.459;
  const slateB = 0.490; // #6c757d
  const snowR = 0.973;
  const snowG = 0.976;
  const snowB = 0.980; // #f8f9fa

  const isNaturalGreen =
    biomeId === 'plains' || biomeId === 'forest' || biomeId === 'highland';
  if (isNaturalGreen && height >= WATER_LEVEL + 0.75) {
    // Lush emerald grass on flats transitioning smoothly to mossy olive on gentle hills
    const elevHill = clamp((height - 2.8) / 4.2, 0, 1);
    const slopeHill = clamp((0.95 - ny) / 0.14, 0, 1);
    const hillMix = Math.max(elevHill, slopeHill * 0.78);
    const baseGrassR = emeraldR + (oliveR - emeraldR) * hillMix;
    const baseGrassG = emeraldG + (oliveG - emeraldG) * hillMix;
    const baseGrassB = emeraldB + (oliveB - emeraldB) * hillMix;
    const forestShade = biomeId === 'forest' ? 0.28 : 0.08;
    r = baseGrassR * (1 - forestShade) + r * forestShade;
    g = baseGrassG * (1 - forestShade) + g * forestShade;
    bl = baseGrassB * (1 - forestShade) + bl * forestShade;
  }

  // Deep sand (#e9d8a6) near waterlines
  if (
    height > WATER_LEVEL - 1.2 &&
    height < WATER_LEVEL + 1.15 &&
    biomeId !== 'swamp' &&
    biomeId !== 'volcanic'
  ) {
    const shoreT =
      biomeId === 'beach'
        ? 1
        : clamp(1 - Math.abs(height - (WATER_LEVEL + 0.3)) / 0.85, 0, 0.85);
    r = r + (sandR - r) * shoreT;
    g = g + (sandG - g) * shoreT;
    bl = bl + (sandB - bl) * shoreT;
  }

  // Sharp slate rock (#6c757d) wherever normal.y < 0.78
  if (height > WATER_LEVEL + 0.25 && ny < 0.79) {
    const band = Math.sin(height * 1.5 + valueNoise2D(x * 0.15, z * 0.15, 311) * 2.2) * 0.025;
    const rockMix = clamp((0.795 - ny) / 0.035, 0, 1);
    const rkR = clamp(slateR + band, 0, 1);
    const rkG = clamp(slateG + band, 0, 1);
    const rkB = clamp(slateB + band * 1.05, 0, 1);
    r = r + (rkR - r) * rockMix;
    g = g + (rkG - g) * rockMix;
    bl = bl + (rkB - bl) * rockMix;
  }

  // Bright snow (#f8f9fa) only on the highest peaks (leaving sheer cliffs as slate rock)
  if ((height > 11.4 || (biomeId === 'snow' && height > 10.2)) && ny >= 0.76) {
    const peakMix = clamp((height - 10.8) / 2.2, 0, 1) * clamp((ny - 0.75) / 0.08, 0, 1);
    r = r + (snowR - r) * peakMix;
    g = g + (snowG - g) * peakMix;
    bl = bl + (snowB - bl) * peakMix;
  }

  // Subtle wet darkening right along shorelines and riverbanks
  if (height > WATER_LEVEL - 0.2 && height < WATER_LEVEL + 0.5) {
    const wet = 1 - clamp((height - (WATER_LEVEL - 0.2)) / 0.7, 0, 1);
    const mult = 1 - wet * 0.18;
    r *= mult;
    g *= mult;
    bl *= mult;
  }

  return [r, g, bl];
}

export function applyTerrainBrush(
  world: WorldData,
  wx: number,
  wz: number,
  radius: number,
  delta: number
): boolean {
  const { res, size, half, heights, lava } = world;
  const step = size / res;
  const minIx = Math.max(1, Math.floor((wx - radius + half) / step));
  const maxIx = Math.min(res - 1, Math.ceil((wx + radius + half) / step));
  const minIz = Math.max(1, Math.floor((wz - radius + half) / step));
  const maxIz = Math.min(res - 1, Math.ceil((wz + radius + half) / step));

  let changed = false;
  const r2 = radius * radius;
  for (let iz = minIz; iz <= maxIz; iz++) {
    const z = (iz / res) * size - half;
    for (let ix = minIx; ix <= maxIx; ix++) {
      const x = (ix / res) * size - half;
      const d2 = (x - wx) * (x - wx) + (z - wz) * (z - wz);
      if (d2 >= r2) continue;
      const t = 1.0 - Math.sqrt(d2) / radius;
      const falloff = t * t * (3 - 2 * t);
      const idx = gridIndex(ix, iz, res);
      const next = clamp(heights[idx] + delta * falloff, MIN_HEIGHT, MAX_HEIGHT);
      if (next !== heights[idx]) {
        heights[idx] = next;
        if (next < WATER_LEVEL - 0.15) {
          lava[idx] = 0; // water cools lava instantly
        }
        changed = true;
      }
    }
  }
  if (changed) {
    recomputeBiomes(world);
  }
  return changed;
}

export function paintBiomeBrush(
  world: WorldData,
  wx: number,
  wz: number,
  radius: number,
  biomeId: BiomeId
): boolean {
  const { res, size, half, heights, lava, paintedBiome } = world;
  const step = size / res;
  const minIx = Math.max(1, Math.floor((wx - radius + half) / step));
  const maxIx = Math.min(res - 1, Math.ceil((wx + radius + half) / step));
  const minIz = Math.max(1, Math.floor((wz - radius + half) / step));
  const maxIz = Math.min(res - 1, Math.ceil((wz + radius + half) / step));

  let changed = false;
  const r2 = radius * radius;
  for (let iz = minIz; iz <= maxIz; iz++) {
    const z = (iz / res) * size - half;
    for (let ix = minIx; ix <= maxIx; ix++) {
      const x = (ix / res) * size - half;
      const d2 = (x - wx) * (x - wx) + (z - wz) * (z - wz);
      if (d2 >= r2) continue;
      const idx = gridIndex(ix, iz, res);
      if (heights[idx] < WATER_LEVEL - 0.1) continue;
      if (biomeId === 'lava') {
        lava[idx] = Math.min(1, lava[idx] + 0.85 * (1 - Math.sqrt(d2) / radius));
        changed = true;
      } else {
        lava[idx] = 0;
        paintedBiome[idx] = biomeId;
        changed = true;
      }
    }
  }
  if (changed) recomputeBiomes(world);
  return changed;
}

export function paintWaterBrush(
  world: WorldData,
  wx: number,
  wz: number,
  radius: number
): boolean {
  const { res, size, half, heights, lava, paintedBiome } = world;
  const step = size / res;
  const minIx = Math.max(1, Math.floor((wx - radius + half) / step));
  const maxIx = Math.min(res - 1, Math.ceil((wx + radius + half) / step));
  const minIz = Math.max(1, Math.floor((wz - radius + half) / step));
  const maxIz = Math.min(res - 1, Math.ceil((wz + radius + half) / step));

  let changed = false;
  const r2 = radius * radius;
  for (let iz = minIz; iz <= maxIz; iz++) {
    const z = (iz / res) * size - half;
    for (let ix = minIx; ix <= maxIx; ix++) {
      const x = (ix / res) * size - half;
      const d2 = (x - wx) * (x - wx) + (z - wz) * (z - wz);
      if (d2 >= r2) continue;
      const t = 1 - Math.sqrt(d2) / radius;
      const idx = gridIndex(ix, iz, res);
      const target = -2.2;
      heights[idx] = Math.min(heights[idx], heights[idx] * (1 - t * 0.65) + target * (t * 0.65));
      lava[idx] = 0;
      paintedBiome[idx] = null;
      changed = true;
    }
  }
  if (changed) recomputeBiomes(world);
  return changed;
}

export function carveCrater(
  world: WorldData,
  wx: number,
  wz: number,
  radius: number,
  depth = 4.5,
  withLava = true
): boolean {
  const { res, size, half, heights, lava } = world;
  const step = size / res;
  const minIx = Math.max(1, Math.floor((wx - radius * 1.4 + half) / step));
  const maxIx = Math.min(res - 1, Math.ceil((wx + radius * 1.4 + half) / step));
  const minIz = Math.max(1, Math.floor((wz - radius * 1.4 + half) / step));
  const maxIz = Math.min(res - 1, Math.ceil((wz + radius * 1.4 + half) / step));

  let changed = false;
  for (let iz = minIz; iz <= maxIz; iz++) {
    const z = (iz / res) * size - half;
    for (let ix = minIx; ix <= maxIx; ix++) {
      const x = (ix / res) * size - half;
      const d = Math.hypot(x - wx, z - wz) / radius;
      if (d > 1.4) continue;
      const idx = gridIndex(ix, iz, res);
      if (d < 0.85) {
        const bowl = Math.cos((d / 0.85) * Math.PI * 0.5);
        heights[idx] = clamp(heights[idx] - depth * bowl, MIN_HEIGHT, MAX_HEIGHT);
        if (withLava && heights[idx] > WATER_LEVEL - 0.15) {
          lava[idx] = Math.min(1, lava[idx] + bowl * 0.95);
        }
        changed = true;
      } else {
        // Raised crater rim
        const rimT = 1 - Math.abs(d - 1.05) / 0.35;
        if (rimT > 0) {
          heights[idx] = clamp(heights[idx] + rimT * depth * 0.28, MIN_HEIGHT, MAX_HEIGHT);
          changed = true;
        }
      }
    }
  }
  if (changed) recomputeBiomes(world);
  return changed;
}

export function findSpawnSpot(
  world: WorldData,
  prefs: BiomeId[],
  rng: () => number,
  centerBias?: { x: number; z: number; radius: number }
): { x: number; z: number; y: number } {
  const safeHalf = world.half * 0.72;
  for (let attempt = 0; attempt < 90; attempt++) {
    let x: number;
    let z: number;
    if (centerBias && attempt < 55) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * centerBias.radius;
      x = clamp(centerBias.x + Math.cos(a) * r, -safeHalf, safeHalf);
      z = clamp(centerBias.z + Math.sin(a) * r, -safeHalf, safeHalf);
    } else {
      x = (rng() * 2 - 1) * safeHalf;
      z = (rng() * 2 - 1) * safeHalf;
    }
    const y = sampleHeight(world, x, z);
    if (y < WATER_LEVEL + 0.45) continue;
    const biome = sampleBiome(world, x, z);
    if (biome === 'lava') continue;
    const slope = sampleSlope(world, x, z);
    if (slope > 0.72) continue;
    if (prefs.length === 0 || prefs.includes(biome) || attempt > 65) {
      return { x, z, y };
    }
  }
  return { x: 0, z: 0, y: Math.max(WATER_LEVEL + 1, sampleHeight(world, 0, 0)) };
}
