import * as THREE from 'three';
import earthDayUrl from '../assets/earth/earth_day_4096.jpg';
import earthNormalUrl from '../assets/earth/earth_normal_2048.jpg';
import earthSpecularUrl from '../assets/earth/earth_specular_2048.jpg';
import earthCloudsUrl from '../assets/earth/earth_clouds_1024.png';

export interface SolarBodyMeta {
  id: string;
  name: string;
  kind: 'star' | 'planet' | 'belt' | 'comet';
  category: string;
  distanceAu: string;
  periodLabel: string;
  orbitRadius: number;
  radius: number;
  orbitSpeed: number; // true sidereal angular velocity in rad/s
  axialSpinRadS: number; // true sidereal rotation angular velocity in rad/s (negative = retrograde)
  initialPhase: number;
  inclinationDeg: number;
  axialTiltDeg: number;
  eccentricity: number;
  focusDist: number;
  ringOuter?: number;
}

const TWO_PI = Math.PI * 2;
const DAY_SEC = 86400;
const HOUR_SEC = 3600;

export const SOLAR_BODIES: SolarBodyMeta[] = [
  {
    id: 'sun',
    name: 'Sun',
    kind: 'star',
    category: 'G2V Main-Sequence Star',
    distanceAu: '0.00 AU',
    periodLabel: '25.4d rotation',
    orbitRadius: 0,
    radius: 6.8,
    orbitSpeed: 0,
    axialSpinRadS: TWO_PI / (25.38 * DAY_SEC),
    initialPhase: 0,
    inclinationDeg: 0,
    axialTiltDeg: 7.25,
    eccentricity: 0,
    focusDist: 22,
  },
  {
    id: 'mercury',
    name: 'Mercury',
    kind: 'planet',
    category: 'Terrestrial Planet',
    distanceAu: '0.39 AU',
    periodLabel: '87.97 days',
    orbitRadius: 13.5,
    radius: 0.72,
    orbitSpeed: TWO_PI / (87.969 * DAY_SEC),
    axialSpinRadS: TWO_PI / (1407.6 * HOUR_SEC),
    initialPhase: 0.4,
    inclinationDeg: 7.0,
    axialTiltDeg: 0.03,
    eccentricity: 0.16,
    focusDist: 3.6,
  },
  {
    id: 'venus',
    name: 'Venus',
    kind: 'planet',
    category: 'Terrestrial Planet',
    distanceAu: '0.72 AU',
    periodLabel: '224.7 days',
    orbitRadius: 19.5,
    radius: 1.25,
    orbitSpeed: TWO_PI / (224.701 * DAY_SEC),
    axialSpinRadS: -TWO_PI / (5832.5 * HOUR_SEC),
    initialPhase: 2.1,
    inclinationDeg: 3.4,
    axialTiltDeg: 177.4,
    eccentricity: 0.01,
    focusDist: 5.2,
  },
  {
    id: 'earth',
    name: 'Earth',
    kind: 'planet',
    category: 'Terrestrial Planet · Moon',
    distanceAu: '1.00 AU',
    periodLabel: '365.256 days',
    orbitRadius: 27,
    radius: 1.38,
    orbitSpeed: TWO_PI / (365.256 * DAY_SEC),
    axialSpinRadS: TWO_PI / (23.9345 * HOUR_SEC),
    initialPhase: 0.9,
    inclinationDeg: 0.0,
    axialTiltDeg: 23.44,
    eccentricity: 0.017,
    focusDist: 5.8,
  },
  {
    id: 'mars',
    name: 'Mars',
    kind: 'planet',
    category: 'Terrestrial Planet · Phobos & Deimos',
    distanceAu: '1.52 AU',
    periodLabel: '686.98 days',
    orbitRadius: 35,
    radius: 0.98,
    orbitSpeed: TWO_PI / (686.98 * DAY_SEC),
    axialSpinRadS: TWO_PI / (24.6229 * HOUR_SEC),
    initialPhase: 3.8,
    inclinationDeg: 1.85,
    axialTiltDeg: 25.19,
    eccentricity: 0.09,
    focusDist: 4.5,
  },
  {
    id: 'belt',
    name: 'Main Asteroid Belt',
    kind: 'belt',
    category: 'Rocky Debris · ~1.5M+ Objects',
    distanceAu: '2.2–3.3 AU',
    periodLabel: '4.4 yr avg',
    orbitRadius: 45,
    radius: 0,
    orbitSpeed: TWO_PI / (1620 * DAY_SEC),
    axialSpinRadS: 0,
    initialPhase: 0,
    inclinationDeg: 0,
    axialTiltDeg: 0,
    eccentricity: 0,
    focusDist: 70,
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    kind: 'planet',
    category: 'Gas Giant · 4 Galilean Moons',
    distanceAu: '5.20 AU',
    periodLabel: '11.86 years',
    orbitRadius: 59,
    radius: 3.8,
    orbitSpeed: TWO_PI / (4332.59 * DAY_SEC),
    axialSpinRadS: TWO_PI / (9.925 * HOUR_SEC),
    initialPhase: 5.2,
    inclinationDeg: 1.3,
    axialTiltDeg: 3.13,
    eccentricity: 0.048,
    focusDist: 14,
  },
  {
    id: 'saturn',
    name: 'Saturn',
    kind: 'planet',
    category: 'Ringed Gas Giant',
    distanceAu: '9.58 AU',
    periodLabel: '29.46 years',
    orbitRadius: 79,
    radius: 3.2,
    orbitSpeed: TWO_PI / (10759.22 * DAY_SEC),
    axialSpinRadS: TWO_PI / (10.656 * HOUR_SEC),
    initialPhase: 1.5,
    inclinationDeg: 2.48,
    axialTiltDeg: 26.73,
    eccentricity: 0.056,
    focusDist: 16.5,
    ringOuter: 7.4,
  },
  {
    id: 'uranus',
    name: 'Uranus',
    kind: 'planet',
    category: 'Ice Giant · Tilted Ring',
    distanceAu: '19.2 AU',
    periodLabel: '84.02 years',
    orbitRadius: 97,
    radius: 2.05,
    orbitSpeed: TWO_PI / (30688.5 * DAY_SEC),
    axialSpinRadS: -TWO_PI / (17.24 * HOUR_SEC),
    initialPhase: 4.1,
    inclinationDeg: 0.77,
    axialTiltDeg: 97.77,
    eccentricity: 0.046,
    focusDist: 9.5,
    ringOuter: 3.7,
  },
  {
    id: 'neptune',
    name: 'Neptune',
    kind: 'planet',
    category: 'Ice Giant · Triton',
    distanceAu: '30.1 AU',
    periodLabel: '164.8 years',
    orbitRadius: 114,
    radius: 1.98,
    orbitSpeed: TWO_PI / (60195.0 * DAY_SEC),
    axialSpinRadS: TWO_PI / (16.11 * HOUR_SEC),
    initialPhase: 2.75,
    inclinationDeg: 1.77,
    axialTiltDeg: 28.32,
    eccentricity: 0.009,
    focusDist: 9.2,
  },
  {
    id: 'kuiper',
    name: 'Kuiper Belt',
    kind: 'belt',
    category: 'Icy Trans-Neptunian Debris',
    distanceAu: '30–50 AU',
    periodLabel: '253 yr avg',
    orbitRadius: 132,
    radius: 0,
    orbitSpeed: TWO_PI / (92400 * DAY_SEC),
    axialSpinRadS: 0,
    initialPhase: 0,
    inclinationDeg: 0,
    axialTiltDeg: 0,
    eccentricity: 0,
    focusDist: 170,
  },
];

export interface SolarSystemRig {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  bodyGroups: Map<string, THREE.Object3D>;
  update: (deltaSec: number, isPlaying: boolean, speedMultiplier: number) => void;
  setFocusedBody: (id: string | null) => void;
  getFocusTarget: (id: string, outPos: THREE.Vector3) => SolarBodyMeta | null;
  dispose: () => void;
}

interface PBRMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAnisotropy: number,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalMapFromHeight(
  hBuf: Float32Array,
  w: number,
  h: number,
  strength: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = (x - 1 + w) % w;
      const x1 = (x + 1) % w;
      const dx = (hBuf[y * w + x0] - hBuf[y * w + x1]) * strength;
      const dy = (hBuf[y0 * w + x] - hBuf[y1 * w + x]) * strength;
      const dz = 1.0;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const idx = (y * w + x) * 4;
      d[idx] = Math.floor((dx * inv * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.floor((dy * inv * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.floor((dz * inv * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createAtmosphereRim(
  radius: number,
  colorHex: number,
  intensity = 0.55,
  power = 3.2
): { mesh: THREE.Mesh; geo: THREE.SphereGeometry; mat: THREE.ShaderMaterial } {
  const geo = new THREE.SphereGeometry(radius, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uPower: { value: power },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float rim = 1.0 - max(0.0, dot(normalize(vViewPos), normalize(vNormalView)));
        float alpha = pow(rim, uPower) * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  return { mesh: new THREE.Mesh(geo, mat), geo, mat };
}

function createRockyPlanetPBR(
  w: number,
  h: number,
  palette: {
    base: [number, number, number];
    maria: [number, number, number];
    high: [number, number, number];
    polarIce?: boolean;
    canyon?: boolean;
  },
  craterCount: number,
  normalStrength: number,
  maxAnisotropy: number
): PBRMapSet {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const hBuf = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = Math.abs(v - 0.5) * 2; // 0 equator, 1 poles
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n1 = fbm(u * 8.0, v * 4.5, 4);
      const n2 = fbm(u * 18.0 + 4.1, v * 9.0 + 2.3, 3);
      let elev = n1 * 0.68 + n2 * 0.32;

      // Valles Marineris-style equatorial canyon scar for Mars
      if (palette.canyon) {
        const dy = Math.abs(v - 0.54);
        const dx = Math.abs(u - 0.42);
        if (dx < 0.14 && dy < 0.028) {
          const t = Math.cos((dx / 0.14) * Math.PI * 0.5) * Math.cos((dy / 0.028) * Math.PI * 0.5);
          elev -= t * 0.45;
        }
      }

      hBuf[y * w + x] = elev;

      const idx = (y * w + x) * 4;
      let r: number;
      let g: number;
      let b: number;
      if (elev < 0.42) {
        const t = Math.max(0, elev / 0.42);
        r = palette.maria[0] + (palette.base[0] - palette.maria[0]) * t;
        g = palette.maria[1] + (palette.base[1] - palette.maria[1]) * t;
        b = palette.maria[2] + (palette.base[2] - palette.maria[2]) * t;
      } else {
        const t = Math.min(1, (elev - 0.42) / 0.48);
        r = palette.base[0] + (palette.high[0] - palette.base[0]) * t;
        g = palette.base[1] + (palette.high[1] - palette.base[1]) * t;
        b = palette.base[2] + (palette.high[2] - palette.base[2]) * t;
      }

      if (palette.polarIce && lat > 0.84 - n2 * 0.08) {
        const iceT = Math.min(1, (lat - (0.84 - n2 * 0.08)) / 0.09);
        r = r + (242 - r) * iceT;
        g = g + (244 - g) * iceT;
        b = b + (248 - b) * iceT;
      }

      img.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Stamp crisp impact craters with depressed bowls & raised ejecta rims
  for (let i = 0; i < craterCount; i++) {
    const cx = Math.floor(hash2(i, 12.4) * w);
    const cy = Math.floor(hash2(i, 19.7) * h);
    const rad = Math.floor(2 + Math.pow(hash2(i, 27.1), 2.3) * (w * 0.036));
    const hasRays = i % 19 === 0 && rad > 6;

    if (hasRays) {
      ctx.strokeStyle = 'rgba(235,232,226,0.18)';
      ctx.lineWidth = 1.2;
      for (let ri = 0; ri < 8; ri++) {
        const ang = (ri / 8) * Math.PI * 2 + hash2(i, ri) * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
        ctx.lineTo(cx + Math.cos(ang) * rad * 3.4, cy + Math.sin(ang) * rad * 3.4);
        ctx.stroke();
      }
    }

    ctx.fillStyle = `rgba(${palette.maria[0]},${palette.maria[1]},${palette.maria[2]},0.38)`;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${Math.min(255, palette.high[0] + 24)},${Math.min(255, palette.high[1] + 24)},${Math.min(255, palette.high[2] + 24)},0.32)`;
    ctx.lineWidth = Math.max(0.8, rad * 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 1.06, 0, Math.PI * 2);
    ctx.stroke();

    // Carve bowl & rim in height buffer for true normal-map crater shading
    for (let dy = -rad - 2; dy <= rad + 2; dy++) {
      const py = cy + dy;
      if (py < 0 || py >= h) continue;
      for (let dx = -rad - 2; dx <= rad + 2; dx++) {
        const px = (cx + dx + w) % w;
        const dist = Math.hypot(dx, dy) / rad;
        if (dist < 0.86) {
          hBuf[py * w + px] -= (1 - dist * dist) * 0.34;
        } else if (dist < 1.25) {
          const rim = Math.sin(((dist - 0.86) / 0.39) * Math.PI);
          hBuf[py * w + px] += rim * 0.18;
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const normalMap = buildNormalMapFromHeight(hBuf, w, h, normalStrength, maxAnisotropy);
  return { map, normalMap };
}

function createGasGiantPBR(
  w: number,
  h: number,
  stops: Array<[number, string]>,
  turbulence: number,
  normalStrength: number,
  maxAnisotropy: number,
  extra?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): PBRMapSet {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;
  const hBuf = new Float32Array(w * h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  for (const [s, col] of stops) grad.addColorStop(s, col);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Swirling zonal jet-stream streaks & Kelvin-Helmholtz eddies
  for (let i = 0; i < 110; i++) {
    const baseY = hash2(i, 1.3) * h;
    const bh = 2 + hash2(i, 4.7) * (h * 0.032);
    const alpha = 0.05 + hash2(i, 8.2) * 0.16 * turbulence;
    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(255,250,240,${alpha})`
        : `rgba(38,24,18,${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= w; x += w / 24) {
      const wave =
        Math.sin((x / w) * Math.PI * 6 + i * 0.9) * (4.5 * turbulence) +
        Math.cos((x / w) * Math.PI * 12 + i * 1.7) * (1.8 * turbulence);
      ctx.lineTo(x, baseY + wave);
    }
    ctx.lineTo(w, baseY + bh);
    ctx.lineTo(0, baseY + bh);
    ctx.closePath();
    ctx.fill();
  }

  if (extra) extra(ctx, w, h);

  // Derive subtle cloud-deck height from luminance for soft sunlit relief
  const pixels = ctx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    hBuf[i] =
      (pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114) / 255;
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const normalMap = buildNormalMapFromHeight(hBuf, w, h, normalStrength, maxAnisotropy);
  return { map, normalMap };
}

function createAsteroidTextureSet(
  baseRgb: [number, number, number],
  darkRgb: [number, number, number],
  maxAnisotropy: number
): PBRMapSet {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const hBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * 9, (y / size) * 9, 4);
      const pit = hash2(x * 1.1, y * 1.1) > 0.94 ? -0.35 : 0;
      const elev = Math.max(0, Math.min(1, n + pit));
      hBuf[y * size + x] = elev;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(darkRgb[0] + (baseRgb[0] - darkRgb[0]) * elev);
      img.data[idx + 1] = Math.round(darkRgb[1] + (baseRgb[1] - darkRgb[1]) * elev);
      img.data[idx + 2] = Math.round(darkRgb[2] + (baseRgb[2] - darkRgb[2]) * elev);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const normalMap = buildNormalMapFromHeight(hBuf, size, size, 4.2, maxAnisotropy);
  return { map, normalMap };
}

function createSaturnRingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    1024,
    32,
    (ctx, w, h) => {
      for (let x = 0; x < w; x++) {
        const t = x / (w - 1);
        let alpha = 0;
        let r = 212;
        let g = 192;
        let b = 152;
        const fine = Math.sin(t * 620) * 0.08 + Math.cos(t * 1120) * 0.05;

        if (t > 0.04 && t < 0.24) {
          alpha = 0.22 + 0.16 * Math.sin(t * 180) + fine;
          r = 165;
          g = 150;
          b = 128;
        } else if (t >= 0.24 && t < 0.62) {
          alpha = 0.8 + 0.18 * Math.sin(t * 240) + fine;
          r = 232 + Math.round(Math.sin(t * 140) * 16);
          g = 212 + Math.round(Math.sin(t * 140) * 14);
          b = 172 + Math.round(Math.sin(t * 140) * 12);
        } else if (t >= 0.62 && t < 0.685) {
          alpha = 0.04;
        } else if (t >= 0.685 && t < 0.91) {
          const encke = t > 0.855 && t < 0.87;
          alpha = encke ? 0.06 : 0.64 + 0.14 * Math.sin(t * 210) + fine;
          r = 208;
          g = 190;
          b = 160;
        } else if (t >= 0.945 && t < 0.962) {
          alpha = 0.44;
          r = 224;
          g = 214;
          b = 192;
        }

        ctx.fillStyle = `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
        ctx.fillRect(x, 0, 1, h);
      }
    },
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createUranusRingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    512,
    16,
    (ctx, w, h) => {
      for (let x = 0; x < w; x++) {
        const t = x / (w - 1);
        const alpha =
          (t > 0.12 && t < 0.18) ||
          (t > 0.34 && t < 0.38) ||
          (t > 0.56 && t < 0.61) ||
          (t > 0.82 && t < 0.91)
            ? 0.38
            : 0.05;
        ctx.fillStyle = `rgba(165,243,252,${alpha})`;
        ctx.fillRect(x, 0, 1, h);
      }
    },
    maxAnisotropy
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function buildWarpedAsteroidGeometry(radius: number): THREE.IcosahedronGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  // Seeded crater centers on the unit sphere for realistic impact pits
  const craters: Array<{ dir: THREE.Vector3; rad: number; depth: number }> = [
    { dir: new THREE.Vector3(0.65, 0.45, 0.61).normalize(), rad: 0.48, depth: 0.16 },
    { dir: new THREE.Vector3(-0.72, 0.25, -0.64).normalize(), rad: 0.42, depth: 0.14 },
    { dir: new THREE.Vector3(0.15, -0.84, 0.52).normalize(), rad: 0.52, depth: 0.18 },
    { dir: new THREE.Vector3(-0.32, 0.81, -0.49).normalize(), rad: 0.36, depth: 0.12 },
    { dir: new THREE.Vector3(0.88, -0.35, -0.32).normalize(), rad: 0.34, depth: 0.11 },
  ];
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    v.set(x, y, z).normalize();

    // Multi-octave rocky ridge displacement
    const low =
      0.86 +
      0.19 * Math.sin(v.x * 3.1 + v.y * 2.7 - v.z * 2.3) +
      0.11 * Math.cos(v.y * 5.2 - v.z * 4.4 + v.x * 1.9);
    const high =
      0.065 * Math.sin(v.x * 11.7 + v.y * 13.3 + v.z * 9.1) +
      0.045 * Math.cos(v.x * 19.1 - v.z * 16.5 + v.y * 7.8);

    // Real impact crater bowl + slight raised ejecta rim
    let craterOffset = 0;
    for (let c = 0; c < craters.length; c++) {
      const cr = craters[c];
      const angDist = Math.acos(THREE.MathUtils.clamp(v.dot(cr.dir), -1, 1));
      if (angDist < cr.rad) {
        const t = angDist / cr.rad;
        const bowl = (1 - t * t) * cr.depth;
        const rim = t > 0.72 ? Math.sin(((t - 0.72) / 0.28) * Math.PI) * cr.depth * 0.22 : 0;
        craterOffset += rim - bowl;
      }
    }

    const rScale = Math.max(0.45, low + high + craterOffset);
    // Asymmetric elongated asteroid proportions (Bennu / Eros / Itokawa style)
    pos.setXYZ(
      i,
      v.x * radius * rScale * 1.28,
      v.y * radius * rScale * 0.74,
      v.z * radius * rScale * 0.96
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function getEllipticalPoint(
  semiMajor: number,
  ecc: number,
  incDeg: number,
  phase: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const r =
    ecc > 0
      ? (semiMajor * (1 - ecc * ecc)) / (1 + ecc * Math.cos(phase))
      : semiMajor;
  const x = r * Math.cos(phase);
  const z = -r * Math.sin(phase);
  const incRad = THREE.MathUtils.degToRad(incDeg);
  return out.set(x, -z * Math.sin(incRad), z * Math.cos(incRad));
}

export function buildSolarSystem(maxAnisotropy: number): SolarSystemRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const clickables: THREE.Object3D[] = [];
  const bodyGroups = new Map<string, THREE.Object3D>();
  const orbitPhases = new Map<string, number>();
  const planetSpins = new Map<string, THREE.Object3D>();
  const loader = new THREE.TextureLoader();

  // Soft radial bokeh sprite for starfield & comet coma
  const starSpriteTex = makeCanvasTex(
    64,
    64,
    (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0.5, 32, 32, 31);
      g.addColorStop(0, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.22, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.5, 'rgba(210,232,255,0.28)');
      g.addColorStop(1, 'rgba(180,215,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    },
    maxAnisotropy
  );
  disposables.push(starSpriteTex);

  // 1. Central Star (Sun) with 1024px granulation photosphere, sunspots & glowing corona halo
  const sunTex = makeCanvasTex(
    1024,
    512,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ea580c');
      grad.addColorStop(0.5, '#fde047');
      grad.addColorStop(1, '#c2410c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 950; i++) {
        const cx = hash2(i, 3.1) * w;
        const cy = hash2(i, 7.4) * h;
        const r = 4 + hash2(i, 11.2) * 28;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        const bright = i % 3 === 0;
        g.addColorStop(
          0,
          bright ? 'rgba(255,254,225,0.48)' : 'rgba(194,65,12,0.38)'
        );
        g.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle sunspot active regions near solar equator
      for (let i = 0; i < 18; i++) {
        const sx = hash2(i, 31.4) * w;
        const sy = h * (0.34 + hash2(i, 42.1) * 0.32);
        const sr = 3 + hash2(i, 51.8) * 10;
        const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 1.6);
        sg.addColorStop(0, 'rgba(67,20,7,0.85)');
        sg.addColorStop(0.5, 'rgba(154,52,18,0.45)');
        sg.addColorStop(1, 'rgba(234,88,12,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    maxAnisotropy
  );
  const sunGeo = new THREE.SphereGeometry(SOLAR_BODIES[0].radius, 64, 48);
  const sunMat = new THREE.MeshBasicMaterial({ map: sunTex });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.userData = {
    selectType: 'solar',
    id: 'sun',
    label: 'Sun',
    sublabel: 'G2V Star · 1.39M km dia',
  };
  group.add(sunMesh);
  bodyGroups.set('sun', sunMesh);
  planetSpins.set('sun', sunMesh);
  clickables.push(sunMesh);
  disposables.push(sunTex, sunGeo, sunMat);

  // Inner fiery chromosphere limb glow
  const sunLimb = createAtmosphereRim(SOLAR_BODIES[0].radius * 1.07, 0xfb923c, 0.9, 2.2);
  group.add(sunLimb.mesh);
  disposables.push(sunLimb.geo, sunLimb.mat);

  // Sun corona additive glow sprite
  const coronaTex = makeCanvasTex(
    256,
    256,
    (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 126);
      g.addColorStop(0, 'rgba(255,251,210,0.95)');
      g.addColorStop(0.24, 'rgba(253,186,116,0.62)');
      g.addColorStop(0.55, 'rgba(234,88,12,0.20)');
      g.addColorStop(1, 'rgba(234,88,12,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    },
    maxAnisotropy
  );
  const coronaMat = new THREE.SpriteMaterial({
    map: coronaTex,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const corona = new THREE.Sprite(coronaMat);
  corona.scale.set(36, 36, 1);
  group.add(corona);
  disposables.push(coronaTex, coronaMat);

  // Heliocentric lighting
  const sunLight = new THREE.PointLight(0xfff5dc, 5.5, 0, 0.14);
  group.add(sunLight);
  const cosmicAmbient = new THREE.AmbientLight(0x1e293b, 0.36);
  group.add(cosmicAmbient);

  // 2. High-Resolution Multi-Map PBR Textures for every Planet, Moon & Debris Belt
  const earthDayTex = loader.load(earthDayUrl);
  earthDayTex.colorSpace = THREE.SRGBColorSpace;
  earthDayTex.anisotropy = maxAnisotropy;
  const earthNormTex = loader.load(earthNormalUrl);
  earthNormTex.colorSpace = THREE.NoColorSpace;
  earthNormTex.anisotropy = maxAnisotropy;
  const earthSpecTex = loader.load(earthSpecularUrl);
  earthSpecTex.colorSpace = THREE.NoColorSpace;
  earthSpecTex.anisotropy = maxAnisotropy;
  const earthCloudsTex = loader.load(earthCloudsUrl);
  earthCloudsTex.colorSpace = THREE.SRGBColorSpace;
  earthCloudsTex.anisotropy = maxAnisotropy;
  disposables.push(earthDayTex, earthNormTex, earthSpecTex, earthCloudsTex);

  const saturnRingTex = createSaturnRingTexture(maxAnisotropy);
  const uranusRingTex = createUranusRingTexture(maxAnisotropy);
  disposables.push(saturnRingTex, uranusRingTex);

  const planetPBR: Record<string, PBRMapSet> = {
    mercury: createRockyPlanetPBR(
      1024,
      512,
      { base: [148, 144, 138], maria: [78, 74, 70], high: [192, 188, 182] },
      180,
      3.8,
      maxAnisotropy
    ),
    venus: createGasGiantPBR(
      1024,
      512,
      [
        [0, '#9c7442'],
        [0.25, '#e6c58b'],
        [0.5, '#cfa262'],
        [0.75, '#eed29c'],
        [1, '#8c6638'],
      ],
      1.35,
      1.2,
      maxAnisotropy
    ),
    mars: createRockyPlanetPBR(
      1024,
      512,
      {
        base: [186, 94, 54],
        maria: [104, 48, 30],
        high: [218, 132, 86],
        polarIce: true,
        canyon: true,
      },
      110,
      4.2,
      maxAnisotropy
    ),
    jupiter: createGasGiantPBR(
      1024,
      512,
      [
        [0, '#7c6b5a'],
        [0.14, '#e7d5bc'],
        [0.26, '#c47b52'],
        [0.38, '#f2e4cc'],
        [0.5, '#b6673f'],
        [0.62, '#e8d7bc'],
        [0.74, '#9d6a4d'],
        [0.86, '#dac6a8'],
        [1, '#6a5e54'],
      ],
      1.75,
      1.4,
      maxAnisotropy,
      (ctx, w, h) => {
        // Great Red Spot with spiraling eyewall
        const gx = w * 0.62;
        const gy = h * 0.62;
        const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 54);
        g.addColorStop(0, 'rgba(154,52,28,0.96)');
        g.addColorStop(0.55, 'rgba(209,98,58,0.78)');
        g.addColorStop(0.85, 'rgba(232,190,152,0.45)');
        g.addColorStop(1, 'rgba(232,215,188,0)');
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.scale(1.65, 0.85);
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    ),
    saturn: createGasGiantPBR(
      1024,
      512,
      [
        [0, '#8d7d60'],
        [0.2, '#e9dab2'],
        [0.42, '#cbb480'],
        [0.58, '#f4e8c4'],
        [0.78, '#bfa672'],
        [1, '#7c6e54'],
      ],
      0.85,
      0.9,
      maxAnisotropy
    ),
    uranus: createGasGiantPBR(
      512,
      256,
      [
        [0, '#6bbbc9'],
        [0.45, '#a8e4ed'],
        [0.75, '#8dd4e0'],
        [1, '#5aaab9'],
      ],
      0.42,
      0.5,
      maxAnisotropy
    ),
    neptune: createGasGiantPBR(
      512,
      256,
      [
        [0, '#1e3a8a'],
        [0.32, '#2563eb'],
        [0.64, '#3b82f6'],
        [1, '#172554'],
      ],
      1.05,
      0.85,
      maxAnisotropy,
      (ctx, w, h) => {
        // High-altitude white methane cirrus streaks
        ctx.strokeStyle = 'rgba(224,242,254,0.48)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const sx = hash2(i, 7.2) * w * 0.7;
          const sy = h * (0.28 + hash2(i, 3.8) * 0.44);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + 40, sy - 6, sx + 85, sy + 2);
          ctx.stroke();
        }
      }
    ),
    moon: createRockyPlanetPBR(
      512,
      256,
      { base: [164, 168, 174], maria: [82, 86, 92], high: [212, 216, 222] },
      140,
      3.8,
      maxAnisotropy
    ),
  };
  Object.values(planetPBR).forEach((s) => {
    disposables.push(s.map, s.normalMap);
    if (s.roughnessMap) disposables.push(s.roughnessMap);
  });

  // Pitted rocky & icy debris PBR texture sets
  const rockyDebrisPBR = createAsteroidTextureSet([176, 168, 156], [68, 62, 58], maxAnisotropy);
  const icyDebrisPBR = createAsteroidTextureSet([208, 226, 246], [88, 112, 140], maxAnisotropy);
  disposables.push(
    rockyDebrisPBR.map,
    rockyDebrisPBR.normalMap,
    icyDebrisPBR.map,
    icyDebrisPBR.normalMap
  );

  // Soft-sprite distant deep-space starfield shell (no square pixels)
  const sStarCount = 2200;
  const sStarPos = new Float32Array(sStarCount * 3);
  const sStarCol = new Float32Array(sStarCount * 3);
  const cStarCool = new THREE.Color(0xbae6fd);
  const cStarWarm = new THREE.Color(0xfef3c7);
  const cStarWhite = new THREE.Color(0xf8fafc);
  for (let i = 0; i < sStarCount; i++) {
    const theta = hash2(i, 41.2) * Math.PI * 2;
    const phi = Math.acos(2 * hash2(i, 53.7) - 1);
    const dist = 360 + hash2(i, 61.9) * 180;
    sStarPos[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
    sStarPos[i * 3 + 1] = dist * Math.cos(phi);
    sStarPos[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);

    const pick = i % 7 === 0 ? cStarCool : i % 11 === 0 ? cStarWarm : cStarWhite;
    const mag = 0.45 + hash2(i, 71.3) * 0.55;
    sStarCol[i * 3] = pick.r * mag;
    sStarCol[i * 3 + 1] = pick.g * mag;
    sStarCol[i * 3 + 2] = pick.b * mag;
  }
  const sStarGeo = new THREE.BufferGeometry();
  sStarGeo.setAttribute('position', new THREE.BufferAttribute(sStarPos, 3));
  sStarGeo.setAttribute('color', new THREE.BufferAttribute(sStarCol, 3));
  const sStarMat = new THREE.PointsMaterial({
    size: 2.1,
    map: starSpriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    depthWrite: false,
  });
  group.add(new THREE.Points(sStarGeo, sStarMat));
  disposables.push(sStarGeo, sStarMat);

  const moonOrbits: Array<{ pivot: THREE.Group; speed: number }> = [];
  const localDebrisSwarms: Array<{
    planetId: string;
    group: THREE.Group;
    materials: Array<THREE.MeshStandardMaterial | THREE.PointsMaterial>;
    spinSpeed: number;
    currentOpacity: number;
    baseOpacity: number;
  }> = [];
  let focusedPlanetId: string | null = null;

  const microDebrisGeo = buildWarpedAsteroidGeometry(0.055);
  disposables.push(microDebrisGeo);

  const createLocalDebrisHalo = (
    planetId: string,
    parent: THREE.Object3D,
    count: number,
    innerR: number,
    outerR: number,
    heightSpread: number,
    colorHex: number,
    spinSpeed: number,
    use3DRocks: boolean,
    isIcy = false,
    baseOpacity = 0.08
  ) => {
    const dGroup = new THREE.Group();
    const mats: Array<THREE.MeshStandardMaterial | THREE.PointsMaterial> = [];

    if (use3DRocks) {
      const texSet = isIcy ? icyDebrisPBR : rockyDebrisPBR;
      const mat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        normalMap: texSet.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        color: colorHex,
        roughness: isIcy ? 0.62 : 0.88,
        metalness: isIcy ? 0.08 : 0.16,
        transparent: true,
        opacity: baseOpacity,
      });
      const inst = new THREE.InstancedMesh(microDebrisGeo, mat, count);
      const dm = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const a = hash2(i + planetId.length * 13, 3.7) * Math.PI * 2;
        const r = innerR + hash2(i, 9.1 + innerR) * (outerR - innerR);
        const y = (hash2(i, 14.3 + outerR) - 0.5) * heightSpread;
        const s = 0.45 + hash2(i, 21.8) * 1.15;
        dm.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        dm.rotation.set(i * 0.8, i * 1.2, i * 0.5);
        dm.scale.set(s * 1.2, s * 0.8, s);
        dm.updateMatrix();
        inst.setMatrixAt(i, dm.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      dGroup.add(inst);
      mats.push(mat);
      disposables.push(mat);
    } else {
      const pts = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const a = hash2(i + planetId.length * 7, 5.1) * Math.PI * 2;
        const r = innerR + hash2(i, 11.4 + innerR) * (outerR - innerR);
        const y = (hash2(i, 18.9 + outerR) - 0.5) * heightSpread;
        pts[i * 3] = Math.cos(a) * r;
        pts[i * 3 + 1] = y;
        pts[i * 3 + 2] = Math.sin(a) * r;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const pMat = new THREE.PointsMaterial({
        color: colorHex,
        map: starSpriteTex,
        size: 0.2,
        transparent: true,
        opacity: baseOpacity,
        sizeAttenuation: true,
        depthWrite: false,
      });
      dGroup.add(new THREE.Points(pGeo, pMat));
      mats.push(pMat);
      disposables.push(pGeo, pMat);
    }

    parent.add(dGroup);
    localDebrisSwarms.push({
      planetId,
      group: dGroup,
      materials: mats,
      spinSpeed,
      currentOpacity: baseOpacity,
      baseOpacity,
    });
  };

  for (const body of SOLAR_BODIES) {
    if (body.kind !== 'planet') continue;

    // Elliptical heliocentric orbit ring
    const orbitPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      orbitPts.push(
        getEllipticalPoint(
          body.orbitRadius,
          body.eccentricity,
          body.inclinationDeg,
          a,
          new THREE.Vector3()
        )
      );
    }
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
    const orbitMat = new THREE.LineBasicMaterial({
      color: body.id === 'earth' ? 0x38bdf8 : 0x64748b,
      transparent: true,
      opacity: body.id === 'earth' ? 0.44 : 0.24,
    });
    group.add(new THREE.Line(orbitGeo, orbitMat));
    disposables.push(orbitGeo, orbitMat);

    const holder = new THREE.Group();
    getEllipticalPoint(
      body.orbitRadius,
      body.eccentricity,
      body.inclinationDeg,
      body.initialPhase,
      holder.position
    );
    orbitPhases.set(body.id, body.initialPhase);
    bodyGroups.set(body.id, holder);
    group.add(holder);

    const spinGroup = new THREE.Group();
    spinGroup.rotation.z = THREE.MathUtils.degToRad(body.axialTiltDeg);
    holder.add(spinGroup);
    planetSpins.set(body.id, spinGroup);

    const sphereGeo = new THREE.SphereGeometry(body.radius, 64, 48);
    const planetMat =
      body.id === 'earth'
        ? new THREE.MeshPhysicalMaterial({
            map: earthDayTex,
            normalMap: earthNormTex,
            normalScale: new THREE.Vector2(1.85, 1.85),
            specularIntensityMap: earthSpecTex,
            specularIntensity: 0.9,
            roughness: 0.72,
            metalness: 0.02,
            envMapIntensity: 0.16,
          })
        : new THREE.MeshStandardMaterial({
            map: planetPBR[body.id].map,
            normalMap: planetPBR[body.id].normalMap,
            normalScale: new THREE.Vector2(
              body.id === 'mercury' || body.id === 'mars' ? 1.4 : 0.65,
              body.id === 'mercury' || body.id === 'mars' ? 1.4 : 0.65
            ),
            roughness:
              body.id === 'mercury' || body.id === 'mars' ? 0.92 : 0.8,
            metalness: 0.02,
            envMapIntensity: 0.14,
          });
    const mesh = new THREE.Mesh(sphereGeo, planetMat);
    mesh.userData = {
      selectType: 'solar',
      id: body.id,
      label: body.name,
      sublabel: `${body.category} · ${body.distanceAu}`,
    };
    spinGroup.add(mesh);
    clickables.push(mesh);
    disposables.push(sphereGeo, planetMat);

    // Subtle realistic atmospheric Fresnel limb halos per planet
    const atmoDefs: Record<string, { color: number; intensity: number; power: number }> = {
      venus: { color: 0xfde68a, intensity: 0.45, power: 3.1 },
      earth: { color: 0x60c8ff, intensity: 0.62, power: 3.2 },
      mars: { color: 0xfb923c, intensity: 0.28, power: 3.6 },
      jupiter: { color: 0xfed7aa, intensity: 0.24, power: 3.8 },
      saturn: { color: 0xfef3c7, intensity: 0.22, power: 3.8 },
      uranus: { color: 0x67e8f9, intensity: 0.34, power: 3.4 },
      neptune: { color: 0x60a5fa, intensity: 0.44, power: 3.3 },
    };
    if (atmoDefs[body.id]) {
      const a = atmoDefs[body.id];
      const rim = createAtmosphereRim(body.radius * 1.045, a.color, a.intensity, a.power);
      holder.add(rim.mesh);
      disposables.push(rim.geo, rim.mat);
    }

    // Earth clouds + Moon + lunar orbit guide + local LEO/GEO debris shell
    if (body.id === 'earth') {
      const cGeo = new THREE.SphereGeometry(body.radius * 1.022, 48, 32);
      const cMat = new THREE.MeshStandardMaterial({
        map: earthCloudsTex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        roughness: 0.9,
      });
      spinGroup.add(new THREE.Mesh(cGeo, cMat));
      disposables.push(cGeo, cMat);

      const moonOrbitPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        moonOrbitPts.push(new THREE.Vector3(Math.cos(a) * 2.9, 0.25, Math.sin(a) * 2.9));
      }
      const mOrbGeo = new THREE.BufferGeometry().setFromPoints(moonOrbitPts);
      const mOrbMat = new THREE.LineBasicMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.32,
      });
      holder.add(new THREE.Line(mOrbGeo, mOrbMat));
      disposables.push(mOrbGeo, mOrbMat);

      const moonPivot = new THREE.Group();
      holder.add(moonPivot);
      const mGeo = new THREE.SphereGeometry(0.32, 32, 24);
      const mMat = new THREE.MeshStandardMaterial({
        map: planetPBR.moon.map,
        normalMap: planetPBR.moon.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughness: 0.94,
      });
      const moon = new THREE.Mesh(mGeo, mMat);
      moon.position.set(2.9, 0.25, 0);
      moonPivot.add(moon);
      moonOrbits.push({ pivot: moonPivot, speed: 0.8 });
      disposables.push(mGeo, mMat);

      createLocalDebrisHalo('earth', holder, 120, 1.62, 2.25, 0.55, 0x7dd3fc, 0.35, false, false, 0.22);
    }

    if (body.id === 'mercury') {
      createLocalDebrisHalo('mercury', holder, 48, 0.95, 1.55, 0.32, 0xd6d3d1, 0.18, false, false, 0.06);
    }

    if (body.id === 'venus') {
      createLocalDebrisHalo('venus', holder, 52, 1.55, 2.25, 0.45, 0xfde68a, 0.14, false, false, 0.06);
    }

    if (body.id === 'mars') {
      const phobosPivot = new THREE.Group();
      const deimosPivot = new THREE.Group();
      holder.add(phobosPivot, deimosPivot);
      const phGeo = buildWarpedAsteroidGeometry(0.11);
      const deGeo = buildWarpedAsteroidGeometry(0.075);
      const mltMat = new THREE.MeshStandardMaterial({
        map: rockyDebrisPBR.map,
        normalMap: rockyDebrisPBR.normalMap,
        color: 0xb8a99a,
        roughness: 0.94,
      });
      const phobos = new THREE.Mesh(phGeo, mltMat);
      phobos.position.set(1.55, 0.06, 0);
      const deimos = new THREE.Mesh(deGeo, mltMat);
      deimos.position.set(-2.35, -0.08, 0.2);
      phobosPivot.add(phobos);
      deimosPivot.add(deimos);
      moonOrbits.push({ pivot: phobosPivot, speed: 1.45 });
      moonOrbits.push({ pivot: deimosPivot, speed: 0.62 });
      disposables.push(phGeo, deGeo, mltMat);

      createLocalDebrisHalo('mars', holder, 68, 1.32, 2.55, 0.35, 0xfdba74, 0.28, true, false, 0.06);
    }

    if (body.id === 'jupiter') {
      const moons = [
        { r: 0.18, d: 5.2, col: 0xfef08a, spd: 1.2 },
        { r: 0.16, d: 6.2, col: 0xe2e8f0, spd: 0.85 },
        { r: 0.25, d: 7.4, col: 0xcbd5e1, spd: 0.55 },
        { r: 0.22, d: 8.8, col: 0x94a3b8, spd: 0.35 },
      ];
      for (let mi = 0; mi < moons.length; mi++) {
        const m = moons[mi];
        const pivot = new THREE.Group();
        pivot.rotation.y = mi * 1.5;
        holder.add(pivot);
        const mg = new THREE.SphereGeometry(m.r, 18, 14);
        const mm = new THREE.MeshStandardMaterial({
          map: rockyDebrisPBR.map,
          normalMap: rockyDebrisPBR.normalMap,
          normalScale: new THREE.Vector2(0.7, 0.7),
          color: m.col,
          roughness: 0.82,
        });
        const mmMesh = new THREE.Mesh(mg, mm);
        mmMesh.position.set(m.d, 0, 0);
        pivot.add(mmMesh);
        moonOrbits.push({ pivot, speed: m.spd });
        disposables.push(mg, mm);
      }
      createLocalDebrisHalo('jupiter', spinGroup, 150, 4.35, 6.1, 0.28, 0xe7c994, 0.24, true, false, 0.06);
    }

    if (body.id === 'saturn') {
      const innerR = body.radius * 1.28;
      const outerR = body.ringOuter ?? body.radius * 2.3;
      const ringGeo = new THREE.RingGeometry(innerR, outerR, 128, 1);
      const uv = ringGeo.attributes.uv;
      const pos = ringGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const dist = Math.hypot(vx, vy);
        uv.setXY(i, (dist - innerR) / (outerR - innerR), 0.5);
      }
      const ringMat = new THREE.MeshStandardMaterial({
        map: saturnRingTex,
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.82,
        metalness: 0.04,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      spinGroup.add(ringMesh);
      disposables.push(ringGeo, ringMat);

      createLocalDebrisHalo('saturn', spinGroup, 180, innerR + 0.1, outerR - 0.15, 0.18, 0xfef3c7, 0.22, true, true, 0.18);
    }

    if (body.id === 'uranus') {
      const innerR = body.radius * 1.42;
      const outerR = body.ringOuter ?? body.radius * 1.8;
      const uRingGeo = new THREE.RingGeometry(innerR, outerR, 80, 1);
      const uv = uRingGeo.attributes.uv;
      const pos = uRingGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - innerR) / (outerR - innerR), 0.5);
      }
      const uRingMat = new THREE.MeshBasicMaterial({
        map: uranusRingTex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const uRing = new THREE.Mesh(uRingGeo, uRingMat);
      uRing.rotation.x = Math.PI / 2;
      spinGroup.add(uRing);
      disposables.push(uRingGeo, uRingMat);

      createLocalDebrisHalo('uranus', spinGroup, 90, body.radius * 1.38, outerR + 0.35, 0.16, 0xbae6fd, 0.25, true, true, 0.1);
    }

    if (body.id === 'neptune') {
      const tritonPivot = new THREE.Group();
      tritonPivot.rotation.z = 0.38;
      holder.add(tritonPivot);
      const trGeo = new THREE.SphereGeometry(0.26, 22, 16);
      const trMat = new THREE.MeshStandardMaterial({
        map: icyDebrisPBR.map,
        normalMap: icyDebrisPBR.normalMap,
        color: 0xdbeafe,
        roughness: 0.72,
      });
      const triton = new THREE.Mesh(trGeo, trMat);
      triton.position.set(3.45, 0, 0);
      tritonPivot.add(triton);
      moonOrbits.push({ pivot: tritonPivot, speed: -0.68 });
      disposables.push(trGeo, trMat);

      createLocalDebrisHalo('neptune', spinGroup, 85, body.radius * 1.45, body.radius * 2.15, 0.22, 0x93c5fd, 0.26, true, true, 0.08);
    }
  }

  // 3. Textured Solar System Debris Belts (Main Belt, Trojans, Kuiper Belt)
  const asteroidGeo = buildWarpedAsteroidGeometry(0.18);
  const asteroidMat = new THREE.MeshStandardMaterial({
    map: rockyDebrisPBR.map,
    normalMap: rockyDebrisPBR.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.14,
  });
  disposables.push(asteroidGeo, asteroidMat);

  const mainBeltCount = 900;
  const mainBelt = new THREE.InstancedMesh(asteroidGeo, asteroidMat, mainBeltCount);
  mainBelt.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const cC = new THREE.Color(0x88919e);
  const cS = new THREE.Color(0xb8aea2);
  const cM = new THREE.Color(0xe2ded8);
  for (let i = 0; i < mainBeltCount; i++) {
    const r = 40.5 + hash2(i, 1.7) * 9.5;
    const angle = (i / mainBeltCount) * Math.PI * 2 + hash2(i, 2.9) * 0.4;
    const y = (hash2(i, 4.1) - 0.5) * 3.4;
    const s = 0.35 + hash2(i, 6.3) * 1.45;
    dummy.position.set(Math.cos(angle) * r, y, -Math.sin(angle) * r);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    dummy.scale.set(s * 1.2, s * 0.85, s);
    dummy.updateMatrix();
    mainBelt.setMatrixAt(i, dummy.matrix);
    mainBelt.setColorAt(i, i % 5 === 0 ? cM : i % 2 === 0 ? cS : cC);
  }
  mainBelt.instanceMatrix.needsUpdate = true;
  if (mainBelt.instanceColor) mainBelt.instanceColor.needsUpdate = true;
  group.add(mainBelt);

  const trojanCount = 160;
  const trojanMesh = new THREE.InstancedMesh(asteroidGeo, asteroidMat, trojanCount);
  trojanMesh.frustumCulled = false;
  for (let i = 0; i < trojanCount; i++) {
    const isL4 = i < trojanCount / 2;
    const baseAngle = (isL4 ? Math.PI / 3 : -Math.PI / 3) + (hash2(i, 13.1) - 0.5) * 0.55;
    const r = 56.5 + hash2(i, 15.7) * 5.2;
    const y = (hash2(i, 17.3) - 0.5) * 4.5;
    const s = 0.45 + hash2(i, 19.8) * 1.3;
    dummy.position.set(Math.cos(baseAngle) * r, y, -Math.sin(baseAngle) * r);
    dummy.rotation.set(i * 0.3, i * 0.9, i * 0.6);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trojanMesh.setMatrixAt(i, dummy.matrix);
    trojanMesh.setColorAt(i, i % 3 === 0 ? cS : cC);
  }
  trojanMesh.instanceMatrix.needsUpdate = true;
  if (trojanMesh.instanceColor) trojanMesh.instanceColor.needsUpdate = true;
  group.add(trojanMesh);

  const kuiperCount = 800;
  const kuiperMat = new THREE.MeshStandardMaterial({
    map: icyDebrisPBR.map,
    normalMap: icyDebrisPBR.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.08,
  });
  const kuiperBelt = new THREE.InstancedMesh(asteroidGeo, kuiperMat, kuiperCount);
  kuiperBelt.frustumCulled = false;
  const cIce1 = new THREE.Color(0x93c5fd);
  const cIce2 = new THREE.Color(0xdbeafe);
  const cIce3 = new THREE.Color(0x7c8ea6);
  for (let i = 0; i < kuiperCount; i++) {
    const r = 122 + hash2(i, 21.4) * 28;
    const angle = (i / kuiperCount) * Math.PI * 2 + hash2(i, 23.7) * 0.3;
    const y = (hash2(i, 25.1) - 0.5) * 9.5;
    const s = 0.55 + hash2(i, 29.2) * 1.85;
    dummy.position.set(Math.cos(angle) * r, y, -Math.sin(angle) * r);
    dummy.rotation.set(i * 0.5, i * 0.8, i * 1.2);
    dummy.scale.set(s * 1.1, s * 0.9, s * 1.25);
    dummy.updateMatrix();
    kuiperBelt.setMatrixAt(i, dummy.matrix);
    kuiperBelt.setColorAt(i, i % 4 === 0 ? cIce1 : i % 2 === 0 ? cIce2 : cIce3);
  }
  kuiperBelt.instanceMatrix.needsUpdate = true;
  if (kuiperBelt.instanceColor) kuiperBelt.instanceColor.needsUpdate = true;
  group.add(kuiperBelt);
  disposables.push(kuiperMat);

  // 4. Two Eccentric Comets with volumetric gradient ion tails & glowing coma sprite
  const comets: Array<{
    holder: THREE.Group;
    tail: THREE.Mesh;
    semiMajor: number;
    ecc: number;
    incDeg: number;
    phase: number;
    speed: number;
  }> = [];

  const cometTailGeo = new THREE.ConeGeometry(0.75, 12.5, 16, 1, true);
  cometTailGeo.translate(0, 6.25, 0);
  cometTailGeo.rotateX(Math.PI / 2);
  const cometHeadGeo = new THREE.SphereGeometry(0.28, 16, 12);
  const cometHeadMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
  const cometTailMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x38bdf8) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float fade = pow(1.0 - vUv.y, 1.8) * 0.55;
        vec3 col = mix(uColor, vec3(1.0), pow(1.0 - vUv.y, 3.5) * 0.6);
        gl_FragColor = vec4(col, fade);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const comaMat = new THREE.SpriteMaterial({
    map: starSpriteTex,
    color: 0xbae6fd,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  disposables.push(cometTailGeo, cometHeadGeo, cometHeadMat, cometTailMat, comaMat);

  const cometDefs = [
    { semiMajor: 64, ecc: 0.62, incDeg: 19, phase: 0.6, speed: 0.045 },
    { semiMajor: 92, ecc: 0.56, incDeg: -26, phase: 3.4, speed: 0.028 },
  ];

  for (const cd of cometDefs) {
    const cPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 128; i++) {
      cPts.push(
        getEllipticalPoint(cd.semiMajor, cd.ecc, cd.incDeg, (i / 128) * Math.PI * 2, new THREE.Vector3())
      );
    }
    const cOrbGeo = new THREE.BufferGeometry().setFromPoints(cPts);
    const cOrbMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
    });
    group.add(new THREE.Line(cOrbGeo, cOrbMat));
    disposables.push(cOrbGeo, cOrbMat);

    const holder = new THREE.Group();
    const coma = new THREE.Sprite(comaMat);
    coma.scale.set(2.4, 2.4, 1);
    const head = new THREE.Mesh(cometHeadGeo, cometHeadMat);
    const tail = new THREE.Mesh(cometTailGeo, cometTailMat);
    holder.add(head, coma, tail);
    group.add(holder);
    comets.push({ holder, tail, ...cd });
  }

  const _outward = new THREE.Vector3();
  const _zAxis = new THREE.Vector3(0, 0, 1);

  const bodySpinRate = new Map(SOLAR_BODIES.map((b) => [b.id, b.axialSpinRadS]));

  const update: SolarSystemRig['update'] = (deltaSec, isPlaying, speedMultiplier) => {
    // True 1:1 simulated seconds elapsed (exact Keplerian/sidereal ratios preserved)
    const simSec = isPlaying ? deltaSec * speedMultiplier : 0;

    planetSpins.forEach((spinObj, id) => {
      const rate = bodySpinRate.get(id) ?? 0;
      spinObj.rotation.y += simSec * rate;
    });

    for (const body of SOLAR_BODIES) {
      if (body.kind !== 'planet') continue;
      const curPhase = (orbitPhases.get(body.id) ?? 0) + simSec * body.orbitSpeed;
      orbitPhases.set(body.id, curPhase);
      const holder = bodyGroups.get(body.id);
      if (holder) {
        getEllipticalPoint(
          body.orbitRadius,
          body.eccentricity,
          body.inclinationDeg,
          curPhase,
          holder.position
        );
      }
    }

    for (const m of moonOrbits) {
      // Scale moon visual orbit rates from real sidereal ratios
      m.pivot.rotation.y += simSec * (TWO_PI / (27.32166 * DAY_SEC)) * m.speed;
    }

    mainBelt.rotation.y += simSec * (TWO_PI / (1620 * DAY_SEC));
    kuiperBelt.rotation.y += simSec * (TWO_PI / (92400 * DAY_SEC));
    trojanMesh.rotation.y = orbitPhases.get('jupiter') ?? 0;

    for (const sw of localDebrisSwarms) {
      sw.group.rotation.y += deltaSec * sw.spinSpeed;
      const targetOpacity = focusedPlanetId === sw.planetId ? 0.96 : sw.baseOpacity;
      sw.currentOpacity = THREE.MathUtils.lerp(sw.currentOpacity, targetOpacity, 0.12);
      for (const mat of sw.materials) {
        mat.opacity = sw.currentOpacity;
      }
      sw.group.visible = sw.currentOpacity > 0.02;
    }

    for (const c of comets) {
      // Real Halley-like (~75 yr) and Hale-Bopp-like (~250 yr) relative periods
      const realCometRadS = c.semiMajor < 75 ? TWO_PI / (27375 * DAY_SEC) : TWO_PI / (91250 * DAY_SEC);
      c.phase += simSec * realCometRadS;
      getEllipticalPoint(c.semiMajor, c.ecc, c.incDeg, c.phase, c.holder.position);
      _outward.copy(c.holder.position).normalize();
      c.tail.quaternion.setFromUnitVectors(_zAxis, _outward);
      const distFactor = THREE.MathUtils.clamp(55 / Math.max(12, c.holder.position.length()), 0.35, 1.85);
      c.tail.scale.set(distFactor * 0.72, distFactor * 0.72, distFactor);
    }
  };

  const setFocusedBody: SolarSystemRig['setFocusedBody'] = (id) => {
    focusedPlanetId = id;
  };

  const getFocusTarget: SolarSystemRig['getFocusTarget'] = (id, outPos) => {
    const meta = SOLAR_BODIES.find((b) => b.id === id) ?? null;
    if (!meta) return null;
    if (meta.kind === 'belt') {
      outPos.set(0, 0, 0);
      return meta;
    }
    const obj = bodyGroups.get(id);
    if (obj) outPos.copy(obj.position);
    else outPos.set(0, 0, 0);
    return meta;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  update(0, false, 1);

  return {
    group,
    clickables,
    bodyGroups,
    update,
    setFocusedBody,
    getFocusTarget,
    dispose,
  };
}
