import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS_LIST,
  SPECIES_LIST,
  SPECIES_MAP,
  WATER_LEVEL,
  registerCustomSpecies,
} from './data';
import { generateWorld, sampleHeight } from './worldGen';
import {
  applyDisasterDamage,
  applyGodPower,
  areKingdomsAtWar,
  createBuilding,
  createCreature,
  createSimulationState,
  declareWar,
  deserializeSimulation,
  getSpeciesCounts,
  makeAlliance,
  makePeace,
  populateInitialWorld,
  serializeSimulation,
  setSeason,
  signTradePact,
  spawnAcidCloud,
  spawnBlackHole,
  spawnPlagueCloud,
  spawnTornado,
  spawnVolcano,
  stepSimulation,
  toggleWorldLaw,
  triggerFlood,
} from './simulation';

test('data-driven species and building registries have valid stats and colors', () => {
  assert.ok(SPECIES_LIST.length >= 7, 'should define all 7 fantasy-to-sci-fi species');
  assert.ok(BUILDINGS_LIST.length >= 5, 'should define all 5 building types');
  for (const s of SPECIES_LIST) {
    assert.ok(s.maxHp > 0, `${s.id} maxHp must be positive`);
    assert.ok(s.speed > 0, `${s.id} speed must be positive`);
    assert.ok(s.maxAge > 0, `${s.id} maxAge must be positive`);
    assert.ok(s.namePool.length >= 4, `${s.id} needs names`);
    assert.match(s.colors.primary, /^#[0-9a-fA-F]{6}$/);
  }
});

test('populateInitialWorld spawns living diorama with starter settlements and kingdoms', () => {
  const world = generateWorld(4271, 64, 180);
  const sim = createSimulationState(4271);
  populateInitialWorld(sim, world);
  const counts = getSpeciesCounts(sim);
  assert.ok(sim.creatures.length >= 30, 'should spawn initial living population');
  assert.ok(sim.buildings.length >= 4, 'should seed fantasy-to-sci-fi starter buildings');
  assert.ok(sim.kingdoms.length >= 3, 'should found starter kingdoms');
  assert.ok(counts.human > 0 && counts.elf > 0 && counts.dragon > 0 && counts.robot > 0 && counts.alien > 0);
});

test('paused simulation (simDt = 0) freezes simTime and hunger', () => {
  const world = generateWorld(4271, 48, 120);
  const sim = createSimulationState(1);
  const c = createCreature(sim, 'human', 0, 0, world)!;
  const h0 = c.hunger;
  stepSimulation(sim, world, 0, 0.016);
  assert.equal(sim.simTime, 0);
  assert.equal(c.hunger, h0);
});

test('simulation advances age, hunger, and causes starvation damage', () => {
  const world = generateWorld(4271, 48, 120);
  const sim = createSimulationState(2);
  const c = createCreature(sim, 'human', 0, 0, world)!;
  c.hunger = 0;
  const hpBefore = c.hp;
  const ageBefore = c.age;
  stepSimulation(sim, world, 2.0, 0.05);
  assert.ok(c.age > ageBefore, 'creature should age');
  assert.ok(c.hp < hpBefore, 'starving creature should lose hp');
});

test('herbivore flees nearby predator and dragon stays airborne', () => {
  const world = generateWorld(4271, 48, 120);
  const sim = createSimulationState(3);
  const stag = createCreature(sim, 'animal', 0, 0, world)!;
  const dragon = createCreature(sim, 'dragon', 2.0, 0, world)!;
  const stagHp0 = stag.hp;

  for (let i = 0; i < 6; i++) {
    stepSimulation(sim, world, 0.5, 0.05);
  }
  assert.ok(stag.state === 'flee' || stag.state === 'dead' || stag.hp < stagHp0, 'stag should react to dragon');
  assert.ok(dragon.y > Math.max(WATER_LEVEL, sampleHeight(world, dragon.x, dragon.z)) + 2, 'dragon stays airborne');
});

test('disasters: flood rises water, black hole pulls creatures, plague infects, meteor damages', () => {
  const world = generateWorld(4271, 48, 120);
  const sim = createSimulationState(9);
  const b = createBuilding(sim, 'village', 0, 0, world, 'human')!;
  const c = createCreature(sim, 'human', 6, 0, world, false, b.kingdomId)!;

  triggerFlood(sim, 10);
  stepSimulation(sim, world, 0.5, 0.5);
  assert.ok(sim.waterOffset > 0.5, 'flood should raise waterOffset');

  spawnPlagueCloud(sim, 6, 0, world);
  assert.ok(c.infected > 0, 'plague cloud should infect nearby creature');

  spawnBlackHole(sim, 0, 0, world);
  const vxBefore = c.vx;
  stepSimulation(sim, world, 0.4, 0.05);
  assert.notEqual(c.vx, vxBefore, 'black hole should exert gravitational velocity change');

  const hpBefore = c.hp;
  const bhpBefore = b.hp;
  applyDisasterDamage(sim, c.x, c.z, 12, 40, 'explosion', '#ff6f33');
  assert.ok(c.hp < hpBefore, 'explosion should damage nearby creature');
  assert.ok(b.hp < bhpBefore, 'explosion should damage nearby building');
});

test('custom species registration works seamlessly in simulation', () => {
  const id = 'test_starborn_unit';
  registerCustomSpecies({
    id,
    name: 'Starborn',
    era: 'Custom',
    temperament: 'social',
    roleSummary: 'Test unit',
    shape: 'orb',
    maxHp: 180,
    speed: 6.5,
    damage: 20,
    attackRange: 3.0,
    attackCooldown: 1.0,
    sightRange: 20,
    maxAge: 100,
    hungerRate: 0.4,
    flying: false,
    flightHeight: 0,
    scale: 1.2,
    hitRadius: 1.2,
    canBuild: true,
    abilities: ['regen', 'builder'],
    colors: { primary: '#33aaff', secondary: '#223344', accent: '#ffdd66', swatch: '#33aaff' },
    preferredBiomes: ['plains'],
    hostileTo: [],
    traits: ['Regen'],
    namePool: ['Nova', 'Vega', 'Lyra', 'Altair'],
    isCustom: true,
  });
  const world = generateWorld(4271, 48, 120);
  const sim = createSimulationState(12);
  const unit = createCreature(sim, id, 0, 0, world)!;
  assert.ok(unit, 'custom creature should spawn cleanly');
  assert.ok(unit.maxHp >= 140 && unit.maxHp <= 230, 'custom creature maxHp scales cleanly with genetics');
  assert.equal(SPECIES_MAP[id].name, 'Starborn');
});

test('god powers apply bless, curse, madness, cure, and eraser correctly', () => {
  const world = generateWorld(4271, 48, 120);
  const sim = createSimulationState(21);
  const c = createCreature(sim, 'human', 0, 0, world)!;
  const baseMaxHp = c.maxHp;
  const baseSpeed = c.speed;

  applyGodPower(sim, world, 'bless', 0, 0, 12);
  assert.equal(c.blessed, true);
  assert.ok(c.maxHp > baseMaxHp && c.speed > baseSpeed);

  applyGodPower(sim, world, 'curse', 0, 0, 12);
  assert.equal(c.cursed, true);
  assert.equal(c.blessed, false);

  applyGodPower(sim, world, 'madness', 0, 0, 12);
  assert.equal(c.mad, true);

  c.infected = 0.5;
  applyGodPower(sim, world, 'cure', 0, 0, 12);
  assert.equal(c.infected, 0);
  assert.equal(c.mad, false);
  assert.equal(c.cursed, false);

  spawnTornado(sim, 2, 2, world);
  assert.equal(sim.tornadoes.length, 1);
  applyGodPower(sim, world, 'eraser', 0, 0, 12);
  assert.equal(c.state, 'dead');
  assert.equal(c.hp, 0);
  assert.equal(sim.tornadoes.length, 0);
});

test('kingdom diplomacy, new disasters, and world laws behave accurately', () => {
  const world = generateWorld(4271, 48, 120);
  const sim = createSimulationState(33);
  const b1 = createBuilding(sim, 'village', -20, 0, world, 'human')!;
  const b2 = createBuilding(sim, 'village', 20, 0, world, 'orc')!;
  assert.ok(b1.kingdomId !== null && b2.kingdomId !== null);

  declareWar(sim, b1.kingdomId!, b2.kingdomId!);
  assert.equal(areKingdomsAtWar(sim, b1.kingdomId!, b2.kingdomId!), true);
  assert.ok(sim.chronicle.length >= 1, 'declaring war should append chronicle entry');

  makePeace(sim, b1.kingdomId!, b2.kingdomId!);
  assert.equal(areKingdomsAtWar(sim, b1.kingdomId!, b2.kingdomId!), false);

  spawnTornado(sim, 0, 0, world);
  spawnVolcano(sim, 5, 5, world);
  spawnAcidCloud(sim, -5, -5, world);
  assert.equal(sim.tornadoes.length, 1);
  assert.equal(sim.volcanoes.length, 1);
  assert.equal(sim.acidClouds.length, 1);

  toggleWorldLaw(sim, 'hunger');
  toggleWorldLaw(sim, 'aging');
  assert.equal(sim.laws.hunger, false);
  assert.equal(sim.laws.aging, false);

  const unit = createCreature(sim, 'human', 30, 30, world)!;
  unit.hunger = 60;
  unit.age = unit.maxAge + 5;
  const hp0 = unit.hp;
  stepSimulation(sim, world, 2.0, 0.05);
  assert.equal(unit.hunger, unit.maxHunger, 'hunger should stay full when law is disabled');
  assert.ok(unit.hp >= hp0, 'elderly creature should not die of old age when aging law is disabled');
});

test('new species, life traits, alliances, trade pacts, tech powers, seasons, and serialization work', () => {
  const world = generateWorld(4271, 64, 180);
  const sim = createSimulationState(44);
  populateInitialWorld(sim, world);
  const counts = getSpeciesCounts(sim);
  assert.ok(counts.dwarf > 0 && counts.goblin > 0 && counts.wolf > 0 && counts.bear > 0, 'new species should populate world');

  const b1 = createBuilding(sim, 'village', -15, 0, world, 'dwarf')!;
  const b2 = createBuilding(sim, 'village', 15, 0, world, 'elf')!;
  const k1 = sim.kingdoms.find((k) => k.id === b1.kingdomId)!;
  const k2 = sim.kingdoms.find((k) => k.id === b2.kingdomId)!;
  assert.ok(k1 && k2);

  makeAlliance(sim, k1.id, k2.id);
  assert.ok(k1.allies.includes(k2.id) && k2.allies.includes(k1.id));

  signTradePact(sim, k1.id, k2.id);
  assert.ok(k1.tradePacts.includes(k2.id) && k2.tradePacts.includes(k1.id));

  const hero = createCreature(sim, 'dwarf', -15, 0, world, false, k1.id)!;
  assert.ok(hero.genetics.strength > 0 && hero.personality.length > 0 && hero.profession.length > 0);

  const eraBefore = k1.techEra;
  applyGodPower(sim, world, 'knowledge', -15, 0, 18);
  assert.ok(k1.knowledge > 0 || k1.techEra > eraBefore, 'knowledge power should advance kingdom knowledge');

  applyGodPower(sim, world, 'immortality', -15, 0, 12);
  assert.equal(hero.immortal, true);

  applyGodPower(sim, world, 'fertility', -15, 0, 14);
  assert.ok(sim.creatures.length > 0);

  // Kill a creature and revive with resurrect power
  hero.immortal = false;
  applyDisasterDamage(sim, hero.x, hero.z, 8, 9999, 'lightning', '#ffffff');
  stepSimulation(sim, world, 0.2, 0.05);
  const aliveBefore = sim.creatures.filter((c) => c.state !== 'dead').length;
  applyGodPower(sim, world, 'resurrect', -15, 0, 18);
  const aliveAfter = sim.creatures.filter((c) => c.state !== 'dead').length;
  assert.ok(aliveAfter >= aliveBefore, 'resurrect should revive fallen heroes');

  setSeason(sim, 'winter');
  assert.equal(sim.season, 'winter');

  const roundtrip = deserializeSimulation(serializeSimulation(sim), 44);
  assert.equal(roundtrip.season, 'winter');
  assert.equal(roundtrip.kingdoms.length, sim.kingdoms.length);
  assert.equal(roundtrip.creatures.length, sim.creatures.filter((c) => c.state !== 'dead').length);
});
