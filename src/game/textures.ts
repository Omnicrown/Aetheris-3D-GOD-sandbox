import * as THREE from 'three';

function tileNoise(x: number, y: number, size: number): number {
  const u = (x / size) * Math.PI * 2;
  const v = (y / size) * Math.PI * 2;
  const n1 = Math.sin(u * 3 + Math.cos(v * 2) * 1.1) * 0.34;
  const n2 = Math.cos(v * 5 - Math.sin(u * 4) * 0.8) * 0.24;
  const n3 = Math.sin(u * 9 + v * 7 + Math.sin(u * 3 - v * 2) * 0.6) * 0.16;
  const n4 = Math.cos(u * 13 - v * 11) * 0.09;
  const n5 = Math.sin(u * 21 + v * 17) * 0.045;
  return Math.max(0, Math.min(1, 0.5 + (n1 + n2 + n3 + n4 + n5) * 0.54));
}

export interface TerrainPBRMaps {
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createTerrainPBRMaps(maxAnisotropy = 4): TerrainPBRMaps {
  const size = 256;
  const rawField = new Float32Array(size * size);
  const heightField = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      rawField[y * size + x] = tileNoise(x, y, size);
    }
  }

  // Seamless 3x3 smoothing pass eliminates pixel aliasing up close
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const yy = (y + oy + size) % size;
        for (let ox = -1; ox <= 1; ox++) {
          const xx = (x + ox + size) % size;
          const w = ox === 0 && oy === 0 ? 4 : ox === 0 || oy === 0 ? 2 : 1;
          sum += rawField[yy * size + xx] * w;
        }
      }
      heightField[y * size + x] = sum / 16;
    }
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const h = heightField[idx];
      const val = Math.floor(h * 255);
      const bi = idx * 4;
      bImg.data[bi] = val;
      bImg.data[bi + 1] = val;
      bImg.data[bi + 2] = val;
      bImg.data[bi + 3] = 255;

      // Roughness kept naturally matte (0.80..0.98) with subtle mineral glint variation
      const rv = Math.floor((0.8 + (1 - h) * 0.18) * 255);
      rImg.data[bi] = rv;
      rImg.data[bi + 1] = rv;
      rImg.data[bi + 2] = rv;
      rImg.data[bi + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Tangent-space normal map from Sobel gradients of heightField
  const normData = new Uint8Array(size * size * 4);
  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const i = (y * size + x) * 4;
      normData[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normData[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normData[i + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normData[i + 3] = 255;
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(18, 18);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(18, 18);
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = new THREE.DataTexture(normData, size, size, THREE.RGBAFormat);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(18, 18);
  normalMap.anisotropy = maxAnisotropy;
  normalMap.needsUpdate = true;

  return { bumpMap, normalMap, roughnessMap };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(6, 10, 14, 0.58)');
  grad.addColorStop(0.55, 'rgba(6, 10, 14, 0.24)');
  grad.addColorStop(1, 'rgba(6, 10, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRingTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(half, half, half * 0.72, half, half, half * 0.98);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.36)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CreatureSurfaceMaps {
  scalesBump: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
}

let cachedCreatureMaps: CreatureSurfaceMaps | null = null;

function makeRepeatingCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

export function getCreatureSurfaceMaps(): CreatureSurfaceMaps {
  if (cachedCreatureMaps) return cachedCreatureMaps;

  // Overlapping reptilian dragon scales
  const scalesBump = makeRepeatingCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, s, s);
    const cols = 8;
    const rows = 8;
    const cw = s / cols;
    const ch = s / rows;
    for (let r = -1; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const cx = (c + (r % 2 === 0 ? 0 : 0.5)) * cw;
        const cy = r * ch;
        const g = ctx.createRadialGradient(cx, cy - ch * 0.15, 1, cx, cy, cw * 0.72);
        g.addColorStop(0, '#f2f2f2');
        g.addColorStop(0.7, '#9a9a9a');
        g.addColorStop(1, '#262626');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw * 0.56, ch * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 3);

  // Soft directional animal fur / coat grain
  const furBump = makeRepeatingCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#7c7c7c';
    ctx.fillRect(0, 0, s, s);
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 650; i++) {
      const x = rnd() * s;
      const y = rnd() * s;
      const len = 5 + rnd() * 10;
      const v = Math.floor(70 + rnd() * 150);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 2.5, y + len);
      ctx.stroke();
    }
  }, 2);

  // Brushed titanium + riveted panel seams for mechs & armor
  const metalBump = makeRepeatingCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      const v = 126 + Math.floor(Math.sin(y * 1.9) * 14);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, s, 1);
    }
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, s - 8, s - 8);
    ctx.beginPath();
    ctx.moveTo(0, s / 2);
    ctx.lineTo(s, s / 2);
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.stroke();
    ctx.fillStyle = '#c8c8c8';
    for (const [rx, ry] of [[12, 12], [s - 12, 12], [12, s - 12], [s - 12, s - 12]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 2);

  // Woven cloth & grained leather
  const clothBump = makeRepeatingCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#757575';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 4) {
      ctx.fillStyle = i % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(i, 0, 2, s);
      ctx.fillRect(0, i, s, 2);
    }
  }, 2);

  cachedCreatureMaps = { scalesBump, furBump, metalBump, clothBump };
  return cachedCreatureMaps;
}

export interface MaterialPBRMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface BuildingPBRSet {
  stone: MaterialPBRMaps;
  wood: MaterialPBRMaps;
  thatch: MaterialPBRMaps;
  roofTile: MaterialPBRMaps;
  hull: MaterialPBRMaps;
  sandstone: MaterialPBRMaps;
  shinglesBlue: MaterialPBRMaps;
  shinglesTerracotta: MaterialPBRMaps;
  cobble: MaterialPBRMaps;
  plaster: MaterialPBRMaps;
  dirtPath: MaterialPBRMaps;
}

let cachedBuildingMaps: BuildingPBRSet | null = null;

function buildPBRTriple(
  size: number,
  repeat: number,
  maxAniso: number,
  draw: (
    aCtx: CanvasRenderingContext2D,
    bCtx: CanvasRenderingContext2D,
    rCtx: CanvasRenderingContext2D,
    s: number
  ) => void
): MaterialPBRMaps {
  const aC = document.createElement('canvas');
  const bC = document.createElement('canvas');
  const rC = document.createElement('canvas');
  aC.width = bC.width = rC.width = size;
  aC.height = bC.height = rC.height = size;

  draw(aC.getContext('2d')!, bC.getContext('2d')!, rC.getContext('2d')!, size);

  const map = new THREE.CanvasTexture(aC);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bC);
  const roughnessMap = new THREE.CanvasTexture(rC);

  for (const t of [map, bumpMap, roughnessMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = maxAniso;
  }
  return { map, bumpMap, roughnessMap };
}

function seededRand(seedInit: number): () => number {
  let s = seedInit;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getBuildingPBRMaps(maxAnisotropy = 4): BuildingPBRSet {
  if (cachedBuildingMaps) return cachedBuildingMaps;

  // Ashlar stone masonry with recessed mortar joints & subtle weathering
  const stone = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(4021);
    a.fillStyle = '#5c5852';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#2a2a2a';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#e8e8e8';
    r.fillRect(0, 0, s, s);

    const rows = 8;
    const rh = s / rows;
    for (let row = 0; row < rows; row++) {
      const cols = 4;
      const cw = s / cols;
      const off = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off + 2;
        const y = row * rh + 2;
        const w = cw - 4;
        const h = rh - 4;
        const v = 165 + Math.floor(rnd() * 48);
        const warm = Math.floor((rnd() - 0.5) * 14);
        a.fillStyle = `rgb(${v + warm},${v},${v - warm * 0.5})`;
        a.fillRect(x, y, w, h);

        const bv = 175 + Math.floor(rnd() * 65);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        b.fillRect(x, y, w, h);

        const rv = 190 + Math.floor(rnd() * 45);
        r.fillStyle = `rgb(${rv},${rv},${rv})`;
        r.fillRect(x, y, w, h);

        // Subtle stone chip speckles
        for (let k = 0; k < 10; k++) {
          const sx = x + rnd() * w;
          const sy = y + rnd() * h;
          const shade = rnd() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
          a.fillStyle = shade;
          a.fillRect(sx, sy, 3 + rnd() * 5, 2 + rnd() * 4);
        }
      }
    }
  });

  // Aged timber planks & grain
  const wood = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(8123);
    a.fillStyle = '#4e3522';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#383838';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#d8d8d8';
    r.fillRect(0, 0, s, s);

    const planks = 6;
    const ph = s / planks;
    for (let p = 0; p < planks; p++) {
      const y = p * ph + 1;
      const baseR = 128 + Math.floor(rnd() * 34);
      const baseG = 92 + Math.floor(rnd() * 24);
      const baseB = 58 + Math.floor(rnd() * 18);
      a.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      a.fillRect(0, y, s, ph - 2);

      b.fillStyle = `rgb(${150 + Math.floor(rnd() * 40)},${150},${150})`;
      b.fillRect(0, y, s, ph - 2);

      for (let g = 0; g < 18; g++) {
        const gy = y + rnd() * (ph - 4);
        a.fillStyle = g % 2 === 0 ? 'rgba(30,15,5,0.18)' : 'rgba(230,190,145,0.12)';
        a.fillRect(0, gy, s, 1 + rnd() * 1.5);
        b.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.12)';
        b.fillRect(0, gy, s, 1);
      }

      const rv = 175 + Math.floor(rnd() * 55);
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fillRect(0, y, s, ph - 2);
    }
  });

  // Layered thatch / straw roof texture
  const thatch = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(3399);
    a.fillStyle = '#9c7d42';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#6c6c6c';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#ececec';
    r.fillRect(0, 0, s, s);

    for (let i = 0; i < 900; i++) {
      const x = rnd() * s;
      const y = rnd() * s;
      const len = 10 + rnd() * 20;
      const v = rnd();
      a.strokeStyle = v > 0.6 ? '#c8a762' : v > 0.3 ? '#8e6d36' : '#6f5327';
      a.lineWidth = 1.4;
      a.beginPath();
      a.moveTo(x, y);
      a.lineTo(x + (rnd() - 0.5) * 4, y + len);
      a.stroke();

      const bv = Math.floor(90 + v * 150);
      b.strokeStyle = `rgb(${bv},${bv},${bv})`;
      b.beginPath();
      b.moveTo(x, y);
      b.lineTo(x + (rnd() - 0.5) * 4, y + len);
      b.stroke();
    }
  });

  // Overlapping slate / terracotta roof tiles
  const roofTile = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(6173);
    a.fillStyle = '#383d46';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#303030';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#a8a8a8';
    r.fillRect(0, 0, s, s);

    const rows = 8;
    const cols = 8;
    const rh = s / rows;
    const cw = s / cols;
    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const cx = col * cw + off;
        const cy = row * rh;
        const v = 135 + Math.floor(rnd() * 60);
        a.fillStyle = `rgb(${v},${v},${v})`;
        a.beginPath();
        a.roundRect(cx + 1, cy + 1, cw - 2, rh + 2, [2, 2, 10, 10]);
        a.fill();

        const bv = 140 + Math.floor(rnd() * 90);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        b.beginPath();
        b.roundRect(cx + 1, cy + 1, cw - 2, rh + 2, [2, 2, 10, 10]);
        b.fill();

        const rv = 120 + Math.floor(rnd() * 65);
        r.fillStyle = `rgb(${rv},${rv},${rv})`;
        r.fillRect(cx + 2, cy + 2, cw - 4, rh - 2);
      }
    }
  });

  // Sci-fi brushed titanium spaceship hull plating with seams & rivets
  const hull = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(9012);
    a.fillStyle = '#ced5de';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#a8a8a8';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#484848';
    r.fillRect(0, 0, s, s);

    // Subtle brushed streaks
    for (let y = 0; y < s; y += 2) {
      const dv = Math.floor((rnd() - 0.5) * 16);
      a.fillStyle = `rgb(${205 + dv},${212 + dv},${222 + dv})`;
      a.fillRect(0, y, s, 1);
    }

    // Panel grid seams
    const drawSeam = (x1: number, y1: number, x2: number, y2: number) => {
      a.strokeStyle = '#6c7785';
      a.lineWidth = 2;
      a.beginPath();
      a.moveTo(x1, y1);
      a.lineTo(x2, y2);
      a.stroke();

      b.strokeStyle = '#242424';
      b.lineWidth = 3;
      b.beginPath();
      b.moveTo(x1, y1);
      b.lineTo(x2, y2);
      b.stroke();

      r.strokeStyle = '#b8b8b8';
      r.lineWidth = 3;
      r.beginPath();
      r.moveTo(x1, y1);
      r.lineTo(x2, y2);
      r.stroke();
    };
    drawSeam(0, s / 2, s, s / 2);
    drawSeam(s / 2, 0, s / 2, s);
    drawSeam(0, 0, s, 0);
    drawSeam(0, 0, 0, s);

    // Corner rivets
    const rivets = [
      [12, 12], [s / 2 - 12, 12], [s / 2 + 12, 12], [s - 12, 12],
      [12, s / 2 - 12], [s / 2 - 12, s / 2 - 12], [s / 2 + 12, s / 2 - 12], [s - 12, s / 2 - 12],
      [12, s / 2 + 12], [s / 2 - 12, s / 2 + 12], [s / 2 + 12, s / 2 + 12], [s - 12, s / 2 + 12],
      [12, s - 12], [s / 2 - 12, s - 12], [s / 2 + 12, s - 12], [s - 12, s - 12],
    ];
    for (const [rx, ry] of rivets) {
      a.fillStyle = '#9aa6b5';
      a.beginPath();
      a.arc(rx, ry, 2.2, 0, Math.PI * 2);
      a.fill();
      b.fillStyle = '#f0f0f0';
      b.beginPath();
      b.arc(rx, ry, 2.2, 0, Math.PI * 2);
      b.fill();
    }
  });

  // 1) Warm dressed sandstone blocks (#d8c39e) with subtle mortar lines, block-by-block variation & bump map
  const sandstone = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(5117);
    a.fillStyle = '#8b795e';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#262626';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#ededed';
    r.fillRect(0, 0, s, s);

    const rows = 8;
    const cols = 4;
    const rh = s / rows;
    const cw = s / cols;
    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + off + 1.5;
        const y = row * rh + 1.5;
        const w = cw - 3;
        const h = rh - 3;

        // #d8c39e base (216, 195, 158) with subtle block-by-block warm sandstone variation
        const delta = (rnd() - 0.5) * 26;
        const warm = (rnd() - 0.5) * 10;
        const cr = Math.max(160, Math.min(242, Math.round(216 + delta + warm * 0.5)));
        const cg = Math.max(145, Math.min(224, Math.round(195 + delta)));
        const cb = Math.max(118, Math.min(188, Math.round(158 + delta - warm * 0.4)));
        a.fillStyle = `rgb(${cr},${cg},${cb})`;
        a.fillRect(x, y, w, h);

        // Subtle top bevel catchlight & bottom edge shadow on each block
        a.fillStyle = 'rgba(255, 248, 232, 0.16)';
        a.fillRect(x, y, w, 2);
        a.fillStyle = 'rgba(84, 68, 44, 0.15)';
        a.fillRect(x, y + h - 2, w, 2);

        const bv = Math.round(186 + rnd() * 58);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        b.fillRect(x, y, w, h);
        b.fillStyle = 'rgba(255,255,255,0.18)';
        b.fillRect(x, y, w, 2);
        b.fillStyle = 'rgba(0,0,0,0.22)';
        b.fillRect(x, y + h - 2, w, 2);

        const rv = Math.round(198 + rnd() * 38);
        r.fillStyle = `rgb(${rv},${rv},${rv})`;
        r.fillRect(x, y, w, h);

        // Fine sand-grain mineral flecks
        for (let k = 0; k < 8; k++) {
          const sx = x + rnd() * (w - 3);
          const sy = y + rnd() * (h - 2);
          a.fillStyle = rnd() > 0.5 ? 'rgba(255,250,238,0.10)' : 'rgba(105,86,58,0.11)';
          a.fillRect(sx, sy, 2 + rnd() * 4, 1.5 + rnd() * 2.5);
        }
      }
    }
  });

  // 2) Diamond-pattern roof shingles (#1d70b8 blue for keeps/towers, #e76f51 terracotta for cottages)
  const buildDiamondShingleTexture = (
    baseRgb: [number, number, number],
    mortarHex: string,
    seed: number,
    sharedBump?: THREE.CanvasTexture,
    sharedRough?: THREE.CanvasTexture
  ): MaterialPBRMaps => {
    const size = 256;
    const aC = document.createElement('canvas');
    aC.width = aC.height = size;
    const a = aC.getContext('2d')!;
    const needBump = !sharedBump || !sharedRough;
    const bC = needBump ? document.createElement('canvas') : null;
    const rC = needBump ? document.createElement('canvas') : null;
    if (bC && rC) {
      bC.width = bC.height = size;
      rC.width = rC.height = size;
    }
    const b = bC ? bC.getContext('2d')! : null;
    const r = rC ? rC.getContext('2d')! : null;

    const rnd = seededRand(seed);
    a.fillStyle = mortarHex;
    a.fillRect(0, 0, size, size);
    if (b && r) {
      b.fillStyle = '#242424';
      b.fillRect(0, 0, size, size);
      r.fillStyle = '#b4b4b4';
      r.fillRect(0, 0, size, size);
    }

    const cols = 6;
    const rows = 6;
    const cw = size / cols;
    const ch = size / rows;
    // Tile across wrap boundaries seamlessly
    for (let row = -1; row <= rows * 2 + 1; row++) {
      const off = (row % 2 === 0 ? 0 : cw * 0.5);
      const cy = row * (ch * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * cw + off;
        // Wrap-consistent tile key so edges match seamlessly across UV wrap
        const wr = ((row % (rows * 2)) + rows * 2) % (rows * 2);
        const wc = ((col % cols) + cols) % cols;
        const hash = Math.sin(wr * 12.9898 + wc * 78.233 + seed * 0.13) * 43758.5453;
        const tileRnd = hash - Math.floor(hash);
        const shade = (tileRnd - 0.5) * 32;
        const cr = Math.max(12, Math.min(250, Math.round(baseRgb[0] + shade)));
        const cg = Math.max(12, Math.min(250, Math.round(baseRgb[1] + shade * 0.9)));
        const cb = Math.max(12, Math.min(250, Math.round(baseRgb[2] + shade * 0.85)));

        const drawDiamond = (ctx: CanvasRenderingContext2D, pad: number) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy - ch * 0.54 + pad);
          ctx.lineTo(cx + cw * 0.52 - pad, cy);
          ctx.lineTo(cx, cy + ch * 0.54 - pad);
          ctx.lineTo(cx - cw * 0.52 + pad, cy);
          ctx.closePath();
        };

        drawDiamond(a, 1.0);
        a.fillStyle = `rgb(${cr},${cg},${cb})`;
        a.fill();
        a.strokeStyle = 'rgba(12, 16, 24, 0.34)';
        a.lineWidth = 1.4;
        a.stroke();

        // Subtle crisp upper bevel highlight on each diamond shingle
        a.beginPath();
        a.moveTo(cx - cw * 0.42, cy - 1);
        a.lineTo(cx, cy - ch * 0.44);
        a.lineTo(cx + cw * 0.42, cy - 1);
        a.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        a.lineWidth = 1.2;
        a.stroke();

        if (b && r) {
          drawDiamond(b, 1.1);
          const grad = b.createLinearGradient(cx, cy - ch * 0.5, cx, cy + ch * 0.5);
          const peak = Math.round(205 + tileRnd * 42);
          grad.addColorStop(0, `rgb(${peak},${peak},${peak})`);
          grad.addColorStop(0.6, '#9e9e9e');
          grad.addColorStop(1, '#3c3c3c');
          b.fillStyle = grad;
          b.fill();
          b.strokeStyle = '#181818';
          b.lineWidth = 1.6;
          b.stroke();

          drawDiamond(r, 1.2);
          const rv = Math.round(132 + rnd() * 44);
          r.fillStyle = `rgb(${rv},${rv},${rv})`;
          r.fill();
        }
      }
    }

    const map = new THREE.CanvasTexture(aC);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 2);
    map.anisotropy = maxAnisotropy;

    let bumpMap = sharedBump;
    let roughnessMap = sharedRough;
    if (bC && rC) {
      bumpMap = new THREE.CanvasTexture(bC);
      roughnessMap = new THREE.CanvasTexture(rC);
      for (const t of [bumpMap, roughnessMap]) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(2, 2);
        t.anisotropy = maxAnisotropy;
      }
    }
    return { map, bumpMap: bumpMap!, roughnessMap: roughnessMap! };
  };

  // #1d70b8 royal blue diamond shingles (keeps/towers)
  const shinglesBlue = buildDiamondShingleTexture([29, 112, 184], '#124675', 7019);
  // #e76f51 terracotta orange diamond shingles (cottages), sharing the exact same diamond bump & roughness maps
  const shinglesTerracotta = buildDiamondShingleTexture(
    [231, 111, 81],
    '#9a402b',
    7027,
    shinglesBlue.bumpMap,
    shinglesBlue.roughnessMap
  );

  // 3) Flat cobblestone courtyard (#8d99ae)
  const cobble = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(8841);
    a.fillStyle = '#545d6e';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#222222';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#e5e5e5';
    r.fillRect(0, 0, s, s);

    const rows = 6;
    const cols = 6;
    const rh = s / rows;
    const cw = s / cols;
    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const jx = (rnd() - 0.5) * 2.5;
        const jy = (rnd() - 0.5) * 2.5;
        const x = col * cw + off + 2.5 + jx;
        const y = row * rh + 2.5 + jy;
        const w = cw - 5;
        const h = rh - 5;
        // #8d99ae base (141, 153, 174)
        const d = (rnd() - 0.5) * 32;
        const cr = Math.max(96, Math.min(182, Math.round(141 + d)));
        const cg = Math.max(106, Math.min(194, Math.round(153 + d)));
        const cb = Math.max(122, Math.min(212, Math.round(174 + d)));
        a.fillStyle = `rgb(${cr},${cg},${cb})`;
        a.beginPath();
        a.roundRect(x, y, w, h, 5);
        a.fill();

        const bv = Math.round(170 + rnd() * 72);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        b.beginPath();
        b.roundRect(x, y, w, h, 5);
        b.fill();

        const rv = Math.round(182 + rnd() * 48);
        r.fillStyle = `rgb(${rv},${rv},${rv})`;
        r.fillRect(x, y, w, h);
      }
    }
  });

  // 4) Warm timber-and-plaster cottage walls
  const plaster = buildPBRTriple(256, 1, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(2941);
    a.fillStyle = '#efe3cc';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#e8e8e8';
    r.fillRect(0, 0, s, s);

    for (let i = 0; i < 420; i++) {
      const x = rnd() * s;
      const y = rnd() * s;
      const rad = 4 + rnd() * 14;
      a.fillStyle = rnd() > 0.5 ? 'rgba(255,250,240,0.12)' : 'rgba(176,154,122,0.11)';
      a.beginPath();
      a.arc(x, y, rad, 0, Math.PI * 2);
      a.fill();

      const bv = Math.round(108 + rnd() * 48);
      b.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      b.beginPath();
      b.arc(x, y, rad * 0.7, 0, Math.PI * 2);
      b.fill();
    }
  });

  // 5) Packed radial dirt path texture
  const dirtPath = buildPBRTriple(256, 2, maxAnisotropy, (a, b, r, s) => {
    const rnd = seededRand(6421);
    a.fillStyle = '#9b7852';
    a.fillRect(0, 0, s, s);
    b.fillStyle = '#787878';
    b.fillRect(0, 0, s, s);
    r.fillStyle = '#f2f2f2';
    r.fillRect(0, 0, s, s);

    for (let i = 0; i < 520; i++) {
      const x = rnd() * s;
      const y = rnd() * s;
      const sz = 1.5 + rnd() * 4.5;
      a.fillStyle = rnd() > 0.45 ? 'rgba(116,84,52,0.28)' : 'rgba(182,150,108,0.24)';
      a.fillRect(x, y, sz, sz * 0.8);
      const bv = Math.round(70 + rnd() * 125);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, sz, sz * 0.8);
    }
  });

  cachedBuildingMaps = {
    stone,
    wood,
    thatch,
    roofTile,
    hull,
    sandstone,
    shinglesBlue,
    shinglesTerracotta,
    cobble,
    plaster,
    dirtPath,
  };
  return cachedBuildingMaps;
}


