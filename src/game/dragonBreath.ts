export type DragonBreathPhase = 'idle' | 'telegraph' | 'active' | 'cooldown';

export const DRAGON_TELEGRAPH_DURATION = 0.45;
export const DRAGON_BREATH_DURATION = 1.4;
export const DRAGON_BREATH_COOLDOWN = 2.4;
export const DRAGON_BREATH_RANGE = 10.5;
export const DRAGON_JAW_BASE_EMISSIVE = 0.65;
export const DRAGON_JAW_PEAK_EMISSIVE = 2.5;
export const DRAGON_SPRITE_LIFETIME = 0.6;
export const DRAGON_SCORCH_LIFETIME = 9.0;

export interface DragonBreathTarget {
  x: number;
  y: number;
  z: number;
}

export interface DragonBreathAgent {
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: string;
  breathPhase?: DragonBreathPhase;
  breathTimer?: number;
  breathTargetX?: number;
  breathTargetY?: number;
  breathTargetZ?: number;
}

export interface DragonBreathStepResult {
  phase: DragonBreathPhase;
  phaseChanged: boolean;
  justStartedStream: boolean;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Pure state machine advancing a dragon's breath cycle:
 * idle -> telegraph (0.45s) -> active (1.4s) -> cooldown (2.4s) -> idle.
 */
export function stepDragonBreathState(
  agent: DragonBreathAgent,
  dt: number,
  target: DragonBreathTarget | null,
  fallbackGroundY: number
): DragonBreathStepResult {
  if (agent.state === 'dead') {
    const changed = agent.breathPhase !== undefined && agent.breathPhase !== 'idle';
    agent.breathPhase = 'idle';
    agent.breathTimer = 0;
    return { phase: 'idle', phaseChanged: changed, justStartedStream: false };
  }

  let phase: DragonBreathPhase = agent.breathPhase ?? 'idle';
  let timer = agent.breathTimer ?? 0;

  if (dt <= 0) {
    agent.breathPhase = phase;
    agent.breathTimer = timer;
    return { phase, phaseChanged: false, justStartedStream: false };
  }

  const updateTarget = () => {
    if (target) {
      agent.breathTargetX = target.x;
      agent.breathTargetY = target.y;
      agent.breathTargetZ = target.z;
    } else if (
      agent.breathTargetX === undefined ||
      agent.breathTargetY === undefined ||
      agent.breathTargetZ === undefined
    ) {
      // Forward ground projection ahead of the dragon
      const forwardDist = 6.2;
      agent.breathTargetX = agent.x + Math.sin(agent.yaw) * forwardDist;
      agent.breathTargetY = fallbackGroundY;
      agent.breathTargetZ = agent.z + Math.cos(agent.yaw) * forwardDist;
    }
  };

  let phaseChanged = false;
  let justStartedStream = false;

  if (phase === 'idle') {
    if (target) {
      const horizDist = Math.hypot(target.x - agent.x, target.z - agent.z);
      if (horizDist <= DRAGON_BREATH_RANGE) {
        phase = 'telegraph';
        timer = 0;
        phaseChanged = true;
        updateTarget();
      }
    }
  } else if (phase === 'telegraph') {
    updateTarget();
    timer += dt;
    if (timer >= DRAGON_TELEGRAPH_DURATION) {
      phase = 'active';
      timer = timer - DRAGON_TELEGRAPH_DURATION;
      phaseChanged = true;
      justStartedStream = true;
    }
  } else if (phase === 'active') {
    updateTarget();
    timer += dt;
    if (timer >= DRAGON_BREATH_DURATION) {
      phase = 'cooldown';
      timer = timer - DRAGON_BREATH_DURATION;
      phaseChanged = true;
    }
  } else if (phase === 'cooldown') {
    timer += dt;
    if (timer >= DRAGON_BREATH_COOLDOWN) {
      phase = 'idle';
      timer = 0;
      phaseChanged = true;
    }
  }

  agent.breathPhase = phase;
  agent.breathTimer = timer;

  return { phase, phaseChanged, justStartedStream };
}

/**
 * Computes jaw emissive intensity:
 * - telegraph: ramps smoothly from base (0.65) up to 2.5 over 0.45s
 * - active: holds intense 2.5
 * - cooldown: fades smoothly back down to base over first 0.45s
 * - idle: base
 */
export function computeJawEmissive(
  phase: DragonBreathPhase,
  timer: number,
  base = DRAGON_JAW_BASE_EMISSIVE,
  peak = DRAGON_JAW_PEAK_EMISSIVE
): number {
  if (phase === 'telegraph') {
    const t = clamp01(timer / DRAGON_TELEGRAPH_DURATION);
    const eased = t * t * (3 - 2 * t);
    return base + (peak - base) * eased;
  }
  if (phase === 'active') {
    return peak;
  }
  if (phase === 'cooldown') {
    const t = clamp01(timer / 0.45);
    return peak + (base - peak) * t;
  }
  return base;
}

/**
 * Computes cone beam distance and normalized unit direction from mouth socket to ground target.
 */
export function computeConeSpan(
  mx: number,
  my: number,
  mz: number,
  tx: number,
  ty: number,
  tz: number
): { dx: number; dy: number; dz: number; length: number } {
  const rx = tx - mx;
  const ry = ty - my;
  const rz = tz - mz;
  const rawLen = Math.hypot(rx, ry, rz);
  if (rawLen < 0.001) {
    return { dx: 0, dy: -1, dz: 0, length: 1.0 };
  }
  const length = Math.max(1.2, Math.min(24.0, rawLen));
  return {
    dx: rx / rawLen,
    dy: ry / rawLen,
    dz: rz / rawLen,
    length,
  };
}

/**
 * Computes normalized lifetime opacity and scale expansion factor for 0.6s fire/smoke sprites.
 */
export function computeSpriteLifecycle(
  age: number,
  lifetime = DRAGON_SPRITE_LIFETIME,
  startScale = 0.4,
  endScale = 1.9
): { alive: boolean; t: number; scale: number; alpha: number } {
  if (age < 0 || age >= lifetime) {
    return { alive: false, t: 1, scale: endScale, alpha: 0 };
  }
  const t = age / lifetime;
  const scale = startScale + (endScale - startScale) * Math.sqrt(t);
  // Quick fade-in over first 12% then smooth fade-out to 0 at 0.6s
  const fadeIn = clamp01(t / 0.12);
  const fadeOut = 1 - t * t;
  return {
    alive: true,
    t,
    scale,
    alpha: fadeIn * fadeOut,
  };
}
