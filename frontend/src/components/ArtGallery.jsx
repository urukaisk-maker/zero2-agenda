import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Ilustraciones conceptuales de Miha y Zero Two
const ART_GALLERY = [
  {
    id: 1,
    title: 'Miha en la cocina',
    description: 'Nuestra pequeña chef preparando algo delicioso',
    emoji: '🍳',
    bgColor: 'from-pink-400 to-rose-500',
  },
  {
    id: 2,
    title: 'Zero Two piloto',
    description: 'La icónica Zero Two en su uniforme de piloto',
    emoji: '🎯',
    bgColor: 'from-pink-500 to-red-500',
  },
  {
    id: 3,
    title: 'Miha feliz',
    description: 'Miha emocionada con una flor de cerezo',
    emoji: '🌸',
    bgColor: 'from-green-300 to-pink-300',
  },
  {
    id: 4,
    title: 'Zero Two y Miha',
    description: 'Las dos Miha juntas en un momento especial',
    emoji: '💖',
    bgColor: 'from-purple-400 to-pink-400',
  },
  {
    id: 5,
    title: 'Miha durmiendo',
    description: 'Nuestra chef descansando después de cocinar',
    emoji: '😴',
    bgColor: 'from-blue-300 to-purple-300',
  },
  {
    id: 6,
    title: 'Zero Two bailando',
    description: 'La clásica escena de baile de Zero Two',
    emoji: '💃',
    bgColor: 'from-red-400 to-pink-500',
  },
  {
    id: 7,
    title: 'Miha con MihaPet',
    description: 'Miha junto a su versión chibi',
    emoji: '🐾',
    bgColor: 'from-yellow-300 to-pink-300',
  },
  {
    id: 8,
    title: 'Strelizia',
    description: 'El mecha icónico de Zero Two',
    emoji: '🛂',
    bgColor: 'from-gray-400 to-blue-500',
  },
];

/**
 * ArtGallery - Galería de arte conceptual
 *
 * Se activa al presionar la tecla "M" tres veces seguidas.
 * Muestra ilustraciones exclusivas de Miha y Zero Two.
 *
 * @param {boolean} isOpen - Si la galería está abierta
 * @param {function} onClose - Callback para cerrar
 */
export default function ArtGallery({ isOpen, onClose }) {
  const [selectedArt, setSelectedArt] = useState(null);

  // Cerrar con Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  // Bloquear scroll del body cuando está abierto
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[9999] overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="min-h-screen py-12 px-4">
            {/* Header */}
            <motion.div
              className="text-center mb-12"
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <h1 className="text-4xl font-bold text-rosa title-miha mb-4">
                🎨 Galería de Arte Conceptual
              </h1>
              <p className="text-gray-400 text-sm">
                Ilustraciones exclusivas de Miha y Zero Two
              </p>
            </motion.div>

            {/* Grid de ilustraciones */}
            <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {ART_GALLERY.map((art, index) => (
                <motion.div
                  key={art.id}
                  className="relative group cursor-pointer"
                  initial={{ opacity: 0, y: 50 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{ scale: 1.05, y: -5 }}
                  onClick={() => setSelectedArt(art)}
                >
                  <div
                    className={`aspect-square bg-gradient-to-br ${art.bgColor} rounded-2xl flex items-center justify-center text-6xl shadow-[0_0_20px_rgba(244,114,182,0.3)] card-hover`}
                  >
                    {art.emoji}
                  </div>

                  <div className="mt-3 text-center">
                    <h3 className="text-lg font-bold text-white group-hover:text-rosa transition-colors">
                      {art.title}
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">
                      {art.description}
                    </p>
                  </div>

                  {/* Brillo en hover */}
                  <div className="absolute inset-0 bg-gradient-to-r from-mint via-lilac to-rosa opacity-0 group-hover:opacity-10 blur-2xl transition-opacity duration-300 rounded-2xl" />
                </motion.div>
              ))}
            </div>

            {/* Botón de cerrar */}
            <motion.div
              className="fixed bottom-8 left-1/2 transform -translate-x-1/2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <button
                onClick={onClose}
                className="px-6 py-3 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-full font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all card-hover"
                title="Cerrar galería (Esc)"
              >
                ✕ Cerrar galería
              </button>
            </motion.div>

            {/* Modal de ilustración ampliada */}
            <AnimatePresence>
              {selectedArt && (
                <motion.div
                  className="fixed inset-0 bg-black/95 flex items-center justify-center z-[9999]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSelectedArt(null)}
                >
                  <motion.div
                    className="relative max-w-4xl max-h-[90vh] mx-4 text-center"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={{ type: 'spring', damping: 15 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div
                      className={`w-64 h-64 mx-auto mb-6 bg-gradient-to-br ${selectedArt.bgColor} rounded-full flex items-center justify-center text-8xl shadow-[0_0_40px_rgba(244,114,182,0.5)]`}
                    >
                      {selectedArt.emoji}
                    </div>

                    <h2 className="text-3xl font-bold text-rosa title-miga mb-2">
                      {selectedArt.title}
                    </h2>
                    <p className="text-gray-300 text-lg">
                      {selectedArt.description}
                    </p>

                    <button
                      onClick={() => setSelectedArt(null)}
                      className="mt-6 px-4 py-2 text-sm text-gray-400 hover:text-mint transition-colors"
                    >
                      ✕ Cerrar
                    </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * useArtGallery - Hook para detectar la tecla "M" tres veces seguidas
 *
 * @returns {object} { ArtGallery, isOpen }
 */
export function useArtGallery() {
  const [mPressCount, setMPressCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'm' || e.key === 'M') {
        setMPressCount(prev => {
          const newCount = prev + 1;
          if (newCount >= 3) {
            setIsOpen(true);
            return 0;
          }
          // Resetear después de 2 segundos sin presionar
          setTimeout(() => {
            setMPressCount(0);
          }, 2000);
          return newCount;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const closeGallery = () => setIsOpen(false);

  return { ArtGallery: () => <ArtGallery isOpen={isOpen} onClose={closeGallery} />, isOpen };
}
