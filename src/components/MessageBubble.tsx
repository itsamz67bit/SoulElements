import React from 'react';
import { motion } from 'motion/react';
import { Message } from '../types';
import { CHARACTERS } from '../constants';
import { CornerUpLeft } from 'lucide-react';

interface MessageBubbleProps {
  key?: string | number;
  message: Message;
  isUser: boolean;
  repliedMessage?: Message;
  onReply?: (message: Message) => void;
}

export default function MessageBubble({ message, isUser, repliedMessage, onReply }: MessageBubbleProps) {
  const character = CHARACTERS.find(c => c.id === message.senderId);
  
  // Skip rendering if text is empty and no image/sticker is present
  if (!message.text?.trim() && message.type !== 'image' && message.type !== 'sticker') {
    return null;
  }
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'} mb-6`}
      id={`msg-${message.id}`}
    >
      {message.metadata?.isPeerCorrection && (
        <div className="ml-14 mb-1 flex items-center gap-1.5 px-3 py-1 bg-amber-50 rounded-full border border-amber-200 shadow-sm animate-in fade-in slide-in-from-left-2">
          <span className="text-[10px] font-bold text-amber-600 flex items-center gap-1">
            <span className="animate-pulse">⚠</span> merespon {message.senderName}
          </span>
        </div>
      )}
      <div className={`flex max-w-[85%] items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        {!isUser && character && (
          <div className={`h-11 w-11 overflow-hidden rounded-full border-2 border-white shadow-lg flex-shrink-0 mt-1 ${character.color} bg-opacity-40`}>
            <img
              src={character.image}
              alt={character.name}
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        )}
        
        <div className={`flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'} max-w-full`}>
          {!isUser && (
            <span className={`text-[10px] font-extrabold uppercase tracking-[0.2em] px-1 mb-0.5 ${
              character?.element === 'water' ? 'text-blue-600' : 
              character?.element === 'fire' ? 'text-orange-600' : 
              character?.element === 'air' ? 'text-teal-600' : 
              character?.element === 'electric' ? 'text-yellow-600' : 
              character?.element === 'light' ? 'text-rose-400' : 'text-emerald-700'
            }`}>
              {character?.name || message.senderName}
            </span>
          )}

          {/* Replied View (Existing manual user reply) */}
          {repliedMessage && (
            <div className={`mb-[-12px] opacity-80 scale-95 origin-bottom-${isUser ? 'right' : 'left'} max-w-[280px] z-0`}>
              <div className={`bg-white/40 backdrop-blur-md rounded-t-xl px-3 py-2 text-[10px] border border-white/30 border-b-0 flex flex-col gap-0.5 relative overflow-hidden`}>
                <div className={`absolute left-0 top-0 bottom-0 w-1 ${isUser ? 'bg-indigo-400' : 'bg-slate-300'}`}></div>
                <div className="flex items-center gap-1.5 ml-1">
                  <CornerUpLeft size={10} className="text-slate-400" />
                  <span className="font-bold text-slate-500 uppercase tracking-tighter">{repliedMessage.senderName}</span>
                </div>
                <p className="text-slate-600 truncate ml-1 italic line-clamp-1 pr-2">
                  {repliedMessage.text}
                </p>
              </div>
            </div>
          )}

          {/* AI Visual Reply Bar (From @Mentions) */}
          {message.replyTo && (
            <div 
              className={`mb-1 px-3 py-2 rounded-lg border-l-[3px] text-[12px] italic text-slate-500 flex flex-col gap-0.5 max-w-[260px] cursor-pointer hover:bg-black/5 transition-all shadow-sm`}
              style={{ 
                backgroundColor: (() => {
                  const c = CHARACTERS.find(char => char.id === message.replyTo?.characterId);
                  const colors: Record<string, string> = {
                    'bg-blue-400': '#60a5fa26',
                    'bg-orange-500': '#f9731626',
                    'bg-cyan-300': '#67e8f926',
                    'bg-emerald-600': '#05966926',
                    'bg-yellow-400': '#facc1526',
                    'bg-rose-100': '#ffe4e640'
                  };
                  return colors[c?.color || ''] || '#88888826';
                })(),
                borderLeftColor: (() => {
                  const c = CHARACTERS.find(char => char.id === message.replyTo?.characterId);
                  const colors: Record<string, string> = {
                    'bg-blue-400': '#60a5fa',
                    'bg-orange-500': '#f97316',
                    'bg-cyan-300': '#67e8f9',
                    'bg-emerald-600': '#059669',
                    'bg-yellow-400': '#facc15',
                    'bg-rose-100': '#fb7185'
                  };
                  return colors[c?.color || ''] || '#888';
                })()
              }}
              onClick={() => {
                if (message.replyToId) {
                  const element = document.getElementById(`msg-${message.replyToId}`);
                  if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    element.classList.add('ring-2', 'ring-indigo-400', 'ring-offset-2');
                    setTimeout(() => element.classList.remove('ring-2', 'ring-indigo-400', 'ring-offset-2'), 2000);
                  }
                }
              }}
            >
              <div className="flex items-center gap-1.5">
                <CornerUpLeft size={12} className="text-slate-400" />
                <span className="font-black not-italic text-[10px] uppercase tracking-widest text-slate-600">
                  {message.replyTo.characterName}
                </span>
              </div>
              <p className="truncate opacity-90 line-clamp-1 text-slate-600">
                "{message.replyTo.preview}"
              </p>
            </div>
          )}

          {message.type === 'image' && message.imageUrl ? (
            <div className="relative mt-2 max-w-full">
              <div className="rounded-2xl overflow-hidden border-4 border-white shadow-2xl bg-white/20">
                <img 
                  src={message.imageUrl} 
                  className="w-full h-auto max-h-[300px] object-cover" 
                  alt="Captured moment"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="bg-white/90 backdrop-blur-sm px-5 py-3 mt-3 rounded-2xl text-[14px] font-medium text-slate-700 shadow-sm border border-white/40 leading-relaxed italic">
                 "{message.text}"
              </div>
            </div>
          ) : message.type === 'sticker' && character ? (
            <div className="relative group/sticker mt-2">
              <div className="h-36 w-36 rounded-2xl overflow-hidden border-4 border-white shadow-2xl relative bg-white/20">
                <img src={character.image} className="h-full w-full object-cover" alt="sticker" />
                <div className="absolute bottom-0 left-0 right-0 bg-black/50 backdrop-blur-[2px] p-2 text-center">
                  <span className="text-[11px] font-black italic text-white uppercase tracking-tighter drop-shadow-[0_2px_2px_rgba(0,0,0,1)]">
                    {message.stickerText || "Santuy!"}
                  </span>
                </div>
              </div>
              <div className="bg-white/70 backdrop-blur-sm px-4 py-2 mt-2 rounded-2xl text-[12px] font-medium text-slate-600 shadow-sm border border-white/30 max-w-[200px]">
                 {message.text}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div
                className={`relative px-5 py-3 rounded-2xl text-[14px] shadow-sm leading-relaxed z-10 transition-all ${
                  isUser
                    ? `bg-indigo-600 text-white shadow-indigo-100 ${repliedMessage ? 'rounded-t-none' : 'rounded-tr-none'}`
                    : message.metadata?.isPeerCorrection
                    ? `bg-amber-50 backdrop-blur-sm text-amber-900 border border-amber-200 italic shadow-amber-100 ${repliedMessage ? 'rounded-t-none' : 'rounded-tl-none'}`
                    : `bg-white/80 backdrop-blur-sm text-slate-700 border border-white/40 ${repliedMessage ? 'rounded-t-none' : 'rounded-tl-none'}`
                } ${message.metadata?.isWarned ? 'border-l-[4px] border-l-red-500 opacity-90' : ''}`}
              >
                {message.text}
              </div>
              <button 
                onClick={() => onReply?.(message)}
                className={`opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-indigo-600 transition-all bg-white/80 rounded-lg border border-white/50 shadow-sm ${isUser ? 'order-first' : 'order-last'}`}
              >
                <CornerUpLeft size={14} />
              </button>
            </div>
          )}
          
          <span className={`text-[9px] font-medium text-slate-400 mt-1 px-1 ${isUser ? 'text-right' : 'text-left'}`}>
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
