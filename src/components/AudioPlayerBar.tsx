import { Download, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { HistoryItem } from '../types/tts';
import { formatDuration, triggerMp3Download } from '../utils/historyDb';

interface AudioPlayerBarProps {
  item: HistoryItem | null;
  isGenerating?: boolean;
}

const WAVE_BARS = [
  28, 52, 74, 42, 88, 65, 95, 48, 70, 84, 38, 92, 62, 78, 45, 86, 56, 72, 90,
  40, 68, 82, 50, 76, 60, 88, 44, 66, 54, 34,
];

export function AudioPlayerBar({ item, isGenerating }: AudioPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!item?.audioBlob) {
      setAudioUrl(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    const url = URL.createObjectURL(item.audioBlob);
    setAudioUrl(url);
    setCurrentTime(0);
    setDuration(item.durationSec || 0);
    setIsPlaying(false);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [item]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(el.duration || 0);
    };
    const onTimeUpdate = () => setCurrentTime(el.currentTime);
    const onLoadedMetadata = () => {
      if (Number.isFinite(el.duration)) {
        setDuration(el.duration);
      }
    };

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('loadedmetadata', onLoadedMetadata);

    // Auto-play newly generated output
    el.play().catch(() => {
      setIsPlaying(false);
    });

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
    };
  }, [audioUrl]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      if (el.ended || (duration > 0 && el.currentTime >= duration - 0.05)) {
        el.currentTime = 0;
      }
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleReplay = () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.play().catch(() => {});
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    if (!el) return;
    const nextTime = Number(e.target.value);
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  if (isGenerating) {
    return (
      <div className="rounded-2xl border border-indigo-500/30 bg-[#0d1226]/90 p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/30 to-blue-600/30 border border-indigo-400/30">
              <Volume2 className="h-5 w-5 text-indigo-300 animate-pulse" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                Synthesizing neural speech…
              </p>
              <p className="text-xs text-slate-400">
                Streaming MP3 audio from ElevenLabs engine
              </p>
            </div>
          </div>
          <div className="flex items-end gap-1 h-7" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                className="w-1 rounded-full bg-gradient-to-t from-indigo-500 to-violet-400 animate-pulse"
                style={{
                  height: `${40 + ((idx * 17) % 55)}%`,
                  animationDelay: `${idx * 110}ms`,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!item || !item.audioBlob) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0b1022]/80 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-slate-400">
              <Volume2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-200">
                Audio output studio ready
              </p>
              <p className="text-xs text-slate-400">
                Enter text above and click Generate Voice to play and download MP3 audio.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
            MP3 · 44.1 kHz
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-[#101631] via-[#0d1226] to-[#0a0f20] p-5 shadow-[0_12px_40px_rgba(15,23,42,0.5)]">
      {audioUrl && <audio ref={audioRef} src={audioUrl} preload="metadata" />}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause generated audio' : 'Play generated audio'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-[0_4px_18px_rgba(99,102,241,0.45)] hover:brightness-110 transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-300"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="h-5 w-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            title="Replay from beginning"
            aria-label="Replay audio from start"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-white truncate">
                {item.voiceName}
              </p>
              <button
                type="button"
                onClick={() =>
                  item.audioBlob &&
                  triggerMp3Download(item.audioBlob, item.voiceName, item.id)
                }
                title={`Download ${item.voiceName} MP3`}
                aria-label={`Download ${item.voiceName} MP3`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/35 hover:text-white border border-indigo-400/30 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate mt-0.5">
              <span>{item.modelName}</span>
              <span aria-hidden="true">·</span>
              <span>{item.languageName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {item.charCount} chars
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            item.audioBlob &&
            triggerMp3Download(item.audioBlob, item.voiceName, item.id)
          }
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-4 text-sm font-medium text-indigo-100 hover:bg-indigo-500/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 text-indigo-300" />
          <span>Download MP3</span>
        </button>
      </div>

      {/* Waveform + Scrubber */}
      <div className="space-y-2">
        <div className="flex items-end gap-1 h-8 px-1" aria-hidden="true">
          {WAVE_BARS.map((heightPct, i) => {
            const barProgress = (i + 1) / WAVE_BARS.length;
            const active = barProgress <= progressRatio;
            return (
              <div
                key={i}
                className={`flex-1 rounded-full transition-colors ${
                  active
                    ? 'bg-gradient-to-t from-violet-500 to-blue-400'
                    : 'bg-white/12'
                }`}
                style={{ height: `${heightPct}%` }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono tabular-nums text-slate-400 w-10">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.05}
            value={Math.min(currentTime, duration || 1)}
            onChange={handleSeek}
            aria-label="Seek audio position"
            className="ajay-slider flex-1 cursor-pointer"
          />
          <span className="text-xs font-mono tabular-nums text-slate-400 w-10 text-right">
            {formatDuration(duration)}
          </span>
        </div>
      </div>
    </div>
  );
}
