import React from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Crosshair,
  Crown,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Globe2,
  Handshake,
  Map as MapIcon,
  Moon,
  Mountain,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ScrollText,
  Sparkles,
  Star,
  Sun,
  Swords,
  TrendingDown,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  BUILDINGS_LIST,
  BiomeId,
  DISASTERS,
  DisasterId,
  DockTab,
  GOD_POWERS,
  GodPowerId,
  PAINTABLE_BIOMES,
  SPECIES_LIST,
  SeasonId,
  SpeciesId,
  TIME_SPEEDS,
  TerrainBrushId,
  TimeSpeed,
  WORLD_LAWS,
  WeatherId,
  WorldLawId,
} from '../game/data';
import { HudSnapshot } from '../game/engine';

interface HudOverlayProps {
  snapshot: HudSnapshot;
  tab: DockTab;
  terrainBrush: TerrainBrushId;
  paintBiome: BiomeId;
  spawnSpecies: SpeciesId;
  selectedBuilding: string;
  selectedDisaster: DisasterId;
  selectedPower: GodPowerId;
  brushRadius: number;
  timeSpeed: TimeSpeed;
  muted: boolean;
  dayCycleActive: boolean;
  hudHidden: boolean;
  dockCollapsed: boolean;
  realmsOpen: boolean;
  onSelectTab: (tab: DockTab) => void;
  onSelectTerrainBrush: (brush: TerrainBrushId) => void;
  onSelectPaintBiome: (biome: BiomeId) => void;
  onSelectSpecies: (s: SpeciesId) => void;
  onSelectBuilding: (id: string) => void;
  onSelectDisaster: (d: DisasterId) => void;
  onSelectPower: (p: GodPowerId) => void;
  onBrushRadius: (r: number) => void;
  onTimeSpeed: (speed: TimeSpeed) => void;
  onCycleWeather: () => void;
  onCycleSeason: () => void;
  onToggleMute: () => void;
  onToggleDayCycle: () => void;
  onJumpTimeOfDay: () => void;
  onRegenerateWorld: () => void;
  onToggleHudHidden: () => void;
  onToggleDockCollapsed: () => void;
  onToggleRealms: () => void;
  onOpenNewMap: () => void;
  onOpenAtlas: () => void;
  onOpenCreator: () => void;
  onCloseInspector: () => void;
  onToggleFollow: () => void;
  onTogglePossess: () => void;
  onToggleFavorite: () => void;
  onDeclareWar: (a: number, b: number) => void;
  onMakePeace: (a: number, b: number) => void;
  onToggleLaw: (law: WorldLawId) => void;
  onFocusKingdom: (kingdomId: number) => void;
}

function formatClock(t: number): string {
  const totalMinutes = Math.floor((((t % 1) + 1) % 1) * 24 * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function stateLabel(s: string): string {
  switch (s) {
    case 'seek_food':
      return 'Foraging';
    case 'hunt':
      return 'Hunting';
    case 'attack':
      return 'Fighting';
    case 'flee':
      return 'Fleeing';
    case 'trade':
      return 'Trading';
    case 'build':
      return 'Building';
    case 'rest':
      return 'Resting';
    default:
      return 'Wandering';
  }
}

const TABS: Array<{ id: DockTab; label: string; hotkey: string }> = [
  { id: 'inspect', label: 'Inspect', hotkey: '1' },
  { id: 'terrain', label: 'Terrain', hotkey: '2' },
  { id: 'life', label: 'Life', hotkey: '3' },
  { id: 'objects', label: 'Objects', hotkey: '4' },
  { id: 'disasters', label: 'Disasters', hotkey: '5' },
  { id: 'powers', label: 'Powers', hotkey: '6' },
];

const TERRAIN_BRUSHES: Array<{ id: TerrainBrushId; label: string }> = [
  { id: 'raise', label: 'Raise' },
  { id: 'lower', label: 'Lower' },
  { id: 'biome', label: 'Biome' },
  { id: 'water', label: 'Water' },
  { id: 'lava', label: 'Lava' },
];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  snapshot,
  tab,
  terrainBrush,
  paintBiome,
  spawnSpecies,
  selectedBuilding,
  selectedDisaster,
  selectedPower,
  brushRadius,
  timeSpeed,
  muted,
  dayCycleActive,
  hudHidden,
  dockCollapsed,
  realmsOpen,
  onSelectTab,
  onSelectTerrainBrush,
  onSelectPaintBiome,
  onSelectSpecies,
  onSelectBuilding,
  onSelectDisaster,
  onSelectPower,
  onBrushRadius,
  onTimeSpeed,
  onCycleWeather,
  onCycleSeason,
  onToggleMute,
  onToggleDayCycle,
  onJumpTimeOfDay,
  onRegenerateWorld,
  onToggleHudHidden,
  onToggleDockCollapsed,
  onToggleRealms,
  onOpenNewMap,
  onOpenAtlas,
  onOpenCreator,
  onCloseInspector,
  onToggleFollow,
  onTogglePossess,
  onToggleFavorite,
  onDeclareWar,
  onMakePeace,
  onToggleLaw,
  onFocusKingdom,
}) => {
  const isNight = snapshot.timeOfDay < 0.22 || snapshot.timeOfDay > 0.78;
  const WeatherIcon =
    snapshot.weather === 'rain'
      ? CloudRain
      : snapshot.weather === 'storm'
      ? CloudLightning
      : snapshot.weather === 'snow'
      ? CloudSnow
      : snapshot.weather === 'drought'
      ? Sun
      : CloudSun;
  const weatherLabel: Record<WeatherId, string> = {
    clear: 'Clear',
    rain: 'Rain',
    storm: 'Storm',
    snow: 'Snow',
    drought: 'Drought',
  };
  const seasonLabel: Record<SeasonId, string> = {
    spring: 'Spring',
    summer: 'Summer',
    autumn: 'Autumn',
    winter: 'Winter',
  };

  if (hudHidden) {
    return (
      <div className="fixed top-2 right-2 z-20 pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleHudHidden();
          }}
          aria-label="Show HUD"
          className="hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#f0ede6] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer"
        >
          <Eye className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2">
      {/* Slim Single-Row Top Bar (max-height: 40px, 8px padding) */}
      <div
        data-testid="hud-topbar"
        className="flex items-center justify-between gap-2 max-h-[40px] w-full min-w-0"
      >
        {/* Left Compact Pill: AETHERIS + single-line tabular stats */}
        <div className="hud-surface h-8 max-h-[40px] rounded-lg px-2.5 flex items-center gap-2 pointer-events-auto min-w-0 shrink-0">
          <span className="font-display text-[11px] sm:text-xs font-bold tracking-[0.12em] text-[#f5efe2] whitespace-nowrap">
            AETHERIS
          </span>
          {snapshot.floodActive && (
            <span className="text-[10px] font-semibold text-[#64c8f5] tracking-wider uppercase whitespace-nowrap">
              Flood
            </span>
          )}
          <span aria-hidden="true" className="w-px h-3.5 bg-[#e9c46a]/30 shrink-0" />
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#dbe2ea] font-mono-num whitespace-nowrap">
            <span>Yr {snapshot.year}</span>
            <span aria-hidden="true" className="text-[#e9c46a]/55">·</span>
            <button
              type="button"
              tabIndex={-1}
              data-testid="season-toggle"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleSeason();
              }}
              title="Click to cycle season"
              className="hover:text-[#e9c46a] transition-colors cursor-pointer"
            >
              {seasonLabel[snapshot.season]}
            </button>
            <span aria-hidden="true" className="text-[#e9c46a]/55">·</span>
            <span>{formatClock(snapshot.timeOfDay)}</span>
            <span aria-hidden="true" className="text-[#e9c46a]/55">·</span>
            <span data-testid="population-count">{snapshot.population} Pop</span>
          </div>
        </div>

        {/* Right Scrollable Pill Strip (Atlas + Realms pills, 32x32 icon-only utilities) */}
        <div
          data-testid="hud-top-actions"
          className="flex items-center gap-1.5 pointer-events-auto min-w-0 overflow-x-auto no-scrollbar max-h-[40px]"
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="new-map-toggle"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenNewMap();
            }}
            aria-label="Create new map"
            title="New Map"
            className="hud-surface h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-medium text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MapIcon className="w-3.5 h-3.5 text-[#e9c46a] shrink-0" />
            <span>New Map</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="atlas-toggle"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAtlas();
            }}
            aria-label="Open World Atlas, Statistics & Saves"
            title="World Atlas, Stats & Saves [A]"
            className="hud-surface h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-medium text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe2 className="w-3.5 h-3.5 text-[#5ec7f5] shrink-0" />
            <span>Atlas</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="realms-toggle"
            aria-pressed={realmsOpen}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleRealms();
            }}
            aria-label="Toggle Realms, Diplomacy & World Laws"
            title="Realms & World Laws [R]"
            className={`h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              realmsOpen
                ? 'bg-[#e9c46a] text-[#0f1722] font-semibold border border-[#e9c46a]'
                : 'hud-surface text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70'
            }`}
          >
            <Crown className={`w-3.5 h-3.5 shrink-0 ${realmsOpen ? 'text-[#0f1722]' : 'text-[#e9c46a]'}`} />
            <span>Realms</span>
            <span className={`font-mono-num text-[10px] ${realmsOpen ? 'text-[#0f1722]/80' : 'text-[#c7d0da]'}`}>
              {snapshot.kingdoms.length}
            </span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            aria-label={`Weather: ${weatherLabel[snapshot.weather]}. Click to change.`}
            title={`Weather: ${weatherLabel[snapshot.weather]}`}
            data-testid="weather-toggle"
            className="hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer shrink-0"
          >
            <WeatherIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onJumpTimeOfDay();
            }}
            aria-label={isNight ? 'Switch to daytime' : 'Switch to night'}
            title={isNight ? 'Jump to Day' : 'Jump to Night'}
            className="hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer shrink-0"
          >
            {isNight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleDayCycle();
            }}
            aria-label={dayCycleActive ? 'Freeze sun cycle' : 'Resume sun cycle'}
            title={dayCycleActive ? 'Freeze Day/Night' : 'Resume Day/Night'}
            className={`hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-mono-num font-medium transition-colors cursor-pointer shrink-0 ${
              dayCycleActive
                ? 'text-[#e9c46a] hover:border-[#e9c46a]/70'
                : 'text-[#8c96a4] hover:text-[#f0ede6]'
            }`}
          >
            {dayCycleActive ? '24h' : 'OFF'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute / Unmute [M]"
            className="hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#8c96a4]" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRegenerateWorld();
            }}
            aria-label="Generate new world"
            title="New World Seed"
            className="hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHudHidden();
            }}
            aria-label="Hide HUD"
            title="Cinema Mode [H]"
            className="hud-surface w-8 h-8 rounded-lg flex items-center justify-center text-[#e6e0d3] hover:text-[#e9c46a] hover:border-[#e9c46a]/70 transition-colors cursor-pointer shrink-0"
          >
            <EyeOff className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Realms, Diplomacy, World Laws & Chronicle Panel */}
      {realmsOpen && (
        <div
          data-testid="realms-panel"
          className={`fixed top-[52px] right-2 z-20 pointer-events-auto hud-surface-strong w-[290px] sm:w-[330px] rounded-lg flex flex-col overflow-hidden text-[#f0ede6] ${
            !dockCollapsed && tab !== 'inspect'
              ? 'max-h-[calc(100vh-168px)]'
              : 'max-h-[calc(100vh-118px)]'
          }`}
        >
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#e9c46a]" />
              <h2 className="font-display text-xs font-semibold tracking-[0.12em] uppercase text-[#f5efe2]">
                Realms & Laws
              </h2>
            </div>
            <button
              type="button"
              onClick={onToggleRealms}
              aria-label="Close Realms panel"
              className="w-6 h-6 rounded flex items-center justify-center text-[#b4c0cd] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-y-auto p-3 space-y-3.5">
            {/* Kingdoms & Diplomacy */}
            <section>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[#9aa8b8]">
                  Kingdoms ({snapshot.kingdoms.length})
                </span>
                {snapshot.kingdoms.some((k) => k.wars.length > 0) && (
                  <span className="text-[10px] text-[#f08378] flex items-center gap-1 font-medium">
                    <Swords className="w-3 h-3" /> Active War
                  </span>
                )}
              </div>
              {snapshot.kingdoms.length === 0 ? (
                <p className="text-[11px] text-[#8e9cac] italic">No active realms founded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {snapshot.kingdoms.map((k) => {
                    const warTargets = k.wars
                      .map((id) => snapshot.kingdoms.find((other) => other.id === id))
                      .filter((x): x is NonNullable<typeof x> => Boolean(x));
                    const peacefulRival = snapshot.kingdoms.find(
                      (other) => other.id !== k.id && !k.wars.includes(other.id)
                    );
                    return (
                      <div
                        key={k.id}
                        className="rounded border border-white/10 bg-white/[0.03] px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onFocusKingdom(k.id)}
                            className="flex items-center gap-2 min-w-0 text-left hover:text-[#f5e3be] cursor-pointer"
                            title={`Focus camera on ${k.name}`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: k.color }}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-medium truncate">{k.name}</span>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            {warTargets.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onMakePeace(k.id, warTargets[0].id)}
                                title={`Make peace with ${warTargets[0].name}`}
                                className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#1f3d2f] border border-[#59e0a6]/40 text-[#9df0cb] hover:bg-[#274d3b] flex items-center gap-1 cursor-pointer"
                              >
                                <Handshake className="w-2.5 h-2.5" />
                                Peace
                              </button>
                            )}
                            {peacefulRival && (
                              <button
                                type="button"
                                data-testid={`declare-war-${k.id}`}
                                onClick={() => onDeclareWar(k.id, peacefulRival.id)}
                                title={`Declare war on ${peacefulRival.name}`}
                                className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#3b1e1f] border border-[#e85d5d]/40 text-[#f7a8a3] hover:bg-[#4d2628] flex items-center gap-1 cursor-pointer"
                              >
                                <Swords className="w-2.5 h-2.5" />
                                War
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-[#9aa8b8] font-mono-num">
                          <span>{k.speciesName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{k.population} pop</span>
                          <span aria-hidden="true">·</span>
                          <span>{k.settlements} sites</span>
                          <span aria-hidden="true">·</span>
                          <span>{k.wealth}g</span>
                        </div>
                        {warTargets.length > 0 && (
                          <div className="mt-1 text-[10px] text-[#f2958c]">
                            At war with {warTargets.map((w) => w.name).join(', ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* World Laws */}
            <section className="pt-2.5 border-t border-white/10">
              <div className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[#9aa8b8] mb-1.5">
                World Laws
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WORLD_LAWS.map((law) => {
                  const enabled = snapshot.laws[law.id];
                  return (
                    <button
                      key={law.id}
                      type="button"
                      data-testid={`law-${law.id}`}
                      aria-pressed={enabled}
                      onClick={() => onToggleLaw(law.id)}
                      title={law.desc}
                      className={`px-2 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                        enabled
                          ? 'bg-[#212e3c] border-[#d8b26e]/60 text-[#f5efe2]'
                          : 'bg-white/[0.02] border-white/10 text-[#7d8a99] hover:text-[#c7d0da]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium truncate">{law.label}</span>
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            enabled ? 'bg-[#d8b26e]' : 'bg-white/20'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Chronicle */}
            <section className="pt-2.5 border-t border-white/10">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase text-[#9aa8b8] mb-1.5">
                <ScrollText className="w-3 h-3" />
                <span>Chronicle</span>
              </div>
              {snapshot.chronicle.length === 0 ? (
                <p className="text-[11px] text-[#8e9cac] italic">History awaits your command.</p>
              ) : (
                <ul className="space-y-1 max-h-36 overflow-y-auto pr-1">
                  {snapshot.chronicle.slice(0, 10).map((entry) => (
                    <li
                      key={entry.id}
                      className="text-[11px] leading-snug text-[#c7d0da] flex items-start gap-1.5"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: entry.color }}
                        aria-hidden="true"
                      />
                      <span className="font-mono-num text-[#8e9cac] shrink-0">Yr {entry.year}</span>
                      <span className="min-w-0 break-words">{entry.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Bottom Area: Inspector Card + Unified Tabbed Control Dock */}
      <div className="flex flex-col items-center gap-2">
        {/* Selected Entity Inspector (Creature OR Building) */}
        {snapshot.selected && (
          <div
            data-testid="entity-inspector"
            className="hud-surface-strong pointer-events-auto self-start w-[274px] sm:w-[306px] rounded-md p-3.5 text-[#f0ede6]"
          >
            <div className="flex items-start justify-between gap-2 mb-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: snapshot.selected.swatch }}
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-semibold text-[#f5efe2] truncate">
                    {snapshot.selected.name}
                  </h2>
                </div>
                <div className="text-[11px] text-[#b4c0cd] mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>
                    {snapshot.selected.kind === 'creature'
                      ? `${snapshot.selected.speciesName} · ${snapshot.selected.lifeStage} · ${snapshot.selected.profession}`
                      : snapshot.selected.typeName}
                  </span>
                  {snapshot.selected.kind === 'creature' && snapshot.selected.isRuler && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#ffd86b] font-medium">Ruler</span>
                    </>
                  )}
                  {snapshot.selected.kingdomName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#d8b26e]">{snapshot.selected.kingdomName}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {snapshot.selected.kind === 'creature' && (
                  <>
                    <button
                      type="button"
                      data-testid="possess-toggle"
                      aria-pressed={snapshot.possessSelected}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTogglePossess();
                      }}
                      aria-label={snapshot.possessSelected ? 'Stop possessing creature' : 'Possess creature (WASD move)'}
                      title="Possess (WASD move)"
                      className={`w-7 h-7 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                        snapshot.possessSelected
                          ? 'bg-[#5ec7f5] text-[#10161e] border-[#5ec7f5]'
                          : 'border-white/15 text-[#c7d0da] hover:text-[#5ec7f5]'
                      }`}
                    >
                      <Gamepad2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid="favorite-toggle"
                      aria-pressed={snapshot.selected.favorite}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleFavorite();
                      }}
                      aria-label={snapshot.selected.favorite ? 'Remove favorite mark' : 'Mark as favorite'}
                      title={snapshot.selected.favorite ? 'Unfavorite' : 'Favorite (golden halo)'}
                      className={`w-7 h-7 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                        snapshot.selected.favorite
                          ? 'bg-[#3d3119] text-[#ffd86b] border-[#ffd86b]'
                          : 'border-white/15 text-[#c7d0da] hover:text-[#ffd86b]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${snapshot.selected.favorite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleFollow();
                      }}
                      aria-label={snapshot.followSelected ? 'Stop following creature' : 'Follow creature'}
                      title="Follow Camera"
                      className={`w-7 h-7 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                        snapshot.followSelected
                          ? 'bg-[#d8b26e] text-[#10161e] border-[#d8b26e]'
                          : 'border-white/15 text-[#c7d0da] hover:text-white'
                      }`}
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCloseInspector();
                  }}
                  aria-label="Close inspector"
                  className="w-7 h-7 rounded flex items-center justify-center border border-white/15 text-[#c7d0da] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {snapshot.selected.kind === 'creature' ? (
              <>
                {snapshot.possessSelected && (
                  <div className="mb-2 px-2 py-1 rounded bg-[#1b3242] border border-[#5ec7f5]/50 text-[#a8e4fc] text-[10px] font-medium">
                    Possessing — Move with W A S D or Arrow keys
                  </div>
                )}
                {(snapshot.selected.immortal ||
                  snapshot.selected.infected > 0 ||
                  snapshot.selected.blessed ||
                  snapshot.selected.cursed ||
                  snapshot.selected.mad) && (
                  <div className="mb-2 flex flex-wrap gap-1.5 text-[10px] font-medium">
                    {snapshot.selected.immortal && (
                      <span className="px-1.5 py-0.5 rounded bg-[#362e18] border border-[#ffe89c]/45 text-[#ffe89c]">
                        Immortal
                      </span>
                    )}
                    {snapshot.selected.blessed && (
                      <span className="px-1.5 py-0.5 rounded bg-[#3d3119] border border-[#ffd86b]/40 text-[#ffe082]">
                        Blessed
                      </span>
                    )}
                    {snapshot.selected.cursed && (
                      <span className="px-1.5 py-0.5 rounded bg-[#2d1d3d] border border-[#b07ae6]/40 text-[#d8b6fa]">
                        Cursed
                      </span>
                    )}
                    {snapshot.selected.mad && (
                      <span className="px-1.5 py-0.5 rounded bg-[#421a20] border border-[#e84b5a]/40 text-[#ffa3ad]">
                        Mad
                      </span>
                    )}
                    {snapshot.selected.infected > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#234721] border border-[#6ee067]/40 text-[#8ef089]">
                        Plague {Math.round(snapshot.selected.infected * 100)}%
                      </span>
                    )}
                  </div>
                )}
                <div className="space-y-2 mb-2.5">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#b4c0cd]">Health ({stateLabel(snapshot.selected.state)})</span>
                      <span className="font-mono-num text-[#f0ede6]">
                        {snapshot.selected.hp} / {snapshot.selected.maxHp}
                      </span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#c9594e]"
                        style={{ width: `${Math.max(0, Math.min(100, (snapshot.selected.hp / snapshot.selected.maxHp) * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#b4c0cd]">Hunger</span>
                      <span className="font-mono-num text-[#f0ede6]">{snapshot.selected.hunger}%</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#6fbf73]"
                        style={{ width: `${Math.max(0, Math.min(100, snapshot.selected.hunger))}%` }}
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-[11px]">
                  <div>
                    <div className="text-[#8e9cac]">Age</div>
                    <div className="font-mono-num text-[#f0ede6] font-medium">
                      {snapshot.selected.immortal ? `${snapshot.selected.age}/∞` : `${snapshot.selected.age}/${snapshot.selected.maxAge}`}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e9cac]">Speed</div>
                    <div className="font-mono-num text-[#f0ede6] font-medium">
                      {snapshot.selected.speed} m/s
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e9cac]">Victories</div>
                    <div className="font-mono-num text-[#f0ede6] font-medium">
                      {snapshot.selected.kills}
                    </div>
                  </div>
                </div>

                {/* Individual Life Details & Genetics */}
                <div className="grid grid-cols-3 gap-2 pt-2 mt-2 border-t border-white/10 text-[10px]">
                  <div>
                    <div className="text-[#8e9cac]">Nature</div>
                    <div className="text-[#e2e7ee] truncate">{snapshot.selected.personality}</div>
                  </div>
                  <div>
                    <div className="text-[#8e9cac]">Intellect</div>
                    <div className="font-mono-num text-[#e2e7ee]">{snapshot.selected.intelligence}</div>
                  </div>
                  <div>
                    <div className="text-[#8e9cac]">Gold / Kin</div>
                    <div className="font-mono-num text-[#e2e7ee]">
                      {snapshot.selected.gold}g · {snapshot.selected.childrenCount}
                    </div>
                  </div>
                </div>

                <div className="pt-2 mt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[10px] text-[#8e9cac] mb-1">
                    <span>Genetics</span>
                    <span className="truncate max-w-[160px] text-[#b4c0cd]">{snapshot.selected.religion}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-center font-mono-num text-[10px]">
                    <div className="rounded bg-white/[0.04] py-0.5">
                      <div className="text-[#8e9cac] text-[9px]">STR</div>
                      <div className="text-[#e6e0d3]">{Math.round(snapshot.selected.genetics.strength * 100)}</div>
                    </div>
                    <div className="rounded bg-white/[0.04] py-0.5">
                      <div className="text-[#8e9cac] text-[9px]">LON</div>
                      <div className="text-[#e6e0d3]">{Math.round(snapshot.selected.genetics.longevity * 100)}</div>
                    </div>
                    <div className="rounded bg-white/[0.04] py-0.5">
                      <div className="text-[#8e9cac] text-[9px]">INT</div>
                      <div className="text-[#e6e0d3]">{Math.round(snapshot.selected.genetics.intellect * 100)}</div>
                    </div>
                    <div className="rounded bg-white/[0.04] py-0.5">
                      <div className="text-[#8e9cac] text-[9px]">RES</div>
                      <div className="text-[#e6e0d3]">{Math.round(snapshot.selected.genetics.diseaseResist * 100)}</div>
                    </div>
                    <div className="rounded bg-white/[0.04] py-0.5">
                      <div className="text-[#8e9cac] text-[9px]">TOL</div>
                      <div className="text-[#e6e0d3]">{Math.round(snapshot.selected.genetics.climateTol * 100)}</div>
                    </div>
                  </div>
                </div>

                {snapshot.selected.memories.length > 0 && (
                  <div className="pt-2 mt-2 border-t border-white/10 text-[10px] text-[#9aa8b8] space-y-0.5">
                    {snapshot.selected.memories.slice(0, 2).map((mem, idx) => (
                      <div key={idx} className="truncate">
                        • {mem}
                      </div>
                    ))}
                  </div>
                )}

                {snapshot.selected.traits.length > 0 && (
                  <div className="text-[10px] text-[#b4c0cd] mt-1.5">
                    {snapshot.selected.traits.join(' · ')}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="space-y-2 mb-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#b4c0cd]">Structure Integrity</span>
                      <span className="font-mono-num text-[#f0ede6]">
                        {snapshot.selected.hp} / {snapshot.selected.maxHp}
                      </span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#d8b26e]"
                        style={{ width: `${Math.max(0, Math.min(100, (snapshot.selected.hp / snapshot.selected.maxHp) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-[11px]">
                  <div>
                    <div className="text-[#8e9cac]">Residents</div>
                    <div className="font-mono-num text-[#f0ede6] font-medium">
                      {snapshot.selected.residents}/{snapshot.selected.capacity}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e9cac]">Wealth</div>
                    <div className="font-mono-num text-[#f0ede6] font-medium">
                      {snapshot.selected.wealth}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e9cac]">Tier</div>
                    <div className="font-mono-num text-[#f0ede6] font-medium">
                      {snapshot.selected.tier}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Unified Compact Collapsible Dock */}
        <div className="flex flex-col items-center max-w-[min(1020px,96vw)] w-full pointer-events-none gap-1">
          {/* Contextual Tool Strip (floats cleanly above main 46px bar when a tool tab is active) */}
          {!dockCollapsed && tab !== 'inspect' && (
            <div className="pointer-events-auto hud-surface w-full rounded-lg px-2 py-1 flex items-center min-h-[38px] max-h-[42px] overflow-x-auto no-scrollbar">
              {tab === 'terrain' && (
                  <div className="flex items-center gap-2 w-full min-w-0">
                    <div className="flex items-center gap-1 shrink-0">
                      {TERRAIN_BRUSHES.map((b) => {
                        const active = terrainBrush === b.id;
                        const Icon =
                          b.id === 'raise'
                            ? Mountain
                            : b.id === 'lower'
                            ? TrendingDown
                            : b.id === 'water'
                            ? Droplets
                            : b.id === 'lava'
                            ? Flame
                            : Sparkles;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSelectTerrainBrush(b.id);
                            }}
                            aria-pressed={active}
                            className={`px-2 py-1 rounded text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-colors ${
                              active
                                ? 'bg-[#e9c46a]/18 border-[#e9c46a] text-[#fff8e6]'
                                : 'bg-white/[0.03] border-transparent text-[#c7d0da] hover:bg-white/[0.08]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{b.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {terrainBrush === 'biome' && (
                      <div className="flex items-center gap-1 pl-2 border-l border-white/10 min-w-0 flex-1 overflow-x-auto no-scrollbar">
                        {PAINTABLE_BIOMES.filter((b) => b.id !== 'lava').map((bm) => {
                          const active = paintBiome === bm.id;
                          return (
                            <button
                              key={bm.id}
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onSelectPaintBiome(bm.id);
                              }}
                              title={bm.label}
                              className={`px-1.5 py-1 rounded text-[11px] flex items-center gap-1 border cursor-pointer whitespace-nowrap shrink-0 ${
                                active
                                  ? 'border-[#e9c46a] bg-[#e9c46a]/18 text-[#fff8e6]'
                                  : 'border-white/10 bg-white/[0.03] text-[#b4c0cd] hover:text-white'
                              }`}
                            >
                              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: bm.swatch }} />
                              <span className="hidden lg:inline">{bm.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 ml-auto pl-2 border-l border-white/10 shrink-0">
                      <label htmlFor="brush-size" className="text-[11px] text-[#c7d0da] whitespace-nowrap hidden xl:inline">
                        Brush
                      </label>
                      <input
                        id="brush-size"
                        type="range"
                        min={5}
                        max={24}
                        step={1}
                        value={brushRadius}
                        onChange={(e) => onBrushRadius(Number(e.target.value))}
                        className="sandbox-slider w-16 sm:w-20"
                      />
                      <span className="font-mono-num text-[11px] text-[#f0ede6] w-7">{brushRadius}m</span>
                    </div>
                  </div>
                )}

                {tab === 'life' && (
                  <div className="flex items-center gap-1.5 w-full overflow-x-auto no-scrollbar">
                    {SPECIES_LIST.map((sp) => {
                      const active = spawnSpecies === sp.id;
                      const count = snapshot.speciesCounts[sp.id] ?? 0;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectSpecies(sp.id);
                          }}
                          aria-pressed={active}
                          title={`${sp.name} · ${sp.roleSummary}`}
                          className={`px-2.5 py-1 rounded flex items-center gap-2 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                            active
                              ? 'bg-[#e9c46a]/18 border-[#e9c46a] text-[#fff8e6]'
                              : 'bg-white/[0.03] border-transparent text-[#c7d0da] hover:bg-white/[0.08]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: sp.colors.swatch }}
                            aria-hidden="true"
                          />
                          <span className="font-medium">{sp.name}</span>
                          <span className="font-mono-num text-[10px] text-[#8e9cac]">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === 'objects' && (
                  <div className="flex items-center gap-1.5 w-full overflow-x-auto no-scrollbar">
                    {BUILDINGS_LIST.map((bld) => {
                      const active = selectedBuilding === bld.id;
                      const count = snapshot.buildingCounts[bld.id] ?? 0;
                      return (
                        <button
                          key={bld.id}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectBuilding(bld.id);
                          }}
                          aria-pressed={active}
                          title={`${bld.name} · ${bld.roleSummary}`}
                          className={`px-2.5 py-1 rounded flex items-center gap-2 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                            active
                              ? 'bg-[#e9c46a]/18 border-[#e9c46a] text-[#fff8e6]'
                              : 'bg-white/[0.03] border-transparent text-[#c7d0da] hover:bg-white/[0.08]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: bld.colors.swatch }}
                            aria-hidden="true"
                          />
                          <span className="font-medium">{bld.name}</span>
                          <span className="font-mono-num text-[10px] text-[#8e9cac]">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === 'disasters' && (
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 w-full overflow-x-auto no-scrollbar">
                    {DISASTERS.map((d) => {
                      const active = selectedDisaster === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectDisaster(d.id);
                          }}
                          aria-pressed={active}
                          title={d.hint}
                          className={`px-2.5 py-1.5 rounded flex items-center gap-2 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                            active
                              ? 'bg-[#2e1e1d] border-[#ff7c4d] text-[#fff1eb]'
                              : 'bg-white/[0.03] border-transparent text-[#c7d0da] hover:bg-white/[0.08]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: d.swatch }}
                            aria-hidden="true"
                          />
                          <span className="font-medium">{d.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === 'powers' && (
                  <div className="flex items-center gap-1.5 w-full overflow-x-auto no-scrollbar">
                    {GOD_POWERS.map((p) => {
                      const active = selectedPower === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          data-testid={`power-${p.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectPower(p.id);
                          }}
                          aria-pressed={active}
                          title={p.hint}
                          className={`px-2.5 py-1 rounded flex items-center gap-2 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                            active
                              ? 'bg-[#e9c46a]/18 border-[#e9c46a] text-[#fff8e6]'
                              : 'bg-white/[0.03] border-transparent text-[#c7d0da] hover:bg-white/[0.08]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: p.swatch }}
                            aria-hidden="true"
                          />
                          <span className="font-medium">{p.name}</span>
                        </button>
                      );
                    })}
                    <span className="text-[11px] text-[#c4ced9] ml-2 hidden lg:inline truncate">
                      {GOD_POWERS.find((pp) => pp.id === selectedPower)?.hint}
                    </span>
                  </div>
                )}
            </div>
          )}

          {/* Collapse Tab + Single Compact Floating Dock Bar (max-height: 46px) */}
          <div className="flex flex-col items-center w-full">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDockCollapsed();
              }}
              aria-label={dockCollapsed ? 'Show controls' : 'Hide controls'}
              className="pointer-events-auto hud-surface px-2.5 py-0.5 rounded-t-md border-b-0 flex items-center gap-1 text-[10px] text-[#c7d0da] hover:text-[#e9c46a] transition-colors cursor-pointer"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3 h-3" />
                  <span>Show Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3 h-3" />
                  <span>Hide Controls</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div
                data-testid="hud-bottom-dock"
                className="pointer-events-auto hud-surface-strong w-full max-h-[46px] h-[44px] rounded-xl px-1.5 flex items-center justify-between gap-1.5 overflow-hidden"
              >
                {/* Single Horizontally Scrollable Tool Pill Row */}
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 flex-1 py-0.5">
                  {TABS.map((t) => {
                    const active = tab === t.id;
                    const Icon =
                      t.id === 'inspect'
                        ? Crosshair
                        : t.id === 'terrain'
                        ? Mountain
                        : t.id === 'life'
                        ? Sparkles
                        : t.id === 'objects'
                        ? Building2
                        : t.id === 'disasters'
                        ? Zap
                        : Wand2;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        data-testid={`tab-${t.id}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectTab(t.id);
                        }}
                        aria-pressed={active}
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e9c46a] text-[#0f1722] font-semibold'
                            : 'bg-white/[0.06] text-[#dce3eb] hover:bg-white/[0.12] hover:text-[#e9c46a]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.label}</span>
                        <span
                          className={`hud-hotkey font-mono-num text-[10px] hidden md:inline ${
                            active ? 'text-[#0f1722]/70' : 'text-[#9aa8b8]'
                          }`}
                        >
                          [{t.hotkey}]
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    data-testid="open-creator-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenCreator();
                    }}
                    className="h-8 px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 bg-[#1c2b3c]/80 border border-[#e9c46a]/45 text-[#f5e3be] hover:bg-[#24374d] hover:border-[#e9c46a] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>Creator</span>
                  </button>
                </div>

                {/* Time Speed Controls */}
                <div className="flex items-center gap-1 border-l border-[#e9c46a]/30 pl-1.5 shrink-0">
                  {TIME_SPEEDS.map((sp) => {
                    const active = timeSpeed === sp;
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onTimeSpeed(sp);
                        }}
                        aria-label={sp === 0 ? 'Pause simulation' : `Set speed ${sp}x`}
                        aria-pressed={active}
                        className={`h-8 min-w-[32px] px-2 rounded-lg text-[11px] font-mono-num font-medium flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#e9c46a] text-[#0f1722] font-semibold'
                            : 'bg-white/[0.06] text-[#d5dce5] hover:bg-white/[0.12]'
                        }`}
                      >
                        {sp === 0 ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : sp === 1 ? (
                          <span className="flex items-center gap-0.5">
                            <Play className="w-2.5 h-2.5 fill-current" />1x
                          </span>
                        ) : (
                          `${sp}x`
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Desktop-only subtle control hint line (hidden on max-height: 520px or pointer: coarse) */}
          {!dockCollapsed && tab === 'inspect' && (
            <div className="hud-hint-bar hidden sm:flex items-center justify-center gap-3 text-[10px] text-[#dbe2ea]/85 font-medium tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              <span className="whitespace-nowrap">
                Click any creature or settlement to inspect · Drag to orbit · Scroll to zoom
              </span>
              <span aria-hidden="true" className="text-[#e9c46a]/70">·</span>
              <span className="font-mono-num whitespace-nowrap">
                {snapshot.buildingsCount} Settlements · {snapshot.kingdomsCount} Realms · {snapshot.population} Alive
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
