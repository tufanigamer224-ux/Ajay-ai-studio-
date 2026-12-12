import { CheckCircle2, Film, Loader2, Mic, Upload, X } from 'lucide-react';
import { useState } from 'react';
import type { VoiceOption } from '../types/tts';
import { apiUrl } from '../utils/api';

interface VoiceCloneModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoSourceUrl: string;
  videoAudioSampleUrl: string;
  isVideoClonedReady: boolean;
  onVideoCloneSuccess: () => void;
  onCustomVoiceCreated: (voice: VoiceOption) => void;
}

export function VoiceCloneModal({
  isOpen,
  onClose,
  videoSourceUrl,
  videoAudioSampleUrl,
  isVideoClonedReady,
  onVideoCloneSuccess,
  onCustomVoiceCreated,
}: VoiceCloneModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [file, setFile] = useState<File | null>(null);
  const [cloningVideo, setCloningVideo] = useState(false);
  const [uploadingCustom, setUploadingCustom] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCloneVideoVoice = async () => {
    setError(null);
    setSuccessMsg(null);
    setCloningVideo(true);
    try {
      const resp = await fetch(apiUrl('/api/voices/clone-video'), { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.message || 'Failed to clone video voice.');
        return;
      }
      setSuccessMsg(
        `Video voice "${data.name}" is cloned and active in Custom Voices.`
      );
      onVideoCloneSuccess();
    } catch {
      setError('Network error while cloning video voice.');
    } finally {
      setCloningVideo(false);
    }
  };

  const handleUploadClone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Select an MP3, WAV, M4A, or MP4 file first.');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setUploadingCustom(true);

    try {
      const formData = new FormData();
      formData.append('name', name.trim() || 'Custom Studio Voice');
      formData.append('description', description.trim());
      formData.append('gender', gender);
      formData.append('file', file);

      const resp = await fetch(apiUrl('/api/voices/clone'), {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.message || 'Custom voice cloning failed.');
        return;
      }

      if (data.voice) {
        onCustomVoiceCreated(data.voice);
        setSuccessMsg(
          `Custom voice "${data.voice.name}" created for free and selected.`
        );
        setName('');
        setDescription('');
        setFile(null);
      }
    } catch {
      setError('Network error while uploading sample for voice cloning.');
    } finally {
      setUploadingCustom(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-clone-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/12 bg-[#0c1124] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/30 to-blue-600/30 border border-indigo-400/30 text-indigo-300">
              <Mic className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="voice-clone-title"
                className="font-display text-lg font-semibold text-white"
              >
                Free Custom Voice Cloning Studio
              </h2>
              <p className="text-xs text-slate-400">
                Clone voices for free from your video or any audio/video sample on all devices
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice cloning modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Attached Video Source Section */}
          <div className="rounded-xl border border-indigo-500/25 bg-[#111834]/80 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-indigo-300" />
                  <h3 className="text-sm font-semibold text-white">
                    Ajay — Uploaded Video Voice Clone (Free)
                  </h3>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Clean 8.5s speech sample extracted from your uploaded video, ready to generate unlimited Hindi & English speech for free.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloneVideoVoice}
                disabled={cloningVideo}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                {cloningVideo ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Activating…</span>
                  </>
                ) : isVideoClonedReady ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Active & Ready</span>
                  </>
                ) : (
                  <span>Activate Video Voice</span>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="rounded-lg overflow-hidden border border-white/10 bg-black aspect-video sm:aspect-[4/3] max-h-48 flex items-center justify-center">
                <video
                  src={videoSourceUrl}
                  controls
                  playsInline
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-slate-300">
                  Extracted Clean Voice Sample (MP3)
                </p>
                <audio
                  src={videoAudioSampleUrl}
                  controls
                  className="w-full h-10"
                />
                <p className="text-xs text-slate-400 leading-relaxed">
                  Select <span className="text-indigo-300 font-medium">Ajay — Video Voice Clone</span> in Custom Voices to generate unlimited speech free on any device.
                </p>
              </div>
            </div>
          </div>

          {/* Upload Another Voice */}
          <form onSubmit={handleUploadClone} className="space-y-4">
            <h3 className="text-sm font-semibold text-white">
              Clone Another Voice (Free Audio or Video Upload)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Voice Name
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ajay Narrator"
                  required
                  maxLength={60}
                  className="w-full rounded-xl border border-white/12 bg-[#080c1a] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Base Vocal Tone
                </span>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                  className="w-full rounded-xl border border-white/12 bg-[#080c1a] px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                >
                  <option value="male">Male Voice</option>
                  <option value="female">Female Voice</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Description (Optional)
                </span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Warm conversational voice"
                  maxLength={200}
                  className="w-full rounded-xl border border-white/12 bg-[#080c1a] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#080c1a]/70 px-4 py-6 text-center hover:border-indigo-400/60 transition-colors cursor-pointer">
              <Upload className="h-6 w-6 text-indigo-300 mb-2" />
              <span className="text-sm font-medium text-slate-200">
                {file ? file.name : 'Choose MP3, WAV, M4A, or MP4 video (max 25 MB)'}
              </span>
              <span className="text-xs text-slate-400 mt-1">
                Video files have their audio track automatically extracted before cloning
              </span>
              <input
                type="file"
                accept="audio/*,video/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl border border-white/12 px-4 text-sm font-medium text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={uploadingCustom || !file}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
              >
                {uploadingCustom ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Cloning Sample…</span>
                  </>
                ) : (
                  <span>Create Custom Voice</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
