import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, X, ExternalLink, ShieldAlert } from 'lucide-react';
import { SafetyLevel } from '../types';

interface SafetyOverlayProps {
  isVisible: boolean;
  onClose: () => void;
  level: SafetyLevel;
}

const SafetyOverlay: React.FC<SafetyOverlayProps> = ({ isVisible, onClose, level }) => {
  if (level < 3) return null;

  const content = {
    3: {
      title: "Kami senang menemanimu...",
      message: "Tapi jangan lupa kalau dunia di luar sana juga punya banyak warna. Coba sapa teman atau keluarga hari ini, yuk? Keseimbangan itu penting.",
      color: "bg-indigo-50",
      iconColor: "text-indigo-500",
      resources: []
    },
    4: {
      title: "Kamu tidak harus menghadapinya sendiri",
      message: "Kalau keadaan terasa berat, ngobrol dengan orang profesional atau layanan bantuan bisa sangat melegakan. Kamu berharga.",
      color: "bg-rose-50",
      iconColor: "text-rose-500",
      resources: [
        { name: "Layanan Sehat Jiwa (119 ext 8)", url: "tel:119", isPhone: true },
        { name: "Pijar Psikologi", url: "https://pijarpsikologi.org/" },
        { name: "Into the Light Indonesia", url: "https://www.intothelightid.org/" }
      ]
    },
    5: {
      title: "Ada bantuan untukmu sekarang",
      message: "Mohon pertimbangkan untuk menghubungi layanan krisis segera. Ada orang-orang yang peduli dan siap mendengarkanmu 24/7.",
      color: "bg-red-50",
      iconColor: "text-red-600",
      resources: [
        { name: "Call Center Darurat 112", url: "tel:112", isPhone: true },
        { name: "Halo Kemenkes (1500567)", url: "tel:1500567", isPhone: true },
        { name: "LISA (Layanan Pencegahan Bunuh Diri)", url: "https://www.loveinsideall.org/get-help" }
      ]
    }
  }[level as 3 | 4 | 5] || { title: "", message: "", color: "", iconColor: "", resources: [] };

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/30 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className={`max-w-md w-full ${content.color} rounded-3xl p-8 border border-white shadow-2xl relative overflow-hidden`}
          >
            <div className={`absolute top-0 right-0 w-32 h-32 ${content.iconColor} opacity-5 -mr-8 -mt-8`}>
              <Heart size={128} fill="currentColor" />
            </div>

            <button 
              onClick={onClose}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X size={20} />
            </button>

            <div className={`w-12 h-12 rounded-2xl ${content.iconColor} bg-white flex items-center justify-center mb-6 shadow-sm`}>
              {level === 5 ? <ShieldAlert size={24} /> : <Heart size={24} fill="currentColor" />}
            </div>

            <h3 className="text-xl font-bold text-slate-800 mb-3 leading-tight">{content.title}</h3>
            <p className="text-slate-600 mb-8 leading-relaxed text-sm">
              {content.message}
            </p>

            {content.resources.length > 0 && (
              <div className="space-y-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Sumber Bantuan</p>
                {content.resources.map(res => (
                  <a 
                    key={res.name}
                    href={res.url}
                    target={res.isPhone ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-4 bg-white/80 hover:bg-white rounded-2xl border border-white/20 transition-all group shadow-sm"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-slate-700">{res.name}</span>
                      {res.isPhone && <span className="text-[11px] text-indigo-500 font-bold">Tekan untuk menelepon</span>}
                    </div>
                    <ExternalLink size={14} className="text-slate-400 group-hover:text-indigo-500 transition-colors" />
                  </a>
                ))}
              </div>
            )}

            <button 
              onClick={onClose}
              className="mt-8 w-full py-4 text-center text-sm font-bold text-indigo-600 hover:text-indigo-700 transition-colors border-t border-slate-200/50"
            >
              Lanjutkan Percakapan
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default SafetyOverlay;
