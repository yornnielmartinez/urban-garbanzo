import {
  CAMP_X,
  CAMP_Y,
  WORLD_H,
  WORLD_W,
  islandElevation,
  zoneAt,
} from './worldGen.ts';

// ===== DETERMINISTIC 2D VALUE NOISE & FBM =====

function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function fbm(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, y * freq);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return value / norm;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function mixRGB(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [lerp(c1[0], c2[0], k), lerp(c1[1], c2[1], k), lerp(c1[2], c2[2], k)];
}

export interface MicroProp {
  kind: 'grass' | 'fern' | 'shell' | 'pebble' | 'flower' | 'reed' | 'lily' | 'leaf_pile';
  x: number;
  y: number;
  scale: number;
  rot: number;
  seed: number;
}

export interface TerrainAssets {
  terrainCanvas: HTMLCanvasElement;
  foamPoints: { x: number; y: number; nx: number; ny: number; phase: number }[];
  microProps: MicroProp[];
}

export function bakeRealisticTerrain(): TerrainAssets {
  const scale = 2; // 1600x1200 high-detail baked island with normal/relief shading
  const tw = WORLD_W / scale;
  const th = WORLD_H / scale;
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { terrainCanvas: canvas, foamPoints: [], microProps: [] };

  const img = ctx.createImageData(tw, th);
  const data = img.data;

  // Color palette — rich organic photorealistic earthy tropical tones
  const abyssSea: [number, number, number] = [9, 28, 39];
  const deepSea: [number, number, number] = [14, 49, 64];
  const midSea: [number, number, number] = [20, 82, 94];
  const reefSea: [number, number, number] = [38, 126, 124];
  const shallowFoam: [number, number, number] = [98, 166, 158];

  const wetSand: [number, number, number] = [124, 108, 79];
  const drySand: [number, number, number] = [188, 165, 118];
  const duneSand: [number, number, number] = [204, 182, 134];

  const campEarth: [number, number, number] = [104, 92, 66];
  const campMoss: [number, number, number] = [74, 92, 56];

  const jungleDark: [number, number, number] = [34, 62, 34];
  const jungleMid: [number, number, number] = [52, 86, 44];
  const jungleBright: [number, number, number] = [76, 108, 52];

  const cliffDark: [number, number, number] = [62, 66, 65];
  const cliffMid: [number, number, number] = [94, 98, 94];
  const cliffMoss: [number, number, number] = [72, 88, 62];

  const caveDark: [number, number, number] = [44, 48, 52];
  const caveStone: [number, number, number] = [68, 73, 76];

  const mangroveWater: [number, number, number] = [36, 56, 44];
  const mangroveMud: [number, number, number] = [60, 68, 46];
  const mangroveMoss: [number, number, number] = [50, 78, 44];

  // Light direction from upper-left (NW) for realistic terrain bump-mapping
  const lx = -0.68;
  const ly = -0.62;
  const lz = 0.39;

  for (let ty = 0; ty < th; ty++) {
    const wy = ty * scale;
    for (let tx = 0; tx < tw; tx++) {
      const wx = tx * scale;
      const baseElev = islandElevation(wx, wy);

      // Multi-scale organic warp to break geometric smoothness
      const warp = (fbm(wx * 0.0045, wy * 0.0045, 3) - 0.5) * 0.045;
      const micro = fbm(wx * 0.032, wy * 0.032, 3);
      const grain = noise2D(wx * 0.14, wy * 0.14);
      const pebble = noise2D(wx * 0.28 + 31, wy * 0.28 + 17);
      const elev = baseElev + warp * 0.65;

      // Finite-difference slope for directional 3D terrain relief lighting
      const eR = islandElevation(wx + 8, wy);
      const eD = islandElevation(wx, wy + 8);
      const nx = (baseElev - eR) * 14 + (micro - 0.5) * 0.24;
      const ny = (baseElev - eD) * 14 + (grain - 0.5) * 0.16;
      const nz = 1;
      const nLen = Math.hypot(nx, ny, nz);
      const dot = clamp((nx * lx + ny * ly + nz * lz) / nLen, 0, 1);
      const shade = 0.72 + dot * 0.52;

      let rgb: [number, number, number];

      if (elev < 0.045) {
        const t = elev / 0.045;
        rgb = mixRGB(abyssSea, deepSea, t);
        const swell = Math.sin(wx * 0.025 + wy * 0.015 + micro * 4) * 4;
        rgb = [rgb[0] + swell * 0.5, rgb[1] + swell * 0.9, rgb[2] + swell];
      } else if (elev < 0.095) {
        const t = (elev - 0.045) / 0.05;
        rgb = mixRGB(deepSea, midSea, t);
        // Subtle caustic glint beneath clear tropical water
        const caustic = Math.pow(noise2D(wx * 0.055, wy * 0.055), 2) * 18 * t;
        rgb = [rgb[0] + caustic * 0.5, rgb[1] + caustic, rgb[2] + caustic * 0.95];
      } else if (elev < 0.132) {
        const t = (elev - 0.095) / 0.037;
        rgb = mixRGB(midSea, reefSea, t);
        rgb = mixRGB(rgb, shallowFoam, Math.pow(t, 2.2) * 0.55);
        const caustic = Math.pow(noise2D(wx * 0.075, wy * 0.075), 2) * 28;
        rgb = [rgb[0] + caustic * 0.65, rgb[1] + caustic * 1.05, rgb[2] + caustic * 0.92];
      } else if (elev < 0.175) {
        // Wet glistening shoreline sand
        const t = (elev - 0.132) / 0.043;
        rgb = mixRGB(wetSand, drySand, Math.pow(t, 0.8));
        // Darker wet band right by water edge
        if (t < 0.35) rgb = mixRGB(shallowFoam, wetSand, t / 0.35 * 0.85 + 0.15);
        const speckle = (grain - 0.5) * 16 + (pebble > 0.88 ? 22 : 0);
        rgb = [rgb[0] + speckle, rgb[1] + speckle * 0.9, rgb[2] + speckle * 0.72];
      } else {
        // Blend biome textures smoothly using continuous masks (zero hard seams!)
        const zone = zoneAt(wx, wy);

        // Base sandy beach layer
        const ripple = Math.sin(wy * 0.12 + micro * 5.2 + wx * 0.03) * 5;
        let sandCol = mixRGB(drySand, duneSand, micro);
        sandCol = [
          sandCol[0] + ripple + (grain - 0.5) * 14,
          sandCol[1] + ripple * 0.9 + (grain - 0.5) * 13,
          sandCol[2] + ripple * 0.7 + (grain - 0.5) * 10,
        ];
        if (pebble > 0.92) sandCol = mixRGB(sandCol, [218, 206, 180], 0.45);

        // Jungle moss & dark humus
        let jngCol = mixRGB(jungleDark, jungleMid, micro);
        jngCol = mixRGB(jngCol, jungleBright, clamp((grain - 0.35) * 1.4, 0, 1) * 0.45);
        if (pebble > 0.86) jngCol = mixRGB(jngCol, [92, 74, 46], 0.38); // fallen leaves/soil

        // Cliff basalt with crisp topographic strata contour bands
        const strata = Math.abs(Math.sin(elev * 44 + micro * 2.8));
        let clfCol = mixRGB(cliffDark, cliffMid, strata * 0.72 + micro * 0.28);
        if (grain > 0.61) clfCol = mixRGB(clfCol, cliffMoss, (grain - 0.61) * 1.9);
        if (pebble > 0.87) clfCol = mixRGB(clfCol, [154, 158, 152], 0.42);

        // Cave dark volcanic slate
        let cavCol = mixRGB(caveDark, caveStone, micro * 0.7 + grain * 0.3);
        const vein = Math.abs(Math.sin(wx * 0.05 + wy * 0.03 + micro * 6));
        if (vein > 0.94) cavCol = mixRGB(cavCol, [104, 134, 148], 0.45);

        // Mangrove brackish pools & damp peat
        const puddleNoise = fbm(wx * 0.012, wy * 0.012, 3);
        let mngCol =
          puddleNoise < 0.43
            ? mixRGB(mangroveWater, [52, 82, 68], puddleNoise / 0.43)
            : mixRGB(mangroveMud, mangroveMoss, micro);
        if (pebble > 0.88 && puddleNoise >= 0.43) mngCol = mixRGB(mngCol, [94, 82, 54], 0.4);

        // Choose primary biome blend factor smoothly from elevation & location
        const inlandT = clamp((elev - 0.175) / 0.14, 0, 1);

        if (zone === 'Campamento') {
          const distCamp = Math.hypot(wx - CAMP_X, wy - CAMP_Y);
          const campT = clamp(1 - distCamp / 190, 0, 1);
          const earthCol = mixRGB(campMoss, campEarth, micro * 0.65 + campT * 0.35);
          rgb = mixRGB(jngCol, earthCol, smooth(campT));
        } else if (zone === 'Acantilado') {
          const yBlend = clamp((980 - wy) / 220, 0, 1);
          rgb = mixRGB(jngCol, clfCol, smooth(yBlend * 0.8 + inlandT * 0.25));
        } else if (zone === 'Cueva') {
          const yBlend = clamp((1020 - wy) / 220, 0, 1);
          rgb = mixRGB(jngCol, cavCol, smooth(yBlend * 0.85 + 0.15));
        } else if (zone === 'Manglar') {
          const xBlend = clamp((wx - 1780) / 240, 0, 1);
          rgb = mixRGB(jngCol, mngCol, smooth(xBlend));
        } else if (zone === 'Playa') {
          const beachMix = clamp((elev - 0.25) / 0.12, 0, 1);
          rgb = mixRGB(sandCol, jngCol, beachMix * 0.35);
        } else {
          rgb = mixRGB(sandCol, jngCol, smooth(inlandT));
        }

        // Apply crisp directional relief shading (huge realism boost!)
        rgb = [rgb[0] * shade, rgb[1] * shade, rgb[2] * shade];
      }

      const idx = (ty * tw + tx) * 4;
      data[idx] = clamp(rgb[0], 0, 255);
      data[idx + 1] = clamp(rgb[1], 0, 255);
      data[idx + 2] = clamp(rgb[2], 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Paint natural winding weathered footpaths between Campamento & landmarks
  ctx.save();
  ctx.scale(1 / scale, 1 / scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const trails: [number, number][][] = [
    [[CAMP_X, CAMP_Y], [1420, 1740], [1320, 1850]], // Balsa
    [[CAMP_X, CAMP_Y], [1370, 1340], [1240, 1060], [1080, 690]], // Baliza
    [[1370, 1340], [1470, 990], [1510, 625]], // Radio
    [[1470, 990], [1810, 820], [2080, 690]], // Cueva spring
    [[CAMP_X, CAMP_Y], [1740, 1520], [2160, 1480]], // Manglar
  ];

  // Outer soft worn moss edge
  ctx.strokeStyle = 'rgba(54, 48, 34, 0.28)';
  ctx.lineWidth = 44;
  for (const path of trails) {
    ctx.beginPath();
    path.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
  // Inner packed sunlit earth core
  ctx.strokeStyle = 'rgba(136, 114, 78, 0.36)';
  ctx.lineWidth = 24;
  for (const path of trails) {
    ctx.beginPath();
    path.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
  // Subtle wheel/footstep pebbles along trails
  ctx.fillStyle = 'rgba(168, 158, 136, 0.28)';
  for (const path of trails) {
    for (let i = 0; i < path.length - 1; i++) {
      const [x1, y1] = path[i];
      const [x2, y2] = path[i + 1];
      for (let s = 0; s < 14; s++) {
        const t = s / 14;
        const px = lerp(x1, x2, t) + (hash2(i * 19 + s, 7) - 0.5) * 26;
        const py = lerp(y1, y2, t) + (hash2(i * 23 + s, 13) - 0.5) * 26;
        ctx.beginPath();
        ctx.arc(px, py, 1.5 + hash2(s, i) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Sample shoreline foam contour normals for animated breaking waves
  const foamPoints: TerrainAssets['foamPoints'] = [];
  for (let y = 160; y < WORLD_H - 160; y += 52) {
    for (let x = 160; x < WORLD_W - 160; x += 52) {
      const e = islandElevation(x, y);
      if (e > 0.112 && e < 0.155) {
        const dx = islandElevation(x + 12, y) - islandElevation(x - 12, y);
        const dy = islandElevation(x, y + 12) - islandElevation(x, y - 12);
        const len = Math.max(0.0001, Math.hypot(dx, dy));
        foamPoints.push({
          x,
          y,
          nx: -dx / len,
          ny: -dy / len,
          phase: hash2(x, y) * Math.PI * 2,
        });
      }
    }
  }

  // Scatter lush micro-detail props (grass blades, ferns, shells, lilypads, pebbles)
  const microProps: MicroProp[] = [];
  for (let i = 0; i < 640; i++) {
    const px = 180 + hash2(i, 101) * (WORLD_W - 360);
    const py = 180 + hash2(i, 211) * (WORLD_H - 360);
    const e = islandElevation(px, py);
    if (e < 0.17) continue;
    const z = zoneAt(px, py);
    const roll = hash2(i, 307);
    let kind: MicroProp['kind'] = 'grass';
    if (z === 'Playa') {
      kind = roll < 0.5 ? 'shell' : roll < 0.8 ? 'pebble' : 'grass';
    } else if (z === 'Selva interior') {
      kind = roll < 0.4 ? 'fern' : roll < 0.68 ? 'grass' : roll < 0.86 ? 'leaf_pile' : 'flower';
    } else if (z === 'Acantilado' || z === 'Cueva') {
      kind = roll < 0.65 ? 'pebble' : 'grass';
    } else if (z === 'Manglar') {
      kind = roll < 0.42 ? 'reed' : roll < 0.7 ? 'lily' : 'fern';
    } else {
      kind = roll < 0.6 ? 'grass' : 'pebble';
    }
    microProps.push({
      kind,
      x: px,
      y: py,
      scale: 0.75 + hash2(i, 409) * 0.6,
      rot: hash2(i, 503) * Math.PI * 2,
      seed: i,
    });
  }

  return { terrainCanvas: canvas, foamPoints, microProps };
}
