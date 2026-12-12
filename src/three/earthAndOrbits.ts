import * as THREE from 'three';
import type * as satellite from 'satellite.js';
import {
  ActiveManeuverSimulation,
  ConjunctionEvent,
  EarthEphemeris,
  OrbitalObject,
  OrbitalSector,
  RiskLevel,
  SimulatedRiskStatus,
} from '../types/orbital';
import { ORBITAL_SECTORS } from '../data/orbitalData';
import {
  EARTH_RADIUS,
  EARTH_RADIUS_KM,
  LiveObjectTelemetry,
  MU_KM3_S2,
  altitudeKmToSceneRadius,
  buildOrbitCurvePoints,
  buildSgp4OrbitCurvePoints,
  computeConjunctionGeometry,
  createSatRec,
  getGmstRadians,
  getOrbitPosition,
  getSunDirectionThree,
  propagateObjectRealTime,
} from './orbitalMath';
import {
  SpacecraftTextureSet,
  createEarthTextures,
  createSpacecraftTextures,
} from './proceduralTextures';
import {
  SatelliteTileStatus,
  createEarthTileOverlay,
} from './earthTileOverlay';

export interface SelectableUserData {
  selectType: 'object' | 'conjunction';
  id: string;
  label: string;
  sublabel: string;
}

export interface ObjectVisualHandle {
  data: OrbitalObject;
  satrec: satellite.SatRec | null;
  telemetry: LiveObjectTelemetry;
  trailStepMs: number;
  group: THREE.Group;
  orbitLine: THREE.Line;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  orbitRadius: number;
  basePhaseRad: number;
  angularSpeed: number;
  highlightRing: THREE.Mesh;
}

export interface ConjunctionVisualHandle {
  event: ConjunctionEvent;
  group: THREE.Group;
  centerPoint: THREE.Vector3;
  radialNormal: THREE.Vector3;
  primaryTcaPoint: THREE.Vector3;
  secondaryTcaPoint: THREE.Vector3;
  primaryArcPts: THREE.Vector3[];
  secondaryArcPts: THREE.Vector3[];
  tcaIndex: number;
  coreMarker: THREE.Mesh;
  uncertaintyMesh: THREE.Mesh;
  riskCone: THREE.Mesh;
  primaryArc: THREE.Mesh;
  secondaryArc: THREE.Mesh;
  missLine: THREE.Line;
  missBridge: THREE.Mesh | null;
  hitProxy: THREE.Mesh;
}

export interface OrbitalSceneRig {
  earthMesh: THREE.Mesh;
  cloudsMesh: THREE.Mesh;
  shellsGroup: THREE.Group;
  debrisCloudInstanced: THREE.InstancedMesh;
  sunDir: THREE.Vector3;
  objectHandles: Map<string, ObjectVisualHandle>;
  conjunctionHandles: Map<string, ConjunctionVisualHandle>;
  sectorCenters: Map<OrbitalSector, THREE.Vector3>;
  clickables: THREE.Object3D[];
  setEphemeris: (ephemeris: EarthEphemeris | null) => void;
  updatePropagation: (
    simTimeMs: number,
    deltaSec: number,
    isPlaying: boolean
  ) => void;
  applyFilterAndSelection: (params: {
    visibleObjectIds: Set<string>;
    visibleConjunctionIds: Set<string>;
    selectedConjunctionId: string | null;
    selectedObjectId: string | null;
    showShells: boolean;
    showDebrisCloud: boolean;
  }) => void;
  setSimulatedManeuver: (simulation: ActiveManeuverSimulation | null) => void;
  updateSatelliteTiles: (
    cameraWorldPos: THREE.Vector3,
    enabled: boolean
  ) => SatelliteTileStatus;
  dispose: () => void;
}

function getRiskColorHex(risk: RiskLevel | SimulatedRiskStatus): number {
  if (risk === 'Safe') return 0x10b981;
  if (risk === 'High Risk') return 0xf43f5e;
  if (risk === 'Watch') return 0xf59e0b;
  return 0xa78bfa;
}

interface SharedCraftAssets {
  disposables: Array<{ dispose: () => void }>;
  alloyMat: THREE.MeshStandardMaterial;
  hullAlloyMat: THREE.MeshStandardMaterial;
  darkCarbonMat: THREE.MeshStandardMaterial;
  kaptonGoldMat: THREE.MeshPhysicalMaterial;
  solarMat: THREE.MeshPhysicalMaterial;
  whiteRadiatorMat: THREE.MeshStandardMaterial;
  dishMat: THREE.MeshStandardMaterial;
  opticLensMat: THREE.MeshStandardMaterial;
  beaconCyanMat: THREE.MeshBasicMaterial;
  beaconAmberMat: THREE.MeshBasicMaterial;
  nozzleExtMat: THREE.MeshStandardMaterial;
  nozzleIntMat: THREE.MeshStandardMaterial;
  shearedMetalMat: THREE.MeshStandardMaterial;
  charredDebrisMat: THREE.MeshStandardMaterial;
  solarWingGeo: THREE.BoxGeometry;
  solarFrameGeo: THREE.BoxGeometry;
  stationSolarWingGeo: THREE.BoxGeometry;
  radiatorGeo: THREE.BoxGeometry;
  octBusGeo: THREE.CylinderGeometry;
  foilCollarGeo: THREE.CylinderGeometry;
  dishGeo: THREE.LatheGeometry;
  nozzleBellGeo: THREE.LatheGeometry;
  jaggedPlateGeo: THREE.ExtrudeGeometry;
  brokenSolarGeo: THREE.ExtrudeGeometry;
}

function createSharedCraftAssets(
  spaceTex: SpacecraftTextureSet
): SharedCraftAssets {
  const disposables: Array<{ dispose: () => void }> = [];

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd8e2ec,
    metalness: 0.86,
    roughness: 0.22,
  });
  const hullAlloyMat = new THREE.MeshStandardMaterial({
    map: spaceTex.hullPanelMap,
    normalMap: spaceTex.hullPanelNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: spaceTex.hullPanelRoughnessMap,
    metalness: 0.78,
    roughness: 1.0,
  });
  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.38,
    roughness: 0.46,
  });
  const kaptonGoldMat = new THREE.MeshPhysicalMaterial({
    map: spaceTex.kaptonFoilMap,
    normalMap: spaceTex.kaptonFoilNormalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: spaceTex.kaptonFoilRoughnessMap,
    metalness: 0.96,
    roughness: 1.0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
  });
  const solarMat = new THREE.MeshPhysicalMaterial({
    map: spaceTex.solarPanelMap,
    normalMap: spaceTex.solarPanelNormalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: spaceTex.solarPanelRoughnessMap,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.14,
    metalness: 0.72,
    roughness: 1.0,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    iridescence: 0.34,
    iridescenceIOR: 1.45,
  });
  const whiteRadiatorMat = new THREE.MeshStandardMaterial({
    map: spaceTex.radiatorMap,
    normalMap: spaceTex.radiatorNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.12,
    roughness: 0.36,
  });
  const dishMat = new THREE.MeshStandardMaterial({
    map: spaceTex.radiatorMap,
    color: 0xe8edf3,
    metalness: 0.58,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  const opticLensMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.45,
    metalness: 0.25,
    roughness: 0.04,
  });
  const beaconCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const beaconAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const nozzleExtMat = new THREE.MeshStandardMaterial({
    map: spaceTex.debrisAlbedoMap,
    normalMap: spaceTex.debrisNormalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: spaceTex.debrisRoughnessMap,
    color: 0x7c8a9e,
    metalness: 0.88,
    roughness: 0.9,
  });
  const nozzleIntMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.22,
    roughness: 0.88,
    side: THREE.BackSide,
  });
  const shearedMetalMat = new THREE.MeshStandardMaterial({
    map: spaceTex.debrisAlbedoMap,
    normalMap: spaceTex.debrisNormalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: spaceTex.debrisRoughnessMap,
    color: 0xdbe4ee,
    metalness: 0.88,
    roughness: 1.0,
  });
  const charredDebrisMat = new THREE.MeshStandardMaterial({
    map: spaceTex.debrisAlbedoMap,
    normalMap: spaceTex.debrisNormalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: spaceTex.debrisRoughnessMap,
    color: 0x6b6058,
    emissive: new THREE.Color(0x2a1810),
    emissiveIntensity: 0.02,
    metalness: 0.72,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });

  const solarWingGeo = new THREE.BoxGeometry(0.32, 0.008, 0.125);
  const solarFrameGeo = new THREE.BoxGeometry(0.328, 0.005, 0.132);
  const stationSolarWingGeo = new THREE.BoxGeometry(0.085, 0.007, 0.28);
  const radiatorGeo = new THREE.BoxGeometry(0.065, 0.006, 0.16);
  const octBusGeo = new THREE.CylinderGeometry(0.082, 0.09, 0.22, 8);
  octBusGeo.rotateX(Math.PI / 2);
  const foilCollarGeo = new THREE.CylinderGeometry(0.089, 0.094, 0.11, 8);
  foilCollarGeo.rotateX(Math.PI / 2);

  // Parabolic high-gain dish via LatheGeometry
  const dishProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.024, 0.005),
    new THREE.Vector2(0.052, 0.017),
    new THREE.Vector2(0.078, 0.036),
  ];
  const dishGeo = new THREE.LatheGeometry(dishProfile, 18);
  dishGeo.rotateX(Math.PI / 2);

  // Contoured rocket engine bell nozzle via LatheGeometry
  const bellProfile = [
    new THREE.Vector2(0.02, 0.05),
    new THREE.Vector2(0.018, 0.032),
    new THREE.Vector2(0.038, 0.008),
    new THREE.Vector2(0.056, -0.025),
    new THREE.Vector2(0.064, -0.052),
  ];
  const nozzleBellGeo = new THREE.LatheGeometry(bellProfile, 16);
  nozzleBellGeo.rotateX(Math.PI / 2);

  // Curved jagged sheared fuselage hull panel via ExtrudeGeometry + cylindrical bend
  const plateShape = new THREE.Shape();
  plateShape.moveTo(-0.082, -0.046);
  plateShape.lineTo(-0.015, -0.068);
  plateShape.lineTo(0.032, -0.052);
  plateShape.lineTo(0.092, -0.014);
  plateShape.lineTo(0.062, 0.038);
  plateShape.lineTo(0.072, 0.068);
  plateShape.lineTo(-0.022, 0.058);
  plateShape.lineTo(-0.058, 0.032);
  plateShape.lineTo(-0.088, 0.008);
  plateShape.closePath();
  const jaggedPlateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  {
    const pAttr = jaggedPlateGeo.attributes.position;
    for (let i = 0; i < pAttr.count; i++) {
      const px = pAttr.getX(i);
      const py = pAttr.getY(i);
      const pz = pAttr.getZ(i);
      // Slight cylindrical fuselage bend + torn edge curl
      const bend = px * px * 2.1 + (py > 0.025 ? (py - 0.025) * 0.22 : 0);
      pAttr.setZ(i, pz + bend - 0.006);
    }
    jaggedPlateGeo.computeVertexNormals();
  }

  // Shattered solar panel remnant with realistic stepped break line
  const brokenSolarShape = new THREE.Shape();
  brokenSolarShape.moveTo(-0.125, -0.05);
  brokenSolarShape.lineTo(0.04, -0.05);
  brokenSolarShape.lineTo(0.095, -0.032);
  brokenSolarShape.lineTo(0.065, -0.008);
  brokenSolarShape.lineTo(0.118, 0.012);
  brokenSolarShape.lineTo(0.052, 0.032);
  brokenSolarShape.lineTo(0.088, 0.054);
  brokenSolarShape.lineTo(-0.125, 0.05);
  brokenSolarShape.closePath();
  const brokenSolarGeo = new THREE.ExtrudeGeometry(brokenSolarShape, {
    depth: 0.006,
    bevelEnabled: false,
  });
  {
    const sAttr = brokenSolarGeo.attributes.position;
    for (let i = 0; i < sAttr.count; i++) {
      const sx = sAttr.getX(i);
      const sy = sAttr.getY(i);
      const sz = sAttr.getZ(i);
      // Subtle twist along broken wing length
      sAttr.setZ(i, sz + sx * sy * 1.4);
    }
    brokenSolarGeo.computeVertexNormals();
  }

  disposables.push(
    alloyMat,
    hullAlloyMat,
    darkCarbonMat,
    kaptonGoldMat,
    solarMat,
    whiteRadiatorMat,
    dishMat,
    opticLensMat,
    beaconCyanMat,
    beaconAmberMat,
    nozzleExtMat,
    nozzleIntMat,
    shearedMetalMat,
    charredDebrisMat,
    solarWingGeo,
    solarFrameGeo,
    stationSolarWingGeo,
    radiatorGeo,
    octBusGeo,
    foilCollarGeo,
    dishGeo,
    nozzleBellGeo,
    jaggedPlateGeo,
    brokenSolarGeo
  );

  return {
    disposables,
    alloyMat,
    hullAlloyMat,
    darkCarbonMat,
    kaptonGoldMat,
    solarMat,
    whiteRadiatorMat,
    dishMat,
    opticLensMat,
    beaconCyanMat,
    beaconAmberMat,
    nozzleExtMat,
    nozzleIntMat,
    shearedMetalMat,
    charredDebrisMat,
    solarWingGeo,
    solarFrameGeo,
    stationSolarWingGeo,
    radiatorGeo,
    octBusGeo,
    foilCollarGeo,
    dishGeo,
    nozzleBellGeo,
    jaggedPlateGeo,
    brokenSolarGeo,
  };
}

/**
 * Multi-variant high-detail Spacecraft:
 * - station: ISS / Tiangong modular truss, docked crew capsule, cupola, 8 solar arrays
 * - comms-nav: MEO/GEO dual-dish comms/navigation bus with OSR radiators & helical array
 * - science: LEO octagonal Earth-observation / telescope satellite with optical baffle & high-gain dish
 */
function createCompositeSatelliteMesh(
  variant: 'station' | 'comms-nav' | 'science',
  assets: SharedCraftAssets
): THREE.Group {
  const group = new THREE.Group();

  if (variant === 'station') {
    // 1. Integrated Main Truss Spine
    const truss = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.028, 0.03),
      assets.alloyMat
    );
    assets.disposables.push(truss.geometry);
    group.add(truss);

    // 2. Central Pressurized Habitation Backbone (Textured Aerospace Modules)
    const habCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.38, 14),
      assets.hullAlloyMat
    );
    habCore.rotation.x = Math.PI / 2;
    assets.disposables.push(habCore.geometry);
    group.add(habCore);

    // 3. Forward Visiting Crew Capsule + Docking Adapter
    const crewTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 0.06, 12),
      assets.whiteRadiatorMat
    );
    crewTrunk.rotation.x = Math.PI / 2;
    crewTrunk.position.z = 0.22;
    assets.disposables.push(crewTrunk.geometry);
    group.add(crewTrunk);

    const crewCapsule = new THREE.Mesh(
      new THREE.ConeGeometry(0.029, 0.046, 12),
      assets.darkCarbonMat
    );
    crewCapsule.rotation.x = Math.PI / 2;
    crewCapsule.position.z = 0.27;
    assets.disposables.push(crewCapsule.geometry);
    group.add(crewCapsule);

    // 4. Transverse Lab Modules & Gold Docking Nodes
    const labCross = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.22, 12),
      assets.hullAlloyMat
    );
    labCross.rotation.z = Math.PI / 2;
    labCross.position.z = 0.05;
    assets.disposables.push(labCross.geometry);
    group.add(labCross);

    const nodeRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.055, 12),
      assets.kaptonGoldMat
    );
    nodeRing.rotation.x = Math.PI / 2;
    nodeRing.position.z = 0.05;
    assets.disposables.push(nodeRing.geometry);
    group.add(nodeRing);

    // 5. Cupola Observatory Dome
    const cupola = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 12, 8),
      assets.opticLensMat
    );
    cupola.position.set(0, -0.038, 0.05);
    assets.disposables.push(cupola.geometry);
    group.add(cupola);

    // 6. Thermal Radiator Wings (aft of truss)
    for (const side of [-1, 1]) {
      const rad = new THREE.Mesh(assets.radiatorGeo, assets.whiteRadiatorMat);
      rad.position.set(side * 0.12, 0.02, -0.11);
      group.add(rad);
    }

    // 7. 8 Articulated Solar Array Wings + Mast Spars
    const offsets = [-0.32, -0.21, 0.21, 0.32];
    const mastGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.36, 6);
    mastGeo.rotateX(Math.PI / 2);
    assets.disposables.push(mastGeo);
    for (const xOff of offsets) {
      const mast = new THREE.Mesh(mastGeo, assets.alloyMat);
      mast.position.set(xOff, 0, 0);
      group.add(mast);
      for (const zDir of [-1, 1]) {
        const wing = new THREE.Mesh(assets.stationSolarWingGeo, assets.solarMat);
        wing.position.set(xOff, 0, zDir * 0.17);
        group.add(wing);
      }
    }

    // 8. Navigation Beacon Tip
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 8, 8),
      assets.beaconCyanMat
    );
    beacon.position.set(0, 0.05, 0.17);
    assets.disposables.push(beacon.geometry);
    group.add(beacon);

    group.scale.setScalar(1.16);
    return group;
  }

  if (variant === 'comms-nav') {
    // MEO / GEO High-Power Comms & Navigation Spacecraft
    const boxBus = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.14, 0.19),
      assets.kaptonGoldMat
    );
    assets.disposables.push(boxBus.geometry);
    group.add(boxBus);

    // Optical-Solar-Reflector radiator side panels
    const osrGeo = new THREE.BoxGeometry(0.156, 0.11, 0.12);
    assets.disposables.push(osrGeo);
    const osr = new THREE.Mesh(osrGeo, assets.whiteRadiatorMat);
    group.add(osr);

    // Twin Large Deployable Parabolic Reflectors on Port/Starboard booms
    for (const side of [-1, 1]) {
      const boom = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6),
        assets.darkCarbonMat
      );
      boom.rotation.z = Math.PI / 2;
      boom.position.set(side * 0.11, -0.02, 0.07);
      assets.disposables.push(boom.geometry);
      group.add(boom);

      const sideDish = new THREE.Mesh(assets.dishGeo, assets.dishMat);
      sideDish.scale.setScalar(1.15);
      sideDish.position.set(side * 0.15, -0.035, 0.09);
      sideDish.rotation.set(0.3, side * -0.45, 0);
      group.add(sideDish);
    }

    // Forward Helical / Phased-Array Nav Panel
    const arrayPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.02, 8),
      assets.hullAlloyMat
    );
    arrayPlate.rotation.x = Math.PI / 2;
    arrayPlate.position.z = 0.105;
    assets.disposables.push(arrayPlate.geometry);
    group.add(arrayPlate);

    const helix = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.014, 0.055, 8),
      assets.kaptonGoldMat
    );
    helix.rotation.x = Math.PI / 2;
    helix.position.z = 0.135;
    assets.disposables.push(helix.geometry);
    group.add(helix);

    // Wide Dual Solar Wings + Gimbal Yokes
    const yokeGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6);
    yokeGeo.rotateZ(Math.PI / 2);
    assets.disposables.push(yokeGeo);

    for (const side of [-1, 1]) {
      const yoke = new THREE.Mesh(yokeGeo, assets.alloyMat);
      yoke.position.x = side * 0.13;
      group.add(yoke);

      const frame = new THREE.Mesh(assets.solarFrameGeo, assets.darkCarbonMat);
      frame.scale.set(1.22, 1, 1.08);
      frame.position.set(side * 0.36, -0.003, 0);
      group.add(frame);

      const wing = new THREE.Mesh(assets.solarWingGeo, assets.solarMat);
      wing.scale.set(1.22, 1, 1.08);
      wing.position.set(side * 0.36, 0.003, 0);
      group.add(wing);
    }

    const navBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 8, 8),
      assets.beaconCyanMat
    );
    navBeacon.position.set(0, 0.085, 0);
    assets.disposables.push(navBeacon.geometry);
    group.add(navBeacon);

    group.scale.setScalar(1.2);
    return group;
  }

  // Science / Earth-Observation Satellite
  // 1. Textured Octagonal Avionics Bus + Crinkled Kapton MLI Blanket
  const bus = new THREE.Mesh(assets.octBusGeo, assets.hullAlloyMat);
  group.add(bus);

  const foil = new THREE.Mesh(assets.foilCollarGeo, assets.kaptonGoldMat);
  foil.position.z = -0.028;
  group.add(foil);

  // 2. Aft Propulsion Collar & Micro-Nozzle
  const aftRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.078, 0.04, 10),
    assets.darkCarbonMat
  );
  aftRing.rotation.x = Math.PI / 2;
  aftRing.position.z = -0.128;
  assets.disposables.push(aftRing.geometry);
  group.add(aftRing);

  const thruster = new THREE.Mesh(
    new THREE.ConeGeometry(0.03, 0.046, 12, 1, true),
    assets.nozzleExtMat
  );
  thruster.rotation.x = -Math.PI / 2;
  thruster.position.z = -0.162;
  assets.disposables.push(thruster.geometry);
  group.add(thruster);

  // 3. Gimballed Dual Solar Wings + Backing Frame + Gimbal Yokes
  const yokeGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.11, 6);
  yokeGeo.rotateZ(Math.PI / 2);
  assets.disposables.push(yokeGeo);

  for (const side of [-1, 1]) {
    const yoke = new THREE.Mesh(yokeGeo, assets.alloyMat);
    yoke.position.x = side * 0.118;
    group.add(yoke);

    const frame = new THREE.Mesh(assets.solarFrameGeo, assets.darkCarbonMat);
    frame.position.set(side * 0.315, -0.003, 0);
    group.add(frame);

    const wing = new THREE.Mesh(assets.solarWingGeo, assets.solarMat);
    wing.position.set(side * 0.315, 0.002, 0);
    group.add(wing);
  }

  // 4. Forward Parabolic High-Gain Dish + Central Feed Horn + S-Band Mast
  const dish = new THREE.Mesh(assets.dishGeo, assets.dishMat);
  dish.position.set(0, 0.044, 0.112);
  dish.rotation.x = -0.25;
  group.add(dish);

  const feedHorn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.014, 0.048, 8),
    assets.kaptonGoldMat
  );
  feedHorn.rotation.x = Math.PI / 2 - 0.25;
  feedHorn.position.set(0, 0.054, 0.145);
  assets.disposables.push(feedHorn.geometry);
  group.add(feedHorn);

  const sBandMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.006, 0.08, 6),
    assets.alloyMat
  );
  sBandMast.position.set(0.05, 0.095, -0.04);
  assets.disposables.push(sBandMast.geometry);
  group.add(sBandMast);

  // 5. Nadir Optical Payload Baffle + Sapphire Lens
  const baffle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.04, 0.072, 12),
    assets.darkCarbonMat
  );
  baffle.position.set(0, -0.08, 0.055);
  assets.disposables.push(baffle.geometry);
  group.add(baffle);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12),
    assets.opticLensMat
  );
  lens.position.set(0, -0.114, 0.055);
  assets.disposables.push(lens.geometry);
  group.add(lens);

  group.scale.setScalar(1.18);
  return group;
}

/**
 * Detailed Spent Rocket Upper Stage or 3 Recognizable Orbital Wreckage Variants.
 */
function createDebrisObjectMesh(
  isRocketBody: boolean,
  variantIndex: number,
  assets: SharedCraftAssets
): THREE.Group {
  const group = new THREE.Group();

  if (isRocketBody) {
    // 1. Cryogenic Propellant Stage Body with Aerospace Panel Map
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.072, 0.28, 16),
      assets.hullAlloyMat
    );
    tank.rotation.x = Math.PI / 2;
    assets.disposables.push(tank.geometry);
    group.add(tank);

    // 2. Machined Structural Flange Rings
    const ringGeo = new THREE.TorusGeometry(0.074, 0.0085, 6, 18);
    assets.disposables.push(ringGeo);
    for (const zOff of [-0.1, 0.01, 0.11]) {
      const ring = new THREE.Mesh(ringGeo, assets.darkCarbonMat);
      ring.position.z = zOff;
      group.add(ring);
    }

    // 3. Forward Interstage Adapter Skirt
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.07, 0.07, 16),
      assets.darkCarbonMat
    );
    skirt.rotation.x = Math.PI / 2;
    skirt.position.z = 0.165;
    assets.disposables.push(skirt.geometry);
    group.add(skirt);

    // 4. Caution Band + External Propellant Conduit + Aft COPV Spheres
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.073, 0.073, 0.036, 16),
      assets.beaconAmberMat
    );
    band.rotation.x = Math.PI / 2;
    band.position.z = 0.058;
    assets.disposables.push(band.geometry);
    group.add(band);

    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6),
      assets.kaptonGoldMat
    );
    conduit.rotation.x = Math.PI / 2;
    conduit.position.set(0.073, 0.01, 0);
    assets.disposables.push(conduit.geometry);
    group.add(conduit);

    const copvGeo = new THREE.SphereGeometry(0.022, 10, 8);
    assets.disposables.push(copvGeo);
    for (const angle of [0.8, 2.9, 5.0]) {
      const copv = new THREE.Mesh(copvGeo, assets.kaptonGoldMat);
      copv.position.set(
        Math.cos(angle) * 0.068,
        Math.sin(angle) * 0.068,
        -0.135
      );
      group.add(copv);
    }

    // 5. Contoured Rocket Engine Bell Nozzle (Exterior + Soot Interior) + Feed Pipes
    const bellExt = new THREE.Mesh(assets.nozzleBellGeo, assets.nozzleExtMat);
    bellExt.position.z = -0.175;
    group.add(bellExt);

    const bellInt = new THREE.Mesh(assets.nozzleBellGeo, assets.nozzleIntMat);
    bellInt.position.z = -0.175;
    bellInt.scale.setScalar(0.94);
    group.add(bellInt);

    // 6. Axial stiffening stringers & RCS thruster pods
    const stringerGeo = new THREE.BoxGeometry(0.009, 0.009, 0.25);
    assets.disposables.push(stringerGeo);
    for (let s = 0; s < 4; s++) {
      const ang = (s * Math.PI) / 2 + 0.4;
      const st = new THREE.Mesh(stringerGeo, assets.alloyMat);
      st.position.set(Math.cos(ang) * 0.072, Math.sin(ang) * 0.072, 0.0);
      st.rotation.z = ang;
      group.add(st);
    }

    const rcsGeo = new THREE.BoxGeometry(0.022, 0.018, 0.028);
    assets.disposables.push(rcsGeo);
    for (const side of [-1, 1]) {
      const rcs = new THREE.Mesh(rcsGeo, assets.darkCarbonMat);
      rcs.position.set(side * 0.074, -0.015, 0.13);
      group.add(rcs);
    }

    group.scale.setScalar(1.22);
    return group;
  }

  const variant = variantIndex % 3;

  if (variant === 0) {
    // Variant 0: Torn Photovoltaic Solar Wing on Bent Aluminum Truss & Hinge Yoke
    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.011, 0.3, 6),
      assets.alloyMat
    );
    boom.rotation.z = Math.PI / 2;
    assets.disposables.push(boom.geometry);
    group.add(boom);

    const yoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.028, 0.045),
      assets.darkCarbonMat
    );
    yoke.position.set(-0.125, 0, 0);
    assets.disposables.push(yoke.geometry);
    group.add(yoke);

    const wingFrag = new THREE.Mesh(assets.brokenSolarGeo, assets.solarMat);
    wingFrag.position.set(0.012, 0.008, 0);
    wingFrag.rotation.set(0.32, 0.14, -0.1);
    group.add(wingFrag);

    // Backing aluminum frame ribs visible across torn edge
    const ribGeo = new THREE.BoxGeometry(0.008, 0.012, 0.105);
    assets.disposables.push(ribGeo);
    for (const rx of [-0.075, -0.015, 0.042]) {
      const rib = new THREE.Mesh(ribGeo, assets.alloyMat);
      rib.position.set(rx, 0.005, 0.0);
      rib.rotation.set(0.32, 0.14, -0.1);
      group.add(rib);
    }

    // Torn Kapton MLI strip trailing off hinge
    const kaptonRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.003, 0.042),
      assets.kaptonGoldMat
    );
    kaptonRibbon.position.set(-0.088, -0.022, 0.026);
    kaptonRibbon.rotation.set(-0.48, 0.42, 0.38);
    assets.disposables.push(kaptonRibbon.geometry);
    group.add(kaptonRibbon);

    // Snapped wire stub
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.11, 5),
      assets.kaptonGoldMat
    );
    wire.position.set(0.095, 0.018, 0.012);
    wire.rotation.set(0.5, 0.2, 1.1);
    assets.disposables.push(wire.geometry);
    group.add(wire);

    group.scale.setScalar(1.26);
    return group;
  }

  if (variant === 2) {
    // Variant 2: Fractured Adapter Collar, Ruptured Titanium Dome & Plumbing
    const arcRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.013, 6, 16, Math.PI * 1.42),
      assets.shearedMetalMat
    );
    arcRing.rotation.set(0.5, 0.2, 0.4);
    assets.disposables.push(arcRing.geometry);
    group.add(arcRing);

    // Bolt flange tabs along collar arc
    const boltGeo = new THREE.BoxGeometry(0.014, 0.01, 0.018);
    assets.disposables.push(boltGeo);
    for (let b = 0; b < 5; b++) {
      const ba = 0.2 + b * 0.85;
      const tab = new THREE.Mesh(boltGeo, assets.darkCarbonMat);
      tab.position.set(Math.cos(ba) * 0.092, Math.sin(ba) * 0.092, 0);
      tab.rotation.z = ba;
      arcRing.add(tab);
    }

    // Ruptured curved titanium pressure vessel shell
    const domeGeo = new THREE.SphereGeometry(
      0.068,
      12,
      8,
      0,
      Math.PI * 1.28,
      0.18,
      Math.PI * 0.68
    );
    assets.disposables.push(domeGeo);
    const dome = new THREE.Mesh(domeGeo, assets.hullAlloyMat);
    dome.position.set(-0.018, 0.008, -0.01);
    dome.rotation.set(0.7, -0.4, 0.9);
    group.add(dome);

    const charShard = new THREE.Mesh(
      assets.jaggedPlateGeo,
      assets.charredDebrisMat
    );
    charShard.scale.set(0.92, 0.76, 1.0);
    charShard.position.set(0.025, -0.012, 0.022);
    charShard.rotation.set(-0.4, 0.8, 0.3);
    group.add(charShard);

    // Exposed propellant tube
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.19, 6),
      assets.alloyMat
    );
    tube.position.set(0.032, 0.028, -0.015);
    tube.rotation.set(1.1, 0.3, -0.6);
    assets.disposables.push(tube.geometry);
    group.add(tube);

    const foilChunk = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.004, 0.056),
      assets.kaptonGoldMat
    );
    foilChunk.position.set(-0.038, 0.03, -0.014);
    foilChunk.rotation.set(0.6, -0.4, 0.5);
    assets.disposables.push(foilChunk.geometry);
    group.add(foilChunk);

    group.scale.setScalar(1.26);
    return group;
  }

  // Variant 1: Curved Spacecraft Fairing Wreckage with Exposed Bulkhead Ribs & MLI Blanket
  const fairingGeo = new THREE.CylinderGeometry(
    0.082,
    0.095,
    0.2,
    12,
    1,
    true,
    0,
    Math.PI * 0.92
  );
  assets.disposables.push(fairingGeo);
  const fairingShell = new THREE.Mesh(fairingGeo, assets.hullAlloyMat);
  fairingShell.rotation.set(0.55, 0.45, -0.35);
  group.add(fairingShell);

  const mainPlate = new THREE.Mesh(
    assets.jaggedPlateGeo,
    assets.shearedMetalMat
  );
  mainPlate.position.set(-0.02, -0.015, 0.028);
  mainPlate.rotation.set(0.35, 0.2, -0.4);
  group.add(mainPlate);

  const charPlate = new THREE.Mesh(
    assets.jaggedPlateGeo,
    assets.charredDebrisMat
  );
  charPlate.scale.set(0.76, 0.66, 1.05);
  charPlate.position.set(0.038, -0.022, 0.022);
  charPlate.rotation.set(-0.6, 0.9, 0.5);
  group.add(charPlate);

  // Interior bulkhead stiffener ribs
  const ribGeo = new THREE.BoxGeometry(0.01, 0.018, 0.145);
  assets.disposables.push(ribGeo);
  for (const offset of [-0.03, 0.02]) {
    const rib = new THREE.Mesh(ribGeo, assets.darkCarbonMat);
    rib.position.set(offset, 0.012, 0.0);
    rib.rotation.set(0.45, 0.35, -0.4);
    group.add(rib);
  }

  const kaptonFlap = new THREE.Mesh(
    new THREE.BoxGeometry(0.098, 0.0035, 0.064),
    assets.kaptonGoldMat
  );
  kaptonFlap.position.set(0.048, 0.036, -0.028);
  kaptonFlap.rotation.set(0.42, -0.5, 0.68);
  assets.disposables.push(kaptonFlap.geometry);
  group.add(kaptonFlap);

  const bentStrut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.22, 6),
    assets.darkCarbonMat
  );
  bentStrut.position.set(-0.026, -0.018, -0.012);
  bentStrut.rotation.set(0.9, 0.3, -0.8);
  assets.disposables.push(bentStrut.geometry);
  group.add(bentStrut);

  group.scale.setScalar(1.26);
  return group;
}

export function buildOrbitalScene(
  scene: THREE.Scene,
  maxAnisotropy: number,
  objects: OrbitalObject[],
  conjunctions: ConjunctionEvent[],
  initialEphemeris: EarthEphemeris | null = null
): OrbitalSceneRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const clickables: THREE.Object3D[] = [];
  let activeEphemeris: EarthEphemeris | null = initialEphemeris;
  const initialDate = new Date();
  const initialGmst = getGmstRadians(initialDate);
  const REAL_EPOCH_MS = Date.UTC(2026, 11, 11, 0, 0, 0);

  // 1. Textures & Deep-Space Starfield Background
  const textures = createEarthTextures(maxAnisotropy);
  const spaceTex = createSpacecraftTextures(maxAnisotropy);
  const sharedCraftAssets = createSharedCraftAssets(spaceTex);
  disposables.push(
    textures.albedoMap,
    textures.roughnessMap,
    textures.specularMap,
    textures.normalMap,
    textures.nightLightsMap,
    textures.cloudsMap,
    textures.cloudsBumpMap,
    spaceTex.solarPanelMap,
    spaceTex.solarPanelRoughnessMap,
    spaceTex.solarPanelNormalMap,
    spaceTex.kaptonFoilMap,
    spaceTex.kaptonFoilNormalMap,
    spaceTex.kaptonFoilRoughnessMap,
    spaceTex.hullPanelMap,
    spaceTex.hullPanelNormalMap,
    spaceTex.hullPanelRoughnessMap,
    spaceTex.radiatorMap,
    spaceTex.radiatorNormalMap,
    spaceTex.debrisAlbedoMap,
    spaceTex.debrisNormalMap,
    spaceTex.debrisRoughnessMap,
    spaceTex.starSpriteMap,
    ...sharedCraftAssets.disposables
  );

  // Dual-layer soft radial starfield (prevents hard square pixel stars)
  const starCount = 2400;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const cCool = new THREE.Color(0xbae6fd);
  const cWarm = new THREE.Color(0xfef3c7);
  const cWhite = new THREE.Color(0xf8fafc);

  for (let i = 0; i < starCount; i++) {
    const u = Math.sin(i * 12.9898) * 43758.5453;
    const v = Math.cos(i * 78.233) * 24634.6345;
    const rand1 = u - Math.floor(u);
    const rand2 = v - Math.floor(v);
    const theta = rand1 * Math.PI * 2;
    const phi = Math.acos(2 * rand2 - 1);
    const dist = 108 + (i % 55);

    starPositions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = dist * Math.cos(phi);
    starPositions[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);

    const pick = i % 7 === 0 ? cCool : i % 11 === 0 ? cWarm : cWhite;
    const mag = 0.45 + ((i * 37) % 55) / 100;
    starColors[i * 3] = pick.r * mag;
    starColors[i * 3 + 1] = pick.g * mag;
    starColors[i * 3 + 2] = pick.b * mag;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.72,
    map: spaceTex.starSpriteMap,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  scene.add(starPoints);
  disposables.push(starGeo, starMat);

  const sunDir = getSunDirectionThree(
    initialDate,
    activeEphemeris,
    new THREE.Vector3()
  );

  // Procedural Sun Corona Sprite far along real-time sunDir
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = 256;
  sunCanvas.height = 256;
  const sunCtx = sunCanvas.getContext('2d')!;
  const sunGrad = sunCtx.createRadialGradient(128, 128, 2, 128, 128, 124);
  sunGrad.addColorStop(0, 'rgba(255, 253, 240, 1.0)');
  sunGrad.addColorStop(0.12, 'rgba(254, 243, 199, 0.85)');
  sunGrad.addColorStop(0.35, 'rgba(251, 191, 36, 0.24)');
  sunGrad.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
  sunCtx.fillStyle = sunGrad;
  sunCtx.fillRect(0, 0, 256, 256);
  const sunTex = new THREE.CanvasTexture(sunCanvas);
  sunTex.colorSpace = THREE.SRGBColorSpace;
  const sunSpriteMat = new THREE.SpriteMaterial({
    map: sunTex,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const sunSprite = new THREE.Sprite(sunSpriteMat);
  sunSprite.position.copy(sunDir).multiplyScalar(118);
  sunSprite.scale.set(24, 24, 1);
  scene.add(sunSprite);
  disposables.push(sunTex, sunSpriteMat);

  const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 128, 96);
  const earthMat = new THREE.MeshPhysicalMaterial({
    map: textures.albedoMap,
    roughnessMap: textures.roughnessMap,
    normalMap: textures.normalMap,
    normalScale: new THREE.Vector2(2.05, 2.05),
    specularIntensityMap: textures.specularMap,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xdcf2ff),
    ior: 1.333,
    clearcoat: 0.14,
    clearcoatRoughness: 0.38,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.nightLightsMap,
    emissiveIntensity: 2.05,
    roughness: 1.0,
    metalness: 0.02,
    envMapIntensity: 0.18,
  });

  earthMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir };
    shader.vertexShader =
      'varying vec3 vEarthWorldNormal;\n' +
      shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vEarthWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader =
      'uniform vec3 uSunDir;\nvarying vec3 vEarthWorldNormal;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float earthSunDot = dot(normalize(vEarthWorldNormal), normalize(uSunDir));
        float nightMask = 1.0 - smoothstep(-0.20, 0.12, earthSunDot);
        float twilightBand = exp(-pow(earthSunDot * 6.5, 2.0));
        vec3 cityLights = max(totalEmissiveRadiance - vec3(0.03), 0.0) * vec3(2.1, 1.85, 1.45);
        totalEmissiveRadiance = cityLights * nightMask;
        totalEmissiveRadiance += vec3(0.28, 0.16, 0.09) * twilightBand * 0.15;`
      );
  };

  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  earthMesh.rotation.y = initialGmst;
  earthMesh.receiveShadow = true;
  scene.add(earthMesh);
  disposables.push(earthGeo, earthMat);

  // High-resolution zoom-in world satellite map overlay (locked to GMST rotation)
  const tileOverlay = createEarthTileOverlay(maxAnisotropy);
  earthMesh.add(tileOverlay.group);

  // Day-side Cloud-Cast Shadow Sphere for crisp orbital depth without darkening night lights
  const cloudShadowGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.036, 72, 48);
  const cloudShadowMat = new THREE.MeshBasicMaterial({
    map: textures.cloudsMap,
    color: 0x020617,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  cloudShadowMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir };
    shader.vertexShader =
      'varying vec3 vShadowWorldNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vShadowWorldNormal = normalize(mat3(modelMatrix) * normal);`
      );
    shader.fragmentShader =
      'uniform vec3 uSunDir;\nvarying vec3 vShadowWorldNormal;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float shadowSunDot = dot(normalize(vShadowWorldNormal), normalize(uSunDir));
        float dayShadowMask = smoothstep(-0.08, 0.32, shadowSunDot);
        diffuseColor.a *= dayShadowMask;
        #include <opaque_fragment>`
      );
  };
  const cloudShadowMesh = new THREE.Mesh(cloudShadowGeo, cloudShadowMat);
  cloudShadowMesh.rotation.y = initialGmst - 0.006;
  scene.add(cloudShadowMesh);
  disposables.push(cloudShadowGeo, cloudShadowMat);

  // Volumetric-look Cloud Sphere with relief bump map (crisp sunlit cloud tops, dims softly at night)
  const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.11, 96, 64);
  const cloudMat = new THREE.MeshStandardMaterial({
    map: textures.cloudsMap,
    bumpMap: textures.cloudsBumpMap,
    bumpScale: 0.06,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  cloudMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir };
    shader.vertexShader =
      'varying vec3 vCloudWorldNormal;\n' +
      shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vCloudWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader =
      'uniform vec3 uSunDir;\nvarying vec3 vCloudWorldNormal;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float cloudSunDot = dot(normalize(vCloudWorldNormal), normalize(uSunDir));
        float cloudDayAlpha = mix(0.12, 1.0, smoothstep(-0.26, 0.25, cloudSunDot));
        diffuseColor.a *= cloudDayAlpha;
        #include <opaque_fragment>`
      );
  };
  const cloudsMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudsMesh.rotation.y = initialGmst;
  scene.add(cloudsMesh);
  disposables.push(cloudGeo, cloudMat);

  // Inner Horizon Haze Shell (Crisp Rayleigh + Twilight Limb Scattering)
  const horizonGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.035, 96, 64);
  const horizonMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir },
      uDayColor: { value: new THREE.Color(0x60c8ff) },
      uTwilightColor: { value: new THREE.Color(0xf97316) },
      uNightColor: { value: new THREE.Color(0x1e3a8a) },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      void main() {
        vNormalView = normalize(normalMatrix * normal);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uDayColor;
      uniform vec3 uTwilightColor;
      uniform vec3 uNightColor;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float rim = 1.0 - max(0.0, dot(viewDir, normalize(vNormalView)));
        float fresnel = pow(rim, 3.8);
        float sunDot = dot(normalize(vWorldNormal), normalize(uSunDir));
        float dayFactor = smoothstep(-0.22, 0.35, sunDot);
        float twilight = exp(-pow(sunDot * 5.2, 2.0));
        vec3 baseCol = mix(uNightColor, uDayColor, dayFactor);
        vec3 finalCol = mix(baseCol, uTwilightColor, twilight * 0.42);
        float alpha = fresnel * (0.14 + 0.62 * dayFactor);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  scene.add(horizonMesh);
  disposables.push(horizonGeo, horizonMat);

  // Outer Rayleigh Scattering Halo
  const atmoGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.68, 96, 64);
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir },
      glowColor: { value: new THREE.Color(0x38bdf8) },
      nightColor: { value: new THREE.Color(0x172554) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 glowColor;
      uniform vec3 nightColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float limb = clamp(dot(viewDir, -normalize(vNormal)), 0.0, 1.0);
        float edgeFade = smoothstep(0.0, 0.42, limb);
        float intensity = pow(edgeFade, 2.25);
        float sunDot = dot(normalize(vWorldNormal), normalize(uSunDir));
        float dayFactor = smoothstep(-0.28, 0.42, sunDot);
        vec3 col = mix(nightColor, glowColor, dayFactor);
        gl_FragColor = vec4(col, intensity * (0.08 + 0.62 * dayFactor));
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  scene.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  // Subtle Equatorial Reference Ring
  const eqPts = buildOrbitCurvePoints(EARTH_RADIUS + 0.06, 0, 0, 0, 0, Math.PI * 2, 128);
  const eqGeo = new THREE.BufferGeometry().setFromPoints(eqPts);
  const eqMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
  });
  const eqLine = new THREE.Line(eqGeo, eqMat);
  scene.add(eqLine);
  disposables.push(eqGeo, eqMat);

  // Orbiting 3D Moon outside GEO belt (scaled for clear inspection in Earth Orbit mode)
  const MOON_ORBIT_RADIUS = 36.5;
  const MOON_RADIUS = 1.68;
  const MOON_INCLINATION_DEG = 5.14;
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = 512;
  moonCanvas.height = 256;
  const mCtx = moonCanvas.getContext('2d')!;
  mCtx.fillStyle = '#a6abb2';
  mCtx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 42; i++) {
    const mx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 512;
    const my = ((Math.sin(i * 78.233) * 24634.6345) % 1 + 1) % 1 * 256;
    const mr = 14 + (((Math.sin(i * 45.164) * 19283.1) % 1 + 1) % 1) * 44;
    const g = mCtx.createRadialGradient(mx, my, 0, mx, my, mr);
    g.addColorStop(0, 'rgba(68, 72, 78, 0.42)');
    g.addColorStop(1, 'rgba(68, 72, 78, 0)');
    mCtx.fillStyle = g;
    mCtx.beginPath();
    mCtx.arc(mx, my, mr, 0, Math.PI * 2);
    mCtx.fill();
  }
  for (let i = 0; i < 150; i++) {
    const mx = ((Math.sin(i * 93.1 + 2.3) * 43758.5) % 1 + 1) % 1 * 512;
    const my = ((Math.sin(i * 27.7 + 4.1) * 24634.6) % 1 + 1) % 1 * 256;
    const mr = 1.6 + Math.pow(((Math.sin(i * 19.4) * 12345.6) % 1 + 1) % 1, 2.2) * 14;
    mCtx.fillStyle = 'rgba(72, 76, 82, 0.48)';
    mCtx.beginPath();
    mCtx.arc(mx, my, mr, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
    mCtx.lineWidth = Math.max(0.7, mr * 0.14);
    mCtx.beginPath();
    mCtx.arc(mx, my, mr * 1.05, 0, Math.PI * 2);
    mCtx.stroke();
  }
  const moonTex = new THREE.CanvasTexture(moonCanvas);
  moonTex.colorSpace = THREE.SRGBColorSpace;
  moonTex.anisotropy = maxAnisotropy;
  const moonGeo = new THREE.SphereGeometry(MOON_RADIUS, 48, 36);
  const moonMat = new THREE.MeshStandardMaterial({
    map: moonTex,
    bumpMap: moonTex,
    bumpScale: 0.055,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.08,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.userData = {
    selectType: 'object',
    id: 'moon',
    label: 'The Moon (Luna)',
    sublabel: 'Earth Natural Satellite · 384,400 km',
  } satisfies SelectableUserData;
  scene.add(moonMesh);

  const moonOrbitPts = buildOrbitCurvePoints(
    MOON_ORBIT_RADIUS,
    MOON_INCLINATION_DEG,
    18,
    0.055,
    0,
    Math.PI * 2,
    144
  );
  const moonOrbitGeo = new THREE.BufferGeometry().setFromPoints(moonOrbitPts);
  const moonOrbitMat = new THREE.LineBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.22,
  });
  const moonOrbitLine = new THREE.Line(moonOrbitGeo, moonOrbitMat);
  scene.add(moonOrbitLine);
  disposables.push(moonTex, moonGeo, moonMat, moonOrbitGeo, moonOrbitMat);

  // 3. Orbital Sector Rings / Shells
  const shellsGroup = new THREE.Group();
  const sectorCenters = new Map<OrbitalSector, THREE.Vector3>();

  for (const sectorMeta of ORBITAL_SECTORS) {
    const r = altitudeKmToSceneRadius(sectorMeta.altitudeKm);
    const ringPts = buildOrbitCurvePoints(
      r,
      sectorMeta.inclinationDeg,
      sectorMeta.raanDeg,
      0,
      0,
      Math.PI * 2,
      128
    );
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(sectorMeta.colorHex),
      transparent: true,
      opacity: 0.24,
    });
    const ringLine = new THREE.Line(ringGeo, ringMat);
    shellsGroup.add(ringLine);
    disposables.push(ringGeo, ringMat);

    // Subtle translucent band torus for orbital shell depth
    const bandGeo = new THREE.TorusGeometry(r, 0.045, 6, 128);
    bandGeo.rotateX(Math.PI / 2);
    const bandMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(sectorMeta.colorHex),
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.rotation.order = 'YXZ';
    bandMesh.rotation.y = THREE.MathUtils.degToRad(sectorMeta.raanDeg);
    bandMesh.rotation.x = THREE.MathUtils.degToRad(sectorMeta.inclinationDeg);
    shellsGroup.add(bandMesh);
    disposables.push(bandGeo, bandMat);

    // Representative focal point on that sector shell
    const focusPt = getOrbitPosition(
      r,
      sectorMeta.inclinationDeg,
      sectorMeta.raanDeg,
      Math.PI * 0.35,
      0,
      new THREE.Vector3()
    );
    sectorCenters.set(sectorMeta.sector, focusPt);
  }
  scene.add(shellsGroup);

  // 4. Instanced Background Debris Cloud (280 realistic sheared metallic hull shards)
  const cloudCount = 280;
  // Build a flat, jagged, slightly curved sheet-metal shard (like torn satellite/fairing skin)
  const shardShape = new THREE.Shape();
  shardShape.moveTo(-0.055, -0.026);
  shardShape.lineTo(0.008, -0.038);
  shardShape.lineTo(0.062, -0.012);
  shardShape.lineTo(0.046, 0.032);
  shardShape.lineTo(-0.018, 0.042);
  shardShape.lineTo(-0.06, 0.014);
  shardShape.closePath();
  const debrisFragGeo = new THREE.ExtrudeGeometry(shardShape, {
    depth: 0.006,
    bevelEnabled: false,
  });
  const fragPosAttr = debrisFragGeo.attributes.position;
  for (let vi = 0; vi < fragPosAttr.count; vi++) {
    const vx = fragPosAttr.getX(vi);
    const vy = fragPosAttr.getY(vi);
    const vz = fragPosAttr.getZ(vi);
    // Curve & slightly twist each hull fragment so it catches sunlight glints realistically
    const bend = vx * vx * 4.5 + vx * vy * 2.4;
    fragPosAttr.setXYZ(vi, vx * 1.15, vy * 0.92, vz + bend - 0.004);
  }
  debrisFragGeo.computeVertexNormals();
  const debrisFragMat = new THREE.MeshStandardMaterial({
    map: spaceTex.debrisAlbedoMap,
    normalMap: spaceTex.debrisNormalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: spaceTex.debrisRoughnessMap,
    color: 0xffffff,
    metalness: 0.88,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });
  const debrisCloudInstanced = new THREE.InstancedMesh(
    debrisFragGeo,
    debrisFragMat,
    cloudCount
  );
  debrisCloudInstanced.frustumCulled = false;

  const cloudRadii = new Float32Array(cloudCount);
  const cloudIncs = new Float32Array(cloudCount);
  const cloudRaans = new Float32Array(cloudCount);
  const cloudPhases = new Float32Array(cloudCount);
  const cloudSpeeds = new Float32Array(cloudCount);
  const cloudScales = new Float32Array(cloudCount);

  const dummy = new THREE.Object3D();
  const cDebrisAmber = new THREE.Color(0xf59e0b);
  const cDebrisSlate = new THREE.Color(0x94a3b8);
  const cDebrisRose = new THREE.Color(0xfb7185);
  const tmpPos = new THREE.Vector3();

  const initialCloudSec = (initialDate.getTime() - REAL_EPOCH_MS) / 1000;
  for (let i = 0; i < cloudCount; i++) {
    const bandPick = i % 3;
    const alt =
      bandPick === 0
        ? 850 + ((i * 19) % 70) - 35
        : bandPick === 1
          ? 780 + ((i * 23) % 60) - 30
          : 675 + ((i * 17) % 50) - 25;

    const inc =
      bandPick === 0 ? 74 + (i % 7) : bandPick === 1 ? 86.4 + (i % 4) : 98.1;
    const raan = (i * 137.5) % 360;
    const phase = ((i * 47.3) % 360) * (Math.PI / 180);
    const radius = altitudeKmToSceneRadius(alt);
    const rKm = EARTH_RADIUS_KM + alt;
    // True Keplerian orbital angular speed (rad/s)
    const speed = Math.sqrt(MU_KM3_S2 / (rKm * rKm * rKm));
    const s = 0.85 + ((i * 13) % 30) / 100;

    cloudRadii[i] = radius;
    cloudIncs[i] = inc;
    cloudRaans[i] = raan;
    cloudPhases[i] = phase;
    cloudSpeeds[i] = speed;
    cloudScales[i] = s;

    getOrbitPosition(
      radius,
      inc,
      raan,
      phase + initialCloudSec * speed,
      0.005,
      tmpPos
    );
    dummy.position.copy(tmpPos);
    dummy.scale.set(s * 1.2, s * 0.75, s);
    dummy.rotation.set(i * 0.4, i * 0.7, i * 0.2);
    dummy.updateMatrix();
    debrisCloudInstanced.setMatrixAt(i, dummy.matrix);

    const tint =
      i % 9 === 0 ? cDebrisRose : i % 3 === 0 ? cDebrisAmber : cDebrisSlate;
    debrisCloudInstanced.setColorAt(i, tint);
  }
  debrisCloudInstanced.instanceMatrix.needsUpdate = true;
  if (debrisCloudInstanced.instanceColor) {
    debrisCloudInstanced.instanceColor.needsUpdate = true;
  }
  debrisCloudInstanced.computeBoundingSphere();
  scene.add(debrisCloudInstanced);
  disposables.push(debrisFragGeo, debrisFragMat);

  // 5. Cataloged Satellites, Tracked Debris Objects & Fading Motion Wake Trails
  const TRAIL_SEGMENTS = 18;
  const objectHandles = new Map<string, ObjectVisualHandle>();
  const objectById = new Map(objects.map((o) => [o.id, o]));
  const hitProxyGeo = new THREE.SphereGeometry(0.42, 10, 10);
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const highlightRingGeo = new THREE.RingGeometry(0.24, 0.31, 24);
  disposables.push(hitProxyGeo, hitProxyMat, highlightRingGeo);

  for (const obj of objects) {
    const satrec = createSatRec(obj);
    const orbitRadius = altitudeKmToSceneRadius(obj.altitudeKm);
    const orbitPts = buildSgp4OrbitCurvePoints(obj, satrec, initialDate, 120);
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
    const orbitMat = new THREE.LineBasicMaterial({
      color: obj.kind === 'satellite' ? 0x38bdf8 : 0xf59e0b,
      transparent: true,
      opacity: obj.kind === 'satellite' ? 0.14 : 0.09,
    });
    const orbitLine = new THREE.Line(orbitGeo, orbitMat);
    scene.add(orbitLine);
    disposables.push(orbitGeo, orbitMat);

    // Fading trailing motion wake behind each object
    const trailPositions = new Float32Array((TRAIL_SEGMENTS + 1) * 3);
    const trailColors = new Float32Array((TRAIL_SEGMENTS + 1) * 3);
    const baseTrailCol = new THREE.Color(
      obj.kind === 'satellite' ? 0x38bdf8 : 0xf59e0b
    );
    const fadeTrailCol = new THREE.Color(0x060a14);
    const mixTrailCol = new THREE.Color();
    for (let s = 0; s <= TRAIL_SEGMENTS; s++) {
      const t = 1 - s / TRAIL_SEGMENTS;
      mixTrailCol.copy(fadeTrailCol).lerp(baseTrailCol, t * t);
      trailColors[s * 3] = mixTrailCol.r;
      trailColors[s * 3 + 1] = mixTrailCol.g;
      trailColors[s * 3 + 2] = mixTrailCol.b;
    }
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(trailPositions, 3)
    );
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    const trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    trailLine.frustumCulled = false;
    scene.add(trailLine);
    disposables.push(trailGeo, trailMat);

    const numericSeed = Math.abs(parseInt(obj.noradId, 10) || 1);
    const satVariant: 'station' | 'comms-nav' | 'science' =
      obj.sector === 'ISS / Crewed Altitude'
        ? 'station'
        : obj.sector === 'MEO Navigation Shell' || obj.sector === 'GEO Belt'
          ? 'comms-nav'
          : 'science';

    const group =
      obj.kind === 'satellite'
        ? createCompositeSatelliteMesh(satVariant, sharedCraftAssets)
        : createDebrisObjectMesh(
            obj.kind === 'rocket-body',
            numericSeed,
            sharedCraftAssets
          );

    const basePhaseRad = THREE.MathUtils.degToRad(obj.initialPhaseDeg);
    const initialTelemetry = propagateObjectRealTime(
      obj,
      satrec,
      initialDate,
      initialGmst,
      group.position
    );

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const highlightRing = new THREE.Mesh(highlightRingGeo, ringMat);
    highlightRing.visible = false;
    group.add(highlightRing);
    disposables.push(ringMat);

    const proxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
    proxy.userData = {
      selectType: 'object',
      id: obj.id,
      label: obj.name,
      sublabel: `NORAD ${obj.noradId} · ${obj.altitudeKm.toLocaleString()} km`,
    } satisfies SelectableUserData;
    group.add(proxy);
    clickables.push(proxy);

    scene.add(group);

    // True Keplerian angular speed (rad/s) & 4.5% orbit wake span
    const rKm = EARTH_RADIUS_KM + obj.altitudeKm;
    const angularSpeed = Math.sqrt(MU_KM3_S2 / (rKm * rKm * rKm));
    const orbitalPeriodMs = ((2 * Math.PI) / angularSpeed) * 1000;
    const trailStepMs = (orbitalPeriodMs * 0.05) / TRAIL_SEGMENTS;

    objectHandles.set(obj.id, {
      data: obj,
      satrec,
      telemetry: initialTelemetry,
      trailStepMs,
      group,
      orbitLine,
      trailLine,
      trailPositions,
      orbitRadius,
      basePhaseRad,
      angularSpeed,
      highlightRing,
    });
  }

  // 6. Conjunction Markers, Risk Cones & Converging Trajectory Arcs
  const conjunctionHandles = new Map<string, ConjunctionVisualHandle>();
  const conjHitGeo = new THREE.SphereGeometry(0.68, 12, 12);
  disposables.push(conjHitGeo);

  for (const event of conjunctions) {
    const primary = objectById.get(event.primaryObjectId);
    const secondary = objectById.get(event.secondaryObjectId);
    const geom = computeConjunctionGeometry(event, primary, secondary);
    const riskColor = getRiskColorHex(event.riskLevel);

    const group = new THREE.Group();
    const gapDist = geom.primaryTcaPoint.distanceTo(geom.secondaryTcaPoint);
    const isDirectCollision = gapDist < 0.02;

    // Open B-Plane Reticle Ring (never obscures the non-colliding separation gap)
    const coreGeo = isDirectCollision
      ? new THREE.OctahedronGeometry(0.18, 0)
      : new THREE.TorusGeometry(
          Math.max(0.11, gapDist * 0.38),
          0.013,
          8,
          28
        );
    const coreMat = new THREE.MeshStandardMaterial({
      color: riskColor,
      emissive: riskColor,
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.3,
      transparent: true,
      opacity: isDirectCollision ? 0.96 : 0.72,
    });
    const coreMarker = new THREE.Mesh(coreGeo, coreMat);
    coreMarker.position.copy(geom.gapMidpoint);
    if (!isDirectCollision) {
      const reticleQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        geom.missDir.clone().normalize()
      );
      coreMarker.quaternion.copy(reticleQuat);
    }
    group.add(coreMarker);
    disposables.push(coreGeo, coreMat);

    // Subtle covariance uncertainty sphere (kept faint so close separation remains crisp)
    const uncRadius = THREE.MathUtils.clamp(
      0.34 + event.uncertaintyRadiusKm * 0.22,
      0.42,
      1.15
    );
    const uncGeo = new THREE.SphereGeometry(uncRadius, 22, 16);
    const uncMat = new THREE.MeshBasicMaterial({
      color: riskColor,
      wireframe: true,
      transparent: true,
      opacity: event.riskLevel === 'Uncertain' ? 0.26 : 0.16,
      depthWrite: false,
    });
    const uncertaintyMesh = new THREE.Mesh(uncGeo, uncMat);
    uncertaintyMesh.position.copy(geom.gapMidpoint);
    if (event.riskLevel === 'Uncertain') {
      uncertaintyMesh.scale.set(1.55, 0.9, 1.0);
    }
    group.add(uncertaintyMesh);
    disposables.push(uncGeo, uncMat);

    // Close-approach risk cone positioned strictly upstream of secondaryTcaPoint
    const coneHeight = 0.86;
    const coneGeo = new THREE.ConeGeometry(
      event.riskLevel === 'High Risk' ? 0.28 : 0.22,
      coneHeight,
      18,
      1,
      true
    );
    const coneMat = new THREE.MeshBasicMaterial({
      color: riskColor,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const riskCone = new THREE.Mesh(coneGeo, coneMat);
    const conePos = geom.secondaryTcaPoint
      .clone()
      .addScaledVector(geom.approachDir, -(coneHeight * 0.5 + 0.12));
    riskCone.position.copy(conePos);
    const coneTargetQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      geom.approachDir.clone().normalize()
    );
    riskCone.quaternion.copy(coneTargetQuat);
    group.add(riskCone);
    disposables.push(coneGeo, coneMat);

    // Animated glowing telemetry ribbon shader for realistic orbital trajectories
    const createTrajectoryRibbonMat = (
      hexColor: number,
      baseOpacity: number,
      flowSpeed: number,
      dashFreq: number
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(hexColor) },
          uTime: { value: 0 },
          uOpacity: { value: baseOpacity },
          uFlowSpeed: { value: flowSpeed },
          uDashFreq: { value: dashFreq },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          void main() {
            vUv = uv;
            vNormalView = normalize(normalMatrix * normal);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uTime;
          uniform float uOpacity;
          uniform float uFlowSpeed;
          uniform float uDashFreq;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          void main() {
            float endFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
            float phase = fract(vUv.x * uDashFreq - uTime * uFlowSpeed);
            float pulse = smoothstep(0.0, 0.15, phase) * (1.0 - smoothstep(0.45, 0.92, phase));
            float ndotv = abs(dot(normalize(vNormalView), normalize(vViewPos)));
            float core = pow(ndotv, 0.65);
            vec3 brightCol = mix(uColor, vec3(1.0), 0.35 * pulse + 0.25 * core);
            float alpha = uOpacity * endFade * (0.42 + 0.58 * pulse) * (0.62 + 0.38 * core);
            gl_FragColor = vec4(brightCol, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });

    // Sleek converging trajectory arc 1 (Primary Object path - animated electric cyan ribbon)
    const primaryCurve = new THREE.CatmullRomCurve3(geom.primaryArcPts);
    const primaryTubeGeo = new THREE.TubeGeometry(primaryCurve, 72, 0.028, 10, false);
    const primaryTubeMat = createTrajectoryRibbonMat(0x22d3ee, 0.92, 0.42, 6.0);
    const primaryArc = new THREE.Mesh(primaryTubeGeo, primaryTubeMat);
    group.add(primaryArc);
    disposables.push(primaryTubeGeo, primaryTubeMat);

    // Outer translucent glow sheath for Primary trajectory
    const primaryGlowGeo = new THREE.TubeGeometry(primaryCurve, 56, 0.062, 8, false);
    const primaryGlowMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(primaryGlowGeo, primaryGlowMat));
    disposables.push(primaryGlowGeo, primaryGlowMat);

    // Sleek converging trajectory arc 2 (Secondary Object path - animated risk telemetry ribbon)
    const secondaryCurve = new THREE.CatmullRomCurve3(geom.secondaryArcPts);
    const secondaryTubeGeo = new THREE.TubeGeometry(
      secondaryCurve,
      72,
      0.028,
      10,
      false
    );
    const secondaryTubeMat = createTrajectoryRibbonMat(riskColor, 0.92, 0.46, 6.0);
    const secondaryArc = new THREE.Mesh(secondaryTubeGeo, secondaryTubeMat);
    group.add(secondaryArc);
    disposables.push(secondaryTubeGeo, secondaryTubeMat);

    // Outer translucent glow sheath for Secondary trajectory
    const secondaryGlowGeo = new THREE.TubeGeometry(secondaryCurve, 56, 0.062, 8, false);
    const secondaryGlowMat = new THREE.MeshBasicMaterial({
      color: riskColor,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(secondaryGlowGeo, secondaryGlowMat));
    disposables.push(secondaryGlowGeo, secondaryGlowMat);

    // Precision TCA node spheres + perpendicular end-cap rings directly on each trajectory
    const tcaNodeGeo = new THREE.SphereGeometry(0.056, 12, 12);
    const tcaCapGeo = new THREE.TorusGeometry(0.082, 0.009, 6, 20);
    const tcaPrimaryMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const tcaSecondaryMat = new THREE.MeshBasicMaterial({ color: riskColor });

    const tcaNodeA = new THREE.Mesh(tcaNodeGeo, tcaPrimaryMat);
    tcaNodeA.position.copy(geom.primaryTcaPoint);
    const tcaCapA = new THREE.Mesh(tcaCapGeo, tcaPrimaryMat);
    tcaCapA.position.copy(geom.primaryTcaPoint);

    const tcaNodeB = new THREE.Mesh(tcaNodeGeo, tcaSecondaryMat);
    tcaNodeB.position.copy(geom.secondaryTcaPoint);
    const tcaCapB = new THREE.Mesh(tcaCapGeo, tcaSecondaryMat);
    tcaCapB.position.copy(geom.secondaryTcaPoint);

    const capQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      geom.missDir.clone().normalize()
    );
    tcaCapA.quaternion.copy(capQuat);
    tcaCapB.quaternion.copy(capQuat);

    group.add(tcaNodeA, tcaCapA, tcaNodeB, tcaCapB);
    disposables.push(tcaNodeGeo, tcaCapGeo, tcaPrimaryMat, tcaSecondaryMat);

    // High-contrast 3D Separation Caliper Bridge spanning the non-colliding gap
    let missBridge: THREE.Mesh | null = null;
    if (!isDirectCollision) {
      const bridgeGeo = new THREE.CylinderGeometry(0.011, 0.011, gapDist, 8);
      const bridgeMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.92,
      });
      missBridge = new THREE.Mesh(bridgeGeo, bridgeMat);
      missBridge.position.copy(geom.gapMidpoint);
      const bridgeQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        geom.secondaryTcaPoint.clone().sub(geom.primaryTcaPoint).normalize()
      );
      missBridge.quaternion.copy(bridgeQuat);
      group.add(missBridge);
      disposables.push(bridgeGeo, bridgeMat);
    }

    const missGeo = new THREE.BufferGeometry().setFromPoints([
      geom.primaryTcaPoint,
      geom.secondaryTcaPoint,
    ]);
    const missMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    const missLine = new THREE.Line(missGeo, missMat);
    group.add(missLine);
    disposables.push(missGeo, missMat);

    // Raycast hit proxy
    const hitProxy = new THREE.Mesh(conjHitGeo, hitProxyMat);
    hitProxy.position.copy(geom.gapMidpoint);
    hitProxy.userData = {
      selectType: 'conjunction',
      id: event.id,
      label: event.title,
      sublabel: `${event.riskLevel} · Miss ${event.missDistanceKm.toFixed(2)} km (Non-Impact)`,
    } satisfies SelectableUserData;
    group.add(hitProxy);
    clickables.push(hitProxy);

    scene.add(group);
    conjunctionHandles.set(event.id, {
      event,
      group,
      centerPoint: geom.gapMidpoint,
      radialNormal: geom.radialNormal,
      primaryTcaPoint: geom.primaryTcaPoint,
      secondaryTcaPoint: geom.secondaryTcaPoint,
      primaryArcPts: geom.primaryArcPts,
      secondaryArcPts: geom.secondaryArcPts,
      tcaIndex: geom.tcaIndex,
      coreMarker,
      uncertaintyMesh,
      riskCone,
      primaryArc,
      secondaryArc,
      missLine,
      missBridge,
      hitProxy,
    });
  }

  // Simulated Maneuver Overlay Group (dynamically rebuilt per AI prediction)
  const simGroup = new THREE.Group();
  scene.add(simGroup);
  const simDisposables: Array<{ dispose: () => void }> = [];
  let activeSimEventId: string | null = null;
  let activeSimTarget: 'primary' | 'secondary' | null = null;

  const clearSimulatedManeuver = () => {
    while (simGroup.children.length > 0) {
      simGroup.remove(simGroup.children[0]);
    }
    while (simDisposables.length > 0) {
      simDisposables.pop()?.dispose();
    }
    activeSimEventId = null;
    activeSimTarget = null;
  };

  const setSimulatedManeuver: OrbitalSceneRig['setSimulatedManeuver'] = (
    simulation
  ) => {
    clearSimulatedManeuver();
    if (!simulation) return;

    const { input, result } = simulation;
    const handle = conjunctionHandles.get(input.eventId);
    if (!handle) return;

    activeSimEventId = input.eventId;
    activeSimTarget = input.targetObject;

    const isPrimary = input.targetObject === 'primary';
    const baseArcPts = isPrimary ? handle.primaryArcPts : handle.secondaryArcPts;
    const baseTcaPt = isPrimary
      ? handle.primaryTcaPoint
      : handle.secondaryTcaPoint;
    const otherTcaPt = isPrimary
      ? handle.secondaryTcaPoint
      : handle.primaryTcaPoint;

    if (baseArcPts.length < 5) return;

    const simColor = getRiskColorHex(result.newRiskLevel);
    const tcaIdx = Math.min(baseArcPts.length - 2, handle.tcaIndex);
    const burnIdx = Math.max(2, Math.round(baseArcPts.length * 0.16));

    const radialDir = baseTcaPt.clone().normalize();
    const aheadPt = baseArcPts[Math.min(baseArcPts.length - 1, tcaIdx + 1)];
    const behindPt = baseArcPts[Math.max(0, tcaIdx - 1)];
    const alongDir = aheadPt.clone().sub(behindPt).normalize();
    const crossDir = new THREE.Vector3()
      .crossVectors(alongDir, radialDir)
      .normalize();

    // Convert AI predicted shifts (km) into visually legible orbital deflection units
    const vecShift = new THREE.Vector3()
      .addScaledVector(alongDir, result.phaseShiftKm)
      .addScaledVector(radialDir, result.radialShiftKm * 2.2)
      .addScaledVector(crossDir, result.crossTrackShiftKm * 2.0);

    if (vecShift.lengthSq() < 1e-4) {
      vecShift.copy(baseTcaPt).sub(otherTcaPt).normalize();
    } else {
      vecShift.normalize();
    }

    const baseMissDistScene = baseTcaPt.distanceTo(otherTcaPt);
    const deltaMissRatio =
      result.predictedMissDistanceKm / Math.max(0.15, handle.event.missDistanceKm);
    const desiredSceneMiss = THREE.MathUtils.clamp(
      baseMissDistScene * Math.pow(deltaMissRatio, 0.55) +
        Math.min(1.35, Math.abs(result.missDistanceDeltaKm) * 0.12),
      0.32,
      2.45
    );

    // Ensure deflection clearly separates away from otherTcaPt when miss distance increases
    const awayFromOther = baseTcaPt.clone().sub(otherTcaPt);
    if (awayFromOther.lengthSq() > 1e-5) {
      awayFromOther.normalize();
      if (
        result.predictedMissDistanceKm >= handle.event.missDistanceKm &&
        vecShift.dot(awayFromOther) < 0.25
      ) {
        vecShift.lerp(awayFromOther, 0.65).normalize();
      }
    }

    const deflectionMag = Math.max(
      0.28,
      Math.min(2.15, Math.abs(desiredSceneMiss - baseMissDistScene) + 0.34)
    );
    const deflectionOffset = vecShift.multiplyScalar(deflectionMag);

    const deflectedPts: THREE.Vector3[] = [];
    for (let i = 0; i < baseArcPts.length; i++) {
      const pt = baseArcPts[i].clone();
      if (i > burnIdx) {
        const u = (i - burnIdx) / Math.max(1, tcaIdx - burnIdx);
        // Smooth quadratic ramp to TCA, continuing smoothly post-TCA
        const envelope =
          u <= 1
            ? u * u * (2 - u * 0.85)
            : 1.15 + (u - 1) * 0.42;
        pt.addScaledVector(deflectionOffset, envelope);
      }
      deflectedPts.push(pt);
    }

    const adjustedTcaPt = deflectedPts[tcaIdx].clone();
    const burnIgnitionPt = baseArcPts[burnIdx].clone();

    // 1. Deflected post-burn trajectory tube + outer additive glow sheath
    const simCurve = new THREE.CatmullRomCurve3(deflectedPts);
    const simTubeGeo = new THREE.TubeGeometry(simCurve, 72, 0.03, 10, false);
    const simTubeMat = new THREE.MeshBasicMaterial({
      color: simColor,
      transparent: true,
      opacity: 0.96,
    });
    const simArcMesh = new THREE.Mesh(simTubeGeo, simTubeMat);
    simGroup.add(simArcMesh);
    simDisposables.push(simTubeGeo, simTubeMat);

    const simGlowGeo = new THREE.TubeGeometry(simCurve, 56, 0.068, 8, false);
    const simGlowMat = new THREE.MeshBasicMaterial({
      color: simColor,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    simGroup.add(new THREE.Mesh(simGlowGeo, simGlowMat));
    simDisposables.push(simGlowGeo, simGlowMat);

    // 2. Burn ignition pulse marker (cyan ring/diamond at maneuver initiation)
    const burnGeo = new THREE.OctahedronGeometry(0.11, 0);
    const burnMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const burnMarker = new THREE.Mesh(burnGeo, burnMat);
    burnMarker.position.copy(burnIgnitionPt);
    simGroup.add(burnMarker);
    simDisposables.push(burnGeo, burnMat);

    // 3. Adjusted TCA node marker
    const adjNodeGeo = new THREE.SphereGeometry(0.12, 14, 14);
    const adjNodeMat = new THREE.MeshStandardMaterial({
      color: simColor,
      emissive: simColor,
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.2,
    });
    const adjNodeMesh = new THREE.Mesh(adjNodeGeo, adjNodeMat);
    adjNodeMesh.position.copy(adjustedTcaPt);
    simGroup.add(adjNodeMesh);
    simDisposables.push(adjNodeGeo, adjNodeMat);

    // 4. Adjusted miss-distance vector line (dashed emerald/status line)
    const adjMissGeo = new THREE.BufferGeometry().setFromPoints([
      adjustedTcaPt,
      otherTcaPt,
    ]);
    const adjMissMat = new THREE.LineDashedMaterial({
      color: simColor,
      dashSize: 0.14,
      gapSize: 0.08,
      transparent: true,
      opacity: 0.95,
    });
    const adjMissLine = new THREE.Line(adjMissGeo, adjMissMat);
    adjMissLine.computeLineDistances();
    simGroup.add(adjMissLine);
    simDisposables.push(adjMissGeo, adjMissMat);
  };

  // Reusable math scratch objects (zero GC in loop)
  const _pos = new THREE.Vector3();
  const _trailPt = new THREE.Vector3();
  const _ahead = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _matLook = new THREE.Matrix4();
  const _simDate = new Date();
  const _trailDate = new Date();
  const _aheadDate = new Date();
  let lastVisualAnimSec = 0;

  const setEphemeris: OrbitalSceneRig['setEphemeris'] = (ephem) => {
    activeEphemeris = ephem;
  };

  const updatePropagation: OrbitalSceneRig['updatePropagation'] = (
    simTimeMs,
    deltaSec,
    isPlaying
  ) => {
    _simDate.setTime(simTimeMs);
    const gmstRad = getGmstRadians(_simDate);

    // 1. Real-time Sun Vector & Day/Night Terminator synced to NASA/JPL Horizons DE441
    getSunDirectionThree(_simDate, activeEphemeris, sunDir);
    sunSprite.position.copy(sunDir).multiplyScalar(118);

    // 2. Real-time Earth Rotation synced to Greenwich Mean Sidereal Time (GMST)
    const simElapsedSec = (simTimeMs - REAL_EPOCH_MS) / 1000;
    earthMesh.rotation.y = gmstRad;
    cloudsMesh.rotation.y = gmstRad + simElapsedSec * 0.0000018;
    cloudShadowMesh.rotation.y = cloudsMesh.rotation.y - 0.006;

    // 2b. Real-time Lunar Orbit (27.32-day sidereal period, tidally locked to Earth)
    const moonSiderealRadS = (Math.PI * 2) / (27.32166 * 86400);
    const moonPhase = 0.65 + simElapsedSec * moonSiderealRadS;
    getOrbitPosition(
      MOON_ORBIT_RADIUS,
      MOON_INCLINATION_DEG,
      18,
      moonPhase,
      0.055,
      moonMesh.position
    );
    moonMesh.lookAt(0, 0, 0);

    // 3. Instanced Debris Cloud along real Keplerian orbits synced to UTC simTimeMs
    for (let i = 0; i < cloudCount; i++) {
      const phase = cloudPhases[i] + simElapsedSec * cloudSpeeds[i];
      getOrbitPosition(
        cloudRadii[i],
        cloudIncs[i],
        cloudRaans[i],
        phase,
        0.005,
        _pos
      );
      dummy.position.copy(_pos);
      const s = cloudScales[i];
      dummy.scale.set(s * 1.2, s * 0.75, s);
      dummy.rotation.set(
        simElapsedSec * 0.12 + i * 0.4,
        simElapsedSec * 0.18 + i * 0.7,
        i * 0.2
      );
      dummy.updateMatrix();
      debrisCloudInstanced.setMatrixAt(i, dummy.matrix);
    }
    debrisCloudInstanced.instanceMatrix.needsUpdate = true;

    if (isPlaying) {
      lastVisualAnimSec += deltaSec;
    }

    // 4. Real-time SGP4 / Keplerian Propagation for all Cataloged Spacecraft & Debris
    objectHandles.forEach((handle) => {
      handle.telemetry = propagateObjectRealTime(
        handle.data,
        handle.satrec,
        _simDate,
        gmstRad,
        _pos
      );
      handle.group.position.copy(_pos);

      // Trailing orbital wake behind current real-time trajectory
      for (let s = 0; s <= TRAIL_SEGMENTS; s++) {
        _trailDate.setTime(simTimeMs - s * handle.trailStepMs);
        propagateObjectRealTime(
          handle.data,
          handle.satrec,
          _trailDate,
          gmstRad,
          _trailPt
        );
        handle.trailPositions[s * 3] = _trailPt.x;
        handle.trailPositions[s * 3 + 1] = _trailPt.y;
        handle.trailPositions[s * 3 + 2] = _trailPt.z;
      }
      handle.trailLine.geometry.attributes.position.needsUpdate = true;

      if (handle.data.kind === 'satellite') {
        _aheadDate.setTime(simTimeMs + 15_000);
        propagateObjectRealTime(
          handle.data,
          handle.satrec,
          _aheadDate,
          gmstRad,
          _ahead
        );
        _up.copy(_pos).normalize();
        _matLook.lookAt(_pos, _ahead, _up);
        handle.group.quaternion.setFromRotationMatrix(_matLook);
      } else {
        handle.group.rotation.x = simElapsedSec * 0.35 + handle.basePhaseRad;
        handle.group.rotation.y = simElapsedSec * 0.48;
      }

      if (handle.highlightRing.visible) {
        handle.highlightRing.rotation.z = lastVisualAnimSec * 0.9;
      }
    });

    conjunctionHandles.forEach((handle) => {
      if (isPlaying) {
        handle.coreMarker.rotateZ(deltaSec * 0.9);
      }
      handle.uncertaintyMesh.rotation.y = -lastVisualAnimSec * 0.18;
      const pMat = handle.primaryArc.material as THREE.ShaderMaterial;
      const sMat = handle.secondaryArc.material as THREE.ShaderMaterial;
      if (pMat.uniforms?.uTime) pMat.uniforms.uTime.value = lastVisualAnimSec;
      if (sMat.uniforms?.uTime) sMat.uniforms.uTime.value = lastVisualAnimSec;
    });
  };

  const applyFilterAndSelection: OrbitalSceneRig['applyFilterAndSelection'] = ({
    visibleObjectIds,
    visibleConjunctionIds,
    selectedConjunctionId,
    selectedObjectId,
    showShells,
    showDebrisCloud,
  }) => {
    shellsGroup.visible = showShells;
    debrisCloudInstanced.visible = showDebrisCloud;

    const hasFocus = selectedConjunctionId !== null || selectedObjectId !== null;
    const focusedConj = selectedConjunctionId
      ? conjunctionHandles.get(selectedConjunctionId)
      : null;

    objectHandles.forEach((handle, id) => {
      const isVisible = visibleObjectIds.has(id);
      const isSelected =
        selectedObjectId === id ||
        focusedConj?.event.primaryObjectId === id ||
        focusedConj?.event.secondaryObjectId === id;

      handle.group.visible = isVisible || isSelected;
      handle.orbitLine.visible = isVisible || isSelected;
      handle.trailLine.visible = isVisible || isSelected;
      handle.highlightRing.visible = isSelected;

      const lineMat = handle.orbitLine.material as THREE.LineBasicMaterial;
      const trailMat = handle.trailLine.material as THREE.LineBasicMaterial;
      if (isSelected) {
        lineMat.opacity = 0.65;
        trailMat.opacity = 0.95;
        handle.group.scale.setScalar(
          handle.data.kind === 'satellite' ? 1.52 : 1.62
        );
      } else {
        lineMat.opacity = hasFocus
          ? 0.05
          : handle.data.kind === 'satellite'
            ? 0.14
            : 0.09;
        trailMat.opacity = hasFocus ? 0.28 : 0.72;
        handle.group.scale.setScalar(
          handle.data.kind === 'satellite' ? 1.18 : 1.26
        );
      }
    });

    conjunctionHandles.forEach((handle, id) => {
      const isVisible = visibleConjunctionIds.has(id);
      const isSelected = selectedConjunctionId === id;

      handle.group.visible = isVisible || isSelected;
      handle.hitProxy.visible = handle.group.visible;

      const uncMat = handle.uncertaintyMesh.material as THREE.MeshBasicMaterial;
      const coneMat = handle.riskCone.material as THREE.MeshBasicMaterial;
      const arc1Mat = handle.primaryArc.material as THREE.ShaderMaterial;
      const arc2Mat = handle.secondaryArc.material as THREE.ShaderMaterial;
      const missMat = handle.missLine.material as THREE.LineBasicMaterial;
      const bridgeMat = handle.missBridge
        ? (handle.missBridge.material as THREE.MeshBasicMaterial)
        : null;

      if (isSelected) {
        const hasSimOnThis = activeSimEventId === id;
        handle.coreMarker.scale.setScalar(1.22);
        uncMat.opacity = hasSimOnThis ? 0.18 : 0.28;
        coneMat.opacity = hasSimOnThis ? 0.16 : 0.28;
        if (arc1Mat.uniforms?.uOpacity) {
          arc1Mat.uniforms.uOpacity.value =
            hasSimOnThis && activeSimTarget === 'primary' ? 0.34 : 0.98;
        }
        if (arc2Mat.uniforms?.uOpacity) {
          arc2Mat.uniforms.uOpacity.value =
            hasSimOnThis && activeSimTarget === 'secondary' ? 0.34 : 0.98;
        }
        missMat.opacity = hasSimOnThis ? 0.4 : 1.0;
        if (bridgeMat) bridgeMat.opacity = hasSimOnThis ? 0.35 : 0.95;
      } else {
        handle.coreMarker.scale.setScalar(1.0);
        const dimFactor = hasFocus ? 0.35 : 1.0;
        uncMat.opacity =
          (handle.event.riskLevel === 'Uncertain' ? 0.22 : 0.13) * dimFactor;
        coneMat.opacity = 0.14 * dimFactor;
        if (arc1Mat.uniforms?.uOpacity) {
          arc1Mat.uniforms.uOpacity.value = 0.65 * dimFactor;
        }
        if (arc2Mat.uniforms?.uOpacity) {
          arc2Mat.uniforms.uOpacity.value = 0.65 * dimFactor;
        }
        missMat.opacity = 0.72 * dimFactor;
        if (bridgeMat) bridgeMat.opacity = 0.68 * dimFactor;
      }
    });
  };

  const updateSatelliteTiles: OrbitalSceneRig['updateSatelliteTiles'] = (
    cameraWorldPos,
    enabled
  ) => {
    const { status, tileFadeFactor } = tileOverlay.update(
      cameraWorldPos,
      earthMesh,
      sunDir,
      enabled,
      EARTH_RADIUS
    );
    // Gently clear clouds & cloud shadows as user zooms into high-res satellite imagery
    const clearFactor = enabled ? tileFadeFactor : 0;
    const altAboveSurface = cameraWorldPos.length() - EARTH_RADIUS;
    const deepZoomClear = THREE.MathUtils.clamp(
      (7.5 - altAboveSurface) / 5.0,
      0,
      1
    );
    const cloudFade = 1 - Math.max(clearFactor * 0.72, deepZoomClear * 0.92);
    cloudMat.opacity = 0.94 * cloudFade;
    cloudShadowMat.opacity = 0.32 * cloudFade;
    return status;
  };

  const dispose = () => {
    clearSimulatedManeuver();
    tileOverlay.dispose();
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    earthMesh,
    cloudsMesh,
    shellsGroup,
    debrisCloudInstanced,
    sunDir,
    objectHandles,
    conjunctionHandles,
    sectorCenters,
    clickables,
    setEphemeris,
    updatePropagation,
    applyFilterAndSelection,
    setSimulatedManeuver,
    updateSatelliteTiles,
    dispose,
  };
}
