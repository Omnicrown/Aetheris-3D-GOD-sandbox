import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDINGS_MAP } from './data';
import { createSoftGlowTexture, getBuildingPBRMaps } from './textures';

export interface BuildingVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  hitProxy: THREE.Mesh;
  spinner?: THREE.Object3D;
  windmill?: THREE.Object3D;
  ring?: THREE.Object3D;
  banner?: THREE.Object3D;
  windowMats: THREE.MeshStandardMaterial[];
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  borderRing: THREE.Mesh;
  wetMats: Array<{ mat: THREE.MeshStandardMaterial; baseRough: number }>;
  haloMats: THREE.SpriteMaterial[];
}

const _proxyGeo = new THREE.SphereGeometry(1, 8, 8);
const _proxyMat = new THREE.MeshBasicMaterial({ visible: false });
const _borderGeo = new THREE.RingGeometry(0.94, 1.0, 48);
_borderGeo.rotateX(-Math.PI / 2);

let _sharedGlowSpriteTex: THREE.CanvasTexture | null = null;
function getGlowTex(): THREE.CanvasTexture {
  if (!_sharedGlowSpriteTex) _sharedGlowSpriteTex = createSoftGlowTexture();
  return _sharedGlowSpriteTex;
}

function addGlowHalo(
  parent: THREE.Object3D,
  color: THREE.Color | number,
  x: number,
  y: number,
  z: number,
  scale: number,
  opacity: number,
  haloMats: THREE.SpriteMaterial[]
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTex(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  haloMats.push(mat);
  const sp = new THREE.Sprite(mat);
  sp.position.set(x, y, z);
  sp.scale.setScalar(scale);
  parent.add(sp);
  return sp;
}

let _sharedBannerGeo: THREE.ExtrudeGeometry | null = null;
function getBannerGeo(): THREE.ExtrudeGeometry {
  if (_sharedBannerGeo) return _sharedBannerGeo;
  const w = 0.86;
  const h = 0.42;
  const s = new THREE.Shape();
  s.moveTo(0, h * 0.5);
  s.lineTo(w, h * 0.32);
  s.lineTo(w * 0.78, 0);
  s.lineTo(w, -h * 0.32);
  s.lineTo(0, -h * 0.5);
  s.closePath();
  _sharedBannerGeo = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false });
  return _sharedBannerGeo;
}

type DioramaMatKey =
  | 'sandstone'
  | 'sandstoneTrim'
  | 'shinglesBlue'
  | 'shinglesTerracotta'
  | 'cobble'
  | 'plaster'
  | 'timber'
  | 'windowFrame'
  | 'windowGlow'
  | 'dirtPath'
  | 'iron'
  | 'soil'
  | 'crop';

interface SharedDioramaMaterials {
  mats: Record<DioramaMatKey, THREE.MeshStandardMaterial>;
  wetList: Array<{ mat: THREE.MeshStandardMaterial; baseRough: number }>;
  sailMat: THREE.MeshStandardMaterial;
}

let _sharedDiorama: SharedDioramaMaterials | null = null;

function getSharedDioramaMaterials(): SharedDioramaMaterials {
  if (_sharedDiorama) return _sharedDiorama;
  const pbr = getBuildingPBRMaps(4);

  const sandstone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.sandstone.map,
    bumpMap: pbr.sandstone.bumpMap,
    bumpScale: 0.095,
    roughnessMap: pbr.sandstone.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
  });

  const sandstoneTrim = new THREE.MeshStandardMaterial({
    color: 0xebd9bc,
    map: pbr.sandstone.map,
    bumpMap: pbr.sandstone.bumpMap,
    bumpScale: 0.09,
    roughnessMap: pbr.sandstone.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });

  const shinglesBlue = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.shinglesBlue.map,
    bumpMap: pbr.shinglesBlue.bumpMap,
    bumpScale: 0.095,
    roughnessMap: pbr.shinglesBlue.roughnessMap,
    roughness: 0.58,
    metalness: 0.1,
  });

  const shinglesTerracotta = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.shinglesTerracotta.map,
    bumpMap: pbr.shinglesTerracotta.bumpMap,
    bumpScale: 0.095,
    roughnessMap: pbr.shinglesTerracotta.roughnessMap,
    roughness: 0.64,
    metalness: 0.06,
  });

  const cobble = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.cobble.map,
    bumpMap: pbr.cobble.bumpMap,
    bumpScale: 0.085,
    roughnessMap: pbr.cobble.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });

  const plaster = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.plaster.map,
    bumpMap: pbr.plaster.bumpMap,
    bumpScale: 0.045,
    roughnessMap: pbr.plaster.roughnessMap,
    roughness: 0.9,
    metalness: 0.02,
  });

  const timber = new THREE.MeshStandardMaterial({
    color: 0x5b3d26,
    map: pbr.wood.map,
    bumpMap: pbr.wood.bumpMap,
    bumpScale: 0.065,
    roughness: 0.86,
    metalness: 0.04,
  });

  const windowFrame = new THREE.MeshStandardMaterial({
    color: 0x1d2027,
    roughness: 0.72,
    metalness: 0.14,
  });

  const windowGlow = new THREE.MeshStandardMaterial({
    color: 0xffe29c,
    emissive: 0xffaa3a,
    emissiveIntensity: 0.9,
    roughness: 0.14,
    metalness: 0.18,
  });

  const dirtPath = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.dirtPath.map,
    bumpMap: pbr.dirtPath.bumpMap,
    bumpScale: 0.055,
    roughnessMap: pbr.dirtPath.roughnessMap,
    roughness: 0.95,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const iron = new THREE.MeshStandardMaterial({
    color: 0x383e48,
    roughness: 0.36,
    metalness: 0.86,
  });

  const soil = new THREE.MeshStandardMaterial({
    color: 0x5c4630,
    roughness: 0.96,
  });

  const crop = new THREE.MeshStandardMaterial({
    color: 0x9ac748,
    roughness: 0.86,
  });

  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf4ebd9,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });

  _sharedDiorama = {
    mats: {
      sandstone,
      sandstoneTrim,
      shinglesBlue,
      shinglesTerracotta,
      cobble,
      plaster,
      timber,
      windowFrame,
      windowGlow,
      dirtPath,
      iron,
      soil,
      crop,
    },
    wetList: [
      { mat: sandstone, baseRough: 0.86 },
      { mat: sandstoneTrim, baseRough: 0.88 },
      { mat: shinglesBlue, baseRough: 0.58 },
      { mat: shinglesTerracotta, baseRough: 0.64 },
      { mat: cobble, baseRough: 0.88 },
      { mat: plaster, baseRough: 0.9 },
      { mat: timber, baseRough: 0.86 },
    ],
    sailMat,
  };
  return _sharedDiorama;
}

const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();

class GeometryBatcher {
  private buckets = new Map<DioramaMatKey, THREE.BufferGeometry[]>();

  addGeo(
    key: DioramaMatKey,
    geo: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    disposeSource = true
  ): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    // Normalize attributes so mergeGeometries never fails on mismatched attributes
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }
    g.applyMatrix4(matrix);
    if (disposeSource) geo.dispose();

    let arr = this.buckets.get(key);
    if (!arr) {
      arr = [];
      this.buckets.set(key, arr);
    }
    arr.push(g);
  }

  addBox(
    key: DioramaMatKey,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    _tmpEuler.set(rx, ry, rz);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpPos.set(x, y, z);
    _tmpScale.set(1, 1, 1);
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    this.addGeo(key, new THREE.BoxGeometry(w, h, d), _tmpMat, true);
  }

  addCyl(
    key: DioramaMatKey,
    rTop: number,
    rBot: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    ry = 0
  ): void {
    _tmpEuler.set(0, ry, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpPos.set(x, y, z);
    _tmpScale.set(1, 1, 1);
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    this.addGeo(key, new THREE.CylinderGeometry(rTop, rBot, h, segs), _tmpMat, true);
  }

  addCone(
    key: DioramaMatKey,
    r: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    ry = 0
  ): void {
    _tmpEuler.set(0, ry, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpPos.set(x, y, z);
    _tmpScale.set(1, 1, 1);
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    this.addGeo(key, new THREE.ConeGeometry(r, h, segs), _tmpMat, true);
  }

  build(): Array<{ key: DioramaMatKey; geometry: THREE.BufferGeometry }> {
    const out: Array<{ key: DioramaMatKey; geometry: THREE.BufferGeometry }> = [];
    for (const [key, geos] of this.buckets) {
      if (geos.length === 0) continue;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (merged) {
        out.push({ key, geometry: merged });
      }
    }
    return out;
  }
}

/**
 * Adds a recessed dark window frame with glowing interior pane and projecting stone sill.
 * Local coordinates are rotated around (x, y, z) by rotY so +Z points outward from the wall.
 */
function addFramedWindow(
  b: GeometryBatcher,
  cx: number,
  cy: number,
  cz: number,
  rotY: number,
  w: number,
  h: number,
  hasStoneHeader = false
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const place = (lx: number, ly: number, lz: number, bw: number, bh: number, bd: number, key: DioramaMatKey) => {
    const wx = cx + lx * cos + lz * sin;
    const wz = cz - lx * sin + lz * cos;
    b.addBox(key, bw, bh, bd, wx, cy + ly, wz, 0, rotY, 0);
  };

  const frameDepth = 0.095;
  const jambW = 0.055;
  // Dark outer recessed surround (jambs + lintel + inner sill)
  place(-w * 0.5 - jambW * 0.25, 0, 0.02, jambW, h + 0.05, frameDepth, 'windowFrame');
  place(w * 0.5 + jambW * 0.25, 0, 0.02, jambW, h + 0.05, frameDepth, 'windowFrame');
  place(0, h * 0.5 + 0.025, 0.022, w + jambW * 1.6, 0.055, frameDepth + 0.01, 'windowFrame');
  place(0, -h * 0.5 - 0.015, 0.02, w + jambW * 1.2, 0.04, frameDepth, 'windowFrame');
  // Recessed glowing pane inset behind the frame edge
  place(0, 0, 0.002, Math.max(0.08, w - 0.04), Math.max(0.1, h - 0.04), 0.032, 'windowGlow');
  // Projecting dressed stone sill underneath
  place(0, -h * 0.5 - 0.055, 0.055, w + 0.16, 0.07, 0.16, 'sandstoneTrim');
  if (hasStoneHeader) {
    place(0, h * 0.5 + 0.075, 0.035, w + 0.14, 0.065, 0.13, 'sandstoneTrim');
  }
}

/**
 * Adds a chunky timber-and-plaster cottage with stone foundation skirt,
 * terracotta diamond-shingled gable roof, chimney, door, and recessed framed windows w/ stone sills.
 */
function addTimberPlasterCottage(
  b: GeometryBatcher,
  cx: number,
  cz: number,
  rotY: number,
  scale: number,
  roofKey: DioramaMatKey = 'shinglesTerracotta'
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const xf = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + (lx * cos + lz * sin) * scale,
    ly * scale,
    cz + (-lx * sin + lz * cos) * scale,
  ];
  const box = (
    key: DioramaMatKey,
    w: number,
    h: number,
    d: number,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    rz = 0
  ) => {
    const [wx, wy, wz] = xf(lx, ly, lz);
    b.addBox(key, w * scale, h * scale, d * scale, wx, wy, wz, rx, rotY, rz);
  };

  // Deep sandstone foundation skirt (-0.52 .. +0.22) so outer cottages never float on mild slopes
  box('sandstoneTrim', 1.56, 0.74, 1.32, 0, -0.15, 0);
  // Warm plaster cottage walls
  box('plaster', 1.42, 0.96, 1.18, 0, 0.70, 0);

  // Solid plaster triangular gable infill on front (+Z) & back (-Z)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.71, 0);
  gableShape.lineTo(0.71, 0);
  gableShape.lineTo(0, 0.72);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.16, bevelEnabled: false });
  gableGeo.translate(0, 0, -0.58);
  _tmpEuler.set(0, rotY, 0);
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpPos.set(cx, 1.17 * scale, cz);
  _tmpScale.setScalar(scale);
  _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
  b.addGeo('plaster', gableGeo, _tmpMat, true);

  // Chunky dark timber corner posts & mid-wall half-timbering beams
  for (const [bx, bz] of [[-0.69, -0.57], [0.69, -0.57], [-0.69, 0.57], [0.69, 0.57]]) {
    box('timber', 0.11, 1.0, 0.11, bx, 0.70, bz);
  }
  box('timber', 1.48, 0.09, 1.24, 0, 1.16, 0);
  box('timber', 1.46, 0.08, 0.08, 0, 0.68, 0.58);
  box('timber', 1.46, 0.08, 0.08, 0, 0.68, -0.58);
  box('timber', 0.08, 0.08, 1.22, -0.70, 0.68, 0);
  box('timber', 0.08, 0.08, 1.22, 0.70, 0.68, 0);

  // Terracotta diamond-shingled pitched roof slabs (with proper box UVs for crisp tile pattern)
  const slopeAngle = 0.78;
  box(roofKey, 1.22, 0.11, 1.48, -0.42, 1.54, 0, 0, slopeAngle);
  box(roofKey, 1.22, 0.11, 1.48, 0.42, 1.54, 0, 0, -slopeAngle);
  // Timber ridge beam along roof peak
  box('timber', 0.12, 0.12, 1.54, 0, 1.94, 0);

  // Dressed stone chimney
  box('sandstoneTrim', 0.24, 0.76, 0.24, 0.42, 1.72, -0.26);
  box('sandstone', 0.28, 0.1, 0.28, 0.42, 2.11, -0.26);

  // Timber front door & stone threshold
  box('timber', 0.30, 0.56, 0.08, -0.24, 0.50, 0.60);
  box('sandstoneTrim', 0.42, 0.08, 0.22, -0.24, 0.23, 0.68);

  // Recessed dark window frames with stone sills on front, back, and sides
  const addCottageWin = (lx: number, ly: number, lz: number, localRotY: number) => {
    const [wx, wy, wz] = xf(lx, ly, lz);
    addFramedWindow(b, wx, wy, wz, rotY + localRotY, 0.26 * scale, 0.26 * scale, false);
  };
  addCottageWin(0.30, 0.76, 0.59, 0);
  addCottageWin(0.0, 0.76, -0.59, Math.PI);
  addCottageWin(-0.71, 0.76, 0.0, -Math.PI / 2);
  addCottageWin(0.71, 0.76, 0.0, Math.PI / 2);
}

/**
 * Adds a grounded radial dirt path connecting (x0, z0) to (x1, z1).
 */
function addRadialDirtPath(
  b: GeometryBatcher,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  width: number
): void {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) + 0.28;
  const angle = Math.atan2(dx, dz);
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;
  // Deep grounded earth bed (-0.68 .. +0.04) so radial paths never hang as planks on slopes
  b.addBox('dirtPath', width, 0.72, len, mx, -0.32, mz, 0, angle, 0);
  b.addCyl('dirtPath', width * 0.54, width * 0.62, 0.72, 10, x1, -0.32, z1);
}

type ArchetypeKind = 'castle' | 'city' | 'village';
const _archetypeCache: Partial<Record<ArchetypeKind, Array<{ key: DioramaMatKey; geometry: THREE.BufferGeometry }>>> = {};

function getMergedArchetype(kind: ArchetypeKind): Array<{ key: DioramaMatKey; geometry: THREE.BufferGeometry }> {
  const existing = _archetypeCache[kind];
  if (existing) return existing;

  const b = new GeometryBatcher();

  if (kind === 'castle') {
    const cy = 0.14; // Raise courtyard slightly so terrain slopes never poke through paving
    // 1) Flat cobblestone courtyard (#8d99ae) + deep dressed sandstone foundation skirt underneath
    b.addBox('sandstoneTrim', 4.32, 1.18, 4.32, 0, -0.22, 0);
    b.addBox('cobble', 3.92, 1.20, 3.92, 0, -0.18, 0);

    // 2) Central dressed sandstone Keep (#d8c39e) + corner buttresses + battlements + #1d70b8 blue diamond-shingled roof
    b.addBox('sandstone', 1.88, 3.10, 1.88, 0, 1.83 + cy, -0.22);
    for (const [bx, bz] of [[-0.92, -1.14], [0.92, -1.14], [-0.92, 0.70], [0.92, 0.70]]) {
      b.addBox('sandstoneTrim', 0.34, 2.75, 0.34, bx, 1.65 + cy, bz);
    }
    // Keep top parapet ledge & merlons
    b.addBox('sandstoneTrim', 2.08, 0.22, 2.08, 0, 3.38 + cy, -0.22);
    for (let i = -1; i <= 1; i++) {
      b.addBox('sandstoneTrim', 0.28, 0.22, 0.22, i * 0.66, 3.59 + cy, 0.76);
      b.addBox('sandstoneTrim', 0.28, 0.22, 0.22, i * 0.66, 3.59 + cy, -1.20);
      b.addBox('sandstoneTrim', 0.22, 0.22, 0.28, -0.98, 3.59 + cy, -0.22 + i * 0.66);
      b.addBox('sandstoneTrim', 0.22, 0.22, 0.28, 0.98, 3.59 + cy, -0.22 + i * 0.66);
    }
    // Royal blue (#1d70b8) diamond-shingled pyramidal keep roof
    b.addCone('shinglesBlue', 1.54, 1.58, 4, 0, 4.24 + cy, -0.22, Math.PI / 4);
    b.addCyl('iron', 0.032, 0.044, 1.32, 6, 0, 5.45 + cy, -0.22);

    // Flanking cylindrical sandstone keep turret + conical blue shingled spire
    b.addCyl('sandstone', 0.44, 0.50, 2.86, 10, 1.16, 1.71 + cy, -0.76);
    b.addCyl('sandstoneTrim', 0.54, 0.44, 0.2, 10, 1.16, 3.10 + cy, -0.76);
    b.addCone('shinglesBlue', 0.62, 1.08, 10, 1.16, 3.72 + cy, -0.76);

    // Recessed dark-framed keep windows with projecting stone sills (2 tiers on all 4 faces)
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const wx = Math.sin(a) * 0.95;
      const wz = -0.22 + Math.cos(a) * 0.95;
      addFramedWindow(b, wx, 2.66 + cy, wz, a, 0.28, 0.46, true);
      addFramedWindow(b, wx, 1.62 + cy, wz, a, 0.24, 0.36, true);
    }

    // 3) Connected crenellated curtain walls around courtyard
    const addCurtainWall = (x: number, z: number, rotY: number, isSouthGate: boolean) => {
      const sin = Math.sin(rotY);
      const cos = Math.cos(rotY);
      b.addBox('sandstone', 3.76, 1.42, 0.42, x, 0.98 + cy, z, 0, rotY, 0);
      b.addBox('sandstoneTrim', 3.72, 0.14, 0.50, x, 1.68 + cy, z, 0, rotY, 0);
      for (let i = -4; i <= 4; i++) {
        if (isSouthGate && Math.abs(i) <= 1) continue;
        const lx = i * 0.42;
        b.addBox('sandstoneTrim', 0.26, 0.26, 0.46, x + lx * cos, 1.86 + cy, z - lx * sin, 0, rotY, 0);
      }
    };
    addCurtainWall(0, 1.90, 0, true);
    addCurtainWall(0, -1.90, 0, false);
    addCurtainWall(1.90, 0, Math.PI / 2, false);
    addCurtainWall(-1.90, 0, Math.PI / 2, false);

    // Arched Gatehouse on south wall (+Z) with blue shingled roof, double timber gates & twin iron braziers
    b.addBox('sandstone', 1.42, 1.86, 0.80, 0, 1.18 + cy, 1.92);
    b.addBox('sandstoneTrim', 1.54, 0.16, 0.92, 0, 2.08 + cy, 1.92);
    b.addCone('shinglesBlue', 0.96, 0.92, 4, 0, 2.60 + cy, 1.92, Math.PI / 4);
    b.addBox('timber', 0.68, 0.96, 0.84, 0, 0.76 + cy, 1.92);
    addFramedWindow(b, 0, 1.62 + cy, 2.33, 0, 0.26, 0.34, true);
    for (const gx of [-0.92, 0.92]) {
      b.addCyl('iron', 0.11, 0.07, 0.26, 6, gx, 1.18 + cy, 2.36);
      b.addBox('windowGlow', 0.14, 0.16, 0.14, gx, 1.36 + cy, 2.36, 0, Math.PI / 4, 0);
    }

    // 4) 4 Corner Watchtowers with corbel rings, recessed windows w/ sills, and conical #1d70b8 blue shingled roofs
    const towerCoords: Array<[number, number, number]> = [
      [-1.94, -1.94, -Math.PI * 0.75],
      [1.94, -1.94, Math.PI * 0.75],
      [-1.94, 1.94, -Math.PI * 0.25],
      [1.94, 1.94, Math.PI * 0.25],
    ];
    for (const [tx, tz, outYaw] of towerCoords) {
      b.addCyl('sandstone', 0.48, 0.56, 2.68, 10, tx, 1.48 + cy, tz);
      b.addCyl('sandstoneTrim', 0.60, 0.48, 0.22, 10, tx, 2.78 + cy, tz);
      b.addCone('shinglesBlue', 0.69, 1.14, 10, tx, 3.44 + cy, tz);
      const wx = tx + Math.sin(outYaw) * 0.49;
      const wz = tz + Math.cos(outYaw) * 0.49;
      addFramedWindow(b, wx, 2.02 + cy, wz, outYaw, 0.18, 0.34, false);
    }

    // 5) Compact radial dirt paths & 6 tightly clustered outer timber-and-plaster cottages (#e76f51 terracotta roofs)
    b.addBox('cobble', 1.28, 0.85, 0.85, 0, -0.16, 2.35);
    const outerPaths: Array<[number, number, number, number, number]> = [
      [0, 2.45, 0, 3.65, 0.72],
      [-0.2, 2.65, -2.15, 2.75, 0.54],
      [0.2, 2.65, 2.15, 2.70, 0.54],
      [-2.10, 0.25, -3.10, 0.35, 0.50],
      [2.10, 0.05, 3.10, -0.05, 0.50],
      [-1.85, -2.0, -2.25, -2.95, 0.48],
      [1.85, -2.0, 2.25, -2.90, 0.48],
    ];
    for (const [x0, z0, x1, z1, pw] of outerPaths) {
      addRadialDirtPath(b, x0, z0, x1, z1, pw);
    }

    // 6 clustered outer timber-and-plaster cottages nestled closely around the outer walls
    const castleCottages: Array<[number, number, number, number]> = [
      [-2.15, 3.05, 0.48, 0.76],
      [2.18, 3.02, -0.45, 0.75],
      [-3.18, 0.42, 1.48, 0.74],
      [3.18, -0.05, -1.52, 0.74],
      [-2.18, -3.02, 2.55, 0.72],
      [2.24, -2.96, -2.48, 0.73],
    ];
    for (const [cx, cz, rot, sc] of castleCottages) {
      addTimberPlasterCottage(b, cx, cz, rot, sc, 'shinglesTerracotta');
    }
  } else if (kind === 'city') {
    const cy = 0.14;
    // 1) Grand flat cobblestone courtyard (#8d99ae) + deep dressed sandstone outer foundation plinth
    b.addBox('sandstoneTrim', 5.05, 1.18, 5.05, 0, -0.22, 0);
    b.addBox('cobble', 4.66, 1.20, 4.66, 0, -0.17, 0);

    // 2) Central Sandstone Keep (#d8c39e) + Royal Blue (#1d70b8) diamond-shingled roof & banner
    b.addBox('sandstone', 1.78, 2.92, 1.78, 0, 1.72 + cy, -0.52);
    for (const [bx, bz] of [[-0.86, -1.38], [0.86, -1.38], [-0.86, 0.34], [0.86, 0.34]]) {
      b.addBox('sandstoneTrim', 0.30, 2.58, 0.30, bx, 1.56 + cy, bz);
    }
    b.addBox('sandstoneTrim', 1.96, 0.20, 1.96, 0, 3.16 + cy, -0.52);
    b.addCone('shinglesBlue', 1.46, 1.48, 4, 0, 3.98 + cy, -0.52, Math.PI / 4);
    b.addCyl('iron', 0.032, 0.044, 1.25, 6, 0, 5.15 + cy, -0.52);
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      addFramedWindow(b, Math.sin(a) * 0.90, 2.42 + cy, -0.52 + Math.cos(a) * 0.90, a, 0.26, 0.42, true);
      addFramedWindow(b, Math.sin(a) * 0.90, 1.44 + cy, -0.52 + Math.cos(a) * 0.90, a, 0.24, 0.34, true);
    }

    // Inner courtyard Guildhall & Townhouses flanking the main keep
    addTimberPlasterCottage(b, -1.35, 0.95, 0.24, 0.72, 'shinglesTerracotta');
    addTimberPlasterCottage(b, 1.35, 0.92, -0.22, 0.74, 'shinglesTerracotta');

    // 3) Connected crenellated curtain walls + South Gatehouse
    const addCityWall = (x: number, z: number, rotY: number, isGate: boolean) => {
      const sin = Math.sin(rotY);
      const cos = Math.cos(rotY);
      b.addBox('sandstone', 4.46, 1.28, 0.38, x, 0.90 + cy, z, 0, rotY, 0);
      b.addBox('sandstoneTrim', 4.42, 0.14, 0.46, x, 1.54 + cy, z, 0, rotY, 0);
      for (let i = -5; i <= 5; i++) {
        if (isGate && Math.abs(i) <= 1) continue;
        const lx = i * 0.40;
        b.addBox('sandstoneTrim', 0.24, 0.24, 0.42, x + lx * cos, 1.71 + cy, z - lx * sin, 0, rotY, 0);
      }
    };
    addCityWall(0, 2.28, 0, true);
    addCityWall(0, -2.28, 0, false);
    addCityWall(2.28, 0, Math.PI / 2, false);
    addCityWall(-2.28, 0, Math.PI / 2, false);

    // City Gatehouse
    b.addBox('sandstone', 1.34, 1.68, 0.74, 0, 1.08 + cy, 2.28);
    b.addCone('shinglesBlue', 0.88, 0.84, 4, 0, 2.34 + cy, 2.28, Math.PI / 4);
    b.addBox('timber', 0.68, 0.92, 0.78, 0, 0.72 + cy, 2.28);
    addFramedWindow(b, 0, 1.48 + cy, 2.66, 0, 0.24, 0.30, true);

    // 4 Corner Watchtowers with conical #1d70b8 blue diamond-shingled roofs
    const cityTowers: Array<[number, number, number]> = [
      [-2.32, -2.32, -Math.PI * 0.75],
      [2.32, -2.32, Math.PI * 0.75],
      [-2.32, 2.32, -Math.PI * 0.25],
      [2.32, 2.32, Math.PI * 0.25],
    ];
    for (const [tx, tz, outYaw] of cityTowers) {
      b.addCyl('sandstone', 0.45, 0.52, 2.35, 10, tx, 1.34 + cy, tz);
      b.addCyl('sandstoneTrim', 0.56, 0.45, 0.20, 10, tx, 2.48 + cy, tz);
      b.addCone('shinglesBlue', 0.66, 1.04, 10, tx, 3.08 + cy, tz);
      addFramedWindow(b, tx + Math.sin(outYaw) * 0.46, 1.82 + cy, tz + Math.cos(outYaw) * 0.46, outYaw, 0.18, 0.32, false);
    }

    // 4) Compact radial dirt paths & 7 clustered outer timber-and-plaster cottages (#e76f51 terracotta roofs)
    b.addBox('cobble', 1.32, 0.85, 0.85, 0, -0.15, 2.75);
    const cityPaths: Array<[number, number, number, number, number]> = [
      [0, 2.85, 0, 3.85, 0.74],
      [-0.25, 2.95, -2.35, 3.25, 0.54],
      [0.25, 2.95, 2.38, 3.20, 0.54],
      [-2.42, 0.3, -3.45, 0.65, 0.52],
      [2.42, 0.2, 3.45, 0.55, 0.52],
      [-2.35, -1.25, -3.28, -1.45, 0.50],
      [2.35, -1.25, 3.28, -1.40, 0.50],
      [0, -2.42, 0.05, -3.45, 0.50],
    ];
    for (const [x0, z0, x1, z1, pw] of cityPaths) {
      addRadialDirtPath(b, x0, z0, x1, z1, pw);
    }

    const cityOuterCottages: Array<[number, number, number, number]> = [
      [-2.38, 3.38, 0.52, 0.76],
      [2.42, 3.32, -0.48, 0.75],
      [-3.52, 0.82, 1.35, 0.74],
      [3.52, 0.72, -1.42, 0.74],
      [-3.32, -1.52, 1.95, 0.72],
      [3.35, -1.45, -1.92, 0.73],
      [0.05, -3.48, 3.12, 0.75],
    ];
    for (const [cx, cz, rot, sc] of cityOuterCottages) {
      addTimberPlasterCottage(b, cx, cz, rot, sc, 'shinglesTerracotta');
    }
  } else {
    // 'village': dense town hub with central cobblestone square (#8d99ae), radial dirt paths, 5 timber-and-plaster cottages (#e76f51 roofs), windmill & crops
    b.addBox('sandstoneTrim', 2.34, 0.52, 2.34, 0, -0.06, 0);
    b.addBox('cobble', 2.02, 0.54, 2.02, 0, -0.03, 0);

    // Central stone well
    b.addCyl('sandstoneTrim', 0.36, 0.40, 0.46, 10, 0, 0.45, 0.15);
    b.addBox('timber', 0.08, 0.62, 0.08, -0.28, 0.85, 0.15);
    b.addBox('timber', 0.08, 0.62, 0.08, 0.28, 0.85, 0.15);
    b.addCone('shinglesTerracotta', 0.44, 0.36, 4, 0, 1.24, 0.15, Math.PI / 4);

    // Radial dirt paths radiating from central cobblestone square
    const vPaths: Array<[number, number, number, number, number]> = [
      [0, 0.95, 0, 3.35, 0.64],
      [-0.75, 0.45, -2.55, 1.45, 0.52],
      [0.75, 0.45, 2.48, 1.55, 0.52],
      [-0.65, -0.75, -1.85, -2.35, 0.5],
      [0.65, -0.75, 2.05, -2.15, 0.5],
    ];
    for (const [x0, z0, x1, z1, pw] of vPaths) {
      addRadialDirtPath(b, x0, z0, x1, z1, pw);
    }

    // 5 Clustered timber-and-plaster cottages with #e76f51 terracotta diamond-shingled roofs
    addTimberPlasterCottage(b, 0.12, -1.72, 0.06, 0.96, 'shinglesTerracotta');
    addTimberPlasterCottage(b, -2.25, 1.15, 0.92, 0.80, 'shinglesTerracotta');
    addTimberPlasterCottage(b, 2.18, 1.22, -0.88, 0.82, 'shinglesTerracotta');
    addTimberPlasterCottage(b, 1.98, -1.78, -2.35, 0.76, 'shinglesTerracotta');
    addTimberPlasterCottage(b, -1.55, 2.45, 0.42, 0.72, 'shinglesTerracotta');

    // Stone & timber windmill shaft + terracotta conical cap (sails remain animated child group)
    b.addCyl('sandstone', 0.54, 0.70, 2.25, 10, -1.95, 1.05, -1.65);
    b.addCyl('sandstoneTrim', 0.64, 0.54, 0.18, 10, -1.95, 2.16, -1.65);
    b.addCone('shinglesTerracotta', 0.72, 0.80, 10, -1.95, 2.64, -1.65);

    // Golden crop plot
    b.addBox('soil', 1.68, 0.22, 1.28, 1.72, -0.04, 2.65);
    for (let r = -2; r <= 2; r++) {
      b.addBox('crop', 1.44, 0.16, 0.12, 1.72, 0.13, 2.65 + r * 0.24);
    }

    // Village lantern post & glowing lamp
    b.addCyl('timber', 0.05, 0.07, 1.38, 6, 0.65, 0.88, 1.22);
    b.addBox('windowFrame', 0.22, 0.06, 0.22, 0.65, 1.72, 1.22);
    b.addBox('windowGlow', 0.16, 0.20, 0.16, 0.65, 1.58, 1.22);
  }

  const built = b.build();
  _archetypeCache[kind] = built;
  return built;
}

export function buildBuildingRig(
  buildingId: string,
  entityId: number,
  borderColorHex: string
): BuildingVisualRig {
  const def = BUILDINGS_MAP[buildingId] ?? BUILDINGS_MAP.village;
  const pbr = getBuildingPBRMaps(4);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  let spinner: THREE.Object3D | undefined;
  let windmill: THREE.Object3D | undefined;
  let ring: THREE.Object3D | undefined;
  let banner: THREE.Object3D | undefined;

  const windowMats: THREE.MeshStandardMaterial[] = [];
  const materials: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];
  const haloMats: THREE.SpriteMaterial[] = [];
  const wetMats: Array<{ mat: THREE.MeshStandardMaterial; baseRough: number }> = [];
  const detailMats: THREE.Material[] = [];

  if (def.shape === 'castle' || def.shape === 'city' || def.shape === 'village') {
    // Stylized diorama towns reusing shared procedural CanvasTexture materials & cached merged geometry
    const shared = getSharedDioramaMaterials();
    const archetype = getMergedArchetype(def.shape);
    for (const part of archetype) {
      const mesh = new THREE.Mesh(part.geometry, shared.mats[part.key]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      body.add(mesh);
    }

    // Shared windowGlow & wet materials (NEVER added to detailMats so disposeBuildingRig never disposes shared mats!)
    windowMats.push(shared.mats.windowGlow);
    for (const w of shared.wetList) wetMats.push(w);

    const matBanner = new THREE.MeshStandardMaterial({
      color: new THREE.Color(borderColorHex),
      roughness: 0.78,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    detailMats.push(matBanner);

    if (def.shape === 'castle' || def.shape === 'city') {
      const flagGrp = new THREE.Group();
      if (def.shape === 'castle') {
        flagGrp.position.set(0.02, 6.02, -0.22);
        // Subtle brazier torchlight halos by castle gatehouse
        addGlowHalo(body, 0xff9a3c, -0.92, 1.52, 2.36, 1.05, 0.52, haloMats);
        addGlowHalo(body, 0xff9a3c, 0.92, 1.52, 2.36, 1.05, 0.52, haloMats);
      } else {
        flagGrp.position.set(0.02, 5.70, -0.52);
      }
      const flagMesh = new THREE.Mesh(getBannerGeo(), matBanner);
      flagMesh.castShadow = true;
      flagGrp.add(flagMesh);
      body.add(flagGrp);
      banner = flagGrp;
    } else {
      // Animated windmill sails + lantern glow halo in village
      const sailsGrp = new THREE.Group();
      sailsGrp.position.set(-1.95, 1.92, -1.04);
      for (let s = 0; s < 4; s++) {
        const arm = new THREE.Group();
        arm.rotation.z = (s * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.28, 0.06), shared.mats.timber);
        spar.position.y = 0.64;
        spar.castShadow = true;
        arm.add(spar);
        const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.92, 0.03), shared.sailMat);
        canvas.position.set(0.17, 0.78, 0.02);
        canvas.castShadow = true;
        arm.add(canvas);
        sailsGrp.add(arm);
      }
      body.add(sailsGrp);
      windmill = sailsGrp;
      addGlowHalo(body, 0xffc66e, 0.65, 1.58, 1.22, 1.25, 0.42, haloMats);
    }
  } else if (def.shape === 'magic_tower') {
    const primary = new THREE.Color(def.colors.primary);
    const secondary = new THREE.Color(def.colors.secondary);
    const accent = new THREE.Color(def.colors.accent);

    const matPrimary = new THREE.MeshStandardMaterial({
      color: primary,
      map: pbr.stone.map,
      bumpMap: pbr.stone.bumpMap,
      bumpScale: 0.09,
      roughnessMap: pbr.stone.roughnessMap,
      roughness: 0.44,
      metalness: 0.35,
    });
    const matSecondary = new THREE.MeshStandardMaterial({
      color: secondary,
      map: pbr.roofTile.map,
      bumpMap: pbr.roofTile.bumpMap,
      bumpScale: 0.1,
      roughnessMap: pbr.roofTile.roughnessMap,
      roughness: 0.82,
      metalness: 0.1,
    });
    const matAccent = new THREE.MeshStandardMaterial({
      color: accent,
      roughness: 0.14,
      metalness: 0.6,
      emissive: accent,
      emissiveIntensity: 2.1,
    });
    materials.push(matPrimary, matSecondary, matAccent);
    baseColors.push(matPrimary.color.clone(), matSecondary.color.clone(), matAccent.color.clone());
    wetMats.push({ mat: matPrimary, baseRough: 0.44 }, { mat: matSecondary, baseRough: 0.82 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.82, 0.42, 8), matSecondary);
    plinth.position.y = 0.21;
    body.add(plinth);
    const step = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.36, 8), matPrimary);
    step.position.y = 0.58;
    body.add(step);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 1.06, 4.3, 8), matPrimary);
    shaft.position.y = 2.7;
    body.add(shaft);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.65), matSecondary);
      fin.position.set(Math.cos(a) * 0.92, 1.95, Math.sin(a) * 0.92);
      fin.rotation.y = -a + Math.PI / 2;
      body.add(fin);

      const lancet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.08), matAccent);
      lancet.position.set(Math.cos(a + Math.PI / 4) * 0.84, 2.2, Math.sin(a + Math.PI / 4) * 0.84);
      lancet.rotation.y = -(a + Math.PI / 4) + Math.PI / 2;
      body.add(lancet);
    }

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 16), matSecondary);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 4.65;
    body.add(crown);

    const crystalGrp = new THREE.Group();
    crystalGrp.position.y = 5.75;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), matAccent);
    crystal.scale.set(0.75, 1.5, 0.75);
    crystalGrp.add(crystal);
    for (let s = 0; s < 3; s++) {
      const sa = (s / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), matAccent);
      shard.scale.set(0.6, 1.6, 0.6);
      shard.position.set(Math.cos(sa) * 0.98, Math.sin(sa * 2) * 0.18, Math.sin(sa) * 0.98);
      crystalGrp.add(shard);
    }
    addGlowHalo(crystalGrp, accent, 0, 0, 0, 4.2, 0.72, haloMats);
    body.add(crystalGrp);
    spinner = crystalGrp;

    const arcaneRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.055, 8, 28), matAccent);
    arcaneRing.rotation.x = Math.PI / 2.35;
    arcaneRing.position.y = 5.75;
    body.add(arcaneRing);
    ring = arcaneRing;
  } else {
    const primary = new THREE.Color(def.colors.primary);
    const secondary = new THREE.Color(def.colors.secondary);
    const accent = new THREE.Color(def.colors.accent);

    const matPrimary = new THREE.MeshStandardMaterial({
      color: primary,
      map: pbr.hull.map,
      bumpMap: pbr.hull.bumpMap,
      bumpScale: 0.04,
      roughnessMap: pbr.hull.roughnessMap,
      roughness: 0.28,
      metalness: 0.86,
    });
    const matSecondary = new THREE.MeshStandardMaterial({
      color: secondary,
      map: pbr.hull.map,
      bumpMap: pbr.hull.bumpMap,
      bumpScale: 0.045,
      roughnessMap: pbr.hull.roughnessMap,
      roughness: 0.42,
      metalness: 0.72,
    });
    const matAccent = new THREE.MeshStandardMaterial({
      color: accent,
      roughness: 0.14,
      metalness: 0.6,
      emissive: accent,
      emissiveIntensity: 1.75,
    });
    const matIron = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.36, metalness: 0.88 });
    const matGlass = new THREE.MeshPhysicalMaterial({
      color: 0x62f2ff,
      emissive: 0x0b5266,
      emissiveIntensity: 0.65,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    detailMats.push(matIron, matGlass);
    materials.push(matPrimary, matSecondary, matAccent);
    baseColors.push(matPrimary.color.clone(), matSecondary.color.clone(), matAccent.color.clone());
    wetMats.push({ mat: matPrimary, baseRough: 0.28 }, { mat: matSecondary, baseRough: 0.42 });

    const hullPts = [
      new THREE.Vector2(0.01, -2.5),
      new THREE.Vector2(0.62, -2.2),
      new THREE.Vector2(0.92, -1.2),
      new THREE.Vector2(0.96, 0.4),
      new THREE.Vector2(0.76, 1.8),
      new THREE.Vector2(0.42, 3.0),
      new THREE.Vector2(0.08, 3.65),
    ];
    const hullGeo = new THREE.LatheGeometry(hullPts, 16);
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, matPrimary);
    hull.scale.set(1.06, 0.78, 1.0);
    hull.position.y = 1.65;
    body.add(hull);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), matGlass);
    canopy.scale.set(0.84, 0.62, 1.65);
    canopy.position.set(0, 2.12, 1.15);
    body.add(canopy);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 6, 16, Math.PI), matIron);
    frame.position.set(0, 2.02, 1.15);
    body.add(frame);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 1.1);
    wingShape.lineTo(3.15, -1.4);
    wingShape.lineTo(3.15, -2.05);
    wingShape.lineTo(0, -1.65);
    wingShape.closePath();
    const wGeoR = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 1,
    });
    wGeoR.rotateX(Math.PI / 2);
    const wR = new THREE.Mesh(wGeoR, matSecondary);
    wR.position.set(0.4, 1.56, 0.45);
    body.add(wR);
    const wL = wR.clone();
    wL.scale.x = -1;
    wL.position.x = -0.4;
    body.add(wL);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(1.25, 0);
    finShape.lineTo(0.25, 1.35);
    finShape.lineTo(-0.35, 1.35);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    finGeo.translate(0, 0, -0.04);
    finGeo.rotateY(Math.PI / 2);
    const fin = new THREE.Mesh(finGeo, matSecondary);
    fin.position.set(0, 2.1, -1.35);
    body.add(fin);

    for (const sx of [-2.45, 2.45]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.45, 12), matPrimary);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(sx, 1.48, -0.5);
      body.add(pod);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 14), matIron);
      collar.position.set(sx, 1.48, -1.72);
      body.add(collar);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), matAccent);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(sx, 1.48, -1.75);
      body.add(glow);
      addGlowHalo(body, accent, sx, 1.48, -1.9, 2.4, 0.65, haloMats);
    }

    const cGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 12), matAccent);
    cGlow.rotation.x = Math.PI / 2;
    cGlow.position.set(0, 1.65, -2.5);
    body.add(cGlow);
    addGlowHalo(body, accent, 0, 1.65, -2.65, 2.8, 0.68, haloMats);

    for (const [lx, lz] of [[-1.35, 1.05], [1.35, 1.05], [-1.35, -1.15], [1.35, -1.15]]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.5, 8), matIron);
      strut.position.set(lx, 0.78, lz);
      body.add(strut);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.1, 8), matSecondary);
      pad.position.set(lx, 0.05, lz);
      body.add(pad);
    }
  }

  (body.userData as { detailMats?: THREE.Material[] }).detailMats = detailMats;

  body.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  body.scale.setScalar(def.scale);

  // Subtle Kingdom territory border ring
  const borderMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(borderColorHex),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const borderRing = new THREE.Mesh(_borderGeo, borderMat);
  borderRing.scale.setScalar(def.radius * 2.2);
  borderRing.position.y = 0.08;
  root.add(borderRing);

  const hitProxy = new THREE.Mesh(_proxyGeo, _proxyMat);
  hitProxy.scale.setScalar(def.radius * 0.88);
  hitProxy.position.y = 1.8;
  hitProxy.userData.buildingEntityId = entityId;
  root.add(hitProxy);

  return {
    root,
    body,
    hitProxy,
    spinner,
    windmill,
    ring,
    banner,
    windowMats,
    materials,
    baseColors,
    borderRing,
    wetMats,
    haloMats,
  };
}

export function disposeBuildingRig(rig: BuildingVisualRig): void {
  const shared = _sharedDiorama;
  rig.materials.forEach((m) => m.dispose());
  rig.windowMats.forEach((m) => {
    if (!shared || m !== shared.mats.windowGlow) m.dispose();
  });
  rig.haloMats.forEach((m) => m.dispose());
  const detailMats = (rig.body.userData as { detailMats?: THREE.Material[] }).detailMats;
  if (detailMats) detailMats.forEach((m) => m.dispose());
  (rig.borderRing.material as THREE.Material).dispose();
}
