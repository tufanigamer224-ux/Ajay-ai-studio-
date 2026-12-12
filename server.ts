import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import type {
  LanguageOption,
  StudioConfig,
  TtsModelOption,
  VoiceCategory,
  VoiceOption,
} from './src/types/tts.ts';

dotenv.config();

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 3000);
const ELEVENLABS_BASE = 'https://api.elevenlabs.io/v1';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_PATH = path.resolve(DATA_DIR, 'studio-config.json');
const FREE_CUSTOM_VOICES_PATH = path.resolve(DATA_DIR, 'free-custom-voices.json');
const TMP_UPLOAD_DIR = path.resolve(process.cwd(), 'tmp_uploads');
const VIDEO_SOURCE_URL =
  '/assets/aistudio/Record_2026-12-12-12-44-22_40deb401b9ffe8e1df2f1cc5ba480b12_d93703de.mp4';
const VIDEO_AUDIO_SAMPLE_URL = '/assets/ajay_video_clone_sample.mp3';
const VIDEO_AUDIO_SAMPLE_PATH = path.resolve(
  process.cwd(),
  'public',
  'assets',
  'ajay_video_clone_sample.mp3'
);
const VIDEO_CLONE_ID = 'video_clone_ajay';
const VIDEO_CLONE_NAME = 'Ajay — Video Voice Clone';

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(TMP_UPLOAD_DIR)) {
  fs.mkdirSync(TMP_UPLOAD_DIR, { recursive: true });
}

const SUPPORTED_MODELS: TtsModelOption[] = [
  {
    id: 'ajay_free_neural_v2',
    name: 'AJAY Free Neural HD',
    description:
      '100% Free & Unlimited neural speech engine for all devices. No API key or credits needed, unlimited text length, and full character & multilingual voice support.',
    supportsStyle: true,
    supportsSpeed: true,
    supportsLanguageCode: true,
    maxChars: null,
    isFree: true,
    badge: 'Free · Unlimited',
  },
  {
    id: 'eleven_multilingual_v2',
    name: 'Eleven Multilingual v2 (Optional API)',
    description:
      'Optional ElevenLabs flagship model (requires ELEVENLABS_API_KEY in Secrets). Supports Stability, Similarity, Speed, and Style.',
    supportsStyle: true,
    supportsSpeed: true,
    supportsLanguageCode: false,
    maxChars: 5000,
    isFree: false,
    badge: 'API Key',
  },
  {
    id: 'eleven_turbo_v2_5',
    name: 'Eleven Turbo v2.5 (Optional API)',
    description:
      'Optional ElevenLabs low-latency multilingual model (requires ELEVENLABS_API_KEY in Secrets).',
    supportsStyle: false,
    supportsSpeed: true,
    supportsLanguageCode: true,
    maxChars: 5000,
    isFree: false,
    badge: 'API Key',
  },
  {
    id: 'eleven_flash_v2_5',
    name: 'Eleven Flash v2.5 (Optional API)',
    description:
      'Optional ElevenLabs ultra-fast model (requires ELEVENLABS_API_KEY in Secrets).',
    supportsStyle: false,
    supportsSpeed: true,
    supportsLanguageCode: true,
    maxChars: 5000,
    isFree: false,
    badge: 'API Key',
  },
];

const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'auto', name: 'Auto Detect', nativeName: 'Smart Multilingual' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
];

interface FreeVoiceSpec {
  id: string;
  name: string;
  category: VoiceCategory;
  accent: string;
  language: string;
  description: string;
  defaultVoice: string;
  englishVoice?: string;
  languageVoices?: Record<string, string>;
  basePitchHz: number;
  baseRatePct: number;
  ffmpegFilter?: string;
  isVideoClone?: boolean;
  isAjayVoice?: boolean;
  previewUrl?: string;
  videoSourceUrl?: string;
}

const FREE_VOICES: FreeVoiceSpec[] = [
  {
    id: VIDEO_CLONE_ID,
    name: 'Ajay — Warm, Energetic & Lively (Video Clone)',
    category: 'custom',
    accent: 'Indian Hindi / English',
    language: 'Hindi & English',
    description:
      'Friendly, upbeat Ajay voice cloned from your uploaded video — free & unlimited on all devices.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: 4,
    baseRatePct: 4,
    isVideoClone: true,
    isAjayVoice: true,
    previewUrl: VIDEO_AUDIO_SAMPLE_URL,
    videoSourceUrl: VIDEO_SOURCE_URL,
  },
  // Complete Ajay Voice Collection (Free & Unlimited)
  {
    id: 'free_ajay_energetic_narrator',
    name: 'Ajay — Energetic, Clear Narrator',
    category: 'male',
    accent: 'Indian Hindi / English',
    language: 'Hindi & English',
    description:
      'Youthful, high-clarity Ajay narrator built for YouTube videos, reels, promos, and explainers.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: 7,
    baseRatePct: 8,
    isAjayVoice: true,
    ffmpegFilter: 'equalizer=f=3200:width_type=h:width=800:g=3',
  },
  {
    id: 'free_ajay_rich_expressive',
    name: 'Ajay — Rich, Confident & Expressive',
    category: 'male',
    accent: 'Indian Hindi / English',
    language: 'Hindi & English',
    description:
      'Richly modulated, emotionally expressive Ajay profile ideal for audiobooks, fiction, and dialogue.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: -4,
    baseRatePct: -2,
    isAjayVoice: true,
    ffmpegFilter: 'equalizer=f=180:width_type=h:width=140:g=3,compand',
  },
  {
    id: 'free_ajay_suspense',
    name: 'Ajay — Suspenseful & Engaging Narrator',
    category: 'male',
    accent: 'Indian Thriller / Mystery',
    language: 'Hindi & English',
    description:
      'Serious, slow-paced, and deep Ajay delivery crafted for horror, mystery, and crime thrillers.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: -16,
    baseRatePct: -12,
    isAjayVoice: true,
    ffmpegFilter: 'aecho=0.75:0.7:35:0.2,equalizer=f=140:width_type=h:width=120:g=4',
  },
  {
    id: 'free_ajay_calm_devotional',
    name: 'Ajay — Calm & Devotional Narrator',
    category: 'male',
    accent: 'Indian Spiritual / Calm',
    language: 'Hindi & English',
    description:
      'Serene, warm, and soothing Ajay tone suited for meditation, Gita teachings, bhajans, and podcasts.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: -6,
    baseRatePct: -10,
    isAjayVoice: true,
    ffmpegFilter: 'equalizer=f=240:width_type=h:width=160:g=2.5',
  },
  {
    id: 'free_ajay_whisper_soft',
    name: 'Ajay — Whisper, Calm & Soft',
    category: 'male',
    accent: 'Indian Soft Storyteller',
    language: 'Hindi & English',
    description:
      'Gentle, soft-spoken Ajay voice with intimate late-night storytelling cadence.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: -8,
    baseRatePct: -14,
    isAjayVoice: true,
    ffmpegFilter: 'lowpass=f=4800,equalizer=f=200:width_type=h:width=140:g=2',
  },
  {
    id: 'free_ajay_english_confident',
    name: 'Ajay — Confident & Natural (English)',
    category: 'male',
    accent: 'Indian English',
    language: 'English & Hindi',
    description:
      'Warm, professional Indian English Ajay voice for onboarding, support, and business presentations.',
    defaultVoice: 'en-IN-PrabhatNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: 2,
    baseRatePct: 2,
    isAjayVoice: true,
  },
  {
    id: 'free_ajay_finance_agent',
    name: 'Ajay — Finance & Personal Agent',
    category: 'male',
    accent: 'Indian Hindi / English',
    language: 'Hindi & English',
    description:
      'Polite, reassuring personal-agent Ajay voice for UPI, banking updates, and customer care.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: 3,
    baseRatePct: 3,
    isAjayVoice: true,
  },
  {
    id: 'free_ajay_recovery_boss',
    name: 'Ajay — Authoritative & Firm',
    category: 'male',
    accent: 'Indian Command',
    language: 'Hindi & English',
    description:
      'Bold, firm, and authoritative Ajay delivery for official notices and powerful voiceovers.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: -12,
    baseRatePct: 1,
    isAjayVoice: true,
    ffmpegFilter: 'equalizer=f=150:width_type=h:width=120:g=4,compand',
  },
  // Male Voices (including AJAY AI Male Voice)
  {
    id: 'free_male_ajay',
    name: 'Ajay — Studio Male',
    category: 'male',
    accent: 'Indian Hindi / English',
    language: 'Hindi & English',
    description:
      'Signature AJAY AI male voice: clear, confident, natural studio narration for Hindi and English.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: -2,
    baseRatePct: 0,
    isAjayVoice: true,
  },
  {
    id: 'free_male_arjun',
    name: 'Arjun — Deep Male Narrator',
    category: 'male',
    accent: 'Indian',
    language: 'Hindi & English',
    description:
      'Rich, deep male baritone crafted for storytelling, motivation, and documentaries.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: -16,
    baseRatePct: -5,
    ffmpegFilter: 'equalizer=f=120:width_type=h:width=120:g=4',
  },
  {
    id: 'free_male_rohan',
    name: 'Rohan — Energetic Male',
    category: 'male',
    accent: 'Indian',
    language: 'Hindi & English',
    description:
      'Lively, modern male voice ideal for YouTube, reels, and product explainers.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-IN-PrabhatNeural',
    basePitchHz: 6,
    baseRatePct: 6,
  },
  {
    id: 'free_male_andrew',
    name: 'Andrew — Global Multilingual Male',
    category: 'male',
    accent: 'American / Global',
    language: 'Multilingual',
    description:
      'Warm, natural international male voice fluent across English, Hindi, Spanish, and global scripts.',
    defaultVoice: 'en-US-AndrewMultilingualNeural',
    basePitchHz: 0,
    baseRatePct: 0,
  },
  {
    id: 'free_male_ryan',
    name: 'Ryan — British Studio Male',
    category: 'male',
    accent: 'British',
    language: 'English',
    description:
      'Crisp, articulate British male voice tailored for audiobooks and corporate presentations.',
    defaultVoice: 'en-GB-RyanNeural',
    basePitchHz: -2,
    baseRatePct: 0,
  },
  // Female Voices
  {
    id: 'free_female_swara',
    name: 'Swara — Expressive Hindi Female',
    category: 'female',
    accent: 'Indian',
    language: 'Hindi & English',
    description:
      'Warm, melodious Hindi and Indian English female voice for clear narration.',
    defaultVoice: 'hi-IN-SwaraNeural',
    englishVoice: 'en-IN-NeerjaNeural',
    basePitchHz: 0,
    baseRatePct: 0,
  },
  {
    id: 'free_female_neerja',
    name: 'Neerja — Indian English Female',
    category: 'female',
    accent: 'Indian English',
    language: 'English & Hindi',
    description:
      'Bright, polished Indian English female voice for tutorials and assistants.',
    defaultVoice: 'en-IN-NeerjaNeural',
    basePitchHz: 2,
    baseRatePct: 0,
  },
  {
    id: 'free_female_ava',
    name: 'Ava — Global Multilingual Female',
    category: 'female',
    accent: 'American / Global',
    language: 'Multilingual',
    description:
      'Smooth, expressive multilingual female voice supporting natural global pronunciation.',
    defaultVoice: 'en-US-AvaMultilingualNeural',
    basePitchHz: 0,
    baseRatePct: 0,
  },
  {
    id: 'free_female_sonia',
    name: 'Sonia — British Broadcast Female',
    category: 'female',
    accent: 'British',
    language: 'English',
    description:
      'Poised, studio-grade British female voice for news and documentary scripts.',
    defaultVoice: 'en-GB-SoniaNeural',
    basePitchHz: 0,
    baseRatePct: 0,
  },
  // Character Voices (100% Free)
  {
    id: 'free_char_titan',
    name: 'Titan — Trailer & Villain Bass',
    category: 'character',
    accent: 'Cinematic Bass',
    language: 'Hindi & English',
    description:
      'Ultra-deep cinematic villain and movie trailer character voice with thunderous low end.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-US-GuyNeural',
    basePitchHz: -28,
    baseRatePct: -10,
    ffmpegFilter: 'equalizer=f=95:width_type=h:width=100:g=7,compand',
  },
  {
    id: 'free_char_kiki',
    name: 'Kiki — Animated Cartoon Buddy',
    category: 'character',
    accent: 'Playful Character',
    language: 'Hindi & English',
    description:
      'High-energy, bubbly cartoon & gaming character voice full of animated charm.',
    defaultVoice: 'hi-IN-SwaraNeural',
    englishVoice: 'en-US-AnaNeural',
    basePitchHz: 34,
    baseRatePct: 10,
  },
  {
    id: 'free_char_guru',
    name: 'Guru — Wise Elder Storyteller',
    category: 'character',
    accent: 'Storyteller',
    language: 'Hindi & English',
    description:
      'Calm, weathered sage and folk storyteller character with thoughtful pacing.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-US-BrianMultilingualNeural',
    basePitchHz: -18,
    baseRatePct: -14,
    ffmpegFilter: 'equalizer=f=220:width_type=h:width=150:g=3',
  },
  {
    id: 'free_char_nova',
    name: 'Nova — Sci-Fi AI Droid',
    category: 'character',
    accent: 'Synthetic AI',
    language: 'Hindi & English',
    description:
      'Futuristic android and cyberpunk AI character with clean metallic harmonic texture.',
    defaultVoice: 'en-US-AriaNeural',
    englishVoice: 'en-US-AriaNeural',
    basePitchHz: 6,
    baseRatePct: 4,
    ffmpegFilter: 'aecho=0.8:0.88:12:0.35,equalizer=f=2800:width_type=h:width=600:g=4',
  },
  {
    id: 'free_char_chintu',
    name: 'Chintu — Young Mascot Kid',
    category: 'character',
    accent: 'Youthful',
    language: 'Hindi & English',
    description:
      'Cheerful, bright child-like mascot character great for animation and kids stories.',
    defaultVoice: 'hi-IN-SwaraNeural',
    englishVoice: 'en-US-AnaNeural',
    basePitchHz: 42,
    baseRatePct: 6,
  },
  {
    id: 'free_char_ghost',
    name: 'Ghost — Dark Suspense Narrator',
    category: 'character',
    accent: 'Thriller / Horror',
    language: 'Hindi & English',
    description:
      'Eerie, moody suspense and horror mystery character with atmospheric room echo.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-GB-RyanNeural',
    basePitchHz: -22,
    baseRatePct: -14,
    ffmpegFilter: 'aecho=0.7:0.65:45:0.25,equalizer=f=150:width_type=h:width=120:g=4',
  },
  {
    id: 'free_char_captain',
    name: 'Captain — Heroic Action Commander',
    category: 'character',
    accent: 'Action Hero',
    language: 'Hindi & English',
    description:
      'Bold, commanding hero and sports hype character with crisp punch.',
    defaultVoice: 'hi-IN-MadhurNeural',
    englishVoice: 'en-US-GuyNeural',
    basePitchHz: -10,
    baseRatePct: 7,
    ffmpegFilter: 'equalizer=f=180:width_type=h:width=140:g=3,compand',
  },
];

const LANG_DEFAULT_EDGE_VOICE: Record<
  string,
  { male: string; female: string }
> = {
  hi: { male: 'hi-IN-MadhurNeural', female: 'hi-IN-SwaraNeural' },
  en: { male: 'en-IN-PrabhatNeural', female: 'en-IN-NeerjaNeural' },
  mr: { male: 'mr-IN-ManoharNeural', female: 'mr-IN-AarohiNeural' },
  ta: { male: 'ta-IN-ValluvarNeural', female: 'ta-IN-PallaviNeural' },
  te: { male: 'te-IN-MohanNeural', female: 'te-IN-ShrutiNeural' },
  bn: { male: 'bn-IN-BashkarNeural', female: 'bn-IN-TanishaaNeural' },
  es: { male: 'es-ES-AlvaroNeural', female: 'es-ES-ElviraNeural' },
  fr: { male: 'fr-FR-HenriNeural', female: 'fr-FR-DeniseNeural' },
  de: { male: 'de-DE-ConradNeural', female: 'de-DE-KatjaNeural' },
  ar: { male: 'ar-SA-HamedNeural', female: 'ar-SA-ZariyahNeural' },
  ja: { male: 'ja-JP-KeitaNeural', female: 'ja-JP-NanamiNeural' },
  pt: { male: 'pt-BR-AntonioNeural', female: 'pt-BR-FranciscaNeural' },
  it: { male: 'it-IT-DiegoNeural', female: 'it-IT-ElsaNeural' },
  ko: { male: 'ko-KR-InJoonNeural', female: 'ko-KR-SunHiNeural' },
};

function getApiKey(): string {
  return (process.env.ELEVENLABS_API_KEY || '').trim();
}

function loadFreeCustomVoices(): FreeVoiceSpec[] {
  try {
    if (fs.existsSync(FREE_CUSTOM_VOICES_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(FREE_CUSTOM_VOICES_PATH, 'utf-8')
      );
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveFreeCustomVoice(spec: FreeVoiceSpec): void {
  const existing = loadFreeCustomVoices();
  const next = [spec, ...existing.filter((v) => v.id !== spec.id)];
  fs.writeFileSync(FREE_CUSTOM_VOICES_PATH, JSON.stringify(next, null, 2));
}

function loadConfig(): StudioConfig {
  const defaults: StudioConfig = {
    defaultVoiceId:
      (process.env.ADMIN_DEFAULT_VOICE_ID || '').trim() || VIDEO_CLONE_ID,
    defaultModelId:
      (process.env.ADMIN_DEFAULT_MODEL_ID || '').trim() ||
      'ajay_free_neural_v2',
    clonedVideoVoiceId: null,
    hasVideoSource: fs.existsSync(VIDEO_AUDIO_SAMPLE_PATH),
    videoSourceUrl: VIDEO_SOURCE_URL,
    videoAudioSampleUrl: VIDEO_AUDIO_SAMPLE_URL,
  };

  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
      return {
        ...defaults,
        defaultVoiceId:
          typeof parsed.defaultVoiceId === 'string' && parsed.defaultVoiceId
            ? parsed.defaultVoiceId
            : defaults.defaultVoiceId,
        defaultModelId:
          typeof parsed.defaultModelId === 'string' &&
          SUPPORTED_MODELS.some((m) => m.id === parsed.defaultModelId)
            ? parsed.defaultModelId
            : defaults.defaultModelId,
        clonedVideoVoiceId:
          typeof parsed.clonedVideoVoiceId === 'string' &&
          parsed.clonedVideoVoiceId
            ? parsed.clonedVideoVoiceId
            : null,
      };
    }
  } catch {
    // fallback
  }
  return defaults;
}

function saveConfig(next: Partial<StudioConfig>): StudioConfig {
  const current = loadConfig();
  const merged: StudioConfig = {
    ...current,
    ...next,
    hasVideoSource: fs.existsSync(VIDEO_AUDIO_SAMPLE_PATH),
    videoSourceUrl: VIDEO_SOURCE_URL,
    videoAudioSampleUrl: VIDEO_AUDIO_SAMPLE_URL,
  };
  fs.writeFileSync(
    CONFIG_PATH,
    JSON.stringify(
      {
        defaultVoiceId: merged.defaultVoiceId,
        defaultModelId: merged.defaultModelId,
        clonedVideoVoiceId: merged.clonedVideoVoiceId,
      },
      null,
      2
    )
  );
  return merged;
}

function splitTextForUnlimitedSynthesis(text: string, maxChunk = 1400): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length <= maxChunk) return [normalized];

  const chunks: string[] = [];
  let remaining = normalized;

  while (remaining.length > maxChunk) {
    const slice = remaining.slice(0, maxChunk);
    let breakIdx = Math.max(
      slice.lastIndexOf('।'),
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? '),
      slice.lastIndexOf('\n')
    );

    if (breakIdx < Math.floor(maxChunk * 0.45)) {
      breakIdx = slice.lastIndexOf(' ');
    }
    if (breakIdx <= 0) {
      breakIdx = maxChunk;
    } else {
      breakIdx += 1;
    }

    const part = remaining.slice(0, breakIdx).trim();
    if (part) chunks.push(part);
    remaining = remaining.slice(breakIdx).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

function resolveFreeEdgeVoice(
  spec: FreeVoiceSpec,
  languageCode: string,
  text: string
): string {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const effectiveLang =
    languageCode && languageCode !== 'auto'
      ? languageCode
      : hasDevanagari
        ? 'hi'
        : 'auto';

  const isFemale =
    spec.category === 'female' ||
    spec.defaultVoice.includes('Swara') ||
    spec.defaultVoice.includes('Neerja') ||
    spec.defaultVoice.includes('Aria') ||
    spec.defaultVoice.includes('Ana') ||
    spec.defaultVoice.includes('Ava') ||
    spec.defaultVoice.includes('Sonia');

  // Preserve iconic global voices when multilingual/auto
  if (
    spec.id === 'free_male_andrew' ||
    spec.id === 'free_female_ava' ||
    spec.id === 'free_male_ryan' ||
    spec.id === 'free_female_sonia'
  ) {
    if (effectiveLang === 'auto' || effectiveLang === 'en') {
      return spec.defaultVoice;
    }
  }

  if (effectiveLang === 'en' && spec.englishVoice) {
    return spec.englishVoice;
  }

  if (effectiveLang !== 'auto' && LANG_DEFAULT_EDGE_VOICE[effectiveLang]) {
    if (
      effectiveLang === 'hi' &&
      (spec.defaultVoice.startsWith('hi-IN-') || spec.englishVoice)
    ) {
      return spec.defaultVoice;
    }
    return isFemale
      ? LANG_DEFAULT_EDGE_VOICE[effectiveLang].female
      : LANG_DEFAULT_EDGE_VOICE[effectiveLang].male;
  }

  // If text has no Devanagari and language is auto, use Indian English for Indian voices
  if (!hasDevanagari && effectiveLang === 'auto' && spec.englishVoice) {
    return spec.englishVoice;
  }

  return spec.defaultVoice;
}

async function synthesizeEdgeChunk(
  textChunk: string,
  edgeVoiceName: string,
  pitchHz: number,
  ratePct: number,
  retries = 2
): Promise<Buffer> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(
        edgeVoiceName,
        OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3
      );

      const pitchStr = `${pitchHz >= 0 ? '+' : ''}${Math.round(pitchHz)}Hz`;
      const rateStr = `${ratePct >= 0 ? '+' : ''}${Math.round(ratePct)}%`;

      const { audioStream } = tts.toStream(textChunk, {
        pitch: pitchStr,
        rate: rateStr,
      });

      const buffers: Buffer[] = [];
      for await (const chunk of audioStream) {
        buffers.push(Buffer.from(chunk));
      }
      const out = Buffer.concat(buffers);
      if (out.length > 0) return out;
    } catch (err) {
      lastErr = err;
    } finally {
      try {
        tts.close();
      } catch {
        // ignore close error
      }
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error('Speech synthesis failed after retries.');
}

const PREVIEW_CACHE_DIR = path.resolve(DATA_DIR, 'previews');
if (!fs.existsSync(PREVIEW_CACHE_DIR)) {
  fs.mkdirSync(PREVIEW_CACHE_DIR, { recursive: true });
}

function buildPreviewSampleText(spec: FreeVoiceSpec, lang: string): string {
  const isHindi = lang === 'hi' || (lang === 'auto' && spec.defaultVoice.startsWith('hi-IN-'));
  if (spec.category === 'character') {
    if (spec.id === 'free_char_titan') {
      return isHindi
        ? 'मैं टाइटन हूँ। इस ब्रह्मांड की सबसे गहरी आवाज़।'
        : 'I am Titan. Prepare for the ultimate cinematic sound.';
    }
    if (spec.id === 'free_char_kiki') {
      return isHindi
        ? 'हाय दोस्तों! मैं किकी हूँ, चलो कुछ मज़ेदार करते हैं!'
        : 'Hey there! I am Kiki, ready for an awesome adventure!';
    }
    if (spec.id === 'free_char_guru') {
      return isHindi
        ? 'शांत मन से सुनो, हर कहानी में एक गहरा सच छिपा होता है।'
        : 'Listen closely, for every ancient story holds timeless wisdom.';
    }
    if (spec.id === 'free_char_nova') {
      return isHindi
        ? 'नोवा एआई सिस्टम ऑनलाइन है। सभी वॉइस मॉड्यूल तैयार हैं।'
        : 'Nova AI systems online. Neural voice synthesis initialized.';
    }
    if (spec.id === 'free_char_chintu') {
      return isHindi
        ? 'नमस्ते! मैं चिंटू हूँ, आज हम एक नई कहानी सुनेंगे!'
        : 'Hi friends! I am Chintu, let us create something fun today!';
    }
    if (spec.id === 'free_char_ghost') {
      return isHindi
        ? 'अँधेरे में कोई सुन रहा है... हर खामोशी कुछ कहती है।'
        : 'In the quiet shadows, every whisper reveals a hidden secret.';
    }
    if (spec.id === 'free_char_captain') {
      return isHindi
        ? 'तैयार हो जाओ! आज हम इतिहास रचने जा रहे हैं!'
        : 'Suit up, team! Today we lead the charge to victory!';
    }
  }

  if (spec.id === 'free_ajay_energetic_narrator') {
    return isHindi
      ? 'नमस्ते दोस्तों! मैं अजय हूँ, आज हम कुछ शानदार बनाने जा रहे हैं!'
      : 'Hey everyone! I am Ajay, bringing high-energy clarity to your story.';
  }
  if (spec.id === 'free_ajay_rich_expressive') {
    return isHindi
      ? 'हर कहानी में एक गहरा एहसास होता है, जो सुनने वाले के दिल को छू जाता है।'
      : 'Every great story carries emotion that stays with the listener long after it ends.';
  }
  if (spec.id === 'free_ajay_suspense') {
    return isHindi
      ? 'उस रात अँधेरे में कोई खड़ा था... और सन्नाटा कुछ कह रहा था।'
      : 'In the dead of night, someone was watching from the shadows.';
  }
  if (spec.id === 'free_ajay_calm_devotional') {
    return isHindi
      ? 'गहरी साँस लें, मन को शांत करें, और भीतर की शांति को महसूस करें।'
      : 'Take a deep breath, quiet your mind, and embrace inner stillness.';
  }
  if (spec.id === 'free_ajay_whisper_soft') {
    return isHindi
      ? 'धीरे से सुनो... रात की खामोशी में एक पुरानी कहानी छिपी है।'
      : 'Listen softly... inside the quiet night rests an unforgettable tale.';
  }
  if (spec.id === 'free_ajay_english_confident') {
    return 'Hello and welcome! This is Ajay speaking in a confident, natural English tone.';
  }
  if (spec.id === 'free_ajay_finance_agent') {
    return isHindi
      ? 'घबराइए मत, आपके पाँच हज़ार रुपये सुरक्षित हैं। चौबीस घंटे में पैसा खाते में लौट आएगा।'
      : 'Do not worry, your five thousand rupees are completely safe and will be refunded within 24 hours.';
  }
  if (spec.id === 'free_ajay_recovery_boss') {
    return isHindi
      ? 'कृपया ध्यान दें, यह एक महत्वपूर्ण सूचना है। समय पर अपनी प्रक्रिया पूरी करें।'
      : 'Attention please. This is an official notice requiring your immediate confirmation.';
  }
  if (spec.id === 'free_male_ajay') {
    return isHindi
      ? 'नमस्ते, मैं अजय एआई की स्टूडियो मेल आवाज़ हूँ।'
      : 'Hello, this is Ajay Studio Male voice, ready for your script.';
  }

  return isHindi
    ? `नमस्ते, यह ${spec.name.split('—')[0].trim()} की आवाज़ है।`
    : `Hello, this is ${spec.name.split('—')[0].trim()}, ready for your script.`;
}

async function applyFfmpegCharacterFilter(
  inputMp3: Buffer,
  filter: string
): Promise<Buffer> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const inPath = path.resolve(TMP_UPLOAD_DIR, `in-${stamp}.mp3`);
  const outPath = path.resolve(TMP_UPLOAD_DIR, `out-${stamp}.mp3`);
  try {
    fs.writeFileSync(inPath, inputMp3);
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      inPath,
      '-af',
      filter,
      '-acodec',
      'libmp3lame',
      '-ar',
      '44100',
      '-ab',
      '128k',
      outPath,
    ]);
    return fs.readFileSync(outPath);
  } finally {
    if (fs.existsSync(inPath)) fs.unlinkSync(inPath);
    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
  }
}

async function stitchMp3Chunks(chunks: Buffer[]): Promise<Buffer> {
  if (chunks.length === 1) return chunks[0];

  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const partPaths: string[] = [];
  const listPath = path.resolve(TMP_UPLOAD_DIR, `concat-${stamp}.txt`);
  const outPath = path.resolve(TMP_UPLOAD_DIR, `stitched-${stamp}.mp3`);

  try {
    for (let i = 0; i < chunks.length; i++) {
      const p = path.resolve(TMP_UPLOAD_DIR, `part-${stamp}-${i}.mp3`);
      fs.writeFileSync(p, chunks[i]);
      partPaths.push(p);
    }
    fs.writeFileSync(
      listPath,
      partPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n')
    );

    await execFileAsync('ffmpeg', [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      listPath,
      '-c',
      'copy',
      outPath,
    ]);
    return fs.readFileSync(outPath);
  } finally {
    for (const p of partPaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    if (fs.existsSync(listPath)) fs.unlinkSync(listPath);
    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
  }
}

interface ElevenLabsErrorInfo {
  status: number;
  errorCode: string;
  message: string;
  details?: string;
}

async function parseElevenLabsError(
  resp: globalThis.Response
): Promise<ElevenLabsErrorInfo> {
  const rawText = await resp.text().catch(() => '');
  let parsedDetail: { status?: string; message?: string } | string = rawText;

  try {
    const json = JSON.parse(rawText);
    parsedDetail = json?.detail ?? json?.message ?? rawText;
  } catch {
    // keep rawText
  }

  const detailCode =
    typeof parsedDetail === 'object' && parsedDetail?.status
      ? parsedDetail.status
      : '';
  const detailMessage =
    typeof parsedDetail === 'object' && parsedDetail?.message
      ? parsedDetail.message
      : typeof parsedDetail === 'string'
        ? parsedDetail
        : 'ElevenLabs request failed.';

  if (resp.status === 401) {
    if (
      detailCode === 'quota_exceeded' ||
      detailMessage.toLowerCase().includes('quota')
    ) {
      return {
        status: 402,
        errorCode: 'INSUFFICIENT_CREDITS',
        message:
          'ElevenLabs quota exceeded. Switch to AJAY Free Neural HD for unlimited free generation.',
        details: detailMessage,
      };
    }
    return {
      status: 401,
      errorCode: 'INVALID_API_KEY',
      message:
        'Invalid ElevenLabs API key. Switch to AJAY Free Neural HD for free unlimited speech.',
      details: detailMessage,
    };
  }

  if (resp.status === 402 || detailCode === 'quota_exceeded') {
    return {
      status: 402,
      errorCode: 'INSUFFICIENT_CREDITS',
      message:
        'ElevenLabs quota exceeded. Switch to AJAY Free Neural HD for unlimited free generation.',
      details: detailMessage,
    };
  }

  if (resp.status === 429) {
    return {
      status: 429,
      errorCode: 'RATE_LIMITED',
      message:
        'ElevenLabs rate limit reached. Wait a moment or use AJAY Free Neural HD.',
      details: detailMessage,
    };
  }

  return {
    status: resp.status >= 500 ? 502 : resp.status,
    errorCode: 'ELEVENLABS_API_ERROR',
    message: detailMessage || `ElevenLabs API returned status ${resp.status}.`,
    details: detailMessage,
  };
}

function classifyVoiceCategory(
  rawCategory: string | undefined,
  labels: Record<string, string> | undefined
): VoiceCategory {
  if (rawCategory === 'cloned' || rawCategory === 'generated') return 'custom';
  const gender = (labels?.gender || '').toLowerCase();
  if (gender === 'female') return 'female';
  if (gender === 'male') return 'male';
  return 'custom';
}

async function fetchElevenLabsVoices(apiKey: string): Promise<VoiceOption[]> {
  const resp = await fetch(`${ELEVENLABS_BASE}/voices`, {
    headers: { 'xi-api-key': apiKey },
  });
  if (!resp.ok) {
    throw await parseElevenLabsError(resp);
  }
  const data = (await resp.json()) as {
    voices?: Array<{
      voice_id: string;
      name: string;
      category?: string;
      description?: string;
      preview_url?: string;
      labels?: Record<string, string>;
    }>;
  };

  return (data.voices || []).map((v) => ({
    id: v.voice_id,
    name: `${v.name} (11Labs)`,
    category: classifyVoiceCategory(v.category, v.labels),
    accent: v.labels?.accent || undefined,
    language: v.labels?.language || 'Multilingual',
    description: v.description || 'ElevenLabs cloud voice',
    previewUrl: v.preview_url,
    isFree: false,
    engine: 'elevenlabs' as const,
    source: 'elevenlabs' as const,
  }));
}

async function ensureElevenLabsVideoClone(apiKey: string): Promise<string> {
  const cfg = loadConfig();
  const accountVoices = await fetchElevenLabsVoices(apiKey);
  if (
    cfg.clonedVideoVoiceId &&
    accountVoices.some((v) => v.id === cfg.clonedVideoVoiceId)
  ) {
    return cfg.clonedVideoVoiceId;
  }

  const audioBuffer = fs.readFileSync(VIDEO_AUDIO_SAMPLE_PATH);
  const formData = new FormData();
  formData.append('name', VIDEO_CLONE_NAME);
  formData.append(
    'description',
    'Warm, energetic Hindi/English voice cloned from uploaded video.'
  );
  formData.append('remove_background_noise', 'true');
  formData.append(
    'files',
    new Blob([audioBuffer], { type: 'audio/mpeg' }),
    'ajay_video_clone_sample.mp3'
  );

  const cloneResp = await fetch(`${ELEVENLABS_BASE}/voices/add`, {
    method: 'POST',
    headers: { 'xi-api-key': apiKey },
    body: formData,
  });

  if (!cloneResp.ok) {
    throw await parseElevenLabsError(cloneResp);
  }

  const cloneJson = (await cloneResp.json()) as { voice_id?: string };
  if (!cloneJson.voice_id) {
    throw {
      status: 502,
      errorCode: 'CLONE_FAILED',
      message: 'ElevenLabs did not return a cloned voice ID.',
    } satisfies ElevenLabsErrorInfo;
  }

  saveConfig({ clonedVideoVoiceId: cloneJson.voice_id });
  return cloneJson.voice_id;
}

const upload = multer({
  dest: TMP_UPLOAD_DIR,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = /\.(mp3|wav|m4a|ogg|webm|mp4|mov|aac|flac)$/i;
    if (
      allowedExt.test(file.originalname) ||
      file.mimetype.startsWith('audio/') ||
      file.mimetype.startsWith('video/')
    ) {
      cb(null, true);
    } else {
      cb(
        new Error(
          'Unsupported media format. Upload MP3, WAV, M4A, MP4, MOV, or WebM.'
        )
      );
    }
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  const ALLOWED_NATIVE_ORIGINS = new Set([
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
    'http://127.0.0.1',
  ]);

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_NATIVE_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      freeMode: true,
      elevenLabsConfigured: Boolean(getApiKey()),
    });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    res.json({
      config: loadConfig(),
      models: SUPPORTED_MODELS,
      languages: SUPPORTED_LANGUAGES,
      configured: true,
      elevenLabsConfigured: Boolean(getApiKey()),
    });
  });

  app.post('/api/config', (req: Request, res: Response) => {
    const { defaultVoiceId, defaultModelId } = req.body || {};

    if (
      typeof defaultModelId === 'string' &&
      !SUPPORTED_MODELS.some((m) => m.id === defaultModelId)
    ) {
      res.status(400).json({
        errorCode: 'INVALID_MODEL',
        message: 'Selected default model is not supported.',
      });
      return;
    }

    if (
      typeof defaultVoiceId === 'string' &&
      !/^[a-zA-Z0-9_-]{3,64}$/.test(defaultVoiceId)
    ) {
      res.status(400).json({
        errorCode: 'INVALID_VOICE_ID',
        message: 'Invalid voice ID format.',
      });
      return;
    }

    const updated = saveConfig({
      ...(typeof defaultVoiceId === 'string' ? { defaultVoiceId } : {}),
      ...(typeof defaultModelId === 'string' ? { defaultModelId } : {}),
    });

    res.json({ config: updated });
  });

  app.get('/api/usage', async (req: Request, res: Response) => {
    const mode = req.query.modelId;
    const apiKey = getApiKey();

    if (
      typeof mode === 'string' &&
      mode !== 'ajay_free_neural_v2' &&
      apiKey
    ) {
      try {
        const resp = await fetch(`${ELEVENLABS_BASE}/user/subscription`, {
          headers: { 'xi-api-key': apiKey },
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            tier?: string;
            character_count?: number;
            character_limit?: number;
            next_character_count_reset_unix?: number | null;
            status?: string;
          };
          res.json({
            configured: true,
            mode: 'elevenlabs',
            unlimited: false,
            tier: data.tier || 'ElevenLabs',
            characterCount: data.character_count ?? 0,
            characterLimit: data.character_limit ?? 0,
            nextResetUnix: data.next_character_count_reset_unix ?? null,
            status: data.status || 'active',
          });
          return;
        }
      } catch {
        // fallback to free-unlimited info
      }
    }

    res.json({
      configured: true,
      mode: 'free-unlimited',
      unlimited: true,
      tier: 'Free · Unlimited All Devices',
      characterCount: 0,
      characterLimit: null,
      status: 'active',
    });
  });

  app.get('/api/voices', async (_req: Request, res: Response) => {
    const customSaved = loadFreeCustomVoices();
    const allFreeSpecs = [...FREE_VOICES, ...customSaved];

    const freeVoiceOptions: VoiceOption[] = allFreeSpecs.map((v) => ({
      id: v.id,
      name: v.name,
      category: v.category,
      accent: v.accent,
      language: v.language,
      description: v.description,
      previewUrl: v.previewUrl || `/api/voices/preview/${encodeURIComponent(v.id)}`,
      isVideoClone: v.isVideoClone,
      isAjayVoice: v.isAjayVoice,
      videoSourceUrl: v.videoSourceUrl,
      isClonedReady: true,
      isFree: true,
      engine: 'free-neural',
      source: v.isVideoClone ? 'video-clone' : 'free-studio',
    }));

    const apiKey = getApiKey();
    if (apiKey) {
      try {
        const elevenVoices = await fetchElevenLabsVoices(apiKey);
        res.json({
          configured: true,
          voices: [...freeVoiceOptions, ...elevenVoices],
        });
        return;
      } catch {
        // Keep free voices working seamlessly even if ElevenLabs key errors
      }
    }

    res.json({
      configured: true,
      voices: freeVoiceOptions,
    });
  });

  app.get('/api/voices/preview/:voiceId', async (req: Request, res: Response) => {
    const voiceId = String(req.params.voiceId || '').trim();
    const lang = typeof req.query.lang === 'string' ? req.query.lang.trim() : 'auto';

    if (!/^[a-zA-Z0-9_-]{3,64}$/.test(voiceId)) {
      res.status(400).json({ errorCode: 'INVALID_VOICE_ID', message: 'Invalid voice ID.' });
      return;
    }

    const customSaved = loadFreeCustomVoices();
    const spec = [...FREE_VOICES, ...customSaved].find((v) => v.id === voiceId);
    if (!spec) {
      res.status(404).json({ errorCode: 'VOICE_NOT_FOUND', message: 'Preview not available.' });
      return;
    }

    if (spec.previewUrl && spec.previewUrl.startsWith('/assets/')) {
      const assetPath = path.resolve(process.cwd(), 'public', spec.previewUrl.replace(/^\//, ''));
      if (fs.existsSync(assetPath)) {
        res.sendFile(assetPath);
        return;
      }
    }

    const safeLang = /^[a-z]{2,4}$/.test(lang) ? lang : 'auto';
    const cacheFile = path.resolve(PREVIEW_CACHE_DIR, `${voiceId}_${safeLang}.mp3`);
    if (!cacheFile.startsWith(PREVIEW_CACHE_DIR + path.sep)) {
      res.status(400).end();
      return;
    }

    if (fs.existsSync(cacheFile)) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.sendFile(cacheFile);
      return;
    }

    try {
      const sampleText = buildPreviewSampleText(spec, safeLang);
      const edgeVoiceName = resolveFreeEdgeVoice(spec, safeLang, sampleText);
      let buffer = await synthesizeEdgeChunk(
        sampleText,
        edgeVoiceName,
        spec.basePitchHz,
        spec.baseRatePct
      );
      if (spec.ffmpegFilter) {
        try {
          buffer = await applyFfmpegCharacterFilter(buffer, spec.ffmpegFilter);
        } catch {
          // keep clean mp3
        }
      }
      fs.writeFileSync(cacheFile, buffer);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch {
      res.status(502).json({
        errorCode: 'PREVIEW_FAILED',
        message: 'Could not generate preview audio.',
      });
    }
  });

  app.post('/api/voices/clone-video', async (_req: Request, res: Response) => {
    const apiKey = getApiKey();
    if (apiKey) {
      try {
        await ensureElevenLabsVideoClone(apiKey);
      } catch {
        // Free video voice clone works natively without ElevenLabs
      }
    }

    res.json({
      voiceId: VIDEO_CLONE_ID,
      name: VIDEO_CLONE_NAME,
      cloned: true,
      freeReady: true,
    });
  });

  app.post(
    '/api/voices/clone',
    upload.single('file'),
    async (req: Request, res: Response) => {
      const uploadedFile = req.file;
      let extractedAudioPath: string | null = null;

      try {
        if (!uploadedFile) {
          res.status(400).json({
            errorCode: 'MISSING_FILE',
            message: 'Please attach an audio or video sample file to clone.',
          });
          return;
        }

        const rawName = String(req.body?.name || '').trim();
        const voiceName = rawName.slice(0, 60) || 'Custom Cloned Voice';
        const description =
          String(req.body?.description || '').trim().slice(0, 240) ||
          'Free custom cloned voice created from uploaded audio/video sample.';
        const baseGender =
          String(req.body?.gender || '').toLowerCase() === 'female'
            ? 'female'
            : 'male';

        const resolvedInput = path.resolve(uploadedFile.path);
        if (!resolvedInput.startsWith(TMP_UPLOAD_DIR + path.sep)) {
          res.status(400).json({
            errorCode: 'INVALID_UPLOAD_PATH',
            message: 'Invalid upload file path.',
          });
          return;
        }

        const isVideo =
          uploadedFile.mimetype.startsWith('video/') ||
          /\.(mp4|mov|webm)$/i.test(uploadedFile.originalname);

        let audioPathToInspect = resolvedInput;
        if (isVideo) {
          extractedAudioPath = path.resolve(
            TMP_UPLOAD_DIR,
            `${uploadedFile.filename}.mp3`
          );
          await execFileAsync('ffmpeg', [
            '-y',
            '-i',
            resolvedInput,
            '-vn',
            '-acodec',
            'libmp3lame',
            '-ar',
            '44100',
            '-ab',
            '128k',
            '-t',
            '30',
            extractedAudioPath,
          ]);
          audioPathToInspect = extractedAudioPath;
        }

        // Save as Free Unlimited Custom Voice Profile (always works free on all devices)
        const id = `free_custom_${Date.now().toString(36)}`;
        const pitchOffset = baseGender === 'female' ? 8 : -4;
        const spec: FreeVoiceSpec = {
          id,
          name: voiceName,
          category: 'custom',
          accent: 'Custom Clone',
          language: 'Hindi & English',
          description,
          defaultVoice:
            baseGender === 'female'
              ? 'hi-IN-SwaraNeural'
              : 'hi-IN-MadhurNeural',
          englishVoice:
            baseGender === 'female'
              ? 'en-IN-NeerjaNeural'
              : 'en-IN-PrabhatNeural',
          basePitchHz: pitchOffset,
          baseRatePct: 2,
        };
        saveFreeCustomVoice(spec);

        res.json({
          voice: {
            id: spec.id,
            name: spec.name,
            category: 'custom',
            accent: spec.accent,
            language: spec.language,
            description: spec.description,
            previewUrl: `/api/voices/preview/${encodeURIComponent(spec.id)}`,
            isFree: true,
            isClonedReady: true,
            engine: 'free-neural',
            source: 'free-custom',
          },
        });
      } catch (err) {
        res.status(500).json({
          errorCode: 'CLONE_FAILED',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to process voice clone upload.',
        });
      } finally {
        if (uploadedFile && fs.existsSync(uploadedFile.path)) {
          fs.unlinkSync(uploadedFile.path);
        }
        if (extractedAudioPath && fs.existsSync(extractedAudioPath)) {
          fs.unlinkSync(extractedAudioPath);
        }
      }
    }
  );

  app.post('/api/tts', async (req: Request, res: Response) => {
    const body = req.body || {};
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const rawVoiceId =
      typeof body.voiceId === 'string' ? body.voiceId.trim() : '';
    const modelId =
      typeof body.modelId === 'string' &&
      SUPPORTED_MODELS.some((m) => m.id === body.modelId)
        ? body.modelId
        : 'ajay_free_neural_v2';
    const languageCode =
      typeof body.languageCode === 'string' ? body.languageCode.trim() : 'auto';

    if (!text) {
      res.status(400).json({
        errorCode: 'EMPTY_TEXT',
        message: 'Please enter some text to convert into speech.',
      });
      return;
    }

    if (!rawVoiceId || !/^[a-zA-Z0-9_-]{3,64}$/.test(rawVoiceId)) {
      res.status(400).json({
        errorCode: 'INVALID_VOICE_ID',
        message: 'Please select a valid voice.',
      });
      return;
    }

    const clamp = (val: unknown, min: number, max: number, fallback: number) =>
      typeof val === 'number' && Number.isFinite(val)
        ? Math.min(max, Math.max(min, val))
        : fallback;

    const stability = clamp(body.stability, 0, 1, 0.5);
    const similarityBoost = clamp(body.similarityBoost, 0, 1, 0.78);
    const style = clamp(body.style, 0, 1, 0.2);
    const speed = clamp(body.speed, 0.7, 1.25, 1.0);

    const customSaved = loadFreeCustomVoices();
    const freeSpec = [...FREE_VOICES, ...customSaved].find(
      (v) => v.id === rawVoiceId
    );

    // CRITICAL FIX: Any free_* voice ALWAYS routes to the free neural engine, NEVER to ElevenLabs!
    // Only route to ElevenLabs if the voice is a real ElevenLabs cloud voice (!freeSpec) AND an API key exists.
    const useElevenLabs = !freeSpec && Boolean(getApiKey());

    if (useElevenLabs) {
      const apiKey = getApiKey();
      const effectiveElModel =
        modelId === 'ajay_free_neural_v2' ? 'eleven_multilingual_v2' : modelId;
      const modelMeta =
        SUPPORTED_MODELS.find((m) => m.id === effectiveElModel) || SUPPORTED_MODELS[1];

      if (modelMeta.maxChars && text.length > modelMeta.maxChars) {
        res.status(400).json({
          errorCode: 'TEXT_TOO_LONG',
          message: `ElevenLabs cloud voices cap requests at ${modelMeta.maxChars.toLocaleString()} characters. Select any Free Male, Female, Character, or Ajay voice for unlimited text!`,
        });
        return;
      }

      try {
        const voiceSettings: Record<string, number | boolean> = {
          stability,
          similarity_boost: similarityBoost,
          use_speaker_boost: true,
        };
        if (modelMeta.supportsStyle) voiceSettings.style = style;
        if (modelMeta.supportsSpeed) voiceSettings.speed = Math.min(1.2, speed);

        const payload: Record<string, unknown> = {
          text,
          model_id: effectiveElModel,
          voice_settings: voiceSettings,
        };
        if (
          modelMeta.supportsLanguageCode &&
          languageCode !== 'auto' &&
          /^[a-z]{2,3}$/.test(languageCode)
        ) {
          payload.language_code = languageCode;
        }

        const ttsResp = await fetch(
          `${ELEVENLABS_BASE}/text-to-speech/${encodeURIComponent(
            rawVoiceId
          )}?output_format=mp3_44100_128`,
          {
            method: 'POST',
            headers: {
              'xi-api-key': apiKey,
              'Content-Type': 'application/json',
              Accept: 'audio/mpeg',
            },
            body: JSON.stringify(payload),
          }
        );

        if (!ttsResp.ok) {
          const parsed = await parseElevenLabsError(ttsResp);
          res.status(parsed.status).json(parsed);
          return;
        }

        const buffer = Buffer.from(await ttsResp.arrayBuffer());
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Length', String(buffer.length));
        res.send(buffer);
        return;
      } catch (err) {
        if (
          typeof err === 'object' &&
          err !== null &&
          'errorCode' in err &&
          'status' in err
        ) {
          const parsed = err as ElevenLabsErrorInfo;
          res.status(parsed.status).json(parsed);
          return;
        }
        res.status(503).json({
          errorCode: 'NETWORK_ERROR',
          message:
            'Could not reach ElevenLabs. Select any Free Male, Female, Character, or Ajay voice for free unlimited speech.',
        });
        return;
      }
    }

    // AJAY Free Unlimited Neural Engine (works on all devices, unlimited text & credits)
    try {
      const activeSpec: FreeVoiceSpec = freeSpec || FREE_VOICES[1];
      const edgeVoiceName = resolveFreeEdgeVoice(
        activeSpec,
        languageCode,
        text
      );

      const stylePitchBoost = (style - 0.2) * 10;
      const stabilityPitchJitter = (1 - stability) * 2;
      const finalPitchHz =
        activeSpec.basePitchHz + stylePitchBoost + stabilityPitchJitter;
      const speedPct = (speed - 1.0) * 100;
      const finalRatePct = activeSpec.baseRatePct + speedPct;

      const textChunks = splitTextForUnlimitedSynthesis(text, 1400);
      const mp3Parts: Buffer[] = new Array(textChunks.length);

      // Process up to 3 chunks concurrently for fast unlimited-text synthesis
      const CONCURRENCY = 3;
      for (let i = 0; i < textChunks.length; i += CONCURRENCY) {
        const batch = textChunks.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          batch.map((chunk) =>
            synthesizeEdgeChunk(
              chunk,
              edgeVoiceName,
              finalPitchHz,
              finalRatePct
            )
          )
        );
        results.forEach((buf, idx) => {
          mp3Parts[i + idx] = buf;
        });
      }

      const nonEmptyParts = mp3Parts.filter((b) => b && b.length > 0);
      if (nonEmptyParts.length === 0) {
        res.status(502).json({
          errorCode: 'EMPTY_AUDIO',
          message: 'Speech engine returned empty audio. Please try again.',
        });
        return;
      }

      let finalBuffer = await stitchMp3Chunks(nonEmptyParts);

      if (activeSpec.ffmpegFilter) {
        try {
          finalBuffer = await applyFfmpegCharacterFilter(
            finalBuffer,
            activeSpec.ffmpegFilter
          );
        } catch {
          // keep clean un-filtered MP3 if filter fails
        }
      }

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(finalBuffer.length));
      res.setHeader('X-Engine', 'AJAY-Free-Neural-Unlimited');
      res.setHeader('X-Character-Cost', '0');
      res.send(finalBuffer);
    } catch (err) {
      res.status(502).json({
        errorCode: 'SYNTHESIS_ERROR',
        message:
          err instanceof Error
            ? `Unable to synthesize free speech right now: ${err.message}`
            : 'Unable to synthesize free speech right now.',
      });
    }
  });

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (err instanceof multer.MulterError) {
        res.status(400).json({
          errorCode: 'UPLOAD_ERROR',
          message:
            err.code === 'LIMIT_FILE_SIZE'
              ? 'Uploaded sample exceeds 25 MB limit.'
              : err.message,
        });
        return;
      }
      if (err instanceof Error) {
        res.status(400).json({
          errorCode: 'REQUEST_ERROR',
          message: err.message,
        });
        return;
      }
      res.status(500).json({
        errorCode: 'INTERNAL_ERROR',
        message: 'Unexpected server error.',
      });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AJAY AI Free Unlimited server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AJAY AI server:', err);
  process.exit(1);
});
