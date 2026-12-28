export type WorldPresetId =
  | 'small'
  | 'medium'
  | 'large'
  | 'huge'
  | 'gigantic'
  | 'titanic';

export interface WorldPresetConfig {
  id: WorldPresetId;
  label: string;
  worldSize: number;
  halfExtent: number;
  gridSegments: number;
  maxRealms: number;
  propCap: number;
}

export const WORLD_PRESETS: Record<WorldPresetId, WorldPresetConfig> = {
  small: {
    id: 'small',
    label: 'Small',
    worldSize: 90,
    halfExtent: 45,
    gridSegments: 96,
    maxRealms: 3,
    propCap: 450,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    worldSize: 130,
    halfExtent: 65,
    gridSegments: 128,
    maxRealms: 6,
    propCap: 750,
  },
  large: {
    id: 'large',
    label: 'Large',
    worldSize: 180,
    halfExtent: 90,
    gridSegments: 144,
    maxRealms: 8,
    propCap: 950,
  },
  huge: {
    id: 'huge',
    label: 'Huge',
    worldSize: 240,
    halfExtent: 120,
    gridSegments: 160,
    maxRealms: 10,
    propCap: 1100,
  },
  gigantic: {
    id: 'gigantic',
    label: 'Gigantic',
    worldSize: 320,
    halfExtent: 160,
    gridSegments: 176,
    maxRealms: 12,
    propCap: 1200,
  },
  titanic: {
    id: 'titanic',
    label: 'Titanic',
    worldSize: 420,
    halfExtent: 210,
    gridSegments: 192,
    maxRealms: 14,
    propCap: 1250,
  },
};

export const WORLD_PRESET_LIST: WorldPresetConfig[] = [
  WORLD_PRESETS.small,
  WORLD_PRESETS.medium,
  WORLD_PRESETS.large,
  WORLD_PRESETS.huge,
  WORLD_PRESETS.gigantic,
  WORLD_PRESETS.titanic,
];

export const DEFAULT_WORLD_PRESET: WorldPresetId = 'large';
export const WORLD_SIZE = WORLD_PRESETS[DEFAULT_WORLD_PRESET].worldSize;
export const WORLD_HALF = WORLD_PRESETS[DEFAULT_WORLD_PRESET].halfExtent;
export const GRID_RES = 128; // baseline reference resolution for unit tests
export const WATER_LEVEL = 0.0;
export const MIN_HEIGHT = -9.0;
export const MAX_HEIGHT = 24.0;
export const DAY_DURATION_SEC = 140;
export const YEAR_DURATION_SEC = 60;

export type BiomeId =
  | 'deep_ocean'
  | 'shallow_water'
  | 'beach'
  | 'plains'
  | 'forest'
  | 'rainforest'
  | 'savannah'
  | 'swamp'
  | 'sakura'
  | 'mushroom'
  | 'desert'
  | 'tundra'
  | 'highland'
  | 'snow'
  | 'volcanic'
  | 'lava';

export interface BiomeDef {
  id: BiomeId;
  label: string;
  color: [number, number, number];
  colorAlt: [number, number, number];
  swatch: string;
  fertility: number;
  treeDensity: number;
  rockDensity: number;
  baseTemp: number;
  paintable: boolean;
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  deep_ocean: {
    id: 'deep_ocean',
    label: 'Deep Ocean',
    color: [0.04, 0.19, 0.34],
    colorAlt: [0.03, 0.14, 0.27],
    swatch: '#0d406b',
    fertility: 0,
    treeDensity: 0,
    rockDensity: 0,
    baseTemp: 12,
    paintable: false,
  },
  shallow_water: {
    id: 'shallow_water',
    label: 'Shallows',
    color: [0.22, 0.56, 0.52],
    colorAlt: [0.3, 0.64, 0.58],
    swatch: '#35c4bd',
    fertility: 0,
    treeDensity: 0,
    rockDensity: 0.04,
    baseTemp: 18,
    paintable: false,
  },
  beach: {
    id: 'beach',
    label: 'Shore',
    color: [0.914, 0.847, 0.651],
    colorAlt: [0.855, 0.784, 0.584],
    swatch: '#e9d8a6',
    fertility: 0.14,
    treeDensity: 0.06,
    rockDensity: 0.14,
    baseTemp: 24,
    paintable: true,
  },
  plains: {
    id: 'plains',
    label: 'Meadow',
    color: [0.298, 0.604, 0.165],
    colorAlt: [0.365, 0.635, 0.215],
    swatch: '#4c9a2a',
    fertility: 0.92,
    treeDensity: 0.16,
    rockDensity: 0.05,
    baseTemp: 19,
    paintable: true,
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    color: [0.18, 0.41, 0.16],
    colorAlt: [0.25, 0.48, 0.19],
    swatch: '#35702c',
    fertility: 0.86,
    treeDensity: 0.76,
    rockDensity: 0.07,
    baseTemp: 15,
    paintable: true,
  },
  rainforest: {
    id: 'rainforest',
    label: 'Jungle',
    color: [0.09, 0.35, 0.16],
    colorAlt: [0.14, 0.45, 0.2],
    swatch: '#1f6e33',
    fertility: 0.95,
    treeDensity: 0.92,
    rockDensity: 0.04,
    baseTemp: 28,
    paintable: true,
  },
  savannah: {
    id: 'savannah',
    label: 'Savannah',
    color: [0.68, 0.62, 0.24],
    colorAlt: [0.76, 0.66, 0.29],
    swatch: '#bfa642',
    fertility: 0.52,
    treeDensity: 0.14,
    rockDensity: 0.1,
    baseTemp: 29,
    paintable: true,
  },
  swamp: {
    id: 'swamp',
    label: 'Swamp',
    color: [0.22, 0.33, 0.21],
    colorAlt: [0.28, 0.36, 0.24],
    swatch: '#435e3d',
    fertility: 0.62,
    treeDensity: 0.45,
    rockDensity: 0.08,
    baseTemp: 21,
    paintable: true,
  },
  sakura: {
    id: 'sakura',
    label: 'Blossom',
    color: [0.44, 0.64, 0.3],
    colorAlt: [0.56, 0.69, 0.38],
    swatch: '#f290b6',
    fertility: 0.85,
    treeDensity: 0.66,
    rockDensity: 0.04,
    baseTemp: 17,
    paintable: true,
  },
  mushroom: {
    id: 'mushroom',
    label: 'Fungal',
    color: [0.24, 0.48, 0.37],
    colorAlt: [0.31, 0.44, 0.44],
    swatch: '#9c5de6',
    fertility: 0.72,
    treeDensity: 0.58,
    rockDensity: 0.06,
    baseTemp: 16,
    paintable: true,
  },
  desert: {
    id: 'desert',
    label: 'Dunes',
    color: [0.8, 0.61, 0.35],
    colorAlt: [0.69, 0.5, 0.28],
    swatch: '#cf9d59',
    fertility: 0.18,
    treeDensity: 0.03,
    rockDensity: 0.2,
    baseTemp: 35,
    paintable: true,
  },
  tundra: {
    id: 'tundra',
    label: 'Tundra',
    color: [0.54, 0.6, 0.52],
    colorAlt: [0.67, 0.74, 0.7],
    swatch: '#8fa394',
    fertility: 0.22,
    treeDensity: 0.12,
    rockDensity: 0.24,
    baseTemp: -2,
    paintable: true,
  },
  highland: {
    id: 'highland',
    label: 'Highland',
    color: [0.416, 0.600, 0.306],
    colorAlt: [0.424, 0.459, 0.490],
    swatch: '#6c757d',
    fertility: 0.15,
    treeDensity: 0.08,
    rockDensity: 0.34,
    baseTemp: 6,
    paintable: true,
  },
  snow: {
    id: 'snow',
    label: 'Snow',
    color: [0.973, 0.976, 0.980],
    colorAlt: [0.905, 0.929, 0.953],
    swatch: '#f8f9fa',
    fertility: 0.05,
    treeDensity: 0.03,
    rockDensity: 0.12,
    baseTemp: -11,
    paintable: true,
  },
  volcanic: {
    id: 'volcanic',
    label: 'Ashland',
    color: [0.22, 0.19, 0.2],
    colorAlt: [0.31, 0.24, 0.22],
    swatch: '#544542',
    fertility: 0.06,
    treeDensity: 0.0,
    rockDensity: 0.42,
    baseTemp: 38,
    paintable: true,
  },
  lava: {
    id: 'lava',
    label: 'Lava',
    color: [0.18, 0.09, 0.07],
    colorAlt: [0.95, 0.32, 0.06],
    swatch: '#f05a1f',
    fertility: 0,
    treeDensity: 0,
    rockDensity: 0.05,
    baseTemp: 95,
    paintable: true,
  },
};

export const PAINTABLE_BIOMES: BiomeDef[] = Object.values(BIOMES).filter((b) => b.paintable);

export type BuiltinSpeciesId =
  | 'human'
  | 'elf'
  | 'dwarf'
  | 'orc'
  | 'goblin'
  | 'animal'
  | 'wolf'
  | 'bear'
  | 'dragon'
  | 'robot'
  | 'alien';

export type SpeciesId = BuiltinSpeciesId | (string & {});

export type Temperament =
  | 'herbivore'
  | 'social'
  | 'aggressive'
  | 'predator'
  | 'curious';

export type EraTag = 'Fantasy' | 'Wildlife' | 'Sci-Fi' | 'Custom';

export type CreatureShape = 'humanoid' | 'quadruped' | 'winged' | 'mech' | 'orb';
export type BuildingShape = 'village' | 'castle' | 'city' | 'magic_tower' | 'spaceship';

export type AbilityId =
  | 'flying'
  | 'fire_breath'
  | 'regen'
  | 'armored'
  | 'psionic'
  | 'builder';

export const ABILITIES: Array<{ id: AbilityId; label: string; desc: string }> = [
  { id: 'flying', label: 'Flying', desc: 'Soars above terrain and water' },
  { id: 'fire_breath', label: 'Fire Breath', desc: 'Fiery ranged bursts in combat' },
  { id: 'regen', label: 'Regeneration', desc: 'Recovers health rapidly' },
  { id: 'armored', label: 'Armored', desc: 'Reduces incoming damage by 35%' },
  { id: 'psionic', label: 'Psionic Pulse', desc: 'Energy shockwaves on attack' },
  { id: 'builder', label: 'Builder', desc: 'Founds settlements and kingdoms' },
];

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  era: EraTag;
  temperament: Temperament;
  roleSummary: string;
  shape: CreatureShape;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  sightRange: number;
  maxAge: number;
  hungerRate: number;
  flying: boolean;
  flightHeight: number;
  scale: number;
  hitRadius: number;
  canBuild: boolean;
  abilities: AbilityId[];
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    swatch: string;
  };
  preferredBiomes: BiomeId[];
  hostileTo: SpeciesId[];
  traits: string[];
  namePool: string[];
  isCustom?: boolean;
}

export const BUILTIN_SPECIES: SpeciesDef[] = [
  {
    id: 'human',
    name: 'Human',
    era: 'Fantasy',
    temperament: 'social',
    roleSummary: 'Kingdom builder & trader',
    shape: 'humanoid',
    maxHp: 100,
    speed: 4.3,
    damage: 11,
    attackRange: 1.8,
    attackCooldown: 1.2,
    sightRange: 16,
    maxAge: 78,
    hungerRate: 0.72,
    flying: false,
    flightHeight: 0,
    scale: 1.0,
    hitRadius: 1.05,
    canBuild: true,
    abilities: ['builder'],
    colors: { primary: '#3c6e9c', secondary: '#d4b48c', accent: '#d8b26e', swatch: '#5d93c4' },
    preferredBiomes: ['plains', 'beach', 'forest'],
    hostileTo: ['orc', 'dragon'],
    traits: ['Adaptable', 'Builder'],
    namePool: ['Alden', 'Mira', 'Rowan', 'Sera', 'Dorian', 'Cael', 'Bryn', 'Toren', 'Lina', 'Ewan'],
  },
  {
    id: 'elf',
    name: 'Elf',
    era: 'Fantasy',
    temperament: 'social',
    roleSummary: 'Woodland archer & sage',
    shape: 'humanoid',
    maxHp: 90,
    speed: 5.4,
    damage: 13,
    attackRange: 3.0,
    attackCooldown: 1.0,
    sightRange: 19,
    maxAge: 150,
    hungerRate: 0.58,
    flying: false,
    flightHeight: 0,
    scale: 1.02,
    hitRadius: 1.0,
    canBuild: true,
    abilities: ['builder', 'regen'],
    colors: { primary: '#2d7a55', secondary: '#e5d4b7', accent: '#a9e6a1', swatch: '#46a878' },
    preferredBiomes: ['forest', 'plains', 'sakura'],
    hostileTo: ['orc', 'goblin', 'dragon'],
    traits: ['Swift', 'Long-lived'],
    namePool: ['Lirael', 'Theron', 'Sylvi', 'Aelorn', 'Nym', 'Faelen', 'Vaelis', 'Elowen', 'Kael', 'Ori'],
  },
  {
    id: 'dwarf',
    name: 'Dwarf',
    era: 'Fantasy',
    temperament: 'social',
    roleSummary: 'Mountain miner & master smith',
    shape: 'humanoid',
    maxHp: 140,
    speed: 3.7,
    damage: 16,
    attackRange: 1.8,
    attackCooldown: 1.25,
    sightRange: 16,
    maxAge: 120,
    hungerRate: 0.72,
    flying: false,
    flightHeight: 0,
    scale: 0.88,
    hitRadius: 1.05,
    canBuild: true,
    abilities: ['builder', 'armored'],
    colors: { primary: '#9e5c2c', secondary: '#c7b8a1', accent: '#e3b24f', swatch: '#c97c3e' },
    preferredBiomes: ['highland', 'tundra', 'plains'],
    hostileTo: ['orc', 'goblin', 'dragon'],
    traits: ['Armored', 'Master Miner'],
    namePool: ['Thorin', 'Bori', 'Dain', 'Bruni', 'Helga', 'Kragin', 'Gimli', 'Orin', 'Sindra', 'Tovin'],
  },
  {
    id: 'orc',
    name: 'Orc',
    era: 'Fantasy',
    temperament: 'aggressive',
    roleSummary: 'Fierce clan raider',
    shape: 'humanoid',
    maxHp: 145,
    speed: 4.1,
    damage: 19,
    attackRange: 2.0,
    attackCooldown: 1.3,
    sightRange: 18,
    maxAge: 65,
    hungerRate: 0.85,
    flying: false,
    flightHeight: 0,
    scale: 1.15,
    hitRadius: 1.2,
    canBuild: true,
    abilities: ['builder', 'armored'],
    colors: { primary: '#4e6f3b', secondary: '#524338', accent: '#c9533a', swatch: '#6b9450' },
    preferredBiomes: ['highland', 'desert', 'savannah', 'plains'],
    hostileTo: ['human', 'elf', 'dwarf', 'animal', 'robot'],
    traits: ['Hardy', 'Raider'],
    namePool: ['Grom', 'Varga', 'Krag', 'Urzog', 'Dakka', 'Morok', 'Thruk', 'Rosh', 'Zug', 'Brak'],
  },
  {
    id: 'goblin',
    name: 'Goblin',
    era: 'Fantasy',
    temperament: 'aggressive',
    roleSummary: 'Cunning swamp scavenger',
    shape: 'humanoid',
    maxHp: 74,
    speed: 5.5,
    damage: 10,
    attackRange: 1.6,
    attackCooldown: 0.95,
    sightRange: 18,
    maxAge: 52,
    hungerRate: 0.8,
    flying: false,
    flightHeight: 0,
    scale: 0.78,
    hitRadius: 0.88,
    canBuild: true,
    abilities: ['builder'],
    colors: { primary: '#56853c', secondary: '#453b2f', accent: '#c9973e', swatch: '#7ab354' },
    preferredBiomes: ['swamp', 'mushroom', 'forest'],
    hostileTo: ['human', 'dwarf', 'elf', 'animal'],
    traits: ['Nimble', 'Scavenger'],
    namePool: ['Skrix', 'Nibble', 'Zik', 'Grub', 'Vexi', 'Snag', 'Pox', 'Brik', 'Runt', 'Kik'],
  },
  {
    id: 'animal',
    name: 'Stag',
    era: 'Wildlife',
    temperament: 'herbivore',
    roleSummary: 'Swift grazing herd',
    shape: 'quadruped',
    maxHp: 58,
    speed: 5.9,
    damage: 4,
    attackRange: 1.4,
    attackCooldown: 1.6,
    sightRange: 16,
    maxAge: 32,
    hungerRate: 0.62,
    flying: false,
    flightHeight: 0,
    scale: 0.96,
    hitRadius: 1.0,
    canBuild: false,
    abilities: [],
    colors: { primary: '#9e754a', secondary: '#c8a97e', accent: '#593d24', swatch: '#c49664' },
    preferredBiomes: ['plains', 'forest', 'savannah', 'sakura'],
    hostileTo: [],
    traits: ['Skittish', 'Grazer'],
    namePool: ['Fawn', 'Hart', 'Birch', 'Bramble', 'Swift', 'Clover', 'Ash', 'Fern', 'Gale', 'Moss'],
  },
  {
    id: 'wolf',
    name: 'Wolf',
    era: 'Wildlife',
    temperament: 'predator',
    roleSummary: 'Pack predator of wilds',
    shape: 'quadruped',
    maxHp: 82,
    speed: 6.4,
    damage: 14,
    attackRange: 1.6,
    attackCooldown: 1.05,
    sightRange: 21,
    maxAge: 28,
    hungerRate: 0.78,
    flying: false,
    flightHeight: 0,
    scale: 0.88,
    hitRadius: 0.92,
    canBuild: false,
    abilities: [],
    colors: { primary: '#666e78', secondary: '#b9c0c9', accent: '#e09f45', swatch: '#7d8896' },
    preferredBiomes: ['forest', 'tundra', 'plains'],
    hostileTo: ['animal', 'goblin'],
    traits: ['Pack Hunter', 'Swift'],
    namePool: ['Fang', 'Lupa', 'Shadow', 'Ash', 'Timber', 'Frost', 'Gale', 'Rime', 'Dusk', 'Koda'],
  },
  {
    id: 'bear',
    name: 'Bear',
    era: 'Wildlife',
    temperament: 'predator',
    roleSummary: 'Heavy highland & forest bruiser',
    shape: 'quadruped',
    maxHp: 165,
    speed: 4.5,
    damage: 22,
    attackRange: 1.9,
    attackCooldown: 1.45,
    sightRange: 17,
    maxAge: 42,
    hungerRate: 0.7,
    flying: false,
    flightHeight: 0,
    scale: 1.24,
    hitRadius: 1.25,
    canBuild: false,
    abilities: ['armored'],
    colors: { primary: '#5c3c28', secondary: '#80573c', accent: '#362216', swatch: '#784e34' },
    preferredBiomes: ['forest', 'tundra', 'highland'],
    hostileTo: ['animal', 'wolf', 'orc'],
    traits: ['Mighty', 'Territorial'],
    namePool: ['Ursus', 'Grizz', 'Bramble', 'Kodiak', 'Bjorn', 'Oak', 'Garr', 'Boulder'],
  },
  {
    id: 'dragon',
    name: 'Dragon',
    era: 'Fantasy',
    temperament: 'predator',
    roleSummary: 'Winged apex hunter',
    shape: 'winged',
    maxHp: 340,
    speed: 8.6,
    damage: 34,
    attackRange: 4.8,
    attackCooldown: 2.0,
    sightRange: 32,
    maxAge: 260,
    hungerRate: 0.65,
    flying: true,
    flightHeight: 8.5,
    scale: 1.48,
    hitRadius: 2.1,
    canBuild: false,
    abilities: ['flying', 'fire_breath', 'armored'],
    colors: { primary: '#9a2a22', secondary: '#2a2222', accent: '#ff9d3b', swatch: '#cf4338' },
    preferredBiomes: ['highland', 'snow', 'volcanic', 'desert'],
    hostileTo: ['human', 'elf', 'dwarf', 'orc', 'goblin', 'animal', 'wolf', 'bear', 'robot', 'alien'],
    traits: ['Flight', 'Fire Breath'],
    namePool: ['Ignis', 'Veyra', 'Cinder', 'Onyx', 'Pyraxis', 'Sable', 'Drakon', 'Aurex'],
  },
  {
    id: 'robot',
    name: 'Robot',
    era: 'Sci-Fi',
    temperament: 'social',
    roleSummary: 'Armored tech colonist',
    shape: 'mech',
    maxHp: 175,
    speed: 4.0,
    damage: 17,
    attackRange: 2.8,
    attackCooldown: 1.1,
    sightRange: 21,
    maxAge: 340,
    hungerRate: 0.22,
    flying: false,
    flightHeight: 0,
    scale: 1.05,
    hitRadius: 1.15,
    canBuild: true,
    abilities: ['armored', 'builder'],
    colors: { primary: '#b3bec9', secondary: '#34414f', accent: '#3ad4e8', swatch: '#57c8d9' },
    preferredBiomes: ['desert', 'highland', 'plains', 'volcanic'],
    hostileTo: ['dragon', 'orc', 'goblin'],
    traits: ['Armored', 'Automaton'],
    namePool: ['Unit-04', 'Kestrel-7', 'Vex-2', 'Atlas-9', 'Sigma-1', 'Tera-5', 'Helios-3', 'Orion-6'],
  },
  {
    id: 'alien',
    name: 'Alien',
    era: 'Sci-Fi',
    temperament: 'curious',
    roleSummary: 'Psionic star observer',
    shape: 'orb',
    maxHp: 100,
    speed: 5.1,
    damage: 16,
    attackRange: 3.4,
    attackCooldown: 1.25,
    sightRange: 23,
    maxAge: 200,
    hungerRate: 0.42,
    flying: false,
    flightHeight: 0,
    scale: 1.0,
    hitRadius: 1.0,
    canBuild: true,
    abilities: ['psionic', 'builder'],
    colors: { primary: '#7a5cc7', secondary: '#2f294d', accent: '#63f5b5', swatch: '#9b7be6' },
    preferredBiomes: ['desert', 'snow', 'mushroom', 'beach'],
    hostileTo: ['dragon'],
    traits: ['Curious', 'Psionic'],
    namePool: ['Zeph', 'Voru', 'Xylos', 'Kora', 'Nuli', 'Solin', 'Tava', 'Quil', 'Miro', 'Oxa'],
  },
];

export const SPECIES_LIST: SpeciesDef[] = [...BUILTIN_SPECIES];
export const SPECIES_MAP: Record<string, SpeciesDef> = Object.fromEntries(
  SPECIES_LIST.map((s) => [s.id, s])
);

export function registerCustomSpecies(def: SpeciesDef): void {
  const existingIdx = SPECIES_LIST.findIndex((s) => s.id === def.id);
  if (existingIdx >= 0) SPECIES_LIST[existingIdx] = def;
  else SPECIES_LIST.push(def);
  SPECIES_MAP[def.id] = def;
}

export interface BuildingDef {
  id: string;
  name: string;
  shape: BuildingShape;
  era: EraTag;
  maxHp: number;
  capacity: number;
  scale: number;
  radius: number;
  tier: number;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    swatch: string;
  };
  roleSummary: string;
  isCustom?: boolean;
}

export const BUILTIN_BUILDINGS: BuildingDef[] = [
  {
    id: 'village',
    name: 'Village',
    shape: 'village',
    era: 'Fantasy',
    maxHp: 260,
    capacity: 6,
    scale: 1.05,
    radius: 3.6,
    tier: 1,
    colors: { primary: '#e6dcc6', secondary: '#a67b4d', accent: '#d9693b', swatch: '#d9a45b' },
    roleSummary: 'Timber homestead & windmill',
  },
  {
    id: 'castle',
    name: 'Castle',
    shape: 'castle',
    era: 'Fantasy',
    maxHp: 620,
    capacity: 12,
    scale: 1.2,
    radius: 4.9,
    tier: 2,
    colors: { primary: '#dfd0b4', secondary: '#9a8b75', accent: '#2f7bc9', swatch: '#4a8cd4' },
    roleSummary: 'Walled kingdom keep & spires',
  },
  {
    id: 'city',
    name: 'City',
    shape: 'city',
    era: 'Fantasy',
    maxHp: 850,
    capacity: 18,
    scale: 1.3,
    radius: 5.8,
    tier: 3,
    colors: { primary: '#ece2cf', secondary: '#a99a82', accent: '#cf5a38', swatch: '#d97852' },
    roleSummary: 'Walled trade city & farms',
  },
  {
    id: 'magic_tower',
    name: 'Magic Tower',
    shape: 'magic_tower',
    era: 'Fantasy',
    maxHp: 440,
    capacity: 4,
    scale: 1.1,
    radius: 3.0,
    tier: 2,
    colors: { primary: '#2d3142', secondary: '#4f5d75', accent: '#9c6bff', swatch: '#9c6bff' },
    roleSummary: 'Arcane beacon spire',
  },
  {
    id: 'spaceship',
    name: 'Spaceship',
    shape: 'spaceship',
    era: 'Sci-Fi',
    maxHp: 580,
    capacity: 8,
    scale: 1.15,
    radius: 4.2,
    tier: 2,
    colors: { primary: '#d2dae2', secondary: '#34495e', accent: '#3ad4e8', swatch: '#3ad4e8' },
    roleSummary: 'Star cruiser outpost',
  },
];

export const BUILDINGS_LIST: BuildingDef[] = [...BUILTIN_BUILDINGS];
export const BUILDINGS_MAP: Record<string, BuildingDef> = Object.fromEntries(
  BUILDINGS_LIST.map((b) => [b.id, b])
);

export function registerCustomBuilding(def: BuildingDef): void {
  const existingIdx = BUILDINGS_LIST.findIndex((b) => b.id === def.id);
  if (existingIdx >= 0) BUILDINGS_LIST[existingIdx] = def;
  else BUILDINGS_LIST.push(def);
  BUILDINGS_MAP[def.id] = def;
}

export type DisasterId =
  | 'meteor'
  | 'lightning'
  | 'flood'
  | 'plague'
  | 'black_hole'
  | 'tornado'
  | 'nuke'
  | 'earthquake'
  | 'volcano'
  | 'acid_rain';

export interface DisasterDef {
  id: DisasterId;
  name: string;
  swatch: string;
  radius: number;
  hint: string;
}

export const DISASTERS: DisasterDef[] = [
  { id: 'meteor', name: 'Meteor', swatch: '#ff6f33', radius: 14, hint: 'Call down a blazing meteor crater' },
  { id: 'lightning', name: 'Lightning', swatch: '#9be4ff', radius: 8, hint: 'Strike target with thunderbolt' },
  { id: 'flood', name: 'Flood', swatch: '#3aa3d6', radius: 90, hint: 'Surge ocean levels across lowlands' },
  { id: 'plague', name: 'Plague', swatch: '#6ee067', radius: 15, hint: 'Release spreading toxic miasma' },
  { id: 'black_hole', name: 'Black Hole', swatch: '#a76bff', radius: 26, hint: 'Summon a gravitational singularity' },
  { id: 'tornado', name: 'Tornado', swatch: '#b6c9d9', radius: 11, hint: 'Unleash a swirling wandering cyclone' },
  { id: 'nuke', name: 'Nuke', swatch: '#ffb84d', radius: 26, hint: 'Detonate a massive mushroom cloud blast' },
  { id: 'earthquake', name: 'Quake', swatch: '#b88b5a', radius: 28, hint: 'Tear seismic ridges across the land' },
  { id: 'volcano', name: 'Volcano', swatch: '#e84323', radius: 14, hint: 'Raise an erupting lava-bomb volcano' },
  { id: 'acid_rain', name: 'Acid Rain', swatch: '#b8e84a', radius: 16, hint: 'Corrode life and stone with acid fog' },
];

export type GodPowerId =
  | 'bless'
  | 'curse'
  | 'madness'
  | 'cure'
  | 'flora'
  | 'knowledge'
  | 'fertility'
  | 'immortality'
  | 'resurrect'
  | 'eraser';

export interface GodPowerDef {
  id: GodPowerId;
  name: string;
  swatch: string;
  radius: number;
  hint: string;
}

export const GOD_POWERS: GodPowerDef[] = [
  { id: 'bless', name: 'Bless', swatch: '#ffd86b', radius: 12, hint: 'Heal and empower creatures with Blessed trait' },
  { id: 'curse', name: 'Curse', swatch: '#9e63d6', radius: 12, hint: 'Weaken and slow targets with Cursed aura' },
  { id: 'madness', name: 'Madness', swatch: '#e84b5a', radius: 12, hint: 'Drive creatures into a berserk frenzy' },
  { id: 'cure', name: 'Cure', swatch: '#59e0a6', radius: 14, hint: 'Purge plague, madness, and restore vitality' },
  { id: 'flora', name: 'Flora', swatch: '#67b854', radius: 13, hint: 'Bloom lush meadow, trees, and grass tufts' },
  { id: 'knowledge', name: 'Inspire', swatch: '#5ec7f5', radius: 16, hint: 'Grant technological insight & elevate realm era' },
  { id: 'fertility', name: 'Fertility', swatch: '#f28eb6', radius: 14, hint: 'Boost population growth & restore crop harvests' },
  { id: 'immortality', name: 'Immortal', swatch: '#ffe89c', radius: 9, hint: 'Bestow ageless immortality on chosen souls' },
  { id: 'resurrect', name: 'Revive', swatch: '#a8f0d8', radius: 14, hint: 'Resurrect fallen leaders and heroes nearby' },
  { id: 'eraser', name: 'Eraser', swatch: '#f07167', radius: 10, hint: 'Remove creatures, buildings, and hazards' },
];

export type WorldLawId = 'hunger' | 'aging' | 'diplomacy' | 'rebellions';

export interface WorldLawDef {
  id: WorldLawId;
  label: string;
  desc: string;
}

export const WORLD_LAWS: WorldLawDef[] = [
  { id: 'hunger', label: 'Hunger', desc: 'Creatures must forage or hunt to survive' },
  { id: 'aging', label: 'Old Age', desc: 'Creatures eventually perish of old age' },
  { id: 'diplomacy', label: 'Kingdom Wars', desc: 'Realms autonomously declare war & peace' },
  { id: 'rebellions', label: 'Rebellions', desc: 'Large distant settlements may break away' },
];

export type WeatherId = 'clear' | 'rain' | 'storm' | 'snow' | 'drought';

export const WEATHERS: Array<{ id: WeatherId; label: string }> = [
  { id: 'clear', label: 'Clear' },
  { id: 'rain', label: 'Rain' },
  { id: 'storm', label: 'Storm' },
  { id: 'snow', label: 'Snow' },
  { id: 'drought', label: 'Drought' },
];

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export const SEASONS: Array<{ id: SeasonId; label: string; tempOffset: number }> = [
  { id: 'spring', label: 'Spring', tempOffset: 2 },
  { id: 'summer', label: 'Summer', tempOffset: 8 },
  { id: 'autumn', label: 'Autumn', tempOffset: 0 },
  { id: 'winter', label: 'Winter', tempOffset: -11 },
];

export type WorldAlgorithm = 'archipelago' | 'continents' | 'pangaea' | 'atoll';

export const WORLD_ALGORITHMS: Array<{ id: WorldAlgorithm; label: string; desc: string }> = [
  { id: 'archipelago', label: 'Archipelago', desc: 'Central island, frozen northern isle, coves & lagoons' },
  { id: 'continents', label: 'Twin Continents', desc: 'Two vast landmasses split by a deep ocean trench' },
  { id: 'pangaea', label: 'Pangaea', desc: 'Massive supercontinent with inland sea & volcanic peaks' },
  { id: 'atoll', label: 'Ring Atoll', desc: 'Volcanic caldera surrounded by coral reef islands' },
];

export const LANDMASS_SHAPES: Array<{ id: WorldAlgorithm; label: string; desc: string }> = [
  { id: 'pangaea', label: 'Single Continent', desc: 'Broad supercontinent with inland sea' },
  { id: 'archipelago', label: 'Archipelago', desc: 'Central island & outer isles' },
  { id: 'continents', label: 'Twin Continents', desc: 'Two landmasses split by strait' },
  { id: 'atoll', label: 'Ring Atoll', desc: 'Ring island around turquoise sea' },
];

export type PremadeContinentId =
  | 'crown_archipelago'
  | 'twin_realms'
  | 'dragon_spine'
  | 'emerald_ring';

export interface PremadeContinentDef {
  id: PremadeContinentId;
  name: string;
  desc: string;
  seed: number;
  algorithm: WorldAlgorithm;
  waterLevelOffset: number;
  mountainHeightScale: number;
  forestDensity: number;
  accent: string;
}

export const PREMADE_CONTINENTS: PremadeContinentDef[] = [
  {
    id: 'crown_archipelago',
    name: 'Crown Archipelago',
    desc: 'Central keep island + ringed outer islands',
    seed: 4271,
    algorithm: 'archipelago',
    waterLevelOffset: 0,
    mountainHeightScale: 1.0,
    forestDensity: 1.05,
    accent: '#2ec4b6',
  },
  {
    id: 'twin_realms',
    name: 'Twin Realms',
    desc: 'Two large landmasses split by a narrow strait',
    seed: 7319,
    algorithm: 'continents',
    waterLevelOffset: -0.25,
    mountainHeightScale: 1.08,
    forestDensity: 1.05,
    accent: '#4a90d9',
  },
  {
    id: 'dragon_spine',
    name: 'Dragon Spine',
    desc: 'High central mountain ridge with snow peaks and valleys',
    seed: 9157,
    algorithm: 'pangaea',
    waterLevelOffset: -0.2,
    mountainHeightScale: 1.45,
    forestDensity: 0.9,
    accent: '#e76f51',
  },
  {
    id: 'emerald_ring',
    name: 'Emerald Ring',
    desc: 'Atoll continent surrounding an inner turquoise sea',
    seed: 2843,
    algorithm: 'atoll',
    waterLevelOffset: 0.1,
    mountainHeightScale: 0.95,
    forestDensity: 1.25,
    accent: '#52b788',
  },
];

export type GovernmentType =
  | 'Tribal'
  | 'Monarchy'
  | 'Republic'
  | 'Democracy'
  | 'Oligarchy'
  | 'Theocracy'
  | 'Dictatorship'
  | 'Empire';

export const GOVERNMENTS: GovernmentType[] = [
  'Tribal',
  'Monarchy',
  'Republic',
  'Democracy',
  'Oligarchy',
  'Theocracy',
  'Dictatorship',
  'Empire',
];

export interface TechEraDef {
  index: number;
  name: string;
  knowledgeReq: number;
  attackBonus: number;
  prodBonus: number;
}

export const TECH_ERAS: TechEraDef[] = [
  { index: 0, name: 'Primitive Age', knowledgeReq: 0, attackBonus: 1.0, prodBonus: 1.0 },
  { index: 1, name: 'Stone Age', knowledgeReq: 40, attackBonus: 1.08, prodBonus: 1.1 },
  { index: 2, name: 'Bronze Age', knowledgeReq: 100, attackBonus: 1.16, prodBonus: 1.2 },
  { index: 3, name: 'Iron Age', knowledgeReq: 185, attackBonus: 1.26, prodBonus: 1.32 },
  { index: 4, name: 'Classical Age', knowledgeReq: 290, attackBonus: 1.35, prodBonus: 1.45 },
  { index: 5, name: 'Medieval Age', knowledgeReq: 420, attackBonus: 1.48, prodBonus: 1.6 },
  { index: 6, name: 'Renaissance', knowledgeReq: 580, attackBonus: 1.62, prodBonus: 1.8 },
  { index: 7, name: 'Industrial Age', knowledgeReq: 780, attackBonus: 1.8, prodBonus: 2.05 },
  { index: 8, name: 'Modern Age', knowledgeReq: 1020, attackBonus: 2.05, prodBonus: 2.35 },
  { index: 9, name: 'Future Age', knowledgeReq: 1320, attackBonus: 2.4, prodBonus: 2.75 },
];

export const PERSONALITIES = [
  'Brave',
  'Curious',
  'Stoic',
  'Ambitious',
  'Scholar',
  'Generous',
  'Fierce',
  'Pious',
] as const;

export const PROFESSIONS = [
  'Forager',
  'Farmer',
  'Builder',
  'Miner',
  'Soldier',
  'Trader',
  'Scholar',
  'Priest',
] as const;

export const RELIGION_DEITIES = [
  'Solara of the Sun',
  'Aetheris the Creator',
  'Thalassa of the Tides',
  'Vaelor of the Hearth',
  'Nyx of the Stars',
  'Kragor of Iron',
  'Sylva of the Woods',
  'Chronos of Time',
] as const;

export const CULTURE_TRADITIONS = [
  'Starlight Festivals',
  'Stonecraft Guilds',
  'Sea-Voyaging',
  'Harvest Choirs',
  'Forge Rituals',
  'Scroll Academies',
  'Blossom Dances',
  'Sky-Observatories',
] as const;

export type DockTab = 'inspect' | 'terrain' | 'life' | 'objects' | 'disasters' | 'powers';
export type TerrainBrushId = 'raise' | 'lower' | 'biome' | 'water' | 'lava';

export const TIME_SPEEDS = [0, 1, 3, 10] as const;
export type TimeSpeed = (typeof TIME_SPEEDS)[number];

export interface InitialSpawnCluster {
  speciesId: SpeciesId;
  count: number;
  biomePrefs: BiomeId[];
  radius: number;
}

export const INITIAL_SPAWNS: InitialSpawnCluster[] = [
  { speciesId: 'human', count: 8, biomePrefs: ['plains', 'beach'], radius: 13 },
  { speciesId: 'elf', count: 7, biomePrefs: ['forest'], radius: 13 },
  { speciesId: 'dwarf', count: 5, biomePrefs: ['highland', 'tundra'], radius: 12 },
  { speciesId: 'orc', count: 6, biomePrefs: ['highland', 'desert'], radius: 12 },
  { speciesId: 'goblin', count: 5, biomePrefs: ['swamp', 'mushroom'], radius: 11 },
  { speciesId: 'animal', count: 10, biomePrefs: ['plains', 'forest'], radius: 20 },
  { speciesId: 'wolf', count: 4, biomePrefs: ['forest', 'tundra'], radius: 16 },
  { speciesId: 'bear', count: 3, biomePrefs: ['forest', 'highland'], radius: 16 },
  { speciesId: 'dragon', count: 2, biomePrefs: ['highland', 'snow'], radius: 26 },
  { speciesId: 'robot', count: 5, biomePrefs: ['desert', 'highland'], radius: 11 },
  { speciesId: 'alien', count: 4, biomePrefs: ['beach', 'desert'], radius: 11 },
];

export const KINGDOM_NAMES = [
  'Aurelia',
  'Verdant Hold',
  'Ironmarch',
  'Solstice',
  'Silverpeak',
  'Starfall',
  'Thornvale',
  'Dawnspire',
  'Ashgard',
  'Zephyria',
  'Kraghold',
  'Mirefang',
  'Stormwatch',
  'Cinderhold',
  'Frosthaven',
  'Sunspire',
];
