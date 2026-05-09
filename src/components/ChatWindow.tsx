import React, { useState, useRef, useEffect, FormEvent } from 'react';
import { Send, Hash, Users, Sparkles, X, CornerUpLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Message, Character } from '../types';
import { CHARACTERS } from '../constants';
import MessageBubble from './MessageBubble';

interface ChatWindowProps {
  messages: Message[];
  onSendMessage: (text: string, replyToId?: string) => void;
  typingId: string | null;
  activeCharacters: Character[];
  isGroup: boolean;
}

export default function ChatWindow({
  messages,
  onSendMessage,
  typingId,
  activeCharacters,
  isGroup
}: ChatWindowProps) {
  const [inputValue, setInputValue] = useState('');
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typingId]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onSendMessage(inputValue, replyingTo?.id);
      setInputValue('');
      setReplyingTo(null);
    }
  };

  const typingCharacter = typingId && typingId !== 'ai' ? CHARACTERS.find(c => c.id === typingId) : null;

  return (
    <div className="flex h-[600px] flex-col rounded-[40px] bg-white/40 backdrop-blur-2xl border border-white/50 shadow-2xl overflow-hidden relative" id="chat-window">
      {/* Header */}
      <div className="p-6 border-b border-white/20 bg-white/20 flex justify-between items-center z-10">
        <div>
          <h3 className="text-lg font-bold text-slate-700 font-display">
            {isGroup ? 'Inner Sanctuary' : activeCharacters[0]?.name}
          </h3>
          <p className="text-xs text-slate-500">
            {isGroup 
              ? `Circle of Elements (${activeCharacters.length} active)`
              : `Sesi curhat bersama ${activeCharacters[0]?.name}`
            }
          </p>
        </div>
        <div className="flex -space-x-2">
          {activeCharacters.map((char) => (
            <div key={char.id} className={`w-9 h-9 rounded-full border-2 border-white shadow-sm overflow-hidden ${char.color}`}>
              <img src={char.image} alt={char.name} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            </div>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-8 space-y-2 scroll-smooth custom-scrollbar"
      >
        <AnimatePresence initial={false}>
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center opacity-40">
              <div className="w-16 h-16 rounded-full bg-white/40 flex items-center justify-center mb-6 border border-white/50">
                <Sparkles size={32} className="text-indigo-400" />
              </div>
              <p className="text-lg font-bold text-slate-700">Tuangkan isi hatimu...</p>
              <p className="text-sm text-slate-500">Roh elemen siap mendengarkan.</p>
            </div>
          ) : (
            messages.map((msg) => (
              <MessageBubble 
                key={msg.id} 
                message={msg} 
                isUser={msg.senderId === 'user'} 
                repliedMessage={messages.find(m => m.id === msg.replyToId)}
                onReply={setReplyingTo}
              />
            ))
          )}
          {typingId && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex justify-start pl-12 py-4"
            >
              <div className="bg-white/40 backdrop-blur-sm px-4 py-2 rounded-2xl rounded-tl-none border border-white/30 shadow-sm flex gap-3 h-10 items-center">
                {typingCharacter && (
                  <div className={`w-6 h-6 rounded-full overflow-hidden border border-white shadow-sm ${typingCharacter.color}`}>
                    <img src={typingCharacter.image} alt="" className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="flex flex-col">
                  {typingId === 'ai' ? (
                    <span className="text-[10px] font-bold text-slate-400 italic">Senyap...</span>
                  ) : (
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                      {typingCharacter?.name || 'Roh'} sedang mengetik
                    </span>
                  )}
                  <div className="flex gap-1">
                    <div className="h-1 w-1 rounded-full bg-indigo-400 animate-bounce"></div>
                    <div className="h-1 w-1 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.2s]"></div>
                    <div className="h-1 w-1 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.4s]"></div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Input Area */}
      <div className="p-6 bg-white/30 border-t border-white/20">
        <AnimatePresence>
          {replyingTo && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="bg-white/60 backdrop-blur-md px-4 py-3 rounded-[20px] mb-4 flex items-center justify-between border border-white/50 shadow-sm relative overflow-hidden group"
            >
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500"></div>
              <div className="flex items-center gap-4 overflow-hidden ml-1">
                <CornerUpLeft size={18} className="text-indigo-500 shrink-0" />
                <div className="overflow-hidden">
                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Membalas {replyingTo.senderName}</p>
                  </div>
                  <p className="text-xs text-slate-600 truncate italic">"{replyingTo.text}"</p>
                </div>
              </div>
              <button 
                onClick={() => setReplyingTo(null)}
                className="ml-2 p-2 hover:bg-rose-50 rounded-xl transition-all group/close"
              >
                <X size={16} className="text-slate-400 group-hover/close:text-rose-500" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Tuliskan ceritamu..."
            className="w-full bg-white/60 border border-white/50 backdrop-blur-md rounded-2xl py-4 pl-6 pr-16 focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all text-sm shadow-inner placeholder:text-slate-400"
            id="chat-input"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            className="absolute right-3 w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg hover:bg-indigo-700 disabled:bg-slate-300 transition-all"
            id="send-button"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
