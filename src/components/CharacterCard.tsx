import React from 'react';
import { motion } from 'motion/react';
import { Character } from '../types';
import { Check } from 'lucide-react';

interface CharacterCardProps {
  key?: string | number;
  character: Character;
  isSelected: boolean;
  onSelect: (character: Character) => void;
}

export default function CharacterCard({ character, isSelected, onSelect }: CharacterCardProps) {
  return (
    <motion.div
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.95 }}
      onClick={() => onSelect(character)}
      className={`relative cursor-pointer overflow-hidden rounded-[32px] p-5 transition-all ${
        isSelected ? 'ring-2 ring-indigo-500 ring-offset-4 ring-offset-rose-50' : 'hover:shadow-2xl'
      } bg-white/30 backdrop-blur-lg border border-white/40 shadow-xl`}
      id={`char-card-${character.id}`}
    >
      <div className="flex flex-col items-center gap-4">
          <div className={`relative h-28 w-28 overflow-hidden rounded-full border-4 border-white shadow-xl ${character.color} bg-opacity-30`}>
          <img
            src={character.image}
            alt={character.name}
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="text-center">
          <h3 className="text-xl font-bold text-slate-800 font-display">{character.name}</h3>
          <p className={`text-[10px] font-extrabold uppercase tracking-widest italic ${
            character.element === 'water' ? 'text-blue-600' : 
            character.element === 'fire' ? 'text-orange-600' : 
            character.element === 'air' ? 'text-teal-600' : 
            character.element === 'electric' ? 'text-yellow-600' : 
            character.element === 'light' ? 'text-rose-500' : 'text-emerald-700'
          }`}>
            {character.element}
          </p>
        </div>
        <p className="text-xs text-slate-500 text-center leading-relaxed h-8 line-clamp-2">
          {character.description}
        </p>
      </div>
      
      {isSelected && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute top-3 right-3 rounded-full bg-indigo-600 p-1 text-white shadow-lg"
        >
          <Check size={14} strokeWidth={3} />
        </motion.div>
      )}
    </motion.div>
  );
}
