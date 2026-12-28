import * as THREE from 'three';
import { SPECIES_MAP, SpeciesId } from './data';
import { getCreatureSurfaceMaps } from './textures';

export interface CreatureVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  shadow: THREE.Mesh;
  hitProxy: THREE.Mesh;
  head?: THREE.Object3D;
  tail?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  leftWingTip?: THREE.Object3D;
  rightWingTip?: THREE.Object3D;
  backLeftLeg?: THREE.Object3D;
  backRightLeg?: THREE.Object3D;
  ring?: THREE.Object3D;
  mouthSocket?: THREE.Object3D;
  lowerJaw?: THREE.Object3D;
  jawEmissiveMat?: THREE.MeshStandardMaterial;
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  flying: boolean;
}

const _sharedShadowGeo = new THREE.CircleGeometry(0.98, 18);
_sharedShadowGeo.rotateX(-Math.PI / 2);

const _sharedProxyGeo = new THREE.SphereGeometry(1, 8, 8);
const _sharedProxyMat = new THREE.MeshBasicMaterial({ visible: false });

// Helper to create tapered smooth organic shapes via LatheGeometry
function makeLathe(pts: Array<[number, number]>, segs = 12): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y)),
    segs
  );
}

// Helper to create tapered smooth watertight organic tubes along a curve (necks, tails, horns, antlers)
function makeTaperedTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegs: number,
  radialSegs: number,
  rStart: number,
  rEnd: number,
  scaleX = 1.0,
  midBulge = 0.0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);
    const r = Math.max(0.004, THREE.MathUtils.lerp(rStart, rEnd, t) + Math.sin(t * Math.PI) * midBulge);

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const vx = p.x + r * (cos * n.x + sin * b.x) * scaleX;
      const vy = p.y + r * (cos * n.y + sin * b.y);
      const vz = p.z + r * (cos * n.z + sin * b.z);
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegs);
    }
  }

  const row = radialSegs + 1;
  // Auto-verify triangle winding faces outward regardless of curve tangent direction
  const pA = new THREE.Vector3().fromArray(positions, 0);
  const pB = new THREE.Vector3().fromArray(positions, row * 3);
  const pD = new THREE.Vector3().fromArray(positions, 3);
  const testN = new THREE.Vector3().crossVectors(pB.sub(pA), pD.sub(pA));
  const outward = new THREE.Vector3().fromArray(positions, 0).sub(curve.getPointAt(0));
  const flipWinding = testN.dot(outward) < 0;

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * row + j;
      const bIdx = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      if (flipWinding) {
        indices.push(a, d, bIdx);
        indices.push(bIdx, d, c);
      } else {
        indices.push(a, bIdx, d);
        indices.push(bIdx, c, d);
      }
    }
  }

  // Watertight fan caps at both ends (inverted relative to wall winding check so caps always face outward)
  const startCenterIdx = positions.length / 3;
  const c0 = curve.getPointAt(0);
  positions.push(c0.x, c0.y, c0.z);
  uvs.push(0, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    if (flipWinding) indices.push(startCenterIdx, j + 1, j);
    else indices.push(startCenterIdx, j, j + 1);
  }

  const endCenterIdx = positions.length / 3;
  const c1 = curve.getPointAt(1);
  positions.push(c1.x, c1.y, c1.z);
  uvs.push(1, 0.5);
  const lastRow = tubularSegs * row;
  for (let j = 0; j < radialSegs; j++) {
    if (flipWinding) indices.push(endCenterIdx, lastRow + j, lastRow + j + 1);
    else indices.push(endCenterIdx, lastRow + j + 1, lastRow + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper to build a curved scalloped bat-like dragon wing membrane + bone finger spars
// Note: rotateX(+Math.PI / 2) maps shape +Y -> +Z (forward leading edge) and shape -Y -> -Z (trailing scallops)
function buildDragonWingHalf(
  side: -1 | 1,
  matScale: THREE.MeshStandardMaterial,
  matMembrane: THREE.MeshStandardMaterial,
  matBone: THREE.MeshStandardMaterial
): { inner: THREE.Group; outer: THREE.Group } {
  const inner = new THREE.Group();
  inner.position.set(side * 0.28, 0.88, 0.34);

  // Wing shoulder muscle & wrist elbow joint spheres for seamless anatomy
  const shoulderMus = new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 8), matScale);
  shoulderMus.scale.set(1.15, 0.9, 1.25);
  inner.add(shoulderMus);

  // Inner muscular arm bone sweeping outward, up, and slightly forward
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.68, 0.22, 0.2),
    new THREE.Vector3(side * 1.34, 0.36, 0.34),
  ]);
  inner.add(new THREE.Mesh(makeTaperedTube(armCurve, 9, 8, 0.115, 0.072), matScale));

  const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 7), matScale);
  wristJoint.position.set(side * 1.34, 0.36, 0.34);
  inner.add(wristJoint);

  // Inner wing membrane between torso and wrist — leading edge hugs arm bone (+Z), scallops trail backward (-Z)
  const innerShape = new THREE.Shape();
  innerShape.moveTo(0, 0.04);
  innerShape.lineTo(side * 1.34, 0.34);
  innerShape.quadraticCurveTo(side * 1.06, -0.32, side * 1.34, -0.92);
  innerShape.quadraticCurveTo(side * 0.86, -0.7, side * 0.52, -1.04);
  innerShape.quadraticCurveTo(side * 0.24, -0.82, 0, -0.98);
  innerShape.closePath();
  const innerMemGeo = new THREE.ExtrudeGeometry(innerShape, { depth: 0.02, bevelEnabled: false, curveSegments: 8 });
  innerMemGeo.rotateX(Math.PI / 2);
  innerMemGeo.computeVertexNormals();
  const innerMem = new THREE.Mesh(innerMemGeo, matMembrane);
  // Rise smoothly from shoulder (y=0.02) to wrist (y=0.36) so leading edge & trailing edge match outer wing seamlessly
  innerMem.position.set(0, 0.04, 0);
  innerMem.rotation.z = side * 0.255;
  inner.add(innerMem);

  // Subtle trailing bone spar connecting wrist back along inner wing membrane edge
  const innerSparCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 1.34, 0.36, 0.34),
    new THREE.Vector3(side * 1.26, 0.36, -0.3),
    new THREE.Vector3(side * 1.34, 0.36, -0.92),
  ]);
  inner.add(new THREE.Mesh(makeTaperedTube(innerSparCurve, 6, 5, 0.036, 0.012), matBone));

  // Outer jointed wing hand sweeping dramatically out to swept-back wingtip
  const outer = new THREE.Group();
  outer.position.set(side * 1.34, 0.36, 0.34);
  inner.add(outer);

  // Wing thumb claw spike curving upward and forward at wrist joint
  const clawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.04, 0.04),
    new THREE.Vector3(side * 0.05, 0.16, 0.18),
    new THREE.Vector3(side * 0.09, 0.2, 0.3),
  ]);
  outer.add(new THREE.Mesh(makeTaperedTube(clawCurve, 5, 5, 0.042, 0.008), matBone));

  // Outer scalloped leather membrane — leading edge forward (+Z), trailing scallops behind (-Z)
  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, 0.06);
  outerShape.quadraticCurveTo(side * 1.15, 0.22, side * 2.42, -0.26); // Swept leading edge to wingtip
  outerShape.quadraticCurveTo(side * 1.76, -0.62, side * 1.56, -1.16); // Outer scallop 1
  outerShape.quadraticCurveTo(side * 1.06, -0.82, side * 0.72, -1.32); // Scallop 2
  outerShape.quadraticCurveTo(side * 0.36, -0.98, 0, -1.26); // Inner scallop back to elbow
  outerShape.closePath();

  const outerMemGeo = new THREE.ExtrudeGeometry(outerShape, { depth: 0.02, bevelEnabled: false, curveSegments: 8 });
  outerMemGeo.rotateX(Math.PI / 2);
  outerMemGeo.computeVertexNormals();
  const outerMem = new THREE.Mesh(outerMemGeo, matMembrane);
  outerMem.position.y = 0.015;
  outer.add(outerMem);

  // Radiating dark tapered wing finger bone spars trailing backward (-Z)
  const sparTargets: Array<[number, number, number, number]> = [
    [2.42, 0.01, -0.26, 0.068], // Primary leading-edge wingtip bone
    [1.56, -0.01, -1.16, 0.04], // Middle finger spar
    [0.72, -0.01, -1.32, 0.036], // Inner finger spar
  ];
  for (let i = 0; i < sparTargets.length; i++) {
    const [tx, ty, tz, r0] = sparTargets[i];
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0.04),
      new THREE.Vector3(side * tx * 0.48, ty + (i === 0 ? 0.14 : 0.05), i === 0 ? 0.16 : tz * 0.42),
      new THREE.Vector3(side * tx, ty, tz),
    ]);
    outer.add(new THREE.Mesh(makeTaperedTube(c, 8, 6, r0, 0.012), matBone));
  }

  return { inner, outer };
}

// Helper for branching curved tapered stag antlers using makeTaperedTube
function buildStagAntler(side: -1 | 1, matHorn: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const mainBeam = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.055, 0, 0),
    new THREE.Vector3(side * 0.18, 0.18, -0.06),
    new THREE.Vector3(side * 0.34, 0.4, -0.14),
    new THREE.Vector3(side * 0.31, 0.64, 0.02),
  ]);
  g.add(new THREE.Mesh(makeTaperedTube(mainBeam, 9, 6, 0.03, 0.008), matHorn));

  const browTine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.13, 0.13, -0.04),
    new THREE.Vector3(side * 0.17, 0.23, 0.13),
    new THREE.Vector3(side * 0.13, 0.36, 0.22),
  ]);
  g.add(new THREE.Mesh(makeTaperedTube(browTine, 5, 5, 0.018, 0.006), matHorn));

  const bezTine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.25, 0.28, -0.1),
    new THREE.Vector3(side * 0.44, 0.39, 0.04),
    new THREE.Vector3(side * 0.5, 0.55, 0.1),
  ]);
  g.add(new THREE.Mesh(makeTaperedTube(bezTine, 5, 5, 0.018, 0.006), matHorn));

  const rearTine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.32, 0.44, -0.11),
    new THREE.Vector3(side * 0.45, 0.6, -0.2),
  ]);
  g.add(new THREE.Mesh(makeTaperedTube(rearTine, 4, 5, 0.015, 0.005), matHorn));
  return g;
}

// Helper for heroic heater shield geometry
function makeHeaterShieldGeo(w = 0.21, h = 0.46): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w, h * 0.48);
  s.lineTo(w, h * 0.48);
  s.lineTo(w, 0);
  s.quadraticCurveTo(w * 0.88, -h * 0.35, 0, -h * 0.56);
  s.quadraticCurveTo(-w * 0.88, -h * 0.35, -w, 0);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 6 });
}

// Helper for flowing sculpted cloak/cape
function buildCape(colorMat: THREE.MeshStandardMaterial, widthTop: number, widthBot: number, len: number): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-widthTop, 0);
  s.lineTo(widthTop, 0);
  s.quadraticCurveTo(widthBot * 0.92, -len * 0.55, widthBot, -len);
  s.quadraticCurveTo(0, -len * 1.08, -widthBot, -len);
  s.quadraticCurveTo(-widthBot * 0.92, -len * 0.55, -widthTop, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false, curveSegments: 6 });
  const m = new THREE.Mesh(g, colorMat);
  m.rotation.x = 0.22;
  return m;
}

// Helper to add simple expressive recessed eyes
function addEyes(
  parent: THREE.Object3D,
  eyeMat: THREE.MeshStandardMaterial,
  xOff: number,
  y: number,
  z: number,
  radius = 0.028
): void {
  const geo = new THREE.SphereGeometry(radius, 7, 7);
  const l = new THREE.Mesh(geo, eyeMat);
  l.position.set(-xOff, y, z);
  const r = l.clone();
  r.position.x = xOff;
  parent.add(l, r);
}

export function buildCreatureRig(
  speciesId: SpeciesId,
  shadowTex: THREE.CanvasTexture,
  entityId: number
): CreatureVisualRig {
  const def = SPECIES_MAP[speciesId] ?? SPECIES_MAP.human;
  const shape = def.shape;
  const maps = getCreatureSurfaceMaps();

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const primary = new THREE.Color(def.colors.primary);
  const secondary = new THREE.Color(def.colors.secondary);
  const accent = new THREE.Color(def.colors.accent);

  const isMetal = shape === 'mech' || def.abilities.includes('armored');

  // Primary tintable material (participates in hit flash & plague green tint)
  const matPrimary = new THREE.MeshStandardMaterial({
    color: primary,
    roughness: shape === 'mech' ? 0.26 : shape === 'orb' ? 0.22 : shape === 'winged' ? 0.58 : 0.78,
    metalness: shape === 'mech' ? 0.88 : shape === 'orb' ? 0.42 : isMetal ? 0.35 : 0.05,
    bumpMap:
      shape === 'winged'
        ? maps.scalesBump
        : shape === 'quadruped'
        ? maps.furBump
        : shape === 'mech'
        ? maps.metalBump
        : maps.clothBump,
    bumpScale: shape === 'winged' ? 0.045 : 0.025,
  });

  const matSecondary = new THREE.MeshStandardMaterial({
    color: secondary,
    roughness: shape === 'mech' ? 0.46 : 0.82,
    metalness: shape === 'mech' ? 0.72 : 0.06,
    bumpMap: shape === 'mech' ? maps.metalBump : maps.clothBump,
    bumpScale: 0.02,
  });

  const matAccent = new THREE.MeshStandardMaterial({
    color: accent,
    roughness: 0.22,
    metalness: 0.55,
    emissive:
      shape === 'mech' || shape === 'orb' || shape === 'winged' || def.abilities.includes('psionic') || def.abilities.includes('fire_breath')
        ? accent
        : new THREE.Color(0x000000),
    emissiveIntensity: shape === 'mech' || shape === 'orb' ? 1.35 : shape === 'winged' ? 0.9 : 0.25,
  });

  const materials = [matPrimary, matSecondary, matAccent];
  const baseColors = materials.map((m) => m.color.clone());

  // Non-tinted crisp anatomical detail materials
  const matDarkEye = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.08, metalness: 0.3 });
  const matGlowEye = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.9,
    roughness: 0.1,
  });
  const matSteel = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    roughness: 0.24,
    metalness: 0.9,
    bumpMap: maps.metalBump,
    bumpScale: 0.015,
  });
  const matLeather = new THREE.MeshStandardMaterial({
    color: 0x4b3321,
    roughness: 0.84,
    metalness: 0.04,
    bumpMap: maps.clothBump,
    bumpScale: 0.025,
  });
  const matBone = new THREE.MeshStandardMaterial({ color: 0xdccdb0, roughness: 0.68, metalness: 0.05 });
  const matDarkHorn = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.66, metalness: 0.08 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.86, metalness: 0.02 });
  const detailMats: THREE.MeshStandardMaterial[] = [matDarkEye, matGlowEye, matSteel, matLeather, matBone, matDarkHorn, matWood];

  let head: THREE.Object3D | undefined;
  let tail: THREE.Object3D | undefined;
  let leftLeg: THREE.Object3D | undefined;
  let rightLeg: THREE.Object3D | undefined;
  let leftArm: THREE.Object3D | undefined;
  let rightArm: THREE.Object3D | undefined;
  let leftWing: THREE.Object3D | undefined;
  let rightWing: THREE.Object3D | undefined;
  let leftWingTip: THREE.Object3D | undefined;
  let rightWingTip: THREE.Object3D | undefined;
  let backLeftLeg: THREE.Object3D | undefined;
  let backRightLeg: THREE.Object3D | undefined;
  let ring: THREE.Object3D | undefined;
  let mouthSocket: THREE.Object3D | undefined;
  let lowerJawObj: THREE.Object3D | undefined;
  let jawEmissiveMat: THREE.MeshStandardMaterial | undefined;

  if (shape === 'humanoid') {
    const isOrc = speciesId === 'orc';
    const isElf = speciesId === 'elf';
    const isDwarf = speciesId === 'dwarf';
    const isGoblin = speciesId === 'goblin';
    const bulk = isOrc ? 1.28 : isDwarf ? 1.24 : isGoblin ? 0.78 : isElf ? 0.88 : 1.02;
    const hScale = isElf ? 1.12 : isOrc ? 1.04 : isDwarf ? 0.84 : isGoblin ? 0.82 : 1.0;

    const matTrousers = new THREE.MeshStandardMaterial({
      color: isOrc ? 0x3b2d1f : isGoblin ? 0x312a22 : isDwarf ? 0x453528 : isElf ? 0x2c4a32 : 0x363b47,
      roughness: 0.88,
      metalness: 0.04,
      bumpMap: maps.clothBump,
      bumpScale: 0.022,
    });
    detailMats.push(matTrousers);

    // Articulated sculpted legs with clothed trousers, knees & boots
    const buildLeg = (side: -1 | 1) => {
      const g = new THREE.Group();
      g.position.set(side * 0.145 * bulk, 0.62 * hScale, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088 * bulk, 0.2 * hScale, 6, 8), matTrousers);
      thigh.position.y = -0.14 * hScale;
      g.add(thigh);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.078 * bulk, 8, 7), isOrc ? matDarkHorn : matLeather);
      knee.position.set(0, -0.27 * hScale, 0.015);
      g.add(knee);
      const boot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074 * bulk, 0.09 * bulk, 0.26 * hScale, 8),
        isOrc ? matDarkHorn : matLeather
      );
      boot.position.y = -0.42 * hScale;
      g.add(boot);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11 * bulk, 0.08, 0.21 * bulk), isOrc ? matDarkHorn : matLeather);
      foot.position.set(0, -0.58 * hScale, 0.05);
      g.add(foot);
      return g;
    };
    leftLeg = buildLeg(-1);
    rightLeg = buildLeg(1);
    body.add(leftLeg, rightLeg);

    // Sculpted anatomical torso (narrow waist -> broad chest) via LatheGeometry
    const torsoGeo = makeLathe([
      [0.2 * bulk, 0.46 * hScale], // tunic skirt hem
      [0.185 * bulk, 0.58 * hScale], // hips
      [0.16 * bulk, 0.72 * hScale], // waist
      [0.24 * bulk, 0.98 * hScale], // chest
      [0.215 * bulk, 1.1 * hScale], // upper chest
      [0.1 * bulk, 1.16 * hScale], // neck base
    ], 12);
    torsoGeo.scale(1.12, 1.0, 0.74);
    const torso = new THREE.Mesh(torsoGeo, matPrimary);
    body.add(torso);

    // Leather war belt & brass buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.182 * bulk, 0.194 * bulk, 0.085, 12), matLeather);
    belt.scale.set(1.12, 1.0, 0.78);
    belt.position.y = 0.68 * hScale;
    body.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.05), matAccent);
    buckle.position.set(0, 0.68 * hScale, 0.14 * bulk);
    body.add(buckle);

    // Draped tabard front panel (human/elf) or fur loincloth (orc)
    const tabard = new THREE.Mesh(
      new THREE.BoxGeometry(0.16 * bulk, 0.29 * hScale, 0.032),
      isOrc ? matLeather : matAccent
    );
    tabard.position.set(0, 0.52 * hScale, 0.145 * bulk);
    body.add(tabard);

    // Chest armor breastplate for Humans / Hugged Pauldrons for Orc / Woodland cape for Elf
    if (isOrc) {
      for (const s of [-1, 1] as const) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.135 * bulk, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.62), matSteel);
        p.position.set(s * 0.23 * bulk, 1.04 * hScale, 0);
        p.rotation.z = -s * 0.48;
        body.add(p);
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.15, 6), matBone);
        sp.position.set(s * 0.305 * bulk, 1.13 * hScale, 0);
        sp.rotation.z = -s * 0.85;
        body.add(sp);
      }
    } else {
      const armor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.245 * bulk, 0.195 * bulk, 0.31 * hScale, 12),
        isElf ? matLeather : matSteel
      );
      armor.scale.set(1.16, 1.0, 0.82);
      armor.position.y = 0.96 * hScale;
      body.add(armor);
      const cape = buildCape(isElf ? matPrimary : matSecondary, 0.18 * bulk, 0.27 * bulk, 0.64 * hScale);
      cape.position.set(0, 1.1 * hScale, -0.155 * bulk);
      body.add(cape);
    }

    // Articulated sculpted head
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 1.24 * hScale, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * bulk, 0.092 * bulk, 0.14 * hScale, 8), isOrc ? matPrimary : matSecondary);
    neck.position.y = -0.02;
    headGrp.add(neck);
    const skull = new THREE.Mesh(
      new THREE.SphereGeometry(0.155 * (isOrc ? 1.1 : isGoblin ? 1.12 : 1.0), 12, 10),
      isOrc || isGoblin ? matPrimary : matSecondary
    );
    skull.scale.set(isGoblin ? 1.04 : 0.92, isGoblin ? 0.96 : 1.12, 1.0);
    skull.position.y = 0.13 * hScale;
    headGrp.add(skull);

    // Nose bridge
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, isGoblin ? 0.12 : 0.08, 6),
      isOrc || isGoblin ? matPrimary : matSecondary
    );
    nose.rotation.x = Math.PI * 0.5;
    nose.position.set(0, 0.125 * hScale, 0.15 * (isOrc ? 1.1 : 1));
    headGrp.add(nose);

    addEyes(headGrp, isOrc || isGoblin ? matGlowEye : matDarkEye, 0.055, 0.155 * hScale, 0.138 * (isOrc ? 1.1 : 1), 0.022);

    if (isElf) {
      // Sculpted pointed ears
      for (const s of [-1, 1] as const) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 5), matSecondary);
        ear.position.set(s * 0.15, 0.145 * hScale, -0.01);
        ear.rotation.z = -s * 1.1;
        ear.rotation.x = -0.35;
        headGrp.add(ear);
      }
      // Woodland hood + golden hair circlet
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.172, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), matPrimary);
      hood.position.set(0, 0.16 * hScale, -0.02);
      hood.rotation.x = -0.32;
      headGrp.add(hood);
      const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 6, 16), matAccent);
      circlet.rotation.x = Math.PI / 2 - 0.12;
      circlet.position.set(0, 0.21 * hScale, 0.01);
      headGrp.add(circlet);
      // Quiver with feathered arrow tufts on back
      const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.42, 7), matLeather);
      quiver.position.set(0.08, 0.96 * hScale, -0.2);
      quiver.rotation.z = 0.45;
      body.add(quiver);
      for (const ox of [-0.018, 0.018]) {
        const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 4), matBone);
        fletch.position.set(0.0 - ox * 0.8, 1.18 * hScale, -0.2 + ox * 0.6);
        fletch.rotation.z = 0.45;
        body.add(fletch);
      }
    } else if (isGoblin) {
      // Long swept pointed goblin ears + leather scavenger cap
      for (const s of [-1, 1] as const) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 5), matPrimary);
        ear.position.set(s * 0.18, 0.15 * hScale, -0.02);
        ear.rotation.z = -s * 1.25;
        ear.rotation.x = -0.3;
        headGrp.add(ear);
      }
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.175, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), matLeather);
      cap.position.y = 0.17 * hScale;
      headGrp.add(cap);
    } else if (isDwarf) {
      // Full braided dwarf beard + winged steel helm
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.34, 8), matAccent);
      beard.rotation.x = Math.PI;
      beard.scale.set(1.08, 1.0, 0.72);
      beard.position.set(0, -0.02 * hScale, 0.1);
      headGrp.add(beard);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), matSteel);
      helm.position.y = 0.18 * hScale;
      headGrp.add(helm);
      for (const s of [-1, 1] as const) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 5), matAccent);
        wing.position.set(s * 0.165, 0.26 * hScale, 0);
        wing.rotation.z = -s * 0.65;
        headGrp.add(wing);
      }
    } else if (isOrc) {
      // Heavy brow + fierce jaw + two curved ivory tusks
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.085), matPrimary);
      brow.position.set(0, 0.2 * hScale, 0.125);
      headGrp.add(brow);
      for (const s of [-1, 1] as const) {
        const tc = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.064, 0.06 * hScale, 0.135),
          new THREE.Vector3(s * 0.078, 0.095 * hScale, 0.185),
          new THREE.Vector3(s * 0.072, 0.145 * hScale, 0.175),
        ]);
        headGrp.add(new THREE.Mesh(makeTaperedTube(tc, 5, 5, 0.024, 0.005), matBone));
      }
      // Iron spiked cap lifted clearly above brow/eyes
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.176, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), matSteel);
      helm.position.y = 0.195 * hScale;
      headGrp.add(helm);
      for (const s of [-1, 1] as const) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.13, 5), matBone);
        horn.position.set(s * 0.16, 0.27 * hScale, 0.01);
        horn.rotation.z = -s * 0.9;
        headGrp.add(horn);
      }
    } else {
      // Forged knight sallet helmet lifted so face & eyes read clearly
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.176, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.52), matSteel);
      helm.position.y = 0.19 * hScale;
      headGrp.add(helm);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 6, 16), matSteel);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = 0.19 * hScale;
      headGrp.add(brim);
      const plumeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.35 * hScale, 0.04),
        new THREE.Vector3(0, 0.41 * hScale, -0.06),
        new THREE.Vector3(0, 0.32 * hScale, -0.2),
      ]);
      headGrp.add(new THREE.Mesh(makeTaperedTube(plumeCurve, 7, 5, 0.036, 0.012, 0.65), matAccent));
    }
    body.add(headGrp);
    head = headGrp;

    // Articulated arms with shoulders, hands & weapons / shields
    const lArm = new THREE.Group();
    lArm.position.set(-0.24 * bulk, 1.03 * hScale, 0);
    const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08 * bulk, 8, 7), isOrc ? matPrimary : matPrimary);
    lArm.add(lShoulder);
    const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062 * bulk, 0.24 * hScale, 6, 8), isOrc ? matPrimary : matPrimary);
    lUpper.position.set(-0.02, -0.18 * hScale, 0);
    lArm.add(lUpper);
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.056 * bulk, 8, 7), isOrc ? matPrimary : matSecondary);
    lHand.position.set(-0.02, -0.34 * hScale, 0.04);
    lArm.add(lHand);

    if (isElf) {
      // Curved wooden recurve longbow gripped cleanly by left hand
      const bowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.02, -0.44, 0.12),
        new THREE.Vector3(-0.02, -0.22, 0.26),
        new THREE.Vector3(-0.02, 0.0, 0.21),
        new THREE.Vector3(-0.02, 0.22, 0.26),
        new THREE.Vector3(-0.02, 0.44, 0.12),
      ]);
      lArm.add(new THREE.Mesh(makeTaperedTube(bowCurve, 12, 6, 0.015, 0.015, 1.0, 0.012), matWood));
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.86, 4), matBone);
      str.position.set(-0.02, 0.0, 0.12);
      lArm.add(str);
    } else if (!isOrc) {
      // Heroic heater shield angled slightly outward-forward
      const shieldGrp = new THREE.Group();
      shieldGrp.position.set(-0.1, -0.24 * hScale, 0.12);
      shieldGrp.rotation.y = -Math.PI * 0.36;
      const shield = new THREE.Mesh(makeHeaterShieldGeo(0.2, 0.48), matPrimary);
      shieldGrp.add(shield);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), matAccent);
      boss.scale.set(1.0, 1.0, 0.55);
      boss.position.set(0, 0.03, 0.046);
      shieldGrp.add(boss);
      lArm.add(shieldGrp);
    }
    body.add(lArm);
    leftArm = lArm;

    const rArm = new THREE.Group();
    rArm.position.set(0.24 * bulk, 1.03 * hScale, 0);
    const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08 * bulk, 8, 7), matPrimary);
    rArm.add(rShoulder);
    const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062 * bulk, 0.24 * hScale, 6, 8), matPrimary);
    rUpper.position.set(0.02, -0.18 * hScale, 0);
    rArm.add(rUpper);
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.056 * bulk, 8, 7), isOrc ? matPrimary : matSecondary);
    rHand.position.set(0.02, -0.34 * hScale, 0.05);
    rArm.add(rHand);

    if (isOrc) {
      // Brutal curved crescent battle-axe in unified weapon group
      const axeGrp = new THREE.Group();
      axeGrp.position.set(0.02, -0.3 * hScale, 0.06);
      axeGrp.rotation.x = 0.85;
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.96, 6), matWood);
      haft.position.y = 0.28;
      axeGrp.add(haft);
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, 0.06);
      bladeShape.quadraticCurveTo(0.24, 0.16, 0.28, 0.28);
      bladeShape.quadraticCurveTo(0.18, 0.02, 0.26, -0.2);
      bladeShape.quadraticCurveTo(0.12, -0.1, 0, -0.06);
      bladeShape.closePath();
      const bGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.036, bevelEnabled: false, curveSegments: 6 });
      bGeo.translate(0, 0, -0.018);
      bGeo.rotateY(Math.PI / 2);
      const bladeMesh = new THREE.Mesh(bGeo, matSteel);
      bladeMesh.position.y = 0.62;
      axeGrp.add(bladeMesh);
      const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), matSteel);
      backSpike.rotation.x = -Math.PI / 2;
      backSpike.position.set(0, 0.62, -0.08);
      axeGrp.add(backSpike);
      rArm.add(axeGrp);
    } else if (isElf) {
      // Gleaming leaf-blade spear in unified weapon group
      const spearGrp = new THREE.Group();
      spearGrp.position.set(0.02, -0.28 * hScale, 0.08);
      spearGrp.rotation.x = 0.98;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 6), matWood);
      shaft.position.y = 0.2;
      spearGrp.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.3, 4), matSteel);
      tip.scale.set(0.42, 1.0, 1.0);
      tip.position.y = 0.86;
      spearGrp.add(tip);
      rArm.add(spearGrp);
    } else {
      // Forged steel broadsword in unified weapon group (zero gap misalignment)
      const swordGrp = new THREE.Group();
      swordGrp.position.set(0.02, -0.3 * hScale, 0.06);
      swordGrp.rotation.x = 0.92;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.034, 7, 7), matAccent);
      pommel.position.y = -0.11;
      swordGrp.add(pommel);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.2, 6), matLeather);
      swordGrp.add(grip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.042), matAccent);
      guard.position.y = 0.11;
      swordGrp.add(guard);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.56, 0.016), matSteel);
      blade.position.y = 0.4;
      swordGrp.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.041, 0.16, 4), matSteel);
      tip.scale.set(1.0, 1.0, 0.28);
      tip.rotation.y = Math.PI / 4;
      tip.position.y = 0.76;
      swordGrp.add(tip);
      rArm.add(swordGrp);
    }
    body.add(rArm);
    rightArm = rArm;
  } else if (shape === 'quadruped') {
    const isWolf = speciesId === 'wolf';
    const isBear = speciesId === 'bear';
    const qBulk = isBear ? 1.45 : isWolf ? 0.96 : 1.0;

    // Anatomical quadruped body (Stag / Wolf / Bear)
    const torsoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.74, -0.46),
      new THREE.Vector3(0, 0.72, -0.1),
      new THREE.Vector3(0, 0.77, 0.28),
      new THREE.Vector3(0, 0.84, 0.48),
    ]);
    const torso = new THREE.Mesh(new THREE.TubeGeometry(torsoCurve, 12, 0.22 * qBulk, 10, false), matPrimary);
    torso.scale.set(isBear ? 1.04 : 0.86, 1.0, 1.0);
    body.add(torso);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.24 * qBulk, 12, 10), matPrimary);
    chest.scale.set(isBear ? 1.02 : 0.85, 1.08, 1.12);
    chest.position.set(0, 0.78, 0.36);
    body.add(chest);
    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.16 * qBulk, 10, 8), matSecondary);
    ruff.scale.set(0.82, 1.2, 0.8);
    ruff.position.set(0, 0.76, 0.54);
    body.add(ruff);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.23 * qBulk, 10, 9), matPrimary);
    haunch.scale.set(isBear ? 1.0 : 0.88, 1.05, 1.1);
    haunch.position.set(0, 0.75, -0.38);
    body.add(haunch);

    // Head & neck (graceful stag neck vs lower muscular predator neck)
    const headGrp = new THREE.Group();
    headGrp.position.set(0, isBear || isWolf ? 0.76 : 0.88, 0.46);
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.06, -0.06),
      new THREE.Vector3(0, isBear || isWolf ? 0.12 : 0.2, 0.1),
      new THREE.Vector3(0, isBear || isWolf ? 0.22 : 0.44, isBear || isWolf ? 0.22 : 0.16),
    ]);
    headGrp.add(new THREE.Mesh(makeTaperedTube(neckCurve, 9, 9, 0.165 * qBulk, 0.115 * qBulk, 0.88), matPrimary));

    const skullY = isBear || isWolf ? 0.24 : 0.46;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145 * qBulk, 10, 8), matPrimary);
    skull.scale.set(isBear ? 1.06 : 0.84, 0.9, 1.18);
    skull.position.set(0, skullY, 0.22);
    headGrp.add(skull);

    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(isWolf ? 0.045 : 0.062 * qBulk, 0.095 * qBulk, isWolf ? 0.26 : 0.22, 8),
      isWolf ? matSecondary : matPrimary
    );
    muzzle.rotation.x = Math.PI * 0.56;
    muzzle.position.set(0, skullY - 0.04, 0.38);
    headGrp.add(muzzle);

    const wetNose = new THREE.Mesh(new THREE.SphereGeometry(0.042 * (isBear ? 1.25 : 1), 8, 6), matDarkEye);
    wetNose.position.set(0, skullY - 0.05, 0.5);
    headGrp.add(wetNose);
    addEyes(headGrp, isWolf ? matGlowEye : matDarkEye, 0.095 * (isBear ? 1.18 : 1), skullY + 0.03, 0.28, 0.025);

    if (isBear) {
      // Rounded bear ears
      for (const s of [-1, 1] as const) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), matPrimary);
        ear.scale.set(0.9, 0.95, 0.55);
        ear.position.set(s * 0.14, skullY + 0.13, 0.16);
        headGrp.add(ear);
      }
    } else if (isWolf) {
      // Sharp upright wolf ears
      for (const s of [-1, 1] as const) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.17, 5), matPrimary);
        ear.position.set(s * 0.1, skullY + 0.15, 0.16);
        ear.rotation.z = -s * 0.25;
        ear.rotation.x = 0.2;
        headGrp.add(ear);
      }
    } else {
      // Stag curved ears + branching multi-tine antlers
      for (const s of [-1, 1] as const) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.19, 6), matPrimary);
        ear.scale.set(0.55, 1.0, 0.9);
        ear.position.set(s * 0.12, 0.57, 0.12);
        ear.rotation.z = -s * 0.65;
        ear.rotation.x = -0.3;
        headGrp.add(ear);
      }
      const antL = buildStagAntler(-1, matBone);
      antL.position.set(0, 0.55, 0.15);
      const antR = buildStagAntler(1, matBone);
      antR.position.set(0, 0.55, 0.15);
      headGrp.add(antL, antR);
    }
    body.add(headGrp);
    head = headGrp;

    const legSpread = isBear ? 0.2 : 0.14;
    const mkLeg = (x: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.66, z);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068 * (isBear ? 1.45 : 1), 0.26, 6, 8), matPrimary);
      upper.position.y = -0.14;
      g.add(upper);
      const lower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042 * (isBear ? 1.55 : 1), 0.032 * (isBear ? 1.55 : 1), 0.32, 7),
        isBear ? matPrimary : matSecondary
      );
      lower.position.y = -0.44;
      g.add(lower);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * (isBear ? 1.6 : 1), 0.052 * (isBear ? 1.6 : 1), 0.08, 7), matDarkHorn);
      hoof.position.y = -0.62;
      g.add(hoof);
      body.add(g);
      return g;
    };
    leftLeg = mkLeg(-legSpread, 0.34);
    rightLeg = mkLeg(legSpread, 0.34);
    backLeftLeg = mkLeg(-legSpread, -0.36);
    backRightLeg = mkLeg(legSpread, -0.36);

    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, 0.78, -0.58);
    const tMesh = new THREE.Mesh(
      new THREE.ConeGeometry(isWolf ? 0.085 : 0.065, isWolf ? 0.56 : isBear ? 0.14 : 0.22, 6),
      isWolf ? matPrimary : matSecondary
    );
    tMesh.rotation.x = isWolf ? -1.45 : -1.95;
    tMesh.position.set(0, -0.04, isWolf ? -0.22 : -0.08);
    tailGrp.add(tMesh);
    body.add(tailGrp);
    tail = tailGrp;
  } else if (shape === 'winged') {
    // Showstopper Apex Dragon — sculpted scales, S-neck, reptilian skull, scalloped bat wings, sweeping tail!
    const matMembrane = new THREE.MeshStandardMaterial({
      color: primary.clone().lerp(accent, 0.38).multiplyScalar(0.85),
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
      bumpMap: maps.furBump,
      bumpScale: 0.02,
    });
    detailMats.push(matMembrane);

    // Muscular tapered ribbed torso along curve + solid rounded chest & hip caps (no flat cut seams!)
    const bodyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.56, -0.95),
      new THREE.Vector3(0, 0.68, -0.2),
      new THREE.Vector3(0, 0.76, 0.45),
      new THREE.Vector3(0, 0.74, 0.82),
    ]);
    const torso = new THREE.Mesh(makeTaperedTube(bodyCurve, 14, 12, 0.29, 0.4, 0.88, 0.12), matPrimary);
    body.add(torso);

    const chestMus = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 11), matPrimary);
    chestMus.scale.set(0.88, 0.98, 1.12);
    chestMus.position.set(0, 0.72, 0.76);
    body.add(chestMus);

    const hipMus = new THREE.Mesh(new THREE.SphereGeometry(0.32, 11, 9), matPrimary);
    hipMus.scale.set(0.92, 0.92, 1.08);
    hipMus.position.set(0, 0.58, -0.88);
    body.add(hipMus);

    // Armored segmented belly scutes hugging the curved chest & underside seamlessly
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const scute = new THREE.Mesh(
        new THREE.SphereGeometry(0.24 + Math.sin(f * Math.PI) * 0.08, 10, 8),
        i === 1 || i === 2 ? matAccent : matSecondary
      );
      scute.scale.set(0.95, 0.42, 0.68);
      scute.position.set(0, 0.48 + Math.sin(f * Math.PI) * 0.06, 0.9 - f * 0.36);
      scute.rotation.x = 0.55 - f * 0.25;
      body.add(scute);
    }

    // Dorsal spine ridge fins running down the back
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.34 + Math.sin(f * Math.PI) * 0.18, 5), matBone);
      ridge.position.set(0, 1.13 - f * 0.22, 0.52 - f * 1.45);
      ridge.rotation.x = -0.58;
      body.add(ridge);
    }

    // S-Curved tapered armored neck + Fierce Reptilian Head
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.78, 0.78);
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.24, 0.36),
      new THREE.Vector3(0, 0.62, 0.62),
      new THREE.Vector3(0, 0.72, 0.98),
    ]);
    headGrp.add(new THREE.Mesh(makeTaperedTube(neckCurve, 12, 10, 0.28, 0.17, 0.88), matPrimary));

    // Neck spines
    for (let i = 0; i < 3; i++) {
      const nSp = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.24, 5), matBone);
      nSp.position.set(0, 0.32 + i * 0.22, 0.2 + i * 0.24);
      nSp.rotation.x = -0.7;
      headGrp.add(nSp);
    }

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), matPrimary);
    cranium.scale.set(0.92, 0.76, 1.28);
    cranium.position.set(0, 0.72, 1.08);
    headGrp.add(cranium);

    const upperJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.21, 0.62, 10), matPrimary);
    upperJaw.scale.set(0.95, 1.0, 0.74);
    upperJaw.rotation.x = Math.PI / 2;
    upperJaw.position.set(0, 0.71, 1.48);
    headGrp.add(upperJaw);

    // Sculpted brow ridges & nostril tips
    for (const s of [-1, 1] as const) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.22), matPrimary);
      brow.position.set(s * 0.16, 0.84, 1.18);
      brow.rotation.z = s * 0.32;
      headGrp.add(brow);
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), matDarkEye);
      nostril.position.set(s * 0.055, 0.74, 1.72);
      headGrp.add(nostril);
    }

    // Dedicated fiery maw/jaw emissive material so dragon telegraph ramps independently to 2.5
    const matJaw = new THREE.MeshStandardMaterial({
      color: 0xffd178,
      emissive: 0xff7b00,
      emissiveIntensity: 0.65,
      roughness: 0.14,
      metalness: 0.05,
    });
    detailMats.push(matJaw);
    jawEmissiveMat = matJaw;

    // Articulated lower jaw pivoted at jaw hinge so it opens wider during breath telegraph/stream
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.64, 1.24);
    const lowerJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.15, 0.48, 9), matSecondary);
    lowerJaw.scale.set(0.92, 1.0, 0.7);
    lowerJaw.rotation.x = Math.PI / 2 + 0.24;
    lowerJaw.position.set(0, -0.08, 0.18);
    jawPivot.add(lowerJaw);
    const jawEmber = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), matJaw);
    jawEmber.scale.set(0.95, 0.35, 1.55);
    jawEmber.position.set(0, -0.02, 0.17);
    jawPivot.add(jawEmber);
    headGrp.add(jawPivot);
    lowerJawObj = jawPivot;

    // Fiery maw core inside upper palate + mouthSocket for cone projection
    const maw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), matJaw);
    maw.scale.set(0.95, 0.5, 1.6);
    maw.position.set(0, 0.64, 1.34);
    headGrp.add(maw);

    const mSocket = new THREE.Object3D();
    mSocket.position.set(0, 0.64, 1.58);
    headGrp.add(mSocket);
    mouthSocket = mSocket;

    // Glowing molten eyes + dark vertical pupils + swept-back curved tapered horns + fangs
    addEyes(headGrp, matGlowEye, 0.19, 0.77, 1.18, 0.052);
    addEyes(headGrp, matDarkEye, 0.22, 0.77, 1.21, 0.026);
    for (const s of [-1, 1] as const) {
      const hc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.14, 0.88, 0.98),
        new THREE.Vector3(s * 0.29, 1.08, 0.65),
        new THREE.Vector3(s * 0.38, 1.15, 0.24),
      ]);
      headGrp.add(new THREE.Mesh(makeTaperedTube(hc, 8, 7, 0.065, 0.01), matBone));
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 5), matBone);
      fang.rotation.x = Math.PI;
      fang.position.set(s * 0.072, 0.61, 1.66);
      headGrp.add(fang);
    }
    body.add(headGrp);
    head = headGrp;

    // Long sinuous tapering whip tail ending in an armored spade tip
    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, 0.56, -0.88);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.1, -0.08, -0.95),
      new THREE.Vector3(-0.08, -0.16, -1.95),
      new THREE.Vector3(0, -0.06, -2.8),
    ]);
    tailGrp.add(new THREE.Mesh(makeTaperedTube(tailCurve, 16, 8, 0.26, 0.052), matPrimary));
    const spade = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), matSecondary);
    spade.scale.set(0.85, 0.2, 1.9);
    spade.position.set(0, -0.06, -2.92);
    tailGrp.add(spade);
    body.add(tailGrp);
    tail = tailGrp;

    // Tucked clawed legs in flight
    for (const [lx, lz] of [[-0.32, 0.36], [0.32, 0.36], [-0.28, -0.66], [0.28, -0.66]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 5, 7), matPrimary);
      leg.position.set(lx, 0.26, lz);
      leg.rotation.x = 0.72;
      body.add(leg);
      for (const tx of [-0.04, 0, 0.04]) {
        const talon = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 5), matBone);
        talon.position.set(lx + tx, 0.06, lz - 0.16);
        talon.rotation.x = 0.95;
        body.add(talon);
      }
    }

    // Articulated sculpted dragon wings
    const lW = buildDragonWingHalf(-1, matPrimary, matMembrane, matDarkHorn);
    const rW = buildDragonWingHalf(1, matPrimary, matMembrane, matDarkHorn);
    body.add(lW.inner, rW.inner);
    leftWing = lW.inner;
    rightWing = rW.inner;
    leftWingTip = lW.outer;
    rightWingTip = rW.outer;
  } else if (shape === 'mech') {
    // High-detail articulated sci-fi android/mech
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.2, 8), matSecondary);
    pelvis.position.y = 0.66;
    body.add(pelvis);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 0.38), matPrimary);
    chest.position.y = 1.02;
    body.add(chest);
    const chestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.42, 6), matPrimary);
    chestPlate.scale.set(1.05, 1.0, 0.72);
    chestPlate.position.set(0, 1.02, 0.08);
    body.add(chestPlate);

    // Glowing arc reactor core pushed cleanly forward of armored chest plate
    const coreFrame = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.025, 8, 18), matSecondary);
    coreFrame.position.set(0, 1.04, 0.275);
    body.add(coreFrame);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.04, 16), matAccent);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 1.04, 0.275);
    body.add(core);

    // Backpack thruster pods
    for (const s of [-1, 1] as const) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.44, 8), matSecondary);
      pod.position.set(s * 0.14, 1.04, -0.25);
      body.add(pod);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.06, 8), matAccent);
      exhaust.position.set(s * 0.14, 0.81, -0.25);
      body.add(exhaust);
    }

    // Sleek sculpted visor head + twin comm-antennae
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 1.38, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.14, 8), matSecondary);
    headGrp.add(neck);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), matPrimary);
    helm.scale.set(0.95, 0.85, 1.1);
    helm.position.set(0, 0.14, 0.02);
    headGrp.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.1), matAccent);
    visor.position.set(0, 0.14, 0.16);
    headGrp.add(visor);
    for (const s of [-1, 1] as const) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.24, 5), matSteel);
      ant.position.set(s * 0.15, 0.28, -0.04);
      ant.rotation.x = -0.22;
      headGrp.add(ant);
    }
    body.add(headGrp);
    head = headGrp;

    // Hydraulic articulated legs & wide stabilizer feet
    const mkMechLeg = (side: -1 | 1) => {
      const g = new THREE.Group();
      g.position.set(side * 0.2, 0.62, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.2), matPrimary);
      thigh.position.y = -0.14;
      g.add(thigh);
      const knee = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.19, 8), matSecondary);
      knee.rotation.z = Math.PI / 2;
      knee.position.y = -0.3;
      g.add(knee);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.2), matPrimary);
      shin.position.y = -0.44;
      g.add(shin);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.3), matSecondary);
      foot.position.set(0, -0.58, 0.05);
      g.add(foot);
      return g;
    };
    leftLeg = mkMechLeg(-1);
    rightLeg = mkMechLeg(1);
    body.add(leftLeg, rightLeg);

    // Armored shoulder pauldrons & plasma forearm cannon
    const lArm = new THREE.Group();
    lArm.position.set(-0.38, 1.18, 0);
    lArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 8), matPrimary));
    const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.48, 8), matSecondary);
    lFore.position.y = -0.26;
    lArm.add(lFore);
    body.add(lArm);
    leftArm = lArm;

    const rArm = new THREE.Group();
    rArm.position.set(0.38, 1.18, 0);
    rArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 8), matPrimary));
    const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.42, 8), matSecondary);
    rFore.position.y = -0.24;
    rArm.add(rFore);
    const cannonBody = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.24, 8), matSteel);
    cannonBody.rotation.x = Math.PI / 2;
    cannonBody.position.set(0, -0.34, 0.14);
    rArm.add(cannonBody);
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.2, 8), matAccent);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(0, -0.34, 0.28);
    rArm.add(cannon);
    body.add(rArm);
    rightArm = rArm;
  } else {
    // Graceful otherworldly Psionic Alien exo-observer
    const mantleGeo = makeLathe([
      [0.14, 0.1],
      [0.24, 0.45],
      [0.31, 0.78],
      [0.22, 1.02],
      [0.09, 1.14],
    ], 12);
    const mantle = new THREE.Mesh(mantleGeo, matSecondary);
    body.add(mantle);

    // Sculpted hovering carapace collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 18), matPrimary);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.04;
    body.add(collar);

    // Elongated sculpted cranium with wrap-around dark/luminous almond eyes
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 1.18, 0);
    const headGeo = makeLathe([
      [0.07, 0.0],
      [0.16, 0.14],
      [0.25, 0.34],
      [0.23, 0.5],
      [0.09, 0.62],
    ], 14);
    headGeo.scale(0.86, 1.0, 1.18);
    const cranium = new THREE.Mesh(headGeo, matPrimary);
    cranium.rotation.x = -0.18;
    headGrp.add(cranium);

    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), matDarkEye);
      eye.scale.set(0.58, 1.12, 0.85);
      eye.position.set(s * 0.115, 0.28, 0.19);
      eye.rotation.z = s * 0.34;
      eye.rotation.y = s * 0.28;
      headGrp.add(eye);
      const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), matGlowEye);
      gleam.scale.set(0.6, 1.1, 0.5);
      gleam.position.set(s * 0.128, 0.295, 0.248);
      headGrp.add(gleam);
    }
    body.add(headGrp);
    head = headGrp;

    // 3 flowing energy tendrils below mantle
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const tc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 0.16, 0.35, Math.sin(a) * 0.16),
        new THREE.Vector3(Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24),
        new THREE.Vector3(Math.cos(a + 0.3) * 0.1, -0.08, Math.sin(a + 0.3) * 0.1),
      ]);
      body.add(new THREE.Mesh(makeTaperedTube(tc, 7, 6, 0.048, 0.01), matAccent));
    }

    // Dual angled orbiting gyroscope psionic rings cleanly clearing the alien body
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 8, 28), matAccent);
    ringOuter.rotation.set(Math.PI / 2.6, 0.25, 0.35);
    ringOuter.position.y = 0.78;
    body.add(ringOuter);
    leftArm = ringOuter;

    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.016, 8, 24), matSteel);
    ringInner.rotation.set(-Math.PI / 2.9, Math.PI / 3, -0.25);
    ringInner.position.y = 0.78;
    body.add(ringInner);
    ring = ringInner;
  }

  // Track detail materials for clean disposal
  (body.userData as { detailMats?: THREE.Material[] }).detailMats = detailMats;

  body.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  root.scale.setScalar(def.scale);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: def.flying ? 0.34 : 0.48,
  });
  const shadow = new THREE.Mesh(_sharedShadowGeo, shadowMat);
  shadow.position.y = 0.04;
  shadow.scale.setScalar(def.flying ? 2.0 : 0.85);
  root.add(shadow);

  const hitProxy = new THREE.Mesh(_sharedProxyGeo, _sharedProxyMat);
  hitProxy.scale.setScalar(def.hitRadius / def.scale);
  hitProxy.position.y = def.flying ? 0.8 : 0.95;
  hitProxy.userData.entityId = entityId;
  root.add(hitProxy);

  return {
    root,
    body,
    shadow,
    hitProxy,
    head,
    tail,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    leftWing,
    rightWing,
    leftWingTip,
    rightWingTip,
    backLeftLeg,
    backRightLeg,
    ring,
    mouthSocket,
    lowerJaw: lowerJawObj,
    jawEmissiveMat,
    materials,
    baseColors,
    flying: def.flying,
  };
}

export function disposeCreatureRig(rig: CreatureVisualRig): void {
  rig.materials.forEach((m) => m.dispose());
  const detailMats = (rig.body.userData as { detailMats?: THREE.Material[] }).detailMats;
  if (detailMats) detailMats.forEach((m) => m.dispose());
  (rig.shadow.material as THREE.Material).dispose();
}
