import * as THREE from 'three';

const ESRI_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';

const MAX_MERCATOR_LAT_DEG = 85.05112878;
const MAX_CACHE_TILES = 96;
const PATCH_SEGMENTS = 10;

export interface SatelliteTileStatus {
  active: boolean;
  zoom: number;
  latDeg: number;
  lonDeg: number;
  loadedTiles: number;
  pendingTiles: number;
}

interface TileCacheEntry {
  key: string;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  texture: THREE.Texture | null;
  status: 'loading' | 'ready' | 'error';
  lastUsedFrame: number;
  zoom: number;
}

export interface EarthTileOverlay {
  group: THREE.Group;
  update: (
    cameraWorldPos: THREE.Vector3,
    earthMesh: THREE.Mesh,
    sunDir: THREE.Vector3,
    enabled: boolean,
    earthRadius: number
  ) => { status: SatelliteTileStatus; tileFadeFactor: number };
  dispose: () => void;
}

function latToTileY(latDeg: number, zoom: number): number {
  const clamped = THREE.MathUtils.clamp(
    latDeg,
    -MAX_MERCATOR_LAT_DEG,
    MAX_MERCATOR_LAT_DEG
  );
  const rad = THREE.MathUtils.degToRad(clamped);
  const n = Math.pow(2, zoom);
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n
  );
}

function lonToTileX(lonDeg: number, zoom: number): number {
  const n = Math.pow(2, zoom);
  const wrapped = ((((lonDeg + 180) % 360) + 360) % 360) / 360;
  return Math.floor(wrapped * n) % n;
}

function tileYToLatRad(ty: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * ty) / Math.pow(2, zoom);
  return Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function buildCurvedTileGeometry(
  tx: number,
  ty: number,
  zoom: number,
  radius: number
): THREE.BufferGeometry {
  const n = Math.pow(2, zoom);
  const lonWest = (tx / n) * 360 - 180;
  const lonEast = ((tx + 1) / n) * 360 - 180;
  const latNorthRad = tileYToLatRad(ty, zoom);
  const latSouthRad = tileYToLatRad(ty + 1, zoom);

  const cols = PATCH_SEGMENTS;
  const rows = PATCH_SEGMENTS;
  const vertCount = (cols + 1) * (rows + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let r = 0; r <= rows; r++) {
    // v = 1 at north edge (top of tile image), v = 0 at south edge
    const v = r / rows;
    // Interpolate linearly in Web Mercator Y space so tile pixels align perfectly
    const mercY = THREE.MathUtils.lerp(ty + 1, ty, v);
    const latRad =
      r === 0 ? latSouthRad : r === rows ? latNorthRad : tileYToLatRad(mercY, zoom);
    const theta = Math.PI / 2 - latRad;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const lonDeg = THREE.MathUtils.lerp(lonWest, lonEast, u);
      const phi = THREE.MathUtils.degToRad(lonDeg + 180);

      // Exact match to Three.js SphereGeometry vertex layout
      const nx = -Math.cos(phi) * sinTheta;
      const ny = cosTheta;
      const nz = Math.sin(phi) * sinTheta;

      positions[ptr] = nx * radius;
      positions[ptr + 1] = ny * radius;
      positions[ptr + 2] = nz * radius;

      normals[ptr] = nx;
      normals[ptr + 1] = ny;
      normals[ptr + 2] = nz;
      ptr += 3;

      uvs[uvPtr] = u;
      uvs[uvPtr + 1] = v;
      uvPtr += 2;
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = (r + 1) * (cols + 1) + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createEarthTileOverlay(maxAnisotropy: number): EarthTileOverlay {
  const group = new THREE.Group();
  const cache = new Map<string, TileCacheEntry>();
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');

  const _localCam = new THREE.Vector3();
  const _invQuat = new THREE.Quaternion();
  let frameCounter = 0;
  let disposed = false;

  const evictIfNeeded = (activeKeys: Set<string>) => {
    if (cache.size <= MAX_CACHE_TILES) return;
    const candidates = Array.from(cache.values())
      .filter((entry) => !activeKeys.has(entry.key))
      .sort((a, b) => a.lastUsedFrame - b.lastUsedFrame);

    while (cache.size > MAX_CACHE_TILES && candidates.length > 0) {
      const oldest = candidates.shift()!;
      group.remove(oldest.mesh);
      oldest.mesh.geometry.dispose();
      oldest.material.dispose();
      if (oldest.texture) oldest.texture.dispose();
      cache.delete(oldest.key);
    }
  };

  const getOrCreateTile = (
    tx: number,
    ty: number,
    zoom: number,
    earthRadius: number,
    sunDir: THREE.Vector3
  ): TileCacheEntry => {
    const key = `${zoom}/${ty}/${tx}`;
    const existing = cache.get(key);
    if (existing) {
      existing.lastUsedFrame = frameCounter;
      return existing;
    }

    // Offset slightly per zoom level so higher-detail zoom tiles always layer cleanly above lower ones
    const layerRadius = earthRadius + 0.008 + zoom * 0.0014;
    const geometry = buildCurvedTileGeometry(tx, ty, zoom, layerRadius);
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -zoom,
      polygonOffsetUnits: -zoom,
    });

    // Keep night-side VIIRS city lights visible by fading satellite tile alpha across terminator
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = { value: sunDir };
      shader.vertexShader =
        'varying vec3 vTileWorldNormal;\n' +
        shader.vertexShader.replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          vTileWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader =
        'uniform vec3 uSunDir;\nvarying vec3 vTileWorldNormal;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `float tileSunDot = dot(normalize(vTileWorldNormal), normalize(uSunDir));
          float dayTileMask = smoothstep(-0.18, 0.14, tileSunDot);
          diffuseColor.a *= dayTileMask;
          #include <opaque_fragment>`
        );
    };

    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    group.add(mesh);

    const entry: TileCacheEntry = {
      key,
      mesh,
      material,
      texture: null,
      status: 'loading',
      lastUsedFrame: frameCounter,
      zoom,
    };
    cache.set(key, entry);

    const url = `${ESRI_TILE_URL}/${zoom}/${ty}/${tx}`;
    loader.load(
      url,
      (tex) => {
        if (disposed || !cache.has(key)) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAnisotropy;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;

        entry.texture = tex;
        entry.material.map = tex;
        entry.material.needsUpdate = true;
        entry.status = 'ready';
      },
      undefined,
      () => {
        entry.status = 'error';
      }
    );

    return entry;
  };

  const update: EarthTileOverlay['update'] = (
    cameraWorldPos,
    earthMesh,
    sunDir,
    enabled,
    earthRadius
  ) => {
    frameCounter++;

    const altitude = cameraWorldPos.length() - earthRadius;

    // Convert camera world position into Earth's GMST-rotated local space
    _invQuat.copy(earthMesh.quaternion).invert();
    _localCam.copy(cameraWorldPos).applyQuaternion(_invQuat).normalize();
    const latDeg = THREE.MathUtils.radToDeg(
      Math.asin(THREE.MathUtils.clamp(_localCam.y, -1, 1))
    );
    const lonDeg = THREE.MathUtils.radToDeg(
      Math.atan2(-_localCam.z, _localCam.x)
    );

    // Activate seamlessly as user zooms toward Earth surface
    const fadeIn = enabled
      ? THREE.MathUtils.clamp((10.5 - altitude) / 3.2, 0, 1)
      : 0;

    if (fadeIn <= 0.01) {
      group.visible = false;
      return {
        status: {
          active: false,
          zoom: 0,
          latDeg,
          lonDeg,
          loadedTiles: 0,
          pendingTiles: 0,
        },
        tileFadeFactor: 0,
      };
    }

    group.visible = true;

    // Select crisp Web Mercator zoom tier based on surface altitude
    const zoom =
      altitude < 0.72
        ? 7
        : altitude < 1.55
          ? 6
          : altitude < 3.1
            ? 5
            : altitude < 6.2
              ? 4
              : 3;

    const n = Math.pow(2, zoom);
    const centerTx = lonToTileX(lonDeg, zoom);
    const centerTy = latToTileY(latDeg, zoom);
    const spanX = zoom >= 5 ? 2 : 2;
    const spanY = zoom >= 6 ? 1 : 2;

    const activeKeys = new Set<string>();
    let loadedTiles = 0;
    let pendingTiles = 0;

    for (let dy = -spanY; dy <= spanY; dy++) {
      const ty = centerTy + dy;
      if (ty < 0 || ty >= n) continue;
      for (let dx = -spanX; dx <= spanX; dx++) {
        const tx = ((centerTx + dx) % n + n) % n;
        const entry = getOrCreateTile(tx, ty, zoom, earthRadius, sunDir);
        activeKeys.add(entry.key);
        if (entry.status === 'ready') {
          loadedTiles++;
        } else if (entry.status === 'loading') {
          pendingTiles++;
        }
      }
    }

    // Update visibility & smooth opacity transition
    cache.forEach((entry) => {
      const isWanted = activeKeys.has(entry.key);
      if (entry.status === 'ready' && isWanted) {
        entry.mesh.visible = true;
        entry.material.opacity = THREE.MathUtils.lerp(
          entry.material.opacity,
          fadeIn,
          0.18
        );
      } else if (entry.status === 'ready' && entry.material.opacity > 0.02 && entry.zoom < zoom) {
        // Keep slightly lower-res parent tile briefly visible while zoomed tile finishes loading
        entry.mesh.visible = true;
        entry.material.opacity = THREE.MathUtils.lerp(
          entry.material.opacity,
          pendingTiles > 0 ? fadeIn * 0.85 : 0,
          0.12
        );
      } else {
        entry.material.opacity = THREE.MathUtils.lerp(
          entry.material.opacity,
          0,
          0.2
        );
        if (entry.material.opacity <= 0.01) {
          entry.mesh.visible = false;
        }
      }
    });

    evictIfNeeded(activeKeys);

    return {
      status: {
        active: true,
        zoom,
        latDeg,
        lonDeg,
        loadedTiles,
        pendingTiles,
      },
      tileFadeFactor: fadeIn,
    };
  };

  const dispose = () => {
    disposed = true;
    cache.forEach((entry) => {
      group.remove(entry.mesh);
      entry.mesh.geometry.dispose();
      entry.material.dispose();
      if (entry.texture) entry.texture.dispose();
    });
    cache.clear();
  };

  return { group, update, dispose };
}
