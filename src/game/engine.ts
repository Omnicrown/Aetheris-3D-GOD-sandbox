import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  BIOMES,
  BUILDINGS_LIST,
  BUILDINGS_MAP,
  BiomeId,
  DAY_DURATION_SEC,
  DEFAULT_WORLD_PRESET,
  DISASTERS,
  DisasterId,
  DockTab,
  GOD_POWERS,
  GodPowerId,
  SPECIES_MAP,
  SeasonId,
  SpeciesId,
  TECH_ERAS,
  TerrainBrushId,
  TimeSpeed,
  WATER_LEVEL,
  WORLD_PRESETS,
  WORLD_SIZE,
  WeatherId,
  WorldAlgorithm,
  WorldLawId,
  WorldPresetId,
} from './data';
import {
  SerializedWorldData,
  WorldBuildConfig,
  WorldData,
  WorldStatsSummary,
  applyTerrainBrush,
  carveCrater,
  computeWorldStats,
  deserializeWorld,
  generateWorld,
  getBiomeColor,
  mulberry32,
  paintBiomeBrush,
  paintWaterBrush,
  resolveWorldConfig,
  sampleHeight,
  sampleLava,
  sampleSlope,
  serializeWorld,
} from './worldGen';
import {
  BuildingEntity,
  ChronicleEntry,
  CreatureEntity,
  CreatureGenetics,
  KingdomResources,
  LifeStage,
  SerializedSimulationState,
  SimulationState,
  WorldLaws,
  applyDisasterDamage,
  applyGodPower,
  createBuilding,
  createCreature,
  createSimulationState,
  declareWar,
  deserializeSimulation,
  getSpeciesCounts,
  makeAlliance,
  makePeace,
  populateInitialWorld,
  pushChronicle,
  serializeSimulation,
  setSeason as setSimSeason,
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
import { CreatureVisualRig, buildCreatureRig, disposeCreatureRig } from './creatureModels';
import { BuildingVisualRig, buildBuildingRig, disposeBuildingRig } from './buildingModels';
import { computeJawEmissive } from './dragonBreath';
import { DragonBreathVfx, DragonBreathVfxInput } from './dragonBreathVfx';
import {
  HARD_PROP_CAP,
  PropKind,
  PropLayoutSlot,
  generatePropLayout,
  samplePropTransform,
  shadeHex,
} from './propLayout';
import { InstancedPropBatches } from './propBatches';
import {
  BuildingPBRSet,
  TerrainPBRMaps,
  createContactShadowTexture,
  createRingTexture,
  createSoftGlowTexture,
  createTerrainPBRMaps,
  getBuildingPBRMaps,
} from './textures';
import { sandboxAudio } from './audio';

export interface SelectedCreatureSnapshot {
  kind: 'creature';
  id: number;
  name: string;
  gender: 'Female' | 'Male' | 'Ageless';
  lifeStage: LifeStage;
  personality: string;
  profession: string;
  intelligence: number;
  genetics: CreatureGenetics;
  childrenCount: number;
  gold: number;
  religion: string;
  memories: string[];
  immortal: boolean;
  isRuler: boolean;
  speciesId: SpeciesId;
  speciesName: string;
  era: string;
  temperament: string;
  kingdomName: string | null;
  swatch: string;
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  age: number;
  maxAge: number;
  speed: number;
  state: string;
  infected: number;
  kills: number;
  meals: number;
  abilities: string[];
  traits: string[];
  blessed: boolean;
  cursed: boolean;
  mad: boolean;
  favorite: boolean;
  x: number;
  y: number;
  z: number;
}

export interface SelectedBuildingSnapshot {
  kind: 'building';
  id: number;
  buildingId: string;
  name: string;
  typeName: string;
  era: string;
  kingdomName: string | null;
  swatch: string;
  hp: number;
  maxHp: number;
  residents: number;
  capacity: number;
  wealth: number;
  tier: number;
  x: number;
  y: number;
  z: number;
}

export type SelectedEntitySnapshot = SelectedCreatureSnapshot | SelectedBuildingSnapshot;

export interface KingdomSnapshot {
  id: number;
  name: string;
  speciesId: SpeciesId;
  speciesName: string;
  color: string;
  population: number;
  settlements: number;
  wealth: number;
  foundedYear: number;
  wars: number[];
  allies: number[];
  tradePacts: number[];
  government: string;
  techEra: number;
  techEraName: string;
  knowledge: number;
  nextTechReq: number | null;
  resources: KingdomResources;
  culture: string;
  deity: string;
  rulerName: string | null;
}

export interface HudSnapshot {
  year: number;
  season: SeasonId;
  algorithm: WorldAlgorithm;
  timeOfDay: number;
  weather: WeatherId;
  population: number;
  buildingsCount: number;
  kingdomsCount: number;
  floodActive: boolean;
  speciesCounts: Record<string, number>;
  buildingCounts: Record<string, number>;
  kingdoms: KingdomSnapshot[];
  laws: WorldLaws;
  chronicle: ChronicleEntry[];
  seed: number;
  preset: WorldPresetId;
  worldSize: number;
  maxRealms: number;
  propCap: number;
  worldStats: WorldStatsSummary;
  selected: SelectedEntitySnapshot | null;
  followSelected: boolean;
  possessSelected: boolean;
}

export interface EngineCallbacks {
  onSnapshot: (snap: HudSnapshot) => void;
}

interface SailingShipSlot {
  group: THREE.Group;
  orbitA: number;
  orbitB: number;
  speed: number;
  phase: number;
  bobPhase: number;
}

interface RainSplashSlot {
  x: number;
  y: number;
  z: number;
  t: number;
  speed: number;
  maxScale: number;
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

interface FallingMeteor {
  mesh: THREE.Mesh;
  glow: THREE.Sprite;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  elapsed: number;
  duration: number;
  trailTimer: number;
}

interface LightningBoltVfx {
  line: THREE.Line;
  light: THREE.PointLight;
  elapsed: number;
  duration: number;
}

interface ShockwaveVfx {
  mesh: THREE.Mesh;
  elapsed: number;
  duration: number;
  maxScale: number;
}

interface CloudCluster {
  group: THREE.Group;
  speed: number;
  baseY: number;
  driftPhase: number;
}

const PARTICLE_POOL_SIZE = 240;
const WEATHER_PARTICLE_COUNT = 650;
const RAIN_STREAK_COUNT = 950;
const RAIN_SPLASH_COUNT = 64;
const FIREFLY_COUNT = 90;

// Cinematic Color Grading ShaderPass (split toning, vibrance, contrast, mood tint, vignette)
const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSaturation: { value: 1.08 },
    uContrast: { value: 1.05 },
    uShadowTint: { value: new THREE.Color(0x142030) },
    uHighlightTint: { value: new THREE.Color(0xfff4e0) },
    uSplitStrength: { value: 0.14 },
    uMoodTint: { value: new THREE.Color(0xffffff) },
    uMoodStrength: { value: 0.08 },
    uVignette: { value: 0.24 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uContrast;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uSplitStrength;
    uniform vec3 uMoodTint;
    uniform float uMoodStrength;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = max(tex.rgb, vec3(0.0));

      // Gentle filmic contrast pivot
      col = (col - 0.18) * uContrast + 0.18;
      col = max(col, vec3(0.0));

      // Luminance-weighted saturation / vibrance
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, uSaturation);

      // Subtle warm highlight / cool shadow split toning
      float hi = smoothstep(0.35, 1.1, lum);
      float lo = 1.0 - smoothstep(0.0, 0.45, lum);
      col = mix(col, col * (vec3(1.0) + (uHighlightTint - vec3(0.5)) * 0.35), hi * uSplitStrength);
      col = mix(col, col + (uShadowTint * 0.22), lo * uSplitStrength);

      // Weather & time-of-day atmospheric color grade
      col = mix(col, col * uMoodTint, uMoodStrength);

      // Soft cinema vignette
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * uVignette * 2.2;
      col *= clamp(vig, 0.65, 1.0);

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};

const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _colorAlt = new THREE.Color();
const _infectedTint = new THREE.Color(0x6ee067);
const _up = new THREE.Vector3(0, 1, 0);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GodSandboxEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private resizeObserver: ResizeObserver;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private waterMesh: THREE.Mesh;
  private waterMat: THREE.ShaderMaterial;
  private skirtMesh: THREE.Mesh;
  private fog: THREE.FogExp2;

  private terrainGeo!: THREE.BufferGeometry;
  private terrainMat!: THREE.MeshStandardMaterial;
  private terrainMesh!: THREE.Mesh;
  private heightTexData!: Uint8Array;
  private heightTex!: THREE.DataTexture;
  private lavaEmissiveData!: Uint8Array;
  private lavaEmissiveTex!: THREE.DataTexture;

  private pbrMaps: TerrainPBRMaps;
  private buildingPBR: BuildingPBRSet;
  private shadowTex: THREE.CanvasTexture;
  private ringTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;

  // Post-processing HDR bloom + color grading (GPU path)
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private colorGradingPass: ShaderPass | null = null;
  private outputPass: OutputPass | null = null;

  // Real-time planar water reflection render target (GPU path)
  private reflectionRT: THREE.WebGLRenderTarget | null = null;
  private reflectionCamera: THREE.PerspectiveCamera;
  private waterClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_LEVEL + 0.06);
  private reflectionMatrix = new THREE.Matrix4();

  private propSlots: PropLayoutSlot[] = [];
  private propBatches!: InstancedPropBatches;
  private sceneryGroup: THREE.Group | null = null;
  private sailingShips: SailingShipSlot[] = [];

  private clouds: CloudCluster[] = [];
  private cloudMats: THREE.SpriteMaterial[] = [];
  private cloudBankMat: THREE.MeshStandardMaterial | null = null;

  // Volumetric low-lying valley mist planes & crepuscular god-ray shafts
  private mistMeshes: THREE.Mesh[] = [];
  private mistMats: THREE.ShaderMaterial[] = [];
  private godRayMeshes: THREE.Mesh[] = [];
  private godRayMats: THREE.ShaderMaterial[] = [];
  private godRayGroup: THREE.Group;

  // Snowflakes (Points) + slanted 3D Rain Streaks (LineSegments) + Expanding Rain Splashes
  private weatherPoints: THREE.Points;
  private weatherPositions: Float32Array;
  private weatherMat: THREE.PointsMaterial;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private rainMat: THREE.LineBasicMaterial;
  private rainSplashMesh: THREE.InstancedMesh;
  private rainSplashes: RainSplashSlot[] = [];
  private stormFlashTimer = 6.5;

  private fireflyPoints: THREE.Points;
  private fireflyBasePos: Float32Array;
  private fireflyMat: THREE.PointsMaterial;

  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private meteors: FallingMeteor[] = [];
  private lightningBolts: LightningBoltVfx[] = [];
  private shockwaves: ShockwaveVfx[] = [];
  private blackHoleMeshes = new Map<number, { group: THREE.Group; disk: THREE.Mesh; disk2: THREE.Mesh }>();
  private plagueMeshes = new Map<number, { group: THREE.Group; mat: THREE.MeshBasicMaterial }>();
  private tornadoMeshes = new Map<number, { group: THREE.Group; rings: THREE.Mesh[] }>();
  private volcanoMeshes = new Map<number, { group: THREE.Group; lava: THREE.Mesh; glow: THREE.Sprite }>();
  private acidMeshes = new Map<number, { group: THREE.Group; mat: THREE.MeshBasicMaterial }>();
  private mushroomClouds: Array<{
    group: THREE.Group;
    stem: THREE.Mesh;
    stemMat: THREE.MeshStandardMaterial;
    cap: THREE.Group;
    capMats: THREE.MeshStandardMaterial[];
    ring: THREE.Mesh;
    flash: THREE.Sprite;
    elapsed: number;
    duration: number;
  }> = [];
  private volcanoBombs: Array<{
    mesh: THREE.Mesh;
    sx: number;
    sy: number;
    sz: number;
    tx: number;
    tz: number;
    ty: number;
    elapsed: number;
    duration: number;
  }> = [];
  private favoriteHalos = new Map<number, THREE.Mesh>();
  private dragonBreathVfx!: DragonBreathVfx;
  private dragonBreathInputs: DragonBreathVfxInput[] = [];
  private tmpMouthPos = new THREE.Vector3();

  private reticleMesh: THREE.Mesh;
  private selectRingMesh: THREE.Mesh;

  private world!: WorldData;
  private sim!: SimulationState;
  private creatureRigs = new Map<number, CreatureVisualRig>();
  private creatureHitProxies: THREE.Object3D[] = [];
  private buildingRigs = new Map<number, BuildingVisualRig>();
  private buildingHitProxies: THREE.Object3D[] = [];

  private mode: 'title' | 'playing' = 'title';
  private tab: DockTab = 'inspect';
  private terrainBrush: TerrainBrushId = 'raise';
  private paintBiome: BiomeId = 'forest';
  private spawnSpecies: SpeciesId = 'human';
  private selectedBuildingId: string = 'village';
  private selectedDisaster: DisasterId = 'meteor';
  private selectedPower: GodPowerId = 'bless';
  private weather: WeatherId = 'clear';
  private brushRadius = 11;
  private timeSpeed: TimeSpeed = 1;
  private timeOfDay = 0.36;
  private dayCycleActive = true;

  private selectedKind: 'creature' | 'building' | null = null;
  private selectedId: number | null = null;
  private followSelected = false;
  private possessSelected = false;
  private worldAlgorithm: WorldAlgorithm = 'archipelago';
  private worldPreset: WorldPresetId = DEFAULT_WORLD_PRESET;
  private maxRealms: number = WORLD_PRESETS[DEFAULT_WORLD_PRESET].maxRealms;
  private propCap: number = WORLD_PRESETS[DEFAULT_WORLD_PRESET].propCap;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDown = false;
  private pointerButton = 0;
  private pointerMovedDist = 0;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerWorldHit = new THREE.Vector3();
  private hasGroundHit = false;
  private spawnDragCooldown = 0;
  private sculptParticleTimer = 0;
  private keys = new Set<string>();
  private cameraIntroActive = false;
  private cameraTargetPos = new THREE.Vector3(0, 52, 92);
  private cameraTargetLook = new THREE.Vector3(0, 2, 0);
  private shakeTrauma = 0;

  private frameId = 0;
  private disposed = false;
  private lastTs = 0;
  private elapsedReal = 0;
  private lastSnapshotTs = 0;
  private orbitAngle = 0.45;
  private contextLost = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialMode: 'title' | 'playing') {
    this.container = container;
    this.callbacks = callbacks;
    this.mode = initialMode;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x8ecae6, 0.0022);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x8ecae6);

    // Subtle studio PBR IBL so metals glint without washing out matte terrain
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    (this.scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.28;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.6, 850);
    this.camera.position.set(62, 48, 86);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 175;
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.minPolarAngle = 0.14;
    this.controls.target.set(0, 2, 0);
    this.controls.addEventListener('start', () => {
      this.cameraIntroActive = false;
      if (!this.possessSelected) {
        this.followSelected = false;
      }
    });

    // Procedural PBR & soft textures (warm building PBR singleton with renderer max anisotropy)
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);
    this.pbrMaps = createTerrainPBRMaps(maxAniso);
    this.buildingPBR = getBuildingPBRMaps(maxAniso);
    this.shadowTex = createContactShadowTexture();
    this.ringTex = createRingTexture();
    this.glowTex = createSoftGlowTexture();

    this.reflectionCamera = new THREE.PerspectiveCamera(46, w / h, 0.6, 850);
    this.godRayGroup = new THREE.Group();
    this.scene.add(this.godRayGroup);

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x7bdff2, 0x4f6d3a, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 2.6);
    this.sunLight.position.set(70, 95, 45);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 230;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Dynamic Sky Dome Shader (guards tonemapping when inside HDR EffectComposer)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x219ebc) },
        uHorizonColor: { value: new THREE.Color(0x8ecae6) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1d0) },
        uNightAmount: { value: 0.0 },
        uTime: { value: 0.0 },
        uOvercast: { value: 0.0 },
        uInComposer: { value: this.isSoftwareGl ? 0.0 : 1.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightAmount;
        uniform float uTime;
        uniform float uOvercast;
        uniform float uInComposer;
        varying vec3 vWorldDir;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.58));

          float sunVis = (1.0 - uNightAmount * 0.85) * (1.0 - uOvercast * 0.78);
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 10.0) * 0.42 * sunVis;
          col += uSunColor * smoothstep(0.9965, 0.9992, sunDot) * (uInComposer > 0.5 ? 2.1 : 1.45) * sunVis;

          if (uNightAmount > 0.02 && dir.y > 0.05 && uOvercast < 0.7) {
            vec3 starCell = floor(dir * 220.0);
            float s = hash31(starCell);
            if (s > 0.9942) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + s * 100.0);
              col += vec3(0.85, 0.92, 1.0) * uNightAmount * (1.0 - uOvercast) * twinkle * smoothstep(0.05, 0.35, dir.y) * 0.95;
            }
          }

          if (dir.y < 0.0) {
            col = mix(uHorizonColor, uHorizonColor * 0.55, clamp(-dir.y * 3.0, 0.0, 1.0));
          }

          gl_FragColor = vec4(col, 1.0);
          if (uInComposer < 0.5) {
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(520, 28, 18), this.skyMat);
    this.scene.add(this.skyMesh);

    // Upgraded Water Shader with planar reflections, rotated waves, animated rain ripples & dynamic flood foam
    if (!this.isSoftwareGl) {
      this.reflectionRT = new THREE.WebGLRenderTarget(512, 512, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        type: THREE.UnsignedByteType,
      });
    }

    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1d0) },
        uSkyColor: { value: new THREE.Color(0x8ecae6) },
        uDeepColor: { value: new THREE.Color(0x0b3954) },
        uShallowColor: { value: new THREE.Color(0x2ec4b6) },
        uFogColor: { value: this.fog.color.clone() },
        uFogDensity: { value: this.fog.density },
        uHeightTex: { value: null },
        uWorldSize: { value: WORLD_SIZE },
        uWaterLevel: { value: WATER_LEVEL },
        uStorminess: { value: 0.0 },
        uNightAmount: { value: 0.0 },
        uReflectionTex: { value: this.reflectionRT ? this.reflectionRT.texture : null },
        uReflectionMatrix: { value: this.reflectionMatrix },
        uHasReflection: { value: this.reflectionRT ? 1.0 : 0.0 },
        uInComposer: { value: this.isSoftwareGl ? 0.0 : 1.0 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uStorminess;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float dist = length(wp.xz);
          float waveAmp = smoothstep(260.0, 48.0, dist) * (1.0 + uStorminess * 1.15);
          float p1 = dot(wp.xz, vec2(0.73, 0.68));
          float p2 = dot(wp.xz, vec2(-0.42, 0.91));
          float p3 = dot(wp.xz, vec2(0.94, -0.34));
          float w = sin(p1 * 0.22 + uTime * 1.1) * 0.095
                  + sin(p2 * 0.29 - uTime * 0.85) * 0.065
                  + sin(p3 * 0.41 + uTime * 1.45) * 0.04;
          wp.y += w * waveAmp;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform sampler2D uHeightTex;
        uniform float uWorldSize;
        uniform float uWaterLevel;
        uniform float uStorminess;
        uniform float uNightAmount;
        uniform sampler2D uReflectionTex;
        uniform mat4 uReflectionMatrix;
        uniform float uHasReflection;
        uniform float uInComposer;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float rainRippleLayer(vec2 p, float t, float scale) {
          vec2 uv = p * scale;
          vec2 id = floor(uv);
          vec2 gv = fract(uv) - 0.5;
          float rnd = hash21(id);
          float isDrop = step(0.55, fract(rnd * 7.13));
          float phase = fract(t * 0.65 + rnd);
          vec2 offset = vec2(rnd - 0.5, fract(rnd * 17.3) - 0.5) * 0.36;
          float d = length(gv - offset);
          float ring = smoothstep(0.09, 0.0, abs(d - phase * 0.38)) * (1.0 - phase) * (1.0 - phase);
          return ring * isDrop;
        }

        float waveNoise(vec2 p) {
          float a = sin(dot(p, vec2(0.76, 0.65)) * 0.54 + uTime * 1.05);
          float b = sin(dot(p, vec2(-0.56, 0.83)) * 0.72 - uTime * 0.86);
          float c = sin(dot(p, vec2(0.91, -0.41)) * 1.12 + uTime * 1.42);
          float d = sin(dot(p, vec2(-0.82, -0.57)) * 1.64 - uTime * 1.18);
          float r = a * 0.33 + b * 0.28 + c * 0.22 + d * 0.17;
          if (uStorminess > 0.05) {
            r += sin(dot(p, vec2(0.32, -0.95)) * 3.8 + uTime * 4.8) * 0.12 * uStorminess;
          }
          return r;
        }

        void main() {
          vec2 hUv = (vWorldPos.xz / uWorldSize) + 0.5;
          float inMap = step(0.0, hUv.x) * step(hUv.x, 1.0) * step(0.0, hUv.y) * step(hUv.y, 1.0);
          float encodedH = mix(0.0, texture2D(uHeightTex, clamp(hUv, 0.0, 1.0)).r, inMap);
          float terrainH = encodedH * 33.0 - 9.0;
          float depth = max(0.0, uWaterLevel - terrainH);
          float dist = length(cameraPosition - vWorldPos);
          float distFade = smoothstep(230.0, 38.0, dist);
          float dayVis = 1.0 - uNightAmount * 0.72;

          float e = 0.6;
          float h0 = waveNoise(vWorldPos.xz * 0.54);
          float hx = waveNoise((vWorldPos.xz + vec2(e, 0.0)) * 0.54);
          float hz = waveNoise((vWorldPos.xz + vec2(0.0, e)) * 0.54);
          float normalAmp = (0.58 + uStorminess * 0.34) * (0.25 + 0.75 * distFade);
          vec3 N = normalize(vec3((h0 - hx) * normalAmp, 1.0, (h0 - hz) * normalAmp));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Physical Schlick Fresnel & vibrant depth transition (#2ec4b6 shore -> #0b3954 offshore)
          float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 3.8);
          float depthT = smoothstep(0.12, 4.8, depth);
          vec3 baseWater = mix(uShallowColor, uDeepColor, depthT);

          // Planar reflection projected from mirrored virtual camera
          vec3 reflCol = uSkyColor * 0.86;
          if (uHasReflection > 0.5) {
            vec4 reflClip = uReflectionMatrix * vec4(vWorldPos.x, uWaterLevel, vWorldPos.z, 1.0);
            vec2 reflUv = (reflClip.xy / max(reflClip.w, 0.001)) * 0.5 + 0.5;
            reflUv += N.xz * (0.032 + uStorminess * 0.022);
            reflUv = clamp(reflUv, vec2(0.003), vec2(0.997));
            vec3 sampledRefl = texture2D(uReflectionTex, reflUv).rgb;
            reflCol = mix(uSkyColor * 0.8, sampledRefl, 0.86);
          }

          float reflWeight = clamp(fresnel * mix(0.45, 0.8, depthT), 0.04, 0.78);
          vec3 col = mix(baseWater, reflCol, reflWeight);

          // Soft wave crest highlights & subtle distance-faded rain ripples
          col += vec3(0.14, 0.26, 0.32) * smoothstep(0.46, 0.96, h0) * (0.22 + uStorminess * 0.3) * dayVis * distFade;
          if (uStorminess > 0.08) {
            float rip = rainRippleLayer(vWorldPos.xz, uTime * 1.35, 0.26)
                      + rainRippleLayer(vWorldPos.xz + vec2(7.1, 4.3), uTime * 1.65, 0.42) * 0.65;
            col += mix(vec3(0.45, 0.62, 0.78), vec3(0.18, 0.28, 0.42), uNightAmount)
                 * rip * 0.095 * uStorminess * distFade * (0.35 + 0.65 * dayVis);
          }

          // Sun specular sparkle (HDR > 1.0 feeds selective bloom on GPU)
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 128.0);
          col += uSunColor * spec * ((uInComposer > 0.5 ? 2.0 : 1.1) - uStorminess * 0.65);

          // Subtle animated white foam ring where water meets terrain
          float shoreWave = sin(depth * 8.5 - uTime * 2.35 + sin(vWorldPos.x * 0.24 + vWorldPos.z * 0.24) * 1.35) * 0.5 + 0.5;
          float foamBand = inMap * (1.0 - smoothstep(0.02, 0.95 + uStorminess * 0.3, depth));
          float foam = foamBand * (0.42 + 0.58 * smoothstep(0.32, 0.86, shoreWave));
          vec3 foamCol = mix(vec3(0.97, 0.99, 1.0), vec3(0.28, 0.38, 0.48), uNightAmount);
          col = mix(col, foamCol, clamp(foam * 0.58, 0.0, 0.75));

          float alpha = mix(0.72, 0.97, smoothstep(0.0, 2.0, depth));
          alpha = max(alpha, foam * 0.56);

          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, alpha);
          if (uInComposer < 0.5) {
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        }
      `,
    });
    const waterGeo = new THREE.PlaneGeometry(760, 760, 76, 76);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.y = WATER_LEVEL;
    this.waterMesh.renderOrder = 2;
    this.scene.add(this.waterMesh);

    // Seamless abyssal seabed beneath island
    const skirtMat = new THREE.MeshStandardMaterial({
      color: 0x071a2b,
      roughness: 0.98,
      metalness: 0.0,
    });
    const skirtGeo = new THREE.PlaneGeometry(820, 820, 1, 1);
    skirtGeo.rotateX(-Math.PI / 2);
    this.skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    this.skirtMesh.position.y = -8.4;
    this.scene.add(this.skirtMesh);

    // Drifting soft cloud layer & volumetric valley mist / crepuscular god-ray shafts
    this.createCloudLayer();
    this.createVolumetricAtmosphere();

    // Snowflakes (soft Points)
    this.weatherPositions = new Float32Array(WEATHER_PARTICLE_COUNT * 3);
    for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 140;
      this.weatherPositions[i * 3 + 1] = Math.random() * 58;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherMat = new THREE.PointsMaterial({
      color: 0xf2f7ff,
      size: 0.85,
      map: this.glowTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(wGeo, this.weatherMat);
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);

    // Crisp velocity-stretched 3D rain streak lines
    this.rainPositions = new Float32Array(RAIN_STREAK_COUNT * 6);
    for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 135;
      const ry = Math.random() * 58;
      const rz = (Math.random() - 0.5) * 135;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.25;
      this.rainPositions[idx + 4] = ry + 2.4;
      this.rainPositions[idx + 5] = rz;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xc8e0f6,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.rainLines.renderOrder = 6;
    this.scene.add(this.rainLines);

    // Expanding rain splash rings strictly on water surface (AdditiveBlending vanishes cleanly at fade-out)
    const splashGeo = new THREE.RingGeometry(0.84, 1.0, 22);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xdff2ff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.rainSplashMesh = new THREE.InstancedMesh(splashGeo, splashMat, RAIN_SPLASH_COUNT);
    this.rainSplashMesh.frustumCulled = false;
    this.rainSplashMesh.visible = false;
    this.rainSplashMesh.renderOrder = 3;
    for (let i = 0; i < RAIN_SPLASH_COUNT; i++) {
      this.rainSplashes.push({
        x: 0,
        y: -50,
        z: 0,
        t: Math.random(),
        speed: 1.15 + Math.random() * 0.85,
        maxScale: 0.65 + Math.random() * 0.85,
      });
      _mat4.makeScale(0.001, 0.001, 0.001);
      this.rainSplashMesh.setMatrixAt(i, _mat4);
    }
    this.rainSplashMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rainSplashMesh);

    // HDR EffectComposer with selective Emissive Bloom + Cinematic Color Grading (GPU path)
    if (!this.isSoftwareGl) {
      const rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        0.46, // strength
        0.58, // radius
        0.94  // threshold (only bright emissives & specular sparkles bloom!)
      );
      this.composer.addPass(this.bloomPass);

      this.colorGradingPass = new ShaderPass(ColorGradingShader);
      this.composer.addPass(this.colorGradingPass);

      this.outputPass = new OutputPass();
      this.composer.addPass(this.outputPass);
    }

    // Night fireflies drifting softly above lowlands
    this.fireflyBasePos = new Float32Array(FIREFLY_COUNT * 3);
    const ffPos = new Float32Array(FIREFLY_COUNT * 3);
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      const fx = (Math.random() - 0.5) * this.worldPresetSizeFallback() * 0.65;
      const fz = (Math.random() - 0.5) * this.worldPresetSizeFallback() * 0.65;
      const fy = 2.0 + Math.random() * 8.0;
      this.fireflyBasePos[i * 3] = fx;
      this.fireflyBasePos[i * 3 + 1] = fy;
      this.fireflyBasePos[i * 3 + 2] = fz;
      ffPos[i * 3] = fx;
      ffPos[i * 3 + 1] = fy;
      ffPos[i * 3 + 2] = fz;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: 0xffe484,
      size: 1.0,
      map: this.glowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireflyPoints = new THREE.Points(ffGeo, this.fireflyMat);
    this.fireflyPoints.visible = false;
    this.scene.add(this.fireflyPoints);

    // Pooled Zero-GC particle system
    const pGeo = new THREE.OctahedronGeometry(0.24, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Ground Brush / Spawn / Disaster Reticle
    const retGeo = new THREE.PlaneGeometry(2, 2);
    retGeo.rotateX(-Math.PI / 2);
    const retMat = new THREE.MeshBasicMaterial({
      map: this.ringTex,
      color: 0xd8b26e,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.reticleMesh = new THREE.Mesh(retGeo, retMat);
    this.reticleMesh.visible = false;
    this.reticleMesh.renderOrder = 4;
    this.scene.add(this.reticleMesh);

    // Selected Entity Ground Ring
    const selGeo = new THREE.PlaneGeometry(3.2, 3.2);
    selGeo.rotateX(-Math.PI / 2);
    const selMat = new THREE.MeshBasicMaterial({
      map: this.ringTex,
      color: 0x63f5b5,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.selectRingMesh = new THREE.Mesh(selGeo, selMat);
    this.selectRingMesh.visible = false;
    this.selectRingMesh.renderOrder = 5;
    this.scene.add(this.selectRingMesh);

    this.propBatches = new InstancedPropBatches(this.scene, this.isSoftwareGl, this.buildingPBR);
    this.dragonBreathVfx = new DragonBreathVfx(this.scene);

    this.buildWorld(4271);
    this.updateAtmosphere(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.emitSnapshot(true);

    this.lastTs = performance.now();
    this.scheduleNext();
  }

  private createCloudLayer(): void {
    const rng = mulberry32(9901);
    const cloudMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.cloudMats.push(cloudMat);

    for (let i = 0; i < 16; i++) {
      const group = new THREE.Group();
      const puffs = 4 + Math.floor(rng() * 4);
      for (let p = 0; p < puffs; p++) {
        const sp = new THREE.Sprite(cloudMat);
        const sx = 18 + rng() * 20;
        const sy = 5.5 + rng() * 5.0;
        sp.scale.set(sx, sy, 1);
        sp.position.set((rng() - 0.5) * 20, (rng() - 0.5) * 2.5, (rng() - 0.5) * 14);
        group.add(sp);
      }
      const baseY = 44 + rng() * 14;
      group.position.set((rng() - 0.5) * 260, baseY, (rng() - 0.5) * 260);
      this.scene.add(group);
      this.clouds.push({
        group,
        speed: 1.4 + rng() * 1.6,
        baseY,
        driftPhase: rng() * Math.PI * 2,
      });
    }

    // Scenic low-poly fluffy 3D cumulus cloud banks framing the archipelago horizon
    this.cloudBankMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      const dist = 118 + rng() * 34;
      const bank = new THREE.Group();
      const puffs = 4 + Math.floor(rng() * 3);
      for (let p = 0; p < puffs; p++) {
        const rad = 5.2 + rng() * 4.8;
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), this.cloudBankMat);
        m.scale.set(1.35 + rng() * 0.4, 0.56 + rng() * 0.24, 1.1 + rng() * 0.3);
        m.position.set((p - (puffs - 1) * 0.5) * 6.5, (rng() - 0.5) * 2.4, (rng() - 0.5) * 4.5);
        bank.add(m);
      }
      const baseY = 14.5 + rng() * 11.5;
      bank.position.set(Math.cos(a) * dist, baseY, Math.sin(a) * dist);
      bank.rotation.y = -a + Math.PI / 2;
      this.scene.add(bank);
      this.clouds.push({
        group: bank,
        speed: 0.16 + rng() * 0.18,
        baseY,
        driftPhase: rng() * Math.PI * 2,
      });
    }
  }

  private createVolumetricAtmosphere(): void {
    // 3 stacked animated FBM mist sheets hovering over valleys, rivers & coasts
    const mistHeights = [2.6, 4.9, 7.6];
    const mistScales = [250, 275, 295];
    for (let i = 0; i < mistHeights.length; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: i * 13.7 },
          uColor: { value: new THREE.Color(0xddecf5) },
          uOpacity: { value: 0.14 },
          uSeed: { value: i * 2.4 + 1.1 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uSeed;
          varying vec2 vUv;
          varying vec3 vWorldPos;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }

          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash(i);
            float b = hash(i + vec2(1.0, 0.0));
            float c = hash(i + vec2(0.0, 1.0));
            float d = hash(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }

          float fbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 3; i++) {
              v += a * vnoise(p);
              p = p * 2.04 + vec2(1.7, 9.2);
              a *= 0.5;
            }
            return v;
          }

          void main() {
            vec2 centered = vUv - 0.5;
            float radial = 1.0 - smoothstep(0.24, 0.5, length(centered));
            vec2 drift = vec2(uTime * 0.012, uTime * 0.005);
            float n = fbm(vUv * 5.2 + drift + uSeed);
            float wisps = smoothstep(0.36, 0.82, n);
            float dist = length(cameraPosition - vWorldPos);
            float nearFade = smoothstep(10.0, 34.0, dist);
            float alpha = wisps * radial * nearFade * uOpacity;
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      });
      const geo = new THREE.PlaneGeometry(mistScales[i], mistScales[i], 1, 1);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = mistHeights[i];
      mesh.renderOrder = 3;
      this.scene.add(mesh);
      this.mistMeshes.push(mesh);
      this.mistMats.push(mat);
    }

    // 5 soft angled crepuscular god-ray shafts
    const rayOffsets: Array<[number, number, number]> = [
      [-32, 26, -18],
      [-6, 28, -4],
      [24, 27, -22],
      [38, 25, 16],
      [-18, 25, 28],
    ];
    for (let i = 0; i < rayOffsets.length; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0xffe7b8) },
          uOpacity: { value: 0.06 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vViewDir;
          void main() {
            float edge = pow(abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.2);
            float vert = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
            float alpha = edge * vert * uOpacity;
            if (alpha < 0.002) discard;
            gl_FragColor = vec4(uColor * alpha, alpha);
          }
        `,
      });
      const rGeo = new THREE.CylinderGeometry(1.4, 12.5, 72, 12, 1, true);
      const mesh = new THREE.Mesh(rGeo, mat);
      mesh.position.set(rayOffsets[i][0], rayOffsets[i][1], rayOffsets[i][2]);
      mesh.renderOrder = 4;
      this.godRayGroup.add(mesh);
      this.godRayMeshes.push(mesh);
      this.godRayMats.push(mat);
    }
    this.scene.add(this.godRayGroup);
  }

  private updatePlanarReflection(): void {
    if (!this.reflectionRT || this.contextLost) return;

    const waterY = WATER_LEVEL + this.sim.waterOffset;
    const cam = this.camera;
    const reflCam = this.reflectionCamera;

    reflCam.fov = cam.fov;
    reflCam.aspect = cam.aspect;
    reflCam.near = cam.near;
    reflCam.far = cam.far;
    reflCam.updateProjectionMatrix();

    // Mirror camera position and forward direction across the horizontal water plane
    reflCam.position.set(cam.position.x, 2 * waterY - cam.position.y, cam.position.z);
    cam.getWorldDirection(_v3);
    _v3b.set(
      reflCam.position.x + _v3.x * 50,
      reflCam.position.y - _v3.y * 50,
      reflCam.position.z + _v3.z * 50
    );
    reflCam.up.set(0, 1, 0);
    reflCam.lookAt(_v3b);
    reflCam.updateMatrixWorld(true);

    this.reflectionMatrix.multiplyMatrices(reflCam.projectionMatrix, reflCam.matrixWorldInverse);
    this.waterClipPlane.set(_up, -waterY + 0.08);

    const prevWaterVis = this.waterMesh.visible;
    const prevRainVis = this.rainLines.visible;
    const prevSplashVis = this.rainSplashMesh.visible;
    const prevReticleVis = this.reticleMesh.visible;
    const prevSelectVis = this.selectRingMesh.visible;
    const prevGodRayVis = this.godRayGroup.visible;

    this.waterMesh.visible = false;
    this.rainLines.visible = false;
    this.rainSplashMesh.visible = false;
    this.reticleMesh.visible = false;
    this.selectRingMesh.visible = false;
    this.godRayGroup.visible = false;

    const prevTarget = this.renderer.getRenderTarget();
    const prevClip = this.renderer.clippingPlanes;
    this.renderer.clippingPlanes = [this.waterClipPlane];
    this.renderer.setRenderTarget(this.reflectionRT);
    this.renderer.clear();
    this.renderer.render(this.scene, reflCam);
    this.renderer.setRenderTarget(prevTarget);
    this.renderer.clippingPlanes = prevClip;

    this.waterMesh.visible = prevWaterVis;
    this.rainLines.visible = prevRainVis;
    this.rainSplashMesh.visible = prevSplashVis;
    this.reticleMesh.visible = prevReticleVis;
    this.selectRingMesh.visible = prevSelectVis;
    this.godRayGroup.visible = prevGodRayVis;
  }

  private worldPresetSizeFallback(): number {
    return this.world ? this.world.size : WORLD_PRESETS[this.worldPreset].worldSize;
  }

  private applyWorldBounds(worldSize: number, halfExtent: number): void {
    // Ocean & seabed planes scale cleanly with worldSize, disposing old buffers first
    const oceanExtent = Math.max(760, Math.round(worldSize * 4.2));
    const oceanSegs = Math.min(96, Math.max(48, Math.round(worldSize * 0.34)));
    this.waterMesh.geometry.dispose();
    const newWaterGeo = new THREE.PlaneGeometry(oceanExtent, oceanExtent, oceanSegs, oceanSegs);
    newWaterGeo.rotateX(-Math.PI / 2);
    this.waterMesh.geometry = newWaterGeo;
    this.waterMat.uniforms.uWorldSize.value = worldSize;

    const skirtExtent = Math.max(820, Math.round(worldSize * 4.5));
    this.skirtMesh.geometry.dispose();
    const newSkirtGeo = new THREE.PlaneGeometry(skirtExtent, skirtExtent, 1, 1);
    newSkirtGeo.rotateX(-Math.PI / 2);
    this.skirtMesh.geometry = newSkirtGeo;

    // Sky dome & camera clip/zoom bounds scale with worldSize
    const skyScale = Math.max(1, worldSize / 160);
    this.skyMesh.scale.setScalar(skyScale);
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = Math.round(worldSize * 0.98);
    const farClip = Math.max(850, Math.round(worldSize * 4.2));
    this.camera.far = farClip;
    this.camera.updateProjectionMatrix();
    this.reflectionCamera.far = farClip;
    this.reflectionCamera.updateProjectionMatrix();

    // Keep sun shadow frustum snug around active landmasses while scaling smoothly
    const shadowD = Math.min(200, Math.max(48, Math.round(halfExtent * 0.92)));
    this.sunLight.shadow.camera.left = -shadowD;
    this.sunLight.shadow.camera.right = shadowD;
    this.sunLight.shadow.camera.top = shadowD;
    this.sunLight.shadow.camera.bottom = -shadowD;
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = Math.max(230, Math.round(worldSize * 1.45));
    this.sunLight.shadow.camera.updateProjectionMatrix();
  }

  private buildWorld(
    seed: number,
    algorithm: WorldAlgorithm = this.worldAlgorithm,
    loadedWorld?: WorldData,
    loadedSim?: SimulationState,
    configOverride?: WorldBuildConfig
  ): void {
    const resolved = resolveWorldConfig(
      {
        seed,
        algorithm: loadedWorld ? loadedWorld.algorithm : algorithm,
        preset: loadedWorld?.presetId ?? configOverride?.preset ?? this.worldPreset,
        worldSize: loadedWorld?.size ?? configOverride?.worldSize,
        gridSegments: loadedWorld?.res ?? configOverride?.gridSegments,
        maxRealms: loadedWorld?.maxRealms ?? configOverride?.maxRealms,
        propCap: loadedWorld?.propCap ?? configOverride?.propCap,
        waterLevelOffset: loadedWorld?.waterLevelOffset ?? configOverride?.waterLevelOffset,
        mountainHeightScale: loadedWorld?.mountainHeightScale ?? configOverride?.mountainHeightScale,
        forestDensity: loadedWorld?.forestDensity ?? configOverride?.forestDensity,
        startingRealms: configOverride?.startingRealms,
        startBlank: configOverride?.startBlank,
      },
      {
        seed,
        algorithm: this.worldAlgorithm,
        preset: this.worldPreset,
      }
    );

    this.worldAlgorithm = resolved.algorithm;
    this.worldPreset = resolved.preset;
    this.maxRealms = resolved.maxRealms;
    this.propCap = resolved.propCap;

    this.clearCreatures();
    this.clearBuildings();
    this.clearHazards();
    this.clearProps();
    if (this.terrainMesh) {
      this.scene.remove(this.terrainMesh);
      this.terrainGeo.dispose();
      this.terrainMat.dispose();
      this.heightTex.dispose();
      this.lavaEmissiveTex.dispose();
    }

    this.world =
      loadedWorld ??
      generateWorld(
        resolved.seed,
        resolved.gridSegments,
        resolved.worldSize,
        resolved.algorithm,
        {
          presetId: resolved.preset,
          maxRealms: resolved.maxRealms,
          propCap: resolved.propCap,
          waterLevelOffset: resolved.waterLevelOffset,
          mountainHeightScale: resolved.mountainHeightScale,
          forestDensity: resolved.forestDensity,
        }
      );
    this.sim = loadedSim ?? createSimulationState(resolved.seed);
    this.sim.maxRealms = this.maxRealms;
    this.selectedKind = null;
    this.selectedId = null;
    this.followSelected = false;
    this.possessSelected = false;

    this.applyWorldBounds(this.world.size, this.world.half);

    const res = this.world.res;
    const stride = res + 1;
    this.terrainGeo = new THREE.PlaneGeometry(this.world.size, this.world.size, res, res);
    this.terrainGeo.rotateX(-Math.PI / 2);

    const colors = new Float32Array(stride * stride * 3);
    this.terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.heightTexData = new Uint8Array(stride * stride * 4);
    this.heightTex = new THREE.DataTexture(this.heightTexData, stride, stride, THREE.RGBAFormat);
    this.heightTex.magFilter = THREE.LinearFilter;
    this.heightTex.minFilter = THREE.LinearFilter;
    this.heightTex.wrapS = THREE.ClampToEdgeWrapping;
    this.heightTex.wrapT = THREE.ClampToEdgeWrapping;
    this.waterMat.uniforms.uHeightTex.value = this.heightTex;

    this.lavaEmissiveData = new Uint8Array(stride * stride * 4);
    this.lavaEmissiveTex = new THREE.DataTexture(this.lavaEmissiveData, stride, stride, THREE.RGBAFormat);
    this.lavaEmissiveTex.magFilter = THREE.LinearFilter;
    this.lavaEmissiveTex.minFilter = THREE.LinearFilter;
    this.lavaEmissiveTex.wrapS = THREE.ClampToEdgeWrapping;
    this.lavaEmissiveTex.wrapT = THREE.ClampToEdgeWrapping;

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      bumpMap: this.pbrMaps.bumpMap,
      bumpScale: 0.18,
      normalMap: this.pbrMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.pbrMaps.roughnessMap,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.lavaEmissiveTex,
      emissiveIntensity: 1.35,
    });
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.castShadow = !this.isSoftwareGl;
    this.scene.add(this.terrainMesh);

    this.syncTerrainGeometry();
    this.scatterProps(this.world.seed);
    this.buildBridgesAndShips(this.world.seed);

    if (!loadedSim) {
      populateInitialWorld(this.sim, this.world, resolved.startingRealms, {
        startBlank: resolved.startBlank,
      });
    }
    for (const b of this.sim.buildings) this.addBuildingRig(b);
    for (const c of this.sim.creatures) this.addCreatureRig(c);

    const ds = this.renderer.domElement.dataset;
    ds.worldPreset = this.worldPreset;
    ds.worldSize = String(this.world.size);
    ds.gridSegments = String(this.world.res);
    ds.maxRealms = String(this.maxRealms);
    ds.propCap = String(this.propCap);
    ds.cameraMaxDistance = String(this.controls.maxDistance);
    ds.waterOffset = String(resolved.waterLevelOffset);
    ds.mountainScale = String(resolved.mountainHeightScale);
    ds.forestDensity = String(resolved.forestDensity);
    ds.startBlank = String(resolved.startBlank);

    this.emitSnapshot(true);
  }

  private syncTerrainGeometry(): void {
    const { res, heights, biomes, lava, size, half } = this.world;
    const pos = this.terrainGeo.attributes.position as THREE.BufferAttribute;
    const col = this.terrainGeo.attributes.color as THREE.BufferAttribute;
    const stride = res + 1;

    for (let iz = 0; iz <= res; iz++) {
      for (let ix = 0; ix <= res; ix++) {
        const idx = iz * stride + ix;
        pos.setY(idx, heights[idx]);
      }
    }
    pos.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
    const normAttr = this.terrainGeo.attributes.normal as THREE.BufferAttribute;

    for (let iz = 0; iz <= res; iz++) {
      const z = (iz / res) * size - half;
      for (let ix = 0; ix <= res; ix++) {
        const x = (ix / res) * size - half;
        const idx = iz * stride + ix;
        const h = heights[idx];
        const normalY = normAttr.getY(idx);

        const slope = sampleSlope(this.world, x, z);
        const lv = lava[idx];
        const [r, g, b] = getBiomeColor(biomes[idx], x, z, lv, slope, h, normalY);
        _color.setRGB(r, g, b, THREE.SRGBColorSpace);
        col.setXYZ(idx, _color.r, _color.g, _color.b);

        const encodedH = Math.max(0, Math.min(255, Math.round(((h + 9.0) / 33.0) * 255)));
        const ti = idx * 4;
        this.heightTexData[ti] = encodedH;
        this.heightTexData[ti + 1] = Math.round(lv * 255);
        this.heightTexData[ti + 2] = encodedH;
        this.heightTexData[ti + 3] = 255;

        // Real emissive map glow for molten lava cracks
        if (lv > 0.35 && h >= WATER_LEVEL - 0.1) {
          const glow = Math.min(1, (r - 0.14) / 0.86) * lv;
          this.lavaEmissiveData[ti] = Math.round(Math.min(255, glow * 255));
          this.lavaEmissiveData[ti + 1] = Math.round(Math.min(255, glow * 105));
          this.lavaEmissiveData[ti + 2] = Math.round(Math.min(255, glow * 16));
        } else {
          this.lavaEmissiveData[ti] = 0;
          this.lavaEmissiveData[ti + 1] = 0;
          this.lavaEmissiveData[ti + 2] = 0;
        }
        this.lavaEmissiveData[ti + 3] = 255;
      }
    }

    col.needsUpdate = true;
    this.heightTex.needsUpdate = true;
    this.lavaEmissiveTex.needsUpdate = true;
    this.terrainGeo.computeBoundingSphere();
  }

  private clearProps(): void {
    if (this.propBatches) {
      this.propBatches.clearBatches();
    }
    if (this.sceneryGroup) {
      this.scene.remove(this.sceneryGroup);
      this.sceneryGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((mm) => mm.dispose());
          else obj.material.dispose();
        }
      });
      this.sceneryGroup = null;
    }
    this.sailingShips = [];
    this.propSlots = [];
  }

  private scatterProps(seed: number): void {
    this.propSlots = generatePropLayout(this.world, seed, this.propCap);
    this.propBatches.build(this.propSlots, this.world);
    this.syncPropDataset();
  }

  private syncPropDataset(): void {
    const ds = this.renderer.domElement.dataset;
    const st = this.propBatches.stats;
    ds.propTotal = String(st.totalSlots);
    ds.propDrawCalls = String(st.drawCallCount);
    ds.propShadowTrees = String(st.shadowCastingInstances);
    ds.propBlossoms = String(st.countsByKind.blossom);
    ds.propBushes = String(st.countsByKind.bush);
    ds.propPines = String(st.countsByKind.pine);
    ds.propBroads = String(st.countsByKind.broad);
    ds.propRocks = String(st.countsByKind.rock);
  }

  private buildBridgesAndShips(seed: number): void {
    const grp = new THREE.Group();
    const rng = mulberry32(seed + 7711);

    // Build 1-2 arched wooden bridges across river narrows where both opposite banks are dry
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9b9284, roughness: 0.9 });
    let bridgesBuilt = 0;
    const pts = this.world.riverPoints;
    for (let idx = 10; idx < pts.length - 8 && bridgesBuilt < 2; idx += 14) {
      const p = pts[idx];
      const pNext = pts[Math.min(pts.length - 1, idx + 1)];
      if (sampleHeight(this.world, p.x, p.z) >= WATER_LEVEL - 0.1) continue;
      const dx = pNext.x - p.x;
      const dz = pNext.z - p.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const hA = sampleHeight(this.world, p.x + nx * 6.5, p.z + nz * 6.5);
      const hB = sampleHeight(this.world, p.x - nx * 6.5, p.z - nz * 6.5);
      if (hA > WATER_LEVEL + 0.25 && hB > WATER_LEVEL + 0.25) {
        const bridge = new THREE.Group();
        const bankY = Math.max(WATER_LEVEL + 0.85, Math.min(hA, hB) + 0.45);
        bridge.position.set(p.x, bankY, p.z);
        bridge.rotation.y = Math.atan2(nx, nz);

        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.32, 13.4), woodMat);
        bridge.add(deck);
        for (const rz of [-5.8, 5.8]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.4), stoneMat);
          pier.position.set(0, -1.0, rz);
          bridge.add(pier);
        }
        for (const rx of [-0.95, 0.95]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 13.2), woodMat);
          rail.position.set(rx, 0.42, 0);
          bridge.add(rail);
        }
        grp.add(bridge);
        bridgesBuilt++;
      }
    }

    // Build 3 animated wooden 3-masted sailing galleons patrolling open turquoise sea
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x6b4126, roughness: 0.85 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.82, side: THREE.DoubleSide });
    const pennantMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.7 });
    const shipConfigs = [
      { orbitA: this.world.half * 0.8, orbitB: this.world.half * 0.72, speed: 0.085, phase: 0.4 },
      { orbitA: this.world.half * 0.88, orbitB: this.world.half * 0.82, speed: -0.068, phase: 2.5 },
      { orbitA: this.world.half * 0.76, orbitB: this.world.half * 0.88, speed: 0.072, phase: 4.4 },
    ];
    for (const cfg of shipConfigs) {
      const ship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 4.6), hullMat);
      hull.position.y = 0.28;
      ship.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.65, 4), hullMat);
      bow.rotation.x = Math.PI / 2;
      bow.rotation.y = Math.PI / 4;
      bow.position.set(0, 0.34, 3.05);
      ship.add(bow);
      const stern = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.75, 1.25), hullMat);
      stern.position.set(0, 0.98, -1.55);
      ship.add(stern);

      for (const [mz, mh, sw] of [
        [-1.1, 3.1, 1.75],
        [0.2, 4.0, 2.25],
        [1.45, 2.85, 1.5],
      ]) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, mh, 6), woodMat);
        mast.position.set(0, 0.65 + mh * 0.5, mz);
        ship.add(mast);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(sw, mh * 0.56, 0.08), sailMat);
        sail.position.set(0, 0.85 + mh * 0.5, mz + 0.1);
        ship.add(sail);
      }
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.62), pennantMat);
      flag.position.set(0, 4.65, 0.02);
      ship.add(flag);

      ship.scale.setScalar(0.95 + rng() * 0.18);
      ship.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = !this.isSoftwareGl;
          obj.receiveShadow = true;
        }
      });
      grp.add(ship);
      this.sailingShips.push({
        group: ship,
        orbitA: cfg.orbitA,
        orbitB: cfg.orbitB,
        speed: cfg.speed,
        phase: cfg.phase,
        bobPhase: rng() * Math.PI * 2,
      });
    }

    this.sceneryGroup = grp;
    this.scene.add(grp);
    this.updateSailingShips(0);
  }

  private updateSailingShips(dt: number): void {
    const waterY = WATER_LEVEL + this.sim.waterOffset;
    for (const s of this.sailingShips) {
      s.phase += s.speed * dt;
      s.bobPhase += dt * 1.8;
      let rScale = 1.0;
      let x = Math.cos(s.phase) * s.orbitA;
      let z = Math.sin(s.phase) * s.orbitB;
      // Gently steer outward if passing near a shallow satellite coast
      for (let tries = 0; tries < 4; tries++) {
        if (sampleHeight(this.world, x, z) < WATER_LEVEL - 0.55) break;
        rScale += 0.14;
        x = Math.cos(s.phase) * s.orbitA * rScale;
        z = Math.sin(s.phase) * s.orbitB * rScale;
      }
      const nextA = s.phase + (s.speed >= 0 ? 0.04 : -0.04);
      const nx = Math.cos(nextA) * s.orbitA * rScale;
      const nz = Math.sin(nextA) * s.orbitB * rScale;
      s.group.position.set(x, waterY + Math.sin(s.bobPhase) * 0.08, z);
      s.group.lookAt(nx, waterY, nz);
      s.group.rotateZ(Math.sin(s.bobPhase * 0.85) * 0.045);
    }
  }

  private regroundProps(): void {
    this.propBatches.reground(this.propSlots, this.world);
    this.syncPropDataset();
  }

  private addCreatureRig(c: CreatureEntity): void {
    const rig = buildCreatureRig(c.speciesId, this.shadowTex, c.id);
    rig.root.scale.multiplyScalar(c.scaleVar);
    rig.root.position.set(c.x, c.y, c.z);
    rig.root.rotation.y = c.yaw;
    this.scene.add(rig.root);
    this.creatureRigs.set(c.id, rig);
    this.creatureHitProxies.push(rig.hitProxy);
  }

  private removeCreatureRig(id: number): void {
    const rig = this.creatureRigs.get(id);
    if (!rig) return;
    this.scene.remove(rig.root);
    const idx = this.creatureHitProxies.indexOf(rig.hitProxy);
    if (idx !== -1) this.creatureHitProxies.splice(idx, 1);
    disposeCreatureRig(rig);
    this.creatureRigs.delete(id);
  }

  private clearCreatures(): void {
    for (const id of Array.from(this.creatureRigs.keys())) {
      this.removeCreatureRig(id);
    }
    this.creatureHitProxies = [];
  }

  private addBuildingRig(b: BuildingEntity): void {
    const kingdom = b.kingdomId !== null ? this.sim.kingdoms.find((k) => k.id === b.kingdomId) : null;
    const def = BUILDINGS_MAP[b.buildingId];
    const borderHex = kingdom?.color ?? def?.colors.accent ?? '#d8b26e';
    const rig = buildBuildingRig(b.buildingId, b.id, borderHex);
    rig.root.position.set(b.x, b.y, b.z);
    rig.root.rotation.y = b.yaw;
    this.scene.add(rig.root);
    this.buildingRigs.set(b.id, rig);
    this.buildingHitProxies.push(rig.hitProxy);
  }

  private removeBuildingRig(id: number): void {
    const rig = this.buildingRigs.get(id);
    if (!rig) return;
    this.scene.remove(rig.root);
    const idx = this.buildingHitProxies.indexOf(rig.hitProxy);
    if (idx !== -1) this.buildingHitProxies.splice(idx, 1);
    disposeBuildingRig(rig);
    this.buildingRigs.delete(id);
  }

  private clearBuildings(): void {
    for (const id of Array.from(this.buildingRigs.keys())) {
      this.removeBuildingRig(id);
    }
    this.buildingHitProxies = [];
  }

  private clearHazards(): void {
    for (const m of this.meteors) {
      this.scene.remove(m.mesh);
      this.scene.remove(m.glow);
      m.mesh.geometry.dispose();
      (m.mesh.material as THREE.Material).dispose();
      m.glow.material.dispose();
    }
    this.meteors = [];

    for (const lb of this.lightningBolts) {
      this.scene.remove(lb.line);
      this.scene.remove(lb.light);
      lb.line.geometry.dispose();
      (lb.line.material as THREE.Material).dispose();
    }
    this.lightningBolts = [];

    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves = [];

    for (const [, v] of this.blackHoleMeshes) {
      this.scene.remove(v.group);
    }
    this.blackHoleMeshes.clear();

    for (const [, v] of this.plagueMeshes) {
      this.scene.remove(v.group);
      v.mat.dispose();
    }
    this.plagueMeshes.clear();

    for (const [, v] of this.tornadoMeshes) {
      this.scene.remove(v.group);
    }
    this.tornadoMeshes.clear();

    for (const [, v] of this.volcanoMeshes) {
      this.scene.remove(v.group);
      v.glow.material.dispose();
    }
    this.volcanoMeshes.clear();

    for (const [, v] of this.acidMeshes) {
      this.scene.remove(v.group);
      v.mat.dispose();
    }
    this.acidMeshes.clear();

    for (const mc of this.mushroomClouds) {
      this.scene.remove(mc.group);
      mc.flash.material.dispose();
    }
    this.mushroomClouds = [];

    for (const vb of this.volcanoBombs) {
      this.scene.remove(vb.mesh);
      vb.mesh.geometry.dispose();
      (vb.mesh.material as THREE.Material).dispose();
    }
    this.volcanoBombs = [];

    for (const [, h] of this.favoriteHalos) {
      this.scene.remove(h);
      h.geometry.dispose();
      (h.material as THREE.Material).dispose();
    }
    this.favoriteHalos.clear();

    if (this.dragonBreathVfx) {
      this.dragonBreathVfx.clearTransient();
    }
  }

  private spawnBurst(x: number, y: number, z: number, hexColor: string, count: number, speed = 4.5, upward = 3.5): void {
    _color.set(hexColor);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.8);
      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.45;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * sp;
      p.vy = upward * (0.4 + Math.random() * 0.8);
      p.vz = Math.sin(a) * sp;
      p.scale = 0.55 + Math.random() * 0.9;
      p.color.copy(_color);
    }
  }

  private spawnShockwave(x: number, y: number, z: number, hexColor: string, maxScale: number, duration = 0.7): void {
    const geo = new THREE.RingGeometry(0.65, 1.0, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.25, z);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, elapsed: 0, duration, maxScale });
  }

  private triggerMeteor(x: number, z: number): void {
    const targetY = Math.max(WATER_LEVEL, sampleHeight(this.world, x, z));
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.1, 1),
      new THREE.MeshStandardMaterial({
        color: 0x3b241d,
        emissive: 0xff5a1f,
        emissiveIntensity: 2.2,
        roughness: 0.8,
      })
    );
    const glowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xff9b42,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(14, 14, 1);

    const startX = x + 28;
    const startY = targetY + 62;
    const startZ = z - 24;
    mesh.position.set(startX, startY, startZ);
    glow.position.copy(mesh.position);
    this.scene.add(mesh);
    this.scene.add(glow);

    this.meteors.push({
      mesh,
      glow,
      startX,
      startY,
      startZ,
      targetX: x,
      targetY,
      targetZ: z,
      elapsed: 0,
      duration: 0.82,
      trailTimer: 0,
    });
  }

  private triggerLightning(x: number, z: number, withDamage = true): void {
    const ty = Math.max(WATER_LEVEL, sampleHeight(this.world, x, z));
    const pts: THREE.Vector3[] = [];
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 2.6;
      pts.push(
        new THREE.Vector3(
          x + (Math.random() - 0.5) * jitter,
          ty + 62 * (1 - f),
          z + (Math.random() - 0.5) * jitter
        )
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: 0xbef2ff, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    const light = new THREE.PointLight(0xaee6ff, 12, 48, 1.5);
    light.position.set(x, ty + 6, z);
    this.scene.add(line);
    this.scene.add(light);
    this.lightningBolts.push({ line, light, elapsed: 0, duration: 0.34 });

    if (withDamage) {
      applyDisasterDamage(this.sim, x, z, 8.5, 95, 'lightning', '#9be4ff');
      this.spawnShockwave(x, ty, z, '#9be4ff', 9, 0.45);
      this.spawnBurst(x, ty + 0.5, z, '#b8efff', 18, 6.2, 5.2);
      sandboxAudio.playDisaster('lightning');
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
    }
  }

  private triggerNuke(x: number, z: number): void {
    const ty = Math.max(WATER_LEVEL, sampleHeight(this.world, x, z));
    carveCrater(this.world, x, z, 14, 4.2);
    paintBiomeBrush(this.world, x, z, 19, 'lava');
    this.syncTerrainGeometry();
    this.regroundProps();

    applyDisasterDamage(this.sim, x, z, 28, 280, 'explosion', '#ffb84d');
    pushChronicle(this.sim, 'A cataclysmic nuclear blast shook the world!', '#ffb84d');
    this.spawnShockwave(x, ty + 0.3, z, '#ffcf70', 38, 1.35);
    this.spawnShockwave(x, ty + 0.9, z, '#ff6d30', 26, 0.95);
    this.spawnBurst(x, ty + 2, z, '#ff9d3b', 42, 11.0, 9.0);
    sandboxAudio.playDisaster('meteor');
    this.shakeTrauma = 1.0;

    // Layered billowing 3D mushroom cloud VFX
    const group = new THREE.Group();
    group.position.set(x, ty, z);
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x4b4039,
      emissive: 0xff6e1f,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.9,
      roughness: 0.95,
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 5.4, 19, 14, 4, false), stemMat);
    stem.position.y = 8.5;

    const cap = new THREE.Group();
    cap.position.y = 16.5;
    const capMats: THREE.MeshStandardMaterial[] = [];

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffb35c,
      emissive: 0xff5a14,
      emissiveIntensity: 1.55,
      transparent: true,
      opacity: 0.94,
      roughness: 0.85,
    });
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0x473d38,
      emissive: 0xd94e14,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.92,
      roughness: 0.98,
    });
    capMats.push(coreMat, smokeMat);

    // Central molten dome
    const innerDome = new THREE.Mesh(new THREE.SphereGeometry(5.8, 16, 12), coreMat);
    innerDome.scale.set(1.35, 0.72, 1.35);
    innerDome.position.y = -0.6;
    cap.add(innerDome);

    // Ring of billowing dark-ash smoke lobes around the fiery core
    const lobeCount = 9;
    for (let i = 0; i < lobeCount; i++) {
      const ang = (i / lobeCount) * Math.PI * 2;
      const rad = 5.4 + (i % 2) * 1.4;
      const lobeSize = 3.6 + (i % 3) * 0.75;
      const lobe = new THREE.Mesh(
        new THREE.DodecahedronGeometry(lobeSize, 1),
        i % 3 === 0 ? coreMat : smokeMat
      );
      lobe.position.set(Math.cos(ang) * rad, (i % 2) * 1.15 - 0.2, Math.sin(ang) * rad);
      lobe.scale.set(1.18, 0.82, 1.18);
      lobe.rotation.set(i * 0.6, ang, i * 0.4);
      cap.add(lobe);
    }
    // Upper ash crown
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 1), smokeMat);
    crown.scale.set(1.35, 0.62, 1.35);
    crown.position.y = 2.4;
    cap.add(crown);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.72, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xffe4c2, transparent: true, opacity: 0.62, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 8.5;

    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xffeed0,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      })
    );
    flash.scale.set(42, 42, 1);
    flash.position.y = 6;
    group.add(stem, cap, ring, flash);
    this.scene.add(group);
    this.mushroomClouds.push({ group, stem, stemMat, cap, capMats, ring, flash, elapsed: 0, duration: 5.6 });
  }

  private triggerEarthquake(x: number, z: number): void {
    const ty = Math.max(WATER_LEVEL, sampleHeight(this.world, x, z));
    const ang = Math.random() * Math.PI;
    // Jagged fissure ridge across terrain
    for (let s = -22; s <= 22; s += 5) {
      const fx = x + Math.cos(ang) * s;
      const fz = z + Math.sin(ang) * s;
      const isCenter = Math.abs(s) < 6;
      applyTerrainBrush(this.world, fx, fz, 5.2, isCenter ? -2.2 : (s % 10 === 0 ? 1.8 : -1.5));
      this.spawnBurst(fx, Math.max(WATER_LEVEL, sampleHeight(this.world, fx, fz)) + 0.5, fz, '#b8a282', 8, 4.5, 4.2);
    }
    this.syncTerrainGeometry();
    this.regroundProps();
    applyDisasterDamage(this.sim, x, z, 24, 52, 'explosion', '#d4b48c');
    pushChronicle(this.sim, 'A violent earthquake fractured the ground!', '#b88b5a');
    this.spawnShockwave(x, ty + 0.2, z, '#d4b48c', 28, 0.9);
    sandboxAudio.playDisaster('meteor');
    this.shakeTrauma = 0.95;
  }

  private spawnVolcanoBomb(sx: number, sy: number, sz: number, tx: number, tz: number): void {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.95, 0),
      new THREE.MeshBasicMaterial({ color: 0xff6e26 })
    );
    mesh.position.set(sx, sy, sz);
    this.scene.add(mesh);
    const ty = Math.max(WATER_LEVEL, sampleHeight(this.world, tx, tz));
    this.volcanoBombs.push({ mesh, sx, sy, sz, tx, tz, ty, elapsed: 0, duration: 1.35 });
  }

  private bloomFloraAt(x: number, z: number, radius: number): void {
    paintBiomeBrush(this.world, x, z, radius, 'forest');
    this.syncTerrainGeometry();
    this.spawnBurst(x, Math.max(WATER_LEVEL, sampleHeight(this.world, x, z)) + 1.2, z, '#7ee068', 18, 5.5, 4.0);
    // Add fresh grass, bush & occasional pine/broadleaf prop slots within 1,200 cap
    let added = 0;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius * 0.85;
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      if (sampleHeight(this.world, px, pz) > WATER_LEVEL + 0.35 && this.propSlots.length < Math.min(this.propCap, HARD_PROP_CAP)) {
        const roll = Math.random();
        const kind: PropKind = roll < 0.38 ? 'grass' : roll < 0.65 ? 'bush' : roll < 0.82 ? 'pine' : 'broad';
        const tf = samplePropTransform(Math.random);
        const baseHex =
          kind === 'pine' ? '#40916c' : kind === 'broad' ? '#52b788' : kind === 'bush' ? '#40916c' : '#52b788';
        this.propSlots.push({
          x: px,
          z: pz,
          scale: tf.scale,
          rotY: tf.rotY,
          tiltX: tf.tiltX,
          tiltZ: tf.tiltZ,
          kind,
          colorHex: shadeHex(baseHex, Math.random, 0.08),
        });
        added++;
      }
    }
    if (added > 0) this.regroundProps();
  }

  private updateDisastersAndHazards(dt: number): void {
    // Falling Meteors
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.elapsed += dt;
      const t = Math.min(1, m.elapsed / m.duration);
      const ease = t * t;
      m.mesh.position.set(
        THREE.MathUtils.lerp(m.startX, m.targetX, ease),
        THREE.MathUtils.lerp(m.startY, m.targetY + 0.8, ease),
        THREE.MathUtils.lerp(m.startZ, m.targetZ, ease)
      );
      m.mesh.rotation.x += dt * 5;
      m.mesh.rotation.z += dt * 4;
      m.glow.position.copy(m.mesh.position);
      m.trailTimer -= dt;
      if (m.trailTimer <= 0) {
        this.spawnBurst(m.mesh.position.x, m.mesh.position.y, m.mesh.position.z, '#ff7d33', 3, 2.5, 1.8);
        m.trailTimer = 0.03;
      }

      if (t >= 1) {
        this.scene.remove(m.mesh);
        this.scene.remove(m.glow);
        m.mesh.geometry.dispose();
        (m.mesh.material as THREE.Material).dispose();
        m.glow.material.dispose();
        this.meteors.splice(i, 1);

        carveCrater(this.world, m.targetX, m.targetZ, 11.5, 4.4, true);
        this.syncTerrainGeometry();
        this.regroundProps();
        applyDisasterDamage(this.sim, m.targetX, m.targetZ, 14, 150, 'explosion', '#ff6f33');
        this.spawnShockwave(m.targetX, m.targetY, m.targetZ, '#ff8b3d', 22, 0.85);
        this.spawnBurst(m.targetX, m.targetY + 1.2, m.targetZ, '#ff682b', 34, 9.5, 8.5);
        sandboxAudio.playDisaster('explosion');
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.85);
      }
    }

    // Lightning bolts
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const lb = this.lightningBolts[i];
      lb.elapsed += dt;
      const alpha = Math.max(0, 1 - lb.elapsed / lb.duration);
      (lb.line.material as THREE.LineBasicMaterial).opacity = alpha;
      lb.light.intensity = alpha * 14;
      if (lb.elapsed >= lb.duration) {
        this.scene.remove(lb.line);
        this.scene.remove(lb.light);
        lb.line.geometry.dispose();
        (lb.line.material as THREE.Material).dispose();
        this.lightningBolts.splice(i, 1);
      }
    }

    // Shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.elapsed += dt;
      const t = Math.min(1, sw.elapsed / sw.duration);
      sw.mesh.scale.setScalar(1 + t * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (t >= 1) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Black Holes
    const aliveBh = new Set<number>();
    for (const bh of this.sim.blackHoles) {
      aliveBh.add(bh.id);
      let vis = this.blackHoleMeshes.get(bh.id);
      if (!vis) {
        const group = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(2.3, 18, 16),
          new THREE.MeshBasicMaterial({ color: 0x050208 })
        );
        const disk = new THREE.Mesh(
          new THREE.TorusGeometry(4.4, 0.42, 8, 36),
          new THREE.MeshBasicMaterial({ color: 0xab68ff, transparent: true, opacity: 0.9 })
        );
        disk.rotation.x = Math.PI / 2.25;
        const disk2 = new THREE.Mesh(
          new THREE.TorusGeometry(6.2, 0.24, 6, 36),
          new THREE.MeshBasicMaterial({ color: 0xff9f45, transparent: true, opacity: 0.65 })
        );
        disk2.rotation.x = Math.PI / 2.1;
        group.add(core, disk, disk2);
        group.position.set(bh.x, bh.y, bh.z);
        this.scene.add(group);
        vis = { group, disk, disk2 };
        this.blackHoleMeshes.set(bh.id, vis);
      }
      const fade = Math.min(1, bh.life * 2) * Math.min(1, (bh.maxLife - bh.life) * 0.9);
      vis.group.scale.setScalar(Math.max(0.01, fade));
      vis.disk.rotation.z += dt * 4.5;
      vis.disk2.rotation.z -= dt * 3.1;
    }
    for (const [id, vis] of this.blackHoleMeshes) {
      if (!aliveBh.has(id)) {
        this.scene.remove(vis.group);
        this.blackHoleMeshes.delete(id);
      }
    }

    // Plague Miasma Clouds
    const alivePl = new Set<number>();
    for (const pc of this.sim.plagueClouds) {
      alivePl.add(pc.id);
      let vis = this.plagueMeshes.get(pc.id);
      if (!vis) {
        const group = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({
          color: 0x5fd95b,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(pc.radius, 18, 12), mat);
        dome.scale.set(1, 0.36, 1);
        group.add(dome);
        group.position.set(pc.x, pc.y + 1.0, pc.z);
        this.scene.add(group);
        vis = { group, mat };
        this.plagueMeshes.set(pc.id, vis);
      }
      const lifeFade = Math.min(1, pc.life * 1.6) * Math.min(1, (pc.maxLife - pc.life) * 0.5);
      vis.mat.opacity = 0.22 * lifeFade * (0.85 + 0.15 * Math.sin(this.elapsedReal * 3.0 + pc.id));
    }
    for (const [id, vis] of this.plagueMeshes) {
      if (!alivePl.has(id)) {
        this.scene.remove(vis.group);
        vis.mat.dispose();
        this.plagueMeshes.delete(id);
      }
    }

    // Tornadoes (multi-tier spinning cyclone funnel)
    const aliveTo = new Set<number>();
    for (const t of this.sim.tornadoes) {
      aliveTo.add(t.id);
      let vis = this.tornadoMeshes.get(t.id);
      if (!vis) {
        const group = new THREE.Group();
        const rings: THREE.Mesh[] = [];
        const tierCount = 9;
        for (let r = 0; r < tierCount; r++) {
          const frac = r / (tierCount - 1);
          const rad = 1.4 + frac * frac * 5.6;
          const mat = new THREE.MeshBasicMaterial({
            color: r < 2 ? 0xa39784 : 0xc8d6e3,
            transparent: true,
            opacity: 0.36 - frac * 0.14,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.72 + frac * 0.45, 7, 18), mat);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.8 + frac * 22;
          group.add(ring);
          rings.push(ring);
        }
        group.position.set(t.x, t.y, t.z);
        this.scene.add(group);
        vis = { group, rings };
        this.tornadoMeshes.set(t.id, vis);
      }
      vis.group.position.set(t.x, t.y, t.z);
      const fade = Math.min(1, t.life * 2) * Math.min(1, (t.maxLife - t.life) * 0.6);
      vis.group.scale.setScalar(Math.max(0.05, fade));
      for (let r = 0; r < vis.rings.length; r++) {
        const ring = vis.rings[r];
        ring.rotation.z += dt * (7.5 - r * 0.45);
        ring.position.x = Math.sin(this.elapsedReal * 4.5 + r * 0.8) * (0.2 + r * 0.14);
        ring.position.z = Math.cos(this.elapsedReal * 4.1 + r * 0.8) * (0.2 + r * 0.14);
      }
      if (Math.random() < dt * 16) {
        this.spawnBurst(t.x + (Math.random() - 0.5) * 4, t.y + 1.2, t.z + (Math.random() - 0.5) * 4, '#c7b8a1', 1, 5.2, 7.5);
      }
    }
    for (const [id, vis] of this.tornadoMeshes) {
      if (!aliveTo.has(id)) {
        this.scene.remove(vis.group);
        this.tornadoMeshes.delete(id);
      }
    }

    // Active Volcanoes (sculpted deeply rooted basalt caldera + glowing molten crater)
    const aliveVol = new Set<number>();
    for (const v of this.sim.volcanoes) {
      aliveVol.add(v.id);
      let vis = this.volcanoMeshes.get(v.id);
      if (!vis) {
        const group = new THREE.Group();
        const coneHeight = 16.5;
        const coneGeo = new THREE.CylinderGeometry(2.85, 13.8, coneHeight, 22, 6, false);
        const pos = coneGeo.attributes.position as THREE.BufferAttribute;
        const colors = new Float32Array(pos.count * 3);
        const cTmp = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i);
          const vz = pos.getZ(i);
          const hNorm = (vy + coneHeight * 0.5) / coneHeight; // 0 bottom, 1 rim
          const r = Math.hypot(vx, vz);
          if (r > 0.1) {
            const ang = Math.atan2(vz, vx);
            // Concave volcanic flare profile + jagged radial ridge flutes
            const flare = Math.pow(1 - hNorm, 1.38) * 1.16 + 0.14;
            const ridge =
              1 +
              0.11 * Math.sin(ang * 5 + v.id * 1.3) +
              0.07 * Math.sin(ang * 11 - hNorm * 3.1 + v.id) +
              0.04 * Math.cos(ang * 17 + hNorm * 5.0);
            const targetR = hNorm > 0.96 ? r * (0.94 + 0.08 * Math.sin(ang * 7 + v.id)) : THREE.MathUtils.lerp(2.85, 14.2, flare) * ridge;
            const scaleR = targetR / r;
            pos.setX(i, vx * scaleR);
            pos.setZ(i, vz * scaleR);
            // Subtle jagged rim height variation
            if (hNorm > 0.94) {
              pos.setY(i, vy + Math.sin(ang * 6 + v.id) * 0.38);
            }
          }
          // Color: earthy grey rock skirt blending into dark basalt & glowing magma fissures near rim
          const isFissure = Math.sin(Math.atan2(vz, vx) * 6 + v.id) > 0.78 && hNorm > 0.52;
          if (isFissure) {
            cTmp.setHex(0xd94b1a).lerp(new THREE.Color(0x3a322f), (1 - hNorm) * 0.65);
          } else {
            cTmp.setHex(0x635b55).lerp(new THREE.Color(0x2b2523), Math.pow(hNorm, 0.85));
          }
          colors[i * 3] = cTmp.r;
          colors[i * 3 + 1] = cTmp.g;
          colors[i * 3 + 2] = cTmp.b;
        }
        coneGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        coneGeo.computeVertexNormals();

        const coneMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          bumpMap: this.buildingPBR.stone.bumpMap,
          bumpScale: 0.28,
          roughness: 0.95,
          metalness: 0.02,
          flatShading: true,
        });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.castShadow = true;
        cone.receiveShadow = true;
        cone.position.y = coneHeight * 0.5 - 7.8; // Roots deeply into terrain slopes

        const rimY = coneHeight - 7.8;
        const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff621a });
        const lava = new THREE.Mesh(new THREE.CircleGeometry(2.75, 20), lavaMat);
        lava.rotation.x = -Math.PI / 2;
        lava.position.y = rimY - 0.12;

        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowTex,
            color: 0xff7b29,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
          })
        );
        glow.scale.set(17, 17, 1);
        glow.position.y = rimY + 0.9;
        group.add(cone, lava, glow);
        group.position.set(v.x, v.y, v.z);
        this.scene.add(group);
        vis = { group, lava, glow };
        this.volcanoMeshes.set(v.id, vis);
      }
      const pulse = 0.85 + 0.25 * Math.sin(this.elapsedReal * 4.2 + v.id);
      vis.glow.scale.set(15 * pulse, 15 * pulse, 1);
      const fade = Math.min(1, v.life * 2.5) * Math.min(1, (v.maxLife - v.life) * 0.4);
      vis.group.scale.setScalar(Math.max(0.05, fade));
    }
    for (const [id, vis] of this.volcanoMeshes) {
      if (!aliveVol.has(id)) {
        this.scene.remove(vis.group);
        vis.glow.material.dispose();
        this.volcanoMeshes.delete(id);
      }
    }

    // Arcing Volcano Lava Bombs
    for (let i = this.volcanoBombs.length - 1; i >= 0; i--) {
      const vb = this.volcanoBombs[i];
      vb.elapsed += dt;
      const t = Math.min(1, vb.elapsed / vb.duration);
      const arc = Math.sin(t * Math.PI) * 14;
      vb.mesh.position.set(
        THREE.MathUtils.lerp(vb.sx, vb.tx, t),
        THREE.MathUtils.lerp(vb.sy, vb.ty, t) + arc,
        THREE.MathUtils.lerp(vb.sz, vb.tz, t)
      );
      if (t >= 1) {
        this.scene.remove(vb.mesh);
        vb.mesh.geometry.dispose();
        (vb.mesh.material as THREE.Material).dispose();
        this.volcanoBombs.splice(i, 1);
        paintBiomeBrush(this.world, vb.tx, vb.tz, 3.2, 'lava');
        this.syncTerrainGeometry();
        applyDisasterDamage(this.sim, vb.tx, vb.tz, 5.5, 42, 'explosion', '#ff5f26');
        this.spawnBurst(vb.tx, vb.ty + 0.4, vb.tz, '#ff6d2e', 14, 5.0, 5.0);
        this.spawnShockwave(vb.tx, vb.ty + 0.15, vb.tz, '#ff8b3d', 5.8, 0.45);
      }
    }

    // Acid Rain Clouds
    const aliveAc = new Set<number>();
    for (const ac of this.sim.acidClouds) {
      aliveAc.add(ac.id);
      let vis = this.acidMeshes.get(ac.id);
      if (!vis) {
        const group = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({
          color: 0xb8e84a,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(ac.radius, 18, 12), mat);
        dome.scale.set(1, 0.42, 1);
        group.add(dome);
        group.position.set(ac.x, ac.y + 1.2, ac.z);
        this.scene.add(group);
        vis = { group, mat };
        this.acidMeshes.set(ac.id, vis);
      }
      const lifeFade = Math.min(1, ac.life * 1.6) * Math.min(1, (ac.maxLife - ac.life) * 0.5);
      vis.mat.opacity = 0.28 * lifeFade * (0.85 + 0.15 * Math.sin(this.elapsedReal * 4.2 + ac.id));
    }
    for (const [id, vis] of this.acidMeshes) {
      if (!aliveAc.has(id)) {
        this.scene.remove(vis.group);
        vis.mat.dispose();
        this.acidMeshes.delete(id);
      }
    }

    // Mushroom Clouds (Nuke blast)
    for (let i = this.mushroomClouds.length - 1; i >= 0; i--) {
      const mc = this.mushroomClouds[i];
      mc.elapsed += dt;
      const t = mc.elapsed / mc.duration;
      if (t >= 1) {
        this.scene.remove(mc.group);
        mc.stem.geometry.dispose();
        mc.stemMat.dispose();
        mc.cap.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
        for (const m of mc.capMats) m.dispose();
        mc.ring.geometry.dispose();
        (mc.ring.material as THREE.Material).dispose();
        mc.flash.material.dispose();
        this.mushroomClouds.splice(i, 1);
        continue;
      }
      const grow = Math.min(1, t * 2.4);
      const fade = Math.max(0, 1 - Math.max(0, (t - 0.38) / 0.62));
      mc.stem.scale.set(0.75 + t * 0.65, grow * 1.28, 0.75 + t * 0.65);
      mc.cap.position.y = 13 + t * 18;
      const capScale = 0.75 + t * 0.95;
      mc.cap.scale.set(capScale * 1.08, 0.72 + t * 0.42, capScale * 1.08);
      mc.cap.rotation.y += dt * 0.24;
      mc.ring.scale.setScalar(1 + t * 2.6);
      mc.ring.position.y = 6.5 + t * 11;
      mc.stemMat.opacity = fade * 0.88;
      mc.stemMat.emissiveIntensity = Math.max(0.08, 0.85 * (1 - t * 0.85));
      for (let mIdx = 0; mIdx < mc.capMats.length; mIdx++) {
        mc.capMats[mIdx].opacity = fade * (mIdx === 0 ? 0.95 : 0.9);
        mc.capMats[mIdx].emissiveIntensity = (mIdx === 0 ? 1.6 : 0.42) * Math.max(0.12, 1 - t * 0.82);
      }
      (mc.ring.material as THREE.MeshBasicMaterial).opacity = fade * 0.58;
      mc.flash.material.opacity = Math.max(0, 1 - t * 4.5);
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (1 - p.life / p.maxLife);
      _v3.set(p.x, p.y, p.z);
      _quat.identity();
      _v3b.set(s, s, s);
      _mat4.compose(_v3, _quat, _v3b);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateWeatherAndClouds(dt: number, nightAmount: number, goldenFactor: number): void {
    const isRain = this.weather === 'rain' || this.weather === 'storm';
    const isStorm = this.weather === 'storm';
    const isSnow = this.weather === 'snow';
    const overcast = isStorm ? 0.92 : isRain ? 0.68 : isSnow ? 0.55 : 0.0;

    // Cloud drift & lighting tint
    const cloudDay = _color.setHex(0xf4f2ed);
    const cloudGolden = _colorAlt.setHex(0xffbe88);
    cloudDay.lerp(cloudGolden, goldenFactor * 0.55 * (1 - overcast * 0.6));
    cloudDay.lerp(new THREE.Color(0x475569), overcast * 0.72);
    cloudDay.lerp(new THREE.Color(0x1f2d45), nightAmount * 0.85);
    for (const mat of this.cloudMats) {
      mat.color.copy(cloudDay);
      mat.opacity = THREE.MathUtils.lerp(0.32, 0.72, overcast) * (1 - nightAmount * 0.35);
    }
    if (this.cloudBankMat) {
      this.cloudBankMat.color.copy(cloudDay);
      this.cloudBankMat.opacity = THREE.MathUtils.lerp(0.88, 0.96, overcast) * (1 - nightAmount * 0.45);
    }
    const cloudSpeedMult = isStorm ? 2.6 : isRain ? 1.7 : 1.0;
    for (const c of this.clouds) {
      if (c.speed < 0.5) {
        c.group.position.y = c.baseY + Math.sin(this.elapsedReal * 0.25 + c.driftPhase) * 0.7;
      } else {
        c.group.position.x += c.speed * cloudSpeedMult * dt;
        if (c.group.position.x > 165) c.group.position.x = -165;
        c.group.position.y = c.baseY + Math.sin(this.elapsedReal * 0.25 + c.driftPhase) * 1.1;
      }
    }

    // Volumetric low-lying valley & coastal mist layers
    const mistColor = _color.setHex(0xdcebf5);
    mistColor.lerp(_colorAlt.setHex(0xffc994), goldenFactor * 0.62 * (1 - overcast * 0.7));
    mistColor.lerp(new THREE.Color(0x52657a), overcast * 0.78);
    mistColor.lerp(new THREE.Color(0x101c2f), nightAmount * 0.85);
    const mistBaseOpacity = THREE.MathUtils.lerp(0.11, 0.24, overcast) + goldenFactor * 0.06;
    for (let i = 0; i < this.mistMats.length; i++) {
      const mat = this.mistMats[i];
      mat.uniforms.uTime.value = this.elapsedReal * (1 + overcast * 1.1) + i * 11.3;
      mat.uniforms.uColor.value.copy(mistColor);
      mat.uniforms.uOpacity.value = mistBaseOpacity * (1.0 - i * 0.22);
    }

    // Crepuscular god rays aligned to sun vector (fade out at night & heavy storm)
    const rayAlpha = (1 - nightAmount) * (1 - overcast * 0.85) * (0.045 + goldenFactor * 0.055);
    this.godRayGroup.visible = rayAlpha > 0.005;
    if (this.godRayGroup.visible) {
      const sunDir = this.skyMat.uniforms.uSunDir.value;
      _quat.setFromUnitVectors(_up, sunDir);
      const rayCol = _color.setHex(0xfff0cc).lerp(_colorAlt.setHex(0xffb470), goldenFactor * 0.75);
      for (let i = 0; i < this.godRayMeshes.length; i++) {
        this.godRayMeshes[i].quaternion.copy(_quat);
        this.godRayMats[i].uniforms.uColor.value.copy(rayCol);
        this.godRayMats[i].uniforms.uOpacity.value = rayAlpha * (0.75 + 0.25 * Math.sin(this.elapsedReal * 0.4 + i * 1.8));
      }
    }

    // Snowflakes (Points)
    if (isSnow) {
      this.weatherPoints.visible = true;
      this.weatherMat.opacity = 0.84;
      this.weatherMat.size = 0.92;
      this.weatherMat.color.setHex(0xf2f7ff);

      const fallSpeed = 6.5;
      const driftX = 1.8;
      const tx = this.controls.target.x;
      const tz = this.controls.target.z;
      const arr = this.weatherPositions;
      for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
        const i3 = i * 3;
        arr[i3] += driftX * dt;
        arr[i3 + 1] -= fallSpeed * dt;
        if (arr[i3 + 1] < -2) {
          arr[i3 + 1] = 52 + Math.random() * 14;
          arr[i3] = tx + (Math.random() - 0.5) * 130;
          arr[i3 + 2] = tz + (Math.random() - 0.5) * 130;
        }
        if (arr[i3] - tx > 75) arr[i3] -= 150;
      }
      (this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.weatherPoints.visible = false;
    }

    // Slanted 3D Rain Streaks (LineSegments) + Expanding Water Surface Splash Rings
    if (isRain) {
      this.rainLines.visible = true;
      this.rainSplashMesh.visible = true;
      this.rainMat.opacity = THREE.MathUtils.lerp(isStorm ? 0.5 : 0.36, isStorm ? 0.3 : 0.22, nightAmount);
      this.rainMat.color
        .setHex(isStorm ? 0x9ec0e0 : 0xc8e0f6)
        .lerp(new THREE.Color(0x5b7694), nightAmount * 0.72);

      const fallSpeed = isStorm ? 56 : 42;
      const windX = isStorm ? 14 : 6.5;
      const windZ = isStorm ? 4.5 : 1.5;
      const baseStreakLen = isStorm ? 0.082 : 0.068;
      const tx = this.controls.target.x;
      const tz = this.controls.target.z;
      const rArr = this.rainPositions;

      for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
        const i6 = i * 6;
        let x = rArr[i6] + windX * dt;
        let y = rArr[i6 + 1] - fallSpeed * dt;
        let z = rArr[i6 + 2] + windZ * dt;

        if (y < -2 || Math.abs(x - tx) > 82 || Math.abs(z - tz) > 82) {
          x = tx + (Math.random() - 0.5) * 140;
          y = 38 + Math.random() * 28;
          z = tz + (Math.random() - 0.5) * 140;
        }

        const streakLen = baseStreakLen * (0.68 + (i % 7) * 0.09);
        rArr[i6] = x;
        rArr[i6 + 1] = y;
        rArr[i6 + 2] = z;
        rArr[i6 + 3] = x + windX * streakLen;
        rArr[i6 + 4] = y - fallSpeed * streakLen;
        rArr[i6 + 5] = z + windZ * streakLen;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      const splashMat = this.rainSplashMesh.material as THREE.MeshBasicMaterial;
      splashMat.opacity = (isStorm ? 0.44 : 0.32) * (1 - nightAmount * 0.58);
      const waterY = WATER_LEVEL + this.sim.waterOffset;
      for (let i = 0; i < RAIN_SPLASH_COUNT; i++) {
        const s = this.rainSplashes[i];
        s.t += dt * s.speed * (isStorm ? 1.25 : 1.0);
        if (s.t >= 1) {
          s.t = 0;
          // Pick water surface coordinates only so rings never clip into mountain slopes
          let found = false;
          for (let attempt = 0; attempt < 6; attempt++) {
            const cx = tx + (Math.random() - 0.5) * 115;
            const cz = tz + (Math.random() - 0.5) * 115;
            if (sampleHeight(this.world, cx, cz) < waterY + 0.04) {
              s.x = cx;
              s.z = cz;
              s.y = waterY + 0.06;
              found = true;
              break;
            }
          }
          if (!found) {
            s.y = -50;
          }
        }
        const sc = s.y > -20 ? 0.18 + s.t * s.maxScale * (isStorm ? 1.15 : 0.9) : 0.0001;
        _v3.set(s.x, s.y, s.z);
        _quat.identity();
        _v3b.set(sc, 1, sc);
        _mat4.compose(_v3, _quat, _v3b);
        this.rainSplashMesh.setMatrixAt(i, _mat4);
        const fade = (1 - s.t) * (1 - s.t);
        _color.setHex(0xd6eeff).multiplyScalar(fade);
        this.rainSplashMesh.setColorAt(i, _color);
      }
      this.rainSplashMesh.instanceMatrix.needsUpdate = true;
      if (this.rainSplashMesh.instanceColor) this.rainSplashMesh.instanceColor.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
      this.rainSplashMesh.visible = false;
    }

    // Occasional ambient lightning during storms
    if (isStorm && this.mode === 'playing') {
      this.stormFlashTimer -= dt;
      if (this.stormFlashTimer <= 0) {
        this.stormFlashTimer = 4.5 + Math.random() * 6.5;
        const lx = (Math.random() - 0.5) * this.world.size * 0.6;
        const lz = (Math.random() - 0.5) * this.world.size * 0.6;
        this.triggerLightning(lx, lz, false);
      }
    }

    // Night fireflies
    if (nightAmount > 0.25) {
      this.fireflyPoints.visible = true;
      this.fireflyMat.opacity = (nightAmount - 0.25) * 0.9;
      const attr = this.fireflyPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const i3 = i * 3;
        arr[i3] = this.fireflyBasePos[i3] + Math.sin(this.elapsedReal * 0.6 + i) * 1.4;
        arr[i3 + 1] = this.fireflyBasePos[i3 + 1] + Math.cos(this.elapsedReal * 0.8 + i * 1.7) * 0.9;
        arr[i3 + 2] = this.fireflyBasePos[i3 + 2] + Math.sin(this.elapsedReal * 0.5 + i * 0.9) * 1.4;
      }
      attr.needsUpdate = true;
    } else {
      this.fireflyPoints.visible = false;
    }
  }

  private updateAtmosphere(simDt: number, realDt = 0.016): void {
    if (this.dayCycleActive && simDt > 0) {
      this.timeOfDay = (this.timeOfDay + simDt / DAY_DURATION_SEC) % 1;
    }

    const isStorm = this.weather === 'storm';
    const isRain = this.weather === 'rain' || isStorm;
    const isSnow = this.weather === 'snow' || (this.weather === 'clear' && this.sim?.season === 'winter' && false);
    const isDrought = this.weather === 'drought';
    const overcast = isStorm ? 0.92 : isRain ? 0.65 : isSnow ? 0.5 : 0.0;
    const storminess = isStorm ? 1.0 : isRain ? 0.52 : 0.0;
    const wetness = isStorm ? 1.0 : isRain ? 0.68 : 0.0;

    const sunAngle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);
    this.sunLight.position.set(sunHoriz * 110, Math.max(8, sunElev * 115), 42);

    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.14) / 0.42, 0, 1);
    const goldenFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.12) / 0.24, 0, 1);
    const nightAmount = 1 - dayFactor;
    const season = this.sim?.season ?? 'spring';
    const droughtAmt = isDrought ? 1.0 : 0.0;

    const daySun = _color.setHex(isDrought ? 0xffe0a3 : 0xfff1d0);
    const goldenSun = new THREE.Color(0xff9e54);
    const moonCol = new THREE.Color(0x6e8ec7);
    this.sunLight.color.copy(daySun).lerp(goldenSun, goldenFactor * 0.65).lerp(moonCol, nightAmount);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.45, isDrought ? 2.75 : 2.6, dayFactor) * (1 - overcast * 0.42);

    this.hemiLight.color.setHex(0x7bdff2).lerp(new THREE.Color(0x23385c), nightAmount);
    this.hemiLight.groundColor.setHex(isDrought ? 0x6b5c34 : 0x4f6d3a).lerp(new THREE.Color(0x141a22), nightAmount);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.35, 0.95, dayFactor);

    const topColor = new THREE.Color(isDrought ? 0x3b78b8 : 0x219ebc)
      .lerp(new THREE.Color(0x3a4a5e), overcast * 0.78)
      .lerp(new THREE.Color(0x060d1c), nightAmount);
    const horizonDay = new THREE.Color(isDrought ? 0xe6c89e : 0x8ecae6).lerp(new THREE.Color(0x6d7c8c), overcast * 0.74);
    const horizonGolden = new THREE.Color(0xe6a572);
    const horizonNight = new THREE.Color(0x0f1a2e);
    const horizonColor = horizonDay
      .clone()
      .lerp(horizonGolden, goldenFactor * 0.62 * (1 - overcast * 0.62))
      .lerp(horizonNight, nightAmount);

    this.skyMat.uniforms.uTopColor.value.copy(topColor);
    this.skyMat.uniforms.uHorizonColor.value.copy(horizonColor);
    this.skyMat.uniforms.uSunDir.value.set(sunHoriz, sunElev, 0.36).normalize();
    this.skyMat.uniforms.uSunColor.value.copy(this.sunLight.color);
    this.skyMat.uniforms.uNightAmount.value = nightAmount;
    this.skyMat.uniforms.uOvercast.value = overcast;
    this.skyMat.uniforms.uTime.value = this.elapsedReal;

    this.fog.color.copy(horizonColor);
    const fogScale = Math.min(1, 180 / Math.max(180, this.world.size));
    this.fog.density =
      (THREE.MathUtils.lerp(0.0032, 0.0022, dayFactor) + overcast * 0.0018 + droughtAmt * 0.0008) *
      (0.55 + 0.45 * fogScale);
    (this.scene.background as THREE.Color).copy(horizonColor);

    const waterY = WATER_LEVEL + this.sim.waterOffset;
    this.waterMesh.position.y = waterY;
    this.waterMat.uniforms.uWaterLevel.value = waterY;
    this.waterMat.uniforms.uTime.value = this.elapsedReal;
    this.waterMat.uniforms.uStorminess.value = storminess;
    this.waterMat.uniforms.uNightAmount.value = nightAmount;
    this.waterMat.uniforms.uSunDir.value.copy(this.skyMat.uniforms.uSunDir.value);
    this.waterMat.uniforms.uSunColor.value.copy(this.sunLight.color);
    this.waterMat.uniforms.uSkyColor.value.copy(horizonColor);
    this.waterMat.uniforms.uDeepColor.value.setHex(0x0b3954).lerp(new THREE.Color(0x040d18), nightAmount);
    this.waterMat.uniforms.uShallowColor.value.setHex(0x2ec4b6).lerp(new THREE.Color(0x0b2a34), nightAmount);
    this.waterMat.uniforms.uFogColor.value.copy(horizonColor);
    this.waterMat.uniforms.uFogDensity.value = this.fog.density;

    // Subtle pulsing lava glow & rain wetness specular sheen
    if (this.terrainMat) {
      this.terrainMat.emissiveIntensity = 1.2 + Math.sin(this.elapsedReal * 2.6) * 0.35;
      this.terrainMat.roughness = THREE.MathUtils.lerp(0.94, 0.56, wetness);
    }
    if (this.propBatches) {
      this.propBatches.setRainWetness(wetness);
    }

    // Dynamic cinematic color grading & selective bloom intensity (includes season & drought)
    if (this.colorGradingPass) {
      const u = this.colorGradingPass.uniforms;
      const mood = _color.setHex(0xffffff);
      if (season === 'autumn') mood.lerp(new THREE.Color(0xffd7a8), 0.38);
      else if (season === 'winter') mood.lerp(new THREE.Color(0xcce2ff), 0.42);
      if (isDrought) mood.lerp(new THREE.Color(0xffcf88), 0.45);
      mood.lerp(_colorAlt.setHex(0xffd09e), goldenFactor * 0.55 * (1 - overcast * 0.7));
      mood.lerp(new THREE.Color(0x9ab8d8), overcast * 0.72);
      mood.lerp(new THREE.Color(0x88b4f0), nightAmount * 0.75);
      u.uMoodTint.value.copy(mood);
      u.uMoodStrength.value = 0.08 + overcast * 0.16 + goldenFactor * 0.14 + nightAmount * 0.18 + droughtAmt * 0.12;
      u.uSaturation.value = THREE.MathUtils.lerp(1.12, 0.84, overcast) + goldenFactor * 0.08 - (season === 'winter' ? 0.08 : 0);
      u.uContrast.value = 1.04 + overcast * 0.06 + nightAmount * 0.05;
      u.uVignette.value = 0.2 + overcast * 0.12 + nightAmount * 0.1;
    }
    if (this.bloomPass) {
      this.bloomPass.strength = 0.42 + nightAmount * 0.22 + (isStorm ? 0.1 : 0);
    }

    // Night glowing building windows, wet PBR stone/wood/roofs & additive halo sprites
    const winGlow = THREE.MathUtils.lerp(0.45, 2.35, nightAmount);
    const haloScale = THREE.MathUtils.lerp(0.58, 1.0, Math.max(nightAmount, overcast * 0.65));
    for (const [, rig] of this.buildingRigs) {
      for (const wm of rig.windowMats) wm.emissiveIntensity = winGlow;
      for (const wm of rig.wetMats) {
        wm.mat.roughness = THREE.MathUtils.lerp(wm.baseRough, Math.max(0.18, wm.baseRough * 0.54), wetness);
      }
      for (const hm of rig.haloMats) {
        hm.opacity = haloScale * 0.72;
      }
    }

    this.updateWeatherAndClouds(realDt, nightAmount, goldenFactor);
  }

  private updateBuildingVisuals(dt: number): void {
    const aliveIds = new Set<number>();
    let selectedBuilding: BuildingEntity | null = null;
    const isStorm = this.weather === 'storm';
    const windFreq = isStorm ? 6.5 : 3.2;
    const windAmp = isStorm ? 0.36 : 0.16;

    for (const b of this.sim.buildings) {
      aliveIds.add(b.id);
      let rig = this.buildingRigs.get(b.id);
      if (!rig) {
        this.addBuildingRig(b);
        rig = this.buildingRigs.get(b.id)!;
      }
      if (this.selectedKind === 'building' && b.id === this.selectedId) {
        selectedBuilding = b;
      }

      if (rig.spinner) {
        rig.spinner.rotation.y += dt * 1.4;
        rig.spinner.position.y = 5.65 + Math.sin(this.elapsedReal * 2.2 + b.id) * 0.22;
      }
      if (rig.windmill) {
        rig.windmill.rotation.z += dt * 1.55;
      }
      if (rig.ring) {
        rig.ring.rotation.z -= dt * 1.8;
      }
      if (rig.banner) {
        rig.banner.rotation.y = Math.sin(this.elapsedReal * windFreq + b.id) * windAmp;
      }

      const flash = b.hitFlash > 0 ? 1 : 0;
      for (let m = 0; m < rig.materials.length; m++) {
        if (flash) rig.materials[m].color.setHex(0xffffff);
        else rig.materials[m].color.copy(rig.baseColors[m]);
      }
    }

    for (const id of Array.from(this.buildingRigs.keys())) {
      if (!aliveIds.has(id)) {
        this.removeBuildingRig(id);
        if (this.selectedKind === 'building' && this.selectedId === id) {
          this.selectedKind = null;
          this.selectedId = null;
        }
      }
    }

    if (selectedBuilding) {
      const def = BUILDINGS_MAP[selectedBuilding.buildingId];
      this.selectRingMesh.visible = true;
      this.selectRingMesh.position.set(selectedBuilding.x, selectedBuilding.y + 0.16, selectedBuilding.z);
      this.selectRingMesh.scale.setScalar((def?.radius ?? 3.5) * 1.45);
    }
  }

  private updateCreatureVisuals(): void {
    const aliveIds = new Set<number>();
    let selectedEntity: CreatureEntity | null = null;
    this.dragonBreathInputs.length = 0;

    for (const c of this.sim.creatures) {
      aliveIds.add(c.id);
      let rig = this.creatureRigs.get(c.id);
      if (!rig) {
        this.addCreatureRig(c);
        rig = this.creatureRigs.get(c.id)!;
      }

      if (this.selectedKind === 'creature' && c.id === this.selectedId) {
        selectedEntity = c;
      }

      const def = SPECIES_MAP[c.speciesId];
      const entityScale = (def?.scale ?? 1.0) * c.scaleVar;
      rig.root.position.set(c.x, c.y, c.z);
      rig.root.rotation.y = c.yaw;
      rig.root.scale.setScalar(entityScale);

      if (rig.flying) {
        const gY = Math.max(WATER_LEVEL + this.sim.waterOffset, sampleHeight(this.world, c.x, c.z));
        rig.shadow.position.y = (gY + 0.08 - c.y) / Math.max(0.1, entityScale);
      }

      const breathPhase = c.breathPhase ?? 'idle';
      const breathTimer = c.breathTimer ?? 0;
      const isDragonBreather = !!def?.abilities.includes('fire_breath') && c.state !== 'dead';

      if (rig.jawEmissiveMat) {
        rig.jawEmissiveMat.emissiveIntensity = isDragonBreather
          ? computeJawEmissive(breathPhase, breathTimer)
          : 0.25;
      }
      if (rig.lowerJaw) {
        rig.lowerJaw.rotation.x = !isDragonBreather
          ? 0
          : breathPhase === 'active'
          ? 0.54 + Math.sin(this.elapsedReal * 22 + c.seed) * 0.05
          : breathPhase === 'telegraph'
          ? 0.34
          : 0;
      }

      if (c.state === 'dead') {
        const t = Math.min(1, c.koTimer / 0.65);
        rig.body.rotation.z = t * Math.PI * 0.5;
        rig.body.scale.setScalar(Math.max(0.01, 1 - t * 0.65));
      } else {
        rig.body.rotation.z = 0;
        rig.body.scale.setScalar(1);
        const speed = Math.hypot(c.vx, c.vz);
        const moveAmp = Math.min(1, speed / 3.5);
        const swing = Math.sin(c.walkPhase) * 0.52 * moveAmp;

        if (rig.leftWing && rig.rightWing) {
          const flapPhase = c.walkPhase * 1.35 + c.seed * 0.1;
          const flap = Math.sin(flapPhase) * 0.56;
          const tipFold = Math.sin(flapPhase - 0.65) * 0.38;
          rig.leftWing.rotation.z = flap;
          rig.rightWing.rotation.z = -flap;
          if (rig.leftWingTip) rig.leftWingTip.rotation.z = tipFold;
          if (rig.rightWingTip) rig.rightWingTip.rotation.z = -tipFold;
          if (rig.head) {
            if (isDragonBreather && (breathPhase === 'active' || breathPhase === 'telegraph')) {
              rig.head.rotation.x = breathPhase === 'active' ? 0.32 : 0.18;
              rig.head.rotation.y = Math.sin(this.elapsedReal * 7.5 + c.seed) * (breathPhase === 'active' ? 0.05 : 0.02);
            } else {
              rig.head.rotation.x = Math.sin(flapPhase * 0.5) * 0.08;
              rig.head.rotation.y = Math.sin(this.elapsedReal * 1.1 + c.seed) * 0.14;
            }
          }
          if (rig.tail) {
            rig.tail.rotation.y = Math.sin(this.elapsedReal * 2.4 + c.seed) * 0.22;
            rig.tail.rotation.x = Math.cos(flapPhase) * 0.12;
          }
          rig.body.position.y = Math.sin(flapPhase) * 0.16;
        } else if (def?.shape === 'orb') {
          rig.body.position.y = 0.25 + Math.sin(this.elapsedReal * 2.6 + c.seed) * 0.12;
          if (rig.leftArm) rig.leftArm.rotation.z = this.elapsedReal * 1.5;
          if (rig.ring) rig.ring.rotation.x = -this.elapsedReal * 1.9;
          if (rig.head) {
            rig.head.rotation.z = Math.sin(this.elapsedReal * 1.4 + c.seed) * 0.08;
            rig.head.rotation.y = Math.sin(this.elapsedReal * 0.9 + c.seed) * 0.2;
          }
        } else {
          if (rig.leftLeg) rig.leftLeg.rotation.x = swing;
          if (rig.rightLeg) rig.rightLeg.rotation.x = -swing;
          if (rig.backLeftLeg) rig.backLeftLeg.rotation.x = -swing;
          if (rig.backRightLeg) rig.backRightLeg.rotation.x = swing;
          if (rig.leftArm) rig.leftArm.rotation.x = -swing * 0.72;
          if (rig.rightArm) rig.rightArm.rotation.x = swing * 0.72;
          if (rig.head) {
            rig.head.rotation.x = Math.sin(c.walkPhase * 2) * 0.045 * moveAmp;
            rig.head.rotation.y = Math.sin(this.elapsedReal * 1.0 + c.seed) * (0.06 + (1 - moveAmp) * 0.16);
          }
          if (rig.tail) {
            rig.tail.rotation.y = Math.sin(this.elapsedReal * 3.8 + c.seed) * (0.14 + moveAmp * 0.24);
          }
          rig.body.position.y = Math.abs(Math.sin(c.walkPhase)) * 0.075 * moveAmp;
        }
      }

      // Hit flash + plague/curse/madness/blessed tinting
      const flash = c.hitFlash > 0 ? 1 : 0;
      for (let m = 0; m < rig.materials.length; m++) {
        if (flash) {
          rig.materials[m].color.setHex(0xffffff);
        } else if (c.infected > 0) {
          rig.materials[m].color.copy(rig.baseColors[m]).lerp(_infectedTint, Math.min(0.62, c.infected * 0.7));
        } else if (c.mad) {
          rig.materials[m].color.copy(rig.baseColors[m]).lerp(_color.setHex(0xe84b5a), 0.42);
        } else if (c.cursed) {
          rig.materials[m].color.copy(rig.baseColors[m]).lerp(_color.setHex(0x6e3ca6), 0.42);
        } else if (c.blessed) {
          rig.materials[m].color.copy(rig.baseColors[m]).lerp(_color.setHex(0xffe185), 0.28);
        } else {
          rig.materials[m].color.copy(rig.baseColors[m]);
        }
      }

      // Collect active/telegraph dragons after hierarchy transforms are posed
      if (isDragonBreather && rig.mouthSocket && (breathPhase === 'telegraph' || breathPhase === 'active')) {
        rig.root.updateMatrixWorld(true);
        rig.mouthSocket.getWorldPosition(this.tmpMouthPos);
        const tx = c.breathTargetX ?? c.x + Math.sin(c.yaw) * 6.5;
        const tz = c.breathTargetZ ?? c.z + Math.cos(c.yaw) * 6.5;
        const groundY = Math.max(WATER_LEVEL + this.sim.waterOffset + 0.04, sampleHeight(this.world, tx, tz));
        const ty = c.breathTargetY ?? groundY;
        this.dragonBreathInputs.push({
          id: c.id,
          phase: breathPhase,
          timer: breathTimer,
          mouthX: this.tmpMouthPos.x,
          mouthY: this.tmpMouthPos.y,
          mouthZ: this.tmpMouthPos.z,
          targetX: tx,
          targetY: ty,
          targetZ: tz,
          groundYAtTarget: groundY,
          scale: entityScale,
        });
      }

      // Floating Golden Star Halo above Favorite creatures
      if (c.favorite && c.state !== 'dead') {
        let halo = this.favoriteHalos.get(c.id);
        if (!halo) {
          halo = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.42, 0),
            new THREE.MeshBasicMaterial({ color: 0xffdf6e })
          );
          this.scene.add(halo);
          this.favoriteHalos.set(c.id, halo);
        }
        halo.position.set(c.x, c.y + (def?.flying ? 2.6 : 2.9) * (def?.scale ?? 1) + Math.sin(this.elapsedReal * 3.5 + c.id) * 0.2, c.z);
        halo.rotation.y += 0.04;
      } else {
        const old = this.favoriteHalos.get(c.id);
        if (old) {
          this.scene.remove(old);
          old.geometry.dispose();
          (old.material as THREE.Material).dispose();
          this.favoriteHalos.delete(c.id);
        }
      }
    }

    for (const id of Array.from(this.creatureRigs.keys())) {
      if (!aliveIds.has(id)) {
        this.removeCreatureRig(id);
        const halo = this.favoriteHalos.get(id);
        if (halo) {
          this.scene.remove(halo);
          halo.geometry.dispose();
          (halo.material as THREE.Material).dispose();
          this.favoriteHalos.delete(id);
        }
        if (this.selectedKind === 'creature' && this.selectedId === id) {
          this.selectedKind = null;
          this.selectedId = null;
          this.followSelected = false;
        }
      }
    }

    if (selectedEntity && selectedEntity.state !== 'dead') {
      const def = SPECIES_MAP[selectedEntity.speciesId];
      const gY = def?.flying
        ? Math.max(WATER_LEVEL + 0.06, sampleHeight(this.world, selectedEntity.x, selectedEntity.z) + 0.12)
        : selectedEntity.y + 0.12;
      this.selectRingMesh.visible = true;
      this.selectRingMesh.position.set(selectedEntity.x, gY, selectedEntity.z);
      this.selectRingMesh.scale.setScalar((def?.hitRadius ?? 1.0) * 1.35);
    } else if (this.selectedKind !== 'building') {
      this.selectRingMesh.visible = false;
    }
  }

  private processSimEvents(): void {
    if (this.sim.events.length === 0) return;
    for (const ev of this.sim.events) {
      if (ev.type === 'spawn' || ev.type === 'birth') {
        this.spawnBurst(ev.x, ev.y, ev.z, ev.color, 9, 4.0, 3.8);
      } else if (ev.type === 'build') {
        this.spawnBurst(ev.x, ev.y, ev.z, ev.color, 14, 5.0, 4.5);
        this.spawnShockwave(ev.x, ev.y - 1.2, ev.z, ev.color, 6.5, 0.55);
      } else if (ev.type === 'trade') {
        this.spawnBurst(ev.x, ev.y, ev.z, '#ffd86b', 6, 2.5, 3.5);
      } else if (ev.type === 'attack') {
        this.spawnBurst(ev.x, ev.y, ev.z, '#ffe082', 6, 3.8, 2.5);
        sandboxAudio.playAttack(false);
      } else if (ev.type === 'fire') {
        this.spawnBurst(ev.x, ev.y, ev.z, '#ff7f2a', 14, 5.5, 4.5);
        sandboxAudio.playAttack(true);
      } else if (ev.type === 'psionic') {
        this.spawnBurst(ev.x, ev.y, ev.z, '#63f5b5', 10, 4.8, 3.2);
      } else if (ev.type === 'eat') {
        this.spawnBurst(ev.x, ev.y, ev.z, '#8ce87d', 5, 2.2, 2.6);
      } else if (ev.type === 'death') {
        this.spawnBurst(ev.x, ev.y, ev.z, ev.color, 12, 4.4, 3.4);
      } else if (
        ev.type === 'bless' ||
        ev.type === 'curse' ||
        ev.type === 'madness' ||
        ev.type === 'cure' ||
        ev.type === 'eraser' ||
        ev.type === 'knowledge' ||
        ev.type === 'fertility' ||
        ev.type === 'immortality' ||
        ev.type === 'resurrect' ||
        ev.type === 'tech' ||
        ev.type === 'alliance'
      ) {
        this.spawnBurst(ev.x, ev.y + 1.0, ev.z, ev.color, 18, 5.2, 4.6);
        this.spawnShockwave(ev.x, ev.y, ev.z, ev.color, ev.radius ?? 10, 0.65);
      } else if (ev.type === 'volcano_bomb') {
        const packed = ev.radius ?? 0;
        const vx = Math.round(packed / 1000);
        const vz = packed - vx * 1000;
        this.spawnVolcanoBomb(vx, ev.y, vz, ev.x, ev.z);
      }
    }
    this.sim.events.length = 0;
  }

  private updateCamera(realDt: number): void {
    if (this.mode === 'title') {
      this.orbitAngle += realDt * 0.085;
      const dist = 104;
      this.camera.position.set(
        Math.cos(this.orbitAngle) * dist,
        46 + Math.sin(this.orbitAngle * 0.5) * 6,
        Math.sin(this.orbitAngle) * dist
      );
      this.camera.lookAt(0, 3.5, 0);
      return;
    }

    if (this.cameraIntroActive) {
      const k = 1 - Math.exp(-3.2 * realDt);
      this.camera.position.lerp(this.cameraTargetPos, k);
      this.controls.target.lerp(this.cameraTargetLook, k);
      if (this.camera.position.distanceTo(this.cameraTargetPos) < 0.8) {
        this.cameraIntroActive = false;
      }
    }

    if (this.followSelected && this.selectedKind === 'creature' && this.selectedId !== null) {
      const target = this.sim.creatures.find((c) => c.id === this.selectedId);
      if (target && target.state !== 'dead') {
        _v3.set(target.x, target.y + 1.2, target.z);
        const k = 1 - Math.exp(-4.0 * realDt);
        _v3b.copy(_v3).sub(this.controls.target).multiplyScalar(k);
        this.controls.target.add(_v3b);
        this.camera.position.add(_v3b);
      }
    }

    const camHeight = Math.max(12, this.camera.position.y - this.controls.target.y);
    const panSpeed = camHeight * 1.1 * realDt;
    const forward = _v3.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    forward.y = 0;
    if (forward.lengthSq() > 0.0001) forward.normalize();
    const right = _v3b.crossVectors(forward, _up).normalize();

    if (this.possessSelected && this.selectedKind === 'creature' && this.selectedId !== null) {
      const target = this.sim.creatures.find((c) => c.id === this.selectedId && c.state !== 'dead');
      if (target) {
        let mx = 0;
        let mz = 0;
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
          mx += forward.x;
          mz += forward.z;
        }
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
          mx -= forward.x;
          mz -= forward.z;
        }
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
          mx -= right.x;
          mz -= right.z;
        }
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
          mx += right.x;
          mz += right.z;
        }
        const mlen = Math.hypot(mx, mz);
        if (mlen > 0.01) {
          target.vx = (mx / mlen) * target.speed * 1.35;
          target.vz = (mz / mlen) * target.speed * 1.35;
        } else {
          target.vx *= 0.8;
          target.vz *= 0.8;
        }
        this.followSelected = true;
      } else {
        this.possessSelected = false;
      }
    } else {
      let moved = false;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
        this.controls.target.addScaledVector(forward, panSpeed);
        this.camera.position.addScaledVector(forward, panSpeed);
        moved = true;
      }
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
        this.controls.target.addScaledVector(forward, -panSpeed);
        this.camera.position.addScaledVector(forward, -panSpeed);
        moved = true;
      }
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
        this.controls.target.addScaledVector(right, -panSpeed);
        this.camera.position.addScaledVector(right, -panSpeed);
        moved = true;
      }
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
        this.controls.target.addScaledVector(right, panSpeed);
        this.camera.position.addScaledVector(right, panSpeed);
        moved = true;
      }
      if (this.keys.has('KeyQ') || this.keys.has('KeyE')) {
        const rot = (this.keys.has('KeyQ') ? 1 : -1) * 1.2 * realDt;
        const offset = this.camera.position.clone().sub(this.controls.target);
        offset.applyAxisAngle(_up, rot);
        this.camera.position.copy(this.controls.target).add(offset);
        moved = true;
      }
      if (moved) {
        this.cameraIntroActive = false;
        this.followSelected = false;
      }
    }

    const maxPan = this.world.half * 0.85;
    this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -maxPan, maxPan);
    this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -maxPan, maxPan);
    const groundAtTarget = Math.max(WATER_LEVEL, sampleHeight(this.world, this.controls.target.x, this.controls.target.z));
    this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, groundAtTarget * 0.35, 22);

    this.controls.update();

    const minCamY = Math.max(WATER_LEVEL + this.sim.waterOffset, sampleHeight(this.world, this.camera.position.x, this.camera.position.z)) + 1.8;
    if (this.camera.position.y < minCamY) {
      this.camera.position.y = minCamY;
    }

    // Impact camera shake trauma decay
    if (this.shakeTrauma > 0.005) {
      const amt = this.shakeTrauma * this.shakeTrauma * 1.6;
      this.camera.position.x += (Math.random() - 0.5) * amt;
      this.camera.position.y += (Math.random() - 0.5) * amt * 0.7;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - realDt * 1.6);
    }
  }

  private applyActiveTerrainBrush(realDt: number): void {
    const x = this.pointerWorldHit.x;
    const z = this.pointerWorldHit.z;
    let changed = false;

    if (this.terrainBrush === 'raise' || this.terrainBrush === 'lower') {
      const delta = (this.terrainBrush === 'raise' ? 1 : -1) * 14.0 * realDt;
      changed = applyTerrainBrush(this.world, x, z, this.brushRadius, delta);
      if (changed) sandboxAudio.playSculpt(this.terrainBrush === 'raise');
    } else if (this.terrainBrush === 'biome') {
      changed = paintBiomeBrush(this.world, x, z, this.brushRadius, this.paintBiome);
      if (changed) sandboxAudio.playSculpt(true);
    } else if (this.terrainBrush === 'water') {
      changed = paintWaterBrush(this.world, x, z, this.brushRadius);
      if (changed) sandboxAudio.playSculpt(false);
    } else if (this.terrainBrush === 'lava') {
      changed = paintBiomeBrush(this.world, x, z, this.brushRadius, 'lava');
      if (changed) sandboxAudio.playSculpt(true);
    }

    if (changed) {
      this.syncTerrainGeometry();
      this.regroundProps();
      this.sculptParticleTimer -= realDt;
      if (this.sculptParticleTimer <= 0) {
        this.sculptParticleTimer = 0.06;
        const pCol =
          this.terrainBrush === 'lava'
            ? '#ff6524'
            : this.terrainBrush === 'water'
            ? '#47a8cf'
            : this.terrainBrush === 'biome'
            ? BIOMES[this.paintBiome].swatch
            : this.terrainBrush === 'raise'
            ? '#d4b48c'
            : '#5aa6b8';
        this.spawnBurst(x, Math.max(WATER_LEVEL + 0.3, sampleHeight(this.world, x, z)), z, pCol, 3, 2.5, 2.2);
      }
    }
  }

  private tick(now: number): void {
    if (this.disposed) return;

    const rawDt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    const realDt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedReal += realDt;

    const simDt = this.mode === 'title' ? realDt * 0.85 : realDt * this.timeSpeed;

    if (this.mode === 'playing' && this.pointerDown && this.pointerButton === 0 && this.hasGroundHit) {
      if (this.tab === 'terrain') {
        this.applyActiveTerrainBrush(realDt);
      } else if (this.tab === 'life') {
        this.spawnDragCooldown -= realDt;
        if (this.spawnDragCooldown <= 0) {
          this.spawnAt(this.pointerWorldHit.x, this.pointerWorldHit.z);
          this.spawnDragCooldown = 0.24;
        }
      }
    }

    const possessedId = this.possessSelected && this.selectedKind === 'creature' ? this.selectedId : null;
    stepSimulation(this.sim, this.world, simDt, realDt, this.weather, possessedId);
    this.processSimEvents();
    this.updateDisastersAndHazards(realDt);
    this.updateParticles(realDt);
    this.updateAtmosphere(simDt, realDt);
    this.updateSailingShips(simDt > 0 ? realDt : 0);
    this.updateBuildingVisuals(realDt);
    this.updateCreatureVisuals();
    this.dragonBreathVfx.update(simDt > 0 ? realDt : 0, this.elapsedReal, this.camera, this.dragonBreathInputs);
    const ds = this.renderer.domElement.dataset;
    ds.breathCones = String(this.dragonBreathVfx.activeConeCount);
    ds.breathSprites = String(this.dragonBreathVfx.activeFireSprites + this.dragonBreathVfx.activeSmokeSprites);
    ds.breathScorch = String(this.dragonBreathVfx.activeScorchCount);
    ds.breathPhase = this.dragonBreathInputs[0]?.phase ?? 'idle';
    this.updateCamera(realDt);

    if (!this.contextLost) {
      if (!this.isSoftwareGl) {
        this.updatePlanarReflection();
      }
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    if (now - this.lastSnapshotTs > 180) {
      this.emitSnapshot(false);
      this.lastSnapshotTs = now;
    }

    this.scheduleNext();
  }

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private raycastTerrain(clientX: number, clientY: number): boolean {
    this.updatePointerNdc(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.terrainMesh, false);
    if (hits.length > 0) {
      this.pointerWorldHit.copy(hits[0].point);
      this.hasGroundHit = true;
      return true;
    }
    this.hasGroundHit = false;
    return false;
  }

  private raycastEntity(clientX: number, clientY: number): { kind: 'creature' | 'building'; id: number } | null {
    const all = [...this.creatureHitProxies, ...this.buildingHitProxies];
    if (all.length === 0) return null;
    this.updatePointerNdc(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(all, false);
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      if (ud.entityId !== undefined) return { kind: 'creature', id: ud.entityId as number };
      if (ud.buildingEntityId !== undefined) return { kind: 'building', id: ud.buildingEntityId as number };
    }
    return null;
  }

  private updateReticle(): void {
    if (this.mode !== 'playing' || this.tab === 'inspect' || !this.hasGroundHit) {
      this.reticleMesh.visible = false;
      return;
    }
    this.reticleMesh.visible = true;
    const x = this.pointerWorldHit.x;
    const z = this.pointerWorldHit.z;
    const y = Math.max(WATER_LEVEL + this.sim.waterOffset + 0.12, sampleHeight(this.world, x, z) + 0.2);
    this.reticleMesh.position.set(x, y, z);

    const mat = this.reticleMesh.material as THREE.MeshBasicMaterial;
    if (this.tab === 'terrain') {
      this.reticleMesh.scale.set(this.brushRadius, 1, this.brushRadius);
      if (this.terrainBrush === 'raise') mat.color.setHex(0xd8b26e);
      else if (this.terrainBrush === 'lower' || this.terrainBrush === 'water') mat.color.setHex(0x4cb0de);
      else if (this.terrainBrush === 'lava') mat.color.setHex(0xff5f24);
      else mat.color.set(BIOMES[this.paintBiome].swatch);
    } else if (this.tab === 'life') {
      this.reticleMesh.scale.set(2.4, 1, 2.4);
      mat.color.set(SPECIES_MAP[this.spawnSpecies]?.colors.swatch ?? '#d8b26e');
    } else if (this.tab === 'objects') {
      const def = BUILDINGS_MAP[this.selectedBuildingId];
      const r = def?.radius ?? 4.0;
      this.reticleMesh.scale.set(r, 1, r);
      mat.color.set(def?.colors.swatch ?? '#d8b26e');
    } else if (this.tab === 'disasters') {
      const d = DISASTERS.find((dd) => dd.id === this.selectedDisaster);
      const r = this.selectedDisaster === 'flood' ? 18 : d?.radius ?? 10;
      this.reticleMesh.scale.set(r, 1, r);
      mat.color.set(d?.swatch ?? '#ff6f33');
    } else if (this.tab === 'powers') {
      const p = GOD_POWERS.find((pp) => pp.id === this.selectedPower);
      const r = p?.radius ?? 12;
      this.reticleMesh.scale.set(r, 1, r);
      mat.color.set(p?.swatch ?? '#ffd86b');
    }
  }

  private spawnAt(x: number, z: number): void {
    const def = SPECIES_MAP[this.spawnSpecies];
    if (!def) return;
    const h = sampleHeight(this.world, x, z);
    if (!def.flying && h < WATER_LEVEL - 0.1) {
      applyTerrainBrush(this.world, x, z, 4.5, WATER_LEVEL + 1.0 - h);
      this.syncTerrainGeometry();
    }
    const created = createCreature(this.sim, this.spawnSpecies, x, z, this.world, true);
    if (created) {
      this.addCreatureRig(created);
      sandboxAudio.playSpawn(this.spawnSpecies);
      this.emitSnapshot(true);
    }
  }

  private placeBuildingAt(x: number, z: number): void {
    const def = BUILDINGS_MAP[this.selectedBuildingId];
    if (!def) return;
    const h = sampleHeight(this.world, x, z);
    if (h < WATER_LEVEL + 0.35) {
      applyTerrainBrush(this.world, x, z, def.radius * 1.4, WATER_LEVEL + 1.15 - h);
      this.syncTerrainGeometry();
      this.regroundProps();
    }
    const b = createBuilding(this.sim, this.selectedBuildingId, x, z, this.world, null, null, true);
    if (b) {
      this.addBuildingRig(b);
      sandboxAudio.playBuild();
      this.emitSnapshot(true);
    }
  }

  private castDisasterAt(x: number, z: number): void {
    if (this.selectedDisaster === 'meteor') {
      this.triggerMeteor(x, z);
    } else if (this.selectedDisaster === 'lightning') {
      this.triggerLightning(x, z, true);
    } else if (this.selectedDisaster === 'flood') {
      triggerFlood(this.sim, 18);
      sandboxAudio.playDisaster('flood');
    } else if (this.selectedDisaster === 'plague') {
      spawnPlagueCloud(this.sim, x, z, this.world);
      sandboxAudio.playDisaster('plague');
    } else if (this.selectedDisaster === 'black_hole') {
      spawnBlackHole(this.sim, x, z, this.world);
      sandboxAudio.playDisaster('black_hole');
    } else if (this.selectedDisaster === 'tornado') {
      spawnTornado(this.sim, x, z, this.world);
      sandboxAudio.playDisaster('flood');
    } else if (this.selectedDisaster === 'nuke') {
      this.triggerNuke(x, z);
    } else if (this.selectedDisaster === 'earthquake') {
      this.triggerEarthquake(x, z);
    } else if (this.selectedDisaster === 'volcano') {
      spawnVolcano(this.sim, x, z, this.world);
      applyTerrainBrush(this.world, x, z, 11, 3.8);
      paintBiomeBrush(this.world, x, z, 8, 'lava');
      this.syncTerrainGeometry();
      this.regroundProps();
      sandboxAudio.playDisaster('meteor');
    } else if (this.selectedDisaster === 'acid_rain') {
      spawnAcidCloud(this.sim, x, z, this.world);
      sandboxAudio.playDisaster('plague');
    }
    this.emitSnapshot(true);
  }

  private castPowerAt(x: number, z: number): void {
    const def = GOD_POWERS.find((p) => p.id === this.selectedPower);
    const radius = def?.radius ?? 12;
    if (this.selectedPower === 'flora') {
      this.bloomFloraAt(x, z, radius);
    }
    applyGodPower(this.sim, this.world, this.selectedPower, x, z, radius);
    sandboxAudio.playSpawn('elf');
    this.emitSnapshot(true);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      sandboxAudio.unlock();
      if (this.mode !== 'playing') return;
      this.pointerDown = true;
      this.pointerButton = e.button;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this.pointerMovedDist = 0;

      if (e.button === 0 && this.tab !== 'inspect') {
        this.raycastTerrain(e.clientX, e.clientY);
        this.updateReticle();
        if (this.hasGroundHit) {
          if (this.tab === 'life') {
            this.spawnAt(this.pointerWorldHit.x, this.pointerWorldHit.z);
            this.spawnDragCooldown = 0.28;
          } else if (this.tab === 'objects') {
            this.placeBuildingAt(this.pointerWorldHit.x, this.pointerWorldHit.z);
          } else if (this.tab === 'disasters') {
            this.castDisasterAt(this.pointerWorldHit.x, this.pointerWorldHit.z);
          } else if (this.tab === 'powers') {
            this.castPowerAt(this.pointerWorldHit.x, this.pointerWorldHit.z);
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.mode !== 'playing') return;
      if (this.pointerDown) {
        this.pointerMovedDist += Math.hypot(e.clientX - this.pointerStartX, e.clientY - this.pointerStartY);
        this.pointerStartX = e.clientX;
        this.pointerStartY = e.clientY;
      }
      if (this.tab !== 'inspect') {
        this.raycastTerrain(e.clientX, e.clientY);
        this.updateReticle();
      } else {
        this.reticleMesh.visible = false;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.mode === 'playing' && this.pointerButton === 0 && this.tab === 'inspect' && this.pointerMovedDist < 10) {
        const hit = this.raycastEntity(e.clientX, e.clientY);
        if (hit) {
          this.selectedKind = hit.kind;
          this.selectedId = hit.id;
          this.followSelected = false;
          this.possessSelected = false;
          sandboxAudio.playSelect();
        } else {
          this.selectedKind = null;
          this.selectedId = null;
          this.followSelected = false;
          this.possessSelected = false;
        }
        this.emitSnapshot(true);
      }
      this.pointerDown = false;
    };

    const onPointerLeave = () => {
      this.pointerDown = false;
      this.reticleMesh.visible = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      this.keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.keys.clear();
      this.pointerDown = false;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };

    const onContextRestored = () => {
      this.contextLost = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);

    this.cleanupListeners = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
    };
  }

  private cleanupListeners: () => void = () => {};

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.reflectionCamera.aspect = w / h;
    this.reflectionCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
  }

  private emitSnapshot(force: boolean): void {
    if (!force && this.disposed) return;

    let selected: SelectedEntitySnapshot | null = null;
    if (this.selectedKind === 'creature' && this.selectedId !== null) {
      const c = this.sim.creatures.find((e) => e.id === this.selectedId);
      if (c && c.state !== 'dead') {
        const def = SPECIES_MAP[c.speciesId];
        const kingdom = c.kingdomId !== null ? this.sim.kingdoms.find((k) => k.id === c.kingdomId) : null;
        selected = {
          kind: 'creature',
          id: c.id,
          name: c.name,
          gender: c.gender,
          lifeStage: c.lifeStage,
          personality: c.personality,
          profession: c.profession,
          intelligence: c.intelligence,
          genetics: { ...c.genetics },
          childrenCount: c.childrenCount,
          gold: c.gold,
          religion: c.religion,
          memories: [...c.memories],
          immortal: !!c.immortal,
          isRuler: !!kingdom && kingdom.rulerId === c.id,
          speciesId: c.speciesId,
          speciesName: def?.name ?? c.speciesId,
          era: def?.era ?? 'Custom',
          temperament: def?.temperament ?? 'social',
          kingdomName: kingdom?.name ?? null,
          swatch: def?.colors.swatch ?? '#d8b26e',
          hp: Math.round(c.hp),
          maxHp: Math.round(c.maxHp),
          hunger: Math.round(c.hunger),
          maxHunger: Math.round(c.maxHunger),
          age: Math.floor(c.age),
          maxAge: Math.round(c.maxAge),
          speed: Number(c.speed.toFixed(1)),
          state: c.state,
          infected: Number(c.infected.toFixed(2)),
          kills: c.kills,
          meals: c.meals,
          abilities: def?.abilities ?? [],
          traits: [
            ...(def?.traits ?? []),
            ...(c.blessed ? ['Blessed'] : []),
            ...(c.immortal ? ['Immortal'] : []),
            ...(c.cursed ? ['Cursed'] : []),
            ...(c.mad ? ['Mad'] : []),
            ...(c.kills >= 2 ? ['Veteran'] : []),
          ],
          blessed: !!c.blessed,
          cursed: !!c.cursed,
          mad: !!c.mad,
          favorite: !!c.favorite,
          x: Math.round(c.x),
          y: Math.round(c.y),
          z: Math.round(c.z),
        };
      }
    } else if (this.selectedKind === 'building' && this.selectedId !== null) {
      const b = this.sim.buildings.find((e) => e.id === this.selectedId);
      if (b && !b.destroyed) {
        const def = BUILDINGS_MAP[b.buildingId];
        const kingdom = b.kingdomId !== null ? this.sim.kingdoms.find((k) => k.id === b.kingdomId) : null;
        selected = {
          kind: 'building',
          id: b.id,
          buildingId: b.buildingId,
          name: b.name,
          typeName: def?.name ?? b.buildingId,
          era: def?.era ?? 'Custom',
          kingdomName: kingdom?.name ?? null,
          swatch: kingdom?.color ?? def?.colors.swatch ?? '#d8b26e',
          hp: Math.round(b.hp),
          maxHp: Math.round(b.maxHp),
          residents: b.residents,
          capacity: def?.capacity ?? 6,
          wealth: Math.round(b.wealth),
          tier: def?.tier ?? 1,
          x: Math.round(b.x),
          y: Math.round(b.y),
          z: Math.round(b.z),
        };
      }
    }

    const buildingCounts: Record<string, number> = {};
    for (const def of BUILDINGS_LIST) buildingCounts[def.id] = 0;
    for (const b of this.sim.buildings) {
      if (!b.destroyed) buildingCounts[b.buildingId] = (buildingCounts[b.buildingId] ?? 0) + 1;
    }

    const kingdoms: KingdomSnapshot[] = this.sim.kingdoms.map((k) => {
      const eraDef = TECH_ERAS[k.techEra] ?? TECH_ERAS[0];
      const nextEra = TECH_ERAS[k.techEra + 1];
      const ruler = k.rulerId !== null ? this.sim.creatures.find((c) => c.id === k.rulerId && c.state !== 'dead') : null;
      return {
        id: k.id,
        name: k.name,
        speciesId: k.speciesId,
        speciesName: SPECIES_MAP[k.speciesId]?.name ?? k.speciesId,
        color: k.color,
        population: this.sim.creatures.filter((c) => c.state !== 'dead' && c.kingdomId === k.id).length,
        settlements: this.sim.buildings.filter((b) => !b.destroyed && b.kingdomId === k.id).length,
        wealth: Math.round(k.wealth),
        foundedYear: k.foundedYear,
        wars: [...k.wars],
        allies: [...k.allies],
        tradePacts: [...k.tradePacts],
        government: k.government,
        techEra: k.techEra,
        techEraName: eraDef.name,
        knowledge: Math.round(k.knowledge),
        nextTechReq: nextEra ? nextEra.knowledgeReq : null,
        resources: { ...k.resources },
        culture: k.culture,
        deity: k.deity,
        rulerName: ruler?.name ?? null,
      };
    });

    this.callbacks.onSnapshot({
      year: this.sim.year,
      season: this.sim.season,
      algorithm: this.world.algorithm,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      population: this.sim.creatures.filter((c) => c.state !== 'dead').length,
      buildingsCount: this.sim.buildings.length,
      kingdomsCount: this.sim.kingdoms.length,
      floodActive: this.sim.floodTimer > 0 || this.sim.waterOffset > 0.25,
      speciesCounts: getSpeciesCounts(this.sim),
      buildingCounts,
      kingdoms,
      laws: { ...this.sim.laws },
      chronicle: [...this.sim.chronicle],
      seed: this.world.seed,
      preset: this.worldPreset,
      worldSize: this.world.size,
      maxRealms: this.maxRealms,
      propCap: this.propCap,
      worldStats: computeWorldStats(this.world, this.sim.season),
      selected,
      followSelected: this.followSelected,
      possessSelected: this.possessSelected,
    });
  }

  // Public Control API
  public startGame(fromUserGesture = false): void {
    if (fromUserGesture) sandboxAudio.unlock();
    this.mode = 'playing';
    this.cameraIntroActive = true;
    this.cameraTargetPos.set(42, 42, 74);
    this.cameraTargetLook.set(0, 2, 0);
    this.updateControlsForTab();
    this.emitSnapshot(true);
  }

  public setTab(tab: DockTab): void {
    this.tab = tab;
    this.updateControlsForTab();
    if (tab === 'inspect') this.reticleMesh.visible = false;
    else this.updateReticle();
  }

  private updateControlsForTab(): void {
    if (this.tab === 'inspect') {
      this.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    } else {
      this.controls.mouseButtons.LEFT = null as unknown as THREE.MOUSE;
      this.controls.touches.ONE = null as unknown as THREE.TOUCH;
    }
  }

  public setTerrainBrush(brush: TerrainBrushId): void {
    this.terrainBrush = brush;
    this.updateReticle();
  }

  public setPaintBiome(biome: BiomeId): void {
    this.paintBiome = biome;
    this.updateReticle();
  }

  public setSpawnSpecies(species: SpeciesId): void {
    this.spawnSpecies = species;
    this.updateReticle();
  }

  public setSelectedBuilding(id: string): void {
    this.selectedBuildingId = id;
    this.updateReticle();
  }

  public setSelectedDisaster(d: DisasterId): void {
    this.selectedDisaster = d;
    if (d === 'flood' && this.mode === 'playing') {
      triggerFlood(this.sim, 18);
      sandboxAudio.playDisaster('flood');
      this.emitSnapshot(true);
    }
    this.updateReticle();
  }

  public setSelectedPower(p: GodPowerId): void {
    this.selectedPower = p;
    this.updateReticle();
  }

  public toggleFavoriteSelected(): void {
    if (this.selectedKind !== 'creature' || this.selectedId === null) return;
    const c = this.sim.creatures.find((e) => e.id === this.selectedId);
    if (!c) return;
    c.favorite = !c.favorite;
    if (c.favorite) pushChronicle(this.sim, `${c.name} was marked as a Favorite.`, '#ffd86b');
    this.emitSnapshot(true);
  }

  public declareWarBetween(kIdA: number, kIdB: number): void {
    declareWar(this.sim, kIdA, kIdB);
    this.emitSnapshot(true);
  }

  public makePeaceBetween(kIdA: number, kIdB: number): void {
    makePeace(this.sim, kIdA, kIdB);
    this.emitSnapshot(true);
  }

  public makeAllianceBetween(kIdA: number, kIdB: number): void {
    makeAlliance(this.sim, kIdA, kIdB);
    this.emitSnapshot(true);
  }

  public signTradePactBetween(kIdA: number, kIdB: number): void {
    signTradePact(this.sim, kIdA, kIdB);
    this.emitSnapshot(true);
  }

  public setSeason(s: SeasonId): void {
    setSimSeason(this.sim, s);
    this.updateAtmosphere(0);
    this.emitSnapshot(true);
  }

  public toggleLaw(lawId: WorldLawId): void {
    toggleWorldLaw(this.sim, lawId);
    this.emitSnapshot(true);
  }

  public focusKingdom(kingdomId: number): void {
    const k = this.sim.kingdoms.find((kk) => kk.id === kingdomId);
    if (!k) return;
    const cap =
      this.sim.buildings.find((b) => !b.destroyed && b.id === k.capitalBuildingId) ??
      this.sim.buildings.find((b) => !b.destroyed && b.kingdomId === kingdomId);
    if (!cap) return;
    this.cameraIntroActive = true;
    this.cameraTargetLook.set(cap.x, cap.y + 1, cap.z);
    this.cameraTargetPos.set(cap.x + 22, cap.y + 20, cap.z + 28);
  }

  public triggerFloodNow(): void {
    triggerFlood(this.sim, 18);
    sandboxAudio.playDisaster('flood');
    this.emitSnapshot(true);
  }

  public spawnCustomNow(kind: 'creature' | 'building', id: string): void {
    const tx = this.controls.target.x;
    const tz = this.controls.target.z;
    if (kind === 'creature') {
      this.spawnSpecies = id;
      this.setTab('life');
      this.spawnAt(tx + (Math.random() - 0.5) * 4, tz + (Math.random() - 0.5) * 4);
    } else {
      this.selectedBuildingId = id;
      this.setTab('objects');
      this.placeBuildingAt(tx, tz);
    }
  }

  public setWeather(w: WeatherId): void {
    this.weather = w;
    this.updateAtmosphere(0);
    this.emitSnapshot(true);
  }

  public setBrushRadius(r: number): void {
    this.brushRadius = r;
    this.updateReticle();
  }

  public setTimeSpeed(speed: TimeSpeed): void {
    this.timeSpeed = speed;
  }

  public setTimeOfDay(t: number): void {
    this.timeOfDay = ((t % 1) + 1) % 1;
    this.updateAtmosphere(0);
    this.emitSnapshot(true);
  }

  public toggleDayCycle(): boolean {
    this.dayCycleActive = !this.dayCycleActive;
    return this.dayCycleActive;
  }

  public clearSelection(): void {
    this.selectedKind = null;
    this.selectedId = null;
    this.followSelected = false;
    this.possessSelected = false;
    this.emitSnapshot(true);
  }

  public toggleFollowSelected(): void {
    if (this.selectedKind === 'creature' && this.selectedId !== null) {
      this.followSelected = !this.followSelected;
      if (!this.followSelected) this.possessSelected = false;
      this.emitSnapshot(true);
    }
  }

  public togglePossessSelected(): void {
    if (this.selectedKind !== 'creature' || this.selectedId === null) return;
    const target = this.sim.creatures.find((c) => c.id === this.selectedId && c.state !== 'dead');
    if (!target) return;
    this.possessSelected = !this.possessSelected;
    if (this.possessSelected) {
      this.followSelected = true;
      this.cameraIntroActive = true;
      this.cameraTargetLook.set(target.x, target.y + 1.5, target.z);
      this.cameraTargetPos.set(target.x + 7, target.y + 6, target.z + 9);
    }
    this.emitSnapshot(true);
  }

  public rebuildWorld(config: WorldBuildConfig = {}): void {
    sandboxAudio.unlock();
    const resolved = resolveWorldConfig(config, {
      seed: Math.floor(1000 + Math.random() * 9000),
      algorithm: this.worldAlgorithm,
      preset: this.worldPreset,
    });
    this.buildWorld(resolved.seed, resolved.algorithm, undefined, undefined, resolved);
    const camScale = resolved.worldSize / 180;
    this.cameraIntroActive = true;
    this.cameraTargetPos.set(42 * camScale, 42 * Math.max(0.75, camScale * 0.92), 74 * camScale);
    this.cameraTargetLook.set(0, 2, 0);
  }

  public regenerateWorld(
    customSeed?: number,
    algorithm?: WorldAlgorithm,
    preset?: WorldPresetId
  ): void {
    const newSeed =
      customSeed !== undefined && Number.isFinite(customSeed)
        ? Math.max(1, Math.floor(Math.abs(customSeed)))
        : Math.floor(1000 + Math.random() * 9000);
    this.rebuildWorld({
      seed: newSeed,
      algorithm: algorithm ?? this.worldAlgorithm,
      preset: preset ?? this.worldPreset,
    });
  }

  public exportWorldSave(): string {
    return JSON.stringify({
      version: 1,
      savedAt: new Date().toISOString(),
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      world: serializeWorld(this.world),
      sim: serializeSimulation(this.sim),
    });
  }

  public importWorldSave(raw: string): boolean {
    try {
      const parsed = JSON.parse(raw) as {
        version?: number;
        weather?: WeatherId;
        timeOfDay?: number;
        world?: SerializedWorldData;
        sim?: SerializedSimulationState;
      };
      if (!parsed?.world || !parsed?.sim) return false;
      const loadedWorld = deserializeWorld(parsed.world);
      const loadedSim = deserializeSimulation(parsed.sim, loadedWorld.seed);
      this.weather = parsed.weather ?? 'clear';
      this.timeOfDay = typeof parsed.timeOfDay === 'number' ? parsed.timeOfDay : 0.36;
      this.buildWorld(loadedWorld.seed, loadedWorld.algorithm, loadedWorld, loadedSim);
      this.updateAtmosphere(0);
      this.emitSnapshot(true);
      return true;
    } catch {
      return false;
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.cleanupListeners();
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.clearCreatures();
    this.clearBuildings();
    this.clearHazards();
    this.clearProps();
    this.propBatches.dispose();
    this.dragonBreathVfx.dispose();
    if (this.terrainGeo) this.terrainGeo.dispose();
    if (this.terrainMat) this.terrainMat.dispose();
    if (this.heightTex) this.heightTex.dispose();
    if (this.lavaEmissiveTex) this.lavaEmissiveTex.dispose();
    this.pbrMaps.bumpMap.dispose();
    this.pbrMaps.normalMap.dispose();
    this.pbrMaps.roughnessMap.dispose();
    this.shadowTex.dispose();
    this.ringTex.dispose();
    this.glowTex.dispose();
    this.skyMat.dispose();
    this.waterMat.dispose();
    this.skyMesh.geometry.dispose();
    this.waterMesh.geometry.dispose();
    this.skirtMesh.geometry.dispose();
    (this.skirtMesh.material as THREE.Material).dispose();
    this.weatherPoints.geometry.dispose();
    this.weatherMat.dispose();
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.rainSplashMesh.geometry.dispose();
    (this.rainSplashMesh.material as THREE.Material).dispose();
    this.fireflyPoints.geometry.dispose();
    this.fireflyMat.dispose();
    this.cloudMats.forEach((m) => m.dispose());
    for (const m of this.mistMeshes) m.geometry.dispose();
    for (const m of this.mistMats) m.dispose();
    for (const m of this.godRayMeshes) m.geometry.dispose();
    for (const m of this.godRayMats) m.dispose();
    if (this.reflectionRT) this.reflectionRT.dispose();
    if (this.bloomPass) this.bloomPass.dispose();
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
