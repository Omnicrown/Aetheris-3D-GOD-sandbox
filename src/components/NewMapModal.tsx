import React, { useEffect, useState } from 'react';
import {
  Dices,
  Map as MapIcon,
  Mountain,
  Sparkles,
  Trees,
  Waves,
  X,
} from 'lucide-react';
import {
  LANDMASS_SHAPES,
  PREMADE_CONTINENTS,
  PremadeContinentId,
  WORLD_PRESETS,
  WORLD_PRESET_LIST,
  WorldAlgorithm,
  WorldPresetId,
} from '../game/data';
import { WorldBuildConfig } from '../game/worldGen';

interface NewMapModalProps {
  currentSeed: number;
  currentPreset: WorldPresetId;
  currentAlgorithm: WorldAlgorithm;
  onClose: () => void;
  onGenerate: (config: WorldBuildConfig) => void;
}

type ModalTab = 'premade' | 'custom';

const MapSilhouette: React.FC<{ id: PremadeContinentId; accent: string }> = ({ id, accent }) => {
  return (
    <svg
      viewBox="0 0 120 68"
      className="w-full h-14 rounded-md bg-[#0b2b40]/85 border border-[#e9c46a]/15"
      aria-hidden="true"
    >
      {id === 'crown_archipelago' && (
        <>
          <circle cx="60" cy="34" r="21" fill={accent} fillOpacity="0.28" />
          <path d="M44 33c3-11 18-16 27-9 9 6 10 20 0 26-10 6-26 3-27-17Z" fill="#4c9a2a" />
          <path d="M53 27l7-9 8 10-8 5Z" fill="#e9d8a6" />
          <path d="M56 24l4-5 4 5Z" fill="#f8f9fa" />
          <circle cx="24" cy="20" r="6" fill="#6a994e" />
          <circle cx="96" cy="22" r="5" fill="#ff8fab" />
          <circle cx="92" cy="51" r="6" fill="#52b788" />
          <circle cx="28" cy="50" r="4.5" fill="#90e0ef" />
        </>
      )}
      {id === 'twin_realms' && (
        <>
          <ellipse cx="34" cy="35" rx="23" ry="20" fill={accent} fillOpacity="0.26" />
          <ellipse cx="86" cy="34" rx="23" ry="20" fill={accent} fillOpacity="0.26" />
          <path d="M18 35c-2-12 10-20 22-17 11 2 14 14 10 25-4 11-28 12-32-8Z" fill="#4c9a2a" />
          <path d="M70 30c4-13 20-16 30-8 9 7 8 24-4 28-14 4-30-6-26-20Z" fill="#52b788" />
          <path d="M28 24l6-7 6 9Z" fill="#6c757d" />
          <path d="M84 23l7-8 7 10Z" fill="#6c757d" />
        </>
      )}
      {id === 'dragon_spine' && (
        <>
          <ellipse cx="60" cy="35" rx="44" ry="24" fill={accent} fillOpacity="0.22" />
          <path d="M20 38c3-18 23-25 46-22 22 3 36 14 34 26-2 13-22 18-45 17-22-1-38-7-35-21Z" fill="#4c9a2a" />
          <path d="M28 38l16-14 14 8 15-17 19 20-14 6-18-5-16 8Z" fill="#6c757d" />
          <path d="M40 27l4-5 5 5Zm28-6l5-6 6 6Z" fill="#f8f9fa" />
        </>
      )}
      {id === 'emerald_ring' && (
        <>
          <circle cx="60" cy="34" r="27" fill={accent} fillOpacity="0.24" />
          <circle cx="60" cy="34" r="22" fill="none" stroke="#52b788" strokeWidth="9" />
          <circle cx="60" cy="34" r="14" fill="#2ec4b6" fillOpacity="0.72" />
          <circle cx="60" cy="34" r="6" fill="#e76f51" />
          <circle cx="60" cy="34" r="2.6" fill="#ff9d3b" />
        </>
      )}
    </svg>
  );
};

export const NewMapModal: React.FC<NewMapModalProps> = ({
  currentSeed,
  currentPreset,
  currentAlgorithm,
  onClose,
  onGenerate,
}) => {
  const [tab, setTab] = useState<ModalTab>('premade');
  const [selectedPreset, setSelectedPreset] = useState<WorldPresetId>(currentPreset);
  const [selectedPremade, setSelectedPremade] = useState<PremadeContinentId>('crown_archipelago');

  // Custom tab state
  const [seedInput, setSeedInput] = useState<string>(String(currentSeed));
  const [algorithm, setAlgorithm] = useState<WorldAlgorithm>(currentAlgorithm);
  const [waterOffset, setWaterOffset] = useState<number>(0);
  const [mountainScale, setMountainScale] = useState<number>(1.0);
  const [forestDensity, setForestDensity] = useState<number>(1.0);
  const [startingRealms, setStartingRealms] = useState<number>(WORLD_PRESETS[currentPreset].maxRealms);
  const [startBlank, setStartBlank] = useState<boolean>(false);

  const presetCfg = WORLD_PRESETS[selectedPreset];

  // Clamp starting realms whenever world size preset shrinks
  useEffect(() => {
    setStartingRealms((prev) => Math.min(prev, presetCfg.maxRealms));
  }, [presetCfg.maxRealms]);

  const handleRandomizeSeed = () => {
    setSeedInput(String(Math.floor(1000 + Math.random() * 89999)));
  };

  const handleGenerate = () => {
    if (tab === 'premade') {
      const card = PREMADE_CONTINENTS.find((c) => c.id === selectedPremade) ?? PREMADE_CONTINENTS[0];
      onGenerate({
        preset: selectedPreset,
        seed: card.seed,
        algorithm: card.algorithm,
        waterLevelOffset: card.waterLevelOffset,
        mountainHeightScale: card.mountainHeightScale,
        forestDensity: card.forestDensity,
        startingRealms: presetCfg.maxRealms,
        startBlank: false,
      });
    } else {
      const parsed = Number.parseInt(seedInput, 10);
      const nextSeed =
        Number.isFinite(parsed) && parsed > 0
          ? parsed
          : Math.floor(1000 + Math.random() * 89999);
      onGenerate({
        preset: selectedPreset,
        seed: nextSeed,
        algorithm,
        waterLevelOffset: waterOffset,
        mountainHeightScale: mountainScale,
        forestDensity,
        startingRealms: startBlank ? 0 : Math.min(startingRealms, presetCfg.maxRealms),
        startBlank,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-map-modal-title"
      data-testid="new-map-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-[680px] max-w-[92vw] max-h-[82vh] rounded-xl flex flex-col overflow-hidden text-[#f0ede6] shadow-[0_18px_50px_rgba(0,0,0,0.65)]"
        style={{
          backgroundColor: 'rgba(15, 23, 34, 0.78)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          border: '1px solid rgba(233, 196, 106, 0.35)',
        }}
      >
        {/* Fixed Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#e9c46a]/20 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MapIcon className="w-4 h-4 text-[#e9c46a] shrink-0" />
            <h2
              id="new-map-modal-title"
              className="font-display text-xs sm:text-sm font-bold tracking-[0.12em] uppercase text-[#f5efe2] truncate"
            >
              New Map
            </h2>
          </div>

          {/* Two-tab toggle: Premade / Custom */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/30 border border-[#e9c46a]/20">
            <button
              type="button"
              data-testid="newmap-tab-premade"
              onClick={() => setTab('premade')}
              aria-pressed={tab === 'premade'}
              className={`px-3 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'premade'
                  ? 'bg-[#e9c46a] text-[#0f1722] font-semibold'
                  : 'text-[#c7d0da] hover:text-white'
              }`}
            >
              Premade
            </button>
            <button
              type="button"
              data-testid="newmap-tab-custom"
              onClick={() => setTab('custom')}
              aria-pressed={tab === 'custom'}
              className={`px-3 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'custom'
                  ? 'bg-[#e9c46a] text-[#0f1722] font-semibold'
                  : 'text-[#c7d0da] hover:text-white'
              }`}
            >
              Custom
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close New Map modal"
            className="w-7 h-7 rounded-md flex items-center justify-center border border-white/15 text-[#c7d0da] hover:text-white hover:border-[#e9c46a]/60 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
          {/* Shared 6 Size Selector Pills */}
          <section>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#b4c0cd]">
                World Size
              </span>
              <span className="text-[10px] font-mono-num text-[#e9c46a]/90">
                {presetCfg.worldSize}m · {presetCfg.maxRealms} max realms · {presetCfg.propCap} props
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {WORLD_PRESET_LIST.map((p) => {
                const active = selectedPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`newmap-size-${p.id}`}
                    onClick={() => setSelectedPreset(p.id)}
                    aria-pressed={active}
                    className={`px-2 py-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#e9c46a] border-[#e9c46a] text-[#0f1722] font-semibold'
                        : 'bg-white/[0.04] border-[#e9c46a]/20 text-[#dce3eb] hover:border-[#e9c46a]/60'
                    }`}
                  >
                    <div className="text-[11px] leading-tight">{p.label}</div>
                    <div
                      className={`text-[9px] font-mono-num leading-tight mt-0.5 ${
                        active ? 'text-[#0f1722]/75' : 'text-[#9aa8b8]'
                      }`}
                    >
                      {p.worldSize}m
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {tab === 'premade' ? (
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PREMADE_CONTINENTS.map((card) => {
                const active = selectedPremade === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`premade-${card.id}`}
                    onClick={() => setSelectedPremade(card.id)}
                    aria-pressed={active}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors flex flex-col gap-2 ${
                      active
                        ? 'bg-[#e9c46a]/15 border-[#e9c46a] text-[#fff8e6]'
                        : 'bg-white/[0.03] border-[#e9c46a]/20 text-[#dbe2ea] hover:bg-white/[0.07] hover:border-[#e9c46a]/50'
                    }`}
                  >
                    <MapSilhouette id={card.id} accent={card.accent} />
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-[#f5efe2] truncate">{card.name}</div>
                        <div className="text-[10px] text-[#b4c0cd] leading-snug mt-0.5">{card.desc}</div>
                      </div>
                      <span className="text-[9px] font-mono-num px-1.5 py-0.5 rounded bg-black/35 border border-white/10 text-[#e9c46a] shrink-0">
                        #{card.seed}
                      </span>
                    </div>
                  </button>
                );
              })}
            </section>
          ) : (
            <section className="space-y-3">
              {/* Seed & Dice Randomize */}
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="newmap-seed-input" className="text-[11px] font-medium text-[#b4c0cd]">
                  Seed
                </label>
                <input
                  id="newmap-seed-input"
                  data-testid="newmap-seed-input"
                  type="number"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  className="w-28 px-2.5 py-1.5 rounded-lg bg-black/40 border border-[#e9c46a]/30 font-mono-num text-xs text-[#f5efe2] focus:outline-none focus:border-[#e9c46a]"
                />
                <button
                  type="button"
                  data-testid="newmap-dice-btn"
                  onClick={handleRandomizeSeed}
                  aria-label="Randomize seed"
                  title="Randomize Seed"
                  className="h-8 px-2.5 rounded-lg bg-white/[0.06] border border-[#e9c46a]/25 text-[#e9c46a] hover:bg-[#e9c46a]/15 flex items-center gap-1.5 cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span className="text-[11px]">Random</span>
                </button>
              </div>

              {/* Landmass Shape */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#b4c0cd] mb-1.5">
                  Landmass Shape
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {LANDMASS_SHAPES.map((shape) => {
                    const active = algorithm === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        data-testid={`shape-${shape.id}`}
                        onClick={() => setAlgorithm(shape.id)}
                        aria-pressed={active}
                        className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#e9c46a]/18 border-[#e9c46a] text-[#fff8e6]'
                            : 'bg-white/[0.03] border-[#e9c46a]/20 text-[#c7d0da] hover:border-[#e9c46a]/50'
                        }`}
                      >
                        <div className="font-medium text-[11px] leading-tight">{shape.label}</div>
                        <div className="text-[9px] text-[#9aa8b8] mt-0.5 leading-snug">{shape.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Terrain Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 pt-1">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-[#dbe2ea]">
                      <Waves className="w-3.5 h-3.5 text-[#2ec4b6]" /> Water Level
                    </span>
                    <span className="font-mono-num text-[#e9c46a]">
                      {waterOffset >= 0 ? `+${waterOffset.toFixed(1)}m` : `${waterOffset.toFixed(1)}m`}
                    </span>
                  </div>
                  <input
                    type="range"
                    data-testid="slider-water-level"
                    min={-2.5}
                    max={2.5}
                    step={0.1}
                    value={waterOffset}
                    onChange={(e) => setWaterOffset(Number(e.target.value))}
                    className="sandbox-slider w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-[#dbe2ea]">
                      <Mountain className="w-3.5 h-3.5 text-[#9aa8b8]" /> Mountain Height
                    </span>
                    <span className="font-mono-num text-[#e9c46a]">{mountainScale.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    data-testid="slider-mountain-height"
                    min={0.5}
                    max={1.8}
                    step={0.05}
                    value={mountainScale}
                    onChange={(e) => setMountainScale(Number(e.target.value))}
                    className="sandbox-slider w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-[#dbe2ea]">
                      <Trees className="w-3.5 h-3.5 text-[#52b788]" /> Forest Density
                    </span>
                    <span className="font-mono-num text-[#e9c46a]">{Math.round(forestDensity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    data-testid="slider-forest-density"
                    min={0}
                    max={1.8}
                    step={0.05}
                    value={forestDensity}
                    onChange={(e) => setForestDensity(Number(e.target.value))}
                    className="sandbox-slider w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`text-[#dbe2ea] ${startBlank ? 'opacity-50' : ''}`}>
                      Starting Realms
                    </span>
                    <span className="font-mono-num text-[#e9c46a]">
                      {startBlank ? 0 : startingRealms} / {presetCfg.maxRealms}
                    </span>
                  </div>
                  <input
                    type="range"
                    data-testid="slider-starting-realms"
                    min={0}
                    max={presetCfg.maxRealms}
                    step={1}
                    disabled={startBlank}
                    value={startBlank ? 0 : startingRealms}
                    onChange={(e) => setStartingRealms(Number(e.target.value))}
                    className={`sandbox-slider w-full ${startBlank ? 'opacity-40 cursor-not-allowed' : ''}`}
                  />
                </div>
              </div>

              {/* Start Blank (Sculpt Mode) Toggle */}
              <button
                type="button"
                data-testid="toggle-start-blank"
                aria-pressed={startBlank}
                onClick={() => setStartBlank((v) => !v)}
                className={`w-full px-3 py-2 rounded-lg border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  startBlank
                    ? 'bg-[#e9c46a]/18 border-[#e9c46a] text-[#fff8e6]'
                    : 'bg-white/[0.03] border-[#e9c46a]/20 text-[#dbe2ea] hover:border-[#e9c46a]/50'
                }`}
              >
                <div className="text-left">
                  <div className="text-xs font-medium">Start Blank (Sculpt Mode)</div>
                  <div className="text-[10px] text-[#9aa8b8]">
                    Generates the landmass with 0 kingdoms so you can paint terrain and place races manually.
                  </div>
                </div>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                    startBlank ? 'bg-[#e9c46a] justify-end' : 'bg-white/15 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-[#0f1722]" />
                </span>
              </button>
            </section>
          )}
        </div>

        {/* Fixed Footer */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-[#e9c46a]/20 bg-black/20 shrink-0">
          <span className="text-[10px] text-[#b4c0cd] truncate font-mono-num">
            {tab === 'premade'
              ? `${PREMADE_CONTINENTS.find((c) => c.id === selectedPremade)?.name} · ${presetCfg.label} (${presetCfg.worldSize}m)`
              : `${presetCfg.label} (${presetCfg.worldSize}m) · ${startBlank ? 'Blank Sculpt' : `${startingRealms} Realms`}`}
          </span>
          <button
            type="button"
            data-testid="newmap-generate-btn"
            onClick={handleGenerate}
            className="px-4 py-1.5 rounded-lg bg-[#e9c46a] text-[#0f1722] font-semibold text-xs hover:bg-[#f0d285] transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate World</span>
          </button>
        </div>
      </div>
    </div>
  );
};
