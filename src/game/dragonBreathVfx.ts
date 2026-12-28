import * as THREE from 'three';
import {
  DRAGON_BREATH_DURATION,
  DRAGON_SCORCH_LIFETIME,
  DRAGON_SPRITE_LIFETIME,
  DragonBreathPhase,
  computeConeSpan,
  computeSpriteLifecycle,
} from './dragonBreath';

const MAX_CONES = 8;
const FIRE_SPRITE_POOL = 220;
const SMOKE_SPRITE_POOL = 180;
const SCORCH_POOL_SIZE = 28;

interface SpriteSlot {
  active: boolean;
  age: number;
  lifetime: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  baseAlpha: number;
  r: number;
  g: number;
  b: number;
}

interface ScorchSlot {
  active: boolean;
  age: number;
  lifetime: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  yaw: number;
}

export interface DragonBreathVfxInput {
  id: number;
  phase: DragonBreathPhase;
  timer: number;
  mouthX: number;
  mouthY: number;
  mouthZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  groundYAtTarget: number;
  scale: number;
}

function createSoftCircleTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 1, half, half, half);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.86)');
  g.addColorStop(0.68, 'rgba(255,255,255,0.34)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScorchDecalTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 4, half, half, half);
  g.addColorStop(0.0, 'rgba(10, 7, 6, 0.92)');
  g.addColorStop(0.45, 'rgba(20, 15, 13, 0.78)');
  g.addColorStop(0.76, 'rgba(34, 27, 23, 0.38)');
  g.addColorStop(1.0, 'rgba(34, 27, 23, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle irregular soot streaks so scorch marks look organic
  let seed = 9187;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2;
    const dist = 10 + rnd() * 34;
    const rx = half + Math.cos(a) * dist;
    const ry = half + Math.sin(a) * dist;
    const rad = 5 + rnd() * 12;
    ctx.fillStyle = `rgba(12, 9, 8, ${0.18 + rnd() * 0.22})`;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBreathConeShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uSeed: { value: 0 },
      uProgress: { value: 0.5 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        float t = 1.0 - uv.y; // 0 at mouth, 1 at ground tip
        // Organic turbulent flame swell + lateral wave so silhouette never reads as a rigid cone
        float swell = sin(t * 7.5 - uTime * 11.0 + uSeed) * 0.14 * sin(t * 3.14159);
        float wobble = sin(t * 16.0 - uTime * 18.0 + uSeed * 1.3) * 0.11 * t;
        float wobble2 = cos(uv.x * 18.849 + t * 11.0 - uTime * 14.0) * 0.09 * t;
        vec3 displaced = position + normal * (swell + wobble + wobble2);

        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vNormalDir = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uSeed;
      uniform float uProgress;
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbmFlame(vec2 p) {
        float n = 0.0;
        n += 0.56 * valueNoise(p);
        n += 0.30 * valueNoise(p * 2.18 + vec2(1.7, -3.1));
        n += 0.14 * valueNoise(p * 4.45 + vec2(-2.4, 1.9));
        return n;
      }

      void main() {
        float t = clamp(1.0 - vUv.y, 0.0, 1.0); // 0 mouth -> 1 ground tip

        // Seamless radial wrap + fast scrolling axial noise
        float radialAngle = vUv.x * 6.283185;
        vec2 radialWrap = vec2(cos(radialAngle), sin(radialAngle)) * 1.35;
        vec2 scrollUv1 = vec2(radialWrap.x * 1.4 + radialWrap.y * 0.6, t * 4.8 - uTime * 5.2 + uSeed);
        vec2 scrollUv2 = vec2(radialWrap.y * 2.2 - radialWrap.x * 0.8, t * 8.6 - uTime * 8.4 + uSeed * 1.7);
        float n1 = fbmFlame(scrollUv1);
        float n2 = fbmFlame(scrollUv2);
        float flameNoise = n1 * 0.62 + n2 * 0.38;

        float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
        float edgeSoft = pow(clamp(ndotv, 0.0, 1.0), 1.35);

        // Linear-calibrated fire palette (#fff3b0 core -> #ff7b00 orange -> #d00000 deep red tip)
        // Low blue outside the hot inner core keeps flame saturated even over bright cyan sky
        vec3 coreCol = vec3(1.0, 0.86, 0.32);
        vec3 midCol = vec3(1.0, 0.21, 0.004);
        vec3 tipCol = vec3(0.70, 0.006, 0.0);

        float heat = clamp((1.0 - t * 0.88) * 0.56 + edgeSoft * 0.34 + (flameNoise - 0.45) * 0.55, 0.0, 1.0);
        vec3 col = mix(tipCol, midCol, smoothstep(0.12, 0.54, heat));
        col = mix(col, coreCol, smoothstep(0.62, 0.94, heat));

        // Turbulent fiery tongues & clean soft silhouette
        float tongueMask = smoothstep(0.16, 0.82, flameNoise + (1.0 - t) * 0.22 + edgeSoft * 0.16);
        float mouthFade = smoothstep(0.0, 0.05, t);
        float tipCutoff = smoothstep(1.0, 0.62 - flameNoise * 0.26, t);
        float streamEnv = smoothstep(0.0, 0.06, uProgress) * smoothstep(1.0, 0.88, uProgress);

        float alpha = (0.30 + tongueMask * 0.70) * edgeSoft * mouthFade * tipCutoff * streamEnv * uIntensity;
        gl_FragColor = vec4(col * (1.45 + heat * 0.75), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createInstancedSpriteMaterial(
  tex: THREE.CanvasTexture,
  blending: THREE.Blending
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
    },
    vertexShader: `
      attribute float aAlpha;
      attribute vec3 aColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        vColor = aColor;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec4 texel = texture2D(uMap, vUv);
        float a = texel.a * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor * texel.rgb, a);
      }
    `,
    transparent: true,
    blending,
    depthWrite: false,
  });
}

export class DragonBreathVfx {
  private scene: THREE.Scene;
  private softCircleTex: THREE.CanvasTexture;
  private scorchTex: THREE.CanvasTexture;

  // Pre-allocated cone pool
  private coneGeo: THREE.CylinderGeometry;
  private cones: Array<{ mesh: THREE.Mesh; mat: THREE.ShaderMaterial }> = [];

  // Pre-allocated billboard fire & dark smoke sprite pools
  private quadGeo: THREE.PlaneGeometry;
  private fireMat: THREE.ShaderMaterial;
  private smokeMat: THREE.ShaderMaterial;
  private fireMesh: THREE.InstancedMesh;
  private smokeMesh: THREE.InstancedMesh;
  private fireAlphaAttr: THREE.InstancedBufferAttribute;
  private fireColorAttr: THREE.InstancedBufferAttribute;
  private smokeAlphaAttr: THREE.InstancedBufferAttribute;
  private smokeColorAttr: THREE.InstancedBufferAttribute;
  private fireSlots: SpriteSlot[] = [];
  private smokeSlots: SpriteSlot[] = [];
  private fireCursor = 0;
  private smokeCursor = 0;

  // Shared pooled impact PointLight (#ff7b00, intensity 4, distance 14)
  private impactLight: THREE.PointLight;

  // Pre-allocated fading dark scorch decal disc pool
  private scorchGeo: THREE.CircleGeometry;
  private scorchMat: THREE.ShaderMaterial;
  private scorchMesh: THREE.InstancedMesh;
  private scorchAlphaAttr: THREE.InstancedBufferAttribute;
  private scorchColorAttr: THREE.InstancedBufferAttribute;
  private scorchSlots: ScorchSlot[] = [];
  private scorchCursor = 0;

  // Per-dragon emission accumulators (zero GC)
  private fireAccum = new Map<number, number>();
  private smokeAccum = new Map<number, number>();
  private sparkAccum = new Map<number, number>();
  private scorchAccum = new Map<number, number>();

  // Scratch math objects (zero allocations per frame)
  private tmpMat = new THREE.Matrix4();
  private tmpPos = new THREE.Vector3();
  private tmpScale = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private tmpTarget = new THREE.Vector3();
  private scorchQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

  public activeConeCount = 0;
  public activeFireSprites = 0;
  public activeSmokeSprites = 0;
  public activeScorchCount = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.softCircleTex = createSoftCircleTexture();
    this.scorchTex = createScorchDecalTexture();

    // 1) Pre-allocated tapered cone pool: mouth at local (0,0,0), wide tip at local (0,0,+1)
    this.coneGeo = new THREE.CylinderGeometry(0.16, 1.48, 1.0, 22, 12, true);
    this.coneGeo.translate(0, -0.5, 0);
    this.coneGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < MAX_CONES; i++) {
      const mat = createBreathConeShaderMaterial();
      const mesh = new THREE.Mesh(this.coneGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      scene.add(mesh);
      this.cones.push({ mesh, mat });
    }

    // 2) Pre-allocated soft-circle fire & dark smoke sprite InstancedMesh pools
    this.quadGeo = new THREE.PlaneGeometry(1, 1);

    const fireAlphas = new Float32Array(FIRE_SPRITE_POOL);
    const fireColors = new Float32Array(FIRE_SPRITE_POOL * 3);
    this.fireAlphaAttr = new THREE.InstancedBufferAttribute(fireAlphas, 1);
    this.fireAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.fireColorAttr = new THREE.InstancedBufferAttribute(fireColors, 3);
    this.fireColorAttr.setUsage(THREE.DynamicDrawUsage);

    const fireGeo = this.quadGeo.clone();
    fireGeo.setAttribute('aAlpha', this.fireAlphaAttr);
    fireGeo.setAttribute('aColor', this.fireColorAttr);
    this.fireMat = createInstancedSpriteMaterial(this.softCircleTex, THREE.AdditiveBlending);
    this.fireMesh = new THREE.InstancedMesh(fireGeo, this.fireMat, FIRE_SPRITE_POOL);
    this.fireMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fireMesh.frustumCulled = false;
    this.fireMesh.renderOrder = 7;

    for (let i = 0; i < FIRE_SPRITE_POOL; i++) {
      this.fireSlots.push({
        active: false,
        age: 0,
        lifetime: DRAGON_SPRITE_LIFETIME,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.4,
        endScale: 1.5,
        baseAlpha: 0.9,
        r: 1,
        g: 0.5,
        b: 0,
      });
      this.tmpMat.makeScale(0, 0, 0);
      this.fireMesh.setMatrixAt(i, this.tmpMat);
    }
    scene.add(this.fireMesh);

    const smokeAlphas = new Float32Array(SMOKE_SPRITE_POOL);
    const smokeColors = new Float32Array(SMOKE_SPRITE_POOL * 3);
    this.smokeAlphaAttr = new THREE.InstancedBufferAttribute(smokeAlphas, 1);
    this.smokeAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.smokeColorAttr = new THREE.InstancedBufferAttribute(smokeColors, 3);
    this.smokeColorAttr.setUsage(THREE.DynamicDrawUsage);

    const smokeGeo = this.quadGeo.clone();
    smokeGeo.setAttribute('aAlpha', this.smokeAlphaAttr);
    smokeGeo.setAttribute('aColor', this.smokeColorAttr);
    this.smokeMat = createInstancedSpriteMaterial(this.softCircleTex, THREE.NormalBlending);
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, this.smokeMat, SMOKE_SPRITE_POOL);
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.renderOrder = 5;

    for (let i = 0; i < SMOKE_SPRITE_POOL; i++) {
      this.smokeSlots.push({
        active: false,
        age: 0,
        lifetime: DRAGON_SPRITE_LIFETIME,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.6,
        endScale: 2.3,
        baseAlpha: 0.58,
        r: 0.14,
        g: 0.11,
        b: 0.1,
      });
      this.tmpMat.makeScale(0, 0, 0);
      this.smokeMesh.setMatrixAt(i, this.tmpMat);
    }
    scene.add(this.smokeMesh);

    // 3) One shared pooled PointLight (#ff7b00, intensity 4, distance 14)
    this.impactLight = new THREE.PointLight(0xff7b00, 0, 14, 1.5);
    this.impactLight.visible = false;
    scene.add(this.impactLight);

    // 4) Pre-allocated fading dark scorch decal disc pool
    this.scorchGeo = new THREE.CircleGeometry(1.0, 22);
    this.scorchGeo.rotateX(-Math.PI / 2);

    const scorchAlphas = new Float32Array(SCORCH_POOL_SIZE);
    const scorchColors = new Float32Array(SCORCH_POOL_SIZE * 3);
    this.scorchAlphaAttr = new THREE.InstancedBufferAttribute(scorchAlphas, 1);
    this.scorchAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.scorchColorAttr = new THREE.InstancedBufferAttribute(scorchColors, 3);
    this.scorchColorAttr.setUsage(THREE.DynamicDrawUsage);

    this.scorchGeo.setAttribute('aAlpha', this.scorchAlphaAttr);
    this.scorchGeo.setAttribute('aColor', this.scorchColorAttr);
    this.scorchMat = createInstancedSpriteMaterial(this.scorchTex, THREE.NormalBlending);
    this.scorchMat.polygonOffset = true;
    this.scorchMat.polygonOffsetFactor = -4;
    this.scorchMat.polygonOffsetUnits = -4;

    this.scorchMesh = new THREE.InstancedMesh(this.scorchGeo, this.scorchMat, SCORCH_POOL_SIZE);
    this.scorchMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scorchMesh.frustumCulled = false;
    this.scorchMesh.renderOrder = 3;

    for (let i = 0; i < SCORCH_POOL_SIZE; i++) {
      this.scorchSlots.push({
        active: false,
        age: 0,
        lifetime: DRAGON_SCORCH_LIFETIME,
        x: 0,
        y: -100,
        z: 0,
        radius: 2.5,
        yaw: 0,
      });
      this.tmpMat.makeScale(0, 0, 0);
      this.scorchMesh.setMatrixAt(i, this.tmpMat);
    }
    scene.add(this.scorchMesh);
  }

  private spawnFireSprite(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    lifetime: number,
    baseAlpha: number,
    r: number,
    g: number,
    b: number
  ): void {
    const slot = this.fireSlots[this.fireCursor];
    this.fireCursor = (this.fireCursor + 1) % FIRE_SPRITE_POOL;
    slot.active = true;
    slot.age = 0;
    slot.lifetime = lifetime;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.baseAlpha = baseAlpha;
    slot.r = r;
    slot.g = g;
    slot.b = b;
  }

  private spawnSmokeSprite(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    baseAlpha: number
  ): void {
    const slot = this.smokeSlots[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % SMOKE_SPRITE_POOL;
    slot.active = true;
    slot.age = 0;
    slot.lifetime = DRAGON_SPRITE_LIFETIME;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.baseAlpha = baseAlpha;
    const shade = 0.05 + Math.random() * 0.08;
    slot.r = shade + 0.02;
    slot.g = shade + 0.008;
    slot.b = shade;
  }

  private stampScorch(x: number, y: number, z: number, radius: number): void {
    const slot = this.scorchSlots[this.scorchCursor];
    this.scorchCursor = (this.scorchCursor + 1) % SCORCH_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.lifetime = DRAGON_SCORCH_LIFETIME;
    slot.x = x;
    slot.y = y + 0.1;
    slot.z = z;
    slot.radius = radius;
    slot.yaw = Math.random() * Math.PI * 2;
  }

  public clearTransient(): void {
    for (const c of this.cones) c.mesh.visible = false;
    this.impactLight.visible = false;
    this.impactLight.intensity = 0;
    for (const s of this.fireSlots) s.active = false;
    for (const s of this.smokeSlots) s.active = false;
    for (const d of this.scorchSlots) d.active = false;
    this.fireAccum.clear();
    this.smokeAccum.clear();
    this.sparkAccum.clear();
    this.scorchAccum.clear();
  }

  public update(
    dt: number,
    elapsedTime: number,
    camera: THREE.Camera,
    dragons: DragonBreathVfxInput[]
  ): void {
    let coneIdx = 0;
    let lightPlaced = false;
    let activeLightX = 0;
    let activeLightY = 0;
    let activeLightZ = 0;

    for (const d of dragons) {
      if (d.phase === 'telegraph') {
        // 1) Telegraph rising tiny sparks around mouth socket
        const prev = this.sparkAccum.get(d.id) ?? 0;
        let acc = prev + dt * 28;
        while (acc >= 1) {
          acc -= 1;
          const jx = (Math.random() - 0.5) * 0.45;
          const jy = (Math.random() - 0.5) * 0.35;
          const jz = (Math.random() - 0.5) * 0.45;
          const hot = Math.random();
          this.spawnFireSprite(
            d.mouthX + jx,
            d.mouthY + jy,
            d.mouthZ + jz,
            (Math.random() - 0.5) * 1.4,
            1.8 + Math.random() * 2.2,
            (Math.random() - 0.5) * 1.4,
            0.18,
            0.42,
            0.42,
            0.95,
            1.0,
            hot > 0.4 ? 0.88 : 0.52,
            hot > 0.4 ? 0.48 : 0.08
          );
        }
        this.sparkAccum.set(d.id, acc);
      } else if (d.phase === 'active') {
        const span = computeConeSpan(
          d.mouthX,
          d.mouthY,
          d.mouthZ,
          d.targetX,
          d.targetY,
          d.targetZ
        );

        // 2) Active tapered fire breath cone with scrolling noise shader
        if (coneIdx < MAX_CONES) {
          const slot = this.cones[coneIdx++];
          slot.mesh.visible = true;
          slot.mesh.position.set(d.mouthX, d.mouthY, d.mouthZ);
          this.tmpTarget.set(d.targetX, d.targetY, d.targetZ);
          slot.mesh.lookAt(this.tmpTarget);
          const spread = Math.max(0.85, d.scale * 0.72);
          slot.mesh.scale.set(spread, spread, span.length);

          slot.mat.uniforms.uTime.value = elapsedTime;
          slot.mat.uniforms.uIntensity.value = 1.0;
          slot.mat.uniforms.uSeed.value = (d.id % 97) * 1.37;
          slot.mat.uniforms.uProgress.value = Math.min(1, Math.max(0, d.timer / DRAGON_BREATH_DURATION));
        }

        // 3) Emit 60..90 combined soft-circle fire & dark smoke sprites along the cone axis (0.6s life)
        // ~80 fire/sec + ~48 smoke/sec * 0.6s ≈ 77 live sprites per active breath stream
        let fAcc = (this.fireAccum.get(d.id) ?? 0) + dt * 80;
        while (fAcc >= 1) {
          fAcc -= 1;
          const u = 0.06 + Math.random() * 0.93;
          const radius = THREE.MathUtils.lerp(0.16, 1.28, u);
          const ang = Math.random() * Math.PI * 2;
          const px = d.mouthX + span.dx * span.length * u + Math.cos(ang) * radius * 0.48;
          const py = d.mouthY + span.dy * span.length * u + (Math.random() - 0.5) * radius * 0.48;
          const pz = d.mouthZ + span.dz * span.length * u + Math.sin(ang) * radius * 0.48;

          // Saturated linear color gradient along cone axis: #fff3b0 -> #ff7b00 -> #d00000
          let r = 1.0;
          let g = 0.85;
          let b = 0.28;
          if (u > 0.62) {
            r = 0.78;
            g = 0.04 + (1 - u) * 0.18;
            b = 0.005;
          } else if (u > 0.26) {
            r = 1.0;
            g = 0.19 + (0.62 - u) * 0.45;
            b = 0.005;
          }

          this.spawnFireSprite(
            px,
            py,
            pz,
            span.dx * 2.5 + (Math.random() - 0.5) * 1.6,
            2.4 + Math.random() * 2.5,
            span.dz * 2.5 + (Math.random() - 0.5) * 1.6,
            0.5 + u * 0.45,
            1.65 + u * 1.25,
            DRAGON_SPRITE_LIFETIME,
            0.94,
            r,
            g,
            b
          );
        }
        this.fireAccum.set(d.id, fAcc);

        let sAcc = (this.smokeAccum.get(d.id) ?? 0) + dt * 48;
        while (sAcc >= 1) {
          sAcc -= 1;
          const u = 0.35 + Math.random() * 0.65;
          const spread = THREE.MathUtils.lerp(0.4, 1.7, u);
          const px = d.mouthX + span.dx * span.length * u + (Math.random() - 0.5) * spread;
          const py = d.mouthY + span.dy * span.length * u + (Math.random() - 0.5) * spread * 0.42;
          const pz = d.mouthZ + span.dz * span.length * u + (Math.random() - 0.5) * spread;
          this.spawnSmokeSprite(
            px,
            py,
            pz,
            (Math.random() - 0.5) * 1.9,
            3.0 + Math.random() * 2.5,
            (Math.random() - 0.5) * 1.9,
            0.72,
            2.65 + Math.random() * 0.9,
            0.76
          );
        }
        this.smokeAccum.set(d.id, sAcc);

        // 4a) Shared impact PointLight (#ff7b00, intensity 4, distance 14)
        if (!lightPlaced) {
          lightPlaced = true;
          activeLightX = d.targetX;
          activeLightY = d.groundYAtTarget + 1.05;
          activeLightZ = d.targetZ;
        }

        // 4b) Stamp dark scorch decal disc on terrain underneath impact point
        let scAcc = (this.scorchAccum.get(d.id) ?? 1.0) + dt * 3.8;
        if (scAcc >= 1) {
          scAcc -= 1;
          this.stampScorch(
            d.targetX + (Math.random() - 0.5) * 0.55,
            d.groundYAtTarget,
            d.targetZ + (Math.random() - 0.5) * 0.55,
            2.6 + Math.random() * 1.0
          );
        }
        this.scorchAccum.set(d.id, scAcc);
      } else {
        this.fireAccum.set(d.id, 0);
        this.smokeAccum.set(d.id, 0);
        this.sparkAccum.set(d.id, 0);
        this.scorchAccum.set(d.id, 1.0); // ready to stamp immediately on next active frame
      }
    }

    for (let i = coneIdx; i < MAX_CONES; i++) {
      this.cones[i].mesh.visible = false;
    }
    this.activeConeCount = coneIdx;

    if (lightPlaced) {
      this.impactLight.visible = true;
      this.impactLight.position.set(activeLightX, activeLightY, activeLightZ);
      this.impactLight.intensity = 4.0;
    } else {
      this.impactLight.visible = false;
      this.impactLight.intensity = 0;
    }

    // Update billboarded fire & dark smoke sprite pools
    this.tmpQuat.copy(camera.quaternion);
    let liveFire = 0;
    const fAlphas = this.fireAlphaAttr.array as Float32Array;
    const fColors = this.fireColorAttr.array as Float32Array;

    for (let i = 0; i < FIRE_SPRITE_POOL; i++) {
      const s = this.fireSlots[i];
      if (!s.active) {
        this.tmpMat.makeScale(0, 0, 0);
        this.fireMesh.setMatrixAt(i, this.tmpMat);
        fAlphas[i] = 0;
        continue;
      }
      s.age += dt;
      const life = computeSpriteLifecycle(s.age, s.lifetime, s.startScale, s.endScale);
      if (!life.alive) {
        s.active = false;
        this.tmpMat.makeScale(0, 0, 0);
        this.fireMesh.setMatrixAt(i, this.tmpMat);
        fAlphas[i] = 0;
        continue;
      }
      liveFire++;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      this.tmpPos.set(s.x, s.y, s.z);
      this.tmpScale.set(life.scale, life.scale, life.scale);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.fireMesh.setMatrixAt(i, this.tmpMat);
      fAlphas[i] = life.alpha * s.baseAlpha;
      fColors[i * 3] = s.r;
      fColors[i * 3 + 1] = s.g;
      fColors[i * 3 + 2] = s.b;
    }
    this.fireMesh.instanceMatrix.needsUpdate = true;
    this.fireAlphaAttr.needsUpdate = true;
    this.fireColorAttr.needsUpdate = true;
    this.activeFireSprites = liveFire;

    let liveSmoke = 0;
    const sAlphas = this.smokeAlphaAttr.array as Float32Array;
    const sColors = this.smokeColorAttr.array as Float32Array;

    for (let i = 0; i < SMOKE_SPRITE_POOL; i++) {
      const s = this.smokeSlots[i];
      if (!s.active) {
        this.tmpMat.makeScale(0, 0, 0);
        this.smokeMesh.setMatrixAt(i, this.tmpMat);
        sAlphas[i] = 0;
        continue;
      }
      s.age += dt;
      const life = computeSpriteLifecycle(s.age, s.lifetime, s.startScale, s.endScale);
      if (!life.alive) {
        s.active = false;
        this.tmpMat.makeScale(0, 0, 0);
        this.smokeMesh.setMatrixAt(i, this.tmpMat);
        sAlphas[i] = 0;
        continue;
      }
      liveSmoke++;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      this.tmpPos.set(s.x, s.y, s.z);
      this.tmpScale.set(life.scale, life.scale, life.scale);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.smokeMesh.setMatrixAt(i, this.tmpMat);
      sAlphas[i] = life.alpha * s.baseAlpha;
      sColors[i * 3] = s.r;
      sColors[i * 3 + 1] = s.g;
      sColors[i * 3 + 2] = s.b;
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    this.smokeAlphaAttr.needsUpdate = true;
    this.smokeColorAttr.needsUpdate = true;
    this.activeSmokeSprites = liveSmoke;

    // Update fading dark scorch decal discs
    let liveScorch = 0;
    const scAlphas = this.scorchAlphaAttr.array as Float32Array;
    const scColors = this.scorchColorAttr.array as Float32Array;

    for (let i = 0; i < SCORCH_POOL_SIZE; i++) {
      const d = this.scorchSlots[i];
      if (!d.active) {
        this.tmpMat.makeScale(0, 0, 0);
        this.scorchMesh.setMatrixAt(i, this.tmpMat);
        scAlphas[i] = 0;
        continue;
      }
      d.age += dt;
      if (d.age >= d.lifetime) {
        d.active = false;
        this.tmpMat.makeScale(0, 0, 0);
        this.scorchMesh.setMatrixAt(i, this.tmpMat);
        scAlphas[i] = 0;
        continue;
      }
      liveScorch++;
      const t = d.age / d.lifetime;
      const fade = 1.0 - t * t;
      this.tmpPos.set(d.x, d.y, d.z);
      this.tmpScale.set(d.radius, 1, d.radius);
      this.tmpMat.compose(this.tmpPos, this.scorchQuat, this.tmpScale);
      this.scorchMesh.setMatrixAt(i, this.tmpMat);
      scAlphas[i] = fade * 0.94;
      scColors[i * 3] = 1.0;
      scColors[i * 3 + 1] = 1.0;
      scColors[i * 3 + 2] = 1.0;
    }
    this.scorchMesh.instanceMatrix.needsUpdate = true;
    this.scorchAlphaAttr.needsUpdate = true;
    this.scorchColorAttr.needsUpdate = true;
    this.activeScorchCount = liveScorch;
  }

  public dispose(): void {
    for (const c of this.cones) {
      this.scene.remove(c.mesh);
      c.mat.dispose();
    }
    this.coneGeo.dispose();

    this.scene.remove(this.fireMesh);
    this.fireMesh.geometry.dispose();
    this.fireMat.dispose();

    this.scene.remove(this.smokeMesh);
    this.smokeMesh.geometry.dispose();
    this.smokeMat.dispose();

    this.quadGeo.dispose();

    this.scene.remove(this.impactLight);

    this.scene.remove(this.scorchMesh);
    this.scorchGeo.dispose();
    this.scorchMat.dispose();

    this.softCircleTex.dispose();
    this.scorchTex.dispose();
  }
}
