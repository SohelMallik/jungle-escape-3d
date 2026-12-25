import React from 'react';
import { X, Compass, Repeat, Lock, Play, Check } from 'lucide-react';
import { RunnerRouteId } from '../types/game';
import { RUNNER_ROUTE_ORDER, RUNNER_ROUTE_META } from '../game/engine/ProceduralAssets';

interface RouteSelectModalProps {
  selectedRouteId: RunnerRouteId | null;
  lockRoute: boolean;
  isMidRun?: boolean;
  onSelectRoute: (routeId: RunnerRouteId | null, lockRoute: boolean) => void;
  onPlayNow?: (routeId: RunnerRouteId | null, lockRoute: boolean) => void;
  onClose: () => void;
}

const ROUTE_VISUALS: Record<
  RunnerRouteId,
  { accent: string; border: string; badge: string; desc: string }
> = {
  JUNGLE: { accent: 'text-emerald-300', border: 'border-emerald-500/45', badge: 'bg-emerald-500/20', desc: 'Ancient temple ruins & torches' },
  WATER_ROUTE: { accent: 'text-cyan-300', border: 'border-cyan-400/50', badge: 'bg-cyan-500/20', desc: 'Swim water channel & Dug Jet' },
  TUNNEL: { accent: 'text-slate-200', border: 'border-slate-400/50', badge: 'bg-slate-500/20', desc: 'Vaulted steel tunnel & lights' },
  OCEAN: { accent: 'text-sky-300', border: 'border-sky-400/50', badge: 'bg-sky-500/20', desc: 'Coastal waves & sandy cliffs' },
  TWO_WAY: { accent: 'text-teal-300', border: 'border-teal-400/50', badge: 'bg-teal-500/20', desc: '01 Red Left / 02 Green Right fork' },
  WATER_BRIDGE: { accent: 'text-sky-200', border: 'border-sky-300/50', badge: 'bg-sky-400/20', desc: 'Arched timber bridge over sea' },
  TRAIN_ROUTE: { accent: 'text-blue-300', border: 'border-blue-400/50', badge: 'bg-blue-500/20', desc: '3 rail tracks & moving trains' },
  MOUNTAIN: { accent: 'text-amber-300', border: 'border-amber-400/50', badge: 'bg-amber-500/20', desc: 'Highland slopes & boulders' },
  THREE_WAY: { accent: 'text-indigo-300', border: 'border-indigo-400/50', badge: 'bg-indigo-500/20', desc: '01 Red / 02 Orange / 03 Green fork' },
  UTURN_ROAD: { accent: 'text-amber-300', border: 'border-amber-400/55', badge: 'bg-amber-500/20', desc: '180° curved U-Turn loop road' },
  FOREST: { accent: 'text-lime-300', border: 'border-lime-400/50', badge: 'bg-lime-500/20', desc: 'Tall pines, oaks & mossy logs' },
  DESERT_CANYON: { accent: 'text-orange-300', border: 'border-orange-400/55', badge: 'bg-orange-500/20', desc: 'Red-rock buttes, sand & cacti' },
  ICE_GLACIER: { accent: 'text-cyan-200', border: 'border-cyan-200/55', badge: 'bg-cyan-300/20', desc: 'Frozen ice deck & glacier spires' },
  VOLCANO_LAVA: { accent: 'text-rose-300', border: 'border-rose-500/55', badge: 'bg-rose-500/20', desc: 'Obsidian bridge over molten lava' },
  RIVER_LOG: { accent: 'text-cyan-300', border: 'border-cyan-400/55', badge: 'bg-cyan-500/20', desc: 'Mossy log track, crocs & Dug Jet' },
  YELLOW_BRICK: { accent: 'text-yellow-300', border: 'border-yellow-400/55', badge: 'bg-yellow-500/20', desc: 'Golden brick road & purple irises' },
  SUNLIT_TRAIL: { accent: 'text-amber-300', border: 'border-amber-400/55', badge: 'bg-amber-500/20', desc: 'Sunlit dirt trail & curved coins' },
};

export const RouteSelectModal: React.FC<RouteSelectModalProps> = ({
  selectedRouteId,
  lockRoute,
  isMidRun = false,
  onSelectRoute,
  onPlayNow,
  onClose,
}) => {
  const isAllAuto = selectedRouteId === null;

  return (
    <div className="absolute inset-0 bg-slate-950/90 flex items-center justify-center p-4 z-50 animate-fade-in select-none">
      <div className="bg-slate-900 border-2 border-amber-500/40 rounded-3xl max-w-2xl w-full p-5 shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Compass size={22} />
            </div>
            <div>
              <h2 className="text-xl font-black text-amber-300 tracking-wide">
                CHOOSE ROUTE ({RUNNER_ROUTE_ORDER.length})
              </h2>
              <p className="text-[11px] text-slate-400">
                Pick any route to start immediately, or lock one route to play endlessly.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 bg-slate-800 hover:bg-slate-700 rounded-xl flex items-center justify-center text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Toggle Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <button
            onClick={() => onSelectRoute(null, false)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
              isAllAuto
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-slate-950/70 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Repeat size={14} />
            <span>All {RUNNER_ROUTE_ORDER.length} Routes (Auto Rotate)</span>
            {isAllAuto && <Check size={14} />}
          </button>

          {selectedRouteId && (
            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-800 p-1 rounded-xl">
              <button
                onClick={() => onSelectRoute(selectedRouteId, false)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  !lockRoute ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Repeat size={12} />
                <span>Start Here &amp; Rotate</span>
              </button>
              <button
                onClick={() => onSelectRoute(selectedRouteId, true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  lockRoute ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Lock size={12} />
                <span>This Route Only</span>
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Route Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 overflow-y-auto touch-pan-y overscroll-contain pr-1">
          {RUNNER_ROUTE_ORDER.map((id, idx) => {
            const meta = RUNNER_ROUTE_META[id];
            const vis = ROUTE_VISUALS[id];
            const isSelected = selectedRouteId === id;

            return (
              <button
                key={id}
                onClick={() => onSelectRoute(id, lockRoute)}
                className={`text-left p-3 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                  isSelected
                    ? `bg-slate-800 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.28)]`
                    : `bg-slate-950/75 hover:bg-slate-800/90 ${vis.border}`
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${vis.badge} ${vis.accent}`}>
                    #{idx + 1}
                  </span>
                  {isSelected && (
                    <span className="text-[10px] font-black text-amber-300 flex items-center gap-0.5">
                      <Check size={12} />
                      {lockRoute ? 'LOCKED' : 'ACTIVE'}
                    </span>
                  )}
                </div>
                <div>
                  <div className={`text-sm font-black leading-tight ${isSelected ? 'text-amber-200' : 'text-white'}`}>
                    {meta.routeName}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{vis.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Action */}
        <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Done
          </button>
          {onPlayNow && (
            <button
              onClick={() => onPlayNow(selectedRouteId, lockRoute)}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-black rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Play size={15} className="fill-slate-950" />
              <span>{isMidRun ? 'SWITCH ROUTE NOW' : 'RUN THIS ROUTE'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
