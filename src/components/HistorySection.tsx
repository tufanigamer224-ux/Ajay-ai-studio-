import {
  Clock,
  Download,
  Pause,
  Play,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { HistoryItem } from '../types/tts';
import { formatDuration, triggerMp3Download } from '../utils/historyDb';

interface HistorySectionProps {
  items: HistoryItem[];
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onReuseText: (item: HistoryItem) => void;
}

export function HistorySection({
  items,
  onDeleteItem,
  onClearAll,
  onReuseText,
}: HistorySectionProps) {
  const [search, setSearch] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (currentUrlRef.current) {
        URL.revokeObjectURL(currentUrlRef.current);
      }
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.text.toLowerCase().includes(q) ||
        item.voiceName.toLowerCase().includes(q) ||
        item.languageName.toLowerCase().includes(q)
    );
  }, [items, search]);

  const playItem = (item: HistoryItem, restart = false) => {
    if (!item.audioBlob) return;

    if (playingId === item.id && audioRef.current && !restart) {
      if (audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
        setIsPaused(false);
      } else {
        audioRef.current.pause();
        setIsPaused(true);
      }
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }

    const url = URL.createObjectURL(item.audioBlob);
    currentUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingId(item.id);
    setIsPaused(false);

    audio.onended = () => {
      setPlayingId(null);
      setIsPaused(false);
    };
    audio.onerror = () => {
      setPlayingId(null);
      setIsPaused(false);
    };
    audio.play().catch(() => {
      setPlayingId(null);
    });
  };

  return (
    <section
      id="history"
      className="rounded-2xl border border-white/10 bg-[#0b1022]/85 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Generation History
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Play, replay, or download any generated MP3 audio file locally
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {items.length > 0 && (
            <>
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search script or voice…"
                  className="h-10 w-full rounded-xl border border-white/12 bg-[#070b18] pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={onClearAll}
                className="h-10 rounded-xl border border-white/10 px-3.5 text-xs font-medium text-slate-300 hover:bg-rose-500/10 hover:text-rose-200 hover:border-rose-500/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Clear History
              </button>
            </>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-[#080c1b]/60 px-6 py-10 text-center">
          <Clock className="mx-auto h-7 w-7 text-slate-500 mb-2.5" />
          <p className="text-sm font-medium text-slate-300">
            No generated audio files yet
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Synthesized speeches appear here automatically with instant MP3 playback and download.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#080c1b]/60 px-6 py-8 text-center text-sm text-slate-400">
          No matching entries for "{search}".
        </div>
      ) : (
        <div className="divide-y divide-white/8 border-t border-white/8">
          {filtered.map((item) => {
            const isActive = playingId === item.id;
            const isCurrentlyPlaying = isActive && !isPaused;

            return (
              <div
                key={item.id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/[0.02] px-2 -mx-2 rounded-xl transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                    <button
                      type="button"
                      onClick={() => playItem(item)}
                      aria-label={
                        isCurrentlyPlaying
                          ? `Pause ${item.voiceName} audio`
                          : `Play ${item.voiceName} audio`
                      }
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition-all cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-[0_2px_12px_rgba(99,102,241,0.4)]'
                          : 'border border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {isCurrentlyPlaying ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 fill-current ml-0.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => playItem(item, true)}
                      title="Replay"
                      aria-label={`Replay ${item.voiceName} audio`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    {/* Voice Name + MP3 Download Icon Right Next to Voice */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {item.voiceName}
                      </span>
                      {item.audioBlob && (
                        <button
                          type="button"
                          onClick={() =>
                            triggerMp3Download(
                              item.audioBlob!,
                              item.voiceName,
                              item.id
                            )
                          }
                          title={`Download ${item.voiceName} MP3`}
                          aria-label={`Download ${item.voiceName} MP3`}
                          className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/30 hover:text-white transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5 text-indigo-300" />
                          <span>MP3</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onReuseText(item)}
                        className="text-xs text-slate-400 hover:text-indigo-300 underline-offset-2 hover:underline cursor-pointer"
                      >
                        Load into editor
                      </button>
                    </div>

                    <p className="text-sm text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                      {item.text}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 mt-1.5">
                      <span>{item.languageName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.modelName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.charCount} chars
                      </span>
                      {item.durationSec > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDuration(item.durationSec)}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                  {item.audioBlob && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerMp3Download(
                          item.audioBlob!,
                          item.voiceName,
                          item.id
                        )
                      }
                      aria-label="Download MP3 file"
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-3.5 text-xs font-medium text-slate-200 hover:bg-indigo-500/20 hover:border-indigo-400/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="h-4 w-4 text-indigo-300" />
                      <span>Download</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (playingId === item.id && audioRef.current) {
                        audioRef.current.pause();
                        setPlayingId(null);
                      }
                      onDeleteItem(item.id);
                    }}
                    title="Delete entry"
                    aria-label="Delete history item"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
