import React from 'react';
import { X, Music, Volume2, VolumeX, Check, Disc3 } from 'lucide-react';
import { RemixId } from '../types/game';
import { REMIX_TRACKS } from '../game/audio/SoundEffects';

interface RemixModalProps {
  activeRemixId: RemixId;
  musicVolume: number;
  isMuted: boolean;
  onSelectRemix: (remixId: RemixId) => void;
  onChangeMusicVolume: (volume: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
}

export const RemixModal: React.FC<RemixModalProps> = ({
  activeRemixId,
  musicVolume,
  isMuted,
  onSelectRemix,
  onChangeMusicVolume,
  onToggleMute,
  onClose,
}) => {
  return (
    <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center p-3 sm:p-4 md:p-6 z-40 select-none">
      <div className="bg-slate-900 border-2 border-amber-500/45 rounded-3xl max-w-lg w-full max-h-full flex flex-col shadow-2xl overflow-y-auto touch-pan-y overscroll-contain">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/30 to-emerald-500/30 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
              <Disc3 size={22} className={!isMuted ? 'animate-spin' : ''} style={{ animationDuration: '4s' }} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-amber-300 tracking-wide truncate">
                CHOOSE YOUR REMIX
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Tap any track to switch &amp; hear it live
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="touch-btn w-9 h-9 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close Remix Selector"
          >
            <X size={18} />
          </button>
        </div>

        {/* Remix Track Grid */}
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          {REMIX_TRACKS.map((track) => {
            const isSelected = track.id === activeRemixId;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectRemix(track.id)}
                className={`touch-btn text-left p-3 rounded-2xl border-2 transition cursor-pointer flex flex-col gap-1.5 relative overflow-hidden ${
                  isSelected
                    ? 'bg-slate-800/95 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.28)]'
                    : 'bg-slate-950/80 hover:bg-slate-800/70 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className={`h-1 w-full rounded-full bg-gradient-to-r ${track.accent} ${isSelected ? 'opacity-100' : 'opacity-45'}`} />

                <div className="flex items-start justify-between gap-2 mt-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Music size={14} className={isSelected ? 'text-amber-300 shrink-0' : 'text-slate-400 shrink-0'} />
                    <span className={`text-xs sm:text-sm font-extrabold truncate ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                      {track.name}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-black uppercase shrink-0">
                      <Check size={10} />
                      ON
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
                  <span className="text-slate-400 truncate">{track.vibe}</span>
                  <span className="font-mono font-bold text-emerald-300 shrink-0">{track.bpm} BPM</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Music Volume & Mute */}
        <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 border-t border-slate-800 flex flex-col gap-3 shrink-0">
          <div className="flex items-center gap-3 bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
            <button
              type="button"
              onClick={onToggleMute}
              className={`touch-btn w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                isMuted ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
              }`}
              aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>

            <div className="flex-1 flex flex-col gap-1 min-w-0">
              <div className="flex justify-between text-[11px] font-bold">
                <span className="text-slate-300">Remix Music Volume</span>
                <span className="font-mono text-amber-400">{Math.round(musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={musicVolume}
                onChange={(e) => onChangeMusicVolume(parseFloat(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="touch-btn w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl transition cursor-pointer"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
