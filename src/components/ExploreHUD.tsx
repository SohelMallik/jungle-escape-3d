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
} from 'lucide-react';
import { ExploreState, TimeOfDayPreset, WeatherType } from '../types/game';

interface ExploreHUDProps {
  exploreState: ExploreState;
  totalVaultCoins: number;
  onCycleTimeOfDay: () => void;
  onCycleWeather: () => void;
  onToggleSprint: () => void;
  onInteract: () => void;
  onJump: () => void;
  onAttack: (isSpecial?: boolean) => void;
  onBlockChange: (blocking: boolean) => void;
  onSwitchToRunner: () => void;
  onMainMenu: () => void;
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
  onInteract,
  onJump,
  onAttack,
  onBlockChange,
  onSwitchToRunner,
  onMainMenu,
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
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      onInputChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      onInputChange(key, false);
    },
    onPointerLeave: () => onInputChange(key, false),
    onPointerCancel: () => onInputChange(key, false),
  });

  const isLowHp = battle.hp > 0 && battle.hp <= 30;

  return (
    <div
      className={`absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-3.5 md:p-5 overflow-hidden transition-shadow ${
        isLowHp ? 'shadow-[inset_0_0_70px_rgba(239,68,68,0.45)]' : ''
      }`}
    >
      {/* Top Bar: Corner Battle Stats (Left) | Engaged Target HP (Top Edge) | Controls (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-2 w-full">
        {/* Top-Left Corner: Hero HP, Stamina, Wave & Location */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div
            className={`bg-slate-950/85 border px-3 py-2 rounded-xl shadow-xl w-56 ${
              isLowHp ? 'border-red-500 animate-pulse' : 'border-emerald-500/40'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              <span>Battle World • Wave {battle.wave}</span>
              <span className="text-amber-300 font-mono">
                {battle.enemiesDefeated} KO
              </span>
            </div>
            <div className="text-xs font-extrabold text-white truncate mt-0.5">
              {exploreState.locationName}
            </div>

            {/* Hero Health Credit Bar */}
            <div className="mt-1.5 flex items-center gap-1.5">
              <Heart size={12} className="text-rose-400 shrink-0 fill-rose-500/40" />
              <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    isLowHp
                      ? 'bg-red-500'
                      : 'bg-gradient-to-r from-rose-500 to-emerald-400'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-slate-200 w-14 text-right">
                {battle.hp}/{battle.maxHp}
              </span>
            </div>

            {/* Stamina Bar */}
            <div className="mt-1 flex items-center gap-1.5">
              <Zap size={12} className="text-sky-400 shrink-0" />
              <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 rounded-full"
                  style={{ width: `${stamPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-slate-400 w-10 text-right">
                {battle.stamina}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold">
            <div className="flex items-center gap-1 bg-slate-950/85 border border-amber-500/35 px-2.5 py-1 rounded-lg text-amber-300 shadow">
              <span>🪙</span>
              <span>{totalVaultCoins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1 bg-slate-950/85 border border-cyan-500/35 px-2.5 py-1 rounded-lg text-cyan-300 shadow">
              <Sparkles size={12} />
              <span>
                {exploreState.interactionsCompleted}/{exploreState.totalInteractions}
              </span>
            </div>
            <div className="flex items-center gap-1 bg-slate-950/85 border border-rose-500/35 px-2.5 py-1 rounded-lg text-rose-300 shadow">
              <Skull size={12} />
              <span>{battle.activeEnemies} Left</span>
            </div>
          </div>
        </div>

        {/* Top-Edge Compact Engaged Target HP (Only at very top edge when fighting) */}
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

        {/* Top-Right Controls */}
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <button
            onClick={onCycleTimeOfDay}
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-2 bg-slate-950/85 hover:bg-slate-900 border border-sky-400/40 px-3 py-2 rounded-xl text-xs font-bold text-sky-200 shadow-lg transition cursor-pointer"
            title="Cycle Sky Time of Day (Key: T)"
          >
            <TimeIcon size={16} className={exploreState.isNight ? 'text-indigo-300' : 'text-amber-300'} />
            <span className="hidden sm:inline text-white">{exploreState.timeOfDayLabel}</span>
          </button>

          <button
            onClick={onCycleWeather}
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-2 bg-slate-950/85 hover:bg-slate-900 border border-cyan-400/40 px-3 py-2 rounded-xl text-xs font-bold text-cyan-200 shadow-lg transition cursor-pointer"
            title="Cycle Weather (Key: R)"
          >
            <WeatherIcon size={16} className={exploreState.isRaining ? 'text-cyan-300' : 'text-emerald-300'} />
            <span className="hidden md:inline text-white">{exploreState.weatherLabel}</span>
          </button>

          <button
            onClick={onToggleSprint}
            onPointerDown={(e) => e.stopPropagation()}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold shadow-lg transition cursor-pointer ${
              exploreState.isSprinting
                ? 'bg-amber-500/90 border-amber-300 text-slate-950'
                : 'bg-slate-950/85 hover:bg-slate-900 border-slate-700 text-slate-200'
            }`}
            title="Toggle Walk / Run (Hold Shift)"
          >
            {exploreState.isSprinting ? <Zap size={15} /> : <Footprints size={15} />}
            <span>{exploreState.isSprinting ? 'RUN' : 'WALK'}</span>
          </button>

          <button
            onClick={onSwitchToRunner}
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black shadow-lg transition cursor-pointer"
            title="Switch to Endless Runner Mode"
          >
            <Play size={14} className="fill-slate-950" />
            <span className="hidden sm:inline">Run Now</span>
          </button>

          <button
            onClick={onMainMenu}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-10 h-10 bg-slate-950/85 hover:bg-slate-900 border border-slate-700 rounded-xl flex items-center justify-center text-slate-200 hover:text-white shadow-lg transition cursor-pointer"
            title="Return to Main Menu (Esc)"
          >
            <Home size={18} />
          </button>
        </div>
      </div>

      {/* Bottom Area: Clean Bottom-Docked Action Controls & Status (Leaves Front Center 100% Clear) */}
      <div className="flex flex-col items-center gap-2 w-full">
        {/* Contextual Interact / Heal Prompt */}
        {exploreState.nearbyPrompt && (
          <button
            onClick={onInteract}
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs md:text-sm tracking-wide shadow-xl border-t-2 border-amber-200 flex items-center gap-2 transition cursor-pointer"
          >
            <span className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 font-mono text-xs">E</span>
            <span>{exploreState.nearbyPrompt} (+Heal)</span>
          </button>
        )}

        {/* Quiet bottom-edge battle notification */}
        {(battle.battleStatus || exploreState.interactFeedback) && (
          <div className="max-w-lg px-3.5 py-1.5 rounded-lg bg-slate-950/85 border border-emerald-500/40 text-emerald-100 text-xs font-bold text-center shadow-lg">
            {battle.battleStatus || exploreState.interactFeedback}
          </div>
        )}

        {/* Responsive Controls Row (Movement D-Pad on Touch + Battle Action Buttons on All Screens) */}
        <div className="flex justify-between items-end w-full gap-2 pointer-events-auto">
          {/* Mobile / Touch D-Pad */}
          <div className="grid grid-cols-3 gap-1.5 w-36 md:hidden">
            <div />
            <button
              {...bindHold('forward')}
              className="h-11 bg-slate-950/80 active:bg-emerald-600/80 border border-slate-700 rounded-xl flex items-center justify-center text-white"
            >
              <ArrowUp size={20} />
            </button>
            <div />
            <button
              {...bindHold('left')}
              className="h-11 bg-slate-950/80 active:bg-emerald-600/80 border border-slate-700 rounded-xl flex items-center justify-center text-white"
            >
              <ArrowLeft size={20} />
            </button>
            <button
              {...bindHold('backward')}
              className="h-11 bg-slate-950/80 active:bg-emerald-600/80 border border-slate-700 rounded-xl flex items-center justify-center text-white"
            >
              <ArrowDown size={20} />
            </button>
            <button
              {...bindHold('right')}
              className="h-11 bg-slate-950/80 active:bg-emerald-600/80 border border-slate-700 rounded-xl flex items-center justify-center text-white"
            >
              <ArrowRight size={20} />
            </button>
          </div>

          {/* Desktop Compact Hints */}
          <div className="hidden md:flex items-center gap-2.5 bg-slate-950/80 border border-slate-800 px-3.5 py-1.5 rounded-xl text-[11px] font-mono text-slate-300 shadow-lg">
            <span>[WASD] Move</span>
            <span className="text-slate-600">•</span>
            <span>[Shift] Run</span>
            <span className="text-slate-600">•</span>
            <span>[Space] Jump</span>
            <span className="text-slate-600">•</span>
            <span>[Click / F] Slash</span>
            <span className="text-slate-600">•</span>
            <span>[K] Whirlwind</span>
            <span className="text-slate-600">•</span>
            <span>[B / R-Click] Block</span>
          </div>

          {/* Easy Battle Action Cluster (Always Clickable/Tappable) */}
          <div className="flex flex-col items-end gap-1.5 ml-auto">
            <div className="flex gap-1.5 md:hidden">
              <button
                {...bindHold('camLeft')}
                className="w-10 h-9 bg-slate-950/80 border border-slate-700 rounded-lg flex items-center justify-center text-sky-300"
              >
                <RotateCcw size={16} />
              </button>
              <button
                {...bindHold('camRight')}
                className="w-10 h-9 bg-slate-950/80 border border-slate-700 rounded-lg flex items-center justify-center text-sky-300"
              >
                <RotateCw size={16} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onBlockChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onBlockChange(false);
                }}
                onPointerLeave={() => onBlockChange(false)}
                onPointerCancel={() => onBlockChange(false)}
                className={`px-3.5 h-11 rounded-xl border font-extrabold text-xs uppercase flex items-center gap-1.5 shadow-lg cursor-pointer transition ${
                  battle.isBlocking
                    ? 'bg-sky-500 border-sky-200 text-slate-950'
                    : 'bg-slate-950/85 hover:bg-slate-900 border-sky-500/45 text-sky-200'
                }`}
              >
                <Shield size={15} />
                <span>Block</span>
              </button>

              <button
                onClick={() => onAttack(true)}
                onPointerDown={(e) => e.stopPropagation()}
                className={`px-3.5 h-11 rounded-xl border font-extrabold text-xs uppercase flex items-center gap-1.5 shadow-lg cursor-pointer transition ${
                  battle.specialCooldown > 0
                    ? 'bg-slate-900/90 border-slate-700 text-slate-400'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 border-amber-300 text-slate-950'
                }`}
              >
                <Flame size={15} />
                <span>{battle.specialCooldown > 0 ? `${battle.specialCooldown}s` : 'Power'}</span>
              </button>

              <button
                onClick={() => onAttack(false)}
                onPointerDown={(e) => e.stopPropagation()}
                className="px-4 h-12 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 active:scale-95 border border-rose-300 text-white font-black text-xs uppercase flex items-center gap-1.5 shadow-xl cursor-pointer transition"
              >
                <Swords size={16} />
                <span>Attack</span>
              </button>

              <button
                onClick={onJump}
                onPointerDown={(e) => e.stopPropagation()}
                className="px-3.5 h-11 md:hidden bg-emerald-500 active:bg-emerald-400 border border-emerald-300 rounded-xl text-slate-950 font-black text-xs uppercase shadow-lg"
              >
                Jump
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
