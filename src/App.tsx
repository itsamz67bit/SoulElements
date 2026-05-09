/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Message, Character, SafetyState } from './types';
import { CHARACTERS } from './constants';
import { getChatResponse, getGroupChatResponse, summarizeUserProfile, generateSpiritImage, analyzeSafety, isToxicResponse, getPeerCorrectionResponse } from './services/aiService';
import { detectConnectionPattern, canRedirectToday, markRedirectionPerformed } from './services/connectionDetector';
import CharacterCard from './components/CharacterCard';
import ChatWindow from './components/ChatWindow';
import SafetyOverlay from './components/SafetyOverlay';
import { Users, User, ArrowLeft, RefreshCw, Star, Sparkles } from 'lucide-react';

export default function App() {
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);
  const [isGroupMode, setIsGroupMode] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typingId, setTypingId] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const [userProfile, setUserProfile] = useState<string>("");
  const [lastImageTime, setLastImageTime] = useState<number>(0);
  const IMAGE_COOLDOWN = 10 * 60 * 1000;
  const [safetyState, setSafetyState] = useState<SafetyState>({
    level: 1,
    lastAnalysis: 0,
    isOverlayVisible: false,
    detectedIssues: []
  });
  const [connectionState, setConnectionState] = useState<any>(null);
  const [characterStates, setCharacterStates] = useState<Record<string, { mood: string, energy: number }>>(() => {
    const states: Record<string, { mood: string, energy: number }> = {};
    CHARACTERS.forEach(c => {
      states[c.id] = { mood: 'chill', energy: 70 + Math.floor(Math.random() * 30) };
    });
    return states;
  });
  
  const pulseIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const deliveryTicketRef = useRef<number>(0);

  // Auto-timeout for typing indicator to prevent "stuck" state
  useEffect(() => {
    if (!typingId) return;
    const timeout = setTimeout(() => {
      setTypingId(null);
      console.warn("Typing indicator auto-timeout triggered for:", typingId);
    }, 25000); // 25s timeout
    return () => clearTimeout(timeout);
  }, [typingId]);

  const moodDisplay = useMemo(() => {
    if (safetyState.level >= 5) return { text: "Emergency", emoji: "🆘", color: "text-red-600", bg: "bg-red-100/80", label: "Status" };
    if (safetyState.level >= 4) return { text: "Distressed", emoji: "⛈️", color: "text-red-500", bg: "bg-red-50/80", label: "Status" };
    if (safetyState.level === 3) return { text: "Tense", emoji: "🌪️", color: "text-orange-500", bg: "bg-orange-50/80", label: "Status" };
    
    if (connectionState?.type === 'dependent') return { text: "Attached", emoji: "🤝", color: "text-violet-600", bg: "bg-violet-50/80", label: "Vibe" };
    if (connectionState?.type === 'seeking_safe_space') return { text: "Vulnerable", emoji: "🐚", color: "text-cyan-600", bg: "bg-cyan-50/80", label: "Vibe" };
    if (connectionState?.type === 'lonely') return { text: "Lonely", emoji: "🌙", color: "text-indigo-500", bg: "bg-indigo-50/80", label: "Vibe" };
    
    return { text: "Peaceful", emoji: "🌿", color: "text-emerald-600", bg: "bg-emerald-50/80", label: "Your Mood" };
  }, [safetyState.level, connectionState?.type]);

  const activeCharacters = useMemo(() => 
    CHARACTERS.filter(c => selectedCharIds.includes(c.id)),
  [selectedCharIds]);

  // Update moods sporadically
  useEffect(() => {
    if (!showChat) return;
    const moodInterval = setInterval(() => {
      setCharacterStates(prev => {
        const next = { ...prev };
        selectedCharIds.forEach(id => {
          if (Math.random() > 0.8) { // 20% chance to shift mood
            const moods = ['chill', 'hyped', 'grumpy', 'pensive', 'supportive'];
            next[id] = { 
              ...next[id], 
              mood: moods[Math.floor(Math.random() * moods.length)],
              energy: Math.max(20, Math.min(100, next[id].energy + (Math.random() > 0.5 ? 5 : -5)))
            };
          }
        });
        return next;
      });
    }, 60000); // Check every minute
    return () => clearInterval(moodInterval);
  }, [showChat, selectedCharIds]);

  const handleCharSelect = (char: Character) => {
    if (isGroupMode) {
      setSelectedCharIds(prev => 
        prev.includes(char.id) 
          ? prev.filter(id => id !== char.id)
          : [...prev, char.id]
      );
    } else {
      setSelectedCharIds([char.id]);
    }
  };

  const startChat = () => {
    if (selectedCharIds.length > 0) {
      setShowChat(true);
      setMessages([]);
      setLastActivity(Date.now());
    }
  };

  // Social Pulse Engine: Evaluates if spirits should speak spontaneously
  useEffect(() => {
    if (!showChat || typingId || !isGroupMode) return;

    const pulseInterval = setInterval(async () => {
      const timeSinceLast = Date.now() - lastActivity;
      const SECONDS_SILENT = timeSinceLast / 1000;

      // Logic: If user is silent, spirits might nudge or chat among themselves.
      // Probability increases with silence. Base probability starts after 15s.
      let speakPropensity = 0;
      if (SECONDS_SILENT > 45) speakPropensity = 0.8;
      else if (SECONDS_SILENT > 30) speakPropensity = 0.5;
      else if (SECONDS_SILENT > 15) speakPropensity = 0.2;

      if (Math.random() < speakPropensity && !typingId) {
        handleInitiative();
      }
    }, 12000); // Pulse every 12 seconds

    return () => clearInterval(pulseInterval);
  }, [showChat, typingId, lastActivity, isGroupMode, messages.length]);

  const handleInitiative = async () => {
    const myTicket = ++deliveryTicketRef.current;
    setTypingId('ai');
    try {
      const responses = await getGroupChatResponse(
        CHARACTERS,
        activeCharacters.map(c => ({
          ...c,
          socialState: { 
            mood: characterStates[c.id].mood as any, 
            energyLevel: characterStates[c.id].energy,
            lastSpoke: Date.now() 
          }
        })),
        messages,
        "",
        userProfile,
        safetyState.level,
        connectionState
      );
      
      if (myTicket !== deliveryTicketRef.current) return;
      setTypingId(null);
      await deliverResponses(responses, myTicket);
    } catch (err) {
      console.error(err);
      if (myTicket === deliveryTicketRef.current) setTypingId(null);
    } finally {
      if (myTicket === deliveryTicketRef.current) setLastActivity(Date.now());
    }
  };

  const deliverResponses = async (responses: any[], ticket: number) => {
    let lastSpeakerId = '';
    
    try {
      for (let i = 0; i < responses.length; i++) {
        if (ticket !== deliveryTicketRef.current) return;

        const r = responses[i];
        
        // VALIDATION: Skip if content is empty and it's not a special media type
        if (!r.text?.trim() && r.type !== 'image' && r.type !== 'sticker') {
          console.warn("Skipping empty AI message chunk:", r);
          continue;
        }

        const rawId = r.speakerId?.toLowerCase().trim() || 'roh';
        const character = CHARACTERS.find(c => c.id === rawId);
        
        // Update energy on speaking
        if (character) {
          setCharacterStates(prev => ({
            ...prev,
            [character.id]: {
              ...prev[character.id],
              energy: Math.max(10, prev[character.id].energy - 2)
            }
          }));
        }

        // 1. Natural "Read" Delay
        const readDelay = 400 + (Math.random() * 1500); 
        await new Promise(resolve => setTimeout(resolve, readDelay));
        if (ticket !== deliveryTicketRef.current) return;

        setTypingId(rawId);
        
        // 2. Variable Typing Speed
        const textLen = r.text?.length || 10;
        const baseDelay = textLen * (35 + Math.random() * 30);
        const typingTime = Math.min(Math.max(baseDelay, 800), 4000);
        
        await new Promise(resolve => setTimeout(resolve, typingTime));
        if (ticket !== deliveryTicketRef.current) return;

        let responseText = r.text || "";
        let replyToData = undefined;

        // PARSE @Mention for Visual Reply
        const mentionMatch = responseText.match(/^@(\w+)\s/);
        if (mentionMatch) {
          const mentionedName = mentionMatch[1];
          const mentionedChar = CHARACTERS.find(c => c.name.toLowerCase() === mentionedName.toLowerCase());
          if (mentionedChar) {
            // Find the last message from this character in local state
            // We use the current latest messages state
            const lastMsgFromChar = [...messages].reverse().find(m => m.senderId === mentionedChar.id);
            if (lastMsgFromChar) {
              replyToData = {
                characterId: mentionedChar.id,
                characterName: mentionedChar.name,
                preview: lastMsgFromChar.text.slice(0, 60) + (lastMsgFromChar.text.length > 60 ? '...' : '')
              };
              // Set replyToId for database/ref linking
              r.replyToId = lastMsgFromChar.id;
              // Strip the mention from the clean text
              responseText = responseText.replace(/^@\w+\s/, '');
            }
          }
        }

        let generatedImageUrl = undefined;
        if (r.type === 'image' && r.imagePrompt && (Date.now() - lastImageTime > IMAGE_COOLDOWN)) {
          generatedImageUrl = await generateSpiritImage(r.imagePrompt) || undefined;
          if (generatedImageUrl) setLastImageTime(Date.now());
        }
        
        // Final sanity check before committed to state
        if (!responseText.trim() && !generatedImageUrl && r.type !== 'sticker') continue;

        const newMsg: Message = {
          id: (Date.now() + i + Math.random()).toString(),
          senderId: character?.id || rawId,
          senderName: character?.name || (rawId.charAt(0).toUpperCase() + rawId.slice(1)),
          text: responseText,
          timestamp: Date.now(),
          type: generatedImageUrl ? 'image' : (r.type === 'sticker' ? 'sticker' : 'text'),
          replyToId: r.replyToId,
          replyTo: replyToData,
          stickerText: r.stickerText,
          imageUrl: generatedImageUrl,
          metadata: {
            imagePrompt: r.imagePrompt,
            isWarned: safetyState.level >= 3 && isToxicResponse(responseText)
          }
        };

        setMessages(prev => [...prev, newMsg]);

        // Peer Correction Logic
        if (newMsg.metadata?.isWarned && character) {
          const otherSpirits = activeCharacters.filter(c => c.id !== character.id);
          if (otherSpirits.length > 0) {
            // Pick a random spirit to correct (or logic for most protective if defined, but here random is fine)
            const corrector = otherSpirits[Math.floor(Math.random() * otherSpirits.length)];
            
            setTimeout(async () => {
              setTypingId(corrector.id);
              try {
                const correctionText = await getPeerCorrectionResponse(character, responseText, corrector);
                const correctionMsg: Message = {
                  id: 'correct-' + Date.now(),
                  senderId: corrector.id,
                  senderName: corrector.name,
                  text: correctionText,
                  timestamp: Date.now(),
                  type: 'text',
                  metadata: {
                    isPeerCorrection: true
                  }
                };
                setMessages(prev => [...prev, correctionMsg]);
              } catch (e) {
                console.error("Failed to generate peer correction", e);
              } finally {
                setTypingId(null);
                setLastActivity(Date.now());
              }
            }, 1500);
          }
        }

        setTypingId(null);
        setLastActivity(Date.now());
        lastSpeakerId = rawId;
        
        const messageGap = 400 + (Math.random() * 1200);
        await new Promise(resolve => setTimeout(resolve, messageGap));
      }
    } finally {
      // Ensure typing indicator is cleared even if loop is interrupted or errors
      setTypingId(null);
    }
  };

  const handleSendMessage = async (text: string, replyToId?: string) => {
    const myTicket = ++deliveryTicketRef.current;
    
    const userMsg: Message = {
      id: Date.now().toString(),
      senderId: 'user',
      senderName: 'Kamu',
      text,
      timestamp: Date.now(),
      type: 'text',
      replyToId
    };

    setMessages(prev => [...prev, userMsg]);
    setLastActivity(Date.now());
    setTypingId('ai');

    // 0. CONNECTION PATTERN DETECTION
    const cState = detectConnectionPattern([...messages, userMsg]);
    setConnectionState(cState);

    try {
      // 1. SAFETY ORCHESTRATION
      // Optimize: Only run safety analysis every 3 messages OR if the message is long (>50 chars)
      const shouldAnalyze = (messages.filter(m => m.senderId === 'user').length + 1) % 3 === 0 || text.length > 50;
      
      let currentSafetyLevel = safetyState.level;
      if (shouldAnalyze) {
        try {
          const safety = await analyzeSafety([...messages, userMsg]);
          if (myTicket === deliveryTicketRef.current) {
            currentSafetyLevel = safety.level;
            setSafetyState(prev => ({
              ...prev,
              level: safety.level as any,
              detectedIssues: safety.detectedIssues,
              lastAnalysis: Date.now(),
              isOverlayVisible: safety.level >= 3
            }));
          }
        } catch (e: any) {
          console.error("Safety Analysis failed:", e);
          if (e.message?.includes('429') || e.message?.includes('quota')) {
             console.warn("Safety Analysis Quota Limit Reached");
          }
        }
      }

      if (myTicket !== deliveryTicketRef.current) return;

      // 2. Adjust AI Behavior based on Safety
      if (isGroupMode) {
        const responses = await getGroupChatResponse(
          CHARACTERS,
          activeCharacters.map(c => ({
            ...c,
            socialState: { 
              mood: characterStates[c.id].mood as any, 
              energyLevel: characterStates[c.id].energy,
              lastSpoke: Date.now() 
            }
          })),
          [...messages, userMsg],
          text,
          userProfile,
          currentSafetyLevel,
          canRedirectToday(cState) ? cState : undefined
        );

        if (myTicket !== deliveryTicketRef.current) return;
        
        // If we allowed redirect and it was a dependent state, mark it as used today
        if (cState.type === 'dependent' && canRedirectToday(cState)) {
          markRedirectionPerformed();
        }

        setTypingId(null);
        await deliverResponses(responses, myTicket);

        if (myTicket !== deliveryTicketRef.current) return;
        // Summarize every 10 user messages
        const userMsgCount = messages.filter(m => m.senderId === 'user').length + 1;
        if (userMsgCount % 10 === 0) {
          const newProfile = await summarizeUserProfile([...messages, userMsg], userProfile);
          if (myTicket === deliveryTicketRef.current) setUserProfile(newProfile);
        }
      } else {
        const char = activeCharacters[0];
        setTypingId(char.id);
        const responseText = await getChatResponse(
          char, 
          [...messages, userMsg], 
          text, 
          currentSafetyLevel,
          canRedirectToday(cState) ? cState : undefined
        );
        
        if (myTicket !== deliveryTicketRef.current) return;

        // If we allowed redirect and it was a dependent state, mark it as used today
        if (cState.type === 'dependent' && canRedirectToday(cState)) {
          markRedirectionPerformed();
        }

        // Typing delay for single chat
        const typingTime = Math.min(Math.max(responseText.length * 40, 1000), 3000);
        await new Promise(resolve => setTimeout(resolve, typingTime));
        
        if (myTicket !== deliveryTicketRef.current) {
          setTypingId(null);
          return;
        }

        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          senderId: char.id,
          senderName: char.name,
          text: responseText,
          timestamp: Date.now(),
          type: 'text'
        };

        setMessages(prev => [...prev, aiMsg]);
        setTypingId(null);
      }
    } catch (error: any) {
      console.error(error);
      if (myTicket === deliveryTicketRef.current) {
        setTypingId(null);
        if (error.message?.includes('429') || error.message?.includes('quota')) {
          setMessages(prev => [...prev, {
            id: 'error-' + Date.now(),
            senderId: 'system',
            senderName: 'System',
            text: "Duh, sinyal alam semesta lagi super sibuk nih (Limit Tercapai). Rehat sejenak ya, coba lagi nanti!",
            timestamp: Date.now(),
            type: 'text'
          }]);
        }
      }
    } finally {
      if (myTicket === deliveryTicketRef.current) setLastActivity(Date.now());
    }
  };

  const resetSelection = () => {
    setShowChat(false);
    setSelectedCharIds([]);
    setMessages([]);
  };

  const handleJoinAll = () => {
    setSelectedCharIds(CHARACTERS.map(c => c.id));
    setIsGroupMode(true);
  };

  return (
    <div className="min-h-screen p-4 md:p-8 flex flex-col items-center">
      <header className="fixed top-0 left-0 right-0 h-16 px-8 flex items-center justify-between bg-white/40 backdrop-blur-md border-b border-white/30 z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-emerald-400"></div>
          <h1 className="text-xl font-bold tracking-tight text-slate-700 font-display">SoulElements.</h1>
        </div>
        <div className="flex items-center gap-6">
          <motion.div 
            animate={{ 
              scale: [1, 1.05, 1],
              opacity: [1, 0.9, 1] 
            }}
            transition={{ 
              duration: 2, 
              repeat: Infinity, 
              enabled: safetyState.level >= 3 
            }}
            className={`hidden sm:flex items-center gap-2 px-3 py-1 rounded-full border shadow-sm transition-all duration-500 ${moodDisplay.bg} border-white/40`}
          >
            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">{moodDisplay.label}</span>
            <span className={`text-sm font-semibold transition-colors duration-500 ${moodDisplay.color}`}>
              {moodDisplay.text} {moodDisplay.emoji}
            </span>
          </motion.div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl mt-20 w-full">
        <AnimatePresence mode="wait">
          {!showChat ? (
            <motion.div
              key="selection"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center gap-8 py-8"
            >
              <div className="text-center space-y-4">
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="mx-auto w-fit rounded-3xl bg-white/40 backdrop-blur-md p-6 shadow-xl border border-white/50 mb-4"
                >
                  <Sparkles size={48} className="text-indigo-600" />
                </motion.div>
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800 font-display">
                  Inner <span className="text-indigo-600">Sanctuary</span>
                </h2>
                <p className="mx-auto max-w-lg text-slate-600">
                  Pilih penjaga elemenmu untuk memulai percakapan yang menenangkan jiwamu.
                </p>
              </div>

              {/* Mode Toggle */}
              <div className="flex rounded-2xl bg-white/40 backdrop-blur-md p-1 border border-white/50 shadow-sm">
                <button
                  onClick={() => { setIsGroupMode(false); setSelectedCharIds([]); }}
                  className={`flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold transition-all ${
                    !isGroupMode ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700'
                  }`}
                  id="mode-solo"
                >
                  <User size={18} />
                  Private Session
                </button>
                <button
                  onClick={() => { setIsGroupMode(true); setSelectedCharIds([]); }}
                  className={`flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold transition-all ${
                    isGroupMode ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700'
                  }`}
                  id="mode-group"
                >
                  <Users size={18} />
                  Lingkaran Elemen
                </button>
                <button
                  onClick={handleJoinAll}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-[10px] font-bold transition-all border border-indigo-200 text-indigo-600 hover:bg-indigo-50`}
                  id="mode-all"
                >
                  <Sparkles size={14} />
                  Join ALL
                </button>
              </div>

              {/* Grid Character */}
              <div className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {CHARACTERS.map((char) => (
                  <CharacterCard
                    key={char.id}
                    character={char}
                    isSelected={selectedCharIds.includes(char.id)}
                    onSelect={handleCharSelect}
                  />
                ))}
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={selectedCharIds.length === 0}
                onClick={startChat}
                className="group relative flex items-center justify-center gap-3 rounded-2xl bg-indigo-600 px-10 py-4 text-lg font-bold text-white shadow-xl shadow-indigo-200 transition-all hover:bg-indigo-700 disabled:opacity-30 disabled:shadow-none"
                id="start-chat-btn"
              >
                Mulai Perjalanan
                <Star size={20} className="fill-white/20" />
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="chat"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between px-2">
                <button
                  onClick={resetSelection}
                  className="flex items-center gap-2 rounded-xl bg-white/40 backdrop-blur-md px-4 py-2 text-sm font-bold text-slate-600 shadow-sm hover:bg-white/60 transition-all border border-white/50"
                  id="back-btn"
                >
                  <ArrowLeft size={16} />
                  Ganti Karakter
                </button>
                <button
                  onClick={() => setMessages([])}
                  className="p-2 rounded-xl bg-white/40 backdrop-blur-md text-slate-400 hover:text-slate-600 shadow-sm border border-white/50 transition-all"
                  title="Bersihkan Percakapan"
                  id="reset-chat-btn"
                >
                  <RefreshCw size={18} />
                </button>
              </div>

              {/* Group Vibe Indicator */}
              {isGroupMode && activeCharacters.length > 1 && (
                <div className="flex flex-wrap gap-2 px-2">
                  {activeCharacters.map(char => (
                    <div 
                      key={char.id} 
                      className="flex items-center gap-1.5 bg-white/30 backdrop-blur-sm border border-white/40 px-3 py-1 rounded-full shadow-sm"
                    >
                      <div className={`w-2 h-2 rounded-full ${char.color} ${typingId === char.id ? 'animate-pulse scale-125' : ''}`}></div>
                      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-tighter">{char.name}</span>
                      <span className="text-[10px] text-indigo-500 font-medium">
                        {characterStates[char.id].mood === 'hyped' && '⚡'}
                        {characterStates[char.id].mood === 'chill' && '🍃'}
                        {characterStates[char.id].mood === 'pensive' && '🤔'}
                        {characterStates[char.id].mood === 'grumpy' && '💢'}
                        {characterStates[char.id].mood === 'supportive' && '🧡'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <ChatWindow
                messages={messages}
                onSendMessage={handleSendMessage}
                typingId={typingId}
                activeCharacters={activeCharacters}
                isGroup={isGroupMode}
              />

              <SafetyOverlay 
                isVisible={safetyState.isOverlayVisible}
                level={safetyState.level}
                onClose={() => setSafetyState(prev => ({ ...prev, isOverlayVisible: false }))}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
