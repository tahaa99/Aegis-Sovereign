import * as THREE from 'three';
import earthDayUrl from '../assets/earth/earth_day_4096.jpg';
import earthNightUrl from '../assets/earth/earth_night_4096.jpg';
import earthNormalUrl from '../assets/earth/earth_normal_2048.jpg';
import earthSpecularUrl from '../assets/earth/earth_specular_2048.jpg';
import earthCloudsUrl from '../assets/earth/earth_clouds_1024.png';

export interface EarthTextureSet {
  albedoMap: THREE.Texture;
  roughnessMap: THREE.CanvasTexture;
  specularMap: THREE.Texture;
  normalMap: THREE.Texture;
  nightLightsMap: THREE.Texture;
  cloudsMap: THREE.CanvasTexture;
  cloudsBumpMap: THREE.CanvasTexture;
}

export interface SpacecraftTextureSet {
  solarPanelMap: THREE.CanvasTexture;
  solarPanelRoughnessMap: THREE.CanvasTexture;
  solarPanelNormalMap: THREE.CanvasTexture;
  kaptonFoilMap: THREE.CanvasTexture;
  kaptonFoilNormalMap: THREE.CanvasTexture;
  kaptonFoilRoughnessMap: THREE.CanvasTexture;
  hullPanelMap: THREE.CanvasTexture;
  hullPanelNormalMap: THREE.CanvasTexture;
  hullPanelRoughnessMap: THREE.CanvasTexture;
  radiatorMap: THREE.CanvasTexture;
  radiatorNormalMap: THREE.CanvasTexture;
  debrisAlbedoMap: THREE.CanvasTexture;
  debrisNormalMap: THREE.CanvasTexture;
  debrisRoughnessMap: THREE.CanvasTexture;
  starSpriteMap: THREE.CanvasTexture;
}

// Deterministic pseudo-random helper so procedural textures look organic and repeatable
function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function configureTexture<T extends THREE.Texture>(
  tex: T,
  colorSpace: THREE.ColorSpace,
  maxAnisotropy: number,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping
): T {
  tex.colorSpace = colorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = wrapT;
  tex.needsUpdate = true;
  return tex;
}

function heightBufferToNormalCanvas(
  hBuf: Float32Array,
  w: number,
  h: number,
  strength: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const y0 = (y - 1 + h) % h;
    const y1 = (y + 1) % h;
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
  return canvas;
}

export function createEarthTextures(maxAnisotropy: number): EarthTextureSet {
  const loader = new THREE.TextureLoader();

  const albedoMap = configureTexture(
    loader.load(earthDayUrl, (t) => {
      t.needsUpdate = true;
    }),
    THREE.SRGBColorSpace,
    maxAnisotropy
  );

  const nightLightsMap = configureTexture(
    loader.load(earthNightUrl, (t) => {
      t.needsUpdate = true;
    }),
    THREE.SRGBColorSpace,
    maxAnisotropy
  );

  const normalMap = configureTexture(
    loader.load(earthNormalUrl, (t) => {
      t.needsUpdate = true;
    }),
    THREE.NoColorSpace,
    maxAnisotropy
  );

  const specularMap = configureTexture(
    loader.load(earthSpecularUrl, (t) => {
      t.needsUpdate = true;
    }),
    THREE.NoColorSpace,
    maxAnisotropy
  );

  // Build crisp cloud albedo + matching volumetric bump map from source alpha
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 4;
  cloudCanvas.height = 2;
  const cloudCtx = cloudCanvas.getContext('2d')!;
  cloudCtx.clearRect(0, 0, 4, 2);

  const cloudBumpCanvas = document.createElement('canvas');
  cloudBumpCanvas.width = 4;
  cloudBumpCanvas.height = 2;
  const cloudBumpCtx = cloudBumpCanvas.getContext('2d')!;
  cloudBumpCtx.fillStyle = 'rgb(128,128,128)';
  cloudBumpCtx.fillRect(0, 0, 4, 2);

  const cloudsMap = configureTexture(
    new THREE.CanvasTexture(cloudCanvas),
    THREE.SRGBColorSpace,
    maxAnisotropy
  );
  const cloudsBumpMap = configureTexture(
    new THREE.CanvasTexture(cloudBumpCanvas),
    THREE.NoColorSpace,
    maxAnisotropy
  );

  const cloudImg = new Image();
  cloudImg.onload = () => {
    const w = cloudImg.naturalWidth || 1024;
    const h = cloudImg.naturalHeight || 512;
    cloudCanvas.width = w;
    cloudCanvas.height = h;
    cloudCtx.clearRect(0, 0, w, h);
    cloudCtx.drawImage(cloudImg, 0, 0, w, h);
    const imgData = cloudCtx.getImageData(0, 0, w, h);
    const d = imgData.data;

    cloudBumpCanvas.width = w;
    cloudBumpCanvas.height = h;
    const bumpData = cloudBumpCtx.createImageData(w, h);
    const b = bumpData.data;

    for (let i = 0; i < d.length; i += 4) {
      const srcAlpha = d[i + 3] / 255;
      // Preserve wispy atmospheric gaps while giving dense cyclone tops crisp relief
      const density =
        srcAlpha < 0.02
          ? 0
          : Math.min(1, Math.pow(srcAlpha, 0.88) * 1.12);
      // Slight cool-white shadow tint on thin edges, pure bright sunlit white on thick tops
      const tint = Math.round(234 + density * 21);
      d[i] = Math.min(255, tint);
      d[i + 1] = Math.min(255, tint + 2);
      d[i + 2] = 255;
      d[i + 3] = Math.round(density * 255);

      const bumpByte = Math.round(Math.pow(density, 0.72) * 255);
      b[i] = bumpByte;
      b[i + 1] = bumpByte;
      b[i + 2] = bumpByte;
      b[i + 3] = 255;
    }
    cloudCtx.putImageData(imgData, 0, 0);
    cloudBumpCtx.putImageData(bumpData, 0, 0);
    cloudsMap.needsUpdate = true;
    cloudsBumpMap.needsUpdate = true;
  };
  cloudImg.src = earthCloudsUrl;

  // Convert full-res NASA ocean/land specular mask into physically tuned PBR roughnessMap
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 4;
  roughCanvas.height = 2;
  const roughCtx = roughCanvas.getContext('2d')!;
  roughCtx.fillStyle = 'rgb(140, 140, 140)';
  roughCtx.fillRect(0, 0, 4, 2);

  const roughnessMap = configureTexture(
    new THREE.CanvasTexture(roughCanvas),
    THREE.NoColorSpace,
    maxAnisotropy
  );

  const specImg = new Image();
  specImg.onload = () => {
    const w = specImg.naturalWidth || 2048;
    const h = specImg.naturalHeight || 1024;
    roughCanvas.width = w;
    roughCanvas.height = h;
    roughCtx.drawImage(specImg, 0, 0, w, h);
    const imgData = roughCtx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const oceanWeight = pixels[i] / 255;
      // Smooth coastal transition: deep ocean ~0.16 specular water, continents ~0.90 matte terrain
      const smoothOcean = oceanWeight * oceanWeight * (3 - 2 * oceanWeight);
      const roughByte = Math.round((0.9 - smoothOcean * 0.74) * 255);
      pixels[i] = roughByte;
      pixels[i + 1] = roughByte;
      pixels[i + 2] = roughByte;
    }
    roughCtx.putImageData(imgData, 0, 0);
    roughnessMap.needsUpdate = true;
  };
  specImg.src = earthSpecularUrl;

  return {
    albedoMap,
    roughnessMap,
    specularMap,
    normalMap,
    nightLightsMap,
    cloudsMap,
    cloudsBumpMap,
  };
}

export function createSpacecraftTextures(
  maxAnisotropy: number
): SpacecraftTextureSet {
  // 1. Multi-Junction GaAs Solar Cell Array (512×512 Albedo, Roughness, Normal)
  const sSize = 512;
  const solarCanvas = document.createElement('canvas');
  solarCanvas.width = sSize;
  solarCanvas.height = sSize;
  const sCtx = solarCanvas.getContext('2d')!;

  const sRoughCanvas = document.createElement('canvas');
  sRoughCanvas.width = sSize;
  sRoughCanvas.height = sSize;
  const srCtx = sRoughCanvas.getContext('2d')!;

  const sHeight = new Float32Array(sSize * sSize);

  // Dark anodized carbon substrate between cells
  sCtx.fillStyle = '#090f1d';
  sCtx.fillRect(0, 0, sSize, sSize);
  srCtx.fillStyle = 'rgb(198, 198, 198)'; // matte gaps
  srCtx.fillRect(0, 0, sSize, sSize);

  const cols = 8;
  const rows = 4;
  const cw = sSize / cols;
  const ch = sSize / rows;
  const pad = 4;
  const cham = 7;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + pad;
      const y = r * ch + pad;
      const w = cw - pad * 2;
      const h = ch - pad * 2;

      // Subtle per-cell multi-junction blue-indigo reflectance variance
      const v = hash2D(c + 3.1, r + 7.7);
      const cellGrad = sCtx.createLinearGradient(x, y, x + w, y + h);
      cellGrad.addColorStop(0, `rgb(${10 + Math.round(v * 6)}, ${28 + Math.round(v * 14)}, ${82 + Math.round(v * 26)})`);
      cellGrad.addColorStop(0.55, `rgb(${16 + Math.round(v * 10)}, ${52 + Math.round(v * 18)}, ${132 + Math.round(v * 34)})`);
      cellGrad.addColorStop(1, `rgb(${8 + Math.round(v * 5)}, ${24 + Math.round(v * 10)}, ${70 + Math.round(v * 20)})`);

      // Chamfered silicon wafer path
      sCtx.beginPath();
      sCtx.moveTo(x + cham, y);
      sCtx.lineTo(x + w - cham, y);
      sCtx.lineTo(x + w, y + cham);
      sCtx.lineTo(x + w, y + h - cham);
      sCtx.lineTo(x + w - cham, y + h);
      sCtx.lineTo(x + cham, y + h);
      sCtx.lineTo(x, y + h - cham);
      sCtx.lineTo(x, y + cham);
      sCtx.closePath();
      sCtx.fillStyle = cellGrad;
      sCtx.fill();

      // Glossy anti-reflective glass coating on wafer surface
      srCtx.beginPath();
      srCtx.moveTo(x + cham, y);
      srCtx.lineTo(x + w - cham, y);
      srCtx.lineTo(x + w, y + cham);
      srCtx.lineTo(x + w, y + h - cham);
      srCtx.lineTo(x + w - cham, y + h);
      srCtx.lineTo(x + cham, y + h);
      srCtx.lineTo(x, y + h - cham);
      srCtx.lineTo(x, y + cham);
      srCtx.closePath();
      srCtx.fillStyle = 'rgb(28, 28, 28)';
      srCtx.fill();

      // Raise cell plateau in normal height buffer
      for (let py = Math.floor(y); py < Math.min(sSize, Math.ceil(y + h)); py++) {
        for (let px = Math.floor(x); px < Math.min(sSize, Math.ceil(x + w)); px++) {
          sHeight[py * sSize + px] = 0.85;
        }
      }

      // Fine silver micro-finger collector gridlines
      sCtx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      sCtx.lineWidth = 1;
      for (let f = 1; f < 10; f++) {
        const fy = y + (h * f) / 10;
        sCtx.beginPath();
        sCtx.moveTo(x + 2, fy);
        sCtx.lineTo(x + w - 2, fy);
        sCtx.stroke();
      }

      // Dual vertical silver busbars
      sCtx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      sCtx.fillRect(x + w * 0.28, y + 1, 2, h - 2);
      sCtx.fillRect(x + w * 0.72, y + 1, 2, h - 2);

      // Corner silver interconnect tabs
      sCtx.fillStyle = '#e2e8f0';
      sCtx.fillRect(x + w - 6, y + 1, 5, 3);
      sCtx.fillRect(x + 1, y + h - 4, 5, 3);

      // Cell edge border
      sCtx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
      sCtx.lineWidth = 1.2;
      sCtx.stroke();
    }
  }

  // Central gold copper-kapton power harness spine
  sCtx.fillStyle = '#d97706';
  sCtx.fillRect(0, sSize / 2 - 4, sSize, 8);
  sCtx.fillStyle = '#fbbf24';
  sCtx.fillRect(0, sSize / 2 - 1.5, sSize, 3);
  srCtx.fillStyle = 'rgb(96, 96, 96)';
  srCtx.fillRect(0, sSize / 2 - 4, sSize, 8);

  const solarPanelMap = configureTexture(
    new THREE.CanvasTexture(solarCanvas),
    THREE.SRGBColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const solarPanelRoughnessMap = configureTexture(
    new THREE.CanvasTexture(sRoughCanvas),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const solarPanelNormalMap = configureTexture(
    new THREE.CanvasTexture(heightBufferToNormalCanvas(sHeight, sSize, sSize, 2.2)),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );

  // 2. Crinkled Gold Kapton MLI Blanket (256×256 Albedo, Normal, Roughness)
  const kSize = 256;
  const kHeight = new Float32Array(kSize * kSize);
  const kAlbedoCanvas = document.createElement('canvas');
  kAlbedoCanvas.width = kSize;
  kAlbedoCanvas.height = kSize;
  const kaCtx = kAlbedoCanvas.getContext('2d')!;
  const kaImg = kaCtx.createImageData(kSize, kSize);

  const kRoughCanvas = document.createElement('canvas');
  kRoughCanvas.width = kSize;
  kRoughCanvas.height = kSize;
  const krCtx = kRoughCanvas.getContext('2d')!;
  const krImg = krCtx.createImageData(kSize, kSize);

  for (let y = 0; y < kSize; y++) {
    for (let x = 0; x < kSize; x++) {
      // Multi-octave angular faceted foil crinkles
      const w1 = Math.abs(Math.sin(x * 0.08 + Math.cos(y * 0.09) * 2.1));
      const w2 = Math.abs(Math.cos(y * 0.14 + Math.sin(x * 0.11) * 1.9));
      const w3 = Math.abs(Math.sin((x + y) * 0.19 - Math.cos((x - y) * 0.12) * 1.4));
      const w4 = Math.sin(x * 0.43 + y * 0.37) * 0.5 + 0.5;
      const quilt = w1 * 0.38 + w2 * 0.34 + w3 * 0.2 + w4 * 0.08;
      kHeight[y * kSize + x] = quilt;

      const idx = (y * kSize + x) * 4;
      // Rich amber-copper to sunlit 24k Kapton gold
      const r = Math.min(255, Math.round(196 + quilt * 59));
      const g = Math.min(255, Math.round(122 + quilt * 78));
      const b = Math.min(255, Math.round(18 + quilt * 42));
      kaImg.data[idx] = r;
      kaImg.data[idx + 1] = g;
      kaImg.data[idx + 2] = b;
      kaImg.data[idx + 3] = 255;

      const roughByte = Math.round((0.14 + (1 - quilt) * 0.22) * 255);
      krImg.data[idx] = roughByte;
      krImg.data[idx + 1] = roughByte;
      krImg.data[idx + 2] = roughByte;
      krImg.data[idx + 3] = 255;
    }
  }
  kaCtx.putImageData(kaImg, 0, 0);
  krCtx.putImageData(krImg, 0, 0);

  // Authentic Kapton amber-polyimide tape seams
  kaCtx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
  kaCtx.lineWidth = 3;
  kaCtx.strokeRect(1.5, 1.5, kSize - 3, kSize - 3);
  kaCtx.beginPath();
  kaCtx.moveTo(0, kSize / 2);
  kaCtx.lineTo(kSize, kSize / 2);
  kaCtx.stroke();

  const kaptonFoilMap = configureTexture(
    new THREE.CanvasTexture(kAlbedoCanvas),
    THREE.SRGBColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const kaptonFoilRoughnessMap = configureTexture(
    new THREE.CanvasTexture(kRoughCanvas),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const kaptonFoilNormalMap = configureTexture(
    new THREE.CanvasTexture(heightBufferToNormalCanvas(kHeight, kSize, kSize, 3.8)),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );

  // 3. Machined Aerospace Hull Plating (512×512 Albedo, Normal, Roughness)
  const hSize = 512;
  const hullCanvas = document.createElement('canvas');
  hullCanvas.width = hSize;
  hullCanvas.height = hSize;
  const hCtx = hullCanvas.getContext('2d')!;

  const hRoughCanvas = document.createElement('canvas');
  hRoughCanvas.width = hSize;
  hRoughCanvas.height = hSize;
  const hrCtx = hRoughCanvas.getContext('2d')!;

  const hHeight = new Float32Array(hSize * hSize);
  hHeight.fill(0.75);

  const hullGrad = hCtx.createLinearGradient(0, 0, hSize, hSize);
  hullGrad.addColorStop(0, '#d5dfe9');
  hullGrad.addColorStop(0.45, '#eef3f8');
  hullGrad.addColorStop(1, '#c3cfdc');
  hCtx.fillStyle = hullGrad;
  hCtx.fillRect(0, 0, hSize, hSize);

  hrCtx.fillStyle = 'rgb(88, 88, 88)';
  hrCtx.fillRect(0, 0, hSize, hSize);

  // Subtle brushed aluminum horizontal grain streaks
  for (let y = 0; y < hSize; y += 2) {
    const gNoise = hash2D(y * 0.37, 1.9);
    hCtx.fillStyle =
      gNoise > 0.5
        ? `rgba(255,255,255,${(gNoise - 0.5) * 0.1})`
        : `rgba(51,65,85,${(0.5 - gNoise) * 0.08})`;
    hCtx.fillRect(0, y, hSize, 1.5);
  }

  const pCols = 4;
  const pRows = 4;
  const pw = hSize / pCols;
  const ph = hSize / pRows;

  for (let r = 0; r < pRows; r++) {
    for (let c = 0; c < pCols; c++) {
      const px = c * pw;
      const py = r * ph;
      const pv = hash2D(c + 5.3, r + 2.1);

      // Slight panel-to-panel alloy tint & roughness shift
      hCtx.fillStyle =
        pv > 0.5
          ? `rgba(255,255,255,${0.05 + (pv - 0.5) * 0.18})`
          : `rgba(100,116,139,${0.06 + (0.5 - pv) * 0.14})`;
      hCtx.fillRect(px + 3, py + 3, pw - 6, ph - 6);

      const rb = Math.round(72 + pv * 42);
      hrCtx.fillStyle = `rgb(${rb},${rb},${rb})`;
      hrCtx.fillRect(px + 3, py + 3, pw - 6, ph - 6);

      // Recessed panel seam groove
      hCtx.strokeStyle = '#475569';
      hCtx.lineWidth = 2;
      hCtx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

      // Carve seam in height buffer
      for (let i = 0; i < pw; i++) {
        hHeight[Math.floor(py) * hSize + Math.floor(px + i)] = 0.1;
        hHeight[Math.min(hSize - 1, Math.floor(py + 1)) * hSize + Math.floor(px + i)] = 0.25;
      }
      for (let j = 0; j < ph; j++) {
        hHeight[Math.floor(py + j) * hSize + Math.floor(px)] = 0.1;
        hHeight[Math.floor(py + j) * hSize + Math.min(hSize - 1, Math.floor(px + 1))] = 0.25;
      }

      // Corner & mid-edge machined fasteners / rivets
      const rivets: Array<[number, number]> = [
        [px + 10, py + 10],
        [px + pw - 10, py + 10],
        [px + 10, py + ph - 10],
        [px + pw - 10, py + ph - 10],
        [px + pw / 2, py + 10],
        [px + pw / 2, py + ph - 10],
      ];
      for (const [rx, ry] of rivets) {
        hCtx.fillStyle = '#334155';
        hCtx.beginPath();
        hCtx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        hCtx.fill();
        hCtx.fillStyle = '#e2e8f0';
        hCtx.beginPath();
        hCtx.arc(rx - 0.6, ry - 0.6, 0.9, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  // Dark carbon radiator louver band + aerospace caution stripe
  hCtx.fillStyle = '#0f172a';
  hCtx.fillRect(0, 236, hSize, 26);
  hrCtx.fillStyle = 'rgb(165,165,165)';
  hrCtx.fillRect(0, 236, hSize, 26);
  for (let x = 8; x < hSize; x += 16) {
    hCtx.fillStyle = '#334155';
    hCtx.fillRect(x, 240, 8, 18);
  }
  hCtx.fillStyle = '#d97706';
  hCtx.fillRect(0, 266, hSize, 8);
  // Subtle black diagonal stencil hazard marks on the amber band
  hCtx.fillStyle = '#1e293b';
  for (let x = 0; x < hSize; x += 24) {
    hCtx.fillRect(x, 266, 8, 8);
  }

  // Subtle thermal discoloration & micrometeoroid speckle
  for (let i = 0; i < 65; i++) {
    const sx = hash2D(i, 11.4) * hSize;
    const sy = hash2D(i, 29.7) * hSize;
    const sr = 1 + hash2D(i, 43.2) * 3.5;
    hCtx.fillStyle = 'rgba(30, 41, 59, 0.14)';
    hCtx.beginPath();
    hCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    hCtx.fill();
  }

  const hullPanelMap = configureTexture(
    new THREE.CanvasTexture(hullCanvas),
    THREE.SRGBColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const hullPanelRoughnessMap = configureTexture(
    new THREE.CanvasTexture(hRoughCanvas),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const hullPanelNormalMap = configureTexture(
    new THREE.CanvasTexture(heightBufferToNormalCanvas(hHeight, hSize, hSize, 3.0)),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );

  // 4. White Ceramic / OSR Thermal Radiator Tile Texture (256×256)
  const rSize = 256;
  const radCanvas = document.createElement('canvas');
  radCanvas.width = rSize;
  radCanvas.height = rSize;
  const rCtx = radCanvas.getContext('2d')!;
  const radHeight = new Float32Array(rSize * rSize);
  radHeight.fill(0.8);

  rCtx.fillStyle = '#eef2f6';
  rCtx.fillRect(0, 0, rSize, rSize);
  const rStep = 32;
  for (let ry = 0; ry < rSize; ry += rStep) {
    for (let rx = 0; rx < rSize; rx += rStep) {
      const shade = 232 + Math.round(hash2D(rx, ry) * 18);
      rCtx.fillStyle = `rgb(${shade},${shade + 2},${Math.min(255, shade + 5)})`;
      rCtx.fillRect(rx + 1, ry + 1, rStep - 2, rStep - 2);
      rCtx.strokeStyle = '#cbd5e1';
      rCtx.lineWidth = 1;
      rCtx.strokeRect(rx + 0.5, ry + 0.5, rStep - 1, rStep - 1);
      for (let i = 0; i < rStep; i++) {
        radHeight[ry * rSize + rx + i] = 0.25;
      }
      for (let j = 0; j < rStep; j++) {
        radHeight[(ry + j) * rSize + rx] = 0.25;
      }
    }
  }
  const radiatorMap = configureTexture(
    new THREE.CanvasTexture(radCanvas),
    THREE.SRGBColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const radiatorNormalMap = configureTexture(
    new THREE.CanvasTexture(heightBufferToNormalCanvas(radHeight, rSize, rSize, 2.1)),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );

  // 5. Weathered / Scorched Orbital Debris PBR Texture Set (256×256)
  const dSize = 256;
  const dAlbedoCanvas = document.createElement('canvas');
  dAlbedoCanvas.width = dSize;
  dAlbedoCanvas.height = dSize;
  const daCtx = dAlbedoCanvas.getContext('2d')!;

  const dRoughCanvas = document.createElement('canvas');
  dRoughCanvas.width = dSize;
  dRoughCanvas.height = dSize;
  const drCtx = dRoughCanvas.getContext('2d')!;

  const dHeight = new Float32Array(dSize * dSize);
  const daImg = daCtx.createImageData(dSize, dSize);
  const drImg = drCtx.createImageData(dSize, dSize);

  for (let y = 0; y < dSize; y++) {
    for (let x = 0; x < dSize; x++) {
      // Scorched metal streaks + pitted micro-crater noise
      const n1 = Math.sin(x * 0.055 + Math.cos(y * 0.06) * 2.4) * 0.5 + 0.5;
      const n2 = Math.cos(y * 0.14 + Math.sin(x * 0.09) * 1.8) * 0.5 + 0.5;
      const grain = hash2D(x * 0.7, y * 0.7);
      const pit = grain > 0.96 ? -0.45 : grain * 0.14;
      const mix = n1 * 0.48 + n2 * 0.36 + pit;
      dHeight[y * dSize + x] = mix;

      // Exposed titanium silver transitioning to heat-oxidized bronze & dark soot
      const burn = Math.max(0, Math.min(1, 1 - mix * 1.15));
      const idx = (y * dSize + x) * 4;
      daImg.data[idx] = Math.round(205 - burn * 125 + grain * 18);
      daImg.data[idx + 1] = Math.round(212 - burn * 148 + grain * 14);
      daImg.data[idx + 2] = Math.round(220 - burn * 170 + grain * 12);
      daImg.data[idx + 3] = 255;

      // Shiny exposed edges (0.25), matte scorched soot (0.86)
      const rb = Math.round((0.24 + burn * 0.62) * 255);
      drImg.data[idx] = rb;
      drImg.data[idx + 1] = rb;
      drImg.data[idx + 2] = rb;
      drImg.data[idx + 3] = 255;
    }
  }
  daCtx.putImageData(daImg, 0, 0);
  drCtx.putImageData(drImg, 0, 0);

  // Add realistic micrometeoroid impact scars & flaking paint scratches
  daCtx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  daCtx.lineWidth = 1.2;
  for (let i = 0; i < 24; i++) {
    const x1 = hash2D(i, 3.3) * dSize;
    const y1 = hash2D(i, 9.1) * dSize;
    const ang = hash2D(i, 17.5) * Math.PI * 2;
    const len = 8 + hash2D(i, 22.8) * 32;
    daCtx.beginPath();
    daCtx.moveTo(x1, y1);
    daCtx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    daCtx.stroke();
  }

  const debrisAlbedoMap = configureTexture(
    new THREE.CanvasTexture(dAlbedoCanvas),
    THREE.SRGBColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const debrisRoughnessMap = configureTexture(
    new THREE.CanvasTexture(dRoughCanvas),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );
  const debrisNormalMap = configureTexture(
    new THREE.CanvasTexture(heightBufferToNormalCanvas(dHeight, dSize, dSize, 3.2)),
    THREE.NoColorSpace,
    maxAnisotropy,
    THREE.RepeatWrapping
  );

  // 6. Soft Radial Star Sprite Texture (prevents square pixel stars)
  const starCanvas = document.createElement('canvas');
  starCanvas.width = 64;
  starCanvas.height = 64;
  const stCtx = starCanvas.getContext('2d')!;
  const stGrad = stCtx.createRadialGradient(32, 32, 0.5, 32, 32, 31);
  stGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  stGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.92)');
  stGrad.addColorStop(0.42, 'rgba(210, 232, 255, 0.32)');
  stGrad.addColorStop(1, 'rgba(180, 215, 255, 0.0)');
  stCtx.fillStyle = stGrad;
  stCtx.fillRect(0, 0, 64, 64);

  const starSpriteMap = new THREE.CanvasTexture(starCanvas);
  starSpriteMap.colorSpace = THREE.SRGBColorSpace;
  starSpriteMap.needsUpdate = true;

  return {
    solarPanelMap,
    solarPanelRoughnessMap,
    solarPanelNormalMap,
    kaptonFoilMap,
    kaptonFoilNormalMap,
    kaptonFoilRoughnessMap,
    hullPanelMap,
    hullPanelNormalMap,
    hullPanelRoughnessMap,
    radiatorMap,
    radiatorNormalMap,
    debrisAlbedoMap,
    debrisNormalMap,
    debrisRoughnessMap,
    starSpriteMap,
  };
}
