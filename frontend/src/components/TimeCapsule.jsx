import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, parseISO, isBefore, isToday, differenceInDays } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '../lib/supabase';
import { sanitizeHtml } from '../lib/sanitize';
import { useMiha } from './MihaPet';
import logger from '../lib/logger';

// Mensajes de Miha para las cápsulas
const MIHA_MESSAGES = [
  "Tu yo del pasado te envía un abrazo",
  "El tiempo vuela, Darling... pero tus palabras quedan",
  "¿Recuerdas lo que escribiste? Miha lo recuerda todo",
  "Las estrellas brillan más cuando recordamos",
  "Tu carta ha madurado como una flor de cerezo",
];

// Colores de cápsula según estado
const getCapsuleStatus = (unlockDate) => {
  const now = new Date();
  const unlock = parseISO(unlockDate);
  const days = differenceInDays(unlock, now);

  if (isBefore(unlock, now) || isToday(unlock)) {
    return { status: 'unlocked', label: '¡Liberada!', color: 'from-mint to-rosa', emoji: '🔓' };
  }
  if (days <= 7) {
    return { status: 'soon', label: 'Pronto', color: 'from-lilac to-rosa', emoji: '⏰' };
  }
  if (days <= 30) {
    return { status: 'waiting', label: 'En espera', color: 'from-mint to-lilac', emoji: '⏳' };
  }
  return { status: 'locked', label: 'Bloqueada', color: 'from-gray-500 to-lilac', emoji: '🔒' };
};

// Formatear fecha de liberación de forma creativa
const formatUnlockDate = (dateStr) => {
  const date = parseISO(dateStr);
  const dayName = format(date, 'EEEE', { locale: es });
  const dayNum = date.getDate();
  const monthName = format(date, 'MMMM', { locale: es });
  const capitalizedDay = dayName.charAt(0).toUpperCase() + dayName.slice(1);
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  return `${capitalizedDay}, ${dayNum} de ${capitalizedMonth}`;
};

// Calcular tiempo restante
const getTimeRemaining = (unlockDate) => {
  const now = new Date();
  const unlock = parseISO(unlockDate);
  const diffMs = unlock.getTime() - now.getTime();

  if (diffMs <= 0) return null;

  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (diffDays > 0) return `${diffDays}d ${diffHours}h`;
  if (diffHours > 0) return `${diffHours}h ${diffMinutes}m`;
  return `${diffMinutes}m`;
};

export default function TimeCapsule({ user, miha: propMiha }) {
  const internalMiha = useMiha();
  const miha = propMiha || internalMiha;
  const [capsules, setCapsules] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [capsuleContent, setCapsuleContent] = useState('');
  const [unlockDate, setUnlockDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [justUnlockedId, setJustUnlockedId] = useState(null);

  // Cargar cápsulas al montar
  useEffect(() => {
    if (user) {
      loadCapsules();
    }
  }, [user]);

  // Verificar cápsulas liberadas periódicamente
  useEffect(() => {
    const interval = setInterval(() => {
      checkUnlockedCapsules();
    }, 60000); // Cada minuto

    return () => clearInterval(interval);
  }, [capsules]);

  const loadCapsules = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('time_capsules')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCapsules(data || []);
    } catch (error) {
      logger.error('Error cargando cápsulas:', error);
    }
  };

  const checkUnlockedCapsules = () => {
    const now = new Date();
    let foundNew = false;

    capsules.forEach(capsule => {
      if (capsule.is_locked && new Date(capsule.unlock_date) <= now) {
        // ¡Se ha liberado!
        foundNew = true;
        setJustUnlockedId(capsule.id);

        // Mensaje de Miha
        const randomMsg = MIHA_MESSAGES[Math.floor(Math.random() * MIHA_MESSAGES.length)];
        miha.setHappy(randomMsg);

        // Marcar como desbloqueada en la base de datos
        if (supabase) {
          supabase
            .from('time_capsules')
            .update({ is_locked: false })
            .eq('id', capsule.id)
            .then(() => {
              setCapsules(prev => prev.map(c =>
                c.id === capsule.id ? { ...c, is_locked: false } : c
              ));
            });
        } else {
          setCapsules(prev => prev.map(c =>
            c.id === capsule.id ? { ...c, is_locked: false } : c
          ));
        }
      }
    });

    if (foundNew) {
      setTimeout(() => setJustUnlockedId(null), 5000);
    }
  };

  const createCapsule = async () => {
    if (!user || !capsuleContent.trim() || !unlockDate) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('time_capsules')
        .insert({
          user_id: user.id,
          content: capsuleContent,
          unlock_date: unlockDate,
          is_locked: true,
        });

      if (error) throw error;

      setCapsuleContent('');
      setUnlockDate('');
      setShowCreateForm(false);
      loadCapsules();
      miha.setHappy('¡Carta enviada al futuro! Miha la cuidará hasta su liberación');
    } catch (error) {
      logger.error('Error creando cápsula:', error);
    }
    setLoading(false);
  };

  const deleteCapsule = async (id) => {
    try {
      const { error } = await supabase
        .from('time_capsules')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setCapsules(capsules.filter(c => c.id !== id));
    } catch (error) {
      logger.error('Error eliminando cápsula:', error);
    }
  };

  // Fecha mínima: mañana
  const minDate = format(new Date(Date.now() + 24 * 60 * 60 * 1000), 'yyyy-MM-dd');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-rosa title-miha">
          💌 Cápsula del Tiempo
        </h2>
        <motion.button
          onClick={() => setShowCreateForm(true)}
          className="px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-15px_rgba(244,114,182,0.5)] transition-all flex items-center gap-2 card-hover btn-animated"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <span>✍️</span> Escribir carta
        </motion.button>
      </div>

      {/* Descripción */}
      <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4">
        <p className="text-gray-300 text-sm">
          Escribe una carta a tu yo del futuro y bloquéala hasta la fecha que elijas.
          Cuando llegue ese día, Miha la liberará con una animación especial.
        </p>
      </div>

      {/* Formulario de creación */}
      <AnimatePresence>
        {showCreateForm && (
          <motion.div
            className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 border-2 border-dashed border-lilac/50 rounded-2xl p-6"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
          >
            <h3 className="text-lg font-bold text-rosa mb-4">Escribe tu carta al futuro</h3>

            <textarea
              value={capsuleContent}
              onChange={(e) => setCapsuleContent(e.target.value)}
              placeholder="Querido yo del futuro... ¿qué quieres que sepas? ¿Qué sueños persigues? ¿Qué recuerdas de hoy?"
              className="w-full h-48 px-4 py-3 bg-[#0f0f23] border border-lilac rounded-xl text-gray-200 resize-none focus:outline-none focus:border-rosa transition-colors"
              style={{ fontFamily: 'Caveat, cursive', fontSize: '16px' }}
            />

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  Fecha de liberación
                </label>
                <input
                  type="date"
                  value={unlockDate}
                  onChange={(e) => setUnlockDate(e.target.value)}
                  min={minDate}
                  className="w-full px-4 py-3 bg-[#0f0f23] border border-lilac rounded-xl text-white focus:outline-none focus:border-rosa transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Mínimo: mañana ({format(new Date(Date.now() + 24 * 60 * 60 * 1000), 'dd/MM/yyyy', { locale: es })})
                </p>
              </div>

              <div className="flex gap-3">
                <motion.button
                  onClick={createCapsule}
                  disabled={loading || !capsuleContent.trim() || !unlockDate}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-15px_rgba(244,114,182,0.5)] transition-all disabled:opacity-50 card-hover btn-animated"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {loading ? 'Guardando...' : '🔒 Bloquear carta'}
                </motion.button>
                <motion.button
                  onClick={() => {
                    setShowCreateForm(false);
                    setCapsuleContent('');
                    setUnlockDate('');
                  }}
                  className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all card-hover"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Cancelar
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lista de cápsulas */}
      <div className="space-y-4">
        {capsules.length === 0 ? (
          <div className="text-center py-12 text-gray-500 border-2 border-dashed border-lilac/20 rounded-xl">
            <div className="text-5xl mb-4">💌</div>
            <p className="text-lg mb-2">Aún no tienes cápsulas del tiempo</p>
            <p className="text-sm opacity-60">
              Escribe una carta a tu yo del futuro y bloquéala hasta una fecha especial
            </p>
          </div>
        ) : (
          capsules.map(capsule => {
            const statusInfo = getCapsuleStatus(capsule.unlock_date);
            const isUnlocked = !capsule.is_locked;
            const isNewlyUnlocked = justUnlockedId === capsule.id;

            return (
              <motion.div
                key={capsule.id}
                className={`relative rounded-2xl overflow-hidden border transition-all ${
                  isUnlocked
                    ? 'border-mint/50 bg-gradient-to-br from-[#1a1a2e]/50 to-[#2a1a3e]/50'
                    : 'border-lilac/30 bg-[#1a1a2e]/30'
                }`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                {/* Animación de liberación */}
                {isNewlyUnlocked && (
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-mint via-rosa to-lilac flex items-center justify-center z-20"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <motion.div
                      className="text-center"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', damping: 10 }}
                    >
                      <motion.span
                        className="text-6xl mb-4 block"
                        animate={{ rotate: [0, 20, -20, 0], scale: [1, 1.2, 1] }}
                        transition={{ duration: 1, repeat: 2 }}
                      >
                        💌
                      </motion.span>
                      <motion.p
                        className="text-2xl text-white font-bold"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                      >
                        ¡Tu carta ha sido liberada!
                      </motion.p>
                      <motion.p
                        className="text-lg text-[#0F0A1A] mt-2"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 }}
                      >
                        Tu yo del pasado te envía un abrazo
                      </motion.p>
                    </motion.div>
                  </motion.div>
                )}

                {/* Brillo de partículas para cápsulas bloqueadas */}
                {!isUnlocked && (
                  <div className="absolute inset-0 opacity-20 pointer-events-none">
                    <div className="absolute top-4 right-4 w-2 h-2 bg-rosa rounded-full animate-pulse"></div>
                    <div className="absolute top-8 right-8 w-1 h-1 bg-mint rounded-full animate-pulse" style={{ animationDelay: '0.5s' }}></div>
                    <div className="absolute bottom-4 left-4 w-1 h-1 bg-lilac rounded-full animate-pulse" style={{ animationDelay: '1s' }}></div>
                  </div>
                )}

                <div className="p-4 relative z-10">
                  {/* Header de la cápsula */}
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      <motion.span
                        className="text-3xl"
                        animate={isUnlocked ? { scale: [1, 1.1, 1] } : {}}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        {isUnlocked ? '💌' : '🔒'}
                      </motion.span>
                      <div>
                        <span className={`px-2 py-1 rounded-full text-xs font-bold bg-gradient-to-r ${statusInfo.color} text-white`}>
                          {statusInfo.emoji} {statusInfo.label}
                        </span>
                        <div className="text-xs text-gray-500 mt-1">
                          Liberación: {formatUnlockDate(capsule.unlock_date)}
                        </div>
                        {!isUnlocked && (
                          <div className="text-xs text-lilac mt-1 font-medium">
                            ⏰ {getTimeRemaining(capsule.unlock_date)} restantes
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => deleteCapsule(capsule.id)}
                      className="text-gray-500 hover:text-rosa transition-colors"
                      title="Eliminar cápsula"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Contenido de la cápsula */}
                  <div className={`relative ${!isUnlocked ? 'blur-[2px]' : ''}`}>
                    {isUnlocked ? (
                      <div className="prose prose-invert max-w-none">
                        <div
                          className="text-gray-200 leading-relaxed"
                          style={{ fontFamily: 'Caveat, cursive', fontSize: '15px' }}
                          dangerouslySetInnerHTML={{ __html: sanitizeHtml((capsule.content || '').replace(/\n/g, '<br>')) }}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="h-4 bg-lilac/20 rounded animate-pulse"></div>
                        <div className="h-4 bg-lilac/20 rounded animate-pulse w-5/6"></div>
                        <div className="h-4 bg-lilac/20 rounded animate-pulse w-3/4"></div>
                        <div className="h-4 bg-lilac/20 rounded animate-pulse w-1/2"></div>
                      </div>
                    )}
                  </div>

                  {/* Fecha de creación */}
                  <div className="mt-3 text-xs text-gray-600">
                    Creada el {format(new Date(capsule.created_at), 'dd/MM/yyyy')}
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
