import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTerrainBrush,
  carveCrater,
  classifyBiome,
  computeWorldStats,
  deserializeWorld,
  generateWorld,
  getBiomeColor,
  paintBiomeBrush,
  paintWaterBrush,
  sampleBiome,
  sampleHeight,
  sampleLava,
  serializeWorld,
} from './worldGen';
import { MAX_HEIGHT, MIN_HEIGHT, WATER_LEVEL } from './data';

test('generateWorld is deterministic for the same seed', () => {
  const a = generateWorld(1234, 48, 120);
  const b = generateWorld(1234, 48, 120);
  assert.deepEqual(a.heights, b.heights);
  assert.deepEqual(a.biomes, b.biomes);
  assert.equal(a.peakPos.y, b.peakPos.y);
});

test('generateWorld produces diverse biomes including ocean, land, forest, and mountain peaks', () => {
  const world = generateWorld(4271, 64, 180);
  const seen = new Set(world.biomes);
  assert.ok(seen.has('deep_ocean'), 'should contain deep ocean');
  assert.ok(seen.has('beach'), 'should contain beach');
  assert.ok(seen.has('plains') || seen.has('forest'), 'should contain meadow or forest');
  assert.ok(world.peakPos.y > WATER_LEVEL + 10, 'should have tall alpine mountain peak');
  assert.ok(world.riverPoints.length > 20, 'should carve a meandering river path');
});

test('classifyBiome handles elevation, moisture, and slope boundaries', () => {
  assert.equal(classifyBiome(-5, 0.5, 0.5, 0), 'deep_ocean');
  assert.equal(classifyBiome(-0.8, 0.5, 0.5, 0), 'shallow_water');
  assert.equal(classifyBiome(0.4, 0.5, 0.5, 0), 'beach');
  assert.equal(classifyBiome(3.0, 0.2, 0.8, 0.1), 'desert');
  assert.equal(classifyBiome(3.0, 0.8, 0.5, 0.1), 'forest');
  assert.equal(classifyBiome(3.0, 0.45, 0.5, 0.1), 'plains');
  assert.equal(classifyBiome(9.5, 0.5, 0.5, 0.2), 'highland');
  assert.equal(classifyBiome(14.0, 0.5, 0.4, 0.2), 'snow');
});

test('applyTerrainBrush raises and lowers terrain smoothly inside bounds', () => {
  const world = generateWorld(77, 48, 120);
  const before = sampleHeight(world, 0, 0);
  const changedUp = applyTerrainBrush(world, 0, 0, 14, 3.0);
  assert.equal(changedUp, true);
  const afterUp = sampleHeight(world, 0, 0);
  assert.ok(afterUp > before, 'raise brush should increase height');
  assert.ok(afterUp <= MAX_HEIGHT, 'height clamped to MAX_HEIGHT');

  applyTerrainBrush(world, 0, 0, 14, -6.0);
  const afterDown = sampleHeight(world, 0, 0);
  assert.ok(afterDown < afterUp, 'lower brush should decrease height');
  assert.ok(afterDown >= MIN_HEIGHT, 'height clamped to MIN_HEIGHT');
});

test('paintBiomeBrush paints desert and lava, and water cools lava', () => {
  const world = generateWorld(4271, 48, 120);
  // Ensure dry land at center
  applyTerrainBrush(world, 0, 0, 18, 6.0);
  assert.equal(paintBiomeBrush(world, 0, 0, 10, 'desert'), true);
  assert.equal(sampleBiome(world, 0, 0), 'desert');

  assert.equal(paintBiomeBrush(world, 0, 0, 10, 'lava'), true);
  assert.ok(sampleLava(world, 0, 0) > 0.45);
  assert.equal(sampleBiome(world, 0, 0), 'lava');

  const hBeforeWater = sampleHeight(world, 0, 0);
  assert.equal(paintWaterBrush(world, 0, 0, 10), true);
  paintWaterBrush(world, 0, 0, 10);
  paintWaterBrush(world, 0, 0, 10);
  assert.equal(sampleLava(world, 0, 0), 0);
  assert.ok(sampleHeight(world, 0, 0) < hBeforeWater, 'water brush should carve terrain down');
  assert.ok(sampleHeight(world, 0, 0) < WATER_LEVEL, 'repeated water brush strokes should submerge terrain');
});

test('carveCrater lowers impact center and deposits molten lava', () => {
  const world = generateWorld(4271, 48, 120);
  applyTerrainBrush(world, 0, 0, 22, 10.0);
  const before = sampleHeight(world, 0, 0);
  assert.equal(carveCrater(world, 0, 0, 8, 4.0, true), true);
  const after = sampleHeight(world, 0, 0);
  assert.ok(after < before - 1.5, 'crater should carve deep bowl');
  assert.ok(sampleLava(world, 0, 0) > 0.5, 'meteor crater should contain lava');
});

test('getBiomeColor blends rock strata on steep slopes and lava glow', () => {
  const flatGreen = getBiomeColor('plains', 5, 5, 0, 0.05, 4);
  const steepRock = getBiomeColor('plains', 5, 5, 0, 0.9, 8);
  assert.notDeepEqual(flatGreen, steepRock, 'steep slope should blend exposed rock');
  const lavaCol = getBiomeColor('lava', 5, 5, 0.9, 0.1, 4);
  assert.ok(lavaCol[0] >= lavaCol[2], 'lava should skew warm red-orange');
});

test('generateWorld supports continents, pangaea, and atoll algorithms with stats and serialization', () => {
  const continents = generateWorld(9001, 48, 180, 'continents');
  const pangaea = generateWorld(9001, 48, 180, 'pangaea');
  const atoll = generateWorld(9001, 48, 180, 'atoll');
  assert.equal(continents.algorithm, 'continents');
  assert.equal(pangaea.algorithm, 'pangaea');
  assert.equal(atoll.algorithm, 'atoll');

  const statsSummer = computeWorldStats(pangaea, 'summer');
  const statsWinter = computeWorldStats(pangaea, 'winter');
  assert.ok(statsSummer.landPct > 20, 'pangaea should have significant land percentage');
  assert.ok(statsSummer.avgTempC > statsWinter.avgTempC, 'summer should be warmer than winter');

  const roundtrip = deserializeWorld(serializeWorld(continents));
  assert.equal(roundtrip.seed, continents.seed);
  assert.equal(roundtrip.algorithm, 'continents');
  assert.equal(roundtrip.heights.length, continents.heights.length);
  for (let i = 0; i < continents.heights.length; i++) {
    assert.ok(Math.abs(roundtrip.heights[i] - continents.heights[i]) < 0.015);
  }
  assert.equal(roundtrip.biomes.length, continents.biomes.length);
  let matchingBiomes = 0;
  for (let i = 0; i < continents.biomes.length; i++) {
    if (roundtrip.biomes[i] === continents.biomes[i]) matchingBiomes++;
  }
  assert.ok(matchingBiomes / continents.biomes.length >= 0.99, 'roundtrip biomes should match >= 99%');
});
