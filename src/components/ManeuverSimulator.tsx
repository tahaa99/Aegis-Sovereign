import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Flame,
  HelpCircle,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  ActiveManeuverSimulation,
  BurnDirection,
  ConjunctionEvent,
  ManeuverBurnInput,
  ManeuverSimulationResult,
  ManeuverTarget,
  OrbitalObject,
  SimulatedRiskStatus,
} from '../types/orbital';

interface ManeuverSimulatorProps {
  event: ConjunctionEvent;
  primaryObject?: OrbitalObject;
  secondaryObject?: OrbitalObject;
  activeSimulation: ActiveManeuverSimulation | null;
  onSimulationChange: (sim: ActiveManeuverSimulation | null) => void;
  onFocusConjunction: (eventId: string) => void;
}

const BURN_AXES: Array<{
  id: BurnDirection;
  label: string;
  axisCode: string;
}> = [
  { id: 'Prograde', label: 'Prograde', axisCode: '+V' },
  { id: 'Retrograde', label: 'Retrograde', axisCode: '-V' },
  { id: 'Normal', label: 'Normal', axisCode: '+N' },
  { id: 'Anti-Normal', label: 'Anti-Normal', axisCode: '-N' },
  { id: 'Radial-Out', label: 'Radial Out', axisCode: '+R' },
  { id: 'Radial-In', label: 'Radial In', axisCode: '-R' },
];

function SimulatedRiskBadge({ risk }: { risk: SimulatedRiskStatus }) {
  if (risk === 'Safe') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Safe Clearance</span>
      </span>
    );
  }
  if (risk === 'High Risk') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  if (risk === 'Watch') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Watch</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Uncertain</span>
    </span>
  );
}

export const ManeuverSimulator: React.FC<ManeuverSimulatorProps> = ({
  event,
  primaryObject,
  secondaryObject,
  activeSimulation,
  onSimulationChange,
  onFocusConjunction,
}) => {
  const defaultTarget: ManeuverTarget =
    primaryObject?.kind === 'satellite'
      ? 'primary'
      : secondaryObject?.kind === 'satellite'
        ? 'secondary'
        : 'primary';

  const [targetObject, setTargetObject] =
    useState<ManeuverTarget>(defaultTarget);
  const [burnDirection, setBurnDirection] = useState<BurnDirection>('Prograde');
  const [deltaVMS, setDeltaVMS] = useState<number>(0.45);
  const [leadTimeHours, setLeadTimeHours] = useState<number>(() =>
    Math.max(0.5, Math.min(12, Number((event.tcaMinutes / 60).toFixed(1))))
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const nextDefaultTarget: ManeuverTarget =
      primaryObject?.kind === 'satellite'
        ? 'primary'
        : secondaryObject?.kind === 'satellite'
          ? 'secondary'
          : 'primary';
    setTargetObject(nextDefaultTarget);
    setLeadTimeHours(
      Math.max(0.5, Math.min(12, Number((event.tcaMinutes / 60).toFixed(1))))
    );
    setErrorMsg(null);
  }, [event.id, event.tcaMinutes, primaryObject?.kind, secondaryObject?.kind]);

  const currentSimMatchesEvent =
    activeSimulation && activeSimulation.input.eventId === event.id
      ? activeSimulation
      : null;

  const selectedCraft =
    targetObject === 'secondary' ? secondaryObject : primaryObject;
  const isSelectedDerelict =
    selectedCraft && selectedCraft.kind !== 'satellite';

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!primaryObject || !secondaryObject) {
      setErrorMsg('Primary and secondary object telemetry required for simulation.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    const input: ManeuverBurnInput = {
      eventId: event.id,
      targetObject,
      burnDirection,
      deltaVMS,
      leadTimeHours,
    };

    try {
      const response = await fetch('/api/simulate-maneuver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conjunction: event,
          primaryObject,
          secondaryObject,
          targetObject,
          burnDirection,
          deltaVMS,
          leadTimeHours,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as Partial<
        ManeuverSimulationResult & { error?: string }
      >;

      if (!response.ok) {
        throw new Error(
          data.error ||
            `Simulation request failed with status ${response.status}.`
        );
      }

      onSimulationChange({
        input,
        result: data as ManeuverSimulationResult,
      });
      onFocusConjunction(event.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to run AI orbital maneuver simulation.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleRunSimulation} className="space-y-3">
      {/* Maneuvering Craft Selection */}
      <div>
        <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
          Maneuvering Craft
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {primaryObject && (
            <button
              type="button"
              onClick={() => setTargetObject('primary')}
              className={`px-2.5 py-1.5 text-left rounded-[6px] border text-[11px] transition-colors cursor-pointer ${
                targetObject === 'primary'
                  ? 'bg-[#232A36] border-[#66E2FF] text-[#DBE3F3]'
                  : 'bg-[#070F19] border-[#3C494D] text-[#BBC9CD] hover:text-[#DBE3F3]'
              }`}
            >
              <div className="font-medium truncate">{primaryObject.name}</div>
              <div className="text-[10px] font-mono text-[#859397] capitalize">
                {primaryObject.kind.replace('-', ' ')}
              </div>
            </button>
          )}
          {secondaryObject && (
            <button
              type="button"
              onClick={() => setTargetObject('secondary')}
              className={`px-2.5 py-1.5 text-left rounded-[6px] border text-[11px] transition-colors cursor-pointer ${
                targetObject === 'secondary'
                  ? 'bg-[#232A36] border-[#66E2FF] text-[#DBE3F3]'
                  : 'bg-[#070F19] border-[#3C494D] text-[#BBC9CD] hover:text-[#DBE3F3]'
              }`}
            >
              <div className="font-medium truncate">{secondaryObject.name}</div>
              <div className="text-[10px] font-mono text-[#859397] capitalize">
                {secondaryObject.kind.replace('-', ' ')}
              </div>
            </button>
          )}
        </div>
        {isSelectedDerelict && (
          <p className="mt-1.5 text-[11px] text-[#FFB95F] leading-snug">
            Selected object is non-maneuverable ({selectedCraft.kind.replace('-', ' ')}); simulation models a counterfactual or ADR tug impulse.
          </p>
        )}
      </div>

      {/* Burn Vector Axis */}
      <div>
        <label className="block text-[11px] font-medium text-[#BBC9CD] mb-1.5">
          Thrust Vector Axis (RIC Frame)
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {BURN_AXES.map((axis) => {
            const active = burnDirection === axis.id;
            return (
              <button
                key={axis.id}
                type="button"
                onClick={() => setBurnDirection(axis.id)}
                className={`px-2 py-1.5 rounded-[6px] border text-[11px] font-medium transition-colors flex items-center justify-between gap-1 cursor-pointer ${
                  active
                    ? 'bg-[#232A36] border-[#66E2FF] text-[#66E2FF]'
                    : 'bg-[#070F19] border-[#3C494D] text-[#DBE3F3] hover:border-[#859397]'
                }`}
              >
                <span className="truncate">{axis.label}</span>
                <span className="font-mono text-[10px] text-[#BBC9CD] shrink-0">
                  {axis.axisCode}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Delta-V & Lead Time Controls */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#070F19] border border-[#3C494D] rounded-[4px] px-2.5 py-2">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <label htmlFor="sim-deltav" className="text-[#BBC9CD]">
              Delta-V
            </label>
            <span className="font-mono tabular-nums font-bold text-[#66E2FF]">
              {deltaVMS.toFixed(2)} m/s
            </span>
          </div>
          <input
            id="sim-deltav"
            type="range"
            min={0.05}
            max={5.0}
            step={0.05}
            value={deltaVMS}
            onChange={(e) => setDeltaVMS(Number(e.target.value))}
            className="w-full accent-[#66E2FF] cursor-pointer"
          />
        </div>

        <div className="bg-[#070F19] border border-[#3C494D] rounded-[4px] px-2.5 py-2">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <label htmlFor="sim-leadtime" className="text-[#BBC9CD]">
              Lead Time
            </label>
            <span className="font-mono tabular-nums font-bold text-[#66E2FF]">
              T-{leadTimeHours.toFixed(1)}h
            </span>
          </div>
          <input
            id="sim-leadtime"
            type="range"
            min={0.5}
            max={12.0}
            step={0.5}
            value={leadTimeHours}
            onChange={(e) => setLeadTimeHours(Number(e.target.value))}
            className="w-full accent-[#66E2FF] cursor-pointer"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isLoading}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12px] font-semibold bg-[#66E2FF] hover:bg-[#33D8F9] active:bg-[#00BBDA] disabled:opacity-60 text-[#003640] rounded-[6px] transition-colors cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Predicting Trajectory...</span>
            </>
          ) : (
            <>
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Run AI Prediction</span>
            </>
          )}
        </button>

        {currentSimMatchesEvent && (
          <button
            type="button"
            onClick={() => onSimulationChange(null)}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors cursor-pointer"
            title="Clear simulated trajectory overlay"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md bg-rose-500/12 border border-rose-500/40 px-3 py-2 text-xs text-rose-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* AI Prediction Output */}
      {currentSimMatchesEvent && (
        <div className="rounded-xl bg-emerald-500/[0.07] backdrop-blur-md border border-emerald-400/35 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <SimulatedRiskBadge
              risk={currentSimMatchesEvent.result.newRiskLevel}
            />
            <span className="font-mono text-[10px] text-slate-400">
              {currentSimMatchesEvent.input.burnDirection} ·{' '}
              {currentSimMatchesEvent.input.deltaVMS.toFixed(2)} m/s
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-black/35 border border-white/[0.08] rounded-lg px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">
                Adjusted Miss Distance
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-emerald-300 mt-0.5">
                {event.missDistanceKm.toFixed(2)} →{' '}
                {currentSimMatchesEvent.result.predictedMissDistanceKm.toFixed(2)}{' '}
                km
              </div>
              <div className="font-mono tabular-nums text-[10px] text-slate-400">
                {currentSimMatchesEvent.result.missDistanceDeltaKm >= 0
                  ? '+'
                  : ''}
                {currentSimMatchesEvent.result.missDistanceDeltaKm.toFixed(2)} km
                net
              </div>
            </div>

            <div className="bg-black/35 border border-white/[0.08] rounded-lg px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">
                Adjusted Collision Prob.
              </div>
              <div className="font-mono tabular-nums text-xs font-semibold text-slate-100 mt-0.5">
                {(
                  currentSimMatchesEvent.result
                    .predictedCollisionProbability * 100
                ).toFixed(4)}
                %
              </div>
              <div className="font-mono tabular-nums text-[10px] text-slate-400">
                Fuel ~
                {currentSimMatchesEvent.result.fuelCostEstimatePercent.toFixed(2)}
                %
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono tabular-nums text-slate-300 bg-black/35 border border-white/[0.07] rounded-md px-2 py-1.5">
            <div>
              <span className="text-slate-500">Along </span>
              {currentSimMatchesEvent.result.phaseShiftKm >= 0 ? '+' : ''}
              {currentSimMatchesEvent.result.phaseShiftKm.toFixed(2)} km
            </div>
            <div>
              <span className="text-slate-500">Rad </span>
              {currentSimMatchesEvent.result.radialShiftKm >= 0 ? '+' : ''}
              {currentSimMatchesEvent.result.radialShiftKm.toFixed(2)} km
            </div>
            <div>
              <span className="text-slate-500">Cross </span>
              {currentSimMatchesEvent.result.crossTrackShiftKm >= 0 ? '+' : ''}
              {currentSimMatchesEvent.result.crossTrackShiftKm.toFixed(2)} km
            </div>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            {currentSimMatchesEvent.result.engineeringAssessment}
          </p>

          <div className="text-[11px] text-emerald-200/95 bg-emerald-500/10 border border-emerald-500/25 rounded px-2.5 py-1.5">
            <span className="font-semibold">Recommendation: </span>
            {currentSimMatchesEvent.result.recommendation}
          </div>
        </div>
      )}
    </form>
  );
};
