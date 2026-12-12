import React from 'react';
import { Crosshair, History, MapPin, Search, Trash2, X } from 'lucide-react';
import {
  ActiveManeuverSimulation,
  ActiveSelection,
  CollisionHistoryEntry,
  ConjunctionEvent,
  ObjectKindFilter,
  OrbitalObject,
  OrbitalSector,
  RiskFilter,
} from '../types/orbital';
import { SECTOR_NAMES } from '../data/orbitalData';
import {
  formatTcaCountdown,
  formatUtcAndPakistanTime,
} from '../three/orbitalMath';
import { EventInspector, RiskBadge } from './EventInspector';
import type { LiveFeedStatus } from '../App';

interface SidebarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sectorFilter: OrbitalSector | 'All Sectors';
  onSectorChange: (value: OrbitalSector | 'All Sectors') => void;
  onFocusSector: (sector: OrbitalSector) => void;
  riskFilter: RiskFilter;
  onRiskChange: (value: RiskFilter) => void;
  objectKindFilter: ObjectKindFilter;
  onObjectKindChange: (value: ObjectKindFilter) => void;
  objectKindCounts: Record<ObjectKindFilter, number>;
  feedTab: 'collisions' | 'catalog' | 'history';
  onFeedTabChange: (tab: 'collisions' | 'catalog' | 'history') => void;
  inspectorMode: 'telemetry' | 'simulator';
  onInspectorModeChange: (mode: 'telemetry' | 'simulator') => void;
  filteredConjunctions: ConjunctionEvent[];
  filteredObjects: OrbitalObject[];
  allConjunctions: ConjunctionEvent[];
  allObjects: OrbitalObject[];
  collisionHistory: CollisionHistoryEntry[];
  onClearHistory: () => void;
  onEnterFpp?: (objectId: string) => void;
  activeSelection: ActiveSelection;
  activeSimulation: ActiveManeuverSimulation | null;
  onSimulationChange: (sim: ActiveManeuverSimulation | null) => void;
  onFocusConjunction: (eventId: string) => void;
  onFocusObject: (objectId: string) => void;
  onClearSelection: () => void;
  onSearchSubmit: () => void;
  feedStatus: LiveFeedStatus;
  onSyncLiveFeed: () => void;
}

const RISK_TABS: RiskFilter[] = ['All', 'High Risk', 'Watch', 'Uncertain'];

const OBJECT_KIND_TABS: Array<{ id: ObjectKindFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'satellite', label: 'Satellites' },
  { id: 'debris', label: 'Debris' },
];

function getSeverityBarStyle(event: ConjunctionEvent): {
  widthPct: number;
  barClass: string;
} {
  const proximity = Math.max(
    18,
    Math.min(100, Math.round((1 - Math.min(event.missDistanceKm, 5) / 5) * 100))
  );
  if (event.riskLevel === 'High Risk') {
    return { widthPct: Math.max(76, proximity), barClass: 'bg-[#F43F5E]' };
  }
  if (event.riskLevel === 'Watch') {
    return { widthPct: Math.max(46, proximity), barClass: 'bg-[#F59E0B]' };
  }
  return { widthPct: Math.max(28, proximity), barClass: 'bg-[#A855F7]' };
}

export const Sidebar: React.FC<SidebarProps> = ({
  searchQuery,
  onSearchChange,
  sectorFilter,
  onSectorChange,
  onFocusSector,
  riskFilter,
  onRiskChange,
  objectKindFilter,
  onObjectKindChange,
  objectKindCounts,
  feedTab,
  onFeedTabChange,
  inspectorMode,
  onInspectorModeChange,
  filteredConjunctions,
  filteredObjects,
  allConjunctions,
  allObjects,
  collisionHistory,
  onClearHistory,
  onEnterFpp,
  activeSelection,
  activeSimulation,
  onSimulationChange,
  onFocusConjunction,
  onFocusObject,
  onClearSelection,
  onSearchSubmit,
  feedStatus,
  onSyncLiveFeed,
}) => {
  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    sectorFilter !== 'All Sectors' ||
    riskFilter !== 'All' ||
    objectKindFilter !== 'all';

  const handleResetFilters = () => {
    onSearchChange('');
    onSectorChange('All Sectors');
    onRiskChange('All');
    onObjectKindChange('all');
  };

  const formattedClocks = feedStatus.fetchedAtUtc
    ? formatUtcAndPakistanTime(new Date(feedStatus.fetchedAtUtc))
    : null;

  return (
    <aside
      aria-label="Orbital Screening"
      className="w-full flex-1 lg:flex-none lg:w-[340px] xl:w-[380px] min-h-0 lg:h-full bg-[#141C27] border-t lg:border-t-0 lg:border-r border-[#3C494D] flex flex-col z-10 order-2 lg:order-none"
    >
      {/* Top Screening Controls */}
      <div className="p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3 shrink-0 border-b border-[#3C494D]">
        {/* Section Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-[var(--font-display)] text-[16px] font-semibold text-[#DBE3F3] uppercase tracking-[0.06em] whitespace-nowrap">
                Orbital Screening
              </h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-[11px] font-medium text-[#66E2FF] hover:text-[#33D8F9] transition-colors shrink-0 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  feedStatus.isLive
                    ? 'bg-[#4EDEA3]'
                    : feedStatus.isSyncing
                      ? 'bg-[#F59E0B] animate-pulse'
                      : 'bg-[#859397]'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] text-[#BBC9CD] tabular-nums truncate">
                {feedStatus.isSyncing
                  ? 'Connecting to NASA / NORAD...'
                  : feedStatus.isLive && formattedClocks
                    ? `NASA / NORAD Live · ${formattedClocks.pktTimeShort} PKT`
                    : feedStatus.source}
              </span>
            </div>
          </div>

          {formattedClocks && (
            <span className="px-2 py-1 rounded-[4px] bg-[#232A36] border border-[#3C494D] font-mono text-[11px] text-[#66E2FF] tabular-nums whitespace-nowrap shrink-0">
              {formattedClocks.utcTimeShort} UTC
            </span>
          )}
        </div>

        {feedStatus.error && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#FFDDB8] bg-[#653E00] border border-[#F59E0B]/40 rounded-[6px] px-2.5 py-1.5">
            <span className="truncate">{feedStatus.error}</span>
            <button
              type="button"
              onClick={onSyncLiveFeed}
              className="text-[#FFB95F] hover:text-white font-semibold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Search Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="relative"
        >
          <Search
            className="w-3.5 h-3.5 text-[#859397] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search object, NORAD ID, or sector..."
            aria-label="Search orbital objects, IDs, or sectors"
            className="w-full pl-9 pr-8 py-2 rounded-[6px] bg-[#070F19] text-[#DBE3F3] placeholder-[#859397] border border-[#3C494D] text-[12px] focus:border-[#66E2FF] focus:ring-1 focus:ring-[#66E2FF] focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#BBC9CD] hover:text-[#DBE3F3] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {/* Sector Select */}
        <div className="flex items-center gap-2">
          <select
            value={sectorFilter}
            onChange={(e) =>
              onSectorChange(e.target.value as OrbitalSector | 'All Sectors')
            }
            aria-label="Filter by orbital sector"
            className="flex-1 min-w-0 px-3 py-2 rounded-[6px] bg-[#18202B] text-[#DBE3F3] border border-[#3C494D] text-[12px] focus:border-[#66E2FF] focus:ring-1 focus:ring-[#66E2FF] focus:outline-none cursor-pointer"
          >
            <option value="All Sectors" className="bg-[#141C27]">
              All Orbital Sectors ({allObjects.length} Objects)
            </option>
            {SECTOR_NAMES.map((sector) => (
              <option key={sector} value={sector} className="bg-[#141C27]">
                {sector}
              </option>
            ))}
          </select>

          {sectorFilter !== 'All Sectors' && (
            <button
              type="button"
              onClick={() => onFocusSector(sectorFilter)}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-medium text-[#66E2FF] bg-[#232A36] border border-[#66E2FF]/60 hover:border-[#66E2FF] rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={`Fly camera to ${sectorFilter}`}
            >
              <MapPin className="w-3 h-3" />
              <span>View</span>
            </button>
          )}
        </div>

        {/* Risk Filter Segmented Pills */}
        <div
          role="group"
          aria-label="Risk severity filter"
          className="grid grid-cols-4 gap-1 p-1 rounded-[6px] bg-[#070F19] border border-[#3C494D]"
        >
          {RISK_TABS.map((tab) => {
            const active = riskFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onRiskChange(tab)}
                className={`px-1 py-1 rounded-[4px] text-[11px] font-medium text-center transition-colors whitespace-nowrap truncate cursor-pointer ${
                  active
                    ? 'bg-[#232A36] text-[#66E2FF]'
                    : 'bg-transparent text-[#BBC9CD] hover:text-[#DBE3F3]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Horizontal View Tabs */}
        <div
          role="tablist"
          aria-label="Orbital screening lists"
          className="flex items-center gap-4 sm:gap-5 border-b border-[#3C494D] -mb-3 sm:-mb-4 pb-0 overflow-x-auto no-scrollbar"
        >
          <button
            role="tab"
            type="button"
            aria-selected={feedTab === 'collisions'}
            onClick={() => onFeedTabChange('collisions')}
            className={`pb-2.5 border-b-2 text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              feedTab === 'collisions'
                ? 'border-[#66E2FF] text-[#DBE3F3]'
                : 'border-transparent text-[#BBC9CD] hover:text-[#DBE3F3]'
            }`}
          >
            <span>Possible Collisions</span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                feedTab === 'collisions' ? 'text-[#66E2FF]' : 'text-[#BBC9CD]'
              }`}
            >
              {filteredConjunctions.length}
            </span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={feedTab === 'catalog'}
            onClick={() => onFeedTabChange('catalog')}
            className={`pb-2.5 border-b-2 text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              feedTab === 'catalog'
                ? 'border-[#66E2FF] text-[#DBE3F3]'
                : 'border-transparent text-[#BBC9CD] hover:text-[#DBE3F3]'
            }`}
          >
            <span>Tracked Objects</span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                feedTab === 'catalog' ? 'text-[#66E2FF]' : 'text-[#BBC9CD]'
              }`}
            >
              {filteredObjects.length}
            </span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={feedTab === 'history'}
            onClick={() => onFeedTabChange('history')}
            className={`pb-2.5 border-b-2 text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              feedTab === 'history'
                ? 'border-[#66E2FF] text-[#DBE3F3]'
                : 'border-transparent text-[#BBC9CD] hover:text-[#DBE3F3]'
            }`}
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>History</span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                feedTab === 'history' ? 'text-[#66E2FF]' : 'text-[#BBC9CD]'
              }`}
            >
              {collisionHistory.length}
            </span>
          </button>
        </div>
      </div>

      {/* Scrollable Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto scroll-smooth-panel p-3 sm:p-4 flex flex-col gap-3">
        {feedTab === 'collisions' ? (
          filteredConjunctions.length === 0 ? (
            <div className="p-5 text-center space-y-2 bg-[#18202B] border border-[#3C494D] rounded-[10px]">
              <p className="text-[12px] text-[#BBC9CD]">
                No conjunction alerts match the active search or filters.
              </p>
              {filteredObjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => onFeedTabChange('catalog')}
                  className="text-[12px] font-medium text-[#66E2FF] hover:text-[#33D8F9] underline underline-offset-4 cursor-pointer"
                >
                  View {filteredObjects.length} matching tracked objects
                </button>
              )}
            </div>
          ) : (
            filteredConjunctions.map((event) => {
              const isSelected =
                activeSelection?.type === 'conjunction' &&
                activeSelection.eventId === event.id;
              const severity = getSeverityBarStyle(event);

              return (
                <article
                  key={event.id}
                  className={`p-3 rounded-[10px] border flex flex-col gap-2 transition-colors duration-100 ${
                    isSelected
                      ? 'bg-[#232A36] border-[#66E2FF]'
                      : event.riskLevel === 'High Risk'
                        ? 'bg-[#232A36] border-[#3C494D] hover:border-[#66E2FF]'
                        : 'bg-[#18202B] border-[#3C494D] hover:border-[#66E2FF]'
                  }`}
                >
                  <header className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFocusConjunction(event.id)}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <h3 className="font-[var(--font-display)] text-[14px] font-semibold text-[#DBE3F3] leading-snug hover:text-[#66E2FF] transition-colors">
                        {event.title}
                      </h3>
                    </button>
                    <RiskBadge risk={event.riskLevel} />
                  </header>

                  <div className="flex flex-col gap-1.5">
                    <p className="font-mono text-[11px] text-[#BBC9CD] tabular-nums">
                      {event.sector} ·{' '}
                      <span className="text-[#66E2FF]">
                        {formatTcaCountdown(event.tcaMinutes)}
                      </span>{' '}
                      · Miss {event.missDistanceKm.toFixed(2)} km
                    </p>
                    <div className="w-full h-1.5 rounded-full bg-[#070F19] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${severity.barClass}`}
                        style={{ width: `${severity.widthPct}%` }}
                      />
                    </div>
                  </div>

                  <footer className="flex items-center justify-between gap-2 pt-2 border-t border-[#3C494D]">
                    <span className="font-mono text-[11px] text-[#BBC9CD] tabular-nums truncate">
                      {event.code} · {event.relativeVelocityKmS.toFixed(1)} km/s
                    </span>
                    <button
                      type="button"
                      onClick={() => onFocusConjunction(event.id)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-[#66E2FF] text-[#003640] border-[#66E2FF]'
                          : 'bg-[#18202B] text-[#66E2FF] border-[#3C494D] hover:border-[#66E2FF]'
                      }`}
                    >
                      <Crosshair className="w-3 h-3" aria-hidden="true" />
                      <span>Focus</span>
                    </button>
                  </footer>
                </article>
              );
            })
          )
        ) : feedTab === 'history' ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-[var(--font-display)] text-[13px] font-semibold text-[#DBE3F3]">
                  Last 2 Collisions
                </h3>
                <p className="text-[11px] text-[#BBC9CD]">
                  Saved locally across refreshes
                </p>
              </div>
              {collisionHistory.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#18202B] text-[#FFB2B7] border border-[#3C494D] hover:border-[#FFB2B7]/60 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {collisionHistory.length === 0 ? (
              <div className="p-5 text-center space-y-2 bg-[#18202B] border border-[#3C494D] rounded-[10px]">
                <History className="w-5 h-5 text-[#859397] mx-auto" aria-hidden="true" />
                <p className="text-[12px] text-[#BBC9CD]">
                  No collision history yet. Focus any conjunction event to record its telemetry snapshot here.
                </p>
              </div>
            ) : (
              collisionHistory.map((entry, idx) => {
                const isSelected =
                  activeSelection?.type === 'conjunction' &&
                  activeSelection.eventId === entry.eventId;
                const savedTime = new Date(entry.viewedAtUtc);
                const savedLabel = Number.isNaN(savedTime.getTime())
                  ? entry.viewedAtUtc
                  : savedTime.toISOString().slice(11, 19) + ' UTC';
                const eventExists = allConjunctions.some(
                  (c) => c.id === entry.eventId
                );

                return (
                  <article
                    key={`${entry.eventId}-${entry.viewedAtUtc}`}
                    className={`p-3 rounded-[10px] border flex flex-col gap-2.5 transition-colors ${
                      isSelected
                        ? 'bg-[#232A36] border-[#66E2FF]'
                        : 'bg-[#18202B] border-[#3C494D] hover:border-[#66E2FF]/70'
                    }`}
                  >
                    <header className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#66E2FF]">
                          <span>#{idx + 1} · {entry.code}</span>
                          <span className="text-[#3C494D]" aria-hidden="true">·</span>
                          <span className="text-[#BBC9CD] tabular-nums">{savedLabel}</span>
                        </div>
                        <h4 className="font-[var(--font-display)] text-[14px] font-semibold text-[#DBE3F3] leading-snug mt-0.5">
                          {entry.title}
                        </h4>
                      </div>
                      <RiskBadge risk={entry.riskLevel} />
                    </header>

                    <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                      <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                        <span className="block text-[10px] text-[#BBC9CD] font-sans">Miss Dist.</span>
                        <span className="text-[#DBE3F3] font-bold tabular-nums">
                          {entry.missDistanceKm.toFixed(2)} km
                        </span>
                      </div>
                      <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                        <span className="block text-[10px] text-[#BBC9CD] font-sans">Rel. Vel.</span>
                        <span className="text-[#DBE3F3] font-bold tabular-nums">
                          {entry.relativeVelocityKmS.toFixed(2)} km/s
                        </span>
                      </div>
                      <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                        <span className="block text-[10px] text-[#BBC9CD] font-sans">Prob.</span>
                        <span className="text-[#66E2FF] font-bold tabular-nums">
                          {(entry.collisionProbability * 100).toFixed(3)}%
                        </span>
                      </div>
                      <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                        <span className="block text-[10px] text-[#BBC9CD] font-sans">TCA</span>
                        <span className="text-[#DBE3F3] font-bold tabular-nums">
                          {formatTcaCountdown(entry.tcaMinutes)}
                        </span>
                      </div>
                    </div>

                    {entry.simulatedMissKm !== undefined && (
                      <div className="px-2.5 py-1.5 rounded-[4px] bg-[#005236]/40 border border-[#4EDEA3]/35 text-[11px] font-mono text-[#6FFBBE] flex items-center justify-between gap-2">
                        <span className="font-sans">Burn Sim Miss</span>
                        <span className="font-bold tabular-nums">
                          {entry.missDistanceKm.toFixed(2)} → {entry.simulatedMissKm.toFixed(2)} km
                          {entry.simulatedRiskLevel ? ` · ${entry.simulatedRiskLevel}` : ''}
                        </span>
                      </div>
                    )}

                    <footer className="flex items-center justify-between gap-2 pt-2 border-t border-[#3C494D]">
                      <span className="font-mono text-[11px] text-[#BBC9CD] truncate">
                        {entry.sector}
                      </span>
                      <button
                        type="button"
                        disabled={!eventExists}
                        onClick={() => onFocusConjunction(entry.eventId)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          eventExists
                            ? 'bg-[#232A36] text-[#66E2FF] border-[#66E2FF]/60 hover:border-[#66E2FF] cursor-pointer'
                            : 'bg-[#18202B] text-[#859397] border-[#3C494D] cursor-not-allowed'
                        }`}
                      >
                        <Crosshair className="w-3 h-3" aria-hidden="true" />
                        <span>{eventExists ? 'Restore / Focus' : 'Archived'}</span>
                      </button>
                    </footer>
                  </article>
                );
              })
            )}
          </div>
        ) : (
          <>
            {/* Object Type Filter */}
            <div
              role="group"
              aria-label="Filter tracked objects by type"
              className="grid grid-cols-3 gap-1 p-1 bg-[#070F19] border border-[#3C494D] rounded-[6px]"
            >
              {OBJECT_KIND_TABS.map((tab) => {
                const active = objectKindFilter === tab.id;
                const count = objectKindCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onObjectKindChange(tab.id)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#232A36] text-[#66E2FF]'
                        : 'text-[#BBC9CD] hover:text-[#DBE3F3]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono tabular-nums text-[10px] opacity-85">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {filteredObjects.length === 0 ? (
              <div className="p-5 text-center text-[12px] text-[#BBC9CD] bg-[#18202B] border border-[#3C494D] rounded-[10px]">
                No cataloged objects match the current filter.
              </div>
            ) : (
              filteredObjects.map((obj) => {
                const isSelected =
                  activeSelection?.type === 'object' &&
                  activeSelection.objectId === obj.id;
                const isSat = obj.kind === 'satellite';
                return (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => onFocusObject(obj.id)}
                    className={`w-full text-left p-3 rounded-[10px] border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#232A36] border-[#66E2FF]'
                        : 'bg-[#18202B] border-[#3C494D] hover:border-[#66E2FF]'
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-[var(--font-display)] text-[14px] font-semibold text-[#DBE3F3] truncate">
                        {obj.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#BBC9CD] tabular-nums truncate">
                        NORAD {obj.noradId} · {obj.altitudeKm.toLocaleString()} km {obj.sector}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-[4px] text-[11px] font-medium shrink-0 ${
                        isSat
                          ? 'bg-[#005236] text-[#6FFBBE]'
                          : 'bg-[#653E00] text-[#FFDDB8]'
                      }`}
                    >
                      {isSat ? 'Nominal' : 'Debris'}
                    </span>
                  </button>
                );
              })
            )}
          </>
        )}
      </div>

      {/* Docked Selected Event Inspector */}
      <EventInspector
        activeSelection={activeSelection}
        conjunctions={allConjunctions}
        objects={allObjects}
        activeSimulation={activeSimulation}
        inspectorMode={inspectorMode}
        onInspectorModeChange={onInspectorModeChange}
        onSimulationChange={onSimulationChange}
        onFocusConjunction={onFocusConjunction}
        onFocusObject={onFocusObject}
        onClearSelection={onClearSelection}
        onEnterFpp={onEnterFpp}
      />
    </aside>
  );
};
