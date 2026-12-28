import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DRAGON_BREATH_COOLDOWN,
  DRAGON_BREATH_DURATION,
  DRAGON_JAW_BASE_EMISSIVE,
  DRAGON_JAW_PEAK_EMISSIVE,
  DRAGON_SPRITE_LIFETIME,
  DRAGON_TELEGRAPH_DURATION,
  DragonBreathAgent,
  computeConeSpan,
  computeJawEmissive,
  computeSpriteLifecycle,
  stepDragonBreathState,
} from './dragonBreath';

function mkDragon(overrides: Partial<DragonBreathAgent> = {}): DragonBreathAgent {
  return {
    x: 0,
    y: 9,
    z: 0,
    yaw: 0,
    state: 'hunt',
    ...overrides,
  };
}

test('dragon breath transitions idle -> 0.45s telegraph -> 1.4s active -> cooldown -> idle', () => {
  const dragon = mkDragon();
  const target = { x: 2, y: 1, z: 5 }; // horizontal dist ~5.38 <= 10.5

  // Enters telegraph immediately when target is in range
  const r1 = stepDragonBreathState(dragon, 0.05, target, 1);
  assert.equal(r1.phase, 'telegraph');
  assert.equal(r1.phaseChanged, true);
  assert.equal(dragon.breathTargetX, 2);
  assert.equal(dragon.breathTargetZ, 5);

  // Stays in telegraph before 0.45s
  const r2 = stepDragonBreathState(dragon, 0.35, target, 1);
  assert.equal(r2.phase, 'telegraph');
  assert.equal(r2.justStartedStream, false);

  // Crosses 0.45s telegraph into active 1.4s stream
  const r3 = stepDragonBreathState(dragon, DRAGON_TELEGRAPH_DURATION - 0.3, target, 1);
  assert.equal(r3.phase, 'active');
  assert.equal(r3.justStartedStream, true);

  // Remains active through most of 1.4s
  const r4 = stepDragonBreathState(dragon, 1.0, target, 1);
  assert.equal(r4.phase, 'active');

  // Completes 1.4s active stream into cooldown
  const r5 = stepDragonBreathState(dragon, DRAGON_BREATH_DURATION, target, 1);
  assert.equal(r5.phase, 'cooldown');
  assert.equal(r5.phaseChanged, true);

  // Ignores target while on cooldown until cooldown elapses
  const r6 = stepDragonBreathState(dragon, 0.5, target, 1);
  assert.equal(r6.phase, 'cooldown');

  const r7 = stepDragonBreathState(dragon, DRAGON_BREATH_COOLDOWN + 0.1, target, 1);
  assert.equal(r7.phase, 'idle');
  assert.equal(r7.phaseChanged, true);
});

test('dragon jaw emissive ramps cleanly to 2.5 during 0.45s telegraph and stays 2.5 when active', () => {
  const start = computeJawEmissive('telegraph', 0);
  const mid = computeJawEmissive('telegraph', DRAGON_TELEGRAPH_DURATION * 0.5);
  const end = computeJawEmissive('telegraph', DRAGON_TELEGRAPH_DURATION);
  const active = computeJawEmissive('active', 0.7);
  const idle = computeJawEmissive('idle', 0);

  assert.equal(start, DRAGON_JAW_BASE_EMISSIVE);
  assert.ok(mid > start && mid < DRAGON_JAW_PEAK_EMISSIVE);
  assert.equal(end, DRAGON_JAW_PEAK_EMISSIVE);
  assert.equal(active, 2.5);
  assert.equal(idle, DRAGON_JAW_BASE_EMISSIVE);
});

test('cone span and 0.6s sprite expansion/fade compute accurately', () => {
  const span = computeConeSpan(0, 10, 0, 3, 2, 4);
  assert.ok(Math.abs(span.length - Math.hypot(3, -8, 4)) < 0.001);
  assert.ok(Math.abs(Math.hypot(span.dx, span.dy, span.dz) - 1) < 0.001);

  const sEarly = computeSpriteLifecycle(0.08, DRAGON_SPRITE_LIFETIME, 0.4, 2.0);
  const sMid = computeSpriteLifecycle(0.3, DRAGON_SPRITE_LIFETIME, 0.4, 2.0);
  const sEnd = computeSpriteLifecycle(DRAGON_SPRITE_LIFETIME, DRAGON_SPRITE_LIFETIME, 0.4, 2.0);

  assert.equal(sEarly.alive, true);
  assert.equal(sMid.alive, true);
  assert.ok(sMid.scale > sEarly.scale);
  assert.ok(sMid.alpha > 0 && sMid.alpha < 1);
  assert.equal(sEnd.alive, false);
  assert.equal(sEnd.alpha, 0);
});

test('dead dragon resets breath state and paused dt freezes state', () => {
  const dragon = mkDragon({ breathPhase: 'telegraph', breathTimer: 0.2 });
  stepDragonBreathState(dragon, 0, { x: 1, y: 0, z: 1 }, 0);
  assert.equal(dragon.breathPhase, 'telegraph');
  assert.equal(dragon.breathTimer, 0.2);

  dragon.state = 'dead';
  stepDragonBreathState(dragon, 0.1, null, 0);
  assert.equal(dragon.breathPhase, 'idle');
  assert.equal(dragon.breathTimer, 0);
});
