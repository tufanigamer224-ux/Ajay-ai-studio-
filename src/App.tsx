import {
  AlertTriangle,
  Check,
  Copy,
  Drama,
  Eraser,
  Film,
  Infinity as InfinityIcon,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  User,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDefaultsModal } from './components/AdminDefaultsModal';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { BrandLogo } from './components/BrandLogo';
import { HistorySection } from './components/HistorySection';
import { VoiceCloneModal } from './components/VoiceCloneModal';
import type {
  HistoryItem,
  LanguageOption,
  StudioConfig,
  TtsModelOption,
  UsageInfo,
  VoiceCategory,
  VoiceOption,
} from './types/tts';
import {
  clearAllHistory,
  deleteHistoryItem,
  loadHistoryItems,
  saveHistoryItem,
} from './utils/historyDb';
import { apiUrl } from './utils/api';

const SAMPLE_SCRIPTS = [
  {
    label: 'Hindi Sample',
    languageCode: 'hi',
    text: 'नमस्ते! AJAY AI स्टूडियो में आपका स्वागत है। यह फ्री और अनलिमिटेड वॉइस इंजन हर डिवाइस पर काम करता है—अब आप बिना किसी लिमिट के हिंदी, अंग्रेज़ी और कैरेक्टर आवाज़ों में ऑडियो बना सकते हैं।',
  },
  {
    label: 'English Sample',
    languageCode: 'en',
    text: 'Welcome to AJAY AI. Generate unlimited speech in Male, Female, Character, and Custom Cloned voices for free on any device, with instant MP3 downloads and zero character limits.',
  },
];

async function measureAudioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      URL.revokeObjectURL(url);
      resolve(dur);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
  });
}

export default function App() {
  const [text, setText] = useState(SAMPLE_SCRIPTS[0].text);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [models, setModels] = useState<TtsModelOption[]>([]);
  const [languages, setLanguages] = useState<LanguageOption[]>([]);
  const [config, setConfig] = useState<StudioConfig | null>(null);
  const [usage, setUsage] = useState<UsageInfo | null>(null);

  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('video_clone_ajay');
  const [selectedModelId, setSelectedModelId] = useState<string>('ajay_free_neural_v2');
  const [selectedLanguageCode, setSelectedLanguageCode] = useState<string>('hi');
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'ajay' | VoiceCategory>('all');

  // Voice Settings
  const [stability, setStability] = useState<number>(0.5);
  const [similarityBoost, setSimilarityBoost] = useState<number>(0.78);
  const [style, setStyle] = useState<number>(0.2);
  const [speed, setSpeed] = useState<number>(1.0);

  // Generation & UI States
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingVoices, setIsLoadingVoices] = useState(true);
  const [errorBanner, setErrorBanner] = useState<{
    code?: string;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Audio & History
  const [currentItem, setCurrentItem] = useState<HistoryItem | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  // Voice preview audio
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  // Modals
  const [isCloneModalOpen, setIsCloneModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  const loadUsage = useCallback(async (modelIdOverride?: string) => {
    try {
      const m = modelIdOverride || selectedModelId;
      const resp = await fetch(
        apiUrl(`/api/usage?modelId=${encodeURIComponent(m)}`)
      );
      const data = (await resp.json()) as UsageInfo;
      setUsage(data);
    } catch {
      setUsage({
        configured: true,
        mode: 'free-unlimited',
        unlimited: true,
        tier: 'Free · Unlimited All Devices',
      });
    }
  }, [selectedModelId]);

  const loadBootstrapData = useCallback(async (applyDefaults = false) => {
    setIsLoadingVoices(true);
    try {
      const [cfgResp, voicesResp] = await Promise.all([
        fetch(apiUrl('/api/config')),
        fetch(apiUrl('/api/voices')),
      ]);

      const cfgData = await cfgResp.json();
      const voicesData = await voicesResp.json();

      if (cfgData.config) {
        setConfig(cfgData.config);
        if (applyDefaults) {
          setSelectedVoiceId(cfgData.config.defaultVoiceId);
          setSelectedModelId(cfgData.config.defaultModelId);
        }
      }
      if (Array.isArray(cfgData.models)) {
        setModels(cfgData.models);
      }
      if (Array.isArray(cfgData.languages)) {
        setLanguages(cfgData.languages);
      }
      if (Array.isArray(voicesData.voices)) {
        setVoices(voicesData.voices);
      }
    } catch {
      setErrorBanner({
        code: 'NETWORK_ERROR',
        message: 'Failed to connect to AJAY AI server.',
      });
    } finally {
      setIsLoadingVoices(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrapData(true);
    loadHistoryItems().then((items) => {
      setHistory(items);
    });
  }, [loadBootstrapData]);

  useEffect(() => {
    loadUsage(selectedModelId);
  }, [selectedModelId, loadUsage]);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    };
  }, []);

  const activeModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || models[0] || null,
    [models, selectedModelId]
  );

  const activeVoice = useMemo(
    () => voices.find((v) => v.id === selectedVoiceId) || voices[0] || null,
    [voices, selectedVoiceId]
  );

  const activeLanguage = useMemo(
    () =>
      languages.find((l) => l.code === selectedLanguageCode) || {
        code: 'auto',
        name: 'Auto Detect',
        nativeName: 'Multilingual',
      },
    [languages, selectedLanguageCode]
  );

  const filteredVoices = useMemo(() => {
    if (voiceFilter === 'all') return voices;
    if (voiceFilter === 'ajay') {
      return voices.filter(
        (v) => v.isAjayVoice || v.name.toLowerCase().includes('ajay')
      );
    }
    return voices.filter((v) => v.category === voiceFilter);
  }, [voices, voiceFilter]);

  const maxChars = activeVoice?.isFree !== false ? null : (activeModel?.maxChars ?? null);
  const charCount = text.length;
  const wordCount = useMemo(() => {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [text]);

  const totalHistoryChars = useMemo(
    () => history.reduce((sum, item) => sum + item.charCount, 0),
    [history]
  );

  const handleCopyText = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleClearText = () => {
    setText('');
    setErrorBanner(null);
  };

  const handleResetSettings = () => {
    setStability(0.5);
    setSimilarityBoost(0.78);
    setStyle(0.2);
    setSpeed(1.0);
  };

  const handleSelectVoice = (voice: VoiceOption) => {
    setSelectedVoiceId(voice.id);
    setErrorBanner(null);
    if (voice.isFree !== false) {
      setSelectedModelId('ajay_free_neural_v2');
    } else if (selectedModelId === 'ajay_free_neural_v2') {
      setSelectedModelId('eleven_multilingual_v2');
    }
  };

  const toggleVoicePreview = (voice: VoiceOption, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!voice.previewUrl) return;

    if (previewingVoiceId === voice.id && previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewingVoiceId(null);
      setLoadingPreviewId(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }

    const src = voice.previewUrl.startsWith('/api/voices/preview/')
      ? apiUrl(
          `${voice.previewUrl}?lang=${encodeURIComponent(selectedLanguageCode)}`
        )
      : voice.previewUrl;

    setLoadingPreviewId(voice.id);
    setPreviewingVoiceId(null);

    const audio = new Audio(src);
    previewAudioRef.current = audio;

    audio.oncanplay = () => {
      setLoadingPreviewId(null);
      setPreviewingVoiceId(voice.id);
    };
    audio.onended = () => {
      setPreviewingVoiceId(null);
      setLoadingPreviewId(null);
    };
    audio.onerror = () => {
      setPreviewingVoiceId(null);
      setLoadingPreviewId(null);
    };
    audio.play().catch(() => {
      setPreviewingVoiceId(null);
      setLoadingPreviewId(null);
    });
  };

  const handleGenerateSpeech = async () => {
    setErrorBanner(null);

    const cleanText = text.trim();
    if (!cleanText) {
      setErrorBanner({
        code: 'EMPTY_TEXT',
        message: 'Please enter some text before clicking Generate Voice.',
      });
      return;
    }

    if (maxChars && cleanText.length > maxChars) {
      setErrorBanner({
        code: 'TEXT_TOO_LONG',
        message: `This model caps requests at ${maxChars.toLocaleString()} characters. Switch to "AJAY Free Neural HD" for unlimited text.`,
      });
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewingVoiceId(null);
    }

    setIsGenerating(true);

    try {
      const resp = await fetch(apiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voiceId: selectedVoiceId,
          modelId: selectedModelId,
          languageCode: selectedLanguageCode,
          stability,
          similarityBoost,
          style,
          speed,
        }),
      });

      if (!resp.ok) {
        let errJson: { errorCode?: string; message?: string } = {};
        try {
          errJson = await resp.json();
        } catch {
          // ignore
        }
        setErrorBanner({
          code: errJson.errorCode || `HTTP_${resp.status}`,
          message:
            errJson.message ||
            `Speech generation failed (status ${resp.status}).`,
        });
        return;
      }

      const audioBlob = await resp.blob();
      const durationSec = await measureAudioDuration(audioBlob);

      const newItem: HistoryItem = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: cleanText,
        voiceId: selectedVoiceId,
        voiceName: activeVoice?.name || 'AJAY AI Voice',
        voiceCategory: activeVoice?.category || 'custom',
        modelId: selectedModelId,
        modelName: activeModel?.name || selectedModelId,
        languageCode: selectedLanguageCode,
        languageName: activeLanguage.name,
        createdAt: Date.now(),
        durationSec,
        charCount: cleanText.length,
        settings: { stability, similarityBoost, style, speed },
        audioBlob,
      };

      setCurrentItem(newItem);
      setHistory((prev) => [newItem, ...prev]);
      await saveHistoryItem(newItem);

      loadUsage(selectedModelId);
    } catch {
      setErrorBanner({
        code: 'NETWORK_ERROR',
        message:
          'Network error while connecting to AJAY AI server. Check your connection and try again.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteHistoryItem = async (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (currentItem?.id === id) {
      setCurrentItem(null);
    }
    await deleteHistoryItem(id);
  };

  const handleClearAllHistory = async () => {
    setHistory([]);
    await clearAllHistory();
  };

  const usagePercent =
    usage?.characterLimit && usage.characterLimit > 0
      ? Math.min(
          100,
          Math.round(((usage.characterCount || 0) / usage.characterLimit) * 100)
        )
      : 0;

  const isVideoClonedReady = Boolean(
    voices.find((v) => v.id === 'video_clone_ajay')?.isClonedReady ?? true
  );

  const renderVoiceIcon = (voice: VoiceOption) => {
    if (voice.isVideoClone) return <Film className="h-4 w-4" />;
    if (voice.category === 'character') return <Drama className="h-4 w-4" />;
    if (voice.category === 'male') return <User className="h-4 w-4" />;
    return <Volume2 className="h-4 w-4" />;
  };

  return (
    <div className="min-h-screen bg-[#060813] text-slate-100 relative overflow-x-hidden">
      {/* Subtle purple-blue atmospheric radial gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-44 -left-32 h-[520px] w-[520px] rounded-full bg-violet-700/20 blur-[130px]" />
        <div className="absolute top-24 -right-36 h-[480px] w-[480px] rounded-full bg-blue-600/18 blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 h-[400px] w-[520px] rounded-full bg-indigo-700/12 blur-[140px]" />
      </div>

      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060813]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
          {/* Zone 1: Brand Wordmark */}
          <BrandLogo />

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#studio"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              TTS Studio
            </a>
            <button
              type="button"
              onClick={() => setIsCloneModalOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Voice Cloning
            </button>
            <a
              href="#history"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              History
            </a>
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin Defaults
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsCloneModalOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-indigo-400/35 bg-gradient-to-r from-violet-600/25 to-blue-600/25 px-4 text-xs sm:text-sm font-semibold text-white hover:from-violet-600/40 hover:to-blue-600/40 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Mic className="h-4 w-4 text-indigo-300" />
              <span>Clone Voice</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="studio"
        className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6"
      >
        {/* Hero Headline + Unlimited Credits Status Card */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-2 border-b border-white/8">
          <div className="space-y-1.5 max-w-2xl">
            <h1
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Free Unlimited AI Speech &{' '}
              <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-blue-400 bg-clip-text text-transparent">
                Character Voice Studio
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Generate unlimited Hindi, English, Male, Female, Character, and Cloned Video voices for free on all devices with instant MP3 downloads.
            </p>
          </div>

          {/* Credits & Usage Summary */}
          <div className="w-full lg:w-84 rounded-2xl border border-indigo-400/25 bg-[#0b1022]/90 px-4 py-3.5 shrink-0">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-300">
                Studio Credits & Quota
              </span>
              <button
                type="button"
                onClick={() => loadUsage(selectedModelId)}
                title="Refresh usage"
                aria-label="Refresh usage"
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            {usage?.mode === 'elevenlabs' && usage.characterLimit ? (
              <div className="mt-2 space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-mono tabular-nums font-semibold text-white">
                    {(usage.characterCount || 0).toLocaleString()} /{' '}
                    {(usage.characterLimit || 0).toLocaleString()}
                  </span>
                  <span className="text-slate-400 capitalize">
                    {usage.tier} · {usagePercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      usagePercent > 90
                        ? 'bg-rose-500'
                        : 'bg-gradient-to-r from-violet-500 to-blue-500'
                    }`}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="mt-2 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                    <InfinityIcon className="h-4 w-4" />
                    <span>Unlimited Credits · Free</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {totalHistoryChars.toLocaleString()} generated
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-400 to-blue-500" />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Mobile Quick Links for History & Admin Defaults */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
          <a
            href="#history"
            className="inline-flex h-10 items-center rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
          >
            History ({history.length})
          </a>
          <button
            type="button"
            onClick={() => setIsAdminModalOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sliders className="h-3.5 w-3.5 text-indigo-300" />
            <span>Admin Defaults</span>
          </button>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Text Editor + Generate Button + API Error + Active Player */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-white/10 bg-[#0b1022]/90 p-5 sm:p-6 space-y-4">
              {/* Top Toolbar: Language Selector + Sample Presets + Copy/Clear */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-400">
                      Language
                    </span>
                    <select
                      value={selectedLanguageCode}
                      onChange={(e) => setSelectedLanguageCode(e.target.value)}
                      aria-label="Select speech language"
                      className="h-10 rounded-xl border border-white/12 bg-[#070b18] px-3 text-xs sm:text-sm font-medium text-white focus:border-indigo-400 focus:outline-none"
                    >
                      {languages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.name} ({lang.nativeName})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex items-center gap-1.5">
                    {SAMPLE_SCRIPTS.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setText(sample.text);
                          setSelectedLanguageCode(sample.languageCode);
                          setErrorBanner(null);
                        }}
                        className="h-10 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    disabled={!text}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-400" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleClearText}
                    disabled={!text}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 hover:bg-rose-500/15 hover:text-rose-200 hover:border-rose-500/30 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Eraser className="h-3.5 w-3.5 text-slate-400" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Unlimited Text Input Area */}
              <div className="relative">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={8}
                  placeholder="Type or paste unlimited Hindi, English, or multilingual text here…"
                  aria-label="Text to convert to speech"
                  className="w-full resize-y min-h-[210px] rounded-xl border border-white/12 bg-[#070b18] p-4 text-sm sm:text-base text-slate-100 placeholder:text-slate-500 leading-relaxed focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400/50"
                />
              </div>

              {/* Character Counter & Generate Voice CTA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      maxChars && charCount > maxChars
                        ? 'text-rose-400'
                        : 'text-slate-200'
                    }`}
                  >
                    {charCount.toLocaleString()}{' '}
                    {maxChars ? `/ ${maxChars.toLocaleString()} chars` : 'chars · Unlimited'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {wordCount.toLocaleString()} words
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-300 truncate max-w-[210px]">
                    {activeVoice?.name || 'Select voice'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateSpeech}
                  disabled={isGenerating || !text.trim()}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-7 text-sm font-semibold text-white shadow-[0_8px_28px_rgba(99,102,241,0.4)] hover:brightness-110 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating Speech…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generate Voice</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Clear API Error Alert */}
            {errorBanner && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/35 px-5 py-4 text-sm text-rose-100"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <p className="font-semibold text-rose-200">
                    Speech Generation Notice
                    {errorBanner.code ? ` · ${errorBanner.code}` : ''}
                  </p>
                  <p className="text-xs sm:text-sm text-rose-100/90 leading-relaxed">
                    {errorBanner.message}
                  </p>
                </div>
              </div>
            )}

            {/* Active Audio Player */}
            <AudioPlayerBar item={currentItem} isGenerating={isGenerating} />
          </div>

          {/* Right Column: Voices (Male / Female / Character / Custom) + Model + Parameters */}
          <div className="lg:col-span-5 space-y-5">
            {/* Voice Selection Panel */}
            <div className="rounded-2xl border border-white/10 bg-[#0b1022]/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Free Voice Library
                  </h2>
                  <p className="text-xs text-slate-400">
                    Male, Female, Character & Custom Cloned Voices
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsCloneModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-3 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>Video Clone Source</span>
                </button>
              </div>

              {/* Voice Category Segmented Filter */}
              <div
                role="tablist"
                aria-label="Filter voices by category"
                className="grid grid-cols-6 gap-1 rounded-xl bg-[#070b18] p-1 border border-white/8"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'ajay', label: 'Ajay' },
                    { id: 'male', label: 'Male' },
                    { id: 'female', label: 'Female' },
                    { id: 'character', label: 'Char' },
                    { id: 'custom', label: 'Custom' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={voiceFilter === tab.id}
                    onClick={() => setVoiceFilter(tab.id)}
                    className={`h-9 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap px-1 ${
                      voiceFilter === tab.id
                        ? 'bg-gradient-to-r from-violet-600/80 to-blue-600/80 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Scrollable Voice List */}
              {isLoadingVoices ? (
                <div className="space-y-2.5 py-2">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-16 rounded-xl bg-white/[0.04] animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {filteredVoices.map((voice) => {
                    const selected = voice.id === selectedVoiceId;
                    const isPreviewing = previewingVoiceId === voice.id;
                    const isPreviewLoading = loadingPreviewId === voice.id;

                    return (
                      <div
                        key={voice.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectVoice(voice)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectVoice(voice);
                          }
                        }}
                        className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-all cursor-pointer ${
                          selected
                            ? 'border-indigo-400/60 bg-gradient-to-r from-violet-600/18 to-blue-600/15'
                            : 'border-white/8 bg-[#070b18]/75 hover:border-white/20 hover:bg-[#0e152d]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                              voice.isVideoClone
                                ? 'border-violet-400/40 bg-violet-500/20 text-violet-200'
                                : voice.category === 'character'
                                  ? 'border-blue-400/40 bg-blue-500/20 text-blue-200'
                                  : selected
                                    ? 'border-indigo-400/40 bg-indigo-500/25 text-indigo-200'
                                    : 'border-white/10 bg-white/5 text-slate-400'
                            }`}
                          >
                            {renderVoiceIcon(voice)}
                          </div>

                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {voice.name}
                            </p>
                            <div className="flex items-center gap-1.5 text-xs text-slate-400 truncate mt-0.5">
                              <span className="capitalize">{voice.category}</span>
                              {voice.accent && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{voice.accent}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-300">
                                {voice.isFree !== false
                                  ? 'Free'
                                  : isVideoClonedReady
                                    ? 'Cloned'
                                    : 'API'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {voice.previewUrl && (
                          <button
                            type="button"
                            onClick={(e) => toggleVoicePreview(voice, e)}
                            title={`Test ${voice.name}`}
                            aria-label={`Test ${voice.name}`}
                            className="inline-flex h-9 px-2.5 gap-1.5 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-xs font-medium text-slate-200 hover:bg-indigo-500/25 hover:text-white transition-colors cursor-pointer"
                          >
                            {isPreviewLoading ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-300" />
                            ) : isPreviewing ? (
                              <Pause className="h-3.5 w-3.5 fill-current text-indigo-300" />
                            ) : (
                              <Play className="h-3.5 w-3.5 fill-current" />
                            )}
                            <span className="hidden sm:inline">
                              {isPreviewing ? 'Stop' : 'Test'}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Model & Voice Parameter Controls */}
            <div className="rounded-2xl border border-white/10 bg-[#0b1022]/90 p-5 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  Engine & Voice Settings
                </h2>
                <button
                  type="button"
                  onClick={handleResetSettings}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-indigo-300 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Model Selector */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Synthesis Engine
                </span>
                <select
                  value={selectedModelId}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className="w-full h-11 rounded-xl border border-white/12 bg-[#070b18] px-3.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.badge ? `(${m.badge})` : ''}
                    </option>
                  ))}
                </select>
                {activeModel && (
                  <p className="text-xs text-slate-400 leading-relaxed pt-0.5">
                    {activeModel.description}
                  </p>
                )}
              </label>

              {/* Voice Sliders */}
              <div className="space-y-4 pt-1">
                {/* Stability */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="slider-stability"
                      className="font-medium text-slate-200"
                    >
                      Stability
                    </label>
                    <span className="font-mono tabular-nums text-indigo-300">
                      {Math.round(stability * 100)}%
                    </span>
                  </div>
                  <input
                    id="slider-stability"
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={stability}
                    onChange={(e) => setStability(Number(e.target.value))}
                    className="ajay-slider w-full cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>More expressive</span>
                    <span>More consistent</span>
                  </div>
                </div>

                {/* Similarity */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="slider-similarity"
                      className="font-medium text-slate-200"
                    >
                      Similarity
                    </label>
                    <span className="font-mono tabular-nums text-indigo-300">
                      {Math.round(similarityBoost * 100)}%
                    </span>
                  </div>
                  <input
                    id="slider-similarity"
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={similarityBoost}
                    onChange={(e) => setSimilarityBoost(Number(e.target.value))}
                    className="ajay-slider w-full cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Low</span>
                    <span>High fidelity</span>
                  </div>
                </div>

                {/* Speed */}
                <div
                  className={`space-y-2 ${
                    activeModel && !activeModel.supportsSpeed ? 'opacity-45' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="slider-speed"
                      className="font-medium text-slate-200"
                    >
                      Speed
                    </label>
                    <span className="font-mono tabular-nums text-indigo-300">
                      {activeModel && !activeModel.supportsSpeed
                        ? 'Not supported'
                        : `${speed.toFixed(2)}x`}
                    </span>
                  </div>
                  <input
                    id="slider-speed"
                    type="range"
                    min={0.7}
                    max={1.25}
                    step={0.02}
                    value={speed}
                    disabled={Boolean(activeModel && !activeModel.supportsSpeed)}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="ajay-slider w-full cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>0.70x Slower</span>
                    <span>1.25x Faster</span>
                  </div>
                </div>

                {/* Style */}
                <div
                  className={`space-y-2 ${
                    activeModel && !activeModel.supportsStyle ? 'opacity-45' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="slider-style"
                      className="font-medium text-slate-200"
                    >
                      Style Exaggeration
                    </label>
                    <span className="font-mono tabular-nums text-indigo-300">
                      {activeModel && !activeModel.supportsStyle
                        ? 'Not supported on model'
                        : `${Math.round(style * 100)}%`}
                    </span>
                  </div>
                  <input
                    id="slider-style"
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={style}
                    disabled={Boolean(activeModel && !activeModel.supportsStyle)}
                    onChange={(e) => setStyle(Number(e.target.value))}
                    className="ajay-slider w-full cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Natural</span>
                    <span>Dramatic</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Generation History */}
        <HistorySection
          items={history}
          onDeleteItem={handleDeleteHistoryItem}
          onClearAll={handleClearAllHistory}
          onReuseText={(item) => {
            setText(item.text);
            setSelectedVoiceId(item.voiceId);
            setSelectedModelId(item.modelId);
            setSelectedLanguageCode(item.languageCode);
            setCurrentItem(item);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </main>

      <footer className="relative z-10 border-t border-white/8 mt-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>AJAY AI · Free & Unlimited AI Text-to-Speech Studio for All Devices</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsCloneModalOpen(true)}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Voice Cloning
            </button>
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Admin Defaults
            </button>
          </div>
        </div>
      </footer>

      {/* Voice Cloning Modal */}
      <VoiceCloneModal
        isOpen={isCloneModalOpen}
        onClose={() => setIsCloneModalOpen(false)}
        videoSourceUrl={
          config?.videoSourceUrl ||
          '/assets/aistudio/Record_2026-12-12-12-44-22_40deb401b9ffe8e1df2f1cc5ba480b12_d93703de.mp4'
        }
        videoAudioSampleUrl={
          config?.videoAudioSampleUrl || '/assets/ajay_video_clone_sample.mp3'
        }
        isVideoClonedReady={isVideoClonedReady}
        onVideoCloneSuccess={() => {
          setSelectedVoiceId('video_clone_ajay');
          setVoiceFilter('custom');
          loadBootstrapData(false);
        }}
        onCustomVoiceCreated={(newVoice) => {
          setVoices((prev) => [newVoice, ...prev]);
          setSelectedVoiceId(newVoice.id);
          setVoiceFilter('custom');
        }}
      />

      {/* Admin Default Voice & Model Modal */}
      <AdminDefaultsModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        voices={voices}
        models={models}
        currentDefaultVoiceId={config?.defaultVoiceId || selectedVoiceId}
        currentDefaultModelId={config?.defaultModelId || selectedModelId}
        onSaved={(voiceId, modelId) => {
          setSelectedVoiceId(voiceId);
          setSelectedModelId(modelId);
          setConfig((prev) =>
            prev
              ? { ...prev, defaultVoiceId: voiceId, defaultModelId: modelId }
              : prev
          );
        }}
      />
    </div>
  );
}
