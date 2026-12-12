import React from 'react';
import {
  AlertTriangle,
  Layers,
  Radar,
  Satellite,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';

export type RailSection =
  | 'screening'
  | 'fleet'
  | 'matrix'
  | 'layers'
  | 'simulator';

interface CommandRailProps {
  activeSection: RailSection;
  showShells: boolean;
  onSelectScreening: () => void;
  onSelectFleet: () => void;
  onSelectMatrix: () => void;
  onToggleLayers: () => void;
  onOpenSources: () => void;
  onSelectSimulator: () => void;
}

export const CommandRail: React.FC<CommandRailProps> = ({
  activeSection,
  showShells,
  onSelectScreening,
  onSelectFleet,
  onSelectMatrix,
  onToggleLayers,
  onOpenSources,
  onSelectSimulator,
}) => {
  const btnClass = (active: boolean) =>
    `w-11 h-11 rounded-[10px] border flex items-center justify-center transition-colors duration-100 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66E2FF] ${
      active
        ? 'bg-[#232A36] text-[#66E2FF] border-[#66E2FF]'
        : 'bg-transparent text-[#BBC9CD] border-transparent hover:bg-[#18202B] hover:text-[#DBE3F3]'
    }`;

  return (
    <nav
      aria-label="Primary command rail"
      className="hidden md:flex w-16 shrink-0 h-full bg-[#070F19] border-r border-[#3C494D] py-4 flex-col items-center justify-between gap-4 z-10"
    >
      <div className="flex flex-col items-center gap-2 w-full px-2">
        <button
          type="button"
          onClick={onSelectScreening}
          aria-label="Orbital Screening"
          aria-pressed={activeSection === 'screening'}
          title="Orbital Screening"
          className={btnClass(activeSection === 'screening')}
        >
          <Radar className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSelectFleet}
          aria-label="Fleet Registry"
          aria-pressed={activeSection === 'fleet'}
          title="Fleet Registry (Tracked Objects)"
          className={btnClass(activeSection === 'fleet')}
        >
          <Satellite className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSelectMatrix}
          aria-label="Conjunction Matrix"
          aria-pressed={activeSection === 'matrix'}
          title="Conjunction Matrix (High Risk Alerts)"
          className={btnClass(activeSection === 'matrix')}
        >
          <AlertTriangle className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleLayers}
          aria-label="Orbital Shells & Layers"
          aria-pressed={showShells}
          title={showShells ? 'Hide Orbital Shells' : 'Show Orbital Shells'}
          className={btnClass(showShells && activeSection === 'layers')}
        >
          <Layers className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-2 w-full px-2 pt-3 border-t border-[#3C494D]">
        <button
          type="button"
          onClick={onOpenSources}
          aria-label="Telemetry Health & NASA Sources"
          title="Telemetry Health & NASA Sources"
          className="w-11 h-11 rounded-[10px] bg-transparent text-[#4EDEA3] border border-transparent flex items-center justify-center transition-colors duration-100 hover:bg-[#18202B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66E2FF]"
        >
          <ShieldCheck className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSelectSimulator}
          aria-label="Maneuver Simulator"
          aria-pressed={activeSection === 'simulator'}
          title="Maneuver Simulator"
          className={btnClass(activeSection === 'simulator')}
        >
          <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};
