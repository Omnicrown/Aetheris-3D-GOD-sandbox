import {
  BIOMES,
  BUILDINGS_MAP,
  BiomeId,
  CULTURE_TRADITIONS,
  GOVERNMENTS,
  GodPowerId,
  GovernmentType,
  KINGDOM_NAMES,
  PERSONALITIES,
  PROFESSIONS,
  RELIGION_DEITIES,
  SEASONS,
  SPECIES_MAP,
  SeasonId,
  SpeciesId,
  TECH_ERAS,
  WATER_LEVEL,
  WeatherId,
  WorldLawId,
  YEAR_DURATION_SEC,
} from './data';
import {
  WorldData,
  clamp,
  findSpawnSpot,
  mulberry32,
  sampleBiome,
  sampleHeight,
  sampleLava,
  sampleSlope,
} from './worldGen';
import {
  DRAGON_BREATH_RANGE,
  DragonBreathPhase,
  stepDragonBreathState,
} from './dragonBreath';

export type AIState =
  | 'wander'
  | 'seek_food'
  | 'flee'
  | 'hunt'
  | 'attack'
  | 'trade'
  | 'build'
  | 'rest'
  | 'dead';

export type LifeStage = 'Child' | 'Adult' | 'Elder';

export interface CreatureGenetics {
  strength: number;
  longevity: number;
  intellect: number;
  diseaseResist: number;
  climateTol: number;
}

export interface CreatureEntity {
  id: number;
  speciesId: SpeciesId;
  name: string;
  gender: 'Female' | 'Male' | 'Ageless';
  lifeStage: LifeStage;
  personality: string;
  profession: string;
  intelligence: number;
  genetics: CreatureGenetics;
  parents: [number, number] | null;
  childrenCount: number;
  gold: number;
  religion: string;
  memories: string[];
  kingdomId: number | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  age: number;
  maxAge: number;
  speed: number;
  state: AIState;
  stateTimer: number;
  reproCooldown: number;
  goalX: number;
  goalZ: number;
  targetId: number | null;
  targetBuildingId: number | null;
  attackCooldown: number;
  hitFlash: number;
  koTimer: number;
  infected: number; // 0..1 plague severity
  kills: number;
  meals: number;
  walkPhase: number;
  scaleVar: number;
  seed: number;
  blessed?: boolean;
  cursed?: boolean;
  mad?: boolean;
  favorite?: boolean;
  immortal?: boolean;
  breathPhase?: DragonBreathPhase;
  breathTimer?: number;
  breathTargetX?: number;
  breathTargetY?: number;
  breathTargetZ?: number;
}

export interface BuildingEntity {
  id: number;
  buildingId: string;
  name: string;
  kingdomId: number | null;
  speciesId: SpeciesId | null;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  wealth: number;
  residents: number;
  hitFlash: number;
  yaw: number;
  destroyed: boolean;
}

export interface KingdomResources {
  food: number;
  wood: number;
  stone: number;
  iron: number;
  gold: number;
}

export interface KingdomEntity {
  id: number;
  name: string;
  speciesId: SpeciesId;
  color: string;
  capitalBuildingId: number;
  wealth: number;
  foundedYear: number;
  wars: number[];
  allies: number[];
  tradePacts: number[];
  government: GovernmentType;
  techEra: number;
  knowledge: number;
  resources: KingdomResources;
  culture: string;
  deity: string;
  rulerId: number | null;
}

export interface FallenHeroRecord {
  name: string;
  speciesId: SpeciesId;
  kingdomId: number | null;
  x: number;
  z: number;
  kills: number;
  wasRuler: boolean;
  genetics: CreatureGenetics;
  personality: string;
  profession: string;
  intelligence: number;
  religion: string;
  gender: 'Female' | 'Male' | 'Ageless';
  deathYear: number;
}

export interface BlackHoleHazard {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface PlagueCloud {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface TornadoHazard {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  life: number;
  maxLife: number;
  wanderTimer: number;
}

export interface VolcanoHazard {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  eruptCooldown: number;
}

export interface AcidCloud {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface ChronicleEntry {
  id: number;
  year: number;
  text: string;
  color: string;
}

export interface WorldLaws {
  hunger: boolean;
  aging: boolean;
  diplomacy: boolean;
  rebellions: boolean;
}

export type SimEventType =
  | 'spawn'
  | 'attack'
  | 'death'
  | 'eat'
  | 'fire'
  | 'psionic'
  | 'build'
  | 'trade'
  | 'birth'
  | 'explosion'
  | 'lightning'
  | 'plague'
  | 'bless'
  | 'curse'
  | 'madness'
  | 'cure'
  | 'flora'
  | 'knowledge'
  | 'fertility'
  | 'immortality'
  | 'resurrect'
  | 'tech'
  | 'alliance'
  | 'eraser'
  | 'tornado'
  | 'volcano'
  | 'volcano_bomb'
  | 'acid'
  | 'nuke'
  | 'earthquake'
  | 'war'
  | 'peace';

export interface SimEvent {
  type: SimEventType;
  x: number;
  y: number;
  z: number;
  color: string;
  radius?: number;
}

export interface SimulationState {
  nextId: number;
  creatures: CreatureEntity[];
  buildings: BuildingEntity[];
  kingdoms: KingdomEntity[];
  fallenHeroes: FallenHeroRecord[];
  blackHoles: BlackHoleHazard[];
  plagueClouds: PlagueCloud[];
  tornadoes: TornadoHazard[];
  volcanoes: VolcanoHazard[];
  acidClouds: AcidCloud[];
  chronicle: ChronicleEntry[];
  laws: WorldLaws;
  waterOffset: number;
  floodTimer: number;
  simTime: number;
  year: number;
  season: SeasonId;
  lastQuarterIndex: number;
  diplomacyTimer: number;
  economyTimer: number;
  events: SimEvent[];
  maxRealms?: number;
  rng: () => number;
}

export const MAX_CREATURES = 240;
export const MAX_BUILDINGS = 65;

export function createSimulationState(seed = 4271): SimulationState {
  return {
    nextId: 1,
    creatures: [],
    buildings: [],
    kingdoms: [],
    fallenHeroes: [],
    blackHoles: [],
    plagueClouds: [],
    tornadoes: [],
    volcanoes: [],
    acidClouds: [],
    chronicle: [],
    laws: {
      hunger: true,
      aging: true,
      diplomacy: true,
      rebellions: true,
    },
    waterOffset: 0,
    floodTimer: 0,
    simTime: 0,
    year: 1,
    season: 'spring',
    lastQuarterIndex: 0,
    diplomacyTimer: 22,
    economyTimer: 4,
    events: [],
    rng: mulberry32(seed + 888),
  };
}

export function pushChronicle(sim: SimulationState, text: string, color = '#d8b26e'): void {
  sim.chronicle.unshift({
    id: sim.nextId++,
    year: sim.year,
    text,
    color,
  });
  if (sim.chronicle.length > 40) sim.chronicle.length = 40;
}

export function setSeason(sim: SimulationState, season: SeasonId): void {
  sim.season = season;
}

export function computeLifeStage(age: number, maxAge: number): LifeStage {
  if (age < Math.min(8, maxAge * 0.16)) return 'Child';
  if (age >= maxAge * 0.72) return 'Elder';
  return 'Adult';
}

export function recordMemory(c: CreatureEntity, memory: string): void {
  if (c.memories[0] === memory) return;
  c.memories.unshift(memory);
  if (c.memories.length > 6) c.memories.length = 6;
}

function randomGenetics(rng: () => number): CreatureGenetics {
  const g = () => Number((0.82 + rng() * 0.36).toFixed(2));
  return {
    strength: g(),
    longevity: g(),
    intellect: g(),
    diseaseResist: g(),
    climateTol: g(),
  };
}

function inheritGenetics(a: CreatureEntity, b: CreatureEntity, rng: () => number): CreatureGenetics {
  const mix = (va: number, vb: number) =>
    Number(clamp((va + vb) * 0.5 + (rng() - 0.5) * 0.14, 0.65, 1.5).toFixed(2));
  return {
    strength: mix(a.genetics.strength, b.genetics.strength),
    longevity: mix(a.genetics.longevity, b.genetics.longevity),
    intellect: mix(a.genetics.intellect, b.genetics.intellect),
    diseaseResist: mix(a.genetics.diseaseResist, b.genetics.diseaseResist),
    climateTol: mix(a.genetics.climateTol, b.genetics.climateTol),
  };
}

function recordFallenHero(sim: SimulationState, c: CreatureEntity): void {
  const isRuler = sim.kingdoms.some((k) => k.rulerId === c.id);
  if (!isRuler && !c.favorite && !c.immortal && c.kills < 2 && c.age < 15) return;
  sim.fallenHeroes.unshift({
    name: c.name,
    speciesId: c.speciesId,
    kingdomId: c.kingdomId,
    x: c.x,
    z: c.z,
    kills: c.kills,
    wasRuler: isRuler,
    genetics: { ...c.genetics },
    personality: c.personality,
    profession: c.profession,
    intelligence: c.intelligence,
    religion: c.religion,
    gender: c.gender,
    deathYear: sim.year,
  });
  if (sim.fallenHeroes.length > 40) sim.fallenHeroes.length = 40;
  if (isRuler) {
    const k = sim.kingdoms.find((kk) => kk.rulerId === c.id);
    if (k) {
      k.rulerId = null;
      pushChronicle(sim, `Ruler ${c.name} of ${k.name} passed into legend.`, '#c7d0da');
    }
  }
}

export function declareWar(sim: SimulationState, kIdA: number, kIdB: number): boolean {
  if (kIdA === kIdB) return false;
  const a = sim.kingdoms.find((k) => k.id === kIdA);
  const b = sim.kingdoms.find((k) => k.id === kIdB);
  if (!a || !b) return false;
  if (a.wars.includes(kIdB)) return false;
  a.wars.push(kIdB);
  if (!b.wars.includes(kIdA)) b.wars.push(kIdA);
  a.allies = a.allies.filter((id) => id !== kIdB);
  b.allies = b.allies.filter((id) => id !== kIdA);
  a.tradePacts = a.tradePacts.filter((id) => id !== kIdB);
  b.tradePacts = b.tradePacts.filter((id) => id !== kIdA);
  pushChronicle(sim, `${a.name} declared war on ${b.name}!`, '#f07167');
  const cap = sim.buildings.find((bd) => bd.id === a.capitalBuildingId);
  sim.events.push({ type: 'war', x: cap?.x ?? 0, y: (cap?.y ?? 2) + 3, z: cap?.z ?? 0, color: '#f07167' });
  return true;
}

export function makePeace(sim: SimulationState, kIdA: number, kIdB: number): boolean {
  const a = sim.kingdoms.find((k) => k.id === kIdA);
  const b = sim.kingdoms.find((k) => k.id === kIdB);
  if (!a || !b) return false;
  const hadWar = a.wars.includes(kIdB) || b.wars.includes(kIdA);
  if (!hadWar) return false;
  a.wars = a.wars.filter((id) => id !== kIdB);
  b.wars = b.wars.filter((id) => id !== kIdA);
  pushChronicle(sim, `${a.name} and ${b.name} made peace.`, '#59e0a6');
  const cap = sim.buildings.find((bd) => bd.id === a.capitalBuildingId);
  sim.events.push({ type: 'peace', x: cap?.x ?? 0, y: (cap?.y ?? 2) + 3, z: cap?.z ?? 0, color: '#59e0a6' });
  return true;
}

export function makeAlliance(sim: SimulationState, kIdA: number, kIdB: number): boolean {
  if (kIdA === kIdB) return false;
  const a = sim.kingdoms.find((k) => k.id === kIdA);
  const b = sim.kingdoms.find((k) => k.id === kIdB);
  if (!a || !b) return false;
  if (a.allies.includes(kIdB)) return false;
  a.wars = a.wars.filter((id) => id !== kIdB);
  b.wars = b.wars.filter((id) => id !== kIdA);
  a.allies.push(kIdB);
  if (!b.allies.includes(kIdA)) b.allies.push(kIdA);
  if (!a.tradePacts.includes(kIdB)) a.tradePacts.push(kIdB);
  if (!b.tradePacts.includes(kIdA)) b.tradePacts.push(kIdA);
  pushChronicle(sim, `${a.name} and ${b.name} forged a Grand Alliance!`, '#5ec7f5');
  const cap = sim.buildings.find((bd) => bd.id === a.capitalBuildingId);
  sim.events.push({ type: 'alliance', x: cap?.x ?? 0, y: (cap?.y ?? 2) + 3, z: cap?.z ?? 0, color: '#5ec7f5' });
  return true;
}

export function signTradePact(sim: SimulationState, kIdA: number, kIdB: number): boolean {
  if (kIdA === kIdB) return false;
  const a = sim.kingdoms.find((k) => k.id === kIdA);
  const b = sim.kingdoms.find((k) => k.id === kIdB);
  if (!a || !b || a.wars.includes(kIdB)) return false;
  if (a.tradePacts.includes(kIdB)) return false;
  a.tradePacts.push(kIdB);
  if (!b.tradePacts.includes(kIdA)) b.tradePacts.push(kIdA);
  pushChronicle(sim, `${a.name} and ${b.name} signed a Trade Pact.`, '#ffd86b');
  return true;
}

export function areKingdomsAtWar(sim: SimulationState, idA: number | null, idB: number | null): boolean {
  if (idA === null || idB === null || idA === idB) return false;
  const a = sim.kingdoms.find((k) => k.id === idA);
  return !!a && a.wars.includes(idB);
}

export function toggleWorldLaw(sim: SimulationState, lawId: WorldLawId): boolean {
  sim.laws[lawId] = !sim.laws[lawId];
  return sim.laws[lawId];
}

export function createCreature(
  sim: SimulationState,
  speciesId: SpeciesId,
  x: number,
  z: number,
  world: WorldData,
  emitEvent = true,
  kingdomId: number | null = null,
  startingAge?: number,
  geneticsOverride?: CreatureGenetics,
  parents: [number, number] | null = null
): CreatureEntity | null {
  if (sim.creatures.length >= MAX_CREATURES) return null;
  const def = SPECIES_MAP[speciesId];
  if (!def) return null;
  const groundY = sampleHeight(world, x, z);
  const y = def.flying
    ? Math.max(WATER_LEVEL + def.flightHeight, groundY + def.flightHeight * 0.85)
    : Math.max(WATER_LEVEL + 0.05, groundY);
  const pool = def.namePool.length > 0 ? def.namePool : [def.name];
  const name =
    pool[Math.floor(sim.rng() * pool.length)] +
    (sim.rng() > 0.6 ? ` ${Math.floor(sim.rng() * 9) + 1}` : '');
  const yaw = sim.rng() * Math.PI * 2;
  const genetics = geneticsOverride ?? randomGenetics(sim.rng);
  const age = startingAge !== undefined ? startingAge : 8 + Math.floor(sim.rng() * 14);
  const maxAge = Math.round(def.maxAge * genetics.longevity);
  const maxHp = Math.round(def.maxHp * (0.85 + genetics.strength * 0.15));
  const gender: CreatureEntity['gender'] =
    speciesId === 'robot' || speciesId === 'alien'
      ? sim.rng() > 0.45
        ? 'Ageless'
        : sim.rng() > 0.5
        ? 'Female'
        : 'Male'
      : sim.rng() > 0.5
      ? 'Female'
      : 'Male';
  const kingdom = kingdomId !== null ? sim.kingdoms.find((k) => k.id === kingdomId) : null;
  const profession = def.canBuild
    ? PROFESSIONS[Math.floor(sim.rng() * PROFESSIONS.length)]
    : def.temperament === 'predator'
    ? 'Hunter'
    : 'Forager';
  const personality = PERSONALITIES[Math.floor(sim.rng() * PERSONALITIES.length)];
  const intelligence = Math.round((def.canBuild ? 88 : 42) * genetics.intellect + sim.rng() * 18);
  const religion = kingdom?.deity ?? RELIGION_DEITIES[Math.floor(sim.rng() * RELIGION_DEITIES.length)];

  const entity: CreatureEntity = {
    id: sim.nextId++,
    speciesId,
    name,
    gender,
    lifeStage: computeLifeStage(age, maxAge),
    personality,
    profession,
    intelligence,
    genetics,
    parents,
    childrenCount: 0,
    gold: def.canBuild ? Math.floor(sim.rng() * 12) : 0,
    religion,
    memories: [
      parents ? `Born in Year ${sim.year}` : `Awakened in Year ${sim.year}`,
      kingdom ? `Pledged to ${kingdom.name}` : 'Wandered the wilds',
    ],
    kingdomId,
    x,
    y,
    z,
    vx: 0,
    vz: 0,
    yaw,
    hp: maxHp,
    maxHp,
    hunger: 78 + sim.rng() * 22,
    maxHunger: 100,
    age,
    maxAge,
    speed: def.speed * (0.9 + sim.rng() * 0.2),
    state: 'wander',
    stateTimer: 1.5 + sim.rng() * 3.0,
    reproCooldown: 14 + sim.rng() * 14,
    goalX: x + Math.cos(yaw) * 10,
    goalZ: z + Math.sin(yaw) * 10,
    targetId: null,
    targetBuildingId: null,
    attackCooldown: 0,
    hitFlash: 0,
    koTimer: 0,
    infected: 0,
    kills: 0,
    meals: 0,
    walkPhase: sim.rng() * Math.PI * 2,
    scaleVar: age < 6 ? 0.65 : 0.9 + sim.rng() * 0.22,
    seed: Math.floor(sim.rng() * 100000),
    breathPhase: def.abilities.includes('fire_breath') ? 'idle' : undefined,
    breathTimer: def.abilities.includes('fire_breath') ? 0 : undefined,
  };
  sim.creatures.push(entity);
  if (kingdom && kingdom.rulerId === null && def.canBuild) {
    kingdom.rulerId = entity.id;
  }
  if (emitEvent) {
    sim.events.push({
      type: startingAge === 0 ? 'birth' : 'spawn',
      x: entity.x,
      y: entity.y + 0.6,
      z: entity.z,
      color: def.colors.accent,
    });
  }
  return entity;
}

export function createBuilding(
  sim: SimulationState,
  buildingId: string,
  x: number,
  z: number,
  world: WorldData,
  speciesId: SpeciesId | null = null,
  kingdomId: number | null = null,
  emitEvent = true,
  forceNewKingdom = false
): BuildingEntity | null {
  if (sim.buildings.length >= MAX_BUILDINGS) return null;
  const def = BUILDINGS_MAP[buildingId];
  if (!def) return null;
  const y = Math.max(WATER_LEVEL + 0.1, sampleHeight(world, x, z));
  let resolvedKingdomId = kingdomId;

  if (resolvedKingdomId === null && speciesId) {
    const existingK = forceNewKingdom ? undefined : sim.kingdoms.find((k) => k.speciesId === speciesId);
    if (existingK) {
      resolvedKingdomId = existingK.id;
    } else {
      const kIdx = sim.kingdoms.length;
      const kName = KINGDOM_NAMES[kIdx % KINGDOM_NAMES.length];
      const spDef = SPECIES_MAP[speciesId];
      const govIdx = speciesId === 'orc' || speciesId === 'goblin' ? 0 : speciesId === 'robot' ? 4 : forceNewKingdom ? (kIdx % GOVERNMENTS.length) : 1;
      const hue = (kIdx * 137.508 + 25) % 360;
      const k: KingdomEntity = {
        id: sim.nextId++,
        name: kName,
        speciesId,
        color: forceNewKingdom
          ? `hsl(${Math.round(hue)}, 64%, 56%)`
          : spDef?.colors.swatch ?? def.colors.accent,
        capitalBuildingId: 0,
        wealth: 30,
        foundedYear: sim.year,
        wars: [],
        allies: [],
        tradePacts: [],
        government: GOVERNMENTS[govIdx],
        techEra: speciesId === 'robot' ? 7 : speciesId === 'alien' ? 9 : 1,
        knowledge: speciesId === 'robot' ? 780 : speciesId === 'alien' ? 1320 : 45,
        resources: { food: 45, wood: 35, stone: 25, iron: 12, gold: 30 },
        culture: CULTURE_TRADITIONS[kIdx % CULTURE_TRADITIONS.length],
        deity: RELIGION_DEITIES[kIdx % RELIGION_DEITIES.length],
        rulerId: null,
      };
      sim.kingdoms.push(k);
      resolvedKingdomId = k.id;
      pushChronicle(sim, `${kName} (${k.government}) was founded!`, k.color);
    }
  }

  const b: BuildingEntity = {
    id: sim.nextId++,
    buildingId,
    name: `${def.name} #${sim.buildings.length + 1}`,
    kingdomId: resolvedKingdomId,
    speciesId,
    x,
    y,
    z,
    hp: def.maxHp,
    maxHp: def.maxHp,
    wealth: 18,
    residents: 0,
    hitFlash: 0,
    yaw: sim.rng() * Math.PI * 2,
    destroyed: false,
  };
  sim.buildings.push(b);

  if (resolvedKingdomId !== null) {
    const k = sim.kingdoms.find((kk) => kk.id === resolvedKingdomId);
    if (k && k.capitalBuildingId === 0) k.capitalBuildingId = b.id;
  }

  if (emitEvent) {
    sim.events.push({
      type: 'build',
      x: b.x,
      y: b.y + 1.5,
      z: b.z,
      color: def.colors.accent,
    });
  }
  return b;
}

export function triggerFlood(sim: SimulationState, duration = 18): void {
  sim.floodTimer = Math.max(sim.floodTimer, duration);
}

export function spawnBlackHole(sim: SimulationState, x: number, z: number, world: WorldData): BlackHoleHazard {
  const y = Math.max(WATER_LEVEL + 4.5, sampleHeight(world, x, z) + 5.2);
  const bh: BlackHoleHazard = {
    id: sim.nextId++,
    x,
    y,
    z,
    radius: 26,
    life: 0,
    maxLife: 11,
  };
  sim.blackHoles.push(bh);
  return bh;
}

export function spawnPlagueCloud(sim: SimulationState, x: number, z: number, world: WorldData): PlagueCloud {
  const y = Math.max(WATER_LEVEL + 1.2, sampleHeight(world, x, z) + 1.2);
  const cloud: PlagueCloud = {
    id: sim.nextId++,
    x,
    y,
    z,
    radius: 15,
    life: 0,
    maxLife: 14,
  };
  sim.plagueClouds.push(cloud);
  for (const c of sim.creatures) {
    if (c.state !== 'dead' && Math.hypot(c.x - x, c.z - z) < cloud.radius) {
      if (sim.rng() > (c.genetics.diseaseResist - 0.8) * 0.6) {
        c.infected = Math.max(c.infected, 0.35);
        recordMemory(c, 'Contracted the great plague');
      }
    }
  }
  sim.events.push({ type: 'plague', x, y, z, color: '#6ee067', radius: cloud.radius });
  pushChronicle(sim, `A plague cloud drifted over the realm!`, '#6ee067');
  return cloud;
}

export function spawnTornado(sim: SimulationState, x: number, z: number, world: WorldData): TornadoHazard {
  const y = Math.max(WATER_LEVEL, sampleHeight(world, x, z));
  const angle = sim.rng() * Math.PI * 2;
  const tornado: TornadoHazard = {
    id: sim.nextId++,
    x,
    y,
    z,
    vx: Math.cos(angle) * 5.2,
    vz: Math.sin(angle) * 5.2,
    radius: 11,
    life: 0,
    maxLife: 18,
    wanderTimer: 2.2,
  };
  sim.tornadoes.push(tornado);
  sim.events.push({ type: 'tornado', x, y, z, color: '#c4d8e8', radius: tornado.radius });
  pushChronicle(sim, 'A massive tornado tore across the land!', '#b6c9d9');
  return tornado;
}

export function spawnVolcano(sim: SimulationState, x: number, z: number, world: WorldData): VolcanoHazard {
  const y = Math.max(WATER_LEVEL + 0.5, sampleHeight(world, x, z));
  const volcano: VolcanoHazard = {
    id: sim.nextId++,
    x,
    y,
    z,
    radius: 14,
    life: 0,
    maxLife: 55,
    eruptCooldown: 1.8,
  };
  sim.volcanoes.push(volcano);
  sim.events.push({ type: 'volcano', x, y, z, color: '#ff5d2e', radius: volcano.radius });
  pushChronicle(sim, 'A volcano erupted from the earth!', '#e84323');
  return volcano;
}

export function spawnAcidCloud(sim: SimulationState, x: number, z: number, world: WorldData): AcidCloud {
  const y = Math.max(WATER_LEVEL + 1.5, sampleHeight(world, x, z) + 1.5);
  const cloud: AcidCloud = {
    id: sim.nextId++,
    x,
    y,
    z,
    radius: 16,
    life: 0,
    maxLife: 14,
  };
  sim.acidClouds.push(cloud);
  sim.events.push({ type: 'acid', x, y, z, color: '#b8e84a', radius: cloud.radius });
  pushChronicle(sim, 'Acid rain began corroding the valley!', '#b8e84a');
  return cloud;
}

function advanceKingdomTechIfReady(sim: SimulationState, k: KingdomEntity): boolean {
  const nextIdx = k.techEra + 1;
  if (nextIdx >= TECH_ERAS.length) return false;
  const nextEra = TECH_ERAS[nextIdx];
  if (k.knowledge >= nextEra.knowledgeReq) {
    k.techEra = nextIdx;
    pushChronicle(sim, `${k.name} entered the ${nextEra.name}!`, '#5ec7f5');
    const cap = sim.buildings.find((b) => b.id === k.capitalBuildingId);
    sim.events.push({
      type: 'tech',
      x: cap?.x ?? 0,
      y: (cap?.y ?? 2) + 3,
      z: cap?.z ?? 0,
      color: '#5ec7f5',
      radius: 10,
    });
    return true;
  }
  return false;
}

export function applyGodPower(
  sim: SimulationState,
  world: WorldData,
  power: GodPowerId,
  x: number,
  z: number,
  radius: number
): number {
  const y = Math.max(WATER_LEVEL + 0.5, sampleHeight(world, x, z));
  let affected = 0;

  if (power === 'bless') {
    for (const c of sim.creatures) {
      if (c.state === 'dead' || Math.hypot(c.x - x, c.z - z) > radius) continue;
      if (!c.blessed) {
        c.blessed = true;
        c.maxHp = Math.round(c.maxHp * 1.25);
        c.speed *= 1.15;
      }
      c.cursed = false;
      c.infected = 0;
      c.hp = c.maxHp;
      c.hunger = c.maxHunger;
      recordMemory(c, 'Touched by divine blessing');
      affected++;
    }
    sim.events.push({ type: 'bless', x, y, z, color: '#ffd86b', radius });
    if (affected > 0) pushChronicle(sim, `Blessed ${affected} creature${affected === 1 ? '' : 's'} with radiant vigor.`, '#ffd86b');
  } else if (power === 'curse') {
    for (const c of sim.creatures) {
      if (c.state === 'dead' || Math.hypot(c.x - x, c.z - z) > radius) continue;
      if (!c.cursed) {
        c.cursed = true;
        c.speed *= 0.8;
      }
      c.blessed = false;
      c.hp = Math.max(1, Math.min(c.hp, c.maxHp * 0.72));
      recordMemory(c, 'Marked by a dark curse');
      affected++;
    }
    sim.events.push({ type: 'curse', x, y, z, color: '#9e63d6', radius });
    if (affected > 0) pushChronicle(sim, `A dark curse fell upon ${affected} soul${affected === 1 ? '' : 's'}.`, '#9e63d6');
  } else if (power === 'madness') {
    for (const c of sim.creatures) {
      if (c.state === 'dead' || Math.hypot(c.x - x, c.z - z) > radius) continue;
      c.mad = true;
      c.hitFlash = 0.22;
      recordMemory(c, 'Seized by divine madness');
      affected++;
    }
    sim.events.push({ type: 'madness', x, y, z, color: '#e84b5a', radius });
    if (affected > 0) pushChronicle(sim, `Madness seized ${affected} creature${affected === 1 ? '' : 's'}!`, '#e84b5a');
  } else if (power === 'cure') {
    for (const c of sim.creatures) {
      if (c.state === 'dead' || Math.hypot(c.x - x, c.z - z) > radius) continue;
      c.infected = 0;
      c.mad = false;
      c.cursed = false;
      c.hp = c.maxHp;
      c.hunger = c.maxHunger;
      affected++;
    }
    sim.plagueClouds = sim.plagueClouds.filter((pc) => Math.hypot(pc.x - x, pc.z - z) > radius + 6);
    sim.acidClouds = sim.acidClouds.filter((ac) => Math.hypot(ac.x - x, ac.z - z) > radius + 6);
    sim.events.push({ type: 'cure', x, y, z, color: '#59e0a6', radius });
  } else if (power === 'flora') {
    sim.events.push({ type: 'flora', x, y, z, color: '#67b854', radius });
    affected = 1;
  } else if (power === 'knowledge') {
    const boostedKingdoms = new Set<number>();
    for (const c of sim.creatures) {
      if (c.state === 'dead' || Math.hypot(c.x - x, c.z - z) > radius) continue;
      c.intelligence += 16;
      c.profession = 'Scholar';
      recordMemory(c, 'Inspired by divine wisdom');
      if (c.kingdomId !== null) boostedKingdoms.add(c.kingdomId);
      affected++;
    }
    for (const b of sim.buildings) {
      if (!b.destroyed && b.kingdomId !== null && Math.hypot(b.x - x, b.z - z) <= radius + 6) {
        boostedKingdoms.add(b.kingdomId);
      }
    }
    for (const kId of boostedKingdoms) {
      const k = sim.kingdoms.find((kk) => kk.id === kId);
      if (k) {
        k.knowledge += 110;
        advanceKingdomTechIfReady(sim, k);
      }
    }
    sim.events.push({ type: 'knowledge', x, y, z, color: '#5ec7f5', radius });
    if (affected > 0 || boostedKingdoms.size > 0) {
      pushChronicle(sim, `Divine inspiration surged through nearby scholars!`, '#5ec7f5');
    }
  } else if (power === 'fertility') {
    const fertileCreatures: CreatureEntity[] = [];
    for (const c of sim.creatures) {
      if (c.state === 'dead' || Math.hypot(c.x - x, c.z - z) > radius) continue;
      c.hunger = c.maxHunger;
      c.hp = c.maxHp;
      c.reproCooldown = 0;
      fertileCreatures.push(c);
      affected++;
    }
    for (const b of sim.buildings) {
      if (!b.destroyed && b.kingdomId !== null && Math.hypot(b.x - x, b.z - z) <= radius + 6) {
        const k = sim.kingdoms.find((kk) => kk.id === b.kingdomId);
        if (k) k.resources.food += 35;
      }
    }
    // Spawn up to 2 offspring from healthy nearby creatures
    const spawnedLimit = Math.min(2, Math.floor(fertileCreatures.length / 2));
    for (let s = 0; s < spawnedLimit && sim.creatures.length < MAX_CREATURES; s++) {
      const p1 = fertileCreatures[s * 2];
      const p2 = fertileCreatures[s * 2 + 1];
      const child = createCreature(
        sim,
        p1.speciesId,
        p1.x + (sim.rng() - 0.5) * 2.5,
        p1.z + (sim.rng() - 0.5) * 2.5,
        world,
        true,
        p1.kingdomId,
        0,
        inheritGenetics(p1, p2, sim.rng),
        [p1.id, p2.id]
      );
      if (child) {
        p1.childrenCount++;
        p2.childrenCount++;
        affected++;
      }
    }
    sim.events.push({ type: 'fertility', x, y, z, color: '#f28eb6', radius });
    if (affected > 0) pushChronicle(sim, `Fertility blessed the lands with abundant harvests & births.`, '#f28eb6');
  } else if (power === 'immortality') {
    for (const c of sim.creatures) {
      if (c.state === 'dead' || Math.hypot(c.x - x, c.z - z) > radius) continue;
      c.immortal = true;
      c.blessed = true;
      c.hp = c.maxHp;
      recordMemory(c, 'Granted eternal immortality');
      affected++;
    }
    sim.events.push({ type: 'immortality', x, y, z, color: '#ffe89c', radius });
    if (affected > 0) pushChronicle(sim, `${affected} soul${affected === 1 ? '' : 's'} received ageless immortality.`, '#ffe89c');
  } else if (power === 'resurrect') {
    let revived = 0;
    for (let i = sim.fallenHeroes.length - 1; i >= 0 && revived < 4 && sim.creatures.length < MAX_CREATURES; i--) {
      const h = sim.fallenHeroes[i];
      if (Math.hypot(h.x - x, h.z - z) <= radius * 2.4 || sim.fallenHeroes.length <= 4) {
        sim.fallenHeroes.splice(i, 1);
        const rx = clamp(x + (sim.rng() - 0.5) * 4, -world.half * 0.72, world.half * 0.72);
        const rz = clamp(z + (sim.rng() - 0.5) * 4, -world.half * 0.72, world.half * 0.72);
        const cr = createCreature(sim, h.speciesId, rx, rz, world, true, h.kingdomId, 20, h.genetics);
        if (cr) {
          cr.name = h.name;
          cr.personality = h.personality;
          cr.profession = h.profession;
          cr.intelligence = h.intelligence;
          cr.religion = h.religion;
          cr.gender = h.gender;
          cr.kills = h.kills;
          cr.blessed = true;
          recordMemory(cr, `Resurrected in Year ${sim.year}`);
          revived++;
          affected++;
        }
      }
    }
    sim.events.push({ type: 'resurrect', x, y, z, color: '#a8f0d8', radius });
    if (revived > 0) pushChronicle(sim, `${revived} fallen hero${revived === 1 ? '' : 'es'} rose from the beyond!`, '#a8f0d8');
  } else if (power === 'eraser') {
    for (const c of sim.creatures) {
      if (c.state !== 'dead' && Math.hypot(c.x - x, c.z - z) <= radius) {
        c.hp = 0;
        c.state = 'dead';
        c.koTimer = 0.55;
        affected++;
      }
    }
    for (const b of sim.buildings) {
      if (!b.destroyed && Math.hypot(b.x - x, b.z - z) <= radius) {
        b.destroyed = true;
        affected++;
      }
    }
    sim.tornadoes = sim.tornadoes.filter((t) => Math.hypot(t.x - x, t.z - z) > radius + 4);
    sim.volcanoes = sim.volcanoes.filter((v) => Math.hypot(v.x - x, v.z - z) > radius + 5);
    sim.blackHoles = sim.blackHoles.filter((bh) => Math.hypot(bh.x - x, bh.z - z) > radius + 5);
    sim.plagueClouds = sim.plagueClouds.filter((pc) => Math.hypot(pc.x - x, pc.z - z) > radius + 5);
    sim.acidClouds = sim.acidClouds.filter((ac) => Math.hypot(ac.x - x, ac.z - z) > radius + 5);
    sim.events.push({ type: 'eraser', x, y, z, color: '#f07167', radius });
  }

  return affected;
}

export function applyDisasterDamage(
  sim: SimulationState,
  x: number,
  z: number,
  radius: number,
  damage: number,
  type: 'explosion' | 'lightning',
  color: string
): void {
  sim.events.push({ type, x, y: 1.5, z, color, radius });
  for (const c of sim.creatures) {
    if (c.state === 'dead') continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d <= radius) {
      const falloff = 1 - (d / radius) * 0.65;
      c.hp -= damage * falloff;
      c.hitFlash = 0.25;
      const kx = c.x - x;
      const kz = c.z - z;
      const kl = Math.hypot(kx, kz) || 1;
      c.vx += (kx / kl) * 10 * falloff;
      c.vz += (kz / kl) * 10 * falloff;
      if (c.hp <= 0) {
        c.hp = 0;
        c.state = 'dead';
        c.koTimer = 0;
        recordFallenHero(sim, c);
      }
    }
  }
  for (const b of sim.buildings) {
    if (b.destroyed) continue;
    const d = Math.hypot(b.x - x, b.z - z);
    if (d <= radius * 1.1) {
      b.hp -= damage * 1.4;
      b.hitFlash = 0.25;
      if (b.hp <= 0) {
        b.hp = 0;
        b.destroyed = true;
      }
    }
  }
}

export function populateInitialWorld(
  sim: SimulationState,
  world: WorldData,
  maxRealmsOverride?: number,
  options?: { startBlank?: boolean }
): void {
  const worldMaxRealms = world.maxRealms ?? 6;
  const realmCap = options?.startBlank
    ? 0
    : Math.max(0, Math.min(worldMaxRealms, maxRealmsOverride ?? worldMaxRealms));
  sim.maxRealms = worldMaxRealms;
  if (options?.startBlank || realmCap <= 0) {
    pushChronicle(sim, 'A pristine blank world awaits your sculpting hand.', '#e9c46a');
    return;
  }
  const findSpacedSpot = (
    prefs: BiomeId[],
    minGapNorm = 0.24
  ): { x: number; z: number; y: number } => {
    const minGap = world.half * minGapNorm;
    let best = findSpawnSpot(world, prefs, sim.rng);
    let bestClear = 0;
    for (let attempt = 0; attempt < 18; attempt++) {
      const candidate = findSpawnSpot(world, prefs, sim.rng);
      let minD = Infinity;
      for (const b of sim.buildings) {
        const d = Math.hypot(candidate.x - b.x, candidate.z - b.z);
        if (d < minD) minD = d;
      }
      if (sim.buildings.length === 0 || minD >= minGap) return candidate;
      if (minD > bestClear) {
        bestClear = minD;
        best = candidate;
      }
    }
    return best;
  };

  // Core archetypes spawned in priority order up to realmCap
  const archetypes: Array<{
    species: SpeciesId;
    building: string;
    extraVillage?: boolean;
    prefs: BiomeId[];
    popCount: number;
    popRadius: number;
  }> = [
    { species: 'human', building: 'city', extraVillage: true, prefs: ['plains', 'beach'], popCount: 8, popRadius: 11 },
    { species: 'elf', building: 'magic_tower', prefs: ['forest', 'rainforest'], popCount: 7, popRadius: 11 },
    { species: 'dwarf', building: 'castle', prefs: ['highland', 'tundra', 'plains'], popCount: 5, popRadius: 10 },
    { species: 'orc', building: 'castle', prefs: ['highland', 'desert', 'savannah'], popCount: 6, popRadius: 11 },
    { species: 'goblin', building: 'village', prefs: ['swamp', 'mushroom', 'forest'], popCount: 5, popRadius: 10 },
    { species: 'robot', building: 'spaceship', prefs: ['desert', 'plains', 'volcanic'], popCount: 5, popRadius: 10 },
  ];

  for (const arch of archetypes) {
    if (sim.kingdoms.length >= realmCap) break;
    const spot = findSpacedSpot(arch.prefs, realmCap >= 10 ? 0.2 : 0.24);
    const primary = createBuilding(sim, arch.building, spot.x, spot.z, world, arch.species, null, false);
    const kId = primary?.kingdomId ?? null;
    let secondarySpot = spot;
    if (arch.extraVillage) {
      secondarySpot = findSpacedSpot(['plains', 'sakura'], 0.16);
      createBuilding(sim, 'village', secondarySpot.x, secondarySpot.z, world, arch.species, kId, false);
    }
    for (let i = 0; i < arch.popCount; i++) {
      const anchor = arch.extraVillage && i >= 4 ? secondarySpot : spot;
      const s = findSpawnSpot(world, arch.prefs, sim.rng, { x: anchor.x, z: anchor.z, radius: arch.popRadius });
      createCreature(sim, arch.species, s.x, s.z, world, false, kId);
    }
  }

  // Spawn additional frontier kingdoms cleanly across Large..Titanic worlds up to realmCap
  const frontierPool: Array<{ species: SpeciesId; building: string; prefs: BiomeId[]; popCount: number }> = [
    { species: 'human', building: 'castle', prefs: ['plains', 'sakura', 'beach'], popCount: 4 },
    { species: 'elf', building: 'village', prefs: ['forest', 'sakura', 'rainforest'], popCount: 4 },
    { species: 'dwarf', building: 'castle', prefs: ['highland', 'tundra'], popCount: 4 },
    { species: 'orc', building: 'village', prefs: ['desert', 'savannah', 'highland'], popCount: 4 },
    { species: 'goblin', building: 'village', prefs: ['swamp', 'mushroom', 'forest'], popCount: 4 },
    { species: 'robot', building: 'spaceship', prefs: ['desert', 'highland', 'volcanic'], popCount: 4 },
    { species: 'alien', building: 'magic_tower', prefs: ['beach', 'snow', 'mushroom'], popCount: 4 },
    { species: 'human', building: 'village', prefs: ['plains', 'forest', 'savannah'], popCount: 4 },
  ];
  let frontierIdx = 0;
  while (sim.kingdoms.length < realmCap && frontierIdx < frontierPool.length) {
    const f = frontierPool[frontierIdx++];
    const spot = findSpacedSpot(f.prefs, 0.22);
    const b = createBuilding(sim, f.building, spot.x, spot.z, world, f.species, null, false, true);
    const kId = b?.kingdomId ?? null;
    for (let i = 0; i < f.popCount; i++) {
      const s = findSpawnSpot(world, f.prefs, sim.rng, { x: spot.x, z: spot.z, radius: 10 });
      createCreature(sim, f.species, s.x, s.z, world, false, kId);
    }
  }

  // Aliens
  const alienSpot = findSpawnSpot(world, ['beach', 'desert', 'snow'], sim.rng);
  for (let i = 0; i < 4; i++) {
    const s = findSpawnSpot(world, ['beach', 'desert', 'snow'], sim.rng, { x: alienSpot.x, z: alienSpot.z, radius: 10 });
    createCreature(sim, 'alien', s.x, s.z, world, false);
  }

  // Wildlife: Stags, Wolves, Bears, Dragons
  const animalSpot = findSpawnSpot(world, ['plains', 'forest', 'savannah'], sim.rng);
  for (let i = 0; i < 10; i++) {
    const s = findSpawnSpot(world, ['plains', 'forest', 'savannah'], sim.rng, { x: animalSpot.x, z: animalSpot.z, radius: 18 });
    createCreature(sim, 'animal', s.x, s.z, world, false);
  }

  const wolfSpot = findSpawnSpot(world, ['forest', 'tundra'], sim.rng);
  for (let i = 0; i < 4; i++) {
    const s = findSpawnSpot(world, ['forest', 'tundra', 'plains'], sim.rng, { x: wolfSpot.x, z: wolfSpot.z, radius: 14 });
    createCreature(sim, 'wolf', s.x, s.z, world, false);
  }

  const bearSpot = findSpawnSpot(world, ['forest', 'highland'], sim.rng);
  for (let i = 0; i < 3; i++) {
    const s = findSpawnSpot(world, ['forest', 'highland', 'tundra'], sim.rng, { x: bearSpot.x, z: bearSpot.z, radius: 15 });
    createCreature(sim, 'bear', s.x, s.z, world, false);
  }

  const dragonSpot = findSpawnSpot(world, ['highland', 'snow', 'volcanic'], sim.rng);
  for (let i = 0; i < 2; i++) {
    const s = findSpawnSpot(world, ['highland', 'snow', 'volcanic'], sim.rng, { x: dragonSpot.x, z: dragonSpot.z, radius: 22 });
    createCreature(sim, 'dragon', s.x, s.z, world, false);
  }
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function pickWanderGoal(c: CreatureEntity, world: WorldData, rng: () => number): { x: number; z: number } {
  const def = SPECIES_MAP[c.speciesId];
  const maxCoord = world.half * 0.72;
  for (let i = 0; i < 16; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = def.flying ? 18 + rng() * 24 : 7 + rng() * 15;
    const tx = clamp(c.x + Math.cos(angle) * dist, -maxCoord, maxCoord);
    const tz = clamp(c.z + Math.sin(angle) * dist, -maxCoord, maxCoord);
    if (def.flying) return { x: tx, z: tz };
    const h = sampleHeight(world, tx, tz);
    if (h > WATER_LEVEL + 0.35 && sampleLava(world, tx, tz) < 0.35 && sampleSlope(world, tx, tz) < 0.85) {
      return { x: tx, z: tz };
    }
  }
  return { x: c.x * 0.5, z: c.z * 0.5 };
}

function findFertileSpot(c: CreatureEntity, world: WorldData, rng: () => number): { x: number; z: number } {
  const maxCoord = world.half * 0.72;
  let best = { x: c.x, z: c.z, score: -1 };
  for (let i = 0; i < 18; i++) {
    const a = rng() * Math.PI * 2;
    const d = 3 + rng() * 20;
    const tx = clamp(c.x + Math.cos(a) * d, -maxCoord, maxCoord);
    const tz = clamp(c.z + Math.sin(a) * d, -maxCoord, maxCoord);
    const h = sampleHeight(world, tx, tz);
    if (h < WATER_LEVEL + 0.3 || sampleLava(world, tx, tz) > 0.35) continue;
    const b = sampleBiome(world, tx, tz);
    const score = BIOMES[b].fertility - d * 0.012;
    if (score > best.score) {
      best = { x: tx, z: tz, score };
    }
  }
  return { x: best.x, z: best.z };
}

export function stepSimulation(
  sim: SimulationState,
  world: WorldData,
  simDt: number,
  realDt: number,
  weather: WeatherId = 'clear',
  possessedId: number | null = null
): void {
  // Real-time decay of hit flashes & KO transitions
  for (let i = sim.creatures.length - 1; i >= 0; i--) {
    const c = sim.creatures[i];
    if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - realDt);
    if (c.state === 'dead') {
      c.koTimer += Math.max(realDt, simDt * 0.25);
      if (c.koTimer >= 0.65) sim.creatures.splice(i, 1);
    }
  }
  for (let i = sim.buildings.length - 1; i >= 0; i--) {
    const b = sim.buildings[i];
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - realDt);
    if (b.destroyed) sim.buildings.splice(i, 1);
  }

  // Smooth global flood surge level
  if (sim.floodTimer > 0) {
    sim.floodTimer = Math.max(0, sim.floodTimer - Math.max(realDt, simDt * 0.2));
    sim.waterOffset += (4.8 - sim.waterOffset) * (1 - Math.exp(-0.9 * realDt));
  } else if (sim.waterOffset > 0.01) {
    sim.waterOffset *= Math.exp(-0.6 * realDt);
    if (sim.waterOffset < 0.02) sim.waterOffset = 0;
  }

  if (simDt <= 0) return;

  sim.simTime += simDt;
  sim.year = 1 + Math.floor(sim.simTime / YEAR_DURATION_SEC);

  const quarterIndex = Math.floor(sim.simTime / (YEAR_DURATION_SEC * 0.25));
  if (quarterIndex > sim.lastQuarterIndex) {
    sim.lastQuarterIndex = quarterIndex;
    const sIdx = SEASONS.findIndex((s) => s.id === sim.season);
    sim.season = SEASONS[(sIdx + 1) % SEASONS.length].id;
  }

  const effectiveWater = WATER_LEVEL + sim.waterOffset;
  const maxCoord = world.half * 0.78;
  const yearDelta = simDt / YEAR_DURATION_SEC;
  const seasonHungerMult =
    weather === 'drought' ? 1.25 : sim.season === 'winter' ? 1.15 : sim.season === 'spring' ? 0.9 : 1.0;

  // Update hazards: Black Holes
  for (let i = sim.blackHoles.length - 1; i >= 0; i--) {
    const bh = sim.blackHoles[i];
    bh.life += realDt;
    if (bh.life >= bh.maxLife) {
      sim.blackHoles.splice(i, 1);
      continue;
    }
    for (const c of sim.creatures) {
      if (c.state === 'dead') continue;
      const dx = bh.x - c.x;
      const dz = bh.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d < bh.radius) {
        const pull = (1 - d / bh.radius) * 18.0;
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        c.vx += (nx * pull - nz * pull * 0.65) * simDt;
        c.vz += (nz * pull + nx * pull * 0.65) * simDt;
        if (d < 3.2) {
          c.hp -= 120 * realDt;
          if (c.hp <= 0) {
            c.hp = 0;
            c.state = 'dead';
            c.koTimer = 0.2;
            recordFallenHero(sim, c);
          }
        }
      }
    }
  }

  // Update hazards: Plague Clouds
  for (let i = sim.plagueClouds.length - 1; i >= 0; i--) {
    const pc = sim.plagueClouds[i];
    pc.life += realDt;
    if (pc.life >= pc.maxLife) {
      sim.plagueClouds.splice(i, 1);
      continue;
    }
    for (const c of sim.creatures) {
      if (c.state === 'dead') continue;
      if (Math.hypot(c.x - pc.x, c.z - pc.z) < pc.radius) {
        const resistFactor = 1.35 - clamp(c.genetics.diseaseResist, 0.6, 1.4) * 0.45;
        c.infected = Math.min(1, c.infected + 0.14 * resistFactor * simDt);
      }
    }
  }

  // Update hazards: Tornadoes
  for (let i = sim.tornadoes.length - 1; i >= 0; i--) {
    const t = sim.tornadoes[i];
    t.life += realDt;
    if (t.life >= t.maxLife) {
      sim.tornadoes.splice(i, 1);
      continue;
    }
    t.wanderTimer -= realDt;
    if (t.wanderTimer <= 0) {
      t.wanderTimer = 1.6 + sim.rng() * 1.8;
      const ang = sim.rng() * Math.PI * 2;
      t.vx = Math.cos(ang) * (4.2 + sim.rng() * 3.0);
      t.vz = Math.sin(ang) * (4.2 + sim.rng() * 3.0);
    }
    t.x = clamp(t.x + t.vx * Math.min(simDt, realDt * 3), -maxCoord, maxCoord);
    t.z = clamp(t.z + t.vz * Math.min(simDt, realDt * 3), -maxCoord, maxCoord);
    t.y = Math.max(WATER_LEVEL, sampleHeight(world, t.x, t.z));

    for (const c of sim.creatures) {
      if (c.state === 'dead') continue;
      const dx = t.x - c.x;
      const dz = t.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d < t.radius) {
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        const force = (1 - d / t.radius) * 26;
        c.vx += (-nz * force + nx * force * 0.45) * simDt;
        c.vz += (nx * force + nz * force * 0.45) * simDt;
        c.hp -= (8 + (1 - d / t.radius) * 18) * realDt;
        c.hitFlash = Math.max(c.hitFlash, 0.08);
      }
    }
    for (const b of sim.buildings) {
      if (b.destroyed) continue;
      if (Math.hypot(b.x - t.x, b.z - t.z) < t.radius * 0.85) {
        b.hp -= 28 * realDt;
        b.hitFlash = Math.max(b.hitFlash, 0.12);
        if (b.hp <= 0) b.destroyed = true;
      }
    }
  }

  // Update hazards: Volcanoes
  for (let i = sim.volcanoes.length - 1; i >= 0; i--) {
    const v = sim.volcanoes[i];
    v.life += realDt;
    if (v.life >= v.maxLife) {
      sim.volcanoes.splice(i, 1);
      continue;
    }
    v.eruptCooldown -= realDt;
    if (v.eruptCooldown <= 0) {
      v.eruptCooldown = 1.9 + sim.rng() * 1.4;
      const a = sim.rng() * Math.PI * 2;
      const dist = 7 + sim.rng() * 18;
      const tx = clamp(v.x + Math.cos(a) * dist, -maxCoord, maxCoord);
      const tz = clamp(v.z + Math.sin(a) * dist, -maxCoord, maxCoord);
      sim.events.push({ type: 'volcano_bomb', x: tx, y: v.y + 8.5, z: tz, color: '#ff5f26', radius: v.x * 1000 + v.z });
    }
  }

  // Update hazards: Acid Clouds
  for (let i = sim.acidClouds.length - 1; i >= 0; i--) {
    const ac = sim.acidClouds[i];
    ac.life += realDt;
    if (ac.life >= ac.maxLife) {
      sim.acidClouds.splice(i, 1);
      continue;
    }
    for (const c of sim.creatures) {
      if (c.state === 'dead') continue;
      if (Math.hypot(c.x - ac.x, c.z - ac.z) < ac.radius) {
        c.hp -= 12 * simDt;
        c.hitFlash = Math.max(c.hitFlash, 0.08);
      }
    }
    for (const b of sim.buildings) {
      if (b.destroyed) continue;
      if (Math.hypot(b.x - ac.x, b.z - ac.z) < ac.radius) {
        b.hp -= 18 * simDt;
        b.hitFlash = Math.max(b.hitFlash, 0.08);
        if (b.hp <= 0) b.destroyed = true;
      }
    }
  }

  // Economy, Resource Harvesting, Tech Research & Ruler Succession
  sim.economyTimer -= simDt;
  if (sim.economyTimer <= 0) {
    sim.economyTimer = 4.5;
    for (const k of sim.kingdoms) {
      const kPop = sim.creatures.filter((c) => c.state !== 'dead' && c.kingdomId === k.id);
      const kSites = sim.buildings.filter((b) => !b.destroyed && b.kingdomId === k.id);
      if (kPop.length === 0 && kSites.length === 0) continue;

      const era = TECH_ERAS[k.techEra] ?? TECH_ERAS[0];
      const seasonProd = weather === 'drought' ? 0.65 : sim.season === 'winter' ? 0.72 : 1.1;
      const mult = era.prodBonus * seasonProd;
      const scholars = kPop.filter((c) => c.profession === 'Scholar' || c.profession === 'Priest').length;
      const miners = kPop.filter((c) => c.profession === 'Miner').length;
      const farmers = kPop.filter((c) => c.profession === 'Farmer' || c.profession === 'Forager').length;

      k.resources.food = Math.round(k.resources.food + (1.5 + farmers * 0.9 + kSites.length * 0.8) * mult);
      k.resources.wood = Math.round(k.resources.wood + (1.2 + kSites.length * 0.9) * era.prodBonus);
      k.resources.stone = Math.round(k.resources.stone + (0.8 + miners * 0.7) * era.prodBonus);
      k.resources.iron = Math.round(k.resources.iron + (0.4 + miners * 0.55) * era.prodBonus);
      const tradeGold = (k.tradePacts.length * 3 + k.allies.length * 2 + kSites.length * 1.5) * era.prodBonus;
      k.resources.gold = Math.round(k.resources.gold + tradeGold);
      k.wealth = Math.round(k.wealth + tradeGold * 0.6);

      // Knowledge gain & autonomous Tech Era progression
      const towers = kSites.filter((s) => s.buildingId === 'magic_tower' || s.buildingId === 'spaceship').length;
      k.knowledge += (1.2 + kPop.length * 0.45 + scholars * 1.8 + towers * 2.5) * (0.9 + sim.rng() * 0.25);
      advanceKingdomTechIfReady(sim, k);

      // Ruler succession check
      if (k.rulerId === null || !kPop.some((c) => c.id === k.rulerId)) {
        if (kPop.length > 0) {
          const heir = kPop.reduce((best, cur) =>
            cur.intelligence + cur.kills * 12 > best.intelligence + best.kills * 12 ? cur : best
          );
          k.rulerId = heir.id;
          recordMemory(heir, `Crowned ruler of ${k.name}`);
        } else {
          k.rulerId = null;
        }
      }

      // Government evolution as empires mature
      if (kSites.length >= 4 && k.government === 'Tribal') {
        k.government = 'Monarchy';
        pushChronicle(sim, `${k.name} reformed into a Monarchy.`, k.color);
      } else if (kSites.length >= 6 && k.techEra >= 5 && k.government === 'Monarchy') {
        k.government = 'Empire';
        pushChronicle(sim, `${k.name} rose as an Empire!`, k.color);
      }
    }
  }

  // Autonomous Kingdom Diplomacy & Rebellions
  if (sim.kingdoms.length >= 2) {
    sim.diplomacyTimer -= simDt;
    if (sim.diplomacyTimer <= 0) {
      sim.diplomacyTimer = 26 + sim.rng() * 24;
      if (sim.laws.diplomacy) {
        const kA = sim.kingdoms[Math.floor(sim.rng() * sim.kingdoms.length)];
        const kB = sim.kingdoms[Math.floor(sim.rng() * sim.kingdoms.length)];
        if (kA.id !== kB.id) {
          if (kA.wars.includes(kB.id)) {
            if (sim.rng() < 0.48) makePeace(sim, kA.id, kB.id);
          } else if (!kA.allies.includes(kB.id)) {
            const roll = sim.rng();
            if (roll < 0.25) signTradePact(sim, kA.id, kB.id);
            else if (roll < 0.42) makeAlliance(sim, kA.id, kB.id);
            else if (roll < 0.68) declareWar(sim, kA.id, kB.id);
          }
        }
      }
      if (
        sim.laws.rebellions &&
        sim.kingdoms.length < (sim.maxRealms ?? 12) &&
        sim.buildings.length >= 4 &&
        sim.rng() < 0.14
      ) {
        const bigK = sim.kingdoms.find(
          (k) => sim.buildings.filter((b) => b.kingdomId === k.id).length >= 3
        );
        if (bigK) {
          const outer = sim.buildings.find(
            (b) => b.kingdomId === bigK.id && b.id !== bigK.capitalBuildingId
          );
          if (outer) {
            const newK: KingdomEntity = {
              id: sim.nextId++,
              name: KINGDOM_NAMES[sim.kingdoms.length % KINGDOM_NAMES.length],
              speciesId: bigK.speciesId,
              color: `hsl(${Math.floor(sim.rng() * 360)}, 68%, 58%)`,
              capitalBuildingId: outer.id,
              wealth: 18,
              foundedYear: sim.year,
              wars: [bigK.id],
              allies: [],
              tradePacts: [],
              government: 'Republic',
              techEra: bigK.techEra,
              knowledge: bigK.knowledge * 0.8,
              resources: { food: 30, wood: 25, stone: 15, iron: 8, gold: 18 },
              culture: bigK.culture,
              deity: bigK.deity,
              rulerId: null,
            };
            bigK.wars.push(newK.id);
            sim.kingdoms.push(newK);
            outer.kingdomId = newK.id;
            for (const cr of sim.creatures) {
              if (cr.kingdomId === bigK.id && Math.hypot(cr.x - outer.x, cr.z - outer.z) < 18) {
                cr.kingdomId = newK.id;
                if (newK.rulerId === null) newK.rulerId = cr.id;
              }
            }
            pushChronicle(sim, `${newK.name} rebelled from ${bigK.name}!`, newK.color);
          }
        }
      }
    }
  }

  // Recompute building resident counts
  for (const b of sim.buildings) b.residents = 0;
  for (const c of sim.creatures) {
    if (c.state === 'dead' || c.kingdomId === null) continue;
    const kb = sim.buildings.find((b) => b.kingdomId === c.kingdomId);
    if (kb) kb.residents++;
  }

  const count = sim.creatures.length;

  for (let i = 0; i < count; i++) {
    const c = sim.creatures[i];
    if (c.state === 'dead') continue;
    const def = SPECIES_MAP[c.speciesId];
    if (!def) continue;

    c.attackCooldown = Math.max(0, c.attackCooldown - simDt);
    c.reproCooldown = Math.max(0, c.reproCooldown - simDt);
    c.stateTimer -= simDt;
    c.age += yearDelta;
    c.lifeStage = computeLifeStage(c.age, c.maxAge);

    if (c.age < 5 && c.scaleVar < 0.92) {
      c.scaleVar = Math.min(1.0, c.scaleVar + yearDelta * 0.08);
    }

    if (sim.laws.hunger) {
      c.hunger = clamp(c.hunger - def.hungerRate * seasonHungerMult * simDt, 0, c.maxHunger);
    } else {
      c.hunger = c.maxHunger;
    }

    // Regeneration, Blessed regen & nutrition healing
    if ((def.abilities.includes('regen') || c.blessed || c.immortal) && c.hp < c.maxHp) {
      c.hp = Math.min(c.maxHp, c.hp + (c.blessed ? 4.5 : 3.2) * simDt);
    }
    if (sim.laws.hunger && c.hunger <= 0) {
      c.hp -= 4.5 * simDt;
    } else if (c.hunger > 65 && c.hp < c.maxHp) {
      c.hp = Math.min(c.maxHp, c.hp + 1.2 * simDt);
    }
    if (sim.laws.aging && c.age >= c.maxAge && !c.blessed && !c.immortal) {
      c.hp -= 8 * simDt;
    }

    // Lava burning hazard for non-flying creatures
    if (!def.flying && sampleLava(world, c.x, c.z) > 0.45) {
      c.hp -= 24 * simDt;
      c.hitFlash = Math.max(c.hitFlash, 0.08);
    }

    // Flood drowning hazard
    if (!def.flying && sim.waterOffset > 1.2 && sampleHeight(world, c.x, c.z) < effectiveWater - 0.85) {
      c.hp -= 6.5 * simDt;
    }

    // Plague damage + contagion spread
    if (c.infected > 0) {
      const resist = clamp(c.genetics.diseaseResist, 0.65, 1.45);
      c.hp -= ((2.8 + c.infected * 4.2) / resist) * simDt;
      c.infected = Math.max(0, c.infected - 0.015 * resist * simDt);
      if (sim.rng() < 0.06 * simDt) {
        for (let j = 0; j < count; j++) {
          if (i === j) continue;
          const o = sim.creatures[j];
          if (o.state !== 'dead' && o.infected <= 0 && Math.hypot(o.x - c.x, o.z - c.z) < 4.0) {
            o.infected = 0.25;
            break;
          }
        }
      }
    }

    if (c.hp <= 0) {
      c.hp = 0;
      c.state = 'dead';
      c.koTimer = 0;
      recordFallenHero(sim, c);
      sim.events.push({ type: 'death', x: c.x, y: c.y + 0.5, z: c.z, color: def.colors.primary });
      continue;
    }

    // If manually possessed by the god-player, skip autonomous AI steering (allow WASD direct movement!)
    if (possessedId === c.id) {
      const nextX = clamp(c.x + c.vx * simDt, -maxCoord, maxCoord);
      const nextZ = clamp(c.z + c.vz * simDt, -maxCoord, maxCoord);
      if (def.flying) {
        c.x = nextX;
        c.z = nextZ;
        const gY = sampleHeight(world, c.x, c.z);
        c.y = Math.max(effectiveWater + def.flightHeight, gY + def.flightHeight * 0.8);
      } else {
        const nextH = sampleHeight(world, nextX, nextZ);
        if (nextH >= WATER_LEVEL - 0.1) {
          c.x = nextX;
          c.z = nextZ;
          c.y = Math.max(WATER_LEVEL - 0.08, nextH);
        }
      }
      const sp = Math.hypot(c.vx, c.vz);
      if (sp > 0.2) {
        c.yaw += wrapAngle(Math.atan2(c.vx, c.vz) - c.yaw) * (1 - Math.exp(-10 * simDt));
        c.walkPhase += sp * simDt * 2.4;
      }
      continue;
    }

    // Scan neighbors
    let nearestThreat: CreatureEntity | null = null;
    let nearestThreatDist = def.sightRange;
    let nearestPrey: CreatureEntity | null = null;
    let nearestPreyDist = def.sightRange;
    let nearestMate: CreatureEntity | null = null;
    let nearestMateDist = 9.0;
    let nearestInteresting: CreatureEntity | null = null;
    let nearestInterestingDist = def.sightRange;

    const myKingdom = c.kingdomId !== null ? sim.kingdoms.find((k) => k.id === c.kingdomId) : null;

    for (let j = 0; j < count; j++) {
      if (i === j) continue;
      const other = sim.creatures[j];
      if (other.state === 'dead') continue;
      const d = Math.hypot(other.x - c.x, other.z - c.z);
      if (d > def.sightRange) continue;
      const otherDef = SPECIES_MAP[other.speciesId];
      if (!otherDef) continue;

      const atWar = areKingdomsAtWar(sim, c.kingdomId, other.kingdomId);
      const allied =
        c.kingdomId !== null &&
        other.kingdomId !== null &&
        (c.kingdomId === other.kingdomId || !!myKingdom?.allies.includes(other.kingdomId));
      const otherHostile = !allied && (other.mad || otherDef.hostileTo.includes(c.speciesId) || atWar);
      const isHostile = c.mad || (!allied && (def.hostileTo.includes(other.speciesId) || atWar));

      if (!c.mad && otherHostile && (def.temperament === 'herbivore' || c.hp < c.maxHp * 0.35)) {
        if (d < nearestThreatDist) {
          nearestThreatDist = d;
          nearestThreat = other;
        }
      }
      if (isHostile && d < nearestPreyDist) {
        nearestPreyDist = d;
        nearestPrey = other;
      }
      if (
        other.speciesId === c.speciesId &&
        d < nearestMateDist &&
        c.hunger > 68 &&
        other.hunger > 68 &&
        c.age >= 6 &&
        other.age >= 6 &&
        c.reproCooldown <= 0
      ) {
        nearestMateDist = d;
        nearestMate = other;
      }
      if (def.temperament === 'curious' && other.speciesId !== c.speciesId && d < nearestInterestingDist) {
        nearestInterestingDist = d;
        nearestInteresting = other;
      }
    }

    // Genetic Reproduction
    if (nearestMate && sim.creatures.length < MAX_CREATURES - 8 && sim.rng() < 0.08 * simDt) {
      c.reproCooldown = 28 + sim.rng() * 18;
      nearestMate.reproCooldown = 28 + sim.rng() * 18;
      c.hunger = Math.max(30, c.hunger - 18);
      const childGenetics = inheritGenetics(c, nearestMate, sim.rng);
      const child = createCreature(
        sim,
        c.speciesId,
        c.x + (sim.rng() - 0.5) * 2,
        c.z + (sim.rng() - 0.5) * 2,
        world,
        true,
        c.kingdomId,
        0,
        childGenetics,
        [c.id, nearestMate.id]
      );
      if (child) {
        c.childrenCount++;
        nearestMate.childrenCount++;
      }
    }

    // Autonomous settlement founding / upgrading for builders
    if (
      def.canBuild &&
      sim.buildings.length < MAX_BUILDINGS &&
      c.hunger > 55 &&
      c.stateTimer <= 0 &&
      sim.rng() < 0.025 * simDt
    ) {
      const h = sampleHeight(world, c.x, c.z);
      if (h > effectiveWater + 0.7 && sampleLava(world, c.x, c.z) < 0.1 && sampleSlope(world, c.x, c.z) < 0.45) {
        let tooClose = false;
        for (const b of sim.buildings) {
          if (Math.hypot(b.x - c.x, b.z - c.z) < 16) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          const bType =
            c.speciesId === 'robot'
              ? 'spaceship'
              : c.speciesId === 'elf'
              ? 'magic_tower'
              : c.speciesId === 'orc' || c.speciesId === 'dwarf'
              ? 'castle'
              : sim.rng() > 0.68
              ? 'city'
              : 'village';
          const nb = createBuilding(sim, bType, c.x, c.z, world, c.speciesId, c.kingdomId, true);
          if (nb) {
            if (c.kingdomId === null) c.kingdomId = nb.kingdomId;
            recordMemory(c, `Built ${nb.name}`);
          }
        }
      }
    }

    // Decision Policy
    if (nearestThreat) {
      c.state = 'flee';
      const fx = c.x - nearestThreat.x;
      const fz = c.z - nearestThreat.z;
      const flen = Math.hypot(fx, fz) || 1;
      c.goalX = clamp(c.x + (fx / flen) * 14, -maxCoord, maxCoord);
      c.goalZ = clamp(c.z + (fz / flen) * 14, -maxCoord, maxCoord);
      c.stateTimer = 1.4;
    } else if (
      nearestPrey &&
      (c.mad ||
        def.temperament === 'predator' ||
        def.temperament === 'aggressive' ||
        areKingdomsAtWar(sim, c.kingdomId, nearestPrey.kingdomId) ||
        (nearestPreyDist < def.sightRange * 0.6 && c.hp > c.maxHp * 0.35))
    ) {
      c.targetId = nearestPrey.id;
      if (nearestPreyDist <= def.attackRange) {
        c.state = 'attack';
        if (c.attackCooldown <= 0) {
          c.attackCooldown = def.attackCooldown;
          const preyDef = SPECIES_MAP[nearestPrey.speciesId];
          const techBonus = myKingdom ? TECH_ERAS[myKingdom.techEra]?.attackBonus ?? 1.0 : 1.0;
          const dmgMult =
            (preyDef?.abilities.includes('armored') ? 0.65 : 1.0) *
            (c.blessed ? 1.3 : 1.0) *
            (c.cursed ? 0.72 : 1.0) *
            (c.mad ? 1.2 : 1.0) *
            c.genetics.strength *
            techBonus;
          nearestPrey.hp -= def.damage * dmgMult;
          nearestPrey.hitFlash = 0.14;
          const kx = nearestPrey.x - c.x;
          const kz = nearestPrey.z - c.z;
          const kl = Math.hypot(kx, kz) || 1;
          if (!preyDef?.flying) {
            nearestPrey.vx += (kx / kl) * 4.5;
            nearestPrey.vz += (kz / kl) * 4.5;
          }
          const evType = def.abilities.includes('fire_breath')
            ? 'fire'
            : def.abilities.includes('psionic')
            ? 'psionic'
            : 'attack';
          sim.events.push({ type: evType, x: nearestPrey.x, y: nearestPrey.y + 0.8, z: nearestPrey.z, color: def.colors.accent });
          if (nearestPrey.hp <= 0) {
            c.kills += 1;
            c.hunger = Math.min(c.maxHunger, c.hunger + 38);
            c.meals += 1;
            c.gold += Math.min(10, nearestPrey.gold);
            recordMemory(c, `Defeated ${nearestPrey.name} (${preyDef?.name ?? nearestPrey.speciesId})`);
            nearestPrey.hp = 0;
            nearestPrey.state = 'dead';
            nearestPrey.koTimer = 0;
            recordFallenHero(sim, nearestPrey);
            sim.events.push({ type: 'death', x: nearestPrey.x, y: nearestPrey.y + 0.5, z: nearestPrey.z, color: preyDef?.colors.primary ?? '#ffffff' });
          }
        }
      } else {
        c.state = 'hunt';
        c.goalX = nearestPrey.x;
        c.goalZ = nearestPrey.z;
      }
    } else if (c.hunger < 45 && !def.flying) {
      c.state = 'seek_food';
      const curBiome = sampleBiome(world, c.x, c.z);
      const fertileThreshold = weather === 'drought' ? 0.58 : 0.45;
      if (BIOMES[curBiome].fertility >= fertileThreshold && c.stateTimer <= 0.4) {
        c.hunger = Math.min(c.maxHunger, c.hunger + 24);
        c.hp = Math.min(c.maxHp, c.hp + 4);
        c.meals += 1;
        c.state = 'rest';
        c.stateTimer = 1.6;
        sim.events.push({ type: 'eat', x: c.x, y: c.y + 0.4, z: c.z, color: '#7ed96f' });
      } else if (c.stateTimer <= 0) {
        const spot = findFertileSpot(c, world, sim.rng);
        c.goalX = spot.x;
        c.goalZ = spot.z;
        c.stateTimer = 3.2;
      }
    } else if (def.canBuild && sim.buildings.length >= 2 && c.stateTimer <= 0 && sim.rng() < 0.25) {
      const friendly = sim.buildings.filter((b) => {
        if (!b.speciesId) return true;
        if (areKingdomsAtWar(sim, c.kingdomId, b.kingdomId)) return false;
        return !def.hostileTo.includes(b.speciesId);
      });
      if (friendly.length > 0) {
        const tb = friendly[Math.floor(sim.rng() * friendly.length)];
        if (Math.hypot(tb.x - c.x, tb.z - c.z) < 4.8) {
          tb.wealth += 5;
          c.gold += 3;
          c.hunger = Math.min(c.maxHunger, c.hunger + 12);
          const k = sim.kingdoms.find((kk) => kk.id === tb.kingdomId);
          if (k) {
            k.wealth += 5;
            k.resources.gold += 4;
          }
          sim.events.push({ type: 'trade', x: tb.x, y: tb.y + 2.2, z: tb.z, color: '#ffd86b' });
          c.state = 'rest';
          c.stateTimer = 1.4;
        } else {
          c.state = 'trade';
          c.targetBuildingId = tb.id;
          c.goalX = tb.x;
          c.goalZ = tb.z;
          c.stateTimer = 5.0;
        }
      }
    } else if (def.temperament === 'curious' && nearestInteresting && nearestInterestingDist > 4.5 && c.stateTimer <= 0) {
      const orbitAngle = Math.atan2(c.z - nearestInteresting.z, c.x - nearestInteresting.x) + 0.9;
      c.goalX = clamp(nearestInteresting.x + Math.cos(orbitAngle) * 7.5, -maxCoord, maxCoord);
      c.goalZ = clamp(nearestInteresting.z + Math.sin(orbitAngle) * 7.5, -maxCoord, maxCoord);
      c.state = 'wander';
      c.stateTimer = 2.6;
    } else if (c.stateTimer <= 0 || Math.hypot(c.goalX - c.x, c.goalZ - c.z) < 2.2) {
      if (c.state !== 'rest' && sim.rng() < 0.2 && !def.flying) {
        c.state = 'rest';
        c.stateTimer = 1.2 + sim.rng() * 1.8;
      } else {
        c.state = 'wander';
        const g = pickWanderGoal(c, world, sim.rng);
        c.goalX = g.x;
        c.goalZ = g.z;
        c.stateTimer = 2.8 + sim.rng() * 4.2;
      }
    }

    // Dragon fire breath state machine (0.45s telegraph -> 1.4s stream -> cooldown)
    const isFireBreather = def.abilities.includes('fire_breath');
    if (isFireBreather) {
      const hasBreathTarget = nearestPrey !== null && nearestPreyDist <= DRAGON_BREATH_RANGE;
      const bTarget = hasBreathTarget
        ? {
            x: nearestPrey!.x,
            y: Math.max(effectiveWater + 0.05, sampleHeight(world, nearestPrey!.x, nearestPrey!.z)),
            z: nearestPrey!.z,
          }
        : null;
      const fallbackGY = Math.max(effectiveWater + 0.05, sampleHeight(world, c.x, c.z));
      const bRes = stepDragonBreathState(c, simDt, bTarget, fallbackGY);
      if (bRes.justStartedStream && c.breathTargetX !== undefined && c.breathTargetZ !== undefined) {
        sim.events.push({
          type: 'fire',
          x: c.breathTargetX,
          y: (c.breathTargetY ?? fallbackGY) + 0.6,
          z: c.breathTargetZ,
          color: def.colors.accent,
        });
      }
    }

    // Steering & Kinematics
    let desiredSpeed = 0;
    if (c.state === 'flee') desiredSpeed = c.speed * 1.28;
    else if (c.state === 'hunt') desiredSpeed = c.speed * 1.12;
    else if (c.state === 'wander' || c.state === 'seek_food' || c.state === 'trade') desiredSpeed = c.speed * 0.72;
    if (isFireBreather && c.breathPhase === 'active') {
      desiredSpeed = c.speed * 0.25;
    } else if (isFireBreather && c.breathPhase === 'telegraph') {
      desiredSpeed = c.speed * 0.45;
    }

    let dirX = c.goalX - c.x;
    let dirZ = c.goalZ - c.z;
    const dist = Math.hypot(dirX, dirZ) || 0.0001;
    dirX /= dist;
    dirZ /= dist;

    if (!def.flying) {
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const other = sim.creatures[j];
        if (other.state === 'dead' || SPECIES_MAP[other.speciesId]?.flying) continue;
        const sx = c.x - other.x;
        const sz = c.z - other.z;
        const d2 = sx * sx + sz * sz;
        if (d2 > 0.001 && d2 < 2.25) {
          const d = Math.sqrt(d2);
          const push = (1.5 - d) * 0.65;
          dirX += (sx / d) * push;
          dirZ += (sz / d) * push;
        }
      }
    }

    const dNorm = Math.hypot(dirX, dirZ) || 1;
    dirX /= dNorm;
    dirZ /= dNorm;

    const blend = 1 - Math.exp(-5.0 * simDt);
    c.vx += (dirX * desiredSpeed - c.vx) * blend;
    c.vz += (dirZ * desiredSpeed - c.vz) * blend;

    const nextX = clamp(c.x + c.vx * simDt, -maxCoord, maxCoord);
    const nextZ = clamp(c.z + c.vz * simDt, -maxCoord, maxCoord);

    if (def.flying) {
      c.x = nextX;
      c.z = nextZ;
      const gY = sampleHeight(world, c.x, c.z);
      const targetY =
        Math.max(effectiveWater + def.flightHeight, gY + def.flightHeight * 0.8) +
        Math.sin(sim.simTime * 1.4 + c.seed) * 1.1;
      c.y += (targetY - c.y) * (1 - Math.exp(-3.0 * simDt));
    } else {
      const nextH = sampleHeight(world, nextX, nextZ);
      const curH = sampleHeight(world, c.x, c.z);
      if (nextH < WATER_LEVEL - 0.1 && nextH < curH) {
        c.vx *= -0.5;
        c.vz *= -0.5;
        const g = pickWanderGoal(c, world, sim.rng);
        c.goalX = g.x;
        c.goalZ = g.z;
        c.stateTimer = 2.0;
      } else {
        c.x = nextX;
        c.z = nextZ;
        c.y = Math.max(WATER_LEVEL - 0.08, nextH);
      }
    }

    const actualSpeed = Math.hypot(c.vx, c.vz);
    if (
      isFireBreather &&
      (c.breathPhase === 'telegraph' || c.breathPhase === 'active') &&
      c.breathTargetX !== undefined &&
      c.breathTargetZ !== undefined
    ) {
      const aimYaw = Math.atan2(c.breathTargetX - c.x, c.breathTargetZ - c.z);
      c.yaw += wrapAngle(aimYaw - c.yaw) * (1 - Math.exp(-9.0 * simDt));
      c.walkPhase += simDt * 5.6;
    } else if (actualSpeed > 0.25) {
      const targetYaw = Math.atan2(c.vx, c.vz);
      c.yaw += wrapAngle(targetYaw - c.yaw) * (1 - Math.exp(-7.0 * simDt));
      c.walkPhase += actualSpeed * simDt * (def.flying ? 1.1 : 2.3);
    } else if (def.flying) {
      c.walkPhase += simDt * 5.0;
    }
  }
}

export function getSpeciesCounts(sim: SimulationState): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const k of Object.keys(SPECIES_MAP)) counts[k] = 0;
  for (const c of sim.creatures) {
    if (c.state !== 'dead') {
      counts[c.speciesId] = (counts[c.speciesId] ?? 0) + 1;
    }
  }
  return counts;
}

export interface SerializedSimulationState {
  nextId: number;
  creatures: CreatureEntity[];
  buildings: BuildingEntity[];
  kingdoms: KingdomEntity[];
  fallenHeroes: FallenHeroRecord[];
  chronicle: ChronicleEntry[];
  laws: WorldLaws;
  waterOffset: number;
  floodTimer: number;
  simTime: number;
  year: number;
  season: SeasonId;
  lastQuarterIndex: number;
}

export function serializeSimulation(sim: SimulationState): SerializedSimulationState {
  return {
    nextId: sim.nextId,
    creatures: sim.creatures.filter((c) => c.state !== 'dead').map((c) => ({ ...c })),
    buildings: sim.buildings.filter((b) => !b.destroyed).map((b) => ({ ...b })),
    kingdoms: sim.kingdoms.map((k) => ({ ...k, resources: { ...k.resources }, wars: [...k.wars], allies: [...k.allies], tradePacts: [...k.tradePacts] })),
    fallenHeroes: sim.fallenHeroes.map((h) => ({ ...h })),
    chronicle: sim.chronicle.map((ch) => ({ ...ch })),
    laws: { ...sim.laws },
    waterOffset: sim.waterOffset,
    floodTimer: sim.floodTimer,
    simTime: sim.simTime,
    year: sim.year,
    season: sim.season,
    lastQuarterIndex: sim.lastQuarterIndex,
  };
}

export function deserializeSimulation(data: SerializedSimulationState, seed: number): SimulationState {
  const sim = createSimulationState(seed);
  sim.nextId = data.nextId ?? 1;
  sim.creatures = Array.isArray(data.creatures) ? data.creatures : [];
  sim.buildings = Array.isArray(data.buildings) ? data.buildings : [];
  sim.kingdoms = Array.isArray(data.kingdoms) ? data.kingdoms : [];
  sim.fallenHeroes = Array.isArray(data.fallenHeroes) ? data.fallenHeroes : [];
  sim.chronicle = Array.isArray(data.chronicle) ? data.chronicle : [];
  sim.laws = data.laws ?? sim.laws;
  sim.waterOffset = data.waterOffset ?? 0;
  sim.floodTimer = data.floodTimer ?? 0;
  sim.simTime = data.simTime ?? 0;
  sim.year = data.year ?? 1;
  sim.season = data.season ?? 'spring';
  sim.lastQuarterIndex = data.lastQuarterIndex ?? 0;
  return sim;
}
