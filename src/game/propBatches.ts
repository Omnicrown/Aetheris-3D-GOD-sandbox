import * as THREE from 'three';
import { WATER_LEVEL } from './data';
import { WorldData, sampleHeight, sampleLava, sampleSlope } from './worldGen';
import { PropKind, PropLayoutSlot, isLargeShadowTree } from './propLayout';
import { BuildingPBRSet } from './textures';

/**
 * Merges multiple sub-part BufferGeometries into a single non-indexed geometry
 * with baked per-part grayscale vertex shade (multiplied by InstancedMesh instanceColor).
 * Every sub-part input geometry is disposed after merging.
 */
function mergePartGeometries(
  parts: Array<{ geo: THREE.BufferGeometry; shade: number }>,
  keepUv = false
): THREE.BufferGeometry {
  const normalized: Array<{ g: THREE.BufferGeometry; shade: number; count: number }> = [];
  let totalVerts = 0;

  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position as THREE.BufferAttribute;
    totalVerts += pos.count;
    normalized.push({ g, shade: part.shade, count: pos.count });
    part.geo.dispose();
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const uvs = keepUv ? new Float32Array(totalVerts * 2) : null;

  let offset = 0;
  for (const { g, shade, count } of normalized) {
    const posArr = g.attributes.position.array as Float32Array;
    const normArr = g.attributes.normal.array as Float32Array;
    positions.set(posArr, offset * 3);
    normals.set(normArr, offset * 3);

    const cBase = offset * 3;
    for (let i = 0; i < count; i++) {
      colors[cBase + i * 3] = shade;
      colors[cBase + i * 3 + 1] = shade;
      colors[cBase + i * 3 + 2] = shade;
    }

    if (uvs && g.attributes.uv) {
      uvs.set(g.attributes.uv.array as Float32Array, offset * 2);
    }

    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

export interface PropBatchStats {
  totalSlots: number;
  drawCallCount: number;
  shadowCastingInstances: number;
  countsByKind: Record<PropKind, number>;
}

/**
 * Manages grouped THREE.InstancedMesh batches for trees, blossom clusters,
 * bushes, palms, mushrooms, rocks, crystals, and grass tufts.
 * Uses one shared material family + per-instance instanceColor variation.
 * Only larger trees (scale >= 1.05) cast shadows to keep mobile WebGL fast.
 */
export class InstancedPropBatches {
  private scene: THREE.Scene;
  private isSoftwareGl: boolean;
  private ownedMeshes: THREE.InstancedMesh[] = [];
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];

  // Shared materials
  private trunkMat: THREE.MeshStandardMaterial;
  private foliageMat: THREE.MeshStandardMaterial;
  private rockMat: THREE.MeshStandardMaterial;
  private blossomMat: THREE.MeshStandardMaterial;
  private mushroomStemMat: THREE.MeshStandardMaterial;
  private mushroomCapMat: THREE.MeshStandardMaterial;
  private crystalMat: THREE.MeshPhysicalMaterial;
  private grassMat: THREE.MeshStandardMaterial;

  // Batches per mesh type (trees split canopy into large=shadow / small=no-shadow)
  private pineTrunkMesh: THREE.InstancedMesh | null = null;
  private pineCanopyLargeMesh: THREE.InstancedMesh | null = null;
  private pineCanopySmallMesh: THREE.InstancedMesh | null = null;

  private broadTrunkMesh: THREE.InstancedMesh | null = null;
  private broadCanopyLargeMesh: THREE.InstancedMesh | null = null;
  private broadCanopySmallMesh: THREE.InstancedMesh | null = null;

  private blossomTrunkMesh: THREE.InstancedMesh | null = null;
  private blossomCanopyLargeMesh: THREE.InstancedMesh | null = null;
  private blossomCanopySmallMesh: THREE.InstancedMesh | null = null;

  private palmTrunkMesh: THREE.InstancedMesh | null = null;
  private palmCanopyLargeMesh: THREE.InstancedMesh | null = null;
  private palmCanopySmallMesh: THREE.InstancedMesh | null = null;

  private bushMesh: THREE.InstancedMesh | null = null;
  private rockMesh: THREE.InstancedMesh | null = null;
  private mushroomStemMesh: THREE.InstancedMesh | null = null;
  private mushroomCapMesh: THREE.InstancedMesh | null = null;
  private crystalMesh: THREE.InstancedMesh | null = null;
  private grassMesh: THREE.InstancedMesh | null = null;

  // Scratch math (zero per-frame GC)
  private tmpMat = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();
  private tmpScale = new THREE.Vector3();
  private tmpEuler = new THREE.Euler();
  private tmpQuat = new THREE.Quaternion();
  private tmpColor = new THREE.Color();

  // Capacity headroom so runtime Flora Bloom adds instances without reallocating GPU buffers
  private pineCap = 0;
  private broadCap = 0;
  private bushCap = 0;
  private grassCap = 0;
  private blossomCap = 0;
  private palmCap = 0;
  private mushroomCap = 0;
  private rockCap = 0;
  private crystalCap = 0;

  public stats: PropBatchStats = {
    totalSlots: 0,
    drawCallCount: 0,
    shadowCastingInstances: 0,
    countsByKind: {
      pine: 0,
      broad: 0,
      blossom: 0,
      bush: 0,
      palm: 0,
      mushroom: 0,
      rock: 0,
      crystal: 0,
      grass: 0,
    },
  };

  constructor(scene: THREE.Scene, isSoftwareGl: boolean, pbr: BuildingPBRSet) {
    this.scene = scene;
    this.isSoftwareGl = isSoftwareGl;

    const woodPBR = pbr.wood;
    const stonePBR = pbr.stone;

    this.trunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodPBR.map,
      bumpMap: woodPBR.bumpMap,
      bumpScale: 0.08,
      roughnessMap: woodPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      vertexColors: true,
    });

    this.foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.0,
      envMapIntensity: 0.32,
      vertexColors: true,
      flatShading: true,
    });

    this.blossomMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.0,
      envMapIntensity: 0.35,
      emissive: 0x3a1020,
      emissiveIntensity: 0.08,
      vertexColors: true,
      flatShading: true,
    });

    this.rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: stonePBR.bumpMap,
      bumpScale: 0.14,
      roughnessMap: stonePBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.38,
      vertexColors: true,
      flatShading: true,
    });

    this.mushroomStemMat = new THREE.MeshStandardMaterial({
      color: 0xe8dff0,
      roughness: 0.85,
    });

    this.mushroomCapMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x381260,
      emissiveIntensity: 0.55,
      roughness: 0.55,
      vertexColors: true,
    });

    this.crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x2fd6b8,
      emissiveIntensity: 1.15,
      roughness: 0.14,
      metalness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      vertexColors: true,
    });

    this.grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    this.ownedMats.push(
      this.trunkMat,
      this.foliageMat,
      this.blossomMat,
      this.rockMat,
      this.mushroomStemMat,
      this.mushroomCapMat,
      this.crystalMat,
      this.grassMat
    );
  }

  private addBatch(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    capacity: number,
    castShadow: boolean,
    receiveShadow: boolean
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, capacity));
    mesh.count = 0;
    mesh.castShadow = castShadow && !this.isSoftwareGl;
    mesh.receiveShadow = receiveShadow;
    this.scene.add(mesh);
    this.ownedMeshes.push(mesh);
    return mesh;
  }

  public clearBatches(): void {
    for (const m of this.ownedMeshes) {
      this.scene.remove(m);
      m.dispose();
    }
    this.ownedMeshes.length = 0;

    for (const g of this.ownedGeos) {
      g.dispose();
    }
    this.ownedGeos.length = 0;

    this.pineTrunkMesh = null;
    this.pineCanopyLargeMesh = null;
    this.pineCanopySmallMesh = null;
    this.broadTrunkMesh = null;
    this.broadCanopyLargeMesh = null;
    this.broadCanopySmallMesh = null;
    this.blossomTrunkMesh = null;
    this.blossomCanopyLargeMesh = null;
    this.blossomCanopySmallMesh = null;
    this.palmTrunkMesh = null;
    this.palmCanopyLargeMesh = null;
    this.palmCanopySmallMesh = null;
    this.bushMesh = null;
    this.rockMesh = null;
    this.mushroomStemMesh = null;
    this.mushroomCapMesh = null;
    this.crystalMesh = null;
    this.grassMesh = null;

    this.stats.totalSlots = 0;
    this.stats.drawCallCount = 0;
    this.stats.shadowCastingInstances = 0;
  }

  public build(slots: PropLayoutSlot[], world: WorldData): void {
    this.clearBatches();

    const baseCounts: Record<PropKind, number> = {
      pine: 0,
      broad: 0,
      blossom: 0,
      bush: 0,
      palm: 0,
      mushroom: 0,
      rock: 0,
      crystal: 0,
      grass: 0,
    };
    for (const s of slots) baseCounts[s.kind]++;

    // Give dynamic Flora Bloom headroom on forest props without exceeding 1,200 cap
    this.pineCap = baseCounts.pine + 24;
    this.broadCap = baseCounts.broad + 24;
    this.bushCap = baseCounts.bush + 24;
    this.grassCap = baseCounts.grass + 32;
    this.blossomCap = Math.max(1, baseCounts.blossom);
    this.palmCap = Math.max(1, baseCounts.palm);
    this.mushroomCap = Math.max(1, baseCounts.mushroom);
    this.rockCap = Math.max(1, baseCounts.rock);
    this.crystalCap = Math.max(1, baseCounts.crystal);

    // 1) Pine tree — merged 4-tier layered conifer cones + PBR timber trunk
    if (this.pineCap > 0) {
      const trunkGeo = mergePartGeometries(
        [{ geo: new THREE.CylinderGeometry(0.12, 0.28, 1.75, 7).translate(0, 0.86, 0), shade: 0.9 }],
        true
      );
      const canopyGeo = mergePartGeometries([
        { geo: new THREE.ConeGeometry(1.38, 2.1, 8).translate(0, 1.9, 0), shade: 0.78 },
        { geo: new THREE.ConeGeometry(1.12, 1.88, 8).translate(0, 2.95, 0), shade: 0.9 },
        { geo: new THREE.ConeGeometry(0.82, 1.62, 8).translate(0, 3.92, 0), shade: 1.0 },
        { geo: new THREE.ConeGeometry(0.49, 1.32, 7).translate(0, 4.78, 0), shade: 1.1 },
      ]);
      this.ownedGeos.push(trunkGeo, canopyGeo);
      this.pineTrunkMesh = this.addBatch(trunkGeo, this.trunkMat, this.pineCap, false, true);
      this.pineCanopyLargeMesh = this.addBatch(canopyGeo, this.foliageMat, this.pineCap, true, true);
      this.pineCanopySmallMesh = this.addBatch(canopyGeo, this.foliageMat, this.pineCap, false, true);
    }

    // 2) Broadleaf tree — merged 4-lobe rounded canopy + PBR timber trunk
    if (this.broadCap > 0) {
      const trunkGeo = mergePartGeometries(
        [{ geo: new THREE.CylinderGeometry(0.15, 0.31, 1.95, 7).translate(0, 0.96, 0), shade: 0.94 }],
        true
      );
      const canopyGeo = mergePartGeometries([
        { geo: new THREE.IcosahedronGeometry(1.16, 1).scale(1.12, 0.82, 1.05).translate(0, 2.42, 0), shade: 0.88 },
        { geo: new THREE.IcosahedronGeometry(0.88, 1).scale(1.04, 0.86, 0.98).translate(0.62, 2.75, 0.35), shade: 1.02 },
        { geo: new THREE.IcosahedronGeometry(0.82, 1).scale(1.0, 0.86, 1.04).translate(-0.56, 2.58, -0.34), shade: 0.8 },
        { geo: new THREE.IcosahedronGeometry(0.68, 1).scale(1.05, 0.78, 1.0).translate(0.05, 3.22, -0.05), shade: 1.08 },
      ]);
      this.ownedGeos.push(trunkGeo, canopyGeo);
      this.broadTrunkMesh = this.addBatch(trunkGeo, this.trunkMat, this.broadCap, false, true);
      this.broadCanopyLargeMesh = this.addBatch(canopyGeo, this.foliageMat, this.broadCap, true, true);
      this.broadCanopySmallMesh = this.addBatch(canopyGeo, this.foliageMat, this.broadCap, false, true);
    }

    // 3) Blossom cluster tree (magic / sakura biome) — airy 5-cluster petal puffs
    if (baseCounts.blossom > 0) {
      const trunkGeo = mergePartGeometries(
        [
          {
            geo: new THREE.CylinderGeometry(0.11, 0.24, 1.9, 7)
              .rotateZ(0.06)
              .translate(0, 0.94, 0),
            shade: 0.76,
          },
        ],
        true
      );
      const canopyGeo = mergePartGeometries([
        { geo: new THREE.IcosahedronGeometry(1.06, 1).scale(1.18, 0.74, 1.12).translate(0, 2.48, 0), shade: 0.92 },
        { geo: new THREE.IcosahedronGeometry(0.84, 1).scale(1.12, 0.72, 1.06).translate(0.76, 2.38, 0.42), shade: 1.04 },
        { geo: new THREE.IcosahedronGeometry(0.78, 1).scale(1.08, 0.7, 1.1).translate(-0.7, 2.45, -0.36), shade: 0.86 },
        { geo: new THREE.IcosahedronGeometry(0.68, 1).scale(1.1, 0.68, 1.05).translate(-0.18, 2.98, 0.48), shade: 1.08 },
        { geo: new THREE.IcosahedronGeometry(0.62, 1).scale(1.05, 0.7, 1.08).translate(0.32, 3.06, -0.44), shade: 1.0 },
      ]);
      this.ownedGeos.push(trunkGeo, canopyGeo);
      this.blossomTrunkMesh = this.addBatch(trunkGeo, this.trunkMat, this.blossomCap, false, true);
      this.blossomCanopyLargeMesh = this.addBatch(canopyGeo, this.blossomMat, this.blossomCap, true, true);
      this.blossomCanopySmallMesh = this.addBatch(canopyGeo, this.blossomMat, this.blossomCap, false, true);
    }

    // 4) Coastal Palm tree
    if (baseCounts.palm > 0) {
      const ptGeo = new THREE.CylinderGeometry(0.09, 0.2, 2.75, 6, 4);
      const pPos = ptGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pPos.count; i++) {
        const py = pPos.getY(i) + 1.375;
        const bend = Math.pow(py / 2.75, 1.8) * 0.55;
        pPos.setX(i, pPos.getX(i) + bend);
        pPos.setY(i, py);
      }
      ptGeo.computeVertexNormals();
      const trunkGeo = mergePartGeometries([{ geo: ptGeo, shade: 0.96 }], true);
      const canopyGeo = mergePartGeometries([
        { geo: new THREE.ConeGeometry(1.45, 0.65, 6).scale(1.15, 0.72, 1.15).translate(0.55, 2.88, 0), shade: 1.0 },
        { geo: new THREE.ConeGeometry(0.95, 0.5, 6).translate(0.55, 3.12, 0), shade: 1.1 },
      ]);
      this.ownedGeos.push(trunkGeo, canopyGeo);
      this.palmTrunkMesh = this.addBatch(trunkGeo, this.trunkMat, this.palmCap, false, true);
      this.palmCanopyLargeMesh = this.addBatch(canopyGeo, this.foliageMat, this.palmCap, true, true);
      this.palmCanopySmallMesh = this.addBatch(canopyGeo, this.foliageMat, this.palmCap, false, true);
    }

    // 5) Rounded Shrub / Bush Cluster batch (no castShadow for mobile speed)
    if (this.bushCap > 0) {
      const bushGeo = mergePartGeometries([
        { geo: new THREE.IcosahedronGeometry(0.62, 1).scale(1.15, 0.78, 1.05).translate(0, 0.36, 0), shade: 0.88 },
        { geo: new THREE.IcosahedronGeometry(0.46, 1).scale(1.08, 0.78, 1.0).translate(0.42, 0.28, 0.24), shade: 1.02 },
        { geo: new THREE.IcosahedronGeometry(0.42, 1).scale(1.02, 0.8, 1.06).translate(-0.36, 0.26, -0.22), shade: 0.78 },
      ]);
      this.ownedGeos.push(bushGeo);
      this.bushMesh = this.addBatch(bushGeo, this.foliageMat, this.bushCap, false, true);
    }

    // 6) Merged Craggy Multi-Stone Rock Cluster batch (no castShadow)
    if (baseCounts.rock > 0) {
      const rockGeo = mergePartGeometries(
        [
          { geo: new THREE.DodecahedronGeometry(0.82, 0).scale(1.38, 0.62, 0.94).translate(0, 0.24, 0), shade: 1.0 },
          {
            geo: new THREE.DodecahedronGeometry(0.54, 0)
              .scale(1.15, 0.68, 0.92)
              .rotateY(0.8)
              .translate(0.68, 0.18, 0.35),
            shade: 0.84,
          },
          {
            geo: new THREE.DodecahedronGeometry(0.42, 0)
              .scale(1.1, 0.62, 1.05)
              .rotateY(-0.6)
              .translate(-0.56, 0.14, -0.32),
            shade: 0.9,
          },
        ],
        true
      );
      this.ownedGeos.push(rockGeo);
      this.rockMesh = this.addBatch(rockGeo, this.rockMat, this.rockCap, false, true);
    }

    // 7) Giant Fungal Hollow Mushrooms (no castShadow)
    if (baseCounts.mushroom > 0) {
      const stemGeo = new THREE.CylinderGeometry(0.22, 0.34, 1.65, 8);
      stemGeo.translate(0, 0.82, 0);
      const capGeo = mergePartGeometries([
        {
          geo: new THREE.SphereGeometry(1.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)
            .scale(1.05, 0.75, 1.05)
            .translate(0, 1.55, 0),
          shade: 1.0,
        },
      ]);
      this.ownedGeos.push(stemGeo, capGeo);
      this.mushroomStemMesh = this.addBatch(stemGeo, this.mushroomStemMat, this.mushroomCap, false, true);
      this.mushroomCapMesh = this.addBatch(capGeo, this.mushroomCapMat, this.mushroomCap, false, true);
    }

    // 8) Merged Clearcoat Crystal Twin Spires (no castShadow)
    if (baseCounts.crystal > 0) {
      const crystalGeo = mergePartGeometries([
        { geo: new THREE.OctahedronGeometry(0.55, 0).scale(0.65, 2.55, 0.65).translate(0, 1.12, 0), shade: 1.0 },
        {
          geo: new THREE.OctahedronGeometry(0.36, 0)
            .scale(0.6, 1.9, 0.6)
            .rotateZ(-0.36)
            .translate(0.42, 0.62, 0.22),
          shade: 0.88,
        },
      ]);
      this.ownedGeos.push(crystalGeo);
      this.crystalMesh = this.addBatch(crystalGeo, this.crystalMat, this.crystalCap, false, false);
    }

    // 9) Meadow Grass Tuft Clumps (no castShadow)
    if (this.grassCap > 0) {
      const bladePositions = new Float32Array([
        -0.36, 0.0, 0.0, 0.36, 0.0, 0.0, 0.0, 0.72, 0.06,
        -0.22, 0.0, 0.05, 0.28, 0.0, -0.05, 0.18, 0.56, 0.18,
        0.0, 0.0, -0.36, 0.0, 0.0, 0.36, -0.06, 0.68, 0.0,
        -0.05, 0.0, -0.24, 0.05, 0.0, 0.26, -0.18, 0.52, -0.14,
      ]);
      const gGeo = new THREE.BufferGeometry();
      gGeo.setAttribute('position', new THREE.BufferAttribute(bladePositions, 3));
      gGeo.computeVertexNormals();
      this.ownedGeos.push(gGeo);
      this.grassMesh = this.addBatch(gGeo, this.grassMat, this.grassCap, false, true);
    }

    this.reground(slots, world);
  }

  public reground(slots: PropLayoutSlot[], world: WorldData): void {
    let pi = 0, piL = 0, piS = 0;
    let bi = 0, biL = 0, biS = 0;
    let bli = 0, bliL = 0, bliS = 0;
    let lmi = 0, lmiL = 0, lmiS = 0;
    let bsi = 0;
    let ri = 0;
    let msi = 0;
    let ci = 0;
    let gi = 0;

    const counts: Record<PropKind, number> = {
      pine: 0,
      broad: 0,
      blossom: 0,
      bush: 0,
      palm: 0,
      mushroom: 0,
      rock: 0,
      crystal: 0,
      grass: 0,
    };

    for (const p of slots) {
      const h = sampleHeight(world, p.x, p.z);
      const lv = sampleLava(world, p.x, p.z);
      const slope = sampleSlope(world, p.x, p.z);
      const visible = h > WATER_LEVEL + 0.15 && (p.kind === 'rock' || p.kind === 'crystal' || lv < 0.35);
      const sy = visible ? p.scale : 0.0001;

      this.tmpEuler.set(p.tiltX, p.rotY, p.tiltZ);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      const baseSink = p.kind === 'grass' ? 0.05 : p.kind === 'bush' ? 0.12 : p.kind === 'rock' ? 0.28 : 0.2;
      const slopeSink = slope * (p.kind === 'rock' ? 0.85 : 0.42);
      this.tmpPos.set(p.x, visible ? h - baseSink - slopeSink : -30, p.z);
      this.tmpScale.set(sy, sy, sy);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.tmpColor.set(p.colorHex);

      const isLarge = isLargeShadowTree(p.kind, p.scale);

      if (p.kind === 'pine' && this.pineTrunkMesh && this.pineCanopyLargeMesh && this.pineCanopySmallMesh) {
        if (pi >= this.pineCap) continue;
        this.pineTrunkMesh.setMatrixAt(pi++, this.tmpMat);
        if (isLarge) {
          this.pineCanopyLargeMesh.setMatrixAt(piL, this.tmpMat);
          this.pineCanopyLargeMesh.setColorAt(piL, this.tmpColor);
          piL++;
        } else {
          this.pineCanopySmallMesh.setMatrixAt(piS, this.tmpMat);
          this.pineCanopySmallMesh.setColorAt(piS, this.tmpColor);
          piS++;
        }
        counts.pine++;
      } else if (p.kind === 'broad' && this.broadTrunkMesh && this.broadCanopyLargeMesh && this.broadCanopySmallMesh) {
        if (bi >= this.broadCap) continue;
        this.broadTrunkMesh.setMatrixAt(bi++, this.tmpMat);
        if (isLarge) {
          this.broadCanopyLargeMesh.setMatrixAt(biL, this.tmpMat);
          this.broadCanopyLargeMesh.setColorAt(biL, this.tmpColor);
          biL++;
        } else {
          this.broadCanopySmallMesh.setMatrixAt(biS, this.tmpMat);
          this.broadCanopySmallMesh.setColorAt(biS, this.tmpColor);
          biS++;
        }
        counts.broad++;
      } else if (
        p.kind === 'blossom' &&
        this.blossomTrunkMesh &&
        this.blossomCanopyLargeMesh &&
        this.blossomCanopySmallMesh
      ) {
        if (bli >= this.blossomCap) continue;
        this.blossomTrunkMesh.setMatrixAt(bli++, this.tmpMat);
        if (isLarge) {
          this.blossomCanopyLargeMesh.setMatrixAt(bliL, this.tmpMat);
          this.blossomCanopyLargeMesh.setColorAt(bliL, this.tmpColor);
          bliL++;
        } else {
          this.blossomCanopySmallMesh.setMatrixAt(bliS, this.tmpMat);
          this.blossomCanopySmallMesh.setColorAt(bliS, this.tmpColor);
          bliS++;
        }
        counts.blossom++;
      } else if (p.kind === 'palm' && this.palmTrunkMesh && this.palmCanopyLargeMesh && this.palmCanopySmallMesh) {
        if (lmi >= this.palmCap) continue;
        this.palmTrunkMesh.setMatrixAt(lmi++, this.tmpMat);
        if (isLarge) {
          this.palmCanopyLargeMesh.setMatrixAt(lmiL, this.tmpMat);
          this.palmCanopyLargeMesh.setColorAt(lmiL, this.tmpColor);
          lmiL++;
        } else {
          this.palmCanopySmallMesh.setMatrixAt(lmiS, this.tmpMat);
          this.palmCanopySmallMesh.setColorAt(lmiS, this.tmpColor);
          lmiS++;
        }
        counts.palm++;
      } else if (p.kind === 'bush' && this.bushMesh) {
        if (bsi >= this.bushCap) continue;
        this.bushMesh.setMatrixAt(bsi, this.tmpMat);
        this.bushMesh.setColorAt(bsi, this.tmpColor);
        bsi++;
        counts.bush++;
      } else if (p.kind === 'rock' && this.rockMesh) {
        if (ri >= this.rockCap) continue;
        this.rockMesh.setMatrixAt(ri, this.tmpMat);
        this.rockMesh.setColorAt(ri, this.tmpColor);
        ri++;
        counts.rock++;
      } else if (p.kind === 'mushroom' && this.mushroomStemMesh && this.mushroomCapMesh) {
        if (msi >= this.mushroomCap) continue;
        this.mushroomStemMesh.setMatrixAt(msi, this.tmpMat);
        this.mushroomCapMesh.setMatrixAt(msi, this.tmpMat);
        this.mushroomCapMesh.setColorAt(msi, this.tmpColor);
        msi++;
        counts.mushroom++;
      } else if (p.kind === 'crystal' && this.crystalMesh) {
        if (ci >= this.crystalCap) continue;
        this.crystalMesh.setMatrixAt(ci, this.tmpMat);
        this.crystalMesh.setColorAt(ci, this.tmpColor);
        ci++;
        counts.crystal++;
      } else if (p.kind === 'grass' && this.grassMesh) {
        if (gi >= this.grassCap) continue;
        this.grassMesh.setMatrixAt(gi, this.tmpMat);
        this.grassMesh.setColorAt(gi, this.tmpColor);
        gi++;
        counts.grass++;
      }
    }

    const finalize = (m: THREE.InstancedMesh | null, count: number, hasColor: boolean) => {
      if (!m) return;
      m.count = count;
      m.visible = count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (hasColor && m.instanceColor) m.instanceColor.needsUpdate = true;
      if (count > 0) m.computeBoundingSphere();
    };

    finalize(this.pineTrunkMesh, pi, false);
    finalize(this.pineCanopyLargeMesh, piL, true);
    finalize(this.pineCanopySmallMesh, piS, true);
    finalize(this.broadTrunkMesh, bi, false);
    finalize(this.broadCanopyLargeMesh, biL, true);
    finalize(this.broadCanopySmallMesh, biS, true);
    finalize(this.blossomTrunkMesh, bli, false);
    finalize(this.blossomCanopyLargeMesh, bliL, true);
    finalize(this.blossomCanopySmallMesh, bliS, true);
    finalize(this.palmTrunkMesh, lmi, false);
    finalize(this.palmCanopyLargeMesh, lmiL, true);
    finalize(this.palmCanopySmallMesh, lmiS, true);
    finalize(this.bushMesh, bsi, true);
    finalize(this.rockMesh, ri, true);
    finalize(this.mushroomStemMesh, msi, false);
    finalize(this.mushroomCapMesh, msi, true);
    finalize(this.crystalMesh, ci, true);
    finalize(this.grassMesh, gi, true);

    const drawCalls = this.ownedMeshes.filter((m) => m.visible).length;
    this.stats = {
      totalSlots: pi + bi + bli + lmi + bsi + ri + msi + ci + gi,
      drawCallCount: drawCalls,
      shadowCastingInstances: piL + biL + bliL + lmiL,
      countsByKind: counts,
    };
  }

  public setRainWetness(wetness: number): void {
    this.rockMat.roughness = THREE.MathUtils.lerp(0.9, 0.44, wetness);
    this.trunkMat.roughness = THREE.MathUtils.lerp(0.92, 0.62, wetness);
    this.foliageMat.roughness = THREE.MathUtils.lerp(0.8, 0.56, wetness);
  }

  public dispose(): void {
    this.clearBatches();
    for (const m of this.ownedMats) {
      m.dispose();
    }
    this.ownedMats.length = 0;
  }
}
