import { useCallback, useEffect, useMemo, useState } from 'react';
import { CONJUNCTION_EVENTS, ORBITAL_OBJECTS } from './data/orbitalData';
import {
  ActiveManeuverSimulation,
  ActiveSelection,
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

export interface LiveFeedStatus {
  source: string;
  fetchedAtUtc: string | null;
  isLive: boolean;
  isSyncing: boolean;
  error: string | null;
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
  const [feedTab, setFeedTab] = useState<'collisions' | 'catalog'>('collisions');
  const [inspectorMode, setInspectorMode] = useState<'telemetry' | 'simulator'>('telemetry');
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [railSection, setRailSection] = useState<RailSection>('screening');

  const syncLiveFeed = useCallback(async (forceRefresh = false) => {
    setFeedStatus((prev) => ({ ...prev, isSyncing: true, error: null }));
    try {
      const url = forceRefresh ? '/api/orbital-data?refresh=1' : '/api/orbital-data';
      const res = await fetch(url);
      const data = (await res.json().catch(() => ({}))) as {
        source?: string;
        fetchedAtUtc?: string;
        objects?: OrbitalObject[];
        conjunctions?: ConjunctionEvent[];
        ephemeris?: EarthEphemeris;
        sources?: DataSourceAttribution[];
        error?: string;
      };

      if (!res.ok || !Array.isArray(data.objects) || !Array.isArray(data.conjunctions)) {
        throw new Error(data.error || `Feed request failed (${res.status}).`);
      }

      setObjects(data.objects);
      setConjunctions(data.conjunctions);
      if (data.ephemeris) {
        setEphemeris(data.ephemeris);
      }
      if (Array.isArray(data.sources) && data.sources.length > 0) {
        setDataSources(data.sources);
      }
      setActiveSimulation(null);
      setActiveSelection((prev) => {
        if (
          prev?.type === 'conjunction' &&
          data.conjunctions!.some((c) => c.id === prev.eventId)
        ) {
          return prev;
        }
        if (
          prev?.type === 'object' &&
          data.objects!.some((o) => o.id === prev.objectId)
        ) {
          return prev;
        }
        return data.conjunctions!.length > 0
          ? { type: 'conjunction', eventId: data.conjunctions![0].id }
          : null;
      });

      setFeedStatus({
        source: data.source || 'NASA/JPL Horizons + NORAD GP Feed',
        fetchedAtUtc: data.fetchedAtUtc || new Date().toISOString(),
        isLive: true,
        isSyncing: false,
        error: null,
      });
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

  const handleFocusConjunction = useCallback((eventId: string) => {
    setObjectKindFilter('all');
    setActiveSelection({ type: 'conjunction', eventId });
    setActiveSimulation((prev) =>
      prev && prev.input.eventId === eventId ? prev : null
    );
    setFlyToRequest({
      kind: 'conjunction',
      id: eventId,
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleFocusObject = useCallback((objectId: string) => {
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
    setActiveSelection(null);
    setActiveSimulation(null);
    setFlyToRequest({
      kind: 'reset',
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleClearSelection = useCallback(() => {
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
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0C141F] text-[#DBE3F3]">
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

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
        <CommandRail
          activeSection={railSection}
          showShells={showShells}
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
            setRailSection(tab === 'catalog' ? 'fleet' : 'screening');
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
          activeSelection={activeSelection}
          activeSimulation={activeSimulation}
          onSimulationChange={setActiveSimulation}
          onFocusConjunction={handleFocusConjunction}
          onFocusObject={handleFocusObject}
          onClearSelection={handleClearSelection}
          onSearchSubmit={handleSearchSubmit}
          feedStatus={feedStatus}
          onSyncLiveFeed={() => void syncLiveFeed(true)}
        />

        <main
          aria-label="3D Orbital Debris Viewport"
          className="flex-1 h-[54vh] lg:h-full relative min-w-0 min-h-0 bg-[#070F19] order-1 lg:order-none"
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
          />
        </main>
      </div>
    </div>
  );
}

export default App;
