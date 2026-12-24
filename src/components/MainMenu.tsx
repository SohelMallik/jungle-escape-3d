import React from 'react';
import {
  Play,
  Swords,
  Trophy,
  ShoppingBag,
  Users,
  Settings,
  BookOpen,
  Volume2,
  VolumeX,
  LogIn,
  UserPlus,
  User,
  Sun,
  Moon,
  Sunset,
  Clock,
  CloudRain,
  Wind,
  CloudSun,
  Compass,
  Music,
} from 'lucide-react';
import { AuthUser, CharacterDef, SaveData, TimeOfDayPreset, WeatherType } from '../types/game';

interface MainMenuProps {
  saveData: SaveData;
  activeCharacter: CharacterDef;
  currentUser: AuthUser | null;
  skyTimeLabel: string;
  skyPreset: TimeOfDayPreset;
  isNight: boolean;
  weatherLabel: string;
  weatherPreset: WeatherType;
  isRaining: boolean;
  onStartRun: () => void;
  onStartExplore: () => void;
  onCycleTimeOfDay: () => void;
  onCycleWeather: () => void;
  onOpenShop: () => void;
  onOpenCharacters: () => void;
  onOpenRoutes: () => void;
  selectedRouteLabel: string;
  onOpenSettings: () => void;
  onOpenDocs: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onToggleMute: () => void;
  activeRemixLabel: string;
  onOpenRemix: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  activeCharacter,
  currentUser,
  skyTimeLabel,
  skyPreset,
  isNight,
  weatherLabel,
  weatherPreset,
  isRaining,
  onStartRun,
  onStartExplore,
  onCycleTimeOfDay,
  onCycleWeather,
  onOpenShop,
  onOpenCharacters,
  onOpenRoutes,
  selectedRouteLabel,
  onOpenSettings,
  onOpenDocs,
  onOpenAuth,
  onToggleMute,
  activeRemixLabel,
  onOpenRemix,
}) => {
  const SkyIcon =
    skyPreset === 'NIGHT' || (skyPreset === 'AUTO' && isNight)
      ? Moon
      : skyPreset === 'SUNSET'
      ? Sunset
      : skyPreset === 'DAY'
      ? Sun
      : Clock;

  const WeatherIcon =
    weatherPreset === 'RAIN' || isRaining
      ? CloudRain
      : weatherPreset === 'BREEZY'
      ? Wind
      : CloudSun;

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-start safe-pad pointer-events-none select-none overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain">
      {/* Top Bar: Vault, Best Stats & Account Controls (Full feature parity, zero clipping on Mobile/Tablet/Laptop) */}
      <div className="flex flex-col md:flex-row md:flex-wrap items-stretch md:items-center justify-between gap-1.5 sm:gap-2 w-full min-w-0 pointer-events-auto shrink-0">
        {/* Left Stats: Gold Vault + All-Time High */}
        <div className="flex items-center justify-between md:justify-start gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2.5 bg-slate-950/85 border border-amber-500/30 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl sm:rounded-2xl shadow-xl min-w-0">
            <span className="text-base sm:text-xl leading-none shrink-0">🪙</span>
            <div className="flex flex-col leading-none">
              <span className="text-[7.5px] sm:text-[9px] uppercase font-bold tracking-wider text-slate-400 whitespace-nowrap">
                Gold Vault
              </span>
              <span className="text-xs sm:text-base font-mono font-extrabold text-amber-400 leading-tight whitespace-nowrap">
                {saveData.totalCoins.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-950/85 border border-slate-700/80 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl sm:rounded-2xl shadow-xl min-w-0">
            <Trophy className="text-amber-400 shrink-0 w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <div className="flex flex-col leading-none">
              <span className="text-[7.5px] sm:text-[9px] uppercase font-bold tracking-wider text-slate-400 whitespace-nowrap">
                All-Time High
              </span>
              <span className="text-xs sm:text-sm font-mono font-bold text-white leading-tight whitespace-nowrap">
                {saveData.highScore.toLocaleString()} pts
              </span>
            </div>
          </div>
        </div>

        {/* Right Controls: Sky, Weather, Account/Auth, Audio */}
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-1 sm:gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onCycleTimeOfDay}
            className="touch-btn flex items-center gap-1 bg-slate-950/85 hover:bg-slate-900 border border-sky-500/40 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-bold text-sky-200 shadow-lg transition cursor-pointer whitespace-nowrap"
            title="Switch Day / Sunset / Night Cycle (Key: T)"
            aria-label={`Sky: ${skyTimeLabel}`}
          >
            <SkyIcon size={13} className={`${isNight ? 'text-indigo-300' : 'text-amber-300'} sm:w-3.5 sm:h-3.5 shrink-0`} />
            <span>{skyTimeLabel}</span>
          </button>

          <button
            type="button"
            onClick={onCycleWeather}
            className="touch-btn flex items-center gap-1 bg-slate-950/85 hover:bg-slate-900 border border-cyan-500/40 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-bold text-cyan-200 shadow-lg transition cursor-pointer whitespace-nowrap"
            title="Switch Weather: Clear / Breezy / Rain (Key: R)"
            aria-label={`Weather: ${weatherLabel}`}
          >
            <WeatherIcon size={13} className={`${isRaining ? 'text-cyan-300' : 'text-emerald-300'} sm:w-3.5 sm:h-3.5 shrink-0`} />
            <span>{weatherLabel}</span>
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="touch-btn flex items-center gap-1.5 bg-slate-950/90 hover:bg-slate-900 border border-emerald-500/40 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-white shadow-xl transition cursor-pointer"
              title="Explorer Account"
            >
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="w-5 h-5 sm:w-6 sm:h-6 rounded-md object-cover border border-amber-400/50 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 font-bold text-xs shrink-0">
                  <User size={12} />
                </div>
              )}
              <div className="flex flex-col text-left leading-none">
                <span className="text-[7.5px] sm:text-[9px] text-emerald-400 font-bold uppercase tracking-wider leading-none">
                  {currentUser.provider}
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-100 max-w-[76px] sm:max-w-[96px] truncate leading-tight">
                  {currentUser.name}
                </span>
              </div>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="touch-btn px-2 sm:px-2.5 py-1 sm:py-1.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-bold text-slate-200 hover:text-white flex items-center gap-1 shadow-lg transition cursor-pointer whitespace-nowrap"
              >
                <LogIn size={12} className="text-amber-400 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="touch-btn px-2 sm:px-2.5 py-1 sm:py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-black flex items-center gap-1 shadow-lg transition cursor-pointer whitespace-nowrap"
              >
                <UserPlus size={12} className="sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Register</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenRemix}
            className="touch-btn flex items-center gap-1 bg-slate-950/85 hover:bg-slate-900 border border-amber-500/45 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-bold text-amber-200 shadow-lg transition cursor-pointer whitespace-nowrap"
            title="Choose Background Music Remix"
            aria-label={`Remix: ${activeRemixLabel}`}
          >
            <Music size={13} className="text-amber-400 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>{activeRemixLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="touch-btn w-7 h-7 sm:w-9 sm:h-9 bg-slate-900/85 hover:bg-slate-800 border border-slate-700 rounded-lg sm:rounded-xl flex items-center justify-center text-slate-300 hover:text-white transition shadow-lg cursor-pointer shrink-0"
            title="Toggle Audio"
            aria-label="Toggle Audio"
          >
            {saveData.settings.isMuted ? (
              <VolumeX size={14} className="sm:w-4 sm:h-4" />
            ) : (
              <Volume2 size={14} className="sm:w-4 sm:h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Unified Center + Action Stack: Always stays fully visible on Mobile, Tablet & Laptop */}
      <div className="flex flex-col items-center justify-center w-full max-w-xl mx-auto mt-4 sm:mt-6 lg:mt-auto mb-auto lg:mb-2 gap-3 sm:gap-4 px-1 pointer-events-none">
        {/* Title & Explorer Badge */}
        <div className="flex flex-col items-center text-center w-full">
          <div className="inline-block px-2.5 py-0.5 sm:px-3 sm:py-1 bg-slate-950/80 border border-sky-400/50 rounded-full text-sky-200 text-[9px] sm:text-[11px] font-mono font-bold tracking-widest uppercase mb-1.5 sm:mb-2 shadow">
            3D Open World &amp; Endless Temple Runner
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-400 to-amber-600 drop-shadow-[0_3px_10px_rgba(2,6,23,0.95)] leading-tight">
            JUNGLE ESCAPE 3D
          </h1>
          <p className="text-white text-[11px] sm:text-sm md:text-base max-w-lg mt-1.5 sm:mt-2 px-2.5 py-1 rounded-xl bg-slate-950/45 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] font-medium leading-snug">
            Outrun the Shadow Beast in Endless Runner, or battle monsters across Sunstone Island&apos;s 3D Battle World.
          </p>

          {/* Selected Explorer Badge (Full perk text wraps cleanly on mobile) */}
          <div className="mt-2 sm:mt-3 flex items-center gap-2 bg-slate-950/90 border border-amber-500/50 px-3 py-1 sm:py-1.5 rounded-2xl sm:rounded-full pointer-events-auto shadow-lg max-w-full">
            <img
              src={activeCharacter.avatarUrl || '/assets/aistudio/da75652d-9ded-447b-bd9e-e579de5a9cd4_fb88f14e.png'}
              alt={activeCharacter.name}
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-cover border border-amber-400 shrink-0"
            />
            <span className="text-[10px] sm:text-xs text-slate-200 text-left leading-tight">
              Explorer: <strong className="text-amber-300">{activeCharacter.name}</strong> ({activeCharacter.perk})
            </span>
          </div>
        </div>

        {/* Action Bar: Dual Mode CTAs & Modal Triggers */}
        <div className="flex flex-col items-center gap-2 sm:gap-2.5 w-full pointer-events-auto mt-1 sm:mt-2">
          {/* Primary Action Row: Endless Runner + 3D Battle World */}
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5 w-full">
            <button
              type="button"
              onClick={onStartRun}
              className="touch-btn w-full py-3 sm:py-3.5 px-2 sm:px-6 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-98 transition shadow-[0_6px_25px_rgba(245,158,11,0.5)] rounded-2xl flex items-center justify-center gap-1.5 sm:gap-2.5 text-slate-950 font-black text-xs sm:text-lg tracking-wide sm:tracking-wider cursor-pointer border-t-2 border-amber-200 whitespace-nowrap"
            >
              <Play size={16} className="fill-slate-950 sm:w-[22px] sm:h-[22px] shrink-0" />
              <span>RUN NOW</span>
            </button>

            <button
              type="button"
              onClick={onStartExplore}
              className="touch-btn w-full py-3 sm:py-3.5 px-2 sm:px-6 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 active:scale-98 transition shadow-[0_6px_25px_rgba(16,185,129,0.45)] rounded-2xl flex items-center justify-center gap-1.5 sm:gap-2.5 text-slate-950 font-black text-xs sm:text-lg tracking-wide sm:tracking-wider cursor-pointer border-t-2 border-emerald-200 whitespace-nowrap"
            >
              <Swords size={16} className="sm:w-[22px] sm:h-[22px] shrink-0" />
              <span>BATTLE WORLD</span>
            </button>
          </div>

          {/* Secondary Navigation Row (Identical 5 labels on Mobile, Tablet & Laptop) */}
          <div className="grid grid-cols-5 gap-1 sm:gap-2 w-full">
            <button
              type="button"
              onClick={onOpenRoutes}
              className="touch-btn flex flex-col items-center justify-center gap-0.5 sm:gap-1 py-2 sm:py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-amber-500/40 rounded-xl text-amber-200 hover:text-white transition cursor-pointer text-[8.5px] sm:text-[11px] font-semibold min-w-0"
              title={`Current Route: ${selectedRouteLabel}`}
            >
              <Compass size={16} className="text-amber-400 shrink-0 sm:w-[17px] sm:h-[17px]" />
              <span className="max-w-full whitespace-nowrap">Routes</span>
            </button>

            <button
              type="button"
              onClick={onOpenCharacters}
              className="touch-btn flex flex-col items-center justify-center gap-0.5 sm:gap-1 py-2 sm:py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[8.5px] sm:text-[11px] font-semibold min-w-0"
            >
              <Users size={16} className="text-amber-400 shrink-0 sm:w-[17px] sm:h-[17px]" />
              <span className="max-w-full whitespace-nowrap">Explorers</span>
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              className="touch-btn flex flex-col items-center justify-center gap-0.5 sm:gap-1 py-2 sm:py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[8.5px] sm:text-[11px] font-semibold min-w-0"
            >
              <ShoppingBag size={16} className="text-amber-400 shrink-0 sm:w-[17px] sm:h-[17px]" />
              <span className="max-w-full whitespace-nowrap">Upgrades</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="touch-btn flex flex-col items-center justify-center gap-0.5 sm:gap-1 py-2 sm:py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[8.5px] sm:text-[11px] font-semibold min-w-0"
            >
              <Settings size={16} className="text-amber-400 shrink-0 sm:w-[17px] sm:h-[17px]" />
              <span className="max-w-full whitespace-nowrap">Settings</span>
            </button>

            <button
              type="button"
              onClick={onOpenDocs}
              className="touch-btn flex flex-col items-center justify-center gap-0.5 sm:gap-1 py-2 sm:py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[8.5px] sm:text-[11px] font-semibold min-w-0"
            >
              <BookOpen size={16} className="text-emerald-400 shrink-0 sm:w-[17px] sm:h-[17px]" />
              <span className="max-w-full whitespace-nowrap">Manual</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
