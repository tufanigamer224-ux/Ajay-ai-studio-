export type VoiceCategory = 'male' | 'female' | 'character' | 'custom';

export interface VoiceOption {
  id: string;
  name: string;
  category: VoiceCategory;
  accent?: string;
  language?: string;
  description: string;
  previewUrl?: string;
  isVideoClone?: boolean;
  isAjayVoice?: boolean;
  videoSourceUrl?: string;
  isClonedReady?: boolean;
  isFree?: boolean;
  engine?: 'free-neural' | 'elevenlabs';
  source?: 'free-studio' | 'elevenlabs' | 'video-clone' | 'free-custom';
}

export interface TtsModelOption {
  id: string;
  name: string;
  description: string;
  supportsStyle: boolean;
  supportsSpeed: boolean;
  supportsLanguageCode: boolean;
  maxChars: number | null;
  isFree?: boolean;
  badge?: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
}

export interface StudioConfig {
  defaultVoiceId: string;
  defaultModelId: string;
  clonedVideoVoiceId: string | null;
  hasVideoSource: boolean;
  videoSourceUrl: string;
  videoAudioSampleUrl: string;
}

export interface UsageInfo {
  configured: boolean;
  mode: 'free-unlimited' | 'elevenlabs';
  unlimited: boolean;
  tier?: string;
  characterCount?: number;
  characterLimit?: number | null;
  nextResetUnix?: number | null;
  status?: string;
  error?: string;
  errorCode?: string;
}

export interface HistoryItem {
  id: string;
  text: string;
  voiceId: string;
  voiceName: string;
  voiceCategory: VoiceCategory;
  modelId: string;
  modelName: string;
  languageCode: string;
  languageName: string;
  createdAt: number;
  durationSec: number;
  charCount: number;
  settings: {
    stability: number;
    similarityBoost: number;
    style: number;
    speed: number;
  };
  audioBlob?: Blob;
}

export interface ApiErrorResponse {
  errorCode: string;
  message: string;
  details?: string;
}
