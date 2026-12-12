import React from 'react';
import {
  Crosshair,
  Flame,
  Radio,
  Video,
  X,
} from 'lucide-react';
import {
  ActiveManeuverSimulation,
  ActiveSelection,
  ConjunctionEvent,
  OrbitalObject,
  RiskLevel,
} from '../types/orbital';
import { formatTcaCountdown } from '../three/orbitalMath';
import { ManeuverSimulator } from './ManeuverSimulator';

interface EventInspectorProps {
  activeSelection: ActiveSelection;
  conjunctions: ConjunctionEvent[];
  objects: OrbitalObject[];
  activeSimulation: ActiveManeuverSimulation | null;
  inspectorMode: 'telemetry' | 'simulator';
  onInspectorModeChange: (mode: 'telemetry' | 'simulator') => void;
  onSimulationChange: (sim: ActiveManeuverSimulation | null) => void;
  onFocusConjunction: (eventId: string) => void;
  onFocusObject: (objectId: string) => void;
  onClearSelection: () => void;
  onEnterFpp?: (objectId: string) => void;
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  if (risk === 'High Risk') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-[#92002A] text-[#FFDADB] text-[11px] font-medium whitespace-nowrap shrink-0">
        High Risk
      </span>
    );
  }
  if (risk === 'Watch') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-[#653E00] text-[#FFDDB8] text-[11px] font-medium whitespace-nowrap shrink-0">
        Watch
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-[#490080] text-[#E5C7FF] text-[11px] font-medium whitespace-nowrap shrink-0">
      Uncertain
    </span>
  );
}

export const EventInspector: React.FC<EventInspectorProps> = ({
  activeSelection,
  conjunctions,
  objects,
  activeSimulation,
  inspectorMode,
  onInspectorModeChange,
  onSimulationChange,
  onFocusConjunction,
  onFocusObject,
  onClearSelection,
  onEnterFpp,
}) => {
  const selectedEvent =
    activeSelection?.type === 'conjunction'
      ? conjunctions.find((c) => c.id === activeSelection.eventId) ?? null
      : null;

  const selectedObject =
    activeSelection?.type === 'object'
      ? objects.find((o) => o.id === activeSelection.objectId) ?? null
      : null;

  if (!selectedEvent && !selectedObject) {
    return (
      <section
        aria-label="Selected Event Inspector"
        className="shrink-0 p-4 bg-[#18202B] border-t border-[#3C494D] flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-[var(--font-display)] text-[14px] font-semibold text-[#DBE3F3]">
            Selected Event Inspector
          </h2>
          <span className="font-mono text-[11px] text-[#BBC9CD]">Idle</span>
        </div>
        <p className="text-[12px] text-[#BBC9CD] leading-relaxed text-pretty">
          Select a conjunction alert or click any satellite, debris fragment, or risk marker in the 3D viewport to inspect orbital parameters.
        </p>
      </section>
    );
  }

  if (selectedEvent) {
    const primary = objects.find((o) => o.id === selectedEvent.primaryObjectId);
    const secondary = objects.find((o) => o.id === selectedEvent.secondaryObjectId);
    const staleHours = Math.round(selectedEvent.lastUpdateMinutesAgo / 60);
    const hasActiveSimForEvent =
      activeSimulation?.input.eventId === selectedEvent.id;

    return (
      <section
        aria-label="Selected Event Inspector"
        className={`shrink-0 p-3 sm:p-4 bg-[#18202B] border-t border-[#3C494D] overflow-y-auto scroll-smooth-panel flex flex-col gap-2.5 transition-all ${
          inspectorMode === 'simulator' ? 'max-h-[54%]' : 'max-h-[42%]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="text-[#66E2FF] font-bold">{selectedEvent.code}</span>
              <span className="text-[#3C494D]" aria-hidden="true">·</span>
              <span className="text-[#BBC9CD] truncate">{selectedEvent.sector}</span>
            </div>
            <h2 className="font-[var(--font-display)] text-[14px] font-semibold text-[#DBE3F3] leading-snug mt-0.5">
              {selectedEvent.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClearSelection}
            className="p-1 text-[#BBC9CD] hover:text-[#DBE3F3] hover:bg-[#232A36] rounded-[4px] transition-colors shrink-0 cursor-pointer"
            title="Clear selection"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-mode toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#070F19] border border-[#3C494D] rounded-[6px]">
          <button
            type="button"
            onClick={() => onInspectorModeChange('telemetry')}
            className={`px-2 py-1 text-[11px] font-medium rounded-[4px] transition-colors cursor-pointer ${
              inspectorMode === 'telemetry'
                ? 'bg-[#232A36] text-[#66E2FF]'
                : 'text-[#BBC9CD] hover:text-[#DBE3F3]'
            }`}
          >
            Telemetry
          </button>
          <button
            type="button"
            onClick={() => onInspectorModeChange('simulator')}
            className={`inline-flex items-center justify-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-[4px] transition-colors cursor-pointer ${
              inspectorMode === 'simulator'
                ? 'bg-[#232A36] text-[#66E2FF]'
                : 'text-[#BBC9CD] hover:text-[#DBE3F3]'
            }`}
          >
            <Flame className="w-3 h-3" aria-hidden="true" />
            <span>Maneuver Sim</span>
            {hasActiveSimForEvent && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#4EDEA3]" />
            )}
          </button>
        </div>

        {inspectorMode === 'simulator' ? (
          <ManeuverSimulator
            event={selectedEvent}
            primaryObject={primary}
            secondaryObject={secondary}
            activeSimulation={activeSimulation}
            onSimulationChange={onSimulationChange}
            onFocusConjunction={onFocusConjunction}
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <RiskBadge risk={selectedEvent.riskLevel} />
              <span className="font-mono text-[#BBC9CD] tabular-nums">
                {selectedEvent.trackingStatus}
                {selectedEvent.lastUpdateMinutesAgo >= 120
                  ? ` (${staleHours}h ago)`
                  : ` (${selectedEvent.lastUpdateMinutesAgo}m ago)`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                <span className="block text-[11px] text-[#BBC9CD]">Miss Distance</span>
                <span
                  className={`font-mono text-[13px] font-bold tabular-nums ${
                    selectedEvent.riskLevel === 'High Risk'
                      ? 'text-[#FFB2B7]'
                      : 'text-[#DBE3F3]'
                  }`}
                >
                  {selectedEvent.missDistanceKm.toFixed(2)} km
                </span>
              </div>
              <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                <span className="block text-[11px] text-[#BBC9CD]">Rel. Velocity</span>
                <span className="font-mono text-[13px] font-bold text-[#DBE3F3] tabular-nums">
                  {selectedEvent.relativeVelocityKmS.toFixed(2)} km/s
                </span>
              </div>
              <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                <span className="block text-[11px] text-[#BBC9CD]">Collision Prob.</span>
                <span className="font-mono text-[11px] text-[#66E2FF] font-bold tabular-nums">
                  {(selectedEvent.collisionProbability * 100).toFixed(3)}%
                </span>
              </div>
              <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
                <span className="block text-[11px] text-[#BBC9CD]">Time to TCA</span>
                <span className="font-mono text-[11px] text-[#DBE3F3] font-bold tabular-nums">
                  {formatTcaCountdown(selectedEvent.tcaMinutes)}
                </span>
              </div>
            </div>

            <p className="text-[12px] text-[#BBC9CD] leading-relaxed">
              {selectedEvent.advisorySummary}
            </p>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onInspectorModeChange('simulator')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-[#005236] text-[#6FFBBE] hover:bg-[#006C49] border border-[#4EDEA3]/40 rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Flame className="w-3 h-3" />
                <span>Simulate Burn</span>
              </button>
              <button
                type="button"
                onClick={() => onFocusConjunction(selectedEvent.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-[#232A36] text-[#66E2FF] border border-[#66E2FF]/60 hover:border-[#66E2FF] rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crosshair className="w-3 h-3" />
                <span>Focus</span>
              </button>
              {(() => {
                const fppTarget =
                  secondary && secondary.kind !== 'satellite'
                    ? secondary
                    : primary && primary.kind !== 'satellite'
                      ? primary
                      : secondary ?? primary;
                if (!fppTarget || !onEnterFpp) return null;
                return (
                  <button
                    type="button"
                    onClick={() => onEnterFpp(fppTarget.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-[#653E00] text-[#FFDDB8] hover:bg-[#7A4B00] border border-[#FFB95F]/50 rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title={`Ride first-person view on ${fppTarget.name}`}
                  >
                    <Video className="w-3 h-3" />
                    <span>Debris FPP</span>
                  </button>
                );
              })()}
              {primary && (
                <button
                  type="button"
                  onClick={() => onFocusObject(primary.id)}
                  className="px-2 py-1.5 text-[11px] font-medium text-[#DBE3F3] bg-[#232A36] hover:bg-[#2D3541] border border-[#3C494D] rounded-[6px] transition-colors whitespace-nowrap truncate max-w-[140px] cursor-pointer"
                >
                  {primary.name}
                </button>
              )}
              {secondary && (
                <button
                  type="button"
                  onClick={() => onFocusObject(secondary.id)}
                  className="px-2 py-1.5 text-[11px] font-medium text-[#DBE3F3] bg-[#232A36] hover:bg-[#2D3541] border border-[#3C494D] rounded-[6px] transition-colors whitespace-nowrap truncate max-w-[140px] cursor-pointer"
                >
                  {secondary.name}
                </button>
              )}
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Selected Event Inspector"
      className="shrink-0 p-3 sm:p-4 bg-[#18202B] border-t border-[#3C494D] max-h-[42%] overflow-y-auto scroll-smooth-panel flex flex-col gap-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span className="text-[#66E2FF] font-bold">
              NORAD {selectedObject!.noradId}
            </span>
            <span className="text-[#3C494D]" aria-hidden="true">·</span>
            <span className="text-[#BBC9CD]">{selectedObject!.cosparId}</span>
          </div>
          <h2 className="font-[var(--font-display)] text-[14px] font-semibold text-[#DBE3F3] leading-snug mt-0.5">
            {selectedObject!.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="p-1 text-[#BBC9CD] hover:text-[#DBE3F3] hover:bg-[#232A36] rounded-[4px] transition-colors shrink-0 cursor-pointer"
          title="Clear selection"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="capitalize text-[#DBE3F3] font-medium truncate">
          {selectedObject!.kind.replace('-', ' ')} · {selectedObject!.operator}
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[#4EDEA3] whitespace-nowrap shrink-0">
          <Radio className="w-3 h-3" aria-hidden="true" />
          {selectedObject!.trackingQuality}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
          <span className="block text-[11px] text-[#BBC9CD]">Altitude</span>
          <span className="font-mono text-[13px] font-bold text-[#DBE3F3] tabular-nums">
            {selectedObject!.altitudeKm.toLocaleString()} km
          </span>
        </div>
        <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
          <span className="block text-[11px] text-[#BBC9CD]">Inclination</span>
          <span className="font-mono text-[13px] font-bold text-[#DBE3F3] tabular-nums">
            {selectedObject!.inclinationDeg.toFixed(1)}°
          </span>
        </div>
        <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
          <span className="block text-[11px] text-[#BBC9CD]">Orbital Speed</span>
          <span className="font-mono text-[13px] font-bold text-[#DBE3F3] tabular-nums">
            {selectedObject!.velocityKmS.toFixed(2)} km/s
          </span>
        </div>
        <div className="p-2 rounded-[4px] bg-[#070F19] border border-[#3C494D]">
          <span className="block text-[11px] text-[#BBC9CD]">Radar Cross-Sec.</span>
          <span className="font-mono text-[13px] font-bold text-[#DBE3F3] tabular-nums">
            {selectedObject!.rcsM2.toFixed(2)} m²
          </span>
        </div>
      </div>

      <p className="text-[12px] text-[#BBC9CD] leading-relaxed">
        {selectedObject!.notes}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onFocusObject(selectedObject!.id)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#232A36] text-[#66E2FF] border border-[#66E2FF]/60 hover:border-[#66E2FF] rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>Focus Object</span>
        </button>
        {onEnterFpp && (
          <button
            type="button"
            onClick={() => onEnterFpp(selectedObject!.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#653E00] text-[#FFDDB8] hover:bg-[#7A4B00] border border-[#FFB95F]/50 rounded-[6px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={`Enter first-person perspective riding ${selectedObject!.name}`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>{selectedObject!.kind !== 'satellite' ? 'Enter FPP' : 'Object FPP'}</span>
          </button>
        )}
      </div>
    </section>
  );
};
