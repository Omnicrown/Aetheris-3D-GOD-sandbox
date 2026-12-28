import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import {
  ABILITIES,
  AbilityId,
  BuildingDef,
  BuildingShape,
  CreatureShape,
  SpeciesDef,
  Temperament,
} from '../game/data';

interface CreatorModalProps {
  onClose: () => void;
  onSaveCreature: (def: SpeciesDef, spawnNow: boolean) => void;
  onSaveBuilding: (def: BuildingDef, spawnNow: boolean) => void;
}

const CREATURE_SHAPES: Array<{ id: CreatureShape; label: string }> = [
  { id: 'humanoid', label: 'Humanoid' },
  { id: 'quadruped', label: 'Beast' },
  { id: 'winged', label: 'Winged' },
  { id: 'mech', label: 'Mech' },
  { id: 'orb', label: 'Psionic Orb' },
];

const BUILDING_SHAPES: Array<{ id: BuildingShape; label: string }> = [
  { id: 'village', label: 'Village' },
  { id: 'castle', label: 'Castle' },
  { id: 'city', label: 'City' },
  { id: 'magic_tower', label: 'Tower' },
  { id: 'spaceship', label: 'Spaceship' },
];

const TEMPERAMENTS: Array<{ id: Temperament; label: string }> = [
  { id: 'social', label: 'Social' },
  { id: 'herbivore', label: 'Peaceful' },
  { id: 'curious', label: 'Curious' },
  { id: 'aggressive', label: 'Aggressive' },
  { id: 'predator', label: 'Predator' },
];

export const CreatorModal: React.FC<CreatorModalProps> = ({
  onClose,
  onSaveCreature,
  onSaveBuilding,
}) => {
  const [kind, setKind] = useState<'creature' | 'building'>('creature');
  const [name, setName] = useState('');
  const [creatureShape, setCreatureShape] = useState<CreatureShape>('humanoid');
  const [buildingShape, setBuildingShape] = useState<BuildingShape>('magic_tower');
  const [size, setSize] = useState(1.1);
  const [primaryColor, setPrimaryColor] = useState('#3f8f9d');
  const [accentColor, setAccentColor] = useState('#ffcf6b');
  const [health, setHealth] = useState(140);
  const [speed, setSpeed] = useState(5.2);
  const [temperament, setTemperament] = useState<Temperament>('social');
  const [abilities, setAbilities] = useState<AbilityId[]>(['builder']);

  const toggleAbility = (id: AbilityId) => {
    setAbilities((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const buildAndSave = (spawnNow: boolean) => {
    const cleanName = name.trim() || (kind === 'creature' ? 'Starborn' : 'Outpost');
    const slug = `${kind === 'creature' ? 'custom_c' : 'custom_b'}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    if (kind === 'creature') {
      const flying = abilities.includes('flying') || creatureShape === 'winged';
      const resolvedAbilities: AbilityId[] =
        flying && !abilities.includes('flying')
          ? [...abilities, 'flying']
          : abilities;
      const hostileTo =
        temperament === 'predator'
          ? ['human', 'elf', 'orc', 'animal', 'robot', 'alien']
          : temperament === 'aggressive'
          ? ['human', 'elf', 'orc', 'animal']
          : ['dragon'];

      const def: SpeciesDef = {
        id: slug,
        name: cleanName,
        era: 'Custom',
        temperament,
        roleSummary: 'Custom designed lifeform',
        shape: creatureShape,
        maxHp: health,
        speed,
        damage: Math.max(8, Math.round(health * 0.12)),
        attackRange: resolvedAbilities.includes('psionic') || resolvedAbilities.includes('fire_breath') ? 3.8 : 2.0,
        attackCooldown: 1.25,
        sightRange: flying ? 28 : 19,
        maxAge: 140,
        hungerRate: 0.55,
        flying,
        flightHeight: flying ? 8.0 : 0,
        scale: size,
        hitRadius: Math.max(0.95, 1.1 * size),
        canBuild: resolvedAbilities.includes('builder'),
        abilities: resolvedAbilities,
        colors: {
          primary: primaryColor,
          secondary: '#2f3845',
          accent: accentColor,
          swatch: primaryColor,
        },
        preferredBiomes: ['plains', 'forest', 'highland'],
        hostileTo,
        traits: resolvedAbilities.length > 0
          ? resolvedAbilities.map((a) => ABILITIES.find((x) => x.id === a)?.label ?? a).slice(0, 3)
          : ['Custom'],
        namePool: [cleanName, `${cleanName} II`, `${cleanName} Prime`, `${cleanName} Nova`],
        isCustom: true,
      };
      onSaveCreature(def, spawnNow);
    } else {
      const def: BuildingDef = {
        id: slug,
        name: cleanName,
        shape: buildingShape,
        era: 'Custom',
        maxHp: Math.max(200, health * 3),
        capacity: Math.round(6 * size),
        scale: size,
        radius: Math.max(2.8, 3.8 * size),
        tier: size > 1.3 ? 3 : 2,
        colors: {
          primary: primaryColor,
          secondary: '#374151',
          accent: accentColor,
          swatch: accentColor,
        },
        roleSummary: 'Custom designed structure',
        isCustom: true,
      };
      onSaveBuilding(def, spawnNow);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-modal-title"
    >
      <div className="hud-surface-strong w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-lg p-5 text-[#f0ede6]">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#d8b26e]" />
            <h2 id="creator-modal-title" className="font-display text-base font-bold tracking-[0.08em] text-[#f5efe2]">
              Creator Workshop
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close creator"
            className="w-8 h-8 rounded flex items-center justify-center border border-white/15 text-[#c7d0da] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Type Switch */}
        <div className="grid grid-cols-2 gap-1.5 mt-4 p-1 rounded bg-white/5">
          <button
            type="button"
            onClick={() => setKind('creature')}
            className={`py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
              kind === 'creature' ? 'bg-[#d8b26e] text-[#10161e]' : 'text-[#c7d0da] hover:text-white'
            }`}
          >
            Creature
          </button>
          <button
            type="button"
            onClick={() => setKind('building')}
            className={`py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
              kind === 'building' ? 'bg-[#d8b26e] text-[#10161e]' : 'text-[#c7d0da] hover:text-white'
            }`}
          >
            Object / Building
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs">
          {/* Name */}
          <div>
            <label htmlFor="creator-name" className="block text-[#b4c0cd] mb-1">
              Name
            </label>
            <input
              id="creator-name"
              type="text"
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === 'creature' ? 'e.g. Solar Paladin' : 'e.g. Obsidian Spire'}
              className="w-full px-3 py-2 rounded bg-[#0c121a] border border-white/15 text-[#f5efe2] placeholder-[#6c7a89] focus:outline-none focus:border-[#d8b26e]"
            />
          </div>

          {/* Shape */}
          <div>
            <span className="block text-[#b4c0cd] mb-1.5">Shape</span>
            <div className="flex flex-wrap gap-1.5">
              {(kind === 'creature' ? CREATURE_SHAPES : BUILDING_SHAPES).map((sh) => {
                const active = kind === 'creature' ? creatureShape === sh.id : buildingShape === sh.id;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() =>
                      kind === 'creature'
                        ? setCreatureShape(sh.id as CreatureShape)
                        : setBuildingShape(sh.id as BuildingShape)
                    }
                    className={`px-2.5 py-1.5 rounded border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#212b38] border-[#d8b26e] text-[#f5efe2]'
                        : 'bg-white/[0.03] border-white/10 text-[#b4c0cd] hover:text-white'
                    }`}
                  >
                    {sh.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Colors */}
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#0c121a] border border-white/15 cursor-pointer">
              <span className="text-[#b4c0cd]">Primary Color</span>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#0c121a] border border-white/15 cursor-pointer">
              <span className="text-[#b4c0cd]">Accent Color</span>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
              />
            </label>
          </div>

          {/* Size & Health */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-[#b4c0cd] mb-1">
                <label htmlFor="creator-size">Size</label>
                <span className="font-mono-num text-[#f0ede6]">{size.toFixed(1)}x</span>
              </div>
              <input
                id="creator-size"
                type="range"
                min={0.6}
                max={2.2}
                step={0.1}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="sandbox-slider w-full"
              />
            </div>
            <div>
              <div className="flex justify-between text-[#b4c0cd] mb-1">
                <label htmlFor="creator-hp">{kind === 'creature' ? 'Health' : 'Durability'}</label>
                <span className="font-mono-num text-[#f0ede6]">
                  {kind === 'creature' ? health : health * 3}
                </span>
              </div>
              <input
                id="creator-hp"
                type="range"
                min={50}
                max={400}
                step={10}
                value={health}
                onChange={(e) => setHealth(Number(e.target.value))}
                className="sandbox-slider w-full"
              />
            </div>
          </div>

          {/* Creature-specific Speed, Temperament & Abilities */}
          {kind === 'creature' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[#b4c0cd] mb-1">
                    <label htmlFor="creator-speed">Speed</label>
                    <span className="font-mono-num text-[#f0ede6]">{speed.toFixed(1)} m/s</span>
                  </div>
                  <input
                    id="creator-speed"
                    type="range"
                    min={2.0}
                    max={11.0}
                    step={0.2}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="sandbox-slider w-full"
                  />
                </div>
                <div>
                  <label htmlFor="creator-behavior" className="block text-[#b4c0cd] mb-1">
                    Behavior
                  </label>
                  <select
                    id="creator-behavior"
                    value={temperament}
                    onChange={(e) => setTemperament(e.target.value as Temperament)}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0c121a] border border-white/15 text-[#f5efe2] focus:outline-none focus:border-[#d8b26e]"
                  >
                    {TEMPERAMENTS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="block text-[#b4c0cd] mb-1.5">Abilities</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {ABILITIES.map((ab) => {
                    const checked = abilities.includes(ab.id);
                    return (
                      <label
                        key={ab.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#212b38] border-[#d8b26e]/70 text-[#f5efe2]'
                            : 'bg-white/[0.02] border-white/10 text-[#b4c0cd] hover:text-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAbility(ab.id)}
                          className="accent-[#d8b26e]"
                        />
                        <span className="truncate">{ab.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 mt-5 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded border border-white/15 text-xs text-[#c7d0da] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => buildAndSave(false)}
            className="px-3.5 py-2 rounded bg-white/10 text-xs font-medium text-[#f5efe2] hover:bg-white/15 cursor-pointer"
          >
            Save Template
          </button>
          <button
            type="button"
            data-testid="creator-save-spawn"
            onClick={() => buildAndSave(true)}
            className="px-4 py-2 rounded bg-[#d8b26e] text-xs font-semibold text-[#10161e] hover:bg-[#e5c382] cursor-pointer"
          >
            Save &amp; Spawn
          </button>
        </div>
      </div>
    </div>
  );
};
