import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Crown,
  Download,
  Globe2,
  Handshake,
  Map as MapIcon,
  Save,
  ScrollText,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  SPECIES_LIST,
  WORLD_ALGORITHMS,
  WORLD_LAWS,
  WORLD_PRESET_LIST,
  WorldAlgorithm,
  WorldLawId,
  WorldPresetId,
} from '../game/data';
import { HudSnapshot } from '../game/engine';

export type AtlasTabId = 'stats' | 'civs' | 'chronicle' | 'world';

export interface SaveSlotMeta {
  slot: number;
  label: string;
  seed: number;
  algorithm: WorldAlgorithm;
  preset?: WorldPresetId;
  year: number;
  population: number;
  savedAt: string;
}

interface AtlasModalProps {
  snapshot: HudSnapshot;
  saveSlots: Array<SaveSlotMeta | null>;
  autoSaveEnabled: boolean;
  onClose: () => void;
  onOpenNewMap: () => void;
  onGenerateWorld: (seed: number, algorithm: WorldAlgorithm, preset?: WorldPresetId) => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => boolean;
  onDeleteSlot: (slot: number) => void;
  onToggleAutoSave: () => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => boolean;
  onDeclareWar: (a: number, b: number) => void;
  onMakePeace: (a: number, b: number) => void;
  onMakeAlliance: (a: number, b: number) => void;
  onSignTradePact: (a: number, b: number) => void;
  onToggleLaw: (law: WorldLawId) => void;
  onFocusKingdom: (kingdomId: number) => void;
}

export const AtlasModal: React.FC<AtlasModalProps> = ({
  snapshot,
  saveSlots,
  autoSaveEnabled,
  onClose,
  onOpenNewMap,
  onGenerateWorld,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onToggleAutoSave,
  onExportJson,
  onImportJson,
  onDeclareWar,
  onMakePeace,
  onMakeAlliance,
  onSignTradePact,
  onToggleLaw,
  onFocusKingdom,
}) => {
  const [activeTab, setActiveTab] = useState<AtlasTabId>('stats');
  const [seedInput, setSeedInput] = useState<string>(String(snapshot.seed));
  const [selectedAlgo, setSelectedAlgo] = useState<WorldAlgorithm>(snapshot.algorithm);
  const [selectedPreset, setSelectedPreset] = useState<WorldPresetId>(snapshot.preset);
  const [chronicleFilter, setChronicleFilter] = useState('');
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const resourceTotals = useMemo(() => {
    return snapshot.kingdoms.reduce(
      (acc, k) => ({
        food: acc.food + k.resources.food,
        wood: acc.wood + k.resources.wood,
        stone: acc.stone + k.resources.stone,
        iron: acc.iron + k.resources.iron,
        gold: acc.gold + k.resources.gold,
      }),
      { food: 0, wood: 0, stone: 0, iron: 0, gold: 0 }
    );
  }, [snapshot.kingdoms]);

  const rankedKingdoms = useMemo(() => {
    return [...snapshot.kingdoms].sort(
      (a, b) =>
        b.population * 3 +
        b.settlements * 12 +
        b.techEra * 20 +
        b.wealth -
        (a.population * 3 + a.settlements * 12 + a.techEra * 20 + a.wealth)
    );
  }, [snapshot.kingdoms]);

  const activeWarsCount = useMemo(() => {
    return Math.round(snapshot.kingdoms.reduce((s, k) => s + k.wars.length, 0) / 2);
  }, [snapshot.kingdoms]);

  const activeAlliancesCount = useMemo(() => {
    return Math.round(snapshot.kingdoms.reduce((s, k) => s + k.allies.length, 0) / 2);
  }, [snapshot.kingdoms]);

  const filteredChronicle = useMemo(() => {
    const q = chronicleFilter.trim().toLowerCase();
    if (!q) return snapshot.chronicle;
    return snapshot.chronicle.filter((c) => c.text.toLowerCase().includes(q));
  }, [snapshot.chronicle, chronicleFilter]);

  const handleDownloadJson = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aetheris-seed-${snapshot.seed}-yr-${snapshot.year}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('World archive downloaded as JSON.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result ?? ''));
      setStatusMsg(ok ? 'World archive imported successfully.' : 'Invalid world save file.');
    };
    reader.readAsText(file);
  };

  const handleGenerate = () => {
    const parsed = Number.parseInt(seedInput, 10);
    const nextSeed = Number.isFinite(parsed) && parsed > 0 ? parsed : Math.floor(1000 + Math.random() * 9000);
    setSeedInput(String(nextSeed));
    onGenerateWorld(nextSeed, selectedAlgo, selectedPreset);
    onClose();
  };

  const tabs: Array<{ id: AtlasTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'stats', label: 'Statistics', icon: BookOpen },
    { id: 'civs', label: 'Civilizations', icon: Crown },
    { id: 'chronicle', label: 'Chronicle', icon: ScrollText },
    { id: 'world', label: 'World & Saves', icon: Globe2 },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atlas-modal-title"
      data-testid="atlas-modal"
    >
      <div className="hud-surface-strong w-full max-w-[780px] max-h-[88vh] rounded-lg flex flex-col overflow-hidden text-[#f0ede6]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe2 className="w-4 h-4 text-[#d8b26e] shrink-0" />
            <h2 id="atlas-modal-title" className="font-display text-sm sm:text-base font-bold tracking-[0.1em] text-[#f5efe2] truncate">
              WORLD ATLAS &amp; ARCHIVE
            </h2>
            <span className="hidden sm:inline text-xs font-mono-num text-[#9aa8b8]">
              · Seed {snapshot.seed} · {WORLD_ALGORITHMS.find((a) => a.id === snapshot.algorithm)?.label}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="atlas-new-map-btn"
              onClick={() => {
                onClose();
                onOpenNewMap();
              }}
              className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-medium bg-[#e9c46a]/15 border border-[#e9c46a]/50 text-[#e9c46a] hover:bg-[#e9c46a]/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="w-3.5 h-3.5 shrink-0" />
              <span>New Map</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close World Atlas"
              className="w-8 h-8 rounded flex items-center justify-center border border-white/15 text-[#c7d0da] hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-white/10 bg-black/20 overflow-x-auto no-scrollbar shrink-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`atlas-tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#d8b26e] text-[#10161e]'
                    : 'text-[#c7d0da] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {statusMsg && (
            <div className="px-3 py-2 rounded bg-[#1d322b] border border-[#59e0a6]/40 text-[#a5f3cf] flex items-center justify-between gap-2">
              <span>{statusMsg}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="text-[#a5f3cf]/70 hover:text-white cursor-pointer"
                aria-label="Dismiss message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'stats' && (
            <div className="space-y-4">
              {/* Top Global Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-[#9aa8b8]">Global Population</div>
                  <div className="text-lg font-semibold font-mono-num text-[#f5efe2] mt-0.5">
                    {snapshot.population}
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-[#9aa8b8]">Settlements / Realms</div>
                  <div className="text-lg font-semibold font-mono-num text-[#f5efe2] mt-0.5">
                    {snapshot.buildingsCount} / {snapshot.kingdomsCount}
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-[#9aa8b8]">Land / Ocean Ratio</div>
                  <div className="text-lg font-semibold font-mono-num text-[#f5efe2] mt-0.5">
                    {snapshot.worldStats.landPct}% / {snapshot.worldStats.waterPct}%
                  </div>
                </div>
                <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-[#9aa8b8]">Avg Temp · Conflicts</div>
                  <div className="text-base sm:text-[17px] font-semibold font-mono-num text-[#f5efe2] mt-0.5 whitespace-nowrap">
                    {snapshot.worldStats.avgTempC}°C · {activeWarsCount}W/{activeAlliancesCount}A
                  </div>
                </div>
              </div>

              {/* Species Population Breakdown */}
              <section>
                <h3 className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#9aa8b8] mb-2">
                  Species Population
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SPECIES_LIST.map((sp) => (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded border border-white/10 bg-white/[0.02]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: sp.colors.swatch }}
                        />
                        <span className="truncate text-[#e6e0d3]">{sp.name}</span>
                      </div>
                      <span className="font-mono-num text-[#f5efe2] font-semibold">
                        {snapshot.speciesCounts[sp.id] ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Global Resource Totals */}
              <section>
                <h3 className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#9aa8b8] mb-2">
                  World Stockpiles
                </h3>
                <div className="grid grid-cols-5 gap-2">
                  {(
                    [
                      ['Food', resourceTotals.food],
                      ['Wood', resourceTotals.wood],
                      ['Stone', resourceTotals.stone],
                      ['Iron', resourceTotals.iron],
                      ['Gold', resourceTotals.gold],
                    ] as const
                  ).map(([label, val]) => (
                    <div
                      key={label}
                      className="px-2.5 py-2 rounded border border-white/10 bg-white/[0.02] text-center"
                    >
                      <div className="text-[10px] text-[#9aa8b8] uppercase">{label}</div>
                      <div className="font-mono-num text-sm font-semibold text-[#f5efe2] mt-0.5">{val}</div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Civilization Rankings */}
              <section>
                <h3 className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#9aa8b8] mb-2">
                  Civilization Rankings
                </h3>
                {rankedKingdoms.length === 0 ? (
                  <p className="text-[#8e9cac] italic">No civilizations founded yet.</p>
                ) : (
                  <div className="overflow-x-auto border border-white/10 rounded">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] uppercase text-[#9aa8b8]">
                          <th className="py-2 px-2.5">#</th>
                          <th className="py-2 px-2.5">Realm</th>
                          <th className="py-2 px-2.5">Government</th>
                          <th className="py-2 px-2.5">Tech Era</th>
                          <th className="py-2 px-2.5 text-right">Pop</th>
                          <th className="py-2 px-2.5 text-right">Sites</th>
                          <th className="py-2 px-2.5 text-right">Wealth</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rankedKingdoms.map((k, i) => (
                          <tr
                            key={k.id}
                            className="border-b border-white/5 hover:bg-white/[0.04] cursor-pointer"
                            onClick={() => {
                              onFocusKingdom(k.id);
                              onClose();
                            }}
                          >
                            <td className="py-2 px-2.5 font-mono-num text-[#9aa8b8]">{i + 1}</td>
                            <td className="py-2 px-2.5 font-medium text-[#f5efe2]">
                              <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: k.color }} />
                                <span>{k.name}</span>
                              </div>
                            </td>
                            <td className="py-2 px-2.5 text-[#c7d0da]">{k.government}</td>
                            <td className="py-2 px-2.5 text-[#9fd7f5]">{k.techEraName}</td>
                            <td className="py-2 px-2.5 text-right font-mono-num">{k.population}</td>
                            <td className="py-2 px-2.5 text-right font-mono-num">{k.settlements}</td>
                            <td className="py-2 px-2.5 text-right font-mono-num text-[#ffd86b]">{k.wealth}g</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'civs' && (
            <div className="space-y-4">
              {snapshot.kingdoms.length === 0 ? (
                <p className="text-[#8e9cac] italic">No active civilizations yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {snapshot.kingdoms.map((k) => {
                    const warTargets = k.wars
                      .map((id) => snapshot.kingdoms.find((o) => o.id === id))
                      .filter((x): x is NonNullable<typeof x> => Boolean(x));
                    const allyTargets = k.allies
                      .map((id) => snapshot.kingdoms.find((o) => o.id === id))
                      .filter((x): x is NonNullable<typeof x> => Boolean(x));
                    const otherPeaceful = snapshot.kingdoms.find(
                      (o) => o.id !== k.id && !k.wars.includes(o.id) && !k.allies.includes(o.id)
                    );
                    const pct =
                      k.nextTechReq !== null
                        ? Math.min(100, Math.round((k.knowledge / k.nextTechReq) * 100))
                        : 100;

                    return (
                      <div key={k.id} className="rounded border border-white/10 bg-white/[0.03] p-3 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onFocusKingdom(k.id);
                              onClose();
                            }}
                            className="text-left hover:text-[#d8b26e] cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: k.color }} />
                              <span className="text-sm font-semibold text-[#f5efe2]">{k.name}</span>
                            </div>
                            <div className="text-[11px] text-[#9aa8b8] mt-0.5">
                              {k.speciesName} · {k.government} · Founded Yr {k.foundedYear}
                            </div>
                          </button>
                          <div className="flex items-center gap-1">
                            {warTargets.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onMakePeace(k.id, warTargets[0].id)}
                                className="px-2 py-1 rounded text-[10px] bg-[#1f3d2f] border border-[#59e0a6]/40 text-[#9df0cb] hover:bg-[#274d3b] cursor-pointer flex items-center gap-1"
                              >
                                <Handshake className="w-3 h-3" /> Peace
                              </button>
                            )}
                            {otherPeaceful && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onMakeAlliance(k.id, otherPeaceful.id)}
                                  title={`Forge alliance with ${otherPeaceful.name}`}
                                  className="px-2 py-1 rounded text-[10px] bg-[#1c3244] border border-[#5ec7f5]/40 text-[#a5e1fc] hover:bg-[#244157] cursor-pointer"
                                >
                                  Ally
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSignTradePact(k.id, otherPeaceful.id)}
                                  title={`Sign trade pact with ${otherPeaceful.name}`}
                                  className="px-2 py-1 rounded text-[10px] bg-[#362c18] border border-[#ffd86b]/40 text-[#ffe08a] hover:bg-[#473a1f] cursor-pointer"
                                >
                                  Trade
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeclareWar(k.id, otherPeaceful.id)}
                                  title={`Declare war on ${otherPeaceful.name}`}
                                  className="px-2 py-1 rounded text-[10px] bg-[#3b1e1f] border border-[#e85d5d]/40 text-[#f7a8a3] hover:bg-[#4d2628] cursor-pointer flex items-center gap-1"
                                >
                                  <Swords className="w-3 h-3" /> War
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#c7d0da]">
                          <div>Ruler: <span className="text-[#f5efe2]">{k.rulerName ?? 'Council'}</span></div>
                          <div>Culture: <span className="text-[#f5efe2]">{k.culture}</span></div>
                          <div className="col-span-2">Deity: <span className="text-[#d8b26e]">{k.deity}</span></div>
                        </div>

                        {/* Tech Era Bar */}
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[#9fd7f5] font-medium">{k.techEraName}</span>
                            <span className="font-mono-num text-[#9aa8b8]">
                              {k.knowledge}{k.nextTechReq ? ` / ${k.nextTechReq} Know` : ' (Max)'}
                            </span>
                          </div>
                          <div className="h-1.5 bg-white/10 rounded-sm overflow-hidden">
                            <div className="h-full bg-[#5ec7f5]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>

                        {/* Stockpile row */}
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono-num text-[#b4c0cd] pt-1 border-t border-white/10">
                          <span>Food {k.resources.food}</span>
                          <span>Wood {k.resources.wood}</span>
                          <span>Stone {k.resources.stone}</span>
                          <span>Iron {k.resources.iron}</span>
                          <span className="text-[#ffd86b]">Gold {k.resources.gold}</span>
                        </div>

                        {(allyTargets.length > 0 || warTargets.length > 0) && (
                          <div className="text-[10px] space-y-0.5">
                            {allyTargets.length > 0 && (
                              <div className="text-[#8ad8ff]">Allies: {allyTargets.map((a) => a.name).join(', ')}</div>
                            )}
                            {warTargets.length > 0 && (
                              <div className="text-[#f2958c]">At War: {warTargets.map((w) => w.name).join(', ')}</div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* World Laws */}
              <section className="pt-3 border-t border-white/10">
                <h3 className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#9aa8b8] mb-2">
                  World Laws
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {WORLD_LAWS.map((law) => {
                    const enabled = snapshot.laws[law.id];
                    return (
                      <button
                        key={law.id}
                        type="button"
                        onClick={() => onToggleLaw(law.id)}
                        className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                          enabled
                            ? 'bg-[#212e3c] border-[#d8b26e]/60 text-[#f5efe2]'
                            : 'bg-white/[0.02] border-white/10 text-[#7d8a99]'
                        }`}
                      >
                        <div className="font-medium text-xs">{law.label}</div>
                        <div className="text-[10px] text-[#9aa8b8] mt-0.5">{law.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'chronicle' && (
            <div className="space-y-3">
              <input
                type="text"
                value={chronicleFilter}
                onChange={(e) => setChronicleFilter(e.target.value)}
                placeholder="Filter history by kingdom, war, era, miracle..."
                className="w-full px-3 py-2 rounded bg-[#0c121a] border border-white/15 text-xs text-[#f5efe2] placeholder-[#6c7a89] focus:outline-none focus:border-[#d8b26e]"
              />
              {filteredChronicle.length === 0 ? (
                <p className="text-[#8e9cac] italic py-4 text-center">No matching historical records.</p>
              ) : (
                <ul className="space-y-1.5">
                  {filteredChronicle.map((entry) => (
                    <li
                      key={entry.id}
                      className="px-3 py-2 rounded border border-white/10 bg-white/[0.02] flex items-start gap-2.5"
                    >
                      <span
                        className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="font-mono-num text-[#d8b26e] shrink-0">Year {entry.year}</span>
                      <span className="text-[#e6e0d3]">{entry.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'world' && (
            <div className="space-y-5">
              {/* World Generator */}
              <section className="rounded border border-white/10 bg-white/[0.03] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#f5efe2]">
                    World Generator
                  </h3>
                  <span className="text-[11px] font-mono-num text-[#9aa8b8]">Current Seed: {snapshot.seed}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {WORLD_ALGORITHMS.map((alg) => {
                    const active = selectedAlgo === alg.id;
                    return (
                      <button
                        key={alg.id}
                        type="button"
                        data-testid={`algo-${alg.id}`}
                        onClick={() => setSelectedAlgo(alg.id)}
                        className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#212e3c] border-[#d8b26e] text-[#f5efe2]'
                            : 'bg-white/[0.02] border-white/10 text-[#b4c0cd] hover:text-white'
                        }`}
                      >
                        <div className="font-medium text-xs">{alg.label}</div>
                        <div className="text-[10px] text-[#8e9cac] mt-0.5 leading-snug">{alg.desc}</div>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#9aa8b8]">
                      World Size Preset
                    </span>
                    <span className="text-[10px] font-mono-num text-[#9aa8b8]">
                      Current: {snapshot.worldSize}m · {snapshot.maxRealms} realms · {snapshot.propCap} props
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {WORLD_PRESET_LIST.map((preset) => {
                      const active = selectedPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`preset-${preset.id}`}
                          onClick={() => setSelectedPreset(preset.id)}
                          aria-pressed={active}
                          className={`px-2 py-2 rounded border text-left cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#e9c46a]/18 border-[#e9c46a] text-[#fff8e6]'
                              : 'bg-white/[0.02] border-white/10 text-[#b4c0cd] hover:text-white'
                          }`}
                        >
                          <div className="font-semibold text-[11px] leading-tight">{preset.label}</div>
                          <div className="text-[9px] font-mono-num text-[#9aa8b8] mt-0.5 leading-tight">
                            {preset.worldSize}m · {preset.maxRealms}R
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label htmlFor="world-seed-input" className="text-[#b4c0cd]">
                    Seed
                  </label>
                  <input
                    id="world-seed-input"
                    type="number"
                    value={seedInput}
                    onChange={(e) => setSeedInput(e.target.value)}
                    className="w-28 px-2.5 py-1.5 rounded bg-[#0c121a] border border-white/15 font-mono-num text-[#f5efe2] focus:outline-none focus:border-[#d8b26e]"
                  />
                  <button
                    type="button"
                    onClick={() => setSeedInput(String(Math.floor(1000 + Math.random() * 9000)))}
                    className="px-2.5 py-1.5 rounded bg-white/5 border border-white/10 text-[#c7d0da] hover:text-white cursor-pointer"
                  >
                    Randomize
                  </button>
                  <button
                    type="button"
                    data-testid="generate-world-btn"
                    onClick={handleGenerate}
                    className="ml-auto px-4 py-1.5 rounded bg-[#e9c46a] text-[#0f1722] font-semibold hover:bg-[#f0d285] cursor-pointer flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Generate World
                  </button>
                </div>
              </section>

              {/* Persistent Save Slots */}
              <section className="rounded border border-white/10 bg-white/[0.03] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#f5efe2]">
                    Saved Worlds (Browser Storage)
                  </h3>
                  <label className="flex items-center gap-2 text-[11px] text-[#c7d0da] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSaveEnabled}
                      onChange={onToggleAutoSave}
                      className="accent-[#d8b26e]"
                    />
                    Auto-save Slot 1 (every 45s)
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[1, 2, 3].map((slot) => {
                    const meta = saveSlots[slot - 1];
                    return (
                      <div key={slot} className="rounded border border-white/10 bg-[#0c121a] p-2.5 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#f5efe2]">Slot {slot}</span>
                            {meta && (
                              <span className="text-[10px] font-mono-num text-[#d8b26e]">Yr {meta.year}</span>
                            )}
                          </div>
                          {meta ? (
                            <div className="text-[10px] text-[#9aa8b8] mt-1 space-y-0.5 font-mono-num">
                              <div>Seed {meta.seed} · {meta.algorithm}</div>
                              <div>
                                {meta.population} Pop ·{' '}
                                {(() => {
                                  const d = new Date(meta.savedAt);
                                  return Number.isNaN(d.getTime())
                                    ? meta.savedAt
                                    : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                                })()}
                              </div>
                            </div>
                          ) : (
                            <div className="text-[10px] text-[#6c7a89] italic mt-1">Empty save slot</div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            data-testid={`save-slot-${slot}`}
                            onClick={() => {
                              onSaveSlot(slot);
                              setStatusMsg(`Saved current world to Slot ${slot}.`);
                            }}
                            className="flex-1 py-1 rounded bg-[#212b38] border border-white/15 hover:border-[#d8b26e] text-[#f5efe2] cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Save className="w-3 h-3" /> Save
                          </button>
                          {meta && (
                            <>
                              <button
                                type="button"
                                data-testid={`load-slot-${slot}`}
                                onClick={() => {
                                  const ok = onLoadSlot(slot);
                                  setStatusMsg(ok ? `Loaded Slot ${slot}.` : `Failed to load Slot ${slot}.`);
                                }}
                                className="flex-1 py-1 rounded bg-[#1f3d2f] border border-[#59e0a6]/40 text-[#9df0cb] hover:bg-[#274d3b] cursor-pointer"
                              >
                                Load
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSlot(slot);
                                  setStatusMsg(`Cleared Slot ${slot}.`);
                                }}
                                aria-label={`Delete Slot ${slot}`}
                                className="p-1 rounded bg-white/5 text-[#9aa8b8] hover:text-[#f07167] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* JSON Export / Import */}
              <section className="rounded border border-white/10 bg-white/[0.03] p-3.5 space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#f5efe2]">
                  Export / Import Archive (.json)
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="px-3 py-1.5 rounded bg-[#212b38] border border-[#d8b26e]/50 text-[#f5efe2] hover:bg-[#2b384a] cursor-pointer flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#d8b26e]" /> Download World JSON
                  </button>
                  <label className="px-3 py-1.5 rounded bg-white/5 border border-white/15 text-[#e6e0d3] hover:bg-white/10 cursor-pointer flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" /> Load JSON File
                    <input type="file" accept="application/json,.json" onChange={handleImportFile} className="hidden" />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="Or paste exported world JSON here..."
                    className="flex-1 px-2.5 py-1.5 rounded bg-[#0c121a] border border-white/15 text-[#f5efe2] placeholder-[#6c7a89] focus:outline-none focus:border-[#d8b26e]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const ok = onImportJson(importText);
                      setStatusMsg(ok ? 'World archive imported!' : 'Invalid JSON world save.');
                      if (ok) setImportText('');
                    }}
                    className="px-3 py-1.5 rounded bg-white/10 text-[#f5efe2] hover:bg-white/15 cursor-pointer"
                  >
                    Import
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
