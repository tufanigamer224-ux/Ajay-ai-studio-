import { CheckCircle2, Loader2, Sliders, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TtsModelOption, VoiceOption } from '../types/tts';
import { apiUrl } from '../utils/api';

interface AdminDefaultsModalProps {
  isOpen: boolean;
  onClose: () => void;
  voices: VoiceOption[];
  models: TtsModelOption[];
  currentDefaultVoiceId: string;
  currentDefaultModelId: string;
  onSaved: (voiceId: string, modelId: string) => void;
}

export function AdminDefaultsModal({
  isOpen,
  onClose,
  voices,
  models,
  currentDefaultVoiceId,
  currentDefaultModelId,
  onSaved,
}: AdminDefaultsModalProps) {
  const [voiceId, setVoiceId] = useState(currentDefaultVoiceId);
  const [modelId, setModelId] = useState(currentDefaultModelId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setVoiceId(currentDefaultVoiceId);
      setModelId(currentDefaultModelId);
      setError(null);
      setSavedToast(false);
    }
  }, [isOpen, currentDefaultVoiceId, currentDefaultModelId]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const resp = await fetch(apiUrl('/api/config'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defaultVoiceId: voiceId,
          defaultModelId: modelId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.message || 'Unable to save default configuration.');
        return;
      }
      onSaved(data.config.defaultVoiceId, data.config.defaultModelId);
      setSavedToast(true);
      setTimeout(() => {
        onClose();
      }, 650);
    } catch {
      setError('Network error while saving admin defaults.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-defaults-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#0c1124] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="admin-defaults-title"
                className="font-display text-lg font-semibold text-white"
              >
                Admin Studio Defaults
              </h2>
              <p className="text-xs text-slate-400">
                Configure the default ElevenLabs voice and synthesis model for AJAY AI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin defaults"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {savedToast && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>Studio defaults saved and applied.</span>
            </div>
          )}

          <label className="block space-y-2">
            <span className="text-xs font-medium text-slate-300">
              Default Voice
            </span>
            <select
              value={voiceId}
              onChange={(e) => setVoiceId(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#080c1a] px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.category.toUpperCase()})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-2">
            <span className="text-xs font-medium text-slate-300">
              Default ElevenLabs Model
            </span>
            <select
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#080c1a] px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.badge ? `· ${m.badge}` : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-slate-400 leading-relaxed">
            API credentials remain strictly protected on the server via{' '}
            <code className="font-mono text-indigo-300">ELEVENLABS_API_KEY</code>.
            Default selections apply immediately for all sessions.
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-white/12 px-4 text-sm font-medium text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>Save & Apply Defaults</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
