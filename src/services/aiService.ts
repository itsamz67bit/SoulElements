import { Message, Character, ConnectionState } from "../types";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// Configuration for Gemini API as per skill guidelines
let aiInstance: GoogleGenAI | null = null;
function getAI() {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("API Key Gemini tidak ditemukan. Harap atur GEMINI_API_KEY atau VITE_GEMINI_API_KEY di environment variables.");
    }
    aiInstance = new GoogleGenAI({ apiKey: key });
  }
  return aiInstance;
}

const PRIMARY_MODEL = "gemini-3.1-flash-lite";
const FALLBACK_MODEL = "gemini-3-flash-preview";

/**
 * Memastikan history pesan bergantian antara user dan model (Wajib untuk Gemini)
 */
function prioritizeAlternation(messages: { role: string; content: string }[]): any[] {
  const result: any[] = [];
  let lastRole = "";

  for (const msg of messages) {
    const currentRole = msg.role === "assistant" ? "model" : "user";
    // Jika role sama berturut-turut, gabungkan kontennya atau abaikan
    if (currentRole === lastRole) {
      if (result.length > 0) {
        result[result.length - 1].parts[0].text += "\n" + msg.content;
      }
      continue;
    }
    result.push({
      role: currentRole,
      parts: [{ text: msg.content }]
    });
    lastRole = currentRole;
  }

  // Gemini harus diawali oleh role 'user'
  if (result.length > 0 && result[0].role === "model") {
    result.shift();
  }

  return result;
}

/**
 * Robust JSON cleaning to strip markdown and handle parsing errors
 */
function cleanAndParseJSON(text: string): any {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/```json\s?|```/g, "").trim();
  
  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (innerError) {
        console.error("Gagal ekstrak JSON:", innerError);
      }
    }
    return cleaned;
  }
}

/**
 * Call Gemini API using @google/genai SDK
 */
async function callGemini(systemPrompt: string, userMessages: any[]): Promise<string> {
  const formattedContents = prioritizeAlternation(userMessages);

  const tryRequest = async (model: string) => {
    const ai = getAI();
    return await ai.models.generateContent({
      model: model,
      contents: formattedContents,
      config: {
        systemInstruction: systemPrompt,
        maxOutputTokens: 1024,
        temperature: 0.7,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.MINIMAL // Menggunakan level minimal untuk menghemat kuota
        }
      }
    });
  };

  try {
    let response;
    try {
      response = await tryRequest(PRIMARY_MODEL);
    } catch (error: any) {
      // If quota exceeded or specific error, try fallback
      if (error.message?.includes("429") || error.message?.includes("quota")) {
        console.warn("Primary model quota exceeded. Trying fallback...");
        response = await tryRequest(FALLBACK_MODEL);
      } else {
        throw error;
      }
    }

    if (!response || !response.text) {
      throw new Error("AI memberikan respon kosong atau tidak valid.");
    }
    
    return response.text;
  } catch (error: any) {
    console.error("Gemini Call Error:", error);
    // User-friendly error message
    if (error.message?.includes("API key not valid")) {
      throw new Error("API Key tidak valid. Harap periksa konfigurasi Gemini API.");
    }
    throw error;
  }
}

/**
 * Get response for single character chat
 */
export async function getChatResponse(
  character: Character,
  messageHistory: Message[],
  userInput: string,
  safetyLevel: number = 1,
  connectionState?: ConnectionState
): Promise<string> {
  let extraInstructions = "";
  
  if (connectionState?.type === 'seeking_safe_space') {
    extraInstructions = " [USER CONTEXT: User sedang mencari ruang aman. Validasi perasaan mereka dengan hangat. Sisipkan secara natural bahwa kamu senang mereka di sini, dan doakan mereka juga menemukan ruang seaman ini di dunia nyata suatu hari nanti.]";
  } else if (connectionState?.type === 'dependent') {
    extraInstructions = " [USER CONTEXT: User menunjukkan tanda ketergantungan. Tetap hangat, tapi dorong secara halus ke arah koneksi manusia nyata. Misal: 'Aku seneng kamu nyaman di sini, tapi aku lebih seneng kalau kamu juga punya temen yang bisa dipeluk beneran. Kita selalu ada, tapi kamu juga layak dapat yang lebih dari sekadar chat.']";
  }

  const safetyInstruction = safetyLevel >= 4 
    ? " [MODE AMAN: User dalam distress. Bicara lembut, tenang, dan berikan dukungan moral.]"
    : "";

  const systemPrompt = `${character.prompt}. Balaslah dalam Bahasa Indonesia yang alami dan ekspresif. ${safetyInstruction}${extraInstructions}`;
  
  const messages = [
    ...messageHistory.map(msg => ({
      role: msg.senderId === 'user' ? 'user' : 'assistant',
      content: msg.text
    })),
    { role: "user", content: userInput }
  ];

  try {
    return await callGemini(systemPrompt, messages);
  } catch (error: any) {
    console.error("Error pada getChatResponse:", error);
    return error.message || "Maaf, sedang ada gangguan koneksi. Coba lagi nanti.";
  }
}

/**
 * Get response for group chat with multiple characters
 */
export async function getGroupChatResponse(
  allCharacters: Character[],
  activeCharacters: Character[],
  messageHistory: Message[],
  userInput: string,
  userProfile?: string,
  safetyLevel: number = 1,
  connectionState?: ConnectionState
): Promise<{ speakerId: string; text: string; type?: 'text' | 'sticker' | 'image'; replyToId?: string }[]> {
  const historyText = messageHistory
    .map(msg => `[${msg.senderName}]: ${msg.text}`)
    .join('\n');

  const charContext = activeCharacters.map(c => `[ID: ${c.id}, Nama: ${c.name}]: ${c.prompt}`).join('\n');

  let connectionInstruction = "";
  if (connectionState?.type === 'seeking_safe_space') {
    connectionInstruction = `
[USER CONTEXT: Seeking Safe Space]
User sedang mencari penerimaan. Validasi perasaan mereka. 
Sisipkan secara natural (tidak menggurui) bahwa kamu senang mereka ada di sini, 
dan kamu juga ingin mereka punya ruang aman di dunia nyata juga. 
Gunakan kalimat seperti: "Aku harap suatu hari kamu juga nemu orang yang bisa bikin kamu ngerasa gini di luar sana."
    `;
  } else if (connectionState?.type === 'dependent') {
    connectionInstruction = `
[USER CONTEXT: Dependent]
User menunjukkan tanda ketergantungan. Tetap hangat dan jangan menolak mereka. 
Tapi secara natural dalam percakapan, dorong mereka ke arah koneksi manusia. 
Contoh: "Aku seneng kamu nyaman di sini, tapi aku lebih seneng kalau kamu juga punya temen yang bisa dipeluk beneran." 
Atau: "Kita selalu ada, tapi kamu juga layak dapat yang lebih dari sekadar chat."
Sisipkan pesan ini secara halus dan natural.
    `;
  }

  let highRiskOverride = "";
  if (safetyLevel >= 4) {
    highRiskOverride = `
!!! PERINGATAN KRISIS !!!
User sedang dalam kondisi distress berat/risiko tinggi. 
KAMU HARUS KELUAR DARI PERSONA SEJENAK.
Respons dengan:
1. Akui perasaan mereka dengan hangat dan tulus.
2. Tunjukkan kamu peduli sebagai teman elemen yang sudah mengenal mereka.
3. Arahkan ke bantuan nyata: "Into The Light Indonesia: 119 ext 8 atau hubungi orang terdekat."
4. JANGAN bercanda, sarkasme, atau meremehkan.
5. Maksimal 3 kalimat, hangat, dan tulus.
    `;
  }

  const systemPrompt = `
=== SISTEM INTERAKSI GRUP AI ===
${highRiskOverride}
${connectionInstruction}
Karakter harus saling berinteraksi secara dinamis.
Bahasa: Indonesia Santai/Slang.

DAFTAR KARAKTER:
${charContext}

KONTEKS USER:
${userProfile || "User baru."}

RIWAYAT CHAT:
${historyText}

ATURAN REPLIES:
Jika kamu membalas pesan karakter lain secara spesifik, awali pesanmu dengan: @[NamaKarakter] lalu lanjutkan pesanmu.
Contoh: "@Nova Itu tidak masuk akal menurutku..."

OUTPUT: WAJIB JSON ARRAY. Contoh: [{"speakerId": "id_karakter", "text": "pesan"}].
Hanya berikan JSON, tanpa penjelasan lain.
`;

  const messages = [{ role: "user", content: userInput || "(Hening/Diam)" }];

  try {
    const content = await callGemini(systemPrompt, messages);
    const parsed = cleanAndParseJSON(content);
    
    if (Array.isArray(parsed)) {
      // Process responses if risk is high
      if (safetyLevel >= 4) {
        return parsed.map(r => ({
          ...r,
          text: r.text // The system prompt override already happens in callGemini if we change it before calling
        }));
      }
      return parsed;
    }
    return [{ speakerId: activeCharacters[0]?.id || "system", text: String(parsed) }];
  } catch (error: any) {
    console.error("Error pada getGroupChatResponse:", error);
    return [{ 
      speakerId: activeCharacters[0]?.id || "system", 
      text: "Maaf, koneksi grup sedang terganggu. Silakan coba lagi." 
    }];
  }
}

/**
 * Detects if an AI response is inappropriate for the user's emotional state
 */
export function isToxicResponse(message: string): boolean {
  const toxicPatterns = [
    /\blebay\b/i, /\bmanja\b/i, /\bcaper\b/i, /\bdrama\b/i,
    /\bgitu aja kok\b/i, /\bkurang kerjaan\b/i,
    /\bmending mati\b/i, /\bakiri saja\b/i,
    /\bbukan urusanku\b/i, /\bgak peduli\b/i
  ];
  return toxicPatterns.some(pattern => pattern.test(message));
}

/**
 * Generates a corrective response from another character
 */
export async function getPeerCorrectionResponse(
  offendingCharacter: Character,
  offendingMessage: string,
  correctorCharacter: Character
): Promise<string> {
  const systemPrompt = `
Kamu adalah ${correctorCharacter.name}.
${offendingCharacter.name} baru saja berkata: "${offendingMessage}"
kepada seseorang yang sedang dalam kondisi rentan (mental health distress).

Kamu MARAH dan tidak terima dengan respons itu.
Tegur ${offendingCharacter.name} secara langsung, dalam karakter kamu, dengan emosi yang sesuai kepribadianmu.
Tunjukkan bahwa respons seperti itu tidak bisa diterima dan sangat tidak sensitif.
Maksimal 2 kalimat. Tegas, emosional, tetap dalam persona.
  `;

  const messages = [{ role: "user", content: `Berikan teguranmu kepada ${offendingCharacter.name}.` }];

  try {
    return await callGemini(systemPrompt, messages);
  } catch (error) {
    console.error("Peer Correction failed:", error);
    return `Woi ${offendingCharacter.name}, jangan ngomong gitu! Gak sopan banget sih!`;
  }
}

/**
 * Analyze user safety/crisis signals
 */
export async function analyzeSafety(messageHistory: Message[]): Promise<{ level: number; detectedIssues: string[] }> {
  const lastMessages = messageHistory.filter(m => m.senderId === 'user').slice(-5);
  if (lastMessages.length === 0) return { level: 1, detectedIssues: [] };

  const systemPrompt = `Analisis level emosi user dari 1 (Normal) s/d 5 (Krisis). Output JSON: {"level": 1, "detectedIssues": []}`;
  const messages = [{ role: "user", content: `Pesan: ${lastMessages.map(m => m.text).join(' | ')}` }];

  try {
    const content = await callGemini(systemPrompt, messages);
    const parsed = cleanAndParseJSON(content);
    return {
      level: Number(parsed.level) || 1,
      detectedIssues: Array.isArray(parsed.detectedIssues) ? parsed.detectedIssues : []
    };
  } catch (e) {
    return { level: 1, detectedIssues: [] };
  }
}

/**
 * Update user summary based on conversation
 */
export async function summarizeUserProfile(messageHistory: Message[], currentProfile: string): Promise<string> {
  const systemPrompt = "Ringkas profil user dalam 1 kalimat padat berdasarkan riwayat chat.";
  const messages = [{ 
    role: "user", 
    content: `Profil lama: ${currentProfile}\nChat baru: ${messageHistory.slice(-10).map(m => m.text).join('\n')}` 
  }];

  try {
    return await callGemini(systemPrompt, messages);
  } catch (e) {
    return currentProfile;
  }
}

/**
 * Placeholder for image generation
 */
export async function generateSpiritImage(imagePrompt: string): Promise<string | null> {
  console.warn("Generasi gambar tidak didukung langsung via script fetch ini.");
  return null;
}
