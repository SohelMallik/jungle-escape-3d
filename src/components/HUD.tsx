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
  Users,
  Compass,
  Music,
  Waves,
} from 'lucide-react';
import {
  BeastState,
  CharacterDef,
  PowerUpState,
  RunnerRouteInfo,
} from '../types/game';

interface HUDProps {
  score: number;
  distance: number;
  coins: number;
  speed: number;
  activeCharacter?: CharacterDef;
  powerUps: PowerUpState[];
  beastState: BeastState;
  routeInfo?: RunnerRouteInfo;
  skyTimeLabel: string;
  isNight: boolean;
  onCycleTimeOfDay: () => void;
  onOpenCharacters: () => void;
  onOpenRoutes: () => void;
  activeRemixLabel: string;
  onOpenRemix: () => void;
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
  activeCharacter,
  powerUps,
  beastState,
  routeInfo,
  skyTimeLabel,
  isNight,
  onCycleTimeOfDay,
  onOpenCharacters,
  onOpenRoutes,
  activeRemixLabel,
  onOpenRemix,
  onPause,
  onMoveLeft,
  onMoveRight,
  onJump,
  onSlide,
}) => {
  const routeAccent =
    routeInfo?.routeId === 'WATER_ROUTE' || routeInfo?.routeId === 'RIVER_LOG'
      ? 'bg-cyan-300'
      : routeInfo?.routeId === 'YELLOW_BRICK'
      ? 'bg-yellow-400'
      : routeInfo?.routeId === 'SUNLIT_TRAIL'
      ? 'bg-amber-300'
      : routeInfo?.routeId === 'TUNNEL'
      ? 'bg-slate-400'
      : routeInfo?.routeId === 'OCEAN'
      ? 'bg-cyan-400'
      : routeInfo?.routeId === 'TWO_WAY'
      ? 'bg-teal-400'
      : routeInfo?.routeId === 'WATER_BRIDGE'
      ? 'bg-sky-400'
      : routeInfo?.routeId === 'TRAIN_ROUTE'
      ? 'bg-blue-400'
      : routeInfo?.routeId === 'MOUNTAIN'
      ? 'bg-amber-400'
      : routeInfo?.routeId === 'THREE_WAY'
      ? 'bg-indigo-400'
      : routeInfo?.routeId === 'UTURN_ROAD'
      ? 'bg-amber-400'
      : routeInfo?.routeId === 'FOREST'
      ? 'bg-lime-400'
      : routeInfo?.routeId === 'DESERT_CANYON'
      ? 'bg-orange-400'
      : routeInfo?.routeId === 'ICE_GLACIER'
      ? 'bg-cyan-200'
      : routeInfo?.routeId === 'VOLCANO_LAVA'
      ? 'bg-rose-500'
      : 'bg-emerald-400';

  const renderPowerUps = (className: string) =>
    powerUps.length > 0 ? (
      <div className={className}>
        {powerUps.map((p) => {
          const ratio = Math.max(0, Math.min(1, p.remainingTime / p.maxDuration));
          const isShield = p.type === 'SHIELD';
          const isMagnet = p.type === 'MAGNET';

          const colorClass = isShield ? 'bg-amber-400' : isMagnet ? 'bg-cyan-400' : 'bg-emerald-400';
          const textClass = isShield ? 'text-amber-300' : isMagnet ? 'text-cyan-300' : 'text-emerald-300';
          const borderClass = isShield
            ? 'border-amber-500/40'
            : isMagnet
            ? 'border-cyan-500/40'
            : 'border-emerald-500/40';
          const Icon = isShield ? Shield : isMagnet ? Magnet : Zap;
          const label = isShield ? 'SHIELD' : isMagnet ? 'MAGNET' : 'BOOST';

          return (
            <div
              key={p.type}
              className={`w-full bg-slate-950/85 border ${borderClass} rounded-lg px-2 py-1 shadow-lg flex items-center gap-1.5`}
            >
              <div className={`p-1 rounded-md bg-slate-900 ${textClass} shrink-0`}>
                <Icon size={12} />
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <div className="flex justify-between items-center text-[9px] sm:text-[10px] font-bold font-mono leading-none">
                  <span className={textClass}>{label}</span>
                  <span className="text-slate-200">{p.remainingTime.toFixed(1)}s</span>
                </div>
                <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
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
    ) : null;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none flex flex-col justify-between safe-pad overflow-hidden">
      {/* Top Bar Stats (100% feature & label parity across Mobile & Laptop) */}
      <div className="flex flex-col gap-1.5 sm:gap-2 w-full">
        {/* Row 1: Distance | Score | Gold + (Hero/Sky on sm+) + Pause */}
        <div className="flex items-center sm:items-start justify-between gap-1 sm:gap-1.5 md:gap-2 w-full min-w-0">
          {/* Left: Distance (plus Speed/Route/Beast stacked on sm+) */}
          <div className="flex flex-col gap-1.5 pointer-events-auto min-w-0 shrink">
            <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-950/85 border border-emerald-500/35 px-2 sm:px-2.5 md:px-3.5 py-1 sm:py-1.5 rounded-xl shadow-lg">
              {activeCharacter?.avatarUrl ? (
                <img
                  src={activeCharacter.avatarUrl}
                  alt={activeCharacter.name}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-cover border border-amber-400/70 shrink-0 shadow"
                />
              ) : (
                <div
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-[10px] sm:text-[11px] font-black text-white border border-amber-400/70 shrink-0 shadow"
                  style={{ backgroundColor: activeCharacter?.bodyColor || '#ea580c' }}
                >
                  {(activeCharacter?.name || 'R').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="flex flex-col leading-none">
                <span className="text-[7.5px] sm:text-[9px] md:text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Distance
                </span>
                <span className="text-white font-mono font-bold text-xs sm:text-sm md:text-lg leading-tight whitespace-nowrap">
                  {distance.toLocaleString()}
                  <span className="text-[9px] sm:text-xs text-emerald-400 font-normal ml-0.5">m</span>
                </span>
              </div>
            </div>

            {/* Desktop/Tablet Speed, Route & Beast */}
            <div className="hidden sm:flex flex-col gap-1.5">
              <div className="text-[11px] text-slate-200 bg-slate-950/75 rounded-lg font-mono px-2 py-0.5 self-start">
                Speed: <span className="text-amber-400 font-bold">{speed}</span> m/s
              </div>
              {routeInfo && (
                <button
                  type="button"
                  onClick={onOpenRoutes}
                  className="text-left bg-slate-950/85 hover:bg-slate-900 border border-slate-700/90 hover:border-amber-400/60 rounded-lg px-2.5 py-1.5 w-48 shadow-lg transition cursor-pointer"
                  title="Click to Change Route"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-white gap-1">
                    <span className="flex items-center gap-1 truncate">
                      <Compass size={11} className="text-amber-400 shrink-0" />
                      {routeInfo.routeName}
                    </span>
                    <span className="text-slate-400 font-normal shrink-0">{Math.round(routeInfo.progress * 100)}%</span>
                  </div>
                  <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden my-1">
                    <div
                      className={`h-full ${routeAccent}`}
                      style={{ width: `${Math.round(routeInfo.progress * 100)}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-400 tracking-wide truncate">
                    Next: <span className="text-slate-200 font-semibold">{routeInfo.nextRouteName}</span>
                  </div>
                </button>
              )}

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
          </div>

          {/* Center: Top Score */}
          <div className="flex flex-col items-center shrink-0">
            <div className="bg-slate-950/85 border border-amber-500/45 px-2 sm:px-3 md:px-4 py-1 sm:py-1.5 rounded-xl shadow-lg flex flex-col items-center">
              <span className="text-[7.5px] sm:text-[9px] uppercase tracking-widest text-amber-400 font-extrabold">
                Score
              </span>
              <span className="text-xs sm:text-lg md:text-2xl font-extrabold font-mono text-amber-300 leading-tight">
                {score.toString().padStart(6, '0')}
              </span>
            </div>
          </div>

          {/* Right: Gold, (Hero/Sky on sm+), Pause & Power-Up Stack */}
          <div className="relative flex items-center gap-1 sm:gap-1.5 md:gap-2 pointer-events-auto shrink-0">
            <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 bg-slate-950/85 border border-amber-500/35 px-1.5 sm:px-2.5 md:px-3.5 py-1 sm:py-1.5 rounded-xl shadow-lg">
              <span className="text-sm sm:text-base md:text-lg leading-none">🪙</span>
              <div className="flex flex-col leading-none">
                <span className="text-[7.5px] sm:text-[9px] md:text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Gold
                </span>
                <span className="text-amber-400 font-mono font-bold text-xs sm:text-sm md:text-lg leading-tight">
                  {coins}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCharacters}
              className="hidden sm:flex h-10 md:h-11 px-2 md:px-3 bg-slate-950/85 hover:bg-slate-900 border border-amber-400/45 rounded-xl items-center gap-1 md:gap-1.5 text-amber-200 text-[11px] md:text-xs font-bold shadow-xl cursor-pointer transition whitespace-nowrap"
              title="Change Character"
            >
              <Users size={14} className="text-amber-400 shrink-0 md:w-[15px] md:h-[15px]" />
              <span>Hero</span>
            </button>

            <button
              type="button"
              onClick={onOpenRemix}
              className="hidden sm:flex h-10 md:h-11 px-2 md:px-2.5 bg-slate-950/85 hover:bg-slate-900 border border-amber-400/45 rounded-xl items-center gap-1 text-amber-200 text-[11px] md:text-xs font-bold shadow-xl cursor-pointer transition whitespace-nowrap"
              title={`Remix: ${activeRemixLabel}`}
              aria-label="Change Music Remix"
            >
              <Music size={14} className="text-amber-400 shrink-0" />
              <span className="hidden lg:inline">{activeRemixLabel}</span>
              <span className="lg:hidden">Remix</span>
            </button>

            <button
              type="button"
              onClick={onCycleTimeOfDay}
              className="hidden sm:flex h-10 md:h-11 px-2 md:px-3 bg-slate-950/85 hover:bg-slate-900 border border-sky-400/40 rounded-xl items-center gap-1 md:gap-1.5 text-sky-200 text-[11px] md:text-xs font-bold shadow-xl cursor-pointer transition whitespace-nowrap"
              title={`Sky: ${skyTimeLabel} (Press T to switch)`}
            >
              {isNight ? (
                <Moon size={14} className="text-indigo-300 shrink-0 md:w-[15px] md:h-[15px]" />
              ) : (
                <Sun size={14} className="text-amber-300 shrink-0 md:w-[15px] md:h-[15px]" />
              )}
              <span className="max-w-[82px] md:max-w-none truncate">{skyTimeLabel}</span>
            </button>

            <button
              type="button"
              onClick={onPause}
              className="touch-btn w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 bg-slate-950/90 hover:bg-slate-800 active:scale-95 transition border border-slate-700/80 rounded-xl flex items-center justify-center text-amber-400 shadow-xl cursor-pointer"
              title="Pause Game (Esc)"
              aria-label="Pause Game"
            >
              <Pause size={16} className="sm:w-[18px] sm:h-[18px] md:w-5 md:h-5" />
            </button>

            {/* Desktop/Tablet Active Power-Up Timers (Top-Right corner) */}
            {renderPowerUps('hidden sm:flex absolute top-full right-0 mt-2 flex-col gap-1.5 w-44 md:w-48 pointer-events-none')}
          </div>
        </div>

        {/* Mobile Row 2: Full PC-Parity Left Stack (Speed, Route + Next, Beast) + Right Stack (Hero, Sky label, Power-Ups) */}
        <div className="flex sm:hidden items-start justify-between gap-1.5 w-full">
          <div className="flex flex-col gap-1 pointer-events-auto min-w-0 max-w-[54%]">
            <div className="text-[9.5px] text-slate-200 bg-slate-950/80 rounded-md font-mono px-1.5 py-0.5 self-start whitespace-nowrap">
              Speed: <span className="text-amber-400 font-bold">{speed}</span> m/s
            </div>

            {routeInfo && (
              <button
                type="button"
                onClick={onOpenRoutes}
                className="touch-btn text-left bg-slate-950/85 border border-slate-700/90 rounded-lg px-2 py-1 w-full max-w-[178px] shadow-lg cursor-pointer"
                aria-label="Change Route"
              >
                <div className="flex items-center justify-between text-[8.5px] font-bold tracking-wide uppercase text-white gap-1">
                  <span className="flex items-center gap-1 truncate">
                    <Compass size={10} className="text-amber-400 shrink-0" />
                    {routeInfo.routeName}
                  </span>
                  <span className="text-slate-400 font-normal shrink-0">{Math.round(routeInfo.progress * 100)}%</span>
                </div>
                <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden my-0.5">
                  <div
                    className={`h-full ${routeAccent}`}
                    style={{ width: `${Math.round(routeInfo.progress * 100)}%` }}
                  />
                </div>
                <div className="text-[8.5px] text-slate-400 truncate">
                  Next: <span className="text-slate-200 font-semibold">{routeInfo.nextRouteName}</span>
                </div>
              </button>
            )}

            {(beastState.isChasing || beastState.wallHits > 0) && (
              <div
                className={`px-1.5 py-0.5 rounded-md border flex items-center gap-1 text-[8.5px] font-extrabold max-w-[178px] ${
                  beastState.isChasing
                    ? 'bg-red-950/90 border-red-500/70 text-red-200'
                    : 'bg-amber-950/90 border-amber-500/60 text-amber-200'
                }`}
              >
                {beastState.isChasing ? (
                  <Flame size={10} className="text-red-400 shrink-0" />
                ) : (
                  <AlertTriangle size={10} className="text-amber-400 shrink-0" />
                )}
                <span className="truncate">
                  {beastState.isChasing
                    ? 'Beast Close! Stay Clear'
                    : `Wall Hit (${beastState.wallHits}/2)`}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-1 pointer-events-auto shrink-0 max-w-[46%]">
            <div className="flex flex-wrap justify-end items-center gap-1">
              <button
                type="button"
                onClick={onOpenCharacters}
                className="touch-btn h-7 px-2 bg-slate-950/85 border border-amber-400/45 rounded-lg flex items-center gap-1 text-amber-200 text-[9.5px] font-bold shadow cursor-pointer whitespace-nowrap"
                aria-label="Change Character"
              >
                <Users size={12} className="text-amber-400 shrink-0" />
                <span>Hero</span>
              </button>

              <button
                type="button"
                onClick={onOpenRemix}
                className="touch-btn h-7 px-2 bg-slate-950/85 border border-amber-400/45 rounded-lg flex items-center gap-1 text-amber-200 text-[9.5px] font-bold shadow cursor-pointer whitespace-nowrap"
                aria-label="Change Music Remix"
              >
                <Music size={11} className="text-amber-400 shrink-0" />
                <span>Remix</span>
              </button>

              <button
                type="button"
                onClick={onCycleTimeOfDay}
                className="touch-btn h-7 px-2 bg-slate-950/85 border border-sky-400/40 rounded-lg flex items-center gap-1 text-sky-200 text-[9.5px] font-bold shadow cursor-pointer whitespace-nowrap"
                aria-label={`Sky: ${skyTimeLabel}`}
              >
                {isNight ? (
                  <Moon size={12} className="text-indigo-300 shrink-0" />
                ) : (
                  <Sun size={12} className="text-amber-300 shrink-0" />
                )}
                <span className="max-w-[92px] truncate">{skyTimeLabel}</span>
              </button>
            </div>

            {renderPowerUps('flex flex-col gap-1 w-32 pointer-events-none')}
          </div>
        </div>
      </div>

      {/* Live Swimming Indicator */}
      {routeInfo?.isSwimming && (
        <div className="flex flex-col items-center w-full pointer-events-none mt-1.5 sm:mt-2 mb-auto">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-950/90 border border-cyan-400/75 text-cyan-200 text-[10px] sm:text-xs font-black tracking-wider uppercase shadow-[0_0_16px_rgba(34,211,238,0.45)]">
            <Waves size={13} className="text-cyan-300 shrink-0" />
            <span>Swimming • Slide to Dive</span>
          </div>
        </div>
      )}

      {/* On-Screen Action Controls (Shown on phones, tablets & coarse-pointer touch screens) */}
      <div className="show-on-touch justify-between items-end w-full pointer-events-auto">
        {/* Left/Right Lane buttons */}
        <div className="flex gap-2 sm:gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onMoveLeft();
            }}
            className="touch-btn touch-none w-12 h-12 sm:w-16 sm:h-16 bg-slate-950/85 active:bg-amber-600/80 border border-slate-500/80 rounded-2xl flex items-center justify-center text-white active:scale-95 transition shadow-2xl cursor-pointer"
            aria-label="Move Left"
          >
            <ArrowLeft size={22} className="sm:w-6 sm:h-6" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onMoveRight();
            }}
            className="touch-btn touch-none w-12 h-12 sm:w-16 sm:h-16 bg-slate-950/85 active:bg-amber-600/80 border border-slate-500/80 rounded-2xl flex items-center justify-center text-white active:scale-95 transition shadow-2xl cursor-pointer"
            aria-label="Move Right"
          >
            <ArrowRight size={22} className="sm:w-6 sm:h-6" />
          </button>
        </div>

        {/* Jump / Slide buttons */}
        <div className="flex gap-2 sm:gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="touch-btn touch-none w-12 h-12 sm:w-16 sm:h-16 bg-amber-500/95 active:bg-amber-400 border border-amber-200 rounded-2xl flex items-center justify-center text-slate-950 active:scale-95 transition shadow-2xl cursor-pointer"
            aria-label="Jump"
          >
            <ArrowUp size={22} className="sm:w-6 sm:h-6" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSlide();
            }}
            className="touch-btn touch-none w-12 h-12 sm:w-16 sm:h-16 bg-slate-950/85 active:bg-amber-600/80 border border-slate-500/80 rounded-2xl flex items-center justify-center text-white active:scale-95 transition shadow-2xl cursor-pointer"
            aria-label="Slide"
          >
            <ArrowDown size={22} className="sm:w-6 sm:h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
