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
    <div className="absolute inset-0 flex flex-col justify-between p-4 md:p-6 pointer-events-none select-none">
      {/* Top Bar: Vault, Best Stats & Account Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full pointer-events-auto">
        <div className="flex items-center gap-3 bg-slate-950/85 border border-amber-500/30 px-4 py-2 rounded-2xl shadow-xl">
          <span className="text-2xl">🪙</span>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Gold Vault</span>
            <span className="text-lg font-mono font-extrabold text-amber-400 leading-tight">
              {saveData.totalCoins.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 bg-slate-950/85 border border-slate-700/80 px-4 py-2 rounded-2xl shadow-xl">
            <Trophy className="text-amber-400" size={18} />
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">All-Time High</span>
              <span className="text-base font-mono font-bold text-white leading-tight">
                {saveData.highScore.toLocaleString()} pts
              </span>
            </div>
          </div>

          <button
            onClick={onCycleTimeOfDay}
            className="hidden md:flex items-center gap-2 bg-slate-950/85 hover:bg-slate-900 border border-sky-500/40 px-3 py-2 rounded-2xl text-xs font-bold text-sky-200 shadow-lg transition cursor-pointer"
            title="Switch Day / Sunset / Night Cycle (Key: T)"
          >
            <SkyIcon size={16} className={isNight ? 'text-indigo-300' : 'text-amber-300'} />
            <span>{skyTimeLabel}</span>
          </button>

          <button
            onClick={onCycleWeather}
            className="hidden lg:flex items-center gap-2 bg-slate-950/85 hover:bg-slate-900 border border-cyan-500/40 px-3 py-2 rounded-2xl text-xs font-bold text-cyan-200 shadow-lg transition cursor-pointer"
            title="Switch Weather: Clear / Breezy / Rain (Key: R)"
          >
            <WeatherIcon size={16} className={isRaining ? 'text-cyan-300' : 'text-emerald-300'} />
            <span>{weatherLabel}</span>
          </button>

          {currentUser ? (
            <button
              onClick={() => onOpenAuth('login')}
              className="flex items-center gap-2.5 bg-slate-950/90 hover:bg-slate-900 border border-emerald-500/40 px-3.5 py-2 rounded-2xl text-white shadow-xl transition cursor-pointer"
              title="Explorer Account"
            >
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="w-7 h-7 rounded-lg object-cover border border-amber-400/50"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 font-bold text-xs">
                  <User size={14} />
                </div>
              )}
              <div className="flex flex-col text-left">
                <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider leading-none">
                  {currentUser.provider}
                </span>
                <span className="text-xs font-bold text-slate-100 max-w-[110px] truncate leading-tight">
                  {currentUser.name}
                </span>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onOpenAuth('login')}
                className="px-3.5 py-2.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-slate-200 hover:text-white flex items-center gap-1.5 shadow-lg transition cursor-pointer"
              >
                <LogIn size={15} className="text-amber-400" />
                <span>Login</span>
              </button>
              <button
                onClick={() => onOpenAuth('register')}
                className="px-3.5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-lg transition cursor-pointer"
              >
                <UserPlus size={15} />
                <span>Register</span>
              </button>
            </div>
          )}

          <button
            onClick={onToggleMute}
            className="w-11 h-11 bg-slate-900/85 hover:bg-slate-800 border border-slate-700 rounded-2xl flex items-center justify-center text-slate-300 hover:text-white transition shadow-lg cursor-pointer"
            title="Toggle Audio"
          >
            {saveData.settings.isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </div>

      {/* Center Banner: Game Title & Active Explorer Tag */}
      <div className="flex flex-col items-center text-center my-auto pointer-events-none">
        <div className="inline-block px-3 py-1 bg-slate-950/75 border border-sky-400/50 rounded-full text-sky-200 text-xs font-mono font-bold tracking-widest uppercase mb-2">
          3D Open World &amp; Endless Temple Runner
        </div>
        <h1 className="text-4xl md:text-6xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-400 to-amber-600 drop-shadow-[0_4px_18px_rgba(15,23,42,0.85)]">
          JUNGLE ESCAPE 3D
        </h1>
        <p className="text-white text-sm md:text-base max-w-lg mt-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] font-medium">
          Outrun the Shadow Beast in Endless Runner, or battle monsters across Sunstone Island&apos;s 3D Battle World.
        </p>

        {/* Selected Explorer Pill */}
        <div className="mt-4 flex items-center gap-2.5 bg-slate-950/90 border border-amber-500/50 px-3.5 py-1.5 rounded-full pointer-events-auto shadow-lg">
          <img
            src={activeCharacter.avatarUrl || '/assets/aistudio/da75652d-9ded-447b-bd9e-e579de5a9cd4_fb88f14e.png'}
            alt={activeCharacter.name}
            className="w-7 h-7 rounded-full object-cover border border-amber-400"
          />
          <span className="text-xs text-slate-200">
            Explorer: <strong className="text-amber-300">{activeCharacter.name}</strong> ({activeCharacter.perk})
          </span>
        </div>
      </div>

      {/* Bottom Control Bar: Dual Mode CTAs & Modal Triggers */}
      <div className="flex flex-col items-center gap-3.5 w-full max-w-xl mx-auto pointer-events-auto">
        {/* Primary Action Row: Endless Runner + 3D Battle World */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
          <button
            onClick={onStartRun}
            className="w-full py-4 px-6 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-98 transition shadow-[0_6px_25px_rgba(245,158,11,0.5)] rounded-2xl flex items-center justify-center gap-2.5 text-slate-950 font-black text-lg tracking-wider cursor-pointer border-t-2 border-amber-200"
          >
            <Play size={22} className="fill-slate-950" />
            <span>RUN NOW</span>
          </button>

          <button
            onClick={onStartExplore}
            className="w-full py-4 px-6 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 active:scale-98 transition shadow-[0_6px_25px_rgba(16,185,129,0.45)] rounded-2xl flex items-center justify-center gap-2.5 text-slate-950 font-black text-lg tracking-wider cursor-pointer border-t-2 border-emerald-200"
          >
            <Swords size={22} />
            <span>BATTLE WORLD</span>
          </button>
        </div>

        {/* Secondary Navigation Row */}
        <div className="grid grid-cols-5 gap-2 w-full">
          <button
            onClick={onOpenRoutes}
            className="flex flex-col items-center justify-center gap-1 py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-amber-500/40 rounded-xl text-amber-200 hover:text-white transition cursor-pointer text-[11px] font-semibold"
            title={`Current Route: ${selectedRouteLabel}`}
          >
            <Compass size={18} className="text-amber-400" />
            <span>Routes</span>
          </button>

          <button
            onClick={onOpenCharacters}
            className="flex flex-col items-center justify-center gap-1 py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[11px] font-semibold"
          >
            <Users size={18} className="text-amber-400" />
            <span>Explorers</span>
          </button>

          <button
            onClick={onOpenShop}
            className="flex flex-col items-center justify-center gap-1 py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[11px] font-semibold"
          >
            <ShoppingBag size={18} className="text-amber-400" />
            <span>Upgrades</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="flex flex-col items-center justify-center gap-1 py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[11px] font-semibold"
          >
            <Settings size={18} className="text-amber-400" />
            <span>Settings</span>
          </button>

          <button
            onClick={onOpenDocs}
            className="flex flex-col items-center justify-center gap-1 py-2.5 bg-slate-950/85 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-slate-300 hover:text-white transition cursor-pointer text-[11px] font-semibold"
          >
            <BookOpen size={18} className="text-emerald-400" />
            <span>Manual</span>
          </button>
        </div>
      </div>
    </div>
  );
};
