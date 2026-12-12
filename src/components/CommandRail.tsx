import React from 'react';
import {
  AlertTriangle,
  History,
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
  | 'history'
  | 'layers'
  | 'simulator';

interface CommandRailProps {
  activeSection: RailSection;
  showShells: boolean;
  historyCount: number;
  onSelectScreening: () => void;
  onSelectFleet: () => void;
  onSelectMatrix: () => void;
  onSelectHistory: () => void;
  onToggleLayers: () => void;
  onOpenSources: () => void;
  onSelectSimulator: () => void;
}

export const CommandRail: React.FC<CommandRailProps> = ({
  activeSection,
  showShells,
  historyCount,
  onSelectScreening,
  onSelectFleet,
  onSelectMatrix,
  onSelectHistory,
  onToggleLayers,
  onOpenSources,
  onSelectSimulator,
}) => {
  const desktopBtnClass = (active: boolean) =>
    `relative w-11 h-11 rounded-[10px] border flex items-center justify-center transition-all duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66E2FF] ${
      active
        ? 'bg-[#232A36] text-[#66E2FF] border-[#66E2FF]'
        : 'bg-transparent text-[#BBC9CD] border-transparent hover:bg-[#18202B] hover:text-[#DBE3F3]'
    }`;

  const mobileBtnClass = (active: boolean) =>
    `relative flex-1 min-w-[54px] h-11 rounded-[8px] border flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors duration-150 cursor-pointer shrink-0 ${
      active
        ? 'bg-[#232A36] text-[#66E2FF] border-[#66E2FF]/60'
        : 'bg-transparent text-[#BBC9CD] border-transparent hover:bg-[#18202B] hover:text-[#DBE3F3]'
    }`;

  return (
    <>
      {/* Desktop Vertical Command Rail (lg+) */}
      <nav
        aria-label="Primary command rail"
        className="hidden lg:flex w-16 shrink-0 h-full bg-[#070F19] border-r border-[#3C494D] py-4 flex-col items-center justify-between gap-4 z-10"
      >
        <div className="flex flex-col items-center gap-2 w-full px-2">
          <button
            type="button"
            onClick={onSelectScreening}
            aria-label="Orbital Screening"
            aria-pressed={activeSection === 'screening'}
            title="Orbital Screening"
            className={desktopBtnClass(activeSection === 'screening')}
          >
            <Radar className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSelectFleet}
            aria-label="Fleet Registry"
            aria-pressed={activeSection === 'fleet'}
            title="Fleet Registry (Tracked Objects)"
            className={desktopBtnClass(activeSection === 'fleet')}
          >
            <Satellite className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSelectMatrix}
            aria-label="Conjunction Matrix"
            aria-pressed={activeSection === 'matrix'}
            title="Conjunction Matrix (High Risk Alerts)"
            className={desktopBtnClass(activeSection === 'matrix')}
          >
            <AlertTriangle className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSelectHistory}
            aria-label="Collision History"
            aria-pressed={activeSection === 'history'}
            title={`Collision History (Last ${historyCount}/2)`}
            className={desktopBtnClass(activeSection === 'history')}
          >
            <History className="w-[18px] h-[18px]" aria-hidden="true" />
            {historyCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#66E2FF] text-[#003640] font-mono text-[10px] font-bold flex items-center justify-center leading-none">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLayers}
            aria-label="Orbital Shells & Layers"
            aria-pressed={showShells}
            title={showShells ? 'Hide Orbital Shells' : 'Show Orbital Shells'}
            className={desktopBtnClass(showShells && activeSection === 'layers')}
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
            className="w-11 h-11 rounded-[10px] bg-transparent text-[#4EDEA3] border border-transparent flex items-center justify-center transition-colors duration-150 hover:bg-[#18202B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66E2FF]"
          >
            <ShieldCheck className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSelectSimulator}
            aria-label="Maneuver Simulator"
            aria-pressed={activeSection === 'simulator'}
            title="Maneuver Simulator"
            className={desktopBtnClass(activeSection === 'simulator')}
          >
            <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      </nav>

      {/* Mobile / Tablet Bottom Command Bar (< lg) */}
      <nav
        aria-label="Mobile command bar"
        className="lg:hidden order-3 shrink-0 w-full bg-[#070F19] border-t border-[#3C494D] px-2 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar z-20"
      >
        <button
          type="button"
          onClick={onSelectScreening}
          className={mobileBtnClass(activeSection === 'screening')}
        >
          <Radar className="w-4 h-4" aria-hidden="true" />
          <span>Alerts</span>
        </button>

        <button
          type="button"
          onClick={onSelectFleet}
          className={mobileBtnClass(activeSection === 'fleet')}
        >
          <Satellite className="w-4 h-4" aria-hidden="true" />
          <span>Fleet</span>
        </button>

        <button
          type="button"
          onClick={onSelectMatrix}
          className={mobileBtnClass(activeSection === 'matrix')}
        >
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          <span>High Risk</span>
        </button>

        <button
          type="button"
          onClick={onSelectHistory}
          className={mobileBtnClass(activeSection === 'history')}
        >
          <History className="w-4 h-4" aria-hidden="true" />
          <span>History</span>
          {historyCount > 0 && (
            <span className="absolute top-0.5 right-1.5 w-3.5 h-3.5 rounded-full bg-[#66E2FF] text-[#003640] font-mono text-[9px] font-bold flex items-center justify-center leading-none">
              {historyCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleLayers}
          className={mobileBtnClass(showShells && activeSection === 'layers')}
        >
          <Layers className="w-4 h-4" aria-hidden="true" />
          <span>Shells</span>
        </button>

        <button
          type="button"
          onClick={onSelectSimulator}
          className={mobileBtnClass(activeSection === 'simulator')}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>Burn Sim</span>
        </button>

        <button
          type="button"
          onClick={onOpenSources}
          className="flex-1 min-w-[54px] h-11 rounded-[8px] border border-transparent flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#4EDEA3] hover:bg-[#18202B] transition-colors cursor-pointer shrink-0"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Sources</span>
        </button>
      </nav>
    </>
  );
};
