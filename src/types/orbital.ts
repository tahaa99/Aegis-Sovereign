export type OrbitalSector =
  | 'LEO Polar Corridor'
  | 'Sun-Synchronous Band'
  | 'High-Density Debris Cluster'
  | 'ISS / Crewed Altitude'
  | 'MEO Navigation Shell'
  | 'GEO Belt';

export type RiskLevel = 'High Risk' | 'Watch' | 'Uncertain';

export type RiskFilter = 'All' | RiskLevel;

export type ObjectKind = 'satellite' | 'debris' | 'rocket-body';

export type ObjectKindFilter = 'all' | 'satellite' | 'debris';

export type TrackingQuality = 'Nominal' | 'Degraded' | 'Stale Tracking';

export interface OmmParameters {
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

export interface OrbitalObject {
  id: string;
  noradId: string;
  cosparId: string;
  name: string;
  kind: ObjectKind;
  operator: string;
  sector: OrbitalSector;
  altitudeKm: number;
  inclinationDeg: number;
  raanDeg: number;
  initialPhaseDeg: number;
  eccentricity: number;
  velocityKmS: number;
  rcsM2: number;
  trackingQuality: TrackingQuality;
  lastObservationAgeHours: number;
  notes: string;
  epochUtc?: string;
  omm?: OmmParameters;
}

export interface EpicTelemetry {
  identifier: string;
  capturedAtUtc: string;
  centroidLat: number;
  centroidLon: number;
  dscovrDistanceKm: number;
  imageUrl: string;
}

export interface EarthEphemeris {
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

export interface DataSourceAttribution {
  name: string;
  provider: string;
  purpose: string;
  endpointOrDataset: string;
  status: 'live' | 'bundled' | 'fallback';
}

export interface ConjunctionEvent {
  id: string;
  code: string;
  title: string;
  primaryObjectId: string;
  secondaryObjectId: string;
  sector: OrbitalSector;
  riskLevel: RiskLevel;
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
  trackingStatus: TrackingQuality;
  lastUpdateMinutesAgo: number;
  advisorySummary: string;
  recommendedAction: string;
}

export type ActiveSelection =
  | { type: 'conjunction'; eventId: string }
  | { type: 'object'; objectId: string }
  | null;

export interface SectorSummary {
  sector: OrbitalSector;
  altitudeLabel: string;
  inclinationDeg: number;
  raanDeg: number;
  altitudeKm: number;
  colorHex: string;
}

export type BurnDirection =
  | 'Prograde'
  | 'Retrograde'
  | 'Normal'
  | 'Anti-Normal'
  | 'Radial-Out'
  | 'Radial-In';

export type ManeuverTarget = 'primary' | 'secondary';

export type SimulatedRiskStatus = 'Safe' | 'Watch' | 'High Risk' | 'Uncertain';

export interface ManeuverBurnInput {
  eventId: string;
  targetObject: ManeuverTarget;
  burnDirection: BurnDirection;
  deltaVMS: number;
  leadTimeHours: number;
}

export interface ManeuverSimulationResult {
  predictedMissDistanceKm: number;
  missDistanceDeltaKm: number;
  predictedCollisionProbability: number;
  newRiskLevel: SimulatedRiskStatus;
  newAltitudeKm: number;
  orbitalPeriodDeltaSec: number;
  phaseShiftKm: number;
  radialShiftKm: number;
  crossTrackShiftKm: number;
  fuelCostEstimatePercent: number;
  engineeringAssessment: string;
  recommendation: string;
  modelUsed: string;
}

export interface ActiveManeuverSimulation {
  input: ManeuverBurnInput;
  result: ManeuverSimulationResult;
}

export interface CollisionHistoryEntry {
  eventId: string;
  code: string;
  title: string;
  sector: OrbitalSector;
  riskLevel: RiskLevel;
  missDistanceKm: number;
  relativeVelocityKmS: number;
  collisionProbability: number;
  tcaMinutes: number;
  viewedAtUtc: string;
  simulatedMissKm?: number;
  simulatedRiskLevel?: SimulatedRiskStatus;
}
