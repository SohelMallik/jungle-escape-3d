import React from 'react';
import {
  Swords,
  Shield,
  Flame,
  Heart,
  Sun,
  Sunset,
  Moon,
  Clock,
  Footprints,
  Zap,
  Home,
  Play,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  RotateCw,
  CloudRain,
  Wind,
  CloudSun,
  Skull,
  Users,
  Music,
} from 'lucide-react';
import { ExploreState, TimeOfDayPreset, WeatherType } from '../types/game';

interface ExploreHUDProps {
  exploreState: ExploreState;
  totalVaultCoins: number;
  onCycleTimeOfDay: () => void;
  onCycleWeather: () => void;
  onToggleSprint: () => void;
  onSetSprintMode: (sprinting: boolean) => void;
  onInteract: () => void;
  onJump: () => void;
  onAttack: (isSpecial?: boolean) => void;
  onBlockChange: (blocking: boolean) => void;
  onOpenCharacters: () => void;
  onSwitchToRunner: () => void;
  onMainMenu: () => void;
  activeRemixLabel: string;
  onOpenRemix: () => void;
  onInputChange: (
    key: 'forward' | 'backward' | 'left' | 'right' | 'sprint' | 'camLeft' | 'camRight',
    pressed: boolean
  ) => void;
}

const getTimeIcon = (preset: TimeOfDayPreset, isNight: boolean) => {
  if (preset === 'NIGHT' || (preset === 'AUTO' && isNight)) return Moon;
  if (preset === 'SUNSET') return Sunset;
  if (preset === 'DAY') return Sun;
  return Clock;
};

const getWeatherIcon = (preset: WeatherType, isRaining: boolean) => {
  if (preset === 'RAIN' || isRaining) return CloudRain;
  if (preset === 'BREEZY') return Wind;
  return CloudSun;
};

export const ExploreHUD: React.FC<ExploreHUDProps> = ({
  exploreState,
  totalVaultCoins,
  onCycleTimeOfDay,
  onCycleWeather,
  onToggleSprint,
  onSetSprintMode,
  onInteract,
  onJump,
  onAttack,
  onBlockChange,
  onOpenCharacters,
  onSwitchToRunner,
  onMainMenu,
  activeRemixLabel,
  onOpenRemix,
  onInputChange,
}) => {
  const TimeIcon = getTimeIcon(exploreState.timeOfDayPreset, exploreState.isNight);
  const WeatherIcon = getWeatherIcon(exploreState.weatherPreset, exploreState.isRaining);
  const { battle } = exploreState;
  const hpPct = Math.max(0, Math.min(100, (battle.hp / battle.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (battle.stamina / battle.maxStamina) * 100));
  const targetHpPct = Math.max(
    0,
    Math.min(100, (battle.targetEnemyHp / Math.max(1, battle.targetEnemyMaxHp)) * 100)
  );

  const bindHold = (key: 'forward' | 'backward' | 'left' | 'right' | 'camLeft' | 'camRight') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      onInputChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      onInputChange(key, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onInputChange(key, false);
    },
    onLostPointerCapture: () => onInputChange(key, false),
  });

  const isLowHp = battle.hp > 0 && battle.hp <= 30;

  return (
    <div
      className={`absolute inset-0 z-10 pointer-events-none select-none flex flex-col justify-between safe-pad overflow-hidden transition-shadow ${
        isLowHp ? 'shadow-[inset_0_0_70px_rgba(239,68,68,0.45)]' : ''
      }`}
    >
      {/* Top Bar: Corner Battle Stats (Left) | Engaged Target HP (Top Edge) | Controls (Right) */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-start justify-between gap-1.5 sm:gap-2 w-full">
        <div className="flex items-start justify-between gap-1.5 w-full sm:w-auto sm:contents">
          {/* Top-Left Corner: Hero HP, Stamina, Wave & Location */}
          <div className="flex flex-col gap-1 sm:gap-1.5 pointer-events-auto min-w-0 shrink">
            <div
              className={`bg-slate-950/85 border px-2 sm:px-3 py-1 sm:py-2 rounded-xl shadow-xl w-36 sm:w-56 ${
                isLowHp ? 'border-red-500' : 'border-emerald-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-[8.5px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-400 gap-1">
                <span className="truncate">Battle • Wave {battle.wave}</span>
                <span className="text-amber-300 font-mono shrink-0">
                  {battle.enemiesDefeated} KO
                </span>
              </div>
              <div className="text-[11px] sm:text-xs font-extrabold text-white truncate">
                {exploreState.locationName}
              </div>

              {/* Hero Health Credit Bar */}
              <div className="mt-1 flex items-center gap-1.5">
                <Heart size={11} className="text-rose-400 shrink-0 fill-rose-500/40 sm:w-3 sm:h-3" />
                <div className="flex-1 h-1.5 sm:h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isLowHp
                        ? 'bg-red-500'
                        : 'bg-gradient-to-r from-rose-500 to-emerald-400'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="text-[9px] sm:text-[10px] font-mono text-slate-200 w-11 sm:w-14 text-right">
                  {battle.hp}/{battle.maxHp}
                </span>
              </div>

              {/* Stamina Bar */}
              <div className="mt-0.5 sm:mt-1 flex items-center gap-1.5">
                <Zap size={11} className="text-sky-400 shrink-0 sm:w-3 sm:h-3" />
                <div className="flex-1 h-1 sm:h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-400 rounded-full"
                    style={{ width: `${stamPct}%` }}
                  />
                </div>
                <span className="text-[9px] sm:text-[10px] font-mono text-slate-400 w-8 sm:w-10 text-right">
                  {battle.stamina}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-[9.5px] sm:text-[11px] font-mono font-bold">
              <div className="flex items-center gap-1 bg-slate-950/85 border border-amber-500/35 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-amber-300 shadow">
                <span>🪙</span>
                <span>{totalVaultCoins.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1 bg-slate-950/85 border border-cyan-500/35 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-cyan-300 shadow">
                <Sparkles size={11} />
                <span>
                  {exploreState.interactionsCompleted}/{exploreState.totalInteractions}
                </span>
              </div>
              <div className="flex items-center gap-1 bg-slate-950/85 border border-rose-500/35 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-rose-300 shadow whitespace-nowrap">
                <Skull size={11} />
                <span>{battle.activeEnemies} Left</span>
              </div>
            </div>
          </div>

          {/* Top-Edge Compact Engaged Target HP (Desktop/Tablet) */}
          {battle.targetEnemyName && (
            <div className="hidden sm:flex flex-col bg-slate-950/85 border border-rose-500/50 px-3.5 py-1.5 rounded-xl shadow-lg w-56">
              <div className="flex items-center justify-between text-[11px] font-bold text-rose-200">
                <span className="truncate">{battle.targetEnemyName}</span>
                <span className="font-mono text-[10px] text-rose-300">
                  {battle.targetEnemyHp}/{battle.targetEnemyMaxHp}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-rose-500 rounded-full"
                  style={{ width: `${targetHpPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Top-Right Controls (All labels visible on both Mobile & Laptop) */}
          <div className="flex flex-wrap justify-end items-center gap-1 sm:gap-2 pointer-events-auto flex-1 min-w-0 sm:flex-none">
            <button
              type="button"
              onClick={onCycleTimeOfDay}
              onPointerDown={(e) => e.stopPropagation()}
              className="touch-btn flex items-center gap-1 sm:gap-1.5 bg-slate-950/85 hover:bg-slate-900 border border-sky-400/40 px-1.5 sm:px-3 py-0.5 sm:py-2 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold text-sky-200 shadow-lg transition cursor-pointer whitespace-nowrap"
              title="Cycle Sky Time of Day (Key: T)"
              aria-label="Cycle Sky"
            >
              <TimeIcon size={11} className={`${exploreState.isNight ? 'text-indigo-300' : 'text-amber-300'} sm:w-[15px] sm:h-[15px] shrink-0`} />
              <span className="text-white">{exploreState.timeOfDayLabel}</span>
            </button>

            <button
              type="button"
              onClick={onCycleWeather}
              onPointerDown={(e) => e.stopPropagation()}
              className="touch-btn flex items-center gap-1 sm:gap-1.5 bg-slate-950/85 hover:bg-slate-900 border border-cyan-400/40 px-1.5 sm:px-3 py-0.5 sm:py-2 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold text-cyan-200 shadow-lg transition cursor-pointer whitespace-nowrap"
              title="Cycle Weather (Key: R)"
              aria-label="Cycle Weather"
            >
              <WeatherIcon size={11} className={`${exploreState.isRaining ? 'text-cyan-300' : 'text-emerald-300'} sm:w-[15px] sm:h-[15px] shrink-0`} />
              <span className="text-white">{exploreState.weatherLabel}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSprint}
              onPointerDown={(e) => e.stopPropagation()}
              className={`touch-btn flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-0.5 sm:py-2 rounded-lg sm:rounded-xl border text-[9px] sm:text-xs font-extrabold shadow-lg transition cursor-pointer whitespace-nowrap ${
                exploreState.isSprinting
                  ? 'bg-amber-500/90 border-amber-300 text-slate-950'
                  : 'bg-slate-950/85 hover:bg-slate-900 border-slate-700 text-slate-200'
              }`}
              title="Toggle Walk / Run (Hold Shift)"
            >
              {exploreState.isSprinting ? (
                <Zap size={11} className="sm:w-[15px] sm:h-[15px] shrink-0" />
              ) : (
                <Footprints size={11} className="sm:w-[15px] sm:h-[15px] shrink-0" />
              )}
              <span>{exploreState.isSprinting ? 'RUN' : 'WALK'}</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToRunner}
              onPointerDown={(e) => e.stopPropagation()}
              className="touch-btn flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-0.5 sm:py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-black shadow-lg transition cursor-pointer whitespace-nowrap"
              title="Switch to Endless Runner Mode"
              aria-label="Run Now"
            >
              <Play size={10} className="fill-slate-950 sm:w-[14px] sm:h-[14px] shrink-0" />
              <span>Run Now</span>
            </button>

            <button
              type="button"
              onClick={onOpenCharacters}
              onPointerDown={(e) => e.stopPropagation()}
              className="touch-btn flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-0.5 sm:py-2 bg-slate-950/85 hover:bg-slate-900 border border-amber-400/45 text-amber-200 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold shadow-lg transition cursor-pointer whitespace-nowrap"
              title="Change Character"
              aria-label="Change Character"
            >
              <Users size={11} className="text-amber-400 sm:w-[15px] sm:h-[15px] shrink-0" />
              <span>Hero</span>
            </button>

            <button
              type="button"
              onClick={onOpenRemix}
              onPointerDown={(e) => e.stopPropagation()}
              className="touch-btn flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-0.5 sm:py-2 bg-slate-950/85 hover:bg-slate-900 border border-amber-400/45 text-amber-200 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold shadow-lg transition cursor-pointer whitespace-nowrap"
              title={`Remix: ${activeRemixLabel}`}
              aria-label="Change Music Remix"
            >
              <Music size={11} className="text-amber-400 sm:w-[15px] sm:h-[15px] shrink-0" />
              <span className="hidden md:inline">{activeRemixLabel}</span>
              <span className="md:hidden">Remix</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              onPointerDown={(e) => e.stopPropagation()}
              className="touch-btn w-6 h-6 sm:w-10 sm:h-10 bg-slate-950/85 hover:bg-slate-900 border border-slate-700 rounded-lg sm:rounded-xl flex items-center justify-center text-slate-200 hover:text-white shadow-lg transition cursor-pointer shrink-0"
              title="Return to Main Menu (Esc)"
              aria-label="Main Menu"
            >
              <Home size={13} className="sm:w-[18px] sm:h-[18px]" />
            </button>
          </div>
        </div>

        {/* Mobile Engaged Target HP Bar */}
        {battle.targetEnemyName && (
          <div className="flex sm:hidden flex-col bg-slate-950/85 border border-rose-500/50 px-2.5 py-1 rounded-lg shadow-lg w-48 self-center">
            <div className="flex items-center justify-between text-[10px] font-bold text-rose-200 gap-2">
              <span className="truncate">{battle.targetEnemyName}</span>
              <span className="font-mono text-[9px] text-rose-300 shrink-0">
                {battle.targetEnemyHp}/{battle.targetEnemyMaxHp}
              </span>
            </div>
            <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mt-0.5">
              <div
                className="h-full bg-rose-500 rounded-full"
                style={{ width: `${targetHpPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Area: Compact Bottom-Docked Action Controls & Status (Leaves Front Center Clear) */}
      <div className="flex flex-col items-center gap-1 sm:gap-2 w-full">
        {/* Contextual Interact / Heal Prompt */}
        {exploreState.nearbyPrompt && (
          <button
            onClick={onInteract}
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-[11px] sm:text-xs md:text-sm tracking-wide shadow-xl border-t-2 border-amber-200 flex items-center gap-1.5 sm:gap-2 transition cursor-pointer"
          >
            <span className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 font-mono text-[10px] sm:text-xs">E</span>
            <span>{exploreState.nearbyPrompt} (+Heal)</span>
          </button>
        )}

        {/* Quiet bottom-edge battle notification */}
        {(battle.battleStatus || exploreState.interactFeedback) && (
          <div className="max-w-lg px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg bg-slate-950/85 border border-emerald-500/40 text-emerald-100 text-[10.5px] sm:text-xs font-bold text-center shadow-lg leading-tight">
            {battle.battleStatus || exploreState.interactFeedback}
          </div>
        )}

        {/* Responsive Controls Row (Walk/Run + D-Pad on Phone/Tablet + Battle Action Buttons on All Screens) */}
        <div className="flex justify-between items-end w-full gap-1.5 sm:gap-2 pointer-events-auto">
          {/* Phone & Tablet Left Thumb Cluster: Explicit WALK / RUN Toggle + Compact D-Pad */}
          <div className="show-on-touch flex-col gap-1 sm:gap-1.5">
            <div className="grid grid-cols-2 gap-0.5 sm:gap-1 w-[122px] sm:w-40 bg-slate-950/90 border border-slate-700/85 p-0.5 sm:p-1 rounded-xl shadow-lg">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSetSprintMode(false);
                }}
                className={`touch-btn h-7 sm:h-8 rounded-lg flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-black uppercase tracking-wide transition cursor-pointer ${
                  !exploreState.isSprinting
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
                aria-label="Walk Mode"
                aria-pressed={!exploreState.isSprinting}
              >
                <Footprints size={12} className="sm:w-[13px] sm:h-[13px]" />
                <span>Walk</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSetSprintMode(true);
                }}
                className={`touch-btn h-7 sm:h-8 rounded-lg flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-black uppercase tracking-wide transition cursor-pointer ${
                  exploreState.isSprinting
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
                aria-label="Run Mode"
                aria-pressed={exploreState.isSprinting}
              >
                <Zap size={12} className="sm:w-[13px] sm:h-[13px]" />
                <span>Run</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 sm:gap-1.5 w-[122px] sm:w-40">
              <div />
              <button
                type="button"
                {...bindHold('forward')}
                className="touch-btn touch-none h-9 sm:h-12 bg-slate-950/85 active:bg-emerald-600/85 border border-slate-600/90 rounded-xl flex items-center justify-center text-white shadow-lg"
                aria-label="Move Forward"
              >
                <ArrowUp size={17} className="sm:w-[18px] sm:h-[18px]" />
              </button>
              <div />
              <button
                type="button"
                {...bindHold('left')}
                className="touch-btn touch-none h-9 sm:h-12 bg-slate-950/85 active:bg-emerald-600/85 border border-slate-600/90 rounded-xl flex items-center justify-center text-white shadow-lg"
                aria-label="Move Left"
              >
                <ArrowLeft size={17} className="sm:w-[18px] sm:h-[18px]" />
              </button>
              <button
                type="button"
                {...bindHold('backward')}
                className="touch-btn touch-none h-9 sm:h-12 bg-slate-950/85 active:bg-emerald-600/85 border border-slate-600/90 rounded-xl flex items-center justify-center text-white shadow-lg"
                aria-label="Move Backward"
              >
                <ArrowDown size={17} className="sm:w-[18px] sm:h-[18px]" />
              </button>
              <button
                type="button"
                {...bindHold('right')}
                className="touch-btn touch-none h-9 sm:h-12 bg-slate-950/85 active:bg-emerald-600/85 border border-slate-600/90 rounded-xl flex items-center justify-center text-white shadow-lg"
                aria-label="Move Right"
              >
                <ArrowRight size={17} className="sm:w-[18px] sm:h-[18px]" />
              </button>
            </div>
          </div>

          {/* Easy Battle Action Cluster (Compact 2x2 Grid on Phones, Horizontal Row on Tablet/Desktop) */}
          <div className="flex flex-col items-end gap-1 sm:gap-1.5 ml-auto">
            <div className="show-on-touch gap-1 sm:gap-1.5">
              <button
                type="button"
                {...bindHold('camLeft')}
                className="touch-btn touch-none w-9 h-7 sm:w-11 sm:h-10 bg-slate-950/85 border border-slate-600/90 rounded-lg flex items-center justify-center text-sky-300 shadow-lg"
                aria-label="Rotate Camera Left"
              >
                <RotateCcw size={14} className="sm:w-4 sm:h-4" />
              </button>
              <button
                type="button"
                {...bindHold('camRight')}
                className="touch-btn touch-none w-9 h-7 sm:w-11 sm:h-10 bg-slate-950/85 border border-slate-600/90 rounded-lg flex items-center justify-center text-sky-300 shadow-lg"
                aria-label="Rotate Camera Right"
              >
                <RotateCw size={14} className="sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-1 sm:gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onBlockChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  } catch {
                    // Ignore
                  }
                  onBlockChange(false);
                }}
                onPointerCancel={() => onBlockChange(false)}
                onLostPointerCapture={() => onBlockChange(false)}
                className={`touch-btn touch-none px-2 sm:px-3.5 h-9 sm:h-11 rounded-xl border font-extrabold text-[10px] sm:text-xs uppercase flex items-center justify-center gap-1 sm:gap-1.5 shadow-lg cursor-pointer transition ${
                  battle.isBlocking
                    ? 'bg-sky-500 border-sky-200 text-slate-950'
                    : 'bg-slate-950/85 hover:bg-slate-900 border-sky-500/45 text-sky-200'
                }`}
              >
                <Shield size={12} className="sm:w-[14px] sm:h-[14px]" />
                <span>Block</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAttack(true);
                }}
                className={`touch-btn touch-none px-2 sm:px-3.5 h-9 sm:h-11 rounded-xl border font-extrabold text-[10px] sm:text-xs uppercase flex items-center justify-center gap-1 sm:gap-1.5 shadow-lg cursor-pointer transition ${
                  battle.specialCooldown > 0
                    ? 'bg-slate-900/90 border-slate-700 text-slate-400'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 border-amber-300 text-slate-950'
                }`}
              >
                <Flame size={12} className="sm:w-[14px] sm:h-[14px]" />
                <span>{battle.specialCooldown > 0 ? `${battle.specialCooldown}s` : 'Power'}</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAttack(false);
                }}
                className="touch-btn touch-none px-2 sm:px-4 h-9 sm:h-12 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 active:scale-95 border border-rose-300 text-white font-black text-[10px] sm:text-xs uppercase flex items-center justify-center gap-1 sm:gap-1.5 shadow-xl cursor-pointer transition"
              >
                <Swords size={13} className="sm:w-[15px] sm:h-[15px]" />
                <span>Attack</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className="touch-btn touch-none px-2 sm:px-3.5 h-9 sm:h-11 bg-emerald-500 hover:bg-emerald-400 active:scale-95 border border-emerald-300 rounded-xl text-slate-950 font-black text-[10px] sm:text-xs uppercase flex items-center justify-center gap-1 sm:gap-1.5 shadow-lg cursor-pointer transition"
                title="Jump (Space)"
              >
                <ArrowUp size={12} className="sm:w-[14px] sm:h-[14px]" />
                <span>Jump</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
