import React from 'react';
import {
  Pause,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Shield,
  Magnet,
  Zap,
  Flame,
  AlertTriangle,
  Sun,
  Moon,
} from 'lucide-react';
import { BeastState, PowerUpState, RunnerRouteInfo } from '../types/game';

interface HUDProps {
  score: number;
  distance: number;
  coins: number;
  speed: number;
  powerUps: PowerUpState[];
  beastState: BeastState;
  routeInfo?: RunnerRouteInfo;
  skyTimeLabel: string;
  isNight: boolean;
  onCycleTimeOfDay: () => void;
  onPause: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onJump: () => void;
  onSlide: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  score,
  distance,
  coins,
  speed,
  powerUps,
  beastState,
  routeInfo,
  skyTimeLabel,
  isNight,
  onCycleTimeOfDay,
  onPause,
  onMoveLeft,
  onMoveRight,
  onJump,
  onSlide,
}) => {
  const routeAccent =
    routeInfo?.routeId === 'OCEAN'
      ? 'bg-cyan-400'
      : routeInfo?.routeId === 'WATER_BRIDGE'
      ? 'bg-sky-400'
      : routeInfo?.routeId === 'MOUNTAIN'
      ? 'bg-amber-400'
      : routeInfo?.routeId === 'FOREST'
      ? 'bg-lime-400'
      : 'bg-emerald-400';

  return (
    <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-4 md:p-6 overflow-hidden">
      {/* Top Bar Stats */}
      <div className="flex flex-col gap-2 w-full">
        <div className="flex items-start justify-between w-full">
          {/* Left: Distance, Speed & Seamless 5-Route Sequence Progression */}
          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <div className="flex items-center gap-2.5 bg-slate-950/85 border border-emerald-500/35 px-3.5 py-1.5 rounded-xl shadow-lg">
              <img
                src="/assets/aistudio/da75652d-9ded-447b-bd9e-e579de5a9cd4_fb88f14e.png"
                alt="Runner"
                className="w-7 h-7 rounded-lg object-cover border border-amber-400/70 shrink-0 shadow"
              />
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Distance</span>
                <span className="text-white font-mono font-bold text-base md:text-lg leading-tight">
                  {distance.toLocaleString()} <span className="text-xs text-emerald-400 font-normal">m</span>
                </span>
              </div>
            </div>
            <div className="text-[11px] text-slate-200 bg-slate-950/75 rounded-lg font-mono px-2 py-0.5 self-start">
              Speed: <span className="text-amber-400 font-bold">{speed}</span> m/s
            </div>
            {routeInfo && (
              <div className="bg-slate-950/80 border border-slate-800/90 rounded-lg px-2.5 py-1.5 w-48 shadow-lg">
                <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-white">
                  <span>{routeInfo.routeName}</span>
                  <span className="text-slate-400 font-normal">{Math.round(routeInfo.progress * 100)}%</span>
                </div>
                <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden my-1">
                  <div
                    className={`h-full ${routeAccent}`}
                    style={{ width: `${Math.round(routeInfo.progress * 100)}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 tracking-wide">
                  Next: <span className="text-slate-200 font-semibold">{routeInfo.nextRouteName}</span>
                </div>
              </div>
            )}

            {/* Compact corner-only Beast / Wall-Hit indicator (never blocks center track view) */}
            {(beastState.isChasing || beastState.wallHits > 0) && (
              <div
                className={`w-48 px-2.5 py-1 rounded-lg border shadow-md flex items-center gap-1.5 text-[10px] font-extrabold tracking-wide ${
                  beastState.isChasing
                    ? 'bg-red-950/90 border-red-500/70 text-red-200'
                    : 'bg-amber-950/90 border-amber-500/60 text-amber-200'
                }`}
              >
                {beastState.isChasing ? (
                  <Flame size={12} className="text-red-400 shrink-0" />
                ) : (
                  <AlertTriangle size={12} className="text-amber-400 shrink-0" />
                )}
                <span className="truncate">
                  {beastState.isChasing
                    ? 'Beast Close! Stay Clear'
                    : `Wall Hit (${beastState.wallHits}/2)`}
                </span>
              </div>
            )}
          </div>

          {/* Center: Compact Top Score */}
          <div className="flex flex-col items-center">
            <div className="bg-slate-950/85 border border-amber-500/45 px-4 py-1.5 rounded-xl shadow-lg flex flex-col items-center">
              <span className="text-[9px] uppercase tracking-widest text-amber-400 font-extrabold">Score</span>
              <span className="text-xl md:text-2xl font-extrabold font-mono text-amber-300 leading-tight">
                {score.toString().padStart(6, '0')}
              </span>
            </div>
          </div>

          {/* Right: Coins Collected, Sky Toggle & Pause */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <div className="flex items-center gap-2 bg-slate-950/85 border border-amber-500/35 px-3.5 py-1.5 rounded-xl shadow-lg">
              <span className="text-lg">🪙</span>
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Gold</span>
                <span className="text-amber-400 font-mono font-bold text-base md:text-lg leading-tight">
                  {coins}
                </span>
              </div>
            </div>

            <button
              onClick={onCycleTimeOfDay}
              className="hidden sm:flex h-11 px-3 bg-slate-950/85 hover:bg-slate-900 border border-sky-400/40 rounded-xl items-center gap-1.5 text-sky-200 text-xs font-bold shadow-xl cursor-pointer transition"
              title={`Sky: ${skyTimeLabel} (Press T to switch)`}
            >
              {isNight ? <Moon size={15} className="text-indigo-300" /> : <Sun size={15} className="text-amber-300" />}
              <span className="hidden lg:inline">{skyTimeLabel}</span>
            </button>

            <button
              onClick={onPause}
              className="w-11 h-11 bg-slate-950/90 hover:bg-slate-800 active:scale-95 transition border border-slate-700/80 rounded-xl flex items-center justify-center text-amber-400 shadow-xl cursor-pointer"
              title="Pause Game (Esc)"
            >
              <Pause size={20} />
            </button>
          </div>
        </div>
      </div>

      {/* Active Power-Up Timers (Bottom Center) */}
      <div className="flex flex-col items-center gap-2 mb-2 w-full max-w-sm mx-auto">
        {powerUps.map((p) => {
          const ratio = Math.max(0, Math.min(1, p.remainingTime / p.maxDuration));
          const isShield = p.type === 'SHIELD';
          const isMagnet = p.type === 'MAGNET';

          const colorClass = isShield ? 'bg-amber-400' : isMagnet ? 'bg-cyan-400' : 'bg-emerald-400';
          const textClass = isShield ? 'text-amber-300' : isMagnet ? 'text-cyan-300' : 'text-emerald-300';
          const Icon = isShield ? Shield : isMagnet ? Magnet : Zap;
          const label = isShield ? 'SHIELD' : isMagnet ? 'MAGNET' : 'BOOST';

          return (
            <div
              key={p.type}
              className="w-full bg-slate-950/90 border border-slate-800 rounded-lg p-2 shadow-xl flex items-center gap-3"
            >
              <div className={`p-1.5 rounded-md bg-slate-900 ${textClass}`}>
                <Icon size={16} />
              </div>
              <div className="flex-1 flex flex-col gap-1">
                <div className="flex justify-between text-[11px] font-bold font-mono">
                  <span className={textClass}>{label}</span>
                  <span className="text-slate-300">{p.remainingTime.toFixed(1)}s</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${colorClass} rounded-full`}
                    style={{ width: `${ratio * 100}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile On-Screen Action Controls (Transparent, accessible for touch users) */}
      <div className="flex justify-between items-end w-full pb-2 md:hidden pointer-events-auto">
        {/* Left/Right Lane buttons */}
        <div className="flex gap-3">
          <button
            onClick={onMoveLeft}
            className="w-14 h-14 bg-slate-950/70 active:bg-amber-600/60 border border-slate-700/60 rounded-2xl flex items-center justify-center text-white active:scale-95 transition shadow-2xl"
          >
            <ArrowLeft size={26} />
          </button>
          <button
            onClick={onMoveRight}
            className="w-14 h-14 bg-slate-950/70 active:bg-amber-600/60 border border-slate-700/60 rounded-2xl flex items-center justify-center text-white active:scale-95 transition shadow-2xl"
          >
            <ArrowRight size={26} />
          </button>
        </div>

        {/* Jump / Slide buttons */}
        <div className="flex gap-3">
          <button
            onClick={onJump}
            className="w-14 h-14 bg-amber-600/80 active:bg-amber-500 border border-amber-400/60 rounded-2xl flex items-center justify-center text-white active:scale-95 transition shadow-2xl"
          >
            <ArrowUp size={26} />
          </button>
          <button
            onClick={onSlide}
            className="w-14 h-14 bg-slate-950/70 active:bg-amber-600/60 border border-slate-700/60 rounded-2xl flex items-center justify-center text-white active:scale-95 transition shadow-2xl"
          >
            <ArrowDown size={26} />
          </button>
        </div>
      </div>
    </div>
  );
};
