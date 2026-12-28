import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from './worldGen';
import { GRID_RES, WORLD_SIZE } from './data';
import {
  HARD_PROP_CAP,
  LARGE_TREE_SHADOW_SCALE,
  PROP_MAX_SCALE,
  PROP_MAX_TILT_RAD,
  PROP_MIN_SCALE,
  generatePropLayout,
  isLargeShadowTree,
  summarizePropLayout,
} from './propLayout';

test('generatePropLayout stays within 900..1200 cap and includes trees, blossom clusters, bushes, and rocks', () => {
  const world = generateWorld(4271, GRID_RES, WORLD_SIZE, 'archipelago');
  const slots = generatePropLayout(world, 4271);
  const summary = summarizePropLayout(slots);

  assert.ok(summary.total >= 900, `Expected >= 900 props, got ${summary.total}`);
  assert.ok(summary.total <= HARD_PROP_CAP, `Expected <= ${HARD_PROP_CAP} props, got ${summary.total}`);
  assert.ok(summary.counts.pine > 80, `Expected pine grove trees, got ${summary.counts.pine}`);
  assert.ok(summary.counts.broad > 80, `Expected broadleaf grove trees, got ${summary.counts.broad}`);
  assert.ok(summary.counts.blossom > 20, `Expected blossom cluster trees, got ${summary.counts.blossom}`);
  assert.ok(summary.counts.bush > 60, `Expected rounded bushes, got ${summary.counts.bush}`);
  assert.ok(summary.counts.rock > 40, `Expected rocks, got ${summary.counts.rock}`);
});

test('every prop instance respects scale [0.75, 1.45], tilt <= 0.08 rad, and valid Y rotation', () => {
  const world = generateWorld(4271, GRID_RES, WORLD_SIZE, 'archipelago');
  const slots = generatePropLayout(world, 4271);

  for (const s of slots) {
    assert.ok(s.scale >= PROP_MIN_SCALE - 1e-6 && s.scale <= PROP_MAX_SCALE + 1e-6, `Scale out of range: ${s.scale}`);
    const tiltMag = Math.hypot(s.tiltX, s.tiltZ);
    assert.ok(tiltMag <= PROP_MAX_TILT_RAD + 1e-6, `Tilt exceeds 0.08 rad: ${tiltMag}`);
    assert.ok(s.rotY >= 0 && s.rotY <= Math.PI * 2 + 1e-6, `rotY out of range: ${s.rotY}`);
    assert.match(s.colorHex, /^#[0-9a-f]{6}$/i);
  }
});

test('trees form tight overlapping groves rather than uniform random scatter', () => {
  const world = generateWorld(4271, GRID_RES, WORLD_SIZE, 'archipelago');
  const slots = generatePropLayout(world, 4271);
  const pines = slots.filter((s) => s.kind === 'pine');
  assert.ok(pines.length > 20);

  let closePairs = 0;
  for (let i = 0; i < pines.length; i++) {
    let minD = Infinity;
    for (let j = 0; j < pines.length; j++) {
      if (i === j) continue;
      const d = Math.hypot(pines[i].x - pines[j].x, pines[i].z - pines[j].z);
      if (d < minD) minD = d;
    }
    if (minD < 3.6) closePairs++;
  }
  const ratio = closePairs / pines.length;
  assert.ok(ratio >= 0.7, `Expected >= 70% of pines to be packed in tight groves (nn < 3.6m), got ${(ratio * 100).toFixed(1)}%`);
});

test('only larger trees (>= 1.05 scale) qualify for castShadow', () => {
  assert.equal(isLargeShadowTree('pine', LARGE_TREE_SHADOW_SCALE), true);
  assert.equal(isLargeShadowTree('pine', LARGE_TREE_SHADOW_SCALE - 0.01), false);
  assert.equal(isLargeShadowTree('broad', 1.3), true);
  assert.equal(isLargeShadowTree('blossom', 1.25), true);
  assert.equal(isLargeShadowTree('bush', 1.45), false);
  assert.equal(isLargeShadowTree('rock', 1.45), false);
  assert.equal(isLargeShadowTree('grass', 1.45), false);
  assert.equal(isLargeShadowTree('crystal', 1.45), false);
});

test('generatePropLayout is deterministic for the same seed', () => {
  const world = generateWorld(1337, GRID_RES, WORLD_SIZE, 'continents');
  const a = generatePropLayout(world, 1337);
  const b = generatePropLayout(world, 1337);
  assert.equal(a.length, b.length);
  assert.deepEqual(a[0], b[0]);
  assert.deepEqual(a[a.length - 1], b[b.length - 1]);
});
