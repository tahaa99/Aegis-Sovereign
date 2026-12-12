import * as THREE from 'three';
import * as satellite from 'satellite.js';
import {
  ConjunctionEvent,
  EarthEphemeris,
  OrbitalObject,
} from '../types/orbital';

export const EARTH_RADIUS = 10;
export const EARTH_RADIUS_KM = 6371.0;
export const MU_KM3_S2 = 398600.4418;
const FALLBACK_EPOCH_MS = Date.UTC(2026, 11, 11, 0, 0, 0);

/**
 * Calibrated non-linear altitude mapping (km -> scene units above Earth center).
 * Keeps LEO (400-1400 km), MEO (20,000 km), and GEO (35,786 km) clearly
 * distinguishable and inspectable in a single 3D viewport without clipping.
 */
export function altitudeKmToSceneRadius(altitudeKm: number): number {
  if (altitudeKm <= 2000) {
    // Map 350..2000 km -> 11.45..15.30 units
    const t = Math.max(0, (altitudeKm - 350) / (2000 - 350));
    return EARTH_RADIUS + 1.45 + Math.pow(t, 0.85) * 3.85;
  }
  if (altitudeKm <= 24000) {
    // Map 2000..24000 km -> 15.30..21.80 units
    const t = (altitudeKm - 2000) / (24000 - 2000);
    return EARTH_RADIUS + 5.3 + Math.sqrt(t) * 6.5;
  }
  // Map 24000..36000 km -> 21.80..26.0 units
  const t = Math.min(1.2, (altitudeKm - 24000) / (36000 - 24000));
  return EARTH_RADIUS + 11.8 + t * 4.2;
}

const _rotQuat = new THREE.Quaternion();
const _euler = new THREE.Euler();

/**
 * Computes Greenwich Mean Sidereal Time (GMST) in radians for a UTC Date.
 * In our Three.js ECI frame (+Y = North Pole, +X = Vernal Equinox, -Z = 6h RA),
 * setting earthMesh.rotation.y = getGmstRadians(date) places every continent
 * at its exact real-world astronomical longitude.
 */
export function getGmstRadians(date: Date): number {
  return satellite.gstime(date);
}

/**
 * Returns the normalized Three.js ECI Sun direction vector at `date`,
 * anchored to NASA/JPL Horizons DE441 state vectors when available and
 * falling back seamlessly to astronomical solar ephemeris.
 */
export function getSunDirectionThree(
  date: Date,
  ephemeris?: EarthEphemeris | null,
  target = new THREE.Vector3()
): THREE.Vector3 {
  if (ephemeris) {
    const dtSec = (date.getTime() - ephemeris.timestampMs) / 1000;
    if (Math.abs(dtSec) <= 3 * 86400) {
      const sx = ephemeris.sunEciKm[0] + ephemeris.sunVelKmS[0] * dtSec;
      const sy = ephemeris.sunEciKm[1] + ephemeris.sunVelKmS[1] * dtSec;
      const sz = ephemeris.sunEciKm[2] + ephemeris.sunVelKmS[2] * dtSec;
      // Map ECI (X, Y, Z) -> Three.js (X, Z, -Y)
      target.set(sx, sz, -sy);
      if (target.lengthSq() > 0) {
        return target.normalize();
      }
    }
  }

  const sun = satellite.sunPos(satellite.jday(date));
  return target.set(sun.rsun.x, sun.rsun.z, -sun.rsun.y).normalize();
}

export interface LiveSolarTelemetry {
  gmstRad: number;
  gmstDeg: number;
  subsolarLatDeg: number;
  subsolarLonDeg: number;
  sunRaDeg: number;
  sunDecDeg: number;
}

export function getSolarTelemetry(
  date: Date,
  sunDirThree: THREE.Vector3
): LiveSolarTelemetry {
  const gmstRad = satellite.gstime(date);
  const gmstDeg =
    (((THREE.MathUtils.radToDeg(gmstRad) % 360) + 360) % 360);

  // Inverse of Three.js (X, Z, -Y) -> ECI (X = tx, Y = -tz, Z = ty)
  const decRad = Math.asin(THREE.MathUtils.clamp(sunDirThree.y, -1, 1));
  const raRad =
    ((Math.atan2(-sunDirThree.z, sunDirThree.x) % (2 * Math.PI)) +
      2 * Math.PI) %
    (2 * Math.PI);

  let lonRad = raRad - gmstRad;
  lonRad =
    (((lonRad + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) -
    Math.PI;

  return {
    gmstRad,
    gmstDeg,
    subsolarLatDeg: THREE.MathUtils.radToDeg(decRad),
    subsolarLonDeg: THREE.MathUtils.radToDeg(lonRad),
    sunRaDeg: THREE.MathUtils.radToDeg(raRad),
    sunDecDeg: THREE.MathUtils.radToDeg(decRad),
  };
}

export function createSatRec(obj: OrbitalObject): satellite.SatRec | null {
  if (!obj.omm) return null;
  try {
    return satellite.json2satrec({
      ...obj.omm,
      EPHEMERIS_TYPE: 0 as const,
      CLASSIFICATION_TYPE:
        obj.omm.CLASSIFICATION_TYPE === 'C' ? ('C' as const) : ('U' as const),
      ELEMENT_SET_NO: obj.omm.ELEMENT_SET_NO ?? 999,
      REV_AT_EPOCH: obj.omm.REV_AT_EPOCH ?? 0,
      BSTAR: obj.omm.BSTAR ?? 0,
      MEAN_MOTION_DOT: obj.omm.MEAN_MOTION_DOT ?? 0,
      MEAN_MOTION_DDOT: obj.omm.MEAN_MOTION_DDOT ?? 0,
    });
  } catch {
    return null;
  }
}

export interface LiveObjectTelemetry {
  altKm: number;
  latDeg: number;
  lonDeg: number;
  speedKmS: number;
}

/**
 * Propagates an OrbitalObject to exact UTC `date` using NASA/NORAD SGP4 when OMM
 * data is available, or real Keplerian mean motion fallback otherwise.
 */
export function propagateObjectRealTime(
  obj: OrbitalObject,
  satrec: satellite.SatRec | null,
  date: Date,
  gmstRad: number,
  outPos: THREE.Vector3
): LiveObjectTelemetry {
  if (satrec) {
    try {
      const pv = satellite.propagate(satrec, date);
      if (pv && pv.position && typeof pv.position !== 'boolean') {
        const p = pv.position;
        const distKm = Math.hypot(p.x, p.y, p.z);
        if (distKm > EARTH_RADIUS_KM * 0.5) {
          const altKm = Math.max(150, distKm - EARTH_RADIUS_KM);
          const rScene = altitudeKmToSceneRadius(altKm);
          const scale = rScene / distKm;
          // ECI (x, y, z) -> Three.js (x, z, -y)
          outPos.set(p.x * scale, p.z * scale, -p.y * scale);

          const geo = satellite.eciToGeodetic(p, gmstRad);
          const speedKmS =
            pv.velocity && typeof pv.velocity !== 'boolean'
              ? Math.hypot(pv.velocity.x, pv.velocity.y, pv.velocity.z)
              : obj.velocityKmS;

          return {
            altKm,
            latDeg: satellite.degreesLat(geo.latitude),
            lonDeg: satellite.degreesLong(geo.longitude),
            speedKmS,
          };
        }
      }
    } catch {
      // Fall through to Keplerian propagation
    }
  }

  // Keplerian real-time propagation fallback
  const rKm = EARTH_RADIUS_KM + obj.altitudeKm;
  const meanMotionRadS = Math.sqrt(MU_KM3_S2 / (rKm * rKm * rKm));
  const parsedEpoch = obj.epochUtc ? Date.parse(obj.epochUtc) : FALLBACK_EPOCH_MS;
  const epochMs = Number.isFinite(parsedEpoch) ? parsedEpoch : FALLBACK_EPOCH_MS;
  const dtSec = (date.getTime() - epochMs) / 1000;
  const phaseRad =
    THREE.MathUtils.degToRad(obj.initialPhaseDeg) + meanMotionRadS * dtSec;
  const radius = altitudeKmToSceneRadius(obj.altitudeKm);

  getOrbitPosition(
    radius,
    obj.inclinationDeg,
    obj.raanDeg,
    phaseRad,
    obj.eccentricity,
    outPos
  );

  // Convert Three.js ECI unit vector back to geocentric lat/lon via GMST
  const len = outPos.length() || 1;
  const nx = outPos.x / len;
  const ny = outPos.y / len;
  const nz = outPos.z / len;
  const c = Math.cos(-gmstRad);
  const s = Math.sin(-gmstRad);
  const xf = nx * c + nz * s;
  const zf = -nx * s + nz * c;
  const latDeg = THREE.MathUtils.radToDeg(
    Math.asin(THREE.MathUtils.clamp(ny, -1, 1))
  );
  const lonDeg = THREE.MathUtils.radToDeg(Math.atan2(-zf, xf));

  return {
    altKm: obj.altitudeKm,
    latDeg,
    lonDeg,
    speedKmS: obj.velocityKmS,
  };
}

/**
 * Computes a 3D orbital point given radius, inclination (deg), RAAN (deg),
 * true anomaly / phase (rad), and eccentricity.
 * Uses Three.js right-handed coordinates where +Y is North Pole.
 */
export function getOrbitPosition(
  radius: number,
  inclinationDeg: number,
  raanDeg: number,
  phaseRad: number,
  eccentricity = 0,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const r =
    eccentricity > 0
      ? (radius * (1 - eccentricity * eccentricity)) /
        (1 + eccentricity * Math.cos(phaseRad))
      : radius;

  // Local orbital plane lies in XZ before inclination/RAAN rotation
  const localX = r * Math.cos(phaseRad);
  const localZ = -r * Math.sin(phaseRad);

  target.set(localX, 0, localZ);

  const incRad = THREE.MathUtils.degToRad(inclinationDeg);
  const raanRad = THREE.MathUtils.degToRad(raanDeg);

  // Rotate around X by inclination, then around Y by RAAN
  _euler.set(incRad, raanRad, 0, 'YXZ');
  _rotQuat.setFromEuler(_euler);
  target.applyQuaternion(_rotQuat);

  return target;
}

/**
 * Generates an array of Vector3 points forming a closed orbital ring or partial arc.
 */
export function buildOrbitCurvePoints(
  radius: number,
  inclinationDeg: number,
  raanDeg: number,
  eccentricity = 0,
  startPhaseRad = 0,
  endPhaseRad = Math.PI * 2,
  segments = 96
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const phase = THREE.MathUtils.lerp(startPhaseRad, endPhaseRad, t);
    pts.push(
      getOrbitPosition(
        radius,
        inclinationDeg,
        raanDeg,
        phase,
        eccentricity,
        new THREE.Vector3()
      )
    );
  }
  return pts;
}

/**
 * Samples one full SGP4 orbital revolution around `centerDate` when OMM data
 * is available, falling back to Keplerian curve points otherwise.
 */
export function buildSgp4OrbitCurvePoints(
  obj: OrbitalObject,
  satrec: satellite.SatRec | null,
  centerDate: Date,
  segments = 120
): THREE.Vector3[] {
  if (satrec && obj.omm && obj.omm.MEAN_MOTION > 0) {
    const periodMs = (1440 / obj.omm.MEAN_MOTION) * 60_000;
    const centerMs = centerDate.getTime();
    const pts: THREE.Vector3[] = [];
    let valid = true;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments - 0.5;
      const sampleDate = new Date(centerMs + t * periodMs);
      const pv = satellite.propagate(satrec, sampleDate);
      if (!pv || !pv.position || typeof pv.position === 'boolean') {
        valid = false;
        break;
      }
      const p = pv.position;
      const distKm = Math.hypot(p.x, p.y, p.z);
      if (distKm < EARTH_RADIUS_KM * 0.5) {
        valid = false;
        break;
      }
      const rScene = altitudeKmToSceneRadius(Math.max(150, distKm - EARTH_RADIUS_KM));
      const scale = rScene / distKm;
      pts.push(new THREE.Vector3(p.x * scale, p.z * scale, -p.y * scale));
    }

    if (valid && pts.length === segments + 1) {
      return pts;
    }
  }

  return buildOrbitCurvePoints(
    altitudeKmToSceneRadius(obj.altitudeKm),
    obj.inclinationDeg,
    obj.raanDeg,
    obj.eccentricity,
    0,
    Math.PI * 2,
    segments
  );
}

/**
 * Computes the 3D closest-approach point, cleanly separated primary/secondary TCA markers,
 * and converging trajectory arc points that pass precisely through each object's TCA point
 * so non-colliding misses (even small ones) are visibly separated.
 */
export function computeConjunctionGeometry(
  event: ConjunctionEvent,
  primary?: OrbitalObject,
  secondary?: OrbitalObject
) {
  const radius = primary
    ? altitudeKmToSceneRadius(primary.altitudeKm)
    : altitudeKmToSceneRadius(event.altitudeKm);
  const secRadius = secondary
    ? altitudeKmToSceneRadius(secondary.altitudeKm)
    : radius;
  const inc1 = primary?.inclinationDeg ?? event.inclinationDeg;
  const raan1 = primary?.raanDeg ?? event.conjunctionRaanDeg;
  const ecc1 = primary?.eccentricity ?? 0;

  const phaseRad = THREE.MathUtils.degToRad(event.conjunctionPhaseDeg);

  const centerPoint = getOrbitPosition(
    radius,
    inc1,
    raan1,
    phaseRad,
    ecc1,
    new THREE.Vector3()
  );

  // Tangent direction of primary orbit at conjunction
  const nextPt = getOrbitPosition(
    radius,
    inc1,
    raan1,
    phaseRad + 0.02,
    ecc1,
    new THREE.Vector3()
  );
  const primaryTangent = nextPt.clone().sub(centerPoint).normalize();
  const radialNormal = centerPoint.clone().normalize();
  const binormal = new THREE.Vector3()
    .crossVectors(primaryTangent, radialNormal)
    .normalize();

  // Guarantee any non-zero miss distance produces an unmistakably visible gap
  // while scaling monotonically with real miss distance (km)
  const visualMissGap =
    event.missDistanceKm <= 0.001
      ? 0
      : THREE.MathUtils.clamp(
          0.32 + Math.pow(event.missDistanceKm, 0.55) * 0.44,
          0.36,
          1.52
        );

  const radialSign = secRadius >= radius ? 1 : -1;
  const missDir = new THREE.Vector3()
    .addScaledVector(radialNormal, 0.62 * radialSign)
    .addScaledVector(binormal, 0.78)
    .normalize();

  const primaryTcaPoint = centerPoint
    .clone()
    .addScaledVector(missDir, -visualMissGap * 0.5);

  const secondaryTcaPoint = centerPoint
    .clone()
    .addScaledVector(missDir, visualMissGap * 0.5);

  // 45 segments from -0.68 to +0.34 rad -> index 30 is EXACTLY angle = 0 (TCA)
  const arcSegments = 45;
  const startAngle = -0.68;
  const endAngle = 0.34;
  const tcaIndex = 30;

  const primaryArcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= arcSegments; i++) {
    const angle = THREE.MathUtils.lerp(startAngle, endAngle, i / arcSegments);
    const pt = getOrbitPosition(
      radius,
      inc1,
      raan1,
      phaseRad + angle,
      ecc1,
      new THREE.Vector3()
    );
    const bell = Math.exp(-Math.pow(angle / 0.34, 2));
    pt.addScaledVector(missDir, -visualMissGap * 0.5 * bell);
    primaryArcPts.push(pt);
  }

  // Secondary orbit crosses at approachAngleDeg around radial axis while passing strictly through secondaryTcaPoint
  const approachRad = THREE.MathUtils.degToRad(event.approachAngleDeg);
  const secondaryTangent = primaryTangent
    .clone()
    .applyAxisAngle(radialNormal, approachRad)
    .normalize();

  const secTcaRadius = secondaryTcaPoint.length();
  const uAxis = secondaryTcaPoint.clone().normalize();
  const secOrbitNormal = new THREE.Vector3()
    .crossVectors(uAxis, secondaryTangent)
    .normalize();
  const vAxis = new THREE.Vector3()
    .crossVectors(secOrbitNormal, uAxis)
    .normalize();

  const secondaryArcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= arcSegments; i++) {
    const angle = THREE.MathUtils.lerp(startAngle, endAngle, i / arcSegments);
    const bell = Math.exp(-Math.pow(angle / 0.34, 2));
    const sampleR = THREE.MathUtils.lerp(secRadius, secTcaRadius, bell);
    const pt = new THREE.Vector3()
      .addScaledVector(uAxis, Math.cos(angle) * sampleR)
      .addScaledVector(vAxis, Math.sin(angle) * sampleR);
    secondaryArcPts.push(pt);
  }

  const gapMidpoint = primaryTcaPoint
    .clone()
    .add(secondaryTcaPoint)
    .multiplyScalar(0.5);

  return {
    centerPoint,
    gapMidpoint,
    primaryTcaPoint,
    secondaryTcaPoint,
    primaryArcPts,
    secondaryArcPts,
    tcaIndex,
    missDir,
    radialNormal,
    approachDir: secondaryTangent,
  };
}

export function formatTcaCountdown(minutes: number): string {
  const rounded = Math.round(minutes);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? '+' : '-';
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `T${sign}${m}m`;
  return `T${sign}${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

const PKT_OFFSET_MS = 5 * 3_600_000;

export interface DualTimezoneClock {
  utcDate: string;
  utcClock: string;
  utcTimeShort: string;
  pktDate: string;
  pktClock: string;
  pktTimeShort: string;
}

/**
 * Formats an astronomical UTC Date into both UTC and Pakistan Standard Time (PKT, UTC+5).
 */
export function formatUtcAndPakistanTime(date: Date): DualTimezoneClock {
  const utcIso = date.toISOString();
  const pktIso = new Date(date.getTime() + PKT_OFFSET_MS).toISOString();
  return {
    utcDate: utcIso.slice(0, 10),
    utcClock: utcIso.slice(11, 19),
    utcTimeShort: utcIso.slice(11, 16),
    pktDate: pktIso.slice(0, 10),
    pktClock: pktIso.slice(11, 19),
    pktTimeShort: pktIso.slice(11, 16),
  };
}

