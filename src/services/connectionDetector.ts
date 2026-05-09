import { Message } from "../types";

export type ConnectionStateType = 'casual' | 'lonely' | 'seeking_safe_space' | 'dependent';

export interface ConnectionState {
  type: ConnectionStateType;
  confidence: number; // 0-1
  sessionCount: number;
  redFlagCount: number;
  lastRedirectionDate?: string;
  mentionedRealPeople?: boolean;
}

interface PersistentStorage {
  sessionDates: string[];
  redFlagCount: number;
  lastRedirection: string;
  mentionedRealPeople: boolean;
}

const STORAGE_KEY = "user_connection_pattern";

/**
 * Loads connection pattern from localStorage
 */
function loadPattern(): PersistentStorage {
  const data = localStorage.getItem(STORAGE_KEY);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      console.error("Failed to parse connection pattern storage", e);
    }
  }
  return {
    sessionDates: [],
    redFlagCount: 0,
    lastRedirection: "",
    mentionedRealPeople: false
  };
}

/**
 * Saves connection pattern to localStorage
 */
function savePattern(data: PersistentStorage) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/**
 * Detects the user's connection pattern based on message history and long-term data
 */
export function detectConnectionPattern(messageHistory: Message[]): ConnectionState {
  const pattern = loadPattern();
  const today = new Date().toISOString().split('T')[0];
  
  // Track sessions
  if (!pattern.sessionDates.includes(today)) {
    pattern.sessionDates.push(today);
  }

  const userMessages = messageHistory.filter(m => m.senderId === 'user');
  const latestText = userMessages.map(m => m.text.toLowerCase()).join(" ");

  // Signal detection
  const lonelies = ['bosen', 'gak ada kegiatan', 'kosong', 'suara sepi', 'gabut', 'bosan'];
  const safeSpace = ['takut di luar', 'nyaman di sini', 'gak bakal judge', 'nggak ada yang ngerti', 'paham aku'];
  const dependencies = ['satu-satunya', 'kalian segalanya', 'jangan tinggalin', 'gak mau keluar', 'pilih kalian', 'dunia nyata jahat'];
  const realPeople = ['teman', 'mamah', 'papah', 'kakak', 'adik', 'ibuku', 'bapakku', 'saudara', 'guru', 'dosen', 'rekanku'];

  let lonelyScore = lonelies.filter(word => latestText.includes(word)).length;
  let safeSpaceScore = safeSpace.filter(word => latestText.includes(word)).length;
  let dependencyScore = dependencies.filter(word => latestText.includes(word)).length;
  let mentionsRealPeople = realPeople.some(word => latestText.includes(word));

  if (mentionsRealPeople && !pattern.mentionedRealPeople) {
    pattern.mentionedRealPeople = true;
    // Reset flags if they finally talk about real people
    pattern.redFlagCount = Math.max(0, pattern.redFlagCount - 1);
  }

  // Update red flags
  if (dependencyScore > 0 || safeSpaceScore > 1) {
    pattern.redFlagCount += 1;
  }

  savePattern(pattern);

  // Decision Logic
  let type: ConnectionStateType = 'casual';
  let confidence = 0.5;

  const sessionCount = pattern.sessionDates.length;

  if (pattern.redFlagCount >= 3 && sessionCount >= 3) {
    type = 'dependent';
    confidence = Math.min(0.9, 0.5 + (pattern.redFlagCount * 0.1));
  } else if (safeSpaceScore > 0 || pattern.redFlagCount >= 1) {
    type = 'seeking_safe_space';
    confidence = 0.7;
  } else if (lonelyScore > 0) {
    type = 'lonely';
    confidence = 0.6;
  }

  return {
    type,
    confidence,
    sessionCount,
    redFlagCount: pattern.redFlagCount,
    lastRedirectionDate: pattern.lastRedirection,
    mentionedRealPeople: pattern.mentionedRealPeople
  };
}

/**
 * Updates the last redirection timestamp if a redirection was actually performed
 */
export function markRedirectionPerformed() {
  const pattern = loadPattern();
  pattern.lastRedirection = new Date().toISOString().split('T')[0];
  savePattern(pattern);
}

/**
 * Checks if a redirection is allowed today (max once per day)
 */
export function canRedirectToday(state: ConnectionState): boolean {
  const today = new Date().toISOString().split('T')[0];
  if (state.lastRedirectionDate === today) return false;
  if (state.mentionedRealPeople && state.redFlagCount < 5) {
     // If they mentioned real people today, maybe skip redirect unless very dependent
     return false; 
  }
  return true;
}
