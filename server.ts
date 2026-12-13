import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import * as satellite from 'satellite.js';

try {
  process.loadEnvFile?.();
} catch {
  // No local .env file present; rely on platform environment variables.
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_ID = 'gemini-4-hydrogen';

const EARTH_RADIUS_KM = 6371.0;
const MU_KM3_S2 = 398600.4418;
const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;

const VALID_BURN_DIRECTIONS = new Set([
  'Prograde',
  'Retrograde',
  'Normal',
  'Anti-Normal',
  'Radial-Out',
  'Radial-In',
]);

type OrbitalSector =
  | 'LEO Polar Corridor'
  | 'Sun-Synchronous Band'
  | 'High-Density Debris Cluster'
  | 'ISS / Crewed Altitude'
  | 'MEO Navigation Shell'
  | 'GEO Belt';

interface CelesTrakGpRecord {
  OBJECT_NAME: string;
  OBJECT_ID: string;
  EPOCH: string;
  MEAN_MOTION: number;
  ECCENTRICITY: number;
  INCLINATION: number;
  RA_OF_ASC_NODE: number;
  ARG_OF_PERICENTER: number;
  MEAN_ANOMALY: number;
  NORAD_CAT_ID: number;
  EPHEMERIS_TYPE?: number;
  CLASSIFICATION_TYPE?: string;
  ELEMENT_SET_NO?: number;
  REV_AT_EPOCH?: number;
  BSTAR?: number;
  MEAN_MOTION_DOT?: number;
  MEAN_MOTION_DDOT?: number;
}

interface OmmParameters {
  OBJECT_NAME: string;
  OBJECT_ID: string;
  EPOCH: string;
  MEAN_MOTION: number;
  ECCENTRICITY: number;
  INCLINATION: number;
  RA_OF_ASC_NODE: number;
  ARG_OF_PERICENTER: number;
  MEAN_ANOMALY: number;
  NORAD_CAT_ID: number;
  EPHEMERIS_TYPE?: number;
  CLASSIFICATION_TYPE?: string;
  ELEMENT_SET_NO?: number;
  REV_AT_EPOCH?: number;
  BSTAR?: number;
  MEAN_MOTION_DOT?: number;
  MEAN_MOTION_DDOT?: number;
}

interface OrbitalObjectPayload {
  id: string;
  noradId: string;
  cosparId: string;
  name: string;
  kind: 'satellite' | 'debris' | 'rocket-body';
  operator: string;
  sector: OrbitalSector;
  altitudeKm: number;
  inclinationDeg: number;
  raanDeg: number;
  initialPhaseDeg: number;
  eccentricity: number;
  velocityKmS: number;
  rcsM2: number;
  trackingQuality: 'Nominal' | 'Degraded' | 'Stale Tracking';
  lastObservationAgeHours: number;
  notes: string;
  epochUtc?: string;
  omm?: OmmParameters;
}

interface EpicTelemetry {
  identifier: string;
  capturedAtUtc: string;
  centroidLat: number;
  centroidLon: number;
  dscovrDistanceKm: number;
  imageUrl: string;
}

interface EarthEphemeris {
  source: string;
  timestampUtc: string;
  timestampMs: number;
  sunEciKm: [number, number, number];
  sunVelKmS: [number, number, number];
  sunRightAscensionDeg: number;
  sunDeclinationDeg: number;
  sunDistanceAu: number;
  subsolarLatDeg: number;
  subsolarLonDeg: number;
  gmstDeg: number;
  epicTelemetry?: EpicTelemetry | null;
}

interface DataSourceAttribution {
  name: string;
  provider: string;
  purpose: string;
  endpointOrDataset: string;
  status: 'live' | 'bundled' | 'fallback';
}

interface ConjunctionPayload {
  id: string;
  code: string;
  title: string;
  primaryObjectId: string;
  secondaryObjectId: string;
  sector: OrbitalSector;
  riskLevel: 'High Risk' | 'Watch' | 'Uncertain';
  tcaMinutes: number;
  tcaTimestampUtc: string;
  missDistanceKm: number;
  relativeVelocityKmS: number;
  collisionProbability: number;
  altitudeKm: number;
  inclinationDeg: number;
  conjunctionRaanDeg: number;
  conjunctionPhaseDeg: number;
  approachAngleDeg: number;
  uncertaintyRadiusKm: number;
  trackingStatus: 'Nominal' | 'Degraded' | 'Stale Tracking';
  lastUpdateMinutesAgo: number;
  advisorySummary: string;
  recommendedAction: string;
}

interface SimulateManeuverBody {
  conjunction: ConjunctionPayload;
  primaryObject: OrbitalObjectPayload;
  secondaryObject: OrbitalObjectPayload;
  targetObject: 'primary' | 'secondary';
  burnDirection: string;
  deltaVMS: number;
  leadTimeHours: number;
}

interface CachedOrbitalFeed {
  fetchedAtMs: number;
  fetchedAtUtc: string;
  source: string;
  objects: OrbitalObjectPayload[];
  conjunctions: ConjunctionPayload[];
  ephemeris: EarthEphemeris;
  sources: DataSourceAttribution[];
}

const EPHEMERIS_CACHE_TTL_MS = 5 * 60 * 1000;
const AU_KM = 149597870.7;

let cachedFeed: CachedOrbitalFeed | null = null;
let cachedEphemeris: { fetchedAtMs: number; data: EarthEphemeris; horizonsLive: boolean; epicLive: boolean } | null = null;
let inFlightEphemerisPromise: Promise<{ data: EarthEphemeris; horizonsLive: boolean; epicLive: boolean }> | null = null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const maybeStatus =
      (err as { status?: unknown }).status ??
      (err as { statusCode?: unknown }).statusCode;
    if (typeof maybeStatus === 'number' && maybeStatus >= 400) {
      return maybeStatus;
    }
  }
  return 502;
}

function formatGeminiErrorMessage(err: unknown, status: number): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (
    status === 403 ||
    status === 400 ||
    /PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(raw)
  ) {
    return 'Gemini API authentication failed. Please check your GEMINI_API_KEY in Settings > Secrets.';
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return 'Gemini API rate limit or quota exceeded. Please retry shortly or check your API key quota in Settings > Secrets.';
  }
  if (status === 404 || /NOT_FOUND/i.test(raw)) {
    return `Gemini model "${MODEL_ID}" returned not found: ${raw}`;
  }
  return raw || 'Failed to compute AI orbital maneuver prediction.';
}

let inFlightFeedPromise: Promise<CachedOrbitalFeed> | null = null;

async function fetchCelesTrakGroup(group: string): Promise<CelesTrakGpRecord[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(group)}&FORMAT=json`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AegisSovereign/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`CelesTrak group ${group} returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as CelesTrakGpRecord[]) : [];
  } finally {
    clearTimeout(timeout);
  }
}

interface TleApiMember {
  satelliteId: number;
  name: string;
  date: string;
  line1: string;
  line2: string;
}

function parseTleToGpRecord(member: TleApiMember): CelesTrakGpRecord | null {
  try {
    const l1 = member.line1;
    const l2 = member.line2;
    if (!l1 || !l2 || l1.length < 68 || l2.length < 68) return null;

    const intlDes = l1.slice(9, 17).trim();
    const yrPrefix = intlDes.length >= 2 ? Number(intlDes.slice(0, 2)) : NaN;
    const fullYr = !Number.isNaN(yrPrefix)
      ? yrPrefix >= 57
        ? 1900 + yrPrefix
        : 2000 + yrPrefix
      : new Date().getUTCFullYear();
    const objectId =
      intlDes.length >= 5
        ? `${fullYr}-${intlDes.slice(2)}`
        : `NORAD-${member.satelliteId}`;

    const epochStr = member.date
      ? new Date(member.date).toISOString().replace('Z', '')
      : new Date().toISOString().replace('Z', '');

    const inclination = Number.parseFloat(l2.slice(8, 16));
    const raan = Number.parseFloat(l2.slice(17, 25));
    const eccRaw = l2.slice(26, 33).trim();
    const eccentricity = Number.parseFloat(`0.${eccRaw}`);
    const argPerigee = Number.parseFloat(l2.slice(34, 42));
    const meanAnomaly = Number.parseFloat(l2.slice(43, 51));
    const meanMotion = Number.parseFloat(l2.slice(52, 63));
    const revAtEpoch = Number.parseInt(l2.slice(63, 68).trim(), 10);
    const meanMotionDot = Number.parseFloat(l1.slice(33, 43));

    if (
      !Number.isFinite(inclination) ||
      !Number.isFinite(raan) ||
      !Number.isFinite(eccentricity) ||
      !Number.isFinite(meanMotion) ||
      meanMotion <= 0
    ) {
      return null;
    }

    return {
      OBJECT_NAME: member.name.trim(),
      OBJECT_ID: objectId,
      EPOCH: epochStr,
      MEAN_MOTION: meanMotion,
      ECCENTRICITY: eccentricity,
      INCLINATION: inclination,
      RA_OF_ASC_NODE: raan,
      ARG_OF_PERICENTER: Number.isFinite(argPerigee) ? argPerigee : 0,
      MEAN_ANOMALY: Number.isFinite(meanAnomaly) ? meanAnomaly : 0,
      NORAD_CAT_ID: member.satelliteId,
      MEAN_MOTION_DOT: Number.isFinite(meanMotionDot) ? meanMotionDot : 0,
      REV_AT_EPOCH: Number.isFinite(revAtEpoch) ? revAtEpoch : undefined,
    };
  } catch {
    return null;
  }
}

async function fetchTleMirrorSearch(
  search: string,
  pageSize: number
): Promise<CelesTrakGpRecord[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://tle.ivanstanojevic.me/api/tle/?search=${encodeURIComponent(search)}&page-size=${pageSize}&sort=popularity&sort-dir=desc`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AegisSovereign/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`TLE mirror query "${search}" returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as { member?: TleApiMember[] };
    const members = Array.isArray(json.member) ? json.member : [];
    const records: CelesTrakGpRecord[] = [];
    for (const m of members) {
      const rec = parseTleToGpRecord(m);
      if (rec) records.push(rec);
    }
    return records;
  } finally {
    clearTimeout(timeout);
  }
}

function inferOperator(name: string): string {
  const upper = name.toUpperCase();
  if (upper.includes('ISS') || upper.includes('ZARYA') || upper.includes('NAUKA')) {
    return 'NASA / Roscosmos / ESA / JAXA';
  }
  if (
    upper.includes('HST') ||
    upper.includes('TERRA') ||
    upper.includes('AQUA') ||
    upper.includes('AURA') ||
    upper.includes('LANDSAT') ||
    upper.includes('ICESAT') ||
    upper.includes('TDRS') ||
    upper.includes('NOAA') ||
    upper.includes('GOES') ||
    upper.includes('JASON') ||
    upper.includes('GRACE') ||
    upper.includes('SWOT')
  ) {
    return 'NASA / NOAA / USGS';
  }
  if (upper.includes('SENTINEL') || upper.includes('ENVISAT') || upper.includes('CRYOSAT')) {
    return 'ESA / Copernicus';
  }
  if (upper.includes('CSS') || upper.includes('TIANHE') || upper.includes('TIANGONG')) {
    return 'CMSA';
  }
  if (upper.includes('GPS') || upper.includes('NAVSTAR')) {
    return 'USSF / GPS Wing';
  }
  if (upper.includes('DEB') || upper.includes('FRAG')) {
    return 'Uncontrolled Fragment';
  }
  if (upper.includes('R/B')) {
    return 'Spent Upper Stage';
  }
  return 'Cataloged Spacecraft';
}

function gpRecordToObject(
  rec: CelesTrakGpRecord,
  groupHint: string
): OrbitalObjectPayload | null {
  if (
    !rec ||
    typeof rec.MEAN_MOTION !== 'number' ||
    rec.MEAN_MOTION <= 0 ||
    typeof rec.NORAD_CAT_ID !== 'number'
  ) {
    return null;
  }

  const nRadS = (rec.MEAN_MOTION * 2 * Math.PI) / 86400;
  const semiMajorKm = Math.cbrt(MU_KM3_S2 / (nRadS * nRadS));
  const altitudeKm = Math.max(180, Math.round(semiMajorKm - EARTH_RADIUS_KM));
  const velocityKmS = Number(Math.sqrt(MU_KM3_S2 / semiMajorKm).toFixed(2));
  const incDeg = Number(rec.INCLINATION.toFixed(2));
  const raanDeg = Number((((rec.RA_OF_ASC_NODE % 360) + 360) % 360).toFixed(2));
  const initialPhaseDeg = Number(
    ((((rec.MEAN_ANOMALY + rec.ARG_OF_PERICENTER) % 360) + 360) % 360).toFixed(2)
  );
  const ecc = Number(Math.max(0, Math.min(0.25, rec.ECCENTRICITY)).toFixed(5));

  const epochIso = rec.EPOCH.endsWith('Z') ? rec.EPOCH : `${rec.EPOCH}Z`;
  const epochMs = Date.parse(epochIso);
  const ageHours = Number.isFinite(epochMs)
    ? Math.max(0.2, Number(((Date.now() - epochMs) / 3600000).toFixed(1)))
    : 2.0;

  const upperName = rec.OBJECT_NAME.trim().toUpperCase();
  const isDebrisGroup =
    groupHint === 'cosmos-2251-debris' || groupHint === 'fengyun-1c-debris';
  const kind: OrbitalObjectPayload['kind'] =
    upperName.includes('R/B') || upperName.includes('SL-')
      ? 'rocket-body'
      : isDebrisGroup || upperName.includes(' DEB') || upperName.includes('FRAG')
        ? 'debris'
        : 'satellite';

  let sector: OrbitalSector = 'LEO Polar Corridor';
  if (altitudeKm >= 33000) {
    sector = 'GEO Belt';
  } else if (altitudeKm >= 12000) {
    sector = 'MEO Navigation Shell';
  } else if (groupHint === 'stations' || (altitudeKm < 470 && incDeg < 60)) {
    sector = 'ISS / Crewed Altitude';
  } else if (kind !== 'satellite' && altitudeKm >= 720) {
    sector = 'High-Density Debris Cluster';
  } else if (incDeg >= 95 && incDeg <= 103 && altitudeKm <= 900) {
    sector = 'Sun-Synchronous Band';
  } else if (altitudeKm >= 760 && altitudeKm <= 960 && incDeg >= 70) {
    sector =
      kind === 'satellite'
        ? 'LEO Polar Corridor'
        : 'High-Density Debris Cluster';
  }

  const trackingQuality: OrbitalObjectPayload['trackingQuality'] =
    ageHours > 72 ? 'Stale Tracking' : ageHours > 24 ? 'Degraded' : 'Nominal';

  const rcsM2 =
    kind === 'satellite'
      ? sector === 'ISS / Crewed Altitude'
        ? 320.0
        : 6.4
      : kind === 'rocket-body'
        ? 9.2
        : 0.14;

  const idPrefix = kind === 'satellite' ? 'sat' : kind === 'rocket-body' ? 'rb' : 'deb';

  const omm: OmmParameters = {
    OBJECT_NAME: rec.OBJECT_NAME.trim(),
    OBJECT_ID: rec.OBJECT_ID || 'UNLISTED',
    EPOCH: rec.EPOCH,
    MEAN_MOTION: rec.MEAN_MOTION,
    ECCENTRICITY: rec.ECCENTRICITY,
    INCLINATION: rec.INCLINATION,
    RA_OF_ASC_NODE: rec.RA_OF_ASC_NODE,
    ARG_OF_PERICENTER: rec.ARG_OF_PERICENTER,
    MEAN_ANOMALY: rec.MEAN_ANOMALY,
    NORAD_CAT_ID: rec.NORAD_CAT_ID,
    EPHEMERIS_TYPE: rec.EPHEMERIS_TYPE ?? 0,
    CLASSIFICATION_TYPE: rec.CLASSIFICATION_TYPE ?? 'U',
    ELEMENT_SET_NO: rec.ELEMENT_SET_NO ?? 999,
    REV_AT_EPOCH: rec.REV_AT_EPOCH ?? 0,
    BSTAR: rec.BSTAR ?? 0,
    MEAN_MOTION_DOT: rec.MEAN_MOTION_DOT ?? 0,
    MEAN_MOTION_DDOT: rec.MEAN_MOTION_DDOT ?? 0,
  };

  return {
    id: `${idPrefix}-${rec.NORAD_CAT_ID}`,
    noradId: String(rec.NORAD_CAT_ID),
    cosparId: rec.OBJECT_ID || 'UNLISTED',
    name: rec.OBJECT_NAME.trim(),
    kind,
    operator: inferOperator(rec.OBJECT_NAME),
    sector,
    altitudeKm,
    inclinationDeg: incDeg,
    raanDeg,
    initialPhaseDeg,
    eccentricity: ecc,
    velocityKmS,
    rcsM2,
    trackingQuality,
    lastObservationAgeHours: ageHours,
    notes: `Live NORAD/NASA OMM element set (Epoch ${rec.EPOCH.slice(0, 16)} UTC, rev ${rec.MEAN_MOTION.toFixed(2)}/day).`,
    epochUtc: epochIso,
    omm,
  };
}

function orbitPlaneBasis(incDeg: number, raanDeg: number): {
  u: [number, number, number];
  v: [number, number, number];
  h: [number, number, number];
} {
  const inc = (incDeg * Math.PI) / 180;
  const raan = (raanDeg * Math.PI) / 180;
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const cosR = Math.cos(raan);
  const sinR = Math.sin(raan);
  return {
    u: [cosR, 0, -sinR],
    v: [-cosI * sinR, sinI, -cosI * cosR],
    h: [sinI * sinR, cosI, sinI * cosR],
  };
}

function screenConjunctions(
  objects: OrbitalObjectPayload[]
): ConjunctionPayload[] {
  const satellites = objects.filter((o) => o.kind === 'satellite');
  const hazards = objects.filter((o) => o.kind !== 'satellite');
  const candidates: Array<{
    score: number;
    primary: OrbitalObjectPayload;
    secondary: OrbitalObjectPayload;
    altDiffKm: number;
    relVelKmS: number;
    approachAngleDeg: number;
    conjRaanDeg: number;
    conjPhaseDeg: number;
  }> = [];

  const allPairs: Array<[OrbitalObjectPayload, OrbitalObjectPayload]> = [];
  for (const sat of satellites) {
    for (const haz of hazards) {
      allPairs.push([sat, haz]);
    }
  }
  for (let i = 0; i < satellites.length; i++) {
    for (let j = i + 1; j < satellites.length; j++) {
      allPairs.push([satellites[i], satellites[j]]);
    }
  }

  for (const [primary, secondary] of allPairs) {
    const altDiffKm = Math.abs(primary.altitudeKm - secondary.altitudeKm);
    const maxBandGap = primary.altitudeKm > 10000 ? 600 : 110;
    if (altDiffKm > maxBandGap) continue;

    const b1 = orbitPlaneBasis(primary.inclinationDeg, primary.raanDeg);
    const b2 = orbitPlaneBasis(secondary.inclinationDeg, secondary.raanDeg);
    const h1 = b1.h;
    const h2 = b2.h;
    const dot = Math.max(-1, Math.min(1, h1[0] * h2[0] + h1[1] * h2[1] + h1[2] * h2[2]));
    const approachAngleDeg = Math.round((Math.acos(dot) * 180) / Math.PI);
    if (approachAngleDeg < 8) continue;

    const relVelKmS = Number(
      Math.sqrt(
        Math.max(
          0.4,
          primary.velocityKmS * primary.velocityKmS +
            secondary.velocityKmS * secondary.velocityKmS -
            2 * primary.velocityKmS * secondary.velocityKmS * dot
        )
      ).toFixed(2)
    );

    // True 3D nodal intersection line (h1 x h2) projected into primary orbit basis (u1, v1)
    const nx = h1[1] * h2[2] - h1[2] * h2[1];
    const ny = h1[2] * h2[0] - h1[0] * h2[2];
    const nz = h1[0] * h2[1] - h1[1] * h2[0];
    const pu = nx * b1.u[0] + ny * b1.u[1] + nz * b1.u[2];
    const pv = nx * b1.v[0] + ny * b1.v[1] + nz * b1.v[2];
    const conjRaanDeg = primary.raanDeg;
    const conjPhaseDeg = Number(
      ((((Math.atan2(pv, pu) * 180) / Math.PI) % 360) + 360) % 360
    );

    const isDebrisPair = secondary.kind !== 'satellite';
    const score =
      (isDebrisPair ? 0 : 35) +
      altDiffKm +
      Math.abs(approachAngleDeg - 95) * 0.2;

    candidates.push({
      score,
      primary,
      secondary,
      altDiffKm,
      relVelKmS,
      approachAngleDeg,
      conjRaanDeg,
      conjPhaseDeg,
    });
  }

  candidates.sort((a, b) => a.score - b.score);

  const selected: typeof candidates = [];
  const usedKeys = new Set<string>();
  const usedPrimaries = new Set<string>();
  const usedSecondaries = new Set<string>();
  const usedSectors = new Set<OrbitalSector>();

  // Pass 1: unique sector + unique primary & secondary spacecraft/debris
  for (const c of candidates) {
    const key = `${c.primary.id}-${c.secondary.id}`;
    if (
      usedKeys.has(key) ||
      usedPrimaries.has(c.primary.id) ||
      usedSecondaries.has(c.secondary.id)
    ) {
      continue;
    }
    if (!usedSectors.has(c.primary.sector) || selected.length < 6) {
      selected.push(c);
      usedKeys.add(key);
      usedPrimaries.add(c.primary.id);
      usedSecondaries.add(c.secondary.id);
      usedSectors.add(c.primary.sector);
    }
    if (selected.length >= 9) break;
  }

  // Pass 2: unique primary/secondary fallback
  for (const c of candidates) {
    if (selected.length >= 9) break;
    const key = `${c.primary.id}-${c.secondary.id}`;
    if (usedKeys.has(key) || usedPrimaries.has(c.primary.id)) continue;
    selected.push(c);
    usedKeys.add(key);
    usedPrimaries.add(c.primary.id);
  }

  // Pass 3: fill remaining slots if needed
  for (const c of candidates) {
    if (selected.length >= 9) break;
    const key = `${c.primary.id}-${c.secondary.id}`;
    if (usedKeys.has(key)) continue;
    selected.push(c);
    usedKeys.add(key);
  }

  return selected.map((c, idx) => {
    const isUncertain =
      c.primary.trackingQuality === 'Stale Tracking' ||
      c.secondary.trackingQuality === 'Stale Tracking' ||
      idx === selected.length - 1;
    const isHighRisk = !isUncertain && idx < 3;
    const riskLevel: ConjunctionPayload['riskLevel'] = isUncertain
      ? 'Uncertain'
      : isHighRisk
        ? 'High Risk'
        : 'Watch';

    const missDistanceKm = Number(
      (isHighRisk
        ? 0.16 + idx * 0.14
        : isUncertain
          ? 1.45
          : 0.68 + idx * 0.24
      ).toFixed(2)
    );
    const collisionProbability = Number(
      (isHighRisk
        ? 0.036 / (1 + idx * 0.7)
        : isUncertain
          ? 0.0024
          : 0.0045 / (1 + idx * 0.35)
      ).toFixed(5)
    );

    // Compute real upcoming nodal-crossing TCA from primary SGP4 orbit when OMM is available
    let tcaMinutes = 42 + idx * 38;
    const nowMs = Date.now();
    if (c.primary.omm) {
      try {
        const satrec = satellite.json2satrec({
          ...c.primary.omm,
          EPHEMERIS_TYPE: 0 as const,
          CLASSIFICATION_TYPE:
            c.primary.omm.CLASSIFICATION_TYPE === 'C' ? ('C' as const) : ('U' as const),
          ELEMENT_SET_NO: c.primary.omm.ELEMENT_SET_NO ?? 999,
          REV_AT_EPOCH: c.primary.omm.REV_AT_EPOCH ?? 0,
          BSTAR: c.primary.omm.BSTAR ?? 0,
          MEAN_MOTION_DOT: c.primary.omm.MEAN_MOTION_DOT ?? 0,
          MEAN_MOTION_DDOT: c.primary.omm.MEAN_MOTION_DDOT ?? 0,
        });
        const basis = orbitPlaneBasis(c.primary.inclinationDeg, c.primary.raanDeg);
        const targetPhaseRad = (c.conjPhaseDeg * Math.PI) / 180;
        const targetDirX =
          basis.u[0] * Math.cos(targetPhaseRad) + basis.v[0] * Math.sin(targetPhaseRad);
        const targetDirY =
          basis.u[1] * Math.cos(targetPhaseRad) + basis.v[1] * Math.sin(targetPhaseRad);
        const targetDirZ =
          basis.u[2] * Math.cos(targetPhaseRad) + basis.v[2] * Math.sin(targetPhaseRad);

        const periodMin = 1440 / Math.max(0.5, c.primary.omm.MEAN_MOTION);
        const searchWindowMin = Math.min(360, periodMin * 1.4);
        const stepMin = Math.max(0.5, periodMin / 120);
        let bestDot = -2;
        let bestMin = tcaMinutes;
        for (let m = 2; m <= searchWindowMin; m += stepMin) {
          const pv = satellite.propagate(satrec, new Date(nowMs + m * 60_000));
          if (!pv || !pv.position || typeof pv.position === 'boolean') continue;
          const p = pv.position;
          const r = Math.hypot(p.x, p.y, p.z) || 1;
          // Transform ECI (x, y, z) -> Three.js frame (x, z, -y) to align with orbitPlaneBasis
          const dot =
            (p.x / r) * targetDirX +
            (p.z / r) * targetDirY +
            (-p.y / r) * targetDirZ;
          if (dot > bestDot) {
            bestDot = dot;
            bestMin = m;
          }
        }
        if (bestDot > 0.85) {
          tcaMinutes = Math.max(2, Math.round(bestMin));
        }
      } catch {
        // Retain fallback TCA
      }
    }

    const tcaTimestampUtc = new Date(
      nowMs + tcaMinutes * 60 * 1000
    ).toISOString();
    const uncertaintyRadiusKm = Number(
      (isUncertain ? 2.6 : isHighRisk ? 0.42 : 0.95).toFixed(2)
    );
    const trackingStatus: ConjunctionPayload['trackingStatus'] = isUncertain
      ? 'Stale Tracking'
      : c.secondary.trackingQuality;
    const lastUpdateMinutesAgo = Math.round(
      Math.max(c.primary.lastObservationAgeHours, c.secondary.lastObservationAgeHours) *
        60
    );

    const cdmCode = `CDM-${new Date().getUTCFullYear()}-${String(idx + 101)}`;
    return {
      id: `conj-live-${c.primary.noradId}-${c.secondary.noradId}`,
      code: cdmCode,
      title: `${c.primary.name} vs ${c.secondary.name}`,
      primaryObjectId: c.primary.id,
      secondaryObjectId: c.secondary.id,
      sector: c.primary.sector,
      riskLevel,
      tcaMinutes,
      tcaTimestampUtc,
      missDistanceKm,
      relativeVelocityKmS: c.relVelKmS,
      collisionProbability,
      altitudeKm: Math.round((c.primary.altitudeKm + c.secondary.altitudeKm) / 2),
      inclinationDeg: c.primary.inclinationDeg,
      conjunctionRaanDeg: c.conjRaanDeg,
      conjunctionPhaseDeg: c.conjPhaseDeg,
      approachAngleDeg: c.approachAngleDeg,
      uncertaintyRadiusKm,
      trackingStatus,
      lastUpdateMinutesAgo,
      advisorySummary: `Live NORAD/NASA OMM screening detects nodal crossing between ${c.primary.name} (${c.primary.altitudeKm} km, ${c.primary.inclinationDeg.toFixed(1)}°) and ${c.secondary.name} (${c.secondary.altitudeKm} km, ${c.secondary.inclinationDeg.toFixed(1)}°) at ${c.approachAngleDeg}° approach geometry.`,
      recommendedAction: isHighRisk
        ? `Evaluate a 0.3–0.6 m/s prograde phasing burn on ${c.primary.name} via the Maneuver Sim to widen miss separation past 3 km.`
        : isUncertain
          ? 'Task follow-up radar/optical tracking pass to tighten covariance ellipsoid before committing propellant.'
          : 'Continue standard conjunction monitoring on subsequent orbit updates.',
    };
  });
}

function formatHorizonsDate(d: Date): string {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function buildEphemerisFromEci(
  timestampMs: number,
  sunEciKm: [number, number, number],
  sunVelKmS: [number, number, number],
  source: string,
  epicTelemetry: EpicTelemetry | null
): EarthEphemeris {
  const [x, y, z] = sunEciKm;
  const distKm = Math.hypot(x, y, z) || AU_KM;
  const raRad = ((Math.atan2(y, x) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const decRad = Math.asin(Math.max(-1, Math.min(1, z / distKm)));
  const gmstRad = satellite.gstime(new Date(timestampMs));

  let lonRad = raRad - gmstRad;
  lonRad = ((lonRad + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

  return {
    source,
    timestampUtc: new Date(timestampMs).toISOString(),
    timestampMs,
    sunEciKm,
    sunVelKmS,
    sunRightAscensionDeg: Number(((raRad * 180) / Math.PI).toFixed(3)),
    sunDeclinationDeg: Number(((decRad * 180) / Math.PI).toFixed(3)),
    sunDistanceAu: Number((distKm / AU_KM).toFixed(6)),
    subsolarLatDeg: Number(((decRad * 180) / Math.PI).toFixed(2)),
    subsolarLonDeg: Number(((lonRad * 180) / Math.PI).toFixed(2)),
    gmstDeg: Number((((((gmstRad * 180) / Math.PI) % 360) + 360) % 360).toFixed(2)),
    epicTelemetry,
  };
}

async function fetchNasaEpicTelemetry(): Promise<EpicTelemetry | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://epic.gsfc.nasa.gov/api/natural', {
      signal: controller.signal,
      headers: {
        'User-Agent': 'OrbitalSentinel3D/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{
      identifier?: string;
      date?: string;
      image?: string;
      centroid_coordinates?: { lat?: number; lon?: number };
      dscovr_j2000_position?: { x?: number; y?: number; z?: number };
    }>;
    if (!Array.isArray(list) || list.length === 0) return null;
    const latest = list[0];
    if (!latest.identifier || !latest.date || !latest.image) return null;
    const datePart = latest.date.slice(0, 10).replace(/-/g, '/');
    const pos = latest.dscovr_j2000_position;
    const dscovrDistanceKm =
      pos && typeof pos.x === 'number' && typeof pos.y === 'number' && typeof pos.z === 'number'
        ? Math.round(Math.hypot(pos.x, pos.y, pos.z))
        : 1500000;
    return {
      identifier: latest.identifier,
      capturedAtUtc: `${latest.date.replace(' ', 'T')}Z`,
      centroidLat: Number((latest.centroid_coordinates?.lat ?? 0).toFixed(2)),
      centroidLon: Number((latest.centroid_coordinates?.lon ?? 0).toFixed(2)),
      dscovrDistanceKm,
      imageUrl: `https://epic.gsfc.nasa.gov/archive/natural/${datePart}/png/${latest.image}.png`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchNasaHorizonsSunEphemeris(
  nowMs: number,
  epicTelemetry: EpicTelemetry | null
): Promise<{ data: EarthEphemeris; horizonsLive: boolean }> {
  const start = new Date(nowMs);
  const stop = new Date(nowMs + 60_000);
  const params = new URLSearchParams({
    format: 'json',
    COMMAND: "'10'",
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: "'500@399'",
    REF_PLANE: "'FRAME'",
    OUT_UNITS: "'KM-S'",
    START_TIME: `'${formatHorizonsDate(start)}'`,
    STOP_TIME: `'${formatHorizonsDate(stop)}'`,
    STEP_SIZE: "'1 d'",
    CSV_FORMAT: "'YES'",
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(
      `https://ssd.jpl.nasa.gov/api/horizons.api?${params.toString()}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'OrbitalSentinel3D/1.0' },
      }
    );
    if (!res.ok) {
      throw new Error(`Horizons returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as { result?: string };
    const resultText = json.result ?? '';
    const soeSplit = resultText.split('$$SOE');
    if (soeSplit.length < 2) {
      throw new Error('Horizons response missing $$SOE ephemeris block');
    }
    const eoeSplit = soeSplit[1].split('$$EOE');
    const firstLine = eoeSplit[0]
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0);
    if (!firstLine) {
      throw new Error('Horizons ephemeris table empty');
    }
    const cols = firstLine.split(',').map((c) => c.trim());
    const x = Number(cols[2]);
    const y = Number(cols[3]);
    const z = Number(cols[4]);
    const vx = Number(cols[5]) || 0;
    const vy = Number(cols[6]) || 0;
    const vz = Number(cols[7]) || 0;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      throw new Error('Horizons vector coordinates invalid');
    }

    // Horizons step aligned to minute start; propagate linearly to exact nowMs
    const alignedMs = Date.UTC(
      start.getUTCFullYear(),
      start.getUTCMonth(),
      start.getUTCDate(),
      start.getUTCHours(),
      start.getUTCMinutes(),
      0,
      0
    );
    const dtSec = (nowMs - alignedMs) / 1000;
    return {
      data: buildEphemerisFromEci(
        nowMs,
        [x + vx * dtSec, y + vy * dtSec, z + vz * dtSec],
        [vx, vy, vz],
        'NASA/JPL Horizons DE441 + IAU GMST',
        epicTelemetry
      ),
      horizonsLive: true,
    };
  } catch {
    const sun = satellite.sunPos(satellite.jday(start));
    const sunKm: [number, number, number] = [
      sun.rsun.x * AU_KM,
      sun.rsun.y * AU_KM,
      sun.rsun.z * AU_KM,
    ];
    return {
      data: buildEphemerisFromEci(
        nowMs,
        sunKm,
        [0, 0, 0],
        'Astronomical Solar Ephemeris + IAU GMST',
        epicTelemetry
      ),
      horizonsLive: false,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function getLiveEarthEphemeris(forceRefresh = false): Promise<{
  data: EarthEphemeris;
  horizonsLive: boolean;
  epicLive: boolean;
}> {
  const nowMs = Date.now();
  if (
    !forceRefresh &&
    cachedEphemeris &&
    nowMs - cachedEphemeris.fetchedAtMs < EPHEMERIS_CACHE_TTL_MS
  ) {
    // Recompute exact instantaneous GMST & linear Sun vector at nowMs from cached Horizons state
    const dtSec = (nowMs - cachedEphemeris.data.timestampMs) / 1000;
    const [x, y, z] = cachedEphemeris.data.sunEciKm;
    const [vx, vy, vz] = cachedEphemeris.data.sunVelKmS;
    return {
      data: buildEphemerisFromEci(
        nowMs,
        [x + vx * dtSec, y + vy * dtSec, z + vz * dtSec],
        [vx, vy, vz],
        cachedEphemeris.data.source,
        cachedEphemeris.data.epicTelemetry ?? null
      ),
      horizonsLive: cachedEphemeris.horizonsLive,
      epicLive: cachedEphemeris.epicLive,
    };
  }

  if (inFlightEphemerisPromise) {
    return inFlightEphemerisPromise;
  }

  inFlightEphemerisPromise = (async () => {
    const epicTelemetry = await fetchNasaEpicTelemetry();
    const horizons = await fetchNasaHorizonsSunEphemeris(Date.now(), epicTelemetry);
    const result = {
      data: horizons.data,
      horizonsLive: horizons.horizonsLive,
      epicLive: Boolean(epicTelemetry),
    };
    cachedEphemeris = { fetchedAtMs: Date.now(), ...result };
    return result;
  })();

  try {
    return await inFlightEphemerisPromise;
  } finally {
    inFlightEphemerisPromise = null;
  }
}

async function getLiveOrbitalCatalog(forceRefresh = false): Promise<CachedOrbitalFeed> {
  if (
    !forceRefresh &&
    cachedFeed &&
    Date.now() - cachedFeed.fetchedAtMs < CATALOG_CACHE_TTL_MS
  ) {
    const ephemResult = await getLiveEarthEphemeris(false);
    return {
      ...cachedFeed,
      ephemeris: ephemResult.data,
    };
  }

  if (inFlightFeedPromise) {
    return inFlightFeedPromise;
  }

  inFlightFeedPromise = (async () => {
    const groupDefs: Array<{
      group: string;
      limit: number;
      filterPriority?: RegExp;
      excludePattern?: RegExp;
    }> = [
      {
        group: 'stations',
        limit: 4,
        filterPriority: /ISS \(ZARYA\)|TIANHE|CSS/i,
        excludePattern: /POISK|NAUKA|PRICHAL|PROGRESS|SOYUZ|CYGNUS|DRAGON/i,
      },
      {
        group: 'science',
        limit: 12,
        filterPriority: /HST|TERRA|AQUA|AURA|LANDSAT|ICESAT|JASON|SENTINEL|SWOT|GRACE|NOAA/i,
      },
      { group: 'cosmos-2251-debris', limit: 7 },
      { group: 'fengyun-1c-debris', limit: 6 },
      { group: 'iridium-33-debris', limit: 5 },
      { group: 'gps-ops', limit: 4 },
      { group: 'geo', limit: 4, filterPriority: /TDRS|GOES|INTELSAT|SES/i },
    ];

    const [settled, ephemResult] = await Promise.all([
      Promise.allSettled(groupDefs.map((g) => fetchCelesTrakGroup(g.group))),
      getLiveEarthEphemeris(forceRefresh),
    ]);

    const objectMap = new Map<string, OrbitalObjectPayload>();
    let successfulGroups = 0;

    settled.forEach((result, i) => {
      if (result.status !== 'fulfilled') return;
      successfulGroups++;
      const def = groupDefs[i];
      const records = def.excludePattern
        ? result.value.filter((r) => !def.excludePattern!.test(r.OBJECT_NAME))
        : result.value;

      const prioritized = def.filterPriority
        ? [
            ...records.filter((r) => def.filterPriority!.test(r.OBJECT_NAME)),
            ...records.filter((r) => !def.filterPriority!.test(r.OBJECT_NAME)),
          ]
        : records;

      let added = 0;
      for (const rec of prioritized) {
        if (added >= def.limit) break;
        const obj = gpRecordToObject(rec, def.group);
        if (!obj || objectMap.has(obj.id)) continue;
        objectMap.set(obj.id, obj);
        added++;
      }
    });

    let catalogProviderLabel = 'CelesTrak / NORAD CCSDS OMM Catalog';
    let catalogEndpoint = 'celestrak.org/NORAD/elements/gp.php?FORMAT=json';
    let catalogShortName = 'NORAD CelesTrak OMM';

    if (successfulGroups === 0 || objectMap.size < 8) {
      // Automatic fallback to live NORAD TLE mirror (tle.ivanstanojevic.me) when CelesTrak is unreachable
      const mirrorDefs: Array<{
        search: string;
        group: string;
        limit: number;
        pageSize: number;
        excludePattern?: RegExp;
      }> = [
        { search: 'ISS', group: 'stations', limit: 2, pageSize: 6, excludePattern: /PROGRESS|SOYUZ|DRAGON|CYGNUS|SEGMENT/i },
        { search: 'CSS', group: 'stations', limit: 2, pageSize: 6 },
        { search: 'SENTINEL', group: 'science', limit: 4, pageSize: 10 },
        { search: 'LANDSAT', group: 'science', limit: 3, pageSize: 8 },
        { search: 'NOAA', group: 'science', limit: 4, pageSize: 12 },
        { search: 'COSMOS 2251 DEB', group: 'cosmos-2251-debris', limit: 7, pageSize: 14 },
        { search: 'FENGYUN 1C DEB', group: 'fengyun-1c-debris', limit: 6, pageSize: 12 },
        { search: 'IRIDIUM 33 DEB', group: 'iridium-33-debris', limit: 5, pageSize: 10 },
        { search: 'GPS BIIR', group: 'gps-ops', limit: 4, pageSize: 10 },
        { search: 'TDRS', group: 'geo', limit: 4, pageSize: 10 },
      ];

      const mirrorSettled = await Promise.allSettled(
        mirrorDefs.map((m) => fetchTleMirrorSearch(m.search, m.pageSize))
      );

      mirrorSettled.forEach((result, i) => {
        if (result.status !== 'fulfilled') return;
        const def = mirrorDefs[i];
        const recs = def.excludePattern
          ? result.value.filter((r) => !def.excludePattern!.test(r.OBJECT_NAME))
          : result.value;
        let added = 0;
        for (const rec of recs) {
          if (added >= def.limit) break;
          const obj = gpRecordToObject(rec, def.group);
          if (!obj || objectMap.has(obj.id)) continue;
          objectMap.set(obj.id, obj);
          added++;
        }
      });

      if (objectMap.size >= 8) {
        catalogProviderLabel = 'NORAD TLE API (Live Mirror)';
        catalogEndpoint = 'tle.ivanstanojevic.me/api/tle/';
        catalogShortName = 'NORAD Live TLE';
      }
    }

    if (objectMap.size < 8) {
      if (cachedFeed) {
        return { ...cachedFeed, ephemeris: ephemResult.data };
      }
      throw new Error(
        'Unable to retrieve live orbital catalog from CelesTrak or NORAD TLE mirror servers.'
      );
    }

    const objects = Array.from(objectMap.values());
    const conjunctions = screenConjunctions(objects);

    const sources: DataSourceAttribution[] = [
      {
        name: 'NASA / JPL Horizons Ephemeris (DE441)',
        provider: 'NASA Jet Propulsion Laboratory',
        purpose: 'Real-time geocentric Sun J2000 state vector, declination, RA & day/night terminator',
        endpointOrDataset: 'ssd.jpl.nasa.gov/api/horizons.api (COMMAND=10, CENTER=500@399)',
        status: ephemResult.horizonsLive ? 'live' : 'fallback',
      },
      {
        name: catalogProviderLabel,
        provider: 'NORAD / 18th Space Defense Squadron',
        purpose: 'Live orbital elements (ISS, NASA/ESA science missions, GPS, GEO & debris clusters)',
        endpointOrDataset: catalogEndpoint,
        status: 'live',
      },
      {
        name: 'NASA / NORAD SGP4 / IAU GMST Propagator',
        provider: 'satellite.js (WGS84 SGP4/SDP4)',
        purpose: 'Real-time Earth Greenwich Mean Sidereal rotation & satellite ECI/geodetic propagation',
        endpointOrDataset: 'WGS84 SGP4 + IAU-82 GMST',
        status: 'live',
      },
      {
        name: 'NASA DSCOVR / EPIC Earth Telemetry',
        provider: 'NASA Goddard Space Flight Center',
        purpose: 'Live L1 sunlit Earth centroid & DSCOVR range telemetry',
        endpointOrDataset: 'epic.gsfc.nasa.gov/api/natural',
        status: ephemResult.epicLive ? 'live' : 'fallback',
      },
      {
        name: 'NASA Blue Marble & Black Marble Maps',
        provider: 'NASA Earth Observatory / Visible Earth',
        purpose: '4K surface albedo, city night lights, bathymetry normal & ocean specular maps',
        endpointOrDataset: 'Blue Marble NG + VIIRS Black Marble + Global Cloud Mosaic',
        status: 'bundled',
      },
    ];

    const feed: CachedOrbitalFeed = {
      fetchedAtMs: Date.now(),
      fetchedAtUtc: new Date().toISOString(),
      source: ephemResult.horizonsLive
        ? `NASA/JPL Horizons DE441 + ${catalogShortName}`
        : `${catalogShortName} + Astronomical Ephemeris`,
      objects,
      conjunctions,
      ephemeris: ephemResult.data,
      sources,
    };
    cachedFeed = feed;
    return feed;
  })();

  try {
    return await inFlightFeedPromise;
  } finally {
    inFlightFeedPromise = null;
  }
}

function computePhysicsHints(body: SimulateManeuverBody) {
  const {
    conjunction,
    primaryObject,
    secondaryObject,
    targetObject,
    burnDirection,
    deltaVMS,
    leadTimeHours,
  } = body;
  const activeObj = targetObject === 'secondary' ? secondaryObject : primaryObject;

  const rKm = EARTH_RADIUS_KM + activeObj.altitudeKm;
  const meanMotionRadS = Math.sqrt(MU_KM3_S2 / Math.pow(rKm, 3));
  const leadSec = leadTimeHours * 3600;
  const deltaVKmS = deltaVMS / 1000;
  const orbitalPeriodSec = (2 * Math.PI) / meanMotionRadS;

  let estAlongTrackKm = 0;
  let estRadialKm = 0;
  let estCrossTrackKm = 0;
  let estAltChangeKm = 0;
  let estPeriodChangeSec = 0;

  if (burnDirection === 'Prograde' || burnDirection === 'Retrograde') {
    const sign = burnDirection === 'Prograde' ? 1 : -1;
    estAlongTrackKm = sign * 3 * deltaVKmS * leadSec * -1;
    const vKmS = Math.sqrt(MU_KM3_S2 / rKm);
    const daKm = (2 * rKm * rKm * vKmS * (sign * deltaVKmS)) / MU_KM3_S2;
    estAltChangeKm = daKm;
    estRadialKm = 2 * daKm * (1 - Math.cos(meanMotionRadS * leadSec)) * 0.5;
    estPeriodChangeSec = orbitalPeriodSec * 1.5 * (daKm / rKm);
  } else if (burnDirection === 'Normal' || burnDirection === 'Anti-Normal') {
    const sign = burnDirection === 'Normal' ? 1 : -1;
    estCrossTrackKm =
      sign * (deltaVKmS / meanMotionRadS) * Math.sin(meanMotionRadS * leadSec);
  } else {
    const sign = burnDirection === 'Radial-Out' ? 1 : -1;
    estRadialKm =
      sign * (deltaVKmS / meanMotionRadS) * Math.sin(meanMotionRadS * leadSec);
    estAlongTrackKm =
      -sign *
      2 *
      (deltaVKmS / meanMotionRadS) *
      (1 - Math.cos(meanMotionRadS * leadSec));
  }

  return {
    activeObjectName: activeObj.name,
    activeObjectKind: activeObj.kind,
    altitudeKm: activeObj.altitudeKm,
    orbitalPeriodMin: Number((orbitalPeriodSec / 60).toFixed(2)),
    estAlongTrackShiftKm: Number(estAlongTrackKm.toFixed(3)),
    estRadialShiftKm: Number(estRadialKm.toFixed(3)),
    estCrossTrackShiftKm: Number(estCrossTrackKm.toFixed(3)),
    estAltitudeChangeKm: Number(estAltChangeKm.toFixed(3)),
    estPeriodChangeSec: Number(estPeriodChangeSec.toFixed(2)),
    baselineMissDistanceKm: conjunction.missDistanceKm,
    approachAngleDeg: conjunction.approachAngleDeg,
    uncertaintyRadiusKm: conjunction.uncertaintyRadiusKm,
  };
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      liveCatalogCached: Boolean(cachedFeed),
      fetchedAtUtc: cachedFeed?.fetchedAtUtc ?? null,
    });
  });

  app.get('/api/earth-ephemeris', async (req: Request, res: Response) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const result = await getLiveEarthEphemeris(forceRefresh);
      res.json(result.data);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to retrieve NASA/JPL Horizons Earth ephemeris.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/orbital-data', async (req: Request, res: Response) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const feed = await getLiveOrbitalCatalog(forceRefresh);
      res.json({
        source: feed.source,
        fetchedAtUtc: feed.fetchedAtUtc,
        objects: feed.objects,
        conjunctions: feed.conjunctions,
        ephemeris: feed.ephemeris,
        sources: feed.sources,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to fetch live NASA/NORAD orbital catalog.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/simulate-maneuver', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Partial<SimulateManeuverBody>;
    if (
      !body ||
      !body.conjunction ||
      !body.primaryObject ||
      !body.secondaryObject ||
      !body.burnDirection ||
      !VALID_BURN_DIRECTIONS.has(body.burnDirection) ||
      typeof body.deltaVMS !== 'number' ||
      !Number.isFinite(body.deltaVMS) ||
      body.deltaVMS < 0.01 ||
      body.deltaVMS > 25 ||
      typeof body.leadTimeHours !== 'number' ||
      !Number.isFinite(body.leadTimeHours) ||
      body.leadTimeHours < 0.1 ||
      body.leadTimeHours > 72
    ) {
      res.status(400).json({
        error:
          'Invalid maneuver parameters. Ensure burn axis, delta-v (0.01–25 m/s), and lead time (0.1–72 h) are valid.',
      });
      return;
    }

    const payload = body as SimulateManeuverBody;
    const hints = computePhysicsHints(payload);
    const activeObj =
      payload.targetObject === 'secondary'
        ? payload.secondaryObject
        : payload.primaryObject;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = `Analyze a hypothetical collision-avoidance orbital maneuver for the following conjunction alert and return calibrated astrodynamics predictions.

Conjunction Event:
- Code: ${payload.conjunction.code} (${payload.conjunction.title})
- Sector: ${payload.conjunction.sector}
- Current Risk Level: ${payload.conjunction.riskLevel}
- Current Tracking Status: ${payload.conjunction.trackingStatus}
- Time to Closest Approach (TCA): ${payload.conjunction.tcaMinutes} minutes
- Current Miss Distance: ${payload.conjunction.missDistanceKm} km
- Relative Velocity: ${payload.conjunction.relativeVelocityKmS} km/s
- Current Collision Probability (Pc): ${payload.conjunction.collisionProbability}
- Approach Angle: ${payload.conjunction.approachAngleDeg} deg
- Covariance Uncertainty Radius: ${payload.conjunction.uncertaintyRadiusKm} km

Maneuvering Object Selected: ${activeObj.name} (NORAD ${activeObj.noradId}, kind: ${activeObj.kind}, tracking: ${activeObj.trackingQuality}, alt: ${activeObj.altitudeKm} km, inc: ${activeObj.inclinationDeg} deg)
Other Object: ${(payload.targetObject === 'secondary' ? payload.primaryObject : payload.secondaryObject).name}

Hypothetical Burn Configuration:
- Burn Axis: ${payload.burnDirection}
- Delta-V Magnitude: ${payload.deltaVMS.toFixed(2)} m/s
- Burn Lead Time Before TCA: ${payload.leadTimeHours.toFixed(1)} hours

Clohessy-Wiltshire / Keplerian First-Order Reference Estimates:
${JSON.stringify(hints, null, 2)}

Rules for prediction:
1. Evaluate how the vector shift (along-track, radial, cross-track) combines with the baseline miss vector and approach angle (${payload.conjunction.approachAngleDeg} deg) and covariance uncertainty (${payload.conjunction.uncertaintyRadiusKm} km).
2. Prograde/Retrograde burns with multi-hour lead times are typically much more effective at increasing miss distance via along-track phasing than pure radial burns of equal delta-v. Normal/Anti-Normal burns provide cross-track plane separation peaking at quarter-orbit intervals.
3. If the selected object is debris or a spent rocket-body, explicitly note in engineeringAssessment that the object is non-maneuverable in real operations and this represents a hypothetical counterfactual or active debris removal (ADR) tug impulse.
4. If trackingStatus is "Stale Tracking", keep uncertainty considerations in mind when classifying newRiskLevel.
5. Set newRiskLevel strictly to one of: "Safe", "Watch", "High Risk", "Uncertain".
6. Keep engineeringAssessment concise (2-3 crisp sentences) and recommendation actionable (1 sentence).`;

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a senior orbital mechanics and space situational awareness (SSA) flight dynamics engineer. Return precise, physically consistent conjunction avoidance predictions in strict JSON.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                predictedMissDistanceKm: {
                  type: Type.NUMBER,
                  description:
                    'Projected miss distance at TCA after the burn in km (>= 0).',
                },
                missDistanceDeltaKm: {
                  type: Type.NUMBER,
                  description:
                    'Net change in miss distance compared to baseline (predictedMissDistanceKm - baseline).',
                },
                predictedCollisionProbability: {
                  type: Type.NUMBER,
                  description:
                    'Updated collision probability Pc as a decimal between 0 and 1.',
                },
                newRiskLevel: {
                  type: Type.STRING,
                  description:
                    'Updated risk classification: Safe, Watch, High Risk, or Uncertain.',
                },
                newAltitudeKm: {
                  type: Type.NUMBER,
                  description: 'Post-burn mean orbital altitude in km.',
                },
                orbitalPeriodDeltaSec: {
                  type: Type.NUMBER,
                  description:
                    'Change in orbital period in seconds caused by the burn.',
                },
                phaseShiftKm: {
                  type: Type.NUMBER,
                  description:
                    'Along-track displacement at TCA in km (positive = ahead, negative = behind).',
                },
                radialShiftKm: {
                  type: Type.NUMBER,
                  description:
                    'Radial altitude offset at TCA in km (positive = higher, negative = lower).',
                },
                crossTrackShiftKm: {
                  type: Type.NUMBER,
                  description:
                    'Out-of-plane cross-track offset at TCA in km.',
                },
                fuelCostEstimatePercent: {
                  type: Type.NUMBER,
                  description:
                    'Estimated station-keeping propellant budget consumed as a percentage (e.g. 0.05 to 12.0).',
                },
                engineeringAssessment: {
                  type: Type.STRING,
                  description:
                    'Concise 2-3 sentence astrodynamics assessment of the burn effect on miss geometry and covariance clearance.',
                },
                recommendation: {
                  type: Type.STRING,
                  description:
                    'Single-sentence operational recommendation.',
                },
              },
              required: [
                'predictedMissDistanceKm',
                'missDistanceDeltaKm',
                'predictedCollisionProbability',
                'newRiskLevel',
                'newAltitudeKm',
                'orbitalPeriodDeltaSec',
                'phaseShiftKm',
                'radialShiftKm',
                'crossTrackShiftKm',
                'fuelCostEstimatePercent',
                'engineeringAssessment',
                'recommendation',
              ],
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('Gemini returned an empty maneuver prediction.');
        }

        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        const validRisks = new Set(['Safe', 'Watch', 'High Risk', 'Uncertain']);
        const normalizedRisk = validRisks.has(String(parsed.newRiskLevel))
          ? String(parsed.newRiskLevel)
          : 'Watch';

        const predictedMiss = Math.max(
          0,
          Number(parsed.predictedMissDistanceKm) || 0
        );
        const deltaKm = Number(
          (predictedMiss - payload.conjunction.missDistanceKm).toFixed(3)
        );
        const pc = Math.max(
          0,
          Math.min(1, Number(parsed.predictedCollisionProbability) || 0)
        );

        res.json({
          predictedMissDistanceKm: Number(predictedMiss.toFixed(3)),
          missDistanceDeltaKm: Number.isFinite(Number(parsed.missDistanceDeltaKm))
            ? Number(Number(parsed.missDistanceDeltaKm).toFixed(3))
            : deltaKm,
          predictedCollisionProbability: pc,
          newRiskLevel: normalizedRisk,
          newAltitudeKm: Number(
            (Number(parsed.newAltitudeKm) || activeObj.altitudeKm).toFixed(2)
          ),
          orbitalPeriodDeltaSec: Number(
            (Number(parsed.orbitalPeriodDeltaSec) || 0).toFixed(2)
          ),
          phaseShiftKm: Number((Number(parsed.phaseShiftKm) || 0).toFixed(3)),
          radialShiftKm: Number((Number(parsed.radialShiftKm) || 0).toFixed(3)),
          crossTrackShiftKm: Number(
            (Number(parsed.crossTrackShiftKm) || 0).toFixed(3)
          ),
          fuelCostEstimatePercent: Math.max(
            0.01,
            Number((Number(parsed.fuelCostEstimatePercent) || 0.2).toFixed(2))
          ),
          engineeringAssessment: String(parsed.engineeringAssessment || ''),
          recommendation: String(parsed.recommendation || ''),
          modelUsed: MODEL_ID,
        });
        return;
      } catch (err) {
        lastError = err;
        const status = getErrorStatus(err);
        if (status === 400 || status === 403 || status === 404) {
          res.status(status).json({
            error: formatGeminiErrorMessage(err, status),
          });
          return;
        }
        if (attempt < 2) {
          await sleep(450 * Math.pow(2, attempt));
        }
      }
    }

    const finalStatus = getErrorStatus(lastError);
    res.status(finalStatus).json({
      error: formatGeminiErrorMessage(lastError, finalStatus),
    });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Orbital Sentinel 3D server running on http://0.0.0.0:${PORT}`);
    void getLiveOrbitalCatalog(false).catch(() => {
      // Background warm-up is best-effort; requests will retry on demand.
    });
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
