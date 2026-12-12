import React from 'react';
import { Database, RefreshCw, Sun, X } from 'lucide-react';
import type { LiveFeedStatus } from '../App';
import type { DataSourceAttribution, EarthEphemeris } from '../types/orbital';
import { formatUtcAndPakistanTime } from '../three/orbitalMath';

interface TopBarProps {
  totalObjects: number;
  activeAlertsCount: number;
  highRiskCount: number;
  feedStatus: LiveFeedStatus;
  ephemeris: EarthEphemeris | null;
  sources: DataSourceAttribution[];
  sourcesOpen: boolean;
  onSourcesOpenChange: (open: boolean) => void;
  onSyncLiveFeed: () => void;
}

function formatCoord(val: number, posLabel: string, negLabel: string): string {
  const dir = val >= 0 ? posLabel : negLabel;
  return `${Math.abs(val).toFixed(2)}°${dir}`;
}

export const TopBar: React.FC<TopBarProps> = ({
  totalObjects,
  activeAlertsCount,
  highRiskCount,
  feedStatus,
  ephemeris,
  sources,
  sourcesOpen,
  onSourcesOpenChange,
  onSyncLiveFeed,
}) => {
  return (
    <>
      <header className="h-14 shrink-0 bg-[#070F19] border-b border-[#3C494D] px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-4 z-20 min-w-0">
        {/* Left Brand Block */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[6px] bg-[#232A36] border border-[#66E2FF] flex items-center justify-center text-[#66E2FF] shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.5" />
              <ellipse
                cx="12"
                cy="12"
                rx="11"
                ry="4.5"
                transform="rotate(-25 12 12)"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle cx="12" cy="12" r="2" fill="currentColor" />
            </svg>
          </div>
          <div className="flex flex-col min-w-0 leading-none">
            <h1 className="font-[var(--font-display)] text-[14px] sm:text-[16px] font-semibold text-[#DBE3F3] tracking-[0.06em] uppercase whitespace-nowrap truncate">
              AEGIS SOVEREIGN
            </h1>
            <span className="hidden sm:block font-mono text-[10px] text-[#66E2FF] tracking-[0.14em] uppercase mt-1 whitespace-nowrap truncate">
              Orbital Command &amp; Planetary Telemetry
            </span>
          </div>
        </div>

        {/* Right Telemetry Counters + Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden xl:flex items-center gap-3 px-3 py-1 rounded-[6px] bg-[#18202B] border border-[#3C494D] text-[11px] shrink-0">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-mono text-[#DBE3F3] font-bold tabular-nums">
                {totalObjects}
              </span>
              <span className="text-[#BBC9CD]">tracked objects</span>
            </div>
            <span className="text-[#3C494D]" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-mono text-[#DBE3F3] font-bold tabular-nums">
                {activeAlertsCount}
              </span>
              <span className="text-[#BBC9CD]">conjunctions</span>
            </div>
            <span className="text-[#3C494D]" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-mono text-[#FFB2B7] font-bold tabular-nums">
                {highRiskCount}
              </span>
              <span className="text-[#FFB2B7]">high risk</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSourcesOpenChange(true)}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-[6px] bg-[#232A36] text-[#DBE3F3] border border-[#3C494D] text-[12px] font-medium transition-colors duration-150 hover:border-[#66E2FF] hover:text-[#66E2FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66E2FF] whitespace-nowrap cursor-pointer"
              title="View NASA & NORAD live data sources and ephemeris telemetry"
              aria-label="NASA Sources"
            >
              <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">NASA Sources</span>
            </button>

            <button
              type="button"
              onClick={onSyncLiveFeed}
              disabled={feedStatus.isSyncing}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-[6px] bg-[#66E2FF] text-[#003640] text-[12px] font-semibold transition-colors duration-150 hover:bg-[#33D8F9] active:bg-[#00BBDA] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66E2FF] whitespace-nowrap cursor-pointer"
              title="Refresh live NASA/JPL Horizons & NORAD CelesTrak orbital catalog"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${feedStatus.isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {feedStatus.isSyncing ? (
                  'Syncing'
                ) : (
                  <>
                    Sync<span className="hidden sm:inline"> Live Feed</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </div>
      </header>

      {sourcesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070F19]/80 p-4"
          onClick={() => onSourcesOpenChange(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="NASA Data Sources and Real-Time Sync Details"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[12px] border border-[#3C494D] bg-[#141C27] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#3C494D] bg-[#070F19]">
              <div>
                <h2 className="font-[var(--font-display)] text-[14px] font-semibold uppercase tracking-[0.06em] text-[#DBE3F3]">
                  Real-Time NASA &amp; Astrodynamics Data Sources
                </h2>
                <p className="text-[12px] text-[#BBC9CD] mt-0.5">
                  Earth rotation (IAU GMST), solar ephemeris, and satellite orbits are synced to live UTC.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSourcesOpenChange(false)}
                aria-label="Close sources dialog"
                className="p-1.5 text-[#BBC9CD] hover:text-[#DBE3F3] rounded-[6px] hover:bg-[#232A36] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {ephemeris && (
                <div className="rounded-[8px] border border-[#66E2FF]/40 bg-[#070F19] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#66E2FF]">
                      <Sun className="w-3.5 h-3.5 text-[#F59E0B]" />
                      <span>{ephemeris.source}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#BBC9CD]">
                      {(() => {
                        const c = formatUtcAndPakistanTime(new Date(ephemeris.timestampUtc));
                        return `${c.pktDate} ${c.pktClock} PKT · ${c.utcClock} UTC`;
                      })()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums pt-1">
                    <div className="p-2 rounded-[4px] bg-[#18202B] border border-[#3C494D]">
                      <div className="text-[#BBC9CD]">Subsolar Point</div>
                      <div className="text-[#DBE3F3] font-bold">
                        {formatCoord(ephemeris.subsolarLatDeg, 'N', 'S')}{' '}
                        {formatCoord(ephemeris.subsolarLonDeg, 'E', 'W')}
                      </div>
                    </div>
                    <div className="p-2 rounded-[4px] bg-[#18202B] border border-[#3C494D]">
                      <div className="text-[#BBC9CD]">Sun RA / Dec</div>
                      <div className="text-[#DBE3F3] font-bold">
                        {ephemeris.sunRightAscensionDeg.toFixed(1)}° /{' '}
                        {ephemeris.sunDeclinationDeg.toFixed(1)}°
                      </div>
                    </div>
                    <div className="p-2 rounded-[4px] bg-[#18202B] border border-[#3C494D]">
                      <div className="text-[#BBC9CD]">GMST Rotation</div>
                      <div className="text-[#DBE3F3] font-bold">
                        {ephemeris.gmstDeg.toFixed(2)}°
                      </div>
                    </div>
                    <div className="p-2 rounded-[4px] bg-[#18202B] border border-[#3C494D]">
                      <div className="text-[#BBC9CD]">Sun Distance</div>
                      <div className="text-[#DBE3F3] font-bold">
                        {ephemeris.sunDistanceAu.toFixed(4)} AU
                      </div>
                    </div>
                  </div>
                  {ephemeris.epicTelemetry && (
                    <div className="pt-2 border-t border-[#3C494D] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#BBC9CD]">
                      <span>
                        DSCOVR/EPIC Frame #{ephemeris.epicTelemetry.identifier}{' '}
                        · Sub-DSCOVR{' '}
                        {formatCoord(ephemeris.epicTelemetry.centroidLat, 'N', 'S')}{' '}
                        {formatCoord(ephemeris.epicTelemetry.centroidLon, 'E', 'W')}
                      </span>
                      <span className="font-mono text-[#DBE3F3]">
                        Range {ephemeris.epicTelemetry.dscovrDistanceKm.toLocaleString()} km
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                {sources.map((src) => (
                  <div
                    key={src.name}
                    className="rounded-[8px] border border-[#3C494D] bg-[#18202B] p-3.5 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[#DBE3F3]">
                        {src.name}
                      </span>
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-[4px] font-bold ${
                          src.status === 'live'
                            ? 'text-[#6FFBBE] bg-[#005236]'
                            : src.status === 'bundled'
                              ? 'text-[#66E2FF] bg-[#0A4D74]'
                              : 'text-[#FFDDB8] bg-[#653E00]'
                        }`}
                      >
                        {src.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#BBC9CD]">{src.purpose}</div>
                    <div className="text-[11px] font-mono text-[#859397] truncate">
                      {src.provider} · {src.endpointOrDataset}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
