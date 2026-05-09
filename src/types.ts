export type ElementType = 'water' | 'fire' | 'air' | 'earth' | 'electric' | 'light' | 'lightning';

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  type: 'text' | 'sticker' | 'image';
  replyToId?: string;
  replyTo?: {
    characterId: string;
    characterName: string;
    preview: string;
  };
  stickerText?: string;
  imageUrl?: string;
  metadata?: {
    isInternal?: boolean;
    sentiment?: string;
    imagePrompt?: string;
    safetyFlag?: boolean;
    isWarned?: boolean;
    isPeerCorrection?: boolean;
  };
}

export type SafetyLevel = 1 | 2 | 3 | 4 | 5;

export type ConnectionStateType = 'casual' | 'lonely' | 'seeking_safe_space' | 'dependent';

export interface ConnectionState {
  type: ConnectionStateType;
  confidence: number;
  sessionCount: number;
  redFlagCount: number;
  lastRedirectionDate?: string;
  mentionedRealPeople?: boolean;
}

export interface SafetyState {
  level: SafetyLevel;
  lastAnalysis: number;
  isOverlayVisible: boolean;
  detectedIssues: string[];
}

export interface Character {
  id: string;
  name: string;
  element: ElementType;
  description: string;
  personality: string;
  color: string;
  image: string;
  prompt: string;
  socialState?: {
    mood: 'chill' | 'hyped' | 'grumpy' | 'pensive' | 'supportive';
    energyLevel: number; // 0-100
    lastSpoke: number;
  };
}

export interface ChatSession {
  id: string;
  participants: string[]; // ids of characters + 'user'
  messages: Message[];
  isGroup: boolean;
}
