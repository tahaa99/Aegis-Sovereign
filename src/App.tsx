import { useCallback, useEffect, useMemo, useState } from 'react';
import { CONJUNCTION_EVENTS, ORBITAL_OBJECTS } from './data/orbitalData';
import {
  ActiveManeuverSimulation,
  ActiveSelection,
  CollisionHistoryEntry,
  ConjunctionEvent,
  DataSourceAttribution,
  EarthEphemeris,
  ObjectKindFilter,
  OrbitalObject,
  OrbitalSector,
  RiskFilter,
} from './types/orbital';
import { TopBar } from './components/TopBar';
import { FlyToRequest, OrbitalViewport } from './components/OrbitalViewport';
import { Sidebar } from './components/Sidebar';
import { CommandRail, RailSection } from './components/CommandRail';
import { fetchDirectLiveOrbitalFeed } from './utils/liveTleFallback';

export interface LiveFeedStatus {
  source: string;
  fetchedAtUtc: string | null;
  isLive: boolean;
  isSyncing: boolean;
  error: string | null;
}

const COLLISION_HISTORY_STORAGE_KEY = 'aegis_sovereign_collision_history_v1';
const MAX_COLLISION_HISTORY = 2;

function loadCollisionHistory(): CollisionHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(COLLISION_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CollisionHistoryEntry =>
          item &&
          typeof item.eventId === 'string' &&
          typeof item.title === 'string' &&
          typeof item.missDistanceKm === 'number'
      )
      .slice(0, MAX_COLLISION_HISTORY);
  } catch {
    return [];
  }
}

function toHistoryEntry(
  event: ConjunctionEvent,
  sim?: ActiveManeuverSimulation | null
): CollisionHistoryEntry {
  return {
    eventId: event.id,
    code: event.code,
    title: event.title,
    sector: event.sector,
    riskLevel: event.riskLevel,
    missDistanceKm: event.missDistanceKm,
    relativeVelocityKmS: event.relativeVelocityKmS,
    collisionProbability: event.collisionProbability,
    tcaMinutes: event.tcaMinutes,
    viewedAtUtc: new Date().toISOString(),
    ...(sim && sim.input.eventId === event.id
      ? {
          simulatedMissKm: sim.result.predictedMissDistanceKm,
          simulatedRiskLevel: sim.result.newRiskLevel,
        }
      : {}),
  };
}

const DEFAULT_SOURCES: DataSourceAttribution[] = [
  {
    name: 'NASA / JPL Horizons Ephemeris (DE441)',
    provider: 'NASA Jet Propulsion Laboratory',
    purpose: 'Geocentric Sun J2000 state vector, declination & day/night terminator',
    endpointOrDataset: 'ssd.jpl.nasa.gov/api/horizons.api',
    status: 'fallback',
  },
  {
    name: 'CelesTrak / NORAD CCSDS OMM Catalog',
    provider: 'NORAD via CelesTrak',
    purpose: 'Live ISS, NASA/ESA science missions, GPS, GEO & debris elements',
    endpointOrDataset: 'celestrak.org/NORAD/elements/gp.php',
    status: 'fallback',
  },
  {
    name: 'NASA / NORAD SGP4 / IAU GMST Propagator',
    provider: 'satellite.js (WGS84 SGP4/SDP4)',
    purpose: 'Real-time Earth Greenwich Mean Sidereal rotation & satellite ECI propagation',
    endpointOrDataset: 'WGS84 SGP4 + IAU-82 GMST',
    status: 'live',
  },
  {
    name: 'NASA Blue Marble & Black Marble Maps',
    provider: 'NASA Earth Observatory',
    purpose: '4K albedo, city night lights, bathymetry normal & ocean specular maps',
    endpointOrDataset: 'Blue Marble NG + VIIRS Black Marble',
    status: 'bundled',
  },
];

export function App() {
  const [objects, setObjects] = useState<OrbitalObject[]>(ORBITAL_OBJECTS);
  const [conjunctions, setConjunctions] =
    useState<ConjunctionEvent[]>(CONJUNCTION_EVENTS);
  const [ephemeris, setEphemeris] = useState<EarthEphemeris | null>(null);
  const [dataSources, setDataSources] =
    useState<DataSourceAttribution[]>(DEFAULT_SOURCES);
  const [feedStatus, setFeedStatus] = useState<LiveFeedStatus>({
    source: 'Baseline SSA Catalog',
    fetchedAtUtc: null,
    isLive: false,
    isSyncing: true,
    error: null,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<OrbitalSector | 'All Sectors'>(
    'All Sectors'
  );
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('All');
  const [objectKindFilter, setObjectKindFilter] =
    useState<ObjectKindFilter>('all');
  const [activeSelection, setActiveSelection] = useState<ActiveSelection>({
    type: 'conjunction',
    eventId: CONJUNCTION_EVENTS[0].id,
  });
  const [flyToRequest, setFlyToRequest] = useState<FlyToRequest | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showShells, setShowShells] = useState(true);
  const [activeSimulation, setActiveSimulation] =
    useState<ActiveManeuverSimulation | null>(null);
  const [feedTab, setFeedTab] = useState<'collisions' | 'catalog' | 'history'>('collisions');
  const [inspectorMode, setInspectorMode] = useState<'telemetry' | 'simulator'>('telemetry');
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [railSection, setRailSection] = useState<RailSection>('screening');
  const [collisionHistory, setCollisionHistory] = useState<CollisionHistoryEntry[]>(() =>
    loadCollisionHistory()
  );
  const [fppObjectId, setFppObjectId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        COLLISION_HISTORY_STORAGE_KEY,
        JSON.stringify(collisionHistory.slice(0, MAX_COLLISION_HISTORY))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [collisionHistory]);

  const recordCollisionInHistory = useCallback(
    (event: ConjunctionEvent, sim?: ActiveManeuverSimulation | null) => {
      const nextEntry = toHistoryEntry(event, sim);
      setCollisionHistory((prev) => {
        const deduped = prev.filter((item) => item.eventId !== event.id);
        return [nextEntry, ...deduped].slice(0, MAX_COLLISION_HISTORY);
      });
    },
    []
  );

  const handleSimulationChange = useCallback(
    (sim: ActiveManeuverSimulation | null) => {
      setActiveSimulation(sim);
      if (!sim) return;
      const event = conjunctions.find((c) => c.id === sim.input.eventId);
      if (event) {
        recordCollisionInHistory(event, sim);
      }
    },
    [conjunctions, recordCollisionInHistory]
  );

  const handleClearHistory = useCallback(() => {
    setCollisionHistory([]);
  }, []);

  const debrisIds = useMemo(
    () => objects.filter((o) => o.kind !== 'satellite').map((o) => o.id),
    [objects]
  );

  const handleEnterFpp = useCallback(
    (objectId?: string) => {
      if (objectId && objects.some((o) => o.id === objectId)) {
        setFppObjectId(objectId);
        setActiveSelection({ type: 'object', objectId });
        return;
      }
      if (activeSelection?.type === 'object') {
        const selObj = objects.find((o) => o.id === activeSelection.objectId);
        if (selObj && selObj.kind !== 'satellite') {
          setFppObjectId(selObj.id);
          return;
        }
      }
      if (activeSelection?.type === 'conjunction') {
        const conj = conjunctions.find((c) => c.id === activeSelection.eventId);
        if (conj) {
          const sec = objects.find((o) => o.id === conj.secondaryObjectId);
          const pri = objects.find((o) => o.id === conj.primaryObjectId);
          const target =
            sec && sec.kind !== 'satellite'
              ? sec
              : pri && pri.kind !== 'satellite'
                ? pri
                : sec ?? pri;
          if (target) {
            setFppObjectId(target.id);
            setActiveSelection({ type: 'object', objectId: target.id });
            return;
          }
        }
      }
      const fallbackId = debrisIds[0] ?? objects[0]?.id ?? null;
      if (fallbackId) {
        setFppObjectId(fallbackId);
        setActiveSelection({ type: 'object', objectId: fallbackId });
      }
    },
    [activeSelection, conjunctions, debrisIds, objects]
  );

  const handleExitFpp = useCallback(() => {
    setFppObjectId(null);
  }, []);

  const handleCycleDebrisFpp = useCallback(() => {
    const pool = debrisIds.length > 0 ? debrisIds : objects.map((o) => o.id);
    if (pool.length === 0) return;
    const idx = fppObjectId ? pool.indexOf(fppObjectId) : -1;
    const nextId = pool[(idx + 1) % pool.length];
    setFppObjectId(nextId);
    setActiveSelection({ type: 'object', objectId: nextId });
  }, [debrisIds, fppObjectId, objects]);

  useEffect(() => {
    if (!fppObjectId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFppObjectId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fppObjectId]);

  const syncLiveFeed = useCallback(async (forceRefresh = false) => {
    setFeedStatus((prev) => ({ ...prev, isSyncing: true, error: null }));

    const applyFeed = (payload: {
      source?: string;
      fetchedAtUtc?: string;
      objects: OrbitalObject[];
      conjunctions: ConjunctionEvent[];
      ephemeris?: EarthEphemeris;
      sources?: DataSourceAttribution[];
    }) => {
      setObjects(payload.objects);
      setConjunctions(payload.conjunctions);
      if (payload.ephemeris) {
        setEphemeris(payload.ephemeris);
      }
      if (Array.isArray(payload.sources) && payload.sources.length > 0) {
        setDataSources(payload.sources);
      }
      setActiveSimulation(null);
      setActiveSelection((prev) => {
        if (
          prev?.type === 'conjunction' &&
          payload.conjunctions.some((c) => c.id === prev.eventId)
        ) {
          return prev;
        }
        if (
          prev?.type === 'object' &&
          payload.objects.some((o) => o.id === prev.objectId)
        ) {
          return prev;
        }
        return payload.conjunctions.length > 0
          ? { type: 'conjunction', eventId: payload.conjunctions[0].id }
          : null;
      });

      setFeedStatus({
        source: payload.source || 'NASA/JPL Horizons + NORAD GP Feed',
        fetchedAtUtc: payload.fetchedAtUtc || new Date().toISOString(),
        isLive: true,
        isSyncing: false,
        error: null,
      });
    };

    try {
      const url = forceRefresh ? '/api/orbital-data?refresh=1' : '/api/orbital-data';
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          source?: string;
          fetchedAtUtc?: string;
          objects?: OrbitalObject[];
          conjunctions?: ConjunctionEvent[];
          ephemeris?: EarthEphemeris;
          sources?: DataSourceAttribution[];
        };
        if (Array.isArray(data.objects) && Array.isArray(data.conjunctions)) {
          applyFeed({
            source: data.source,
            fetchedAtUtc: data.fetchedAtUtc,
            objects: data.objects,
            conjunctions: data.conjunctions,
            ephemeris: data.ephemeris,
            sources: data.sources,
          });
          return;
        }
      }
    } catch {
      // Backend proxy unavailable (e.g., static Vercel deployment); fall through to direct browser feed.
    }

    try {
      const directFeed = await fetchDirectLiveOrbitalFeed();
      applyFeed(directFeed);
    } catch (err) {
      setFeedStatus((prev) => ({
        ...prev,
        isSyncing: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to sync live NASA/NORAD feed.',
      }));
    }
  }, []);

  useEffect(() => {
    void syncLiveFeed(false);
  }, [syncLiveFeed]);

  const objectById = useMemo(
    () => new Map(objects.map((o) => [o.id, o])),
    [objects]
  );

  const filteredConjunctions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conjunctions.filter((event) => {
      if (sectorFilter !== 'All Sectors' && event.sector !== sectorFilter) {
        return false;
      }
      if (riskFilter !== 'All' && event.riskLevel !== riskFilter) {
        return false;
      }
      if (!q) return true;

      const primary = objectById.get(event.primaryObjectId);
      const secondary = objectById.get(event.secondaryObjectId);
      const haystack = [
        event.title,
        event.code,
        event.sector,
        event.riskLevel,
        event.trackingStatus,
        primary?.name,
        primary?.noradId,
        primary?.cosparId,
        secondary?.name,
        secondary?.noradId,
        secondary?.cosparId,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [conjunctions, searchQuery, sectorFilter, riskFilter, objectById]);

  const searchAndSectorObjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return objects.filter((obj) => {
      if (sectorFilter !== 'All Sectors' && obj.sector !== sectorFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        obj.name,
        obj.noradId,
        obj.cosparId,
        obj.sector,
        obj.operator,
        obj.kind,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [objects, searchQuery, sectorFilter]);

  const objectKindCounts = useMemo<Record<ObjectKindFilter, number>>(() => {
    let satellite = 0;
    let debris = 0;
    for (const obj of searchAndSectorObjects) {
      if (obj.kind === 'satellite') satellite += 1;
      else debris += 1;
    }
    return {
      all: searchAndSectorObjects.length,
      satellite,
      debris,
    };
  }, [searchAndSectorObjects]);

  const filteredObjects = useMemo(() => {
    if (objectKindFilter === 'all') return searchAndSectorObjects;
    if (objectKindFilter === 'satellite') {
      return searchAndSectorObjects.filter((obj) => obj.kind === 'satellite');
    }
    return searchAndSectorObjects.filter((obj) => obj.kind !== 'satellite');
  }, [searchAndSectorObjects, objectKindFilter]);

  const visibleObjectIds = useMemo(() => {
    const ids = new Set(filteredObjects.map((o) => o.id));
    if (objectKindFilter === 'all') {
      for (const c of filteredConjunctions) {
        ids.add(c.primaryObjectId);
        ids.add(c.secondaryObjectId);
      }
    }
    return ids;
  }, [filteredObjects, filteredConjunctions, objectKindFilter]);

  const visibleConjunctionIds = useMemo(() => {
    if (objectKindFilter === 'all') {
      return new Set(filteredConjunctions.map((c) => c.id));
    }
    return new Set(
      filteredConjunctions
        .filter(
          (c) =>
            visibleObjectIds.has(c.primaryObjectId) &&
            visibleObjectIds.has(c.secondaryObjectId)
        )
        .map((c) => c.id)
    );
  }, [filteredConjunctions, objectKindFilter, visibleObjectIds]);

  const highRiskCount = useMemo(
    () => conjunctions.filter((c) => c.riskLevel === 'High Risk').length,
    [conjunctions]
  );

  const handleObjectKindChange = useCallback(
    (nextKind: ObjectKindFilter) => {
      setObjectKindFilter(nextKind);
      if (nextKind === 'all') return;

      const matchesKind = (obj: OrbitalObject | undefined) => {
        if (!obj) return false;
        return nextKind === 'satellite'
          ? obj.kind === 'satellite'
          : obj.kind !== 'satellite';
      };

      setActiveSelection((prev) => {
        if (!prev) return null;
        if (prev.type === 'object') {
          return matchesKind(objectById.get(prev.objectId)) ? prev : null;
        }
        const conj = conjunctions.find((c) => c.id === prev.eventId);
        if (!conj) return null;
        return matchesKind(objectById.get(conj.primaryObjectId)) &&
          matchesKind(objectById.get(conj.secondaryObjectId))
          ? prev
          : null;
      });
      setActiveSimulation((prev) => {
        if (!prev) return null;
        const conj = conjunctions.find((c) => c.id === prev.input.eventId);
        if (!conj) return null;
        return matchesKind(objectById.get(conj.primaryObjectId)) &&
          matchesKind(objectById.get(conj.secondaryObjectId))
          ? prev
          : null;
      });
    },
    [conjunctions, objectById]
  );

  const handleFocusConjunction = useCallback(
    (eventId: string) => {
      setFppObjectId(null);
      setObjectKindFilter('all');
      setActiveSelection({ type: 'conjunction', eventId });
      setActiveSimulation((prev) =>
        prev && prev.input.eventId === eventId ? prev : null
      );
      const event = conjunctions.find((c) => c.id === eventId);
      if (event) {
        recordCollisionInHistory(
          event,
          activeSimulation?.input.eventId === eventId ? activeSimulation : null
        );
      }
      setFlyToRequest({
        kind: 'conjunction',
        id: eventId,
        nonce: Date.now() + Math.random(),
      });
    },
    [activeSimulation, conjunctions, recordCollisionInHistory]
  );

  const handleFocusObject = useCallback((objectId: string) => {
    setFppObjectId(null);
    setActiveSelection({ type: 'object', objectId });
    setActiveSimulation(null);
    setFlyToRequest({
      kind: 'object',
      id: objectId,
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleSelectFromViewport = useCallback(
    (selection: ActiveSelection) => {
      if (!selection) {
        setActiveSelection(null);
        return;
      }
      if (selection.type === 'conjunction') {
        handleFocusConjunction(selection.eventId);
      } else {
        handleFocusObject(selection.objectId);
      }
    },
    [handleFocusConjunction, handleFocusObject]
  );

  const handleFocusSector = useCallback((sector: OrbitalSector) => {
    setFlyToRequest({
      kind: 'sector',
      sector,
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleSectorChange = useCallback(
    (nextSector: OrbitalSector | 'All Sectors') => {
      setSectorFilter(nextSector);
      if (nextSector !== 'All Sectors') {
        setFlyToRequest({
          kind: 'sector',
          sector: nextSector,
          nonce: Date.now() + Math.random(),
        });
      } else {
        setFlyToRequest({
          kind: 'reset',
          nonce: Date.now() + Math.random(),
        });
      }
    },
    []
  );

  const handleResetView = useCallback(() => {
    setFppObjectId(null);
    setActiveSelection(null);
    setActiveSimulation(null);
    setFlyToRequest({
      kind: 'reset',
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setFppObjectId(null);
    setActiveSelection(null);
    setActiveSimulation(null);
  }, []);

  const handleSearchSubmit = useCallback(() => {
    if (filteredConjunctions.length > 0) {
      handleFocusConjunction(filteredConjunctions[0].id);
    } else if (filteredObjects.length > 0) {
      handleFocusObject(filteredObjects[0].id);
    }
  }, [filteredConjunctions, filteredObjects, handleFocusConjunction, handleFocusObject]);

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#0C141F] text-[#DBE3F3]">
      <TopBar
        totalObjects={objects.length}
        activeAlertsCount={conjunctions.length}
        highRiskCount={highRiskCount}
        feedStatus={feedStatus}
        ephemeris={ephemeris}
        sources={dataSources}
        sourcesOpen={sourcesOpen}
        onSourcesOpenChange={setSourcesOpen}
        onSyncLiveFeed={() => void syncLiveFeed(true)}
      />

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative overflow-hidden">
        <CommandRail
          activeSection={railSection}
          showShells={showShells}
          historyCount={collisionHistory.length}
          onSelectScreening={() => {
            setRailSection('screening');
            setFeedTab('collisions');
            setRiskFilter('All');
          }}
          onSelectFleet={() => {
            setRailSection('fleet');
            setFeedTab('catalog');
          }}
          onSelectMatrix={() => {
            setRailSection('matrix');
            setFeedTab('collisions');
            setRiskFilter('High Risk');
          }}
          onSelectHistory={() => {
            setRailSection('history');
            setFeedTab('history');
          }}
          onToggleLayers={() => {
            setRailSection('layers');
            setShowShells((prev) => !prev);
          }}
          onOpenSources={() => setSourcesOpen(true)}
          onSelectSimulator={() => {
            setRailSection('simulator');
            setInspectorMode('simulator');
            if (!activeSelection && conjunctions.length > 0) {
              handleFocusConjunction(conjunctions[0].id);
            }
          }}
        />

        <Sidebar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sectorFilter={sectorFilter}
          onSectorChange={handleSectorChange}
          onFocusSector={handleFocusSector}
          riskFilter={riskFilter}
          onRiskChange={setRiskFilter}
          objectKindFilter={objectKindFilter}
          onObjectKindChange={handleObjectKindChange}
          objectKindCounts={objectKindCounts}
          feedTab={feedTab}
          onFeedTabChange={(tab) => {
            setFeedTab(tab);
            setRailSection(
              tab === 'catalog'
                ? 'fleet'
                : tab === 'history'
                  ? 'history'
                  : 'screening'
            );
          }}
          inspectorMode={inspectorMode}
          onInspectorModeChange={(mode) => {
            setInspectorMode(mode);
            if (mode === 'simulator') setRailSection('simulator');
          }}
          filteredConjunctions={filteredConjunctions}
          filteredObjects={filteredObjects}
          allConjunctions={conjunctions}
          allObjects={objects}
          collisionHistory={collisionHistory}
          onClearHistory={handleClearHistory}
          onEnterFpp={handleEnterFpp}
          activeSelection={activeSelection}
          activeSimulation={activeSimulation}
          onSimulationChange={handleSimulationChange}
          onFocusConjunction={handleFocusConjunction}
          onFocusObject={handleFocusObject}
          onClearSelection={handleClearSelection}
          onSearchSubmit={handleSearchSubmit}
          feedStatus={feedStatus}
          onSyncLiveFeed={() => void syncLiveFeed(true)}
        />

        <main
          aria-label="3D Orbital Debris Viewport"
          className="w-full h-[42dvh] min-h-[240px] shrink-0 lg:shrink lg:h-full lg:w-auto lg:flex-1 relative min-w-0 bg-[#070F19] order-1 lg:order-none"
        >
          <OrbitalViewport
            objects={objects}
            conjunctions={conjunctions}
            visibleObjectIds={visibleObjectIds}
            visibleConjunctionIds={visibleConjunctionIds}
            activeSelection={activeSelection}
            activeSimulation={activeSimulation}
            onSelect={handleSelectFromViewport}
            flyToRequest={flyToRequest}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((prev) => !prev)}
            onResumePlay={() => setIsPlaying(true)}
            showShells={showShells}
            onToggleShells={() => setShowShells((prev) => !prev)}
            showDebrisCloud={objectKindFilter !== 'satellite'}
            onResetView={handleResetView}
            ephemeris={ephemeris}
            fppObjectId={fppObjectId}
            onEnterFpp={() => handleEnterFpp()}
            onExitFpp={handleExitFpp}
            onCycleDebrisFpp={handleCycleDebrisFpp}
          />
        </main>
      </div>
    </div>
  );
}

export default App;
