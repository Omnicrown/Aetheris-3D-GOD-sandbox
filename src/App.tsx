import { useEffect, useRef, useState } from 'react';
import { GodSandboxEngine, HudSnapshot } from './game/engine';
import { WorldBuildConfig } from './game/worldGen';
import {
  BiomeId,
  BuildingDef,
  DEFAULT_WORLD_PRESET,
  DisasterId,
  DockTab,
  GodPowerId,
  SEASONS,
  SeasonId,
  SpeciesDef,
  SpeciesId,
  TerrainBrushId,
  TimeSpeed,
  WEATHERS,
  WORLD_PRESETS,
  WeatherId,
  WorldAlgorithm,
  WorldLawId,
  WorldPresetId,
  registerCustomBuilding,
  registerCustomSpecies,
} from './game/data';
import { sandboxAudio } from './game/audio';
import { TitleOverlay } from './components/TitleOverlay';
import { HudOverlay } from './components/HudOverlay';
import { CreatorModal } from './components/CreatorModal';
import { AtlasModal, SaveSlotMeta } from './components/AtlasModal';
import { NewMapModal } from './components/NewMapModal';

const STORAGE_KEY = 'aetheris_custom_templates_v1';
const SAVE_SLOT_PREFIX = 'aetheris_world_save_v1_slot_';
const SAVE_META_KEY = 'aetheris_world_save_slots_meta_v1';
const AUTOSAVE_PREF_KEY = 'aetheris_autosave_v1';

function loadSaveSlotMetas(): Array<SaveSlotMeta | null> {
  try {
    const raw = localStorage.getItem(SAVE_META_KEY);
    if (!raw) return [null, null, null];
    const parsed = JSON.parse(raw) as Array<SaveSlotMeta | null>;
    return [parsed[0] ?? null, parsed[1] ?? null, parsed[2] ?? null];
  } catch {
    return [null, null, null];
  }
}

function persistSaveSlotMetas(slots: Array<SaveSlotMeta | null>): void {
  try {
    localStorage.setItem(SAVE_META_KEY, JSON.stringify(slots));
  } catch {
    // ignore storage quota errors
  }
}

function loadAutoSavePref(): boolean {
  try {
    const raw = localStorage.getItem(AUTOSAVE_PREF_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

interface SavedTemplates {
  creatures: SpeciesDef[];
  buildings: BuildingDef[];
}

function loadSavedTemplates(): SavedTemplates {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { creatures: [], buildings: [] };
    const parsed = JSON.parse(raw) as Partial<SavedTemplates>;
    return {
      creatures: Array.isArray(parsed.creatures) ? parsed.creatures : [],
      buildings: Array.isArray(parsed.buildings) ? parsed.buildings : [],
    };
  } catch {
    return { creatures: [], buildings: [] };
  }
}

function saveTemplates(data: SavedTemplates): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage unavailable or full
  }
}

// Re-register any custom Creator templates before rendering
const initialSaved = typeof window !== 'undefined' ? loadSavedTemplates() : { creatures: [], buildings: [] };
initialSaved.creatures.forEach((c) => registerCustomSpecies(c));
initialSaved.buildings.forEach((b) => registerCustomBuilding(b));

const INITIAL_SNAPSHOT: HudSnapshot = {
  year: 1,
  season: 'spring',
  algorithm: 'archipelago',
  timeOfDay: 0.36,
  weather: 'clear',
  population: 0,
  buildingsCount: 0,
  kingdomsCount: 0,
  floodActive: false,
  speciesCounts: {
    human: 0,
    elf: 0,
    dwarf: 0,
    orc: 0,
    goblin: 0,
    animal: 0,
    wolf: 0,
    bear: 0,
    dragon: 0,
    robot: 0,
    alien: 0,
  },
  buildingCounts: {
    village: 0,
    castle: 0,
    city: 0,
    magic_tower: 0,
    spaceship: 0,
  },
  kingdoms: [],
  laws: {
    hunger: true,
    aging: true,
    diplomacy: true,
    rebellions: true,
  },
  chronicle: [],
  seed: 4271,
  preset: DEFAULT_WORLD_PRESET,
  worldSize: WORLD_PRESETS[DEFAULT_WORLD_PRESET].worldSize,
  maxRealms: WORLD_PRESETS[DEFAULT_WORLD_PRESET].maxRealms,
  propCap: WORLD_PRESETS[DEFAULT_WORLD_PRESET].propCap,
  worldStats: {
    landPct: 45,
    waterPct: 55,
    avgTempC: 16,
    biomeCounts: {},
  },
  selected: null,
  followSelected: false,
  possessSelected: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GodSandboxEngine | null>(null);
  const templatesRef = useRef<SavedTemplates>(initialSaved);

  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [mode, setMode] = useState<'title' | 'playing'>(autostart ? 'playing' : 'title');
  const [snapshot, setSnapshot] = useState<HudSnapshot>(INITIAL_SNAPSHOT);
  const [tab, setTab] = useState<DockTab>('inspect');
  const [terrainBrush, setTerrainBrush] = useState<TerrainBrushId>('raise');
  const [paintBiome, setPaintBiome] = useState<BiomeId>('forest');
  const [spawnSpecies, setSpawnSpecies] = useState<SpeciesId>('human');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('village');
  const [selectedDisaster, setSelectedDisaster] = useState<DisasterId>('meteor');
  const [selectedPower, setSelectedPower] = useState<GodPowerId>('bless');
  const [brushRadius, setBrushRadius] = useState<number>(11);
  const [timeSpeed, setTimeSpeed] = useState<TimeSpeed>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [dayCycleActive, setDayCycleActive] = useState<boolean>(true);
  const [hudHidden, setHudHidden] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [realmsOpen, setRealmsOpen] = useState<boolean>(false);
  const [newMapOpen, setNewMapOpen] = useState<boolean>(false);
  const [atlasOpen, setAtlasOpen] = useState<boolean>(false);
  const [creatorOpen, setCreatorOpen] = useState<boolean>(false);
  const [saveSlots, setSaveSlots] = useState<Array<SaveSlotMeta | null>>(() =>
    typeof window !== 'undefined' ? loadSaveSlotMetas() : [null, null, null]
  );
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() =>
    typeof window !== 'undefined' ? loadAutoSavePref() : true
  );
  const [, setRegistryVersion] = useState<number>(0);

  const timeSpeedRef = useRef<TimeSpeed>(1);
  timeSpeedRef.current = timeSpeed;

  const modeRef = useRef<'title' | 'playing'>(mode);
  modeRef.current = mode;

  const creatorOpenRef = useRef<boolean>(false);
  creatorOpenRef.current = creatorOpen;

  const newMapOpenRef = useRef<boolean>(false);
  newMapOpenRef.current = newMapOpen;

  const atlasOpenRef = useRef<boolean>(false);
  atlasOpenRef.current = atlasOpen;

  const snapshotRef = useRef<HudSnapshot>(snapshot);
  snapshotRef.current = snapshot;

  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GodSandboxEngine(
      container,
      {
        onSnapshot: (snap) => setSnapshot(snap),
      },
      autostart ? 'playing' : 'title'
    );
    engineRef.current = engine;

    if (autostart) {
      engine.startGame(false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [autostart]);

  const handleStart = () => {
    setMode('playing');
    document.body.dataset.state = 'playing';
    engineRef.current?.startGame(true);
  };

  const handleSelectTab = (nextTab: DockTab) => {
    setTab(nextTab);
    engineRef.current?.setTab(nextTab);
  };

  const handleSelectTerrainBrush = (brush: TerrainBrushId) => {
    setTerrainBrush(brush);
    engineRef.current?.setTerrainBrush(brush);
  };

  const handleSelectPaintBiome = (b: BiomeId) => {
    setPaintBiome(b);
    engineRef.current?.setPaintBiome(b);
  };

  const handleSelectSpecies = (s: SpeciesId) => {
    setSpawnSpecies(s);
    engineRef.current?.setSpawnSpecies(s);
  };

  const handleSelectBuilding = (id: string) => {
    setSelectedBuilding(id);
    engineRef.current?.setSelectedBuilding(id);
  };

  const handleSelectDisaster = (d: DisasterId) => {
    setSelectedDisaster(d);
    engineRef.current?.setSelectedDisaster(d);
  };

  const handleSelectPower = (p: GodPowerId) => {
    setSelectedPower(p);
    engineRef.current?.setSelectedPower(p);
  };

  const handleToggleFavorite = () => {
    engineRef.current?.toggleFavoriteSelected();
  };

  const handleDeclareWar = (a: number, b: number) => {
    engineRef.current?.declareWarBetween(a, b);
  };

  const handleMakePeace = (a: number, b: number) => {
    engineRef.current?.makePeaceBetween(a, b);
  };

  const handleMakeAlliance = (a: number, b: number) => {
    engineRef.current?.makeAllianceBetween(a, b);
  };

  const handleSignTradePact = (a: number, b: number) => {
    engineRef.current?.signTradePactBetween(a, b);
  };

  const handleToggleLaw = (law: WorldLawId) => {
    engineRef.current?.toggleLaw(law);
  };

  const handleFocusKingdom = (kingdomId: number) => {
    engineRef.current?.focusKingdom(kingdomId);
  };

  const handleBrushRadius = (r: number) => {
    setBrushRadius(r);
    engineRef.current?.setBrushRadius(r);
  };

  const handleTimeSpeed = (sp: TimeSpeed) => {
    setTimeSpeed(sp);
    engineRef.current?.setTimeSpeed(sp);
  };

  const handleCycleWeather = () => {
    const idx = WEATHERS.findIndex((w) => w.id === snapshot.weather);
    const next: WeatherId = WEATHERS[(idx + 1) % WEATHERS.length].id;
    engineRef.current?.setWeather(next);
  };

  const handleCycleSeason = () => {
    const idx = SEASONS.findIndex((s) => s.id === snapshot.season);
    const next: SeasonId = SEASONS[(idx + 1) % SEASONS.length].id;
    engineRef.current?.setSeason(next);
  };

  const handleToggleMute = () => {
    const next = sandboxAudio.toggleMute();
    setMuted(next);
  };

  const handleToggleDayCycle = () => {
    const next = engineRef.current?.toggleDayCycle() ?? true;
    setDayCycleActive(next);
  };

  const handleJumpTimeOfDay = () => {
    const isNight = snapshot.timeOfDay < 0.22 || snapshot.timeOfDay > 0.78;
    engineRef.current?.setTimeOfDay(isNight ? 0.36 : 0.94);
  };

  const handleRegenerateWorld = () => {
    engineRef.current?.regenerateWorld();
  };

  const handleGenerateWorldCustom = (
    seed: number,
    algorithm: WorldAlgorithm,
    preset?: WorldPresetId
  ) => {
    engineRef.current?.rebuildWorld({ seed, algorithm, preset });
  };

  const handleRebuildWorld = (config: WorldBuildConfig) => {
    engineRef.current?.rebuildWorld(config);
  };

  const handleSaveSlot = (slot: number, labelPrefix = 'World') => {
    const engine = engineRef.current;
    if (!engine || slot < 1 || slot > 3) return;
    const json = engine.exportWorldSave();
    try {
      localStorage.setItem(`${SAVE_SLOT_PREFIX}${slot}`, json);
      const snap = snapshotRef.current;
      const meta: SaveSlotMeta = {
        slot,
        label: `${labelPrefix} #${snap.seed}`,
        seed: snap.seed,
        algorithm: snap.algorithm,
        preset: snap.preset,
        year: snap.year,
        population: snap.population,
        savedAt: new Date().toISOString(),
      };
      setSaveSlots((prev) => {
        const next = [...prev];
        next[slot - 1] = meta;
        persistSaveSlotMetas(next);
        return next;
      });
    } catch {
      // ignore storage quota errors
    }
  };

  const handleLoadSlot = (slot: number): boolean => {
    const engine = engineRef.current;
    if (!engine || slot < 1 || slot > 3) return false;
    try {
      const raw = localStorage.getItem(`${SAVE_SLOT_PREFIX}${slot}`);
      if (!raw) return false;
      return engine.importWorldSave(raw);
    } catch {
      return false;
    }
  };

  const handleDeleteSlot = (slot: number) => {
    if (slot < 1 || slot > 3) return;
    try {
      localStorage.removeItem(`${SAVE_SLOT_PREFIX}${slot}`);
    } catch {
      // ignore
    }
    setSaveSlots((prev) => {
      const next = [...prev];
      next[slot - 1] = null;
      persistSaveSlotMetas(next);
      return next;
    });
  };

  const handleToggleAutoSave = () => {
    setAutoSaveEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTOSAVE_PREF_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleExportJson = (): string => {
    return engineRef.current?.exportWorldSave() ?? '';
  };

  const handleImportJson = (raw: string): boolean => {
    return engineRef.current?.importWorldSave(raw) ?? false;
  };

  // Periodic background auto-save to Slot 1
  useEffect(() => {
    if (mode !== 'playing' || !autoSaveEnabled) return;
    const timer = window.setInterval(() => {
      handleSaveSlot(1, 'Auto');
    }, 45000);
    return () => window.clearInterval(timer);
  }, [mode, autoSaveEnabled]);

  const handleSaveCreature = (def: SpeciesDef, spawnNow: boolean) => {
    registerCustomSpecies(def);
    templatesRef.current = {
      ...templatesRef.current,
      creatures: [...templatesRef.current.creatures, def],
    };
    saveTemplates(templatesRef.current);
    setSpawnSpecies(def.id);
    setRegistryVersion((v) => v + 1);
    setCreatorOpen(false);
    setTab('life');
    if (spawnNow) {
      engineRef.current?.spawnCustomNow('creature', def.id);
    } else {
      engineRef.current?.setSpawnSpecies(def.id);
      engineRef.current?.setTab('life');
    }
  };

  const handleSaveBuilding = (def: BuildingDef, spawnNow: boolean) => {
    registerCustomBuilding(def);
    templatesRef.current = {
      ...templatesRef.current,
      buildings: [...templatesRef.current.buildings, def],
    };
    saveTemplates(templatesRef.current);
    setSelectedBuilding(def.id);
    setRegistryVersion((v) => v + 1);
    setCreatorOpen(false);
    setTab('objects');
    if (spawnNow) {
      engineRef.current?.spawnCustomNow('building', def.id);
    } else {
      engineRef.current?.setSelectedBuilding(def.id);
      engineRef.current?.setTab('objects');
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (modeRef.current === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (creatorOpenRef.current) {
        if (e.code === 'Escape') setCreatorOpen(false);
        return;
      }

      if (newMapOpenRef.current) {
        if (e.code === 'Escape') setNewMapOpen(false);
        return;
      }

      if (atlasOpenRef.current) {
        if (e.code === 'Escape') setAtlasOpen(false);
        return;
      }

      switch (e.code) {
        case 'Space': {
          e.preventDefault();
          const next: TimeSpeed = timeSpeedRef.current === 0 ? 1 : 0;
          setTimeSpeed(next);
          engineRef.current?.setTimeSpeed(next);
          break;
        }
        case 'Digit1':
          handleSelectTab('inspect');
          break;
        case 'Digit2':
          handleSelectTab('terrain');
          break;
        case 'Digit3':
          handleSelectTab('life');
          break;
        case 'Digit4':
          handleSelectTab('objects');
          break;
        case 'Digit5':
          handleSelectTab('disasters');
          break;
        case 'Digit6':
          handleSelectTab('powers');
          break;
        case 'KeyA':
          if (!snapshotRef.current.possessSelected) {
            setAtlasOpen((v) => !v);
          }
          break;
        case 'KeyR':
          setRealmsOpen((v) => !v);
          break;
        case 'KeyC':
          setCreatorOpen(true);
          break;
        case 'KeyM':
          handleToggleMute();
          break;
        case 'KeyH':
          setHudHidden((v) => !v);
          break;
        case 'Escape':
          setRealmsOpen(false);
          setNewMapOpen(false);
          setAtlasOpen(false);
          engineRef.current?.clearSelection();
          handleSelectTab('inspect');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0d131a]">
      <div
        ref={mountRef}
        data-testid="world-canvas-container"
        className="w-full h-full"
      />

      {mode === 'title' ? (
        <TitleOverlay onStart={handleStart} />
      ) : (
        <HudOverlay
          snapshot={snapshot}
          tab={tab}
          terrainBrush={terrainBrush}
          paintBiome={paintBiome}
          spawnSpecies={spawnSpecies}
          selectedBuilding={selectedBuilding}
          selectedDisaster={selectedDisaster}
          selectedPower={selectedPower}
          brushRadius={brushRadius}
          timeSpeed={timeSpeed}
          muted={muted}
          dayCycleActive={dayCycleActive}
          hudHidden={hudHidden}
          dockCollapsed={dockCollapsed}
          realmsOpen={realmsOpen}
          onSelectTab={handleSelectTab}
          onSelectTerrainBrush={handleSelectTerrainBrush}
          onSelectPaintBiome={handleSelectPaintBiome}
          onSelectSpecies={handleSelectSpecies}
          onSelectBuilding={handleSelectBuilding}
          onSelectDisaster={handleSelectDisaster}
          onSelectPower={handleSelectPower}
          onBrushRadius={handleBrushRadius}
          onTimeSpeed={handleTimeSpeed}
          onCycleWeather={handleCycleWeather}
          onCycleSeason={handleCycleSeason}
          onToggleMute={handleToggleMute}
          onToggleDayCycle={handleToggleDayCycle}
          onJumpTimeOfDay={handleJumpTimeOfDay}
          onRegenerateWorld={handleRegenerateWorld}
          onToggleHudHidden={() => setHudHidden((v) => !v)}
          onToggleDockCollapsed={() => setDockCollapsed((v) => !v)}
          onToggleRealms={() => setRealmsOpen((v) => !v)}
          onOpenNewMap={() => setNewMapOpen(true)}
          onOpenAtlas={() => setAtlasOpen(true)}
          onOpenCreator={() => setCreatorOpen(true)}
          onCloseInspector={() => engineRef.current?.clearSelection()}
          onToggleFollow={() => engineRef.current?.toggleFollowSelected()}
          onTogglePossess={() => engineRef.current?.togglePossessSelected()}
          onToggleFavorite={handleToggleFavorite}
          onDeclareWar={handleDeclareWar}
          onMakePeace={handleMakePeace}
          onToggleLaw={handleToggleLaw}
          onFocusKingdom={handleFocusKingdom}
        />
      )}

      {atlasOpen && (
        <AtlasModal
          snapshot={snapshot}
          saveSlots={saveSlots}
          autoSaveEnabled={autoSaveEnabled}
          onClose={() => setAtlasOpen(false)}
          onOpenNewMap={() => setNewMapOpen(true)}
          onGenerateWorld={handleGenerateWorldCustom}
          onSaveSlot={(slot) => handleSaveSlot(slot)}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onToggleAutoSave={handleToggleAutoSave}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onDeclareWar={handleDeclareWar}
          onMakePeace={handleMakePeace}
          onMakeAlliance={handleMakeAlliance}
          onSignTradePact={handleSignTradePact}
          onToggleLaw={handleToggleLaw}
          onFocusKingdom={handleFocusKingdom}
        />
      )}

      {newMapOpen && (
        <NewMapModal
          currentSeed={snapshot.seed}
          currentPreset={snapshot.preset}
          currentAlgorithm={snapshot.algorithm}
          onClose={() => setNewMapOpen(false)}
          onGenerate={handleRebuildWorld}
        />
      )}

      {creatorOpen && (
        <CreatorModal
          onClose={() => setCreatorOpen(false)}
          onSaveCreature={handleSaveCreature}
          onSaveBuilding={handleSaveBuilding}
        />
      )}
    </main>
  );
}
