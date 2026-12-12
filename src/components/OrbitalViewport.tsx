import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Gauge,
  Globe,
  Orbit,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ActiveManeuverSimulation,
  ActiveSelection,
  ConjunctionEvent,
  EarthEphemeris,
  OrbitalObject,
  OrbitalSector,
} from '../types/orbital';
import {
  EARTH_RADIUS,
  formatUtcAndPakistanTime,
  getSolarTelemetry,
  getSunDirectionThree,
} from '../three/orbitalMath';
import {
  OrbitalSceneRig,
  SelectableUserData,
  buildOrbitalScene,
} from '../three/earthAndOrbits';
import {
  SOLAR_BODIES,
  SolarBodyMeta,
  SolarSystemRig,
  buildSolarSystem,
} from '../three/solarSystem';

export interface FlyToRequest {
  kind: 'conjunction' | 'object' | 'sector' | 'reset';
  id?: string;
  sector?: OrbitalSector;
  nonce: number;
}

interface OrbitalViewportProps {
  objects: OrbitalObject[];
  conjunctions: ConjunctionEvent[];
  ephemeris: EarthEphemeris | null;
  visibleObjectIds: Set<string>;
  visibleConjunctionIds: Set<string>;
  activeSelection: ActiveSelection;
  activeSimulation: ActiveManeuverSimulation | null;
  onSelect: (selection: ActiveSelection) => void;
  flyToRequest: FlyToRequest | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onResumePlay: () => void;
  showShells: boolean;
  onToggleShells: () => void;
  showDebrisCloud: boolean;
  onResetView: () => void;
  fppObjectId: string | null;
  onEnterFpp: () => void;
  onExitFpp: () => void;
  onCycleDebrisFpp: () => void;
}

interface HoverTooltipState {
  x: number;
  y: number;
  label: string;
  sublabel: string;
  kind: 'object' | 'conjunction';
}

interface LiveHudTelemetry {
  utcClock: string;
  utcDate: string;
  pktClock: string;
  pktDate: string;
  gmstDeg: number;
  subsolarLatDeg: number;
  subsolarLonDeg: number;
  isLiveSynced: boolean;
  objectLatDeg: number | null;
  objectLonDeg: number | null;
  objectAltKm: number | null;
  objectSpeedKmS: number | null;
  satTileActive: boolean;
  satTileZoom: number;
  satTileLatDeg: number;
  satTileLonDeg: number;
  satTilePending: number;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(24, 15, 29);
const DEFAULT_TARGET = new THREE.Vector3(0, 0, 0);
const SOLAR_DEFAULT_CAMERA_POS = new THREE.Vector3(0, 92, 168);
const SPEED_OPTIONS = [1, 60, 300, 1800] as const;
const SOLAR_SPEED_OPTIONS = [1, 86400, 604800, 2592000, 31557600] as const;

function formatSolarSpeed(val: number): string {
  if (val <= 1) return '1× Live';
  if (val === 86400) return '1 d/s';
  if (val === 604800) return '1 wk/s';
  if (val === 2592000) return '30 d/s';
  if (val === 31557600) return '1 yr/s';
  return `${val}×`;
}

// Reusable scratch vectors (zero GC in animation loop)
const _flyGoalPos = new THREE.Vector3();
const _flyGoalTarget = new THREE.Vector3();
const _radial = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _zoomVec = new THREE.Vector3();
const _trackPrevPos = new THREE.Vector3();
const _trackDelta = new THREE.Vector3();
const _solarFocusPos = new THREE.Vector3();
const _fppPrevPos = new THREE.Vector3();
const _fppForward = new THREE.Vector3();
const _fppUp = new THREE.Vector3();
const _fppCamPos = new THREE.Vector3();
const _fppLookAt = new THREE.Vector3();

export const OrbitalViewport: React.FC<OrbitalViewportProps> = ({
  objects,
  conjunctions,
  ephemeris,
  visibleObjectIds,
  visibleConjunctionIds,
  activeSelection,
  activeSimulation,
  onSelect,
  flyToRequest,
  isPlaying,
  onTogglePlay,
  onResumePlay,
  showShells,
  onToggleShells,
  showDebrisCloud,
  onResetView,
  fppObjectId,
  onEnterFpp,
  onExitFpp,
  onCycleDebrisFpp,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<OrbitalSceneRig | null>(null);
  const solarRigRef = useRef<SolarSystemRig | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const earthObjectsRef = useRef<THREE.Object3D[]>([]);
  const sceneFogRef = useRef<THREE.FogExp2 | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const [sceneMode, setSceneMode] = useState<'earth' | 'solar'>('earth');
  const sceneModeRef = useRef<'earth' | 'solar'>('earth');
  sceneModeRef.current = sceneMode;

  const [focusedSolarBody, setFocusedSolarBody] = useState<SolarBodyMeta | null>(null);
  const trackedSolarIdRef = useRef<string | null>(null);
  const hasSolarPrevRef = useRef(false);

  const fppObjectIdRef = useRef<string | null>(fppObjectId);
  fppObjectIdRef.current = fppObjectId;
  const fppLastIdRef = useRef<string | null>(null);
  const fppHasPrevRef = useRef(false);
  const fppLastForwardRef = useRef(new THREE.Vector3(1, 0, 0));
  const fppPreCamPosRef = useRef(DEFAULT_CAMERA_POS.clone());
  const fppPreTargetRef = useRef(DEFAULT_TARGET.clone());

  const ephemerisRef = useRef(ephemeris);
  ephemerisRef.current = ephemeris;

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const speedRef = useRef(speedMultiplier);
  speedRef.current = speedMultiplier;

  const [solarSpeedMultiplier, setSolarSpeedMultiplier] = useState<number>(604800);
  const solarSpeedRef = useRef(solarSpeedMultiplier);
  solarSpeedRef.current = solarSpeedMultiplier;

  const [satMapEnabled, setSatMapEnabled] = useState<boolean>(true);
  const satMapEnabledRef = useRef<boolean>(true);
  satMapEnabledRef.current = satMapEnabled;

  const simTimeMsRef = useRef<number>(Date.now());
  const isTimeWarpedRef = useRef<boolean>(false);

  const activeSelectionRef = useRef(activeSelection);
  activeSelectionRef.current = activeSelection;

  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const flyActiveRef = useRef(false);
  const flyPosTargetRef = useRef(DEFAULT_CAMERA_POS.clone());
  const flyLookTargetRef = useRef(DEFAULT_TARGET.clone());
  const trackedObjectIdRef = useRef<string | null>(null);
  const hasTrackedPrevRef = useRef(false);

  const [hoverTip, setHoverTip] = useState<HoverTooltipState | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [hudTelemetry, setHudTelemetry] = useState<LiveHudTelemetry>(() => {
    const now = new Date();
    const sun = getSunDirectionThree(now, ephemeris, new THREE.Vector3());
    const solar = getSolarTelemetry(now, sun);
    const clocks = formatUtcAndPakistanTime(now);
    return {
      utcClock: clocks.utcClock,
      utcDate: clocks.utcDate,
      pktClock: clocks.pktClock,
      pktDate: clocks.pktDate,
      gmstDeg: solar.gmstDeg,
      subsolarLatDeg: solar.subsolarLatDeg,
      subsolarLonDeg: solar.subsolarLonDeg,
      isLiveSynced: true,
      objectLatDeg: null,
      objectLonDeg: null,
      objectAltKm: null,
      objectSpeedKmS: null,
      satTileActive: false,
      satTileZoom: 0,
      satTileLatDeg: 0,
      satTileLonDeg: 0,
      satTilePending: 0,
    };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040710);
    const fog = new THREE.FogExp2(0x040710, 0.0038);
    scene.fog = fog;
    sceneRef.current = scene;
    sceneFogRef.current = fog;

    // Near plane at 0.05 allows crisp close-up inspection; far at 950 covers full Solar System + Kuiper Belt
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.05, 950);
    camera.position.copy(DEFAULT_CAMERA_POS);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    container.appendChild(renderer.domElement);

    // Custom Procedural Orbital Space + Solar Glint + Earthshine Environment Map
    const spaceEnvScene = new THREE.Scene();
    spaceEnvScene.background = new THREE.Color(0x030712);

    const initialSunDir = getSunDirectionThree(
      new Date(),
      ephemerisRef.current,
      new THREE.Vector3()
    );

    const envSunGeo = new THREE.SphereGeometry(2.2, 16, 12);
    const envSunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.5, 5.9, 4.9) });
    const envSunOrb = new THREE.Mesh(envSunGeo, envSunMat);
    envSunOrb.position.copy(initialSunDir).multiplyScalar(25);
    spaceEnvScene.add(envSunOrb);

    const envEarthGeo = new THREE.SphereGeometry(5.5, 18, 12);
    const envEarthMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 0.72, 1.25) });
    const envEarthGlow = new THREE.Mesh(envEarthGeo, envEarthMat);
    envEarthGlow.position.copy(initialSunDir).multiplyScalar(-12);
    spaceEnvScene.add(envEarthGlow);

    const envRimGeo = new THREE.SphereGeometry(3.0, 12, 10);
    const envRimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.52, 0.95) });
    const envRimOrb = new THREE.Mesh(envRimGeo, envRimMat);
    envRimOrb.position.set(-8, 12, -12);
    spaceEnvScene.add(envRimOrb);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(spaceEnvScene, 0.03).texture;
    scene.environment = envTexture;
    pmrem.dispose();
    envSunGeo.dispose();
    envSunMat.dispose();
    envEarthGeo.dispose();
    envEarthMat.dispose();
    envRimGeo.dispose();
    envRimMat.dispose();

    // 3-Point Orbital Space Lighting Rig locked to real-time NASA/JPL Horizons sunDir
    const sunKey = new THREE.DirectionalLight(0xfffaf0, 3.4);
    sunKey.position.copy(initialSunDir).multiplyScalar(48);
    scene.add(sunKey);

    const hemiFill = new THREE.HemisphereLight(0x1e3a8a, 0x050811, 0.24);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    rimLight.position
      .copy(initialSunDir)
      .multiplyScalar(-32)
      .addScaledVector(_worldUp, 12);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.minDistance = 0.35;
    controls.maxDistance = 95;
    controls.rotateSpeed = 0.68;
    controls.zoomSpeed = 1.18;
    controls.zoomToCursor = true;
    controls.target.copy(DEFAULT_TARGET);
    controlsRef.current = controls;

    const handleControlStart = () => {
      flyActiveRef.current = false;
    };
    controls.addEventListener('start', handleControlStart);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const rig = buildOrbitalScene(
      scene,
      maxAnisotropy,
      objects,
      conjunctions,
      ephemerisRef.current
    );
    rigRef.current = rig;

    // Snapshot all Earth-orbit objects & lights so Solar System mode toggles cleanly
    earthObjectsRef.current = [...scene.children];

    // Build full heliocentric Solar System + debris belts (hidden until toggled)
    const solarRig = buildSolarSystem(maxAnisotropy);
    solarRig.group.visible = sceneModeRef.current === 'solar';
    scene.add(solarRig.group);
    solarRigRef.current = solarRig;

    if (sceneModeRef.current === 'solar') {
      for (const obj of earthObjectsRef.current) obj.visible = false;
      scene.fog = null;
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for Click & Throttled Hover
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return rect;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const isChainVisible = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      if (sceneModeRef.current === 'solar') {
        const hit = raycaster
          .intersectObjects(solarRig.clickables, false)
          .find((h) => isChainVisible(h.object));
        if (hit) {
          const meta = hit.object.userData as { id?: string } | undefined;
          if (meta?.id) {
            const target = solarRig.getFocusTarget(meta.id, _solarFocusPos);
            if (target) {
              trackedSolarIdRef.current = target.kind === 'belt' ? null : target.id;
              hasSolarPrevRef.current = false;
              setFocusedSolarBody(target);
              flyLookTargetRef.current.copy(_solarFocusPos);
              flyPosTargetRef.current.set(
                _solarFocusPos.x + target.focusDist * 0.65,
                _solarFocusPos.y + target.focusDist * 0.42,
                _solarFocusPos.z + target.focusDist * 0.85
              );
              flyActiveRef.current = true;
            }
          }
        }
        return;
      }

      const hit = raycaster
        .intersectObjects(rig.clickables, false)
        .find((h) => isChainVisible(h.object));
      if (hit) {
        const meta = hit.object.userData as SelectableUserData | undefined;
        if (meta?.selectType === 'conjunction') {
          onSelectRef.current({ type: 'conjunction', eventId: meta.id });
        } else if (meta?.selectType === 'object') {
          onSelectRef.current({ type: 'object', objectId: meta.id });
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;

      const rect = updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      if (sceneModeRef.current === 'solar') {
        const hit = raycaster
          .intersectObjects(solarRig.clickables, false)
          .find((h) => isChainVisible(h.object));
        if (hit) {
          const meta = hit.object.userData as { label?: string; sublabel?: string } | undefined;
          if (meta?.label) {
            renderer.domElement.style.cursor = 'pointer';
            setHoverTip({
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
              label: meta.label,
              sublabel: meta.sublabel ?? '',
              kind: 'object',
            });
            return;
          }
        }
        renderer.domElement.style.cursor = 'grab';
        setHoverTip(null);
        return;
      }

      const hit = raycaster
        .intersectObjects(rig.clickables, false)
        .find((h) => isChainVisible(h.object));
      if (hit) {
        const meta = hit.object.userData as SelectableUserData | undefined;
        if (meta) {
          renderer.domElement.style.cursor = 'pointer';
          setHoverTip({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            label: meta.label,
            sublabel: meta.sublabel,
            kind: meta.selectType,
          });
          return;
        }
      }
      renderer.domElement.style.cursor = 'grab';
      setHoverTip(null);
    };

    const onPointerLeave = () => {
      renderer.domElement.style.cursor = 'grab';
      setHoverTip(null);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(100, entry.contentRect.width);
      const h = Math.max(100, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastHudSyncMs = 0;
    const clock = new THREE.Clock();
    const hudDate = new Date();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);

      if (isPlayingRef.current) {
        if (speedRef.current === 1 && !isTimeWarpedRef.current) {
          simTimeMsRef.current = Date.now();
        } else {
          isTimeWarpedRef.current = true;
          simTimeMsRef.current += delta * 1000 * speedRef.current;
        }
      } else {
        isTimeWarpedRef.current = true;
      }

      const isSolar = sceneModeRef.current === 'solar';
      const activeFppId = !isSolar ? fppObjectIdRef.current : null;
      const fppHandle = activeFppId
        ? rig.objectHandles.get(activeFppId) ?? null
        : null;
      if (fppHandle) {
        if (fppLastIdRef.current !== activeFppId) {
          fppLastIdRef.current = activeFppId;
          fppHasPrevRef.current = false;
        } else {
          _fppPrevPos.copy(fppHandle.group.position);
          fppHasPrevRef.current = true;
        }
      } else {
        fppLastIdRef.current = null;
        fppHasPrevRef.current = false;
      }

      const trackedId = !isSolar && !activeFppId ? trackedObjectIdRef.current : null;
      const trackedHandle = trackedId ? rig.objectHandles.get(trackedId) : null;
      if (trackedHandle) {
        _trackPrevPos.copy(trackedHandle.group.position);
      }

      const solarTrackId = isSolar ? trackedSolarIdRef.current : null;
      const solarTrackObj = solarTrackId
        ? solarRig.bodyGroups.get(solarTrackId) ?? null
        : null;
      if (solarTrackObj) {
        _trackPrevPos.copy(solarTrackObj.position);
      }

      if (isSolar) {
        solarRig.update(delta, isPlayingRef.current, solarSpeedRef.current);
      } else {
        rig.updatePropagation(simTimeMsRef.current, delta, isPlayingRef.current);

        sunKey.position.copy(rig.sunDir).multiplyScalar(48);
        rimLight.position
          .copy(rig.sunDir)
          .multiplyScalar(-32)
          .addScaledVector(_worldUp, 12);

        const satTileStatus = rig.updateSatelliteTiles(
          camera.position,
          satMapEnabledRef.current
        );

        const nowPerf = performance.now();
        if (nowPerf - lastHudSyncMs > 450) {
          lastHudSyncMs = nowPerf;
          hudDate.setTime(simTimeMsRef.current);
          const solar = getSolarTelemetry(hudDate, rig.sunDir);
          const clocks = formatUtcAndPakistanTime(hudDate);
          const sel = activeSelectionRef.current;
          const selObj =
            sel?.type === 'object' ? rig.objectHandles.get(sel.objectId) : null;
          setHudTelemetry({
            utcClock: clocks.utcClock,
            utcDate: clocks.utcDate,
            pktClock: clocks.pktClock,
            pktDate: clocks.pktDate,
            gmstDeg: solar.gmstDeg,
            subsolarLatDeg: solar.subsolarLatDeg,
            subsolarLonDeg: solar.subsolarLonDeg,
            isLiveSynced:
              isPlayingRef.current &&
              speedRef.current === 1 &&
              !isTimeWarpedRef.current,
            objectLatDeg: selObj ? selObj.telemetry.latDeg : null,
            objectLonDeg: selObj ? selObj.telemetry.lonDeg : null,
            objectAltKm: selObj ? selObj.telemetry.altKm : null,
            objectSpeedKmS: selObj ? selObj.telemetry.speedKmS : null,
            satTileActive: satTileStatus.active,
            satTileZoom: satTileStatus.zoom,
            satTileLatDeg: satTileStatus.latDeg,
            satTileLonDeg: satTileStatus.lonDeg,
            satTilePending: satTileStatus.pendingTiles,
          });
        }
      }

      // Keep focused moving object or orbiting planet anchored smoothly in camera frame
      if (trackedHandle && hasTrackedPrevRef.current) {
        _trackDelta
          .copy(trackedHandle.group.position)
          .sub(_trackPrevPos);
        camera.position.add(_trackDelta);
        controls.target.add(_trackDelta);
        if (flyActiveRef.current) {
          flyPosTargetRef.current.add(_trackDelta);
          flyLookTargetRef.current.add(_trackDelta);
        }
      } else if (trackedHandle) {
        hasTrackedPrevRef.current = true;
      }

      if (solarTrackObj && hasSolarPrevRef.current) {
        _trackDelta.copy(solarTrackObj.position).sub(_trackPrevPos);
        camera.position.add(_trackDelta);
        controls.target.add(_trackDelta);
        if (flyActiveRef.current) {
          flyPosTargetRef.current.add(_trackDelta);
          flyLookTargetRef.current.add(_trackDelta);
        }
      } else if (solarTrackObj) {
        hasSolarPrevRef.current = true;
      }

      // Adaptive zoom speed: silky precision when close, brisk when zoomed out
      const distToTarget = camera.position.distanceTo(controls.target);
      controls.zoomSpeed = THREE.MathUtils.clamp(
        distToTarget / (isSolar ? 36 : 18),
        0.55,
        1.75
      );

      if (flyActiveRef.current) {
        const goalPos = flyPosTargetRef.current;
        const goalTarget = flyLookTargetRef.current;
        const lambda = 5.0;

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          goalPos.x,
          lambda,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          goalPos.y,
          lambda,
          delta
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          goalPos.z,
          lambda,
          delta
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          goalTarget.x,
          lambda,
          delta
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          goalTarget.y,
          lambda,
          delta
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          goalTarget.z,
          lambda,
          delta
        );

        if (
          camera.position.distanceToSquared(goalPos) < 0.002 &&
          controls.target.distanceToSquared(goalTarget) < 0.002
        ) {
          camera.position.copy(goalPos);
          controls.target.copy(goalTarget);
          flyActiveRef.current = false;
        }
      }

      if (fppHandle) {
        // First-Person Perspective riding the debris fragment along its orbital velocity tangent
        controls.enabled = false;
        flyActiveRef.current = false;

        const curPos = fppHandle.group.position;
        _fppUp.copy(curPos).normalize();

        if (fppHasPrevRef.current) {
          _fppForward.copy(curPos).sub(_fppPrevPos);
          if (_fppForward.lengthSq() > 1e-10) {
            _fppForward.normalize();
            fppLastForwardRef.current.lerp(_fppForward, 0.25).normalize();
          } else {
            _fppForward.copy(fppLastForwardRef.current);
          }
        } else {
          // Initial frame fallback: horizontal orbital tangent perpendicular to radial up
          _fppForward.crossVectors(_fppUp, _worldUp);
          if (_fppForward.lengthSq() < 0.01) {
            _fppForward.set(1, 0, 0);
          } else {
            _fppForward.normalize();
          }
          fppLastForwardRef.current.copy(_fppForward);
        }

        // Keep forward tangent orthogonal to local radial up for stable horizon
        _fppForward
          .copy(fppLastForwardRef.current)
          .addScaledVector(_fppUp, -fppLastForwardRef.current.dot(_fppUp));
        if (_fppForward.lengthSq() > 1e-6) {
          _fppForward.normalize();
        } else {
          _fppForward.copy(fppLastForwardRef.current);
        }

        // Position camera just ahead & above the debris fragment looking forward along orbit
        _fppCamPos
          .copy(curPos)
          .addScaledVector(_fppUp, 0.045)
          .addScaledVector(_fppForward, 0.055);
        _fppLookAt
          .copy(curPos)
          .addScaledVector(_fppForward, 4.0)
          .addScaledVector(_fppUp, 0.02);

        camera.position.copy(_fppCamPos);
        camera.up.copy(_fppUp);
        camera.lookAt(_fppLookAt);
        controls.target.copy(_fppLookAt);
      } else {
        if (!controls.enabled) {
          controls.enabled = true;
          camera.up.set(0, 1, 0);
        }
        controls.update();

        // Prevent camera from clipping inside Earth's surface while allowing crisp satellite-map zoom
        if (!isSolar) {
          const minSurfaceClearance = EARTH_RADIUS + 0.35;
          if (camera.position.length() < minSurfaceClearance) {
            camera.position.setLength(minSurfaceClearance);
          }
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );
      rig.dispose();
      solarRig.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [objects, conjunctions]);

  // Synchronize Earth Orbit vs Full Solar System visibility, fog, and camera range
  useEffect(() => {
    const scene = sceneRef.current;
    const solarRig = solarRigRef.current;
    const controls = controlsRef.current;
    if (!scene || !solarRig || !controls) return;

    const isSolar = sceneMode === 'solar';
    for (const obj of earthObjectsRef.current) {
      obj.visible = !isSolar;
    }
    solarRig.group.visible = isSolar;
    scene.fog = isSolar ? null : sceneFogRef.current;
    controls.maxDistance = isSolar ? 360 : 95;
    controls.minDistance = isSolar ? 2.2 : 0.35;

    trackedObjectIdRef.current = null;
    hasTrackedPrevRef.current = false;
    trackedSolarIdRef.current = null;
    hasSolarPrevRef.current = false;

    if (isSolar) {
      if (fppObjectIdRef.current) onExitFpp();
      setFocusedSolarBody(null);
      solarRig.setFocusedBody(null);
      flyLookTargetRef.current.set(0, 0, 0);
      flyPosTargetRef.current.copy(SOLAR_DEFAULT_CAMERA_POS);
      flyActiveRef.current = true;
    } else {
      solarRig.setFocusedBody(null);
      flyLookTargetRef.current.copy(DEFAULT_TARGET);
      flyPosTargetRef.current.copy(DEFAULT_CAMERA_POS);
      flyActiveRef.current = true;
    }
  }, [sceneMode, onExitFpp]);

  // Save/restore camera pose cleanly when entering or exiting Debris FPP
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    if (fppObjectId) {
      fppPreCamPosRef.current.copy(camera.position);
      fppPreTargetRef.current.copy(controls.target);
      trackedObjectIdRef.current = null;
      hasTrackedPrevRef.current = false;
      flyActiveRef.current = false;
      if (sceneModeRef.current === 'solar') {
        setSceneMode('earth');
      }
      camera.near = 0.01;
      camera.updateProjectionMatrix();
    } else {
      camera.up.set(0, 1, 0);
      camera.near = 0.1;
      camera.updateProjectionMatrix();
      controls.enabled = true;
      flyPosTargetRef.current.copy(fppPreCamPosRef.current);
      flyLookTargetRef.current.copy(fppPreTargetRef.current);
      flyActiveRef.current = true;
    }
  }, [fppObjectId]);

  // Smoothly reveal each planet's local debris, ring boulders, and dust halos when focused
  useEffect(() => {
    solarRigRef.current?.setFocusedBody(focusedSolarBody?.id ?? null);
  }, [focusedSolarBody]);

  useEffect(() => {
    rigRef.current?.setEphemeris(ephemeris);
  }, [ephemeris]);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;

    rig.setSimulatedManeuver(activeSimulation);
    rig.applyFilterAndSelection({
      visibleObjectIds,
      visibleConjunctionIds,
      selectedConjunctionId:
        activeSelection?.type === 'conjunction' ? activeSelection.eventId : null,
      selectedObjectId:
        activeSelection?.type === 'object' ? activeSelection.objectId : null,
      showShells,
      showDebrisCloud,
    });
  }, [
    visibleObjectIds,
    visibleConjunctionIds,
    activeSelection,
    activeSimulation,
    showShells,
    showDebrisCloud,
  ]);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig || !flyToRequest) return;

    if (flyToRequest.kind === 'reset') {
      trackedObjectIdRef.current = null;
      hasTrackedPrevRef.current = false;
      flyLookTargetRef.current.copy(DEFAULT_TARGET);
      flyPosTargetRef.current.copy(DEFAULT_CAMERA_POS);
      flyActiveRef.current = true;
      return;
    }

    if (flyToRequest.kind === 'conjunction' && flyToRequest.id) {
      trackedObjectIdRef.current = null;
      hasTrackedPrevRef.current = false;
      const handle = rig.conjunctionHandles.get(flyToRequest.id);
      if (!handle) return;

      _flyGoalTarget.copy(handle.centerPoint);
      _radial.copy(handle.centerPoint).normalize();
      _tangent.crossVectors(_worldUp, _radial);
      if (_tangent.lengthSq() < 0.01) {
        _tangent.set(1, 0, 0);
      } else {
        _tangent.normalize();
      }

      const offsetDist = handle.event.altitudeKm > 15000 ? 4.4 : 3.05;
      _flyGoalPos
        .copy(handle.centerPoint)
        .addScaledVector(_radial, offsetDist * 0.72)
        .addScaledVector(_tangent, offsetDist * 0.56)
        .addScaledVector(_worldUp, offsetDist * 0.34);

      flyLookTargetRef.current.copy(_flyGoalTarget);
      flyPosTargetRef.current.copy(_flyGoalPos);
      flyActiveRef.current = true;
      return;
    }

    if (flyToRequest.kind === 'object' && flyToRequest.id) {
      const handle = rig.objectHandles.get(flyToRequest.id);
      if (!handle) return;

      trackedObjectIdRef.current = flyToRequest.id;
      hasTrackedPrevRef.current = false;

      const objPos = handle.group.position;
      _flyGoalTarget.copy(objPos);
      _radial.copy(objPos).normalize();
      _tangent.crossVectors(_worldUp, _radial);
      if (_tangent.lengthSq() < 0.01) _tangent.set(1, 0, 0);
      else _tangent.normalize();

      const offsetDist = handle.data.altitudeKm > 15000 ? 4.8 : 3.2;
      _flyGoalPos
        .copy(objPos)
        .addScaledVector(_radial, offsetDist * 0.76)
        .addScaledVector(_tangent, offsetDist * 0.48)
        .addScaledVector(_worldUp, offsetDist * 0.3);

      flyLookTargetRef.current.copy(_flyGoalTarget);
      flyPosTargetRef.current.copy(_flyGoalPos);
      flyActiveRef.current = true;
      return;
    }

    if (flyToRequest.kind === 'sector' && flyToRequest.sector) {
      trackedObjectIdRef.current = null;
      hasTrackedPrevRef.current = false;
      const center = rig.sectorCenters.get(flyToRequest.sector);
      if (!center) return;

      _radial.copy(center).normalize();
      const camDist =
        flyToRequest.sector === 'GEO Belt'
          ? 42
          : flyToRequest.sector === 'MEO Navigation Shell'
            ? 34
            : 24;

      flyLookTargetRef.current.set(0, 0, 0);
      flyPosTargetRef.current
        .copy(_radial)
        .multiplyScalar(camDist)
        .addScaledVector(_worldUp, 7);
      flyActiveRef.current = true;
    }
  }, [flyToRequest]);

  const handleZoomStep = (factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    _zoomVec.copy(camera.position).sub(controls.target);
    const currentDist = _zoomVec.length();
    const minAllowed =
      controls.target.length() < 2 ? EARTH_RADIUS + 0.45 : 0.65;
    const nextDist = THREE.MathUtils.clamp(
      currentDist * factor,
      minAllowed,
      88
    );

    _zoomVec.setLength(nextDist);
    flyLookTargetRef.current.copy(controls.target);
    flyPosTargetRef.current.copy(controls.target).add(_zoomVec);
    if (flyPosTargetRef.current.length() < EARTH_RADIUS + 0.38) {
      flyPosTargetRef.current.setLength(EARTH_RADIUS + 0.38);
    }
    flyActiveRef.current = true;
  };

  const handleCycleSpeed = () => {
    if (sceneMode === 'solar') {
      setSolarSpeedMultiplier((prev) => {
        const idx = SOLAR_SPEED_OPTIONS.indexOf(
          prev as (typeof SOLAR_SPEED_OPTIONS)[number]
        );
        return SOLAR_SPEED_OPTIONS[(idx + 1) % SOLAR_SPEED_OPTIONS.length];
      });
      return;
    }
    setSpeedMultiplier((prev) => {
      const idx = SPEED_OPTIONS.indexOf(prev as (typeof SPEED_OPTIONS)[number]);
      const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
      if (next > 1) {
        isTimeWarpedRef.current = true;
      }
      return next;
    });
  };

  const handleSyncNow = () => {
    isTimeWarpedRef.current = false;
    simTimeMsRef.current = Date.now();
    setSpeedMultiplier(1);
    onResumePlay();
  };

  const formatDeg = (val: number, pos: string, neg: string) =>
    `${Math.abs(val).toFixed(1)}°${val >= 0 ? pos : neg}`;

  const activeConjunction =
    activeSelection?.type === 'conjunction'
      ? conjunctions.find((c) => c.id === activeSelection.eventId)
      : null;
  const activeObject =
    activeSelection?.type === 'object'
      ? objects.find((o) => o.id === activeSelection.objectId)
      : null;

  return (
    <div className="relative w-full h-full bg-[#040710] select-none overflow-hidden">
      {/* Isolated WebGL Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#060911] text-slate-300 text-sm p-6 text-center">
          3D WebGL context paused or unavailable. Restoring orbital viewport...
        </div>
      )}

      {/* Tactical Debris FPP Reticle & Cockpit HUD */}
      {fppObjectId && sceneMode === 'earth' && (() => {
        const fppObj = objects.find((o) => o.id === fppObjectId) ?? null;
        return (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
            {/* Subtle Center Reticle */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full border border-[#66E2FF]/80" />
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-6 h-px bg-[#66E2FF]/55" />
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-6 h-px bg-[#66E2FF]/55" />
                <div className="absolute top-0 left-1/2 -translate-x-1/2 h-5 w-px bg-[#66E2FF]/45" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-5 w-px bg-[#66E2FF]/45" />
                <div className="absolute inset-3 border border-[#66E2FF]/20 rounded-full" />
              </div>
            </div>

            {/* Corner Framing Brackets */}
            <div className="absolute top-16 left-4 w-5 h-5 border-t border-l border-[#66E2FF]/45" />
            <div className="absolute top-16 right-4 w-5 h-5 border-t border-r border-[#66E2FF]/45" />
            <div className="absolute bottom-20 left-4 w-5 h-5 border-b border-l border-[#66E2FF]/45" />
            <div className="absolute bottom-20 right-4 w-5 h-5 border-b border-r border-[#66E2FF]/45" />

            {/* Floating FPP Control Bar */}
            <div className="pointer-events-auto mx-auto mt-16 sm:mt-4 inline-flex items-center gap-2 sm:gap-3 px-3 py-1.5 rounded-[8px] bg-[#070F19]/92 border border-[#FFB95F]/65 shadow-xl max-w-[92%]">
              <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-[4px] bg-[#653E00] text-[#FFDDB8] font-mono text-[10px] font-bold uppercase tracking-wider shrink-0">
                <Video className="w-3 h-3" aria-hidden="true" />
                <span>FPP</span>
              </span>
              <div className="min-w-0">
                <div className="font-mono text-[11px] text-[#DBE3F3] font-semibold truncate">
                  {fppObj ? fppObj.name : 'Debris Camera'}
                </div>
                {fppObj && (
                  <div className="font-mono text-[10px] text-[#BBC9CD] tabular-nums truncate">
                    NORAD {fppObj.noradId} ·{' '}
                    {hudTelemetry.objectAltKm !== null
                      ? `${Math.round(hudTelemetry.objectAltKm).toLocaleString()} km`
                      : `${fppObj.altitudeKm.toLocaleString()} km`}{' '}
                    ·{' '}
                    {hudTelemetry.objectSpeedKmS !== null
                      ? `${hudTelemetry.objectSpeedKmS.toFixed(2)} km/s`
                      : `${fppObj.velocityKmS.toFixed(2)} km/s`}
                    {hudTelemetry.objectLatDeg !== null &&
                      hudTelemetry.objectLonDeg !== null &&
                      ` · ${formatDeg(hudTelemetry.objectLatDeg, 'N', 'S')} ${formatDeg(hudTelemetry.objectLonDeg, 'E', 'W')}`}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onCycleDebrisFpp}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] bg-[#232A36] text-[#66E2FF] border border-[#3C494D] hover:border-[#66E2FF] text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Switch camera to next debris object"
              >
                <span>Next Debris</span>
                <ChevronRight className="w-3 h-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onExitFpp}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] bg-[#92002A] text-[#FFDADB] hover:bg-[#B00033] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Exit First-Person Perspective (Esc)"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>Exit FPP</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* Top Viewport HUD Row (single flex row guarantees zero overlap when shrinking) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left Active Focus Telemetry Card */}
        <div className="min-w-0 flex-1 max-w-md">
          {sceneMode === 'solar' ? (
            <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 sm:gap-3 bg-[#18202B]/92 border border-[#66E2FF] rounded-[8px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-xl">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono text-[#FFB95F] tracking-wide truncate">
                  <span className="shrink-0">{focusedSolarBody ? focusedSolarBody.distanceAu : 'HELIOCENTRIC'}</span>
                  <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
                  <span className="hidden sm:inline text-slate-300 truncate">
                    {focusedSolarBody
                      ? `${focusedSolarBody.category} · ${focusedSolarBody.periodLabel}`
                      : '8 Planets · Belts · Comets'}
                  </span>
                </div>
                <div className="text-[11px] sm:text-xs font-semibold text-slate-100 truncate">
                  {focusedSolarBody ? focusedSolarBody.name : 'Full Solar System & Debris'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  trackedSolarIdRef.current = null;
                  hasSolarPrevRef.current = false;
                  setFocusedSolarBody(null);
                  flyLookTargetRef.current.set(0, 0, 0);
                  flyPosTargetRef.current.copy(SOLAR_DEFAULT_CAMERA_POS);
                  flyActiveRef.current = true;
                }}
                className="px-2 py-1 text-[11px] font-medium text-slate-200 bg-[#232A36] hover:bg-[#2D3541] border border-[#3C494D] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Overview
              </button>
            </div>
          ) : (
            (activeConjunction || activeObject) && (
              <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 sm:gap-3 bg-[#18202B]/92 border border-[#66E2FF] rounded-[8px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-xl">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono text-[#66E2FF] tracking-wide truncate">
                    <span className="shrink-0">
                      {activeConjunction
                        ? activeConjunction.code
                        : `NORAD ${activeObject?.noradId}`}
                    </span>
                    <span className="hidden sm:inline text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="hidden sm:inline text-slate-300 font-mono tabular-nums truncate">
                      {activeConjunction
                        ? activeSimulation &&
                          activeSimulation.input.eventId === activeConjunction.id
                          ? `Miss ${activeConjunction.missDistanceKm.toFixed(2)} → ${activeSimulation.result.predictedMissDistanceKm.toFixed(2)} km`
                          : `Miss ${activeConjunction.missDistanceKm.toFixed(2)} km`
                        : hudTelemetry.objectLatDeg !== null &&
                            hudTelemetry.objectLonDeg !== null &&
                            hudTelemetry.objectAltKm !== null
                          ? `${formatDeg(hudTelemetry.objectLatDeg, 'N', 'S')} ${formatDeg(hudTelemetry.objectLonDeg, 'E', 'W')} · ${Math.round(hudTelemetry.objectAltKm).toLocaleString()} km`
                          : `${activeObject?.altitudeKm.toLocaleString()} km`}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs font-semibold text-slate-100 truncate">
                    {activeConjunction ? activeConjunction.title : activeObject?.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onResetView}
                  className="px-2 py-1 text-[11px] font-medium text-slate-200 bg-[#232A36] hover:bg-[#2D3541] border border-[#3C494D] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reset
                </button>
              </div>
            )
          )}
        </div>

        {/* Top-Right Real-Time Earth & Solar Telemetry Card */}
        <div className="pointer-events-auto hidden md:flex shrink-0 flex-col items-end gap-0.5 bg-[#18202B]/92 border border-[#3C494D] rounded-[8px] px-3 py-2 shadow-xl text-right">
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wider border whitespace-nowrap ${
                sceneMode === 'solar'
                  ? 'text-amber-300 bg-amber-500/12 border-amber-400/30'
                  : hudTelemetry.isLiveSynced
                    ? 'text-emerald-300 bg-emerald-500/12 border-emerald-400/30'
                    : !isPlaying
                      ? 'text-amber-300 bg-amber-500/12 border-amber-400/30'
                      : 'text-sky-300 bg-sky-500/12 border-sky-400/30'
              }`}
            >
              {sceneMode === 'solar'
                ? 'SOLAR'
                : hudTelemetry.isLiveSynced
                  ? 'LIVE PKT'
                  : !isPlaying
                    ? 'PAUSED'
                    : `WARP ${speedMultiplier}×`}
            </span>
            <span className="text-slate-100 font-medium whitespace-nowrap">
              {hudTelemetry.pktClock} PKT
            </span>
          </div>
          <div className="hidden xl:block text-[10px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {hudTelemetry.pktDate} · {hudTelemetry.utcClock} UTC · GMST {hudTelemetry.gmstDeg.toFixed(1)}°
          </div>
          {sceneMode === 'earth' && hudTelemetry.satTileActive && (
            <div className="text-[10px] font-mono tabular-nums text-[#66E2FF] whitespace-nowrap">
              SAT Z{hudTelemetry.satTileZoom} ·{' '}
              {formatDeg(hudTelemetry.satTileLatDeg, 'N', 'S')}{' '}
              {formatDeg(hudTelemetry.satTileLonDeg, 'E', 'W')}
              {hudTelemetry.satTilePending > 0 ? ' · Loading...' : ''}
            </div>
          )}
        </div>
      </div>

      {/* Hover Tooltip */}
      {hoverTip && (
        <div
          className="pointer-events-none absolute z-20 bg-[#18202B]/95 border border-[#3C494D] rounded-[6px] px-2.5 py-1.5 shadow-2xl"
          style={{
            left: Math.min(
              hoverTip.x + 14,
              (containerRef.current?.clientWidth ?? 600) - 220
            ),
            top: Math.max(12, hoverTip.y - 36),
          }}
        >
          <div className="text-xs font-medium text-slate-100 whitespace-nowrap">
            {hoverTip.label}
          </div>
          <div className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
            {hoverTip.sublabel}
          </div>
        </div>
      )}

      {/* Bottom Viewport HUD: Solar Jump Strip / Visual Key & Precision Camera / Mode Controls */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col gap-2 pointer-events-none">
        {sceneMode === 'solar' && (
          <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto no-scrollbar bg-[#18202B]/92 border border-[#3C494D] rounded-[8px] p-1 shadow-lg max-w-full self-start">
            {SOLAR_BODIES.map((body) => {
              const isSelected = focusedSolarBody?.id === body.id;
              return (
                <button
                  key={body.id}
                  type="button"
                  onClick={() => {
                    const sr = solarRigRef.current;
                    if (!sr) return;
                    const target = sr.getFocusTarget(body.id, _solarFocusPos);
                    if (!target) return;
                    trackedSolarIdRef.current = target.kind === 'belt' ? null : target.id;
                    hasSolarPrevRef.current = false;
                    setFocusedSolarBody(target);
                    flyLookTargetRef.current.copy(_solarFocusPos);
                    if (target.kind === 'belt') {
                      flyPosTargetRef.current.set(0, target.focusDist * 0.62, target.focusDist * 0.92);
                    } else {
                      flyPosTargetRef.current.set(
                        _solarFocusPos.x + target.focusDist * 0.65,
                        _solarFocusPos.y + target.focusDist * 0.42,
                        _solarFocusPos.z + target.focusDist * 0.85
                      );
                    }
                    flyActiveRef.current = true;
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                      : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                  }`}
                >
                  {body.id === 'belt'
                    ? 'Asteroid Belt'
                    : body.id === 'kuiper'
                      ? 'Kuiper Belt'
                      : body.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-2 min-w-0">
          <div className="pointer-events-auto hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1 bg-[#18202B]/92 border border-[#3C494D] rounded-[8px] px-2.5 py-1.5 text-[11px] text-[#DBE3F3] shadow-lg">
            {sceneMode === 'solar' ? (
              <>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rounded-full bg-amber-400" />
                  Star / Planets
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rounded-xs bg-stone-400" />
                  Asteroid Belt
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rounded-xs bg-blue-300" />
                  Kuiper Belt
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rotate-45 bg-sky-400" />
                  Comets
                </span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rounded-xs bg-sky-400" />
                  Satellite
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rounded-xs bg-amber-400" />
                  Debris
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rotate-45 bg-rose-500" />
                  High Risk
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rotate-45 bg-amber-500" />
                  Watch
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="inline-block w-2 h-2 rotate-45 bg-violet-400" />
                  Uncertain
                </span>
                {activeSimulation && (
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-emerald-300">
                    <span className="inline-block w-3 h-0.5 bg-emerald-400" />
                    Post-Burn Path
                  </span>
                )}
              </>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full bg-[#18202B]/92 border border-[#3C494D] rounded-[8px] p-1 sm:p-1.5 shadow-lg ml-auto">
            <button
              type="button"
              onClick={() => handleZoomStep(0.68)}
              className="w-8 h-8 rounded-[4px] bg-[#232A36] text-[#DBE3F3] hover:text-[#66E2FF] flex items-center justify-center transition-colors cursor-pointer"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(1.45)}
              className="w-8 h-8 rounded-[4px] bg-[#232A36] text-[#DBE3F3] hover:text-[#66E2FF] flex items-center justify-center transition-colors cursor-pointer"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-5 bg-[#3C494D] mx-1" aria-hidden="true" />
            {sceneMode === 'earth' && !hudTelemetry.isLiveSynced && (
              <button
                type="button"
                onClick={handleSyncNow}
                className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Snap Earth rotation, Sun, and orbits back to real-time UTC"
              >
                <Radio className="w-3.5 h-3.5 text-emerald-300" />
                <span>Sync Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCycleSpeed}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[#232A36] text-[#4EDEA3] text-[11px] font-mono tabular-nums hover:bg-[#2D3541] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={
                sceneMode === 'solar'
                  ? 'Cycle true Keplerian revolution speed (1× Live real-time up to 1 year/sec)'
                  : 'Cycle between 1× Live real-time and accelerated orbital time-warp'
              }
            >
              {(sceneMode === 'solar' ? solarSpeedMultiplier : speedMultiplier) === 1 ? (
                <Clock className="w-3.5 h-3.5" />
              ) : (
                <Gauge className="w-3.5 h-3.5 text-[#66E2FF]" />
              )}
              <span>
                {sceneMode === 'solar'
                  ? formatSolarSpeed(solarSpeedMultiplier)
                  : speedMultiplier === 1
                    ? '1× Live'
                    : `${speedMultiplier}×`}
              </span>
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#DBE3F3] hover:bg-[#232A36] rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={
                isPlaying
                  ? 'Pause orbital propagation'
                  : 'Resume orbital propagation'
              }
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 text-[#66E2FF]" />
              ) : (
                <Play className="w-3.5 h-3.5 text-[#66E2FF]" />
              )}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            {sceneMode === 'earth' && (
              <>
                <button
                  type="button"
                  onClick={onToggleShells}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#DBE3F3] hover:bg-[#232A36] rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Toggle orbital sector shells"
                >
                  {showShells ? (
                    <Eye className="w-3.5 h-3.5 text-[#66E2FF]" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#859397]" />
                  )}
                  <span>Shells</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSatMapEnabled((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    satMapEnabled
                      ? 'text-[#66E2FF] bg-[#232A36] border-[#66E2FF]/45'
                      : 'text-[#DBE3F3] hover:bg-[#232A36] border-transparent'
                  }`}
                  title="Toggle high-resolution world satellite imagery when zooming in on Earth"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Sat Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => (fppObjectId ? onExitFpp() : onEnterFpp())}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    fppObjectId
                      ? 'bg-[#653E00] text-[#FFDDB8] border-[#FFB95F]/60'
                      : 'text-[#DBE3F3] hover:bg-[#232A36] border-transparent'
                  }`}
                  title={
                    fppObjectId
                      ? 'Exit Debris First-Person Perspective (Esc)'
                      : 'Enter First-Person Perspective riding a debris object'
                  }
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>{fppObjectId ? 'Exit FPP' : 'Debris FPP'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                setSceneMode((prev) => (prev === 'earth' ? 'solar' : 'earth'))
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                sceneMode === 'solar'
                  ? 'bg-[#653E00] text-[#FFDDB8] border-[#F59E0B]/50'
                  : 'text-[#DBE3F3] hover:bg-[#232A36] border-transparent'
              }`}
              title="Switch between Earth Orbit and Full Solar System with asteroid & Kuiper debris belts"
            >
              <Orbit className="w-3.5 h-3.5" />
              <span>{sceneMode === 'solar' ? 'Earth Orbit' : 'Solar System'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (sceneMode === 'solar') {
                  trackedSolarIdRef.current = null;
                  hasSolarPrevRef.current = false;
                  setFocusedSolarBody(null);
                  flyLookTargetRef.current.set(0, 0, 0);
                  flyPosTargetRef.current.copy(SOLAR_DEFAULT_CAMERA_POS);
                  flyActiveRef.current = true;
                } else {
                  onResetView();
                }
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Reset camera view"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

