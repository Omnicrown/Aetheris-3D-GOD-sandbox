import test from 'node:test';
import assert from 'node:assert/strict';
import { PREMADE_CONTINENTS, WATER_LEVEL, WORLD_PRESETS, WORLD_PRESET_LIST } from './data';
import {
  computeWorldStats,
  generateWorld,
  mulberry32,
  resolveWorldConfig,
  sampleHeight,
} from './worldGen';
import { generatePropLayout } from './propLayout';
import { createSimulationState, populateInitialWorld } from './simulation';

test('WORLD_PRESETS matches exact required dimensions, gridSegments, maxRealms, and propCap', () => {
  assert.deepEqual(
    WORLD_PRESET_LIST.map((p) => ({
      id: p.id,
      worldSize: p.worldSize,
      halfExtent: p.halfExtent,
      gridSegments: p.gridSegments,
      maxRealms: p.maxRealms,
      propCap: p.propCap,
    })),
    [
      { id: 'small', worldSize: 90, halfExtent: 45, gridSegments: 96, maxRealms: 3, propCap: 450 },
      { id: 'medium', worldSize: 130, halfExtent: 65, gridSegments: 128, maxRealms: 6, propCap: 750 },
      { id: 'large', worldSize: 180, halfExtent: 90, gridSegments: 144, maxRealms: 8, propCap: 950 },
      { id: 'huge', worldSize: 240, halfExtent: 120, gridSegments: 160, maxRealms: 10, propCap: 1100 },
      { id: 'gigantic', worldSize: 320, halfExtent: 160, gridSegments: 176, maxRealms: 12, propCap: 1200 },
      { id: 'titanic', worldSize: 420, halfExtent: 210, gridSegments: 192, maxRealms: 14, propCap: 1250 },
    ]
  );
});

test('mulberry32 PRNG is deterministic for identical seeds and varies across seeds', () => {
  const a = mulberry32(4271);
  const b = mulberry32(4271);
  const c = mulberry32(9999);
  const seqA = Array.from({ length: 8 }, () => a());
  const seqB = Array.from({ length: 8 }, () => b());
  const seqC = Array.from({ length: 8 }, () => c());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
});

test('terrain heightmap, beaches, shallows, and peaks scale proportionally across presets via normalized distance', () => {
  const seed = 4271;
  const small = generateWorld(seed, 64, WORLD_PRESETS.small.worldSize, 'archipelago', {
    presetId: 'small',
    maxRealms: WORLD_PRESETS.small.maxRealms,
    propCap: WORLD_PRESETS.small.propCap,
  });
  const large = generateWorld(seed, 64, WORLD_PRESETS.large.worldSize, 'archipelago', {
    presetId: 'large',
    maxRealms: WORLD_PRESETS.large.maxRealms,
    propCap: WORLD_PRESETS.large.propCap,
  });
  const titanic = generateWorld(seed, 64, WORLD_PRESETS.titanic.worldSize, 'archipelago', {
    presetId: 'titanic',
    maxRealms: WORLD_PRESETS.titanic.maxRealms,
    propCap: WORLD_PRESETS.titanic.propCap,
  });

  // Normalized coordinates (nx, nz) should sample nearly identical terrain heights at every world size
  const samples: Array<[number, number]> = [
    [0, 0],
    [0.25, -0.2],
    [-0.62, -0.5], // ice satellite island center
    [0.67, 0.14],  // east blossom satellite island
    [0.92, 0.0],   // outer ocean edge fade
  ];
  for (const [nx, nz] of samples) {
    const hS = sampleHeight(small, nx * small.half, nz * small.half);
    const hL = sampleHeight(large, nx * large.half, nz * large.half);
    const hT = sampleHeight(titanic, nx * titanic.half, nz * titanic.half);
    assert.ok(
      Math.abs(hS - hL) < 0.15 && Math.abs(hL - hT) < 0.15,
      `Normalized sample (${nx}, ${nz}) diverged: small=${hS.toFixed(2)}, large=${hL.toFixed(2)}, titanic=${hT.toFixed(2)}`
    );
  }

  const statsS = computeWorldStats(small);
  const statsT = computeWorldStats(titanic);
  assert.ok(
    Math.abs(statsS.landPct - statsT.landPct) <= 4,
    `Expected landPct to stay proportional across sizes: small=${statsS.landPct}%, titanic=${statsT.landPct}%`
  );
});

test('prop placement and realm spawning stay within every preset cap and world bounds', () => {
  for (const preset of WORLD_PRESET_LIST) {
    const cfg = resolveWorldConfig({ preset: preset.id, seed: 4271, algorithm: 'archipelago' });
    const world = generateWorld(cfg.seed, 72, cfg.worldSize, cfg.algorithm, {
      presetId: cfg.preset,
      maxRealms: cfg.maxRealms,
      propCap: cfg.propCap,
    });
    const props = generatePropLayout(world, cfg.seed, cfg.propCap);
    assert.ok(props.length > 0, `${preset.id} should spawn props`);
    assert.ok(
      props.length <= preset.propCap,
      `${preset.id} exceeded propCap: ${props.length} > ${preset.propCap}`
    );
    const maxPropBound = preset.halfExtent * 0.85 + 0.01;
    for (const p of props) {
      assert.ok(
        Math.abs(p.x) <= maxPropBound && Math.abs(p.z) <= maxPropBound,
        `${preset.id} prop out of bounds: (${p.x}, ${p.z})`
      );
    }

    const sim = createSimulationState(cfg.seed);
    populateInitialWorld(sim, world, cfg.maxRealms);
    assert.equal(
      sim.kingdoms.length,
      preset.maxRealms,
      `${preset.id} should spawn ${preset.maxRealms} realms, got ${sim.kingdoms.length}`
    );
    for (const b of sim.buildings) {
      assert.ok(
        Math.abs(b.x) <= preset.halfExtent && Math.abs(b.z) <= preset.halfExtent,
        `${preset.id} building out of bounds`
      );
    }
    for (const c of sim.creatures) {
      assert.ok(
        Math.abs(c.x) <= preset.halfExtent && Math.abs(c.z) <= preset.halfExtent,
        `${preset.id} creature out of bounds`
      );
    }
  }
});

test('PREMADE_CONTINENTS defines 4 fixed-seed continent cards with valid archetypes', () => {
  assert.equal(PREMADE_CONTINENTS.length, 4);
  assert.deepEqual(
    PREMADE_CONTINENTS.map((c) => ({ id: c.id, seed: c.seed, algorithm: c.algorithm })),
    [
      { id: 'crown_archipelago', seed: 4271, algorithm: 'archipelago' },
      { id: 'twin_realms', seed: 7319, algorithm: 'continents' },
      { id: 'dragon_spine', seed: 9157, algorithm: 'pangaea' },
      { id: 'emerald_ring', seed: 2843, algorithm: 'atoll' },
    ]
  );
});

test('waterLevelOffset lowers terrain relative to sea level and mountainHeightScale scales peak height', () => {
  const baseCfg = resolveWorldConfig({ preset: 'small', seed: 9157, algorithm: 'pangaea' });
  const base = generateWorld(baseCfg.seed, 64, baseCfg.worldSize, baseCfg.algorithm, {
    waterLevelOffset: 0,
    mountainHeightScale: 1.0,
  });
  const flooded = generateWorld(baseCfg.seed, 64, baseCfg.worldSize, baseCfg.algorithm, {
    waterLevelOffset: 1.5,
    mountainHeightScale: 1.0,
  });
  const tallPeaks = generateWorld(baseCfg.seed, 64, baseCfg.worldSize, baseCfg.algorithm, {
    waterLevelOffset: 0,
    mountainHeightScale: 1.5,
  });
  const lowPeaks = generateWorld(baseCfg.seed, 64, baseCfg.worldSize, baseCfg.algorithm, {
    waterLevelOffset: 0,
    mountainHeightScale: 0.6,
  });

  const statsBase = computeWorldStats(base);
  const statsFlooded = computeWorldStats(flooded);
  assert.ok(
    statsFlooded.waterPct > statsBase.waterPct,
    `Expected higher waterLevelOffset to increase waterPct (${statsFlooded.waterPct}% vs ${statsBase.waterPct}%)`
  );

  const maxH = (heights: Float32Array) => {
    let m = -Infinity;
    for (let i = 0; i < heights.length; i++) if (heights[i] > m) m = heights[i];
    return m;
  };
  const peakBase = maxH(base.heights);
  const peakTall = maxH(tallPeaks.heights);
  const peakLow = maxH(lowPeaks.heights);
  assert.ok(peakBase > WATER_LEVEL + 1.0);
  assert.ok(peakTall > peakBase, `Expected tall peak (${peakTall}) > base (${peakBase})`);
  assert.ok(peakLow < peakBase, `Expected low peak (${peakLow}) < base (${peakBase})`);
});

test('forestDensity=0 suppresses vegetative props and startBlank spawns 0 kingdoms/buildings/creatures', () => {
  const cfg = resolveWorldConfig({
    preset: 'medium',
    seed: 2843,
    algorithm: 'atoll',
    forestDensity: 0,
    startBlank: true,
  });
  assert.equal(cfg.startingRealms, 0);
  const world = generateWorld(cfg.seed, 64, cfg.worldSize, cfg.algorithm, {
    presetId: cfg.preset,
    maxRealms: cfg.maxRealms,
    propCap: cfg.propCap,
    forestDensity: cfg.forestDensity,
  });
  const props = generatePropLayout(world, cfg.seed, cfg.propCap);
  const vegetative = new Set(['pine', 'broad', 'blossom', 'bush', 'palm', 'mushroom', 'grass']);
  for (const p of props) {
    assert.ok(!vegetative.has(p.kind), `Unexpected vegetative prop ${p.kind} when forestDensity=0`);
  }

  const sim = createSimulationState(cfg.seed);
  populateInitialWorld(sim, world, cfg.startingRealms, { startBlank: cfg.startBlank });
  assert.equal(sim.kingdoms.length, 0);
  assert.equal(sim.buildings.length, 0);
  assert.equal(sim.creatures.length, 0);
  assert.equal(sim.maxRealms, WORLD_PRESETS.medium.maxRealms);
});

