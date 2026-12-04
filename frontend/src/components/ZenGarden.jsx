import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * ZenGarden - Jardín zen animado con plantas que florecen
 *
 * Cada hábito completado hace florecer una planta en el jardín.
 * Si completas todos los hábitos del día, aparecen luciérnagas y Miha rega las plantas.
 *
 * @param {array} gardenPlants - Plantas en el jardín
 * @param {boolean} allCompleted - Si todos los hábitos están completados
 * @param {array} unlockedCollectibles - Plantas coleccionables desbloqueadas
 */
export default function ZenGarden({ gardenPlants, allCompleted, unlockedCollectibles = [] }) {
  const [fireflies, setFireflies] = useState([]);
  const [showMiha, setShowMiha] = useState(false);

  // Generar luciérnagas cuando se completan todos los hábitos
  useEffect(() => {
    if (allCompleted) {
      // Generar 20 luciérnagas
      const newFireflies = Array.from({ length: 20 }).map((_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        delay: Math.random() * 2,
        size: 3 + Math.random() * 4,
      }));
      setFireflies(newFireflies);
      setShowMiha(true);

      // Limpiar después de 10 segundos
      const timer = setTimeout(() => {
        setFireflies([]);
        setShowMiha(false);
      }, 10000);

      return () => clearTimeout(timer);
    } else {
      setFireflies([]);
      setShowMiha(false);
    }
  }, [allCompleted]);

  // Color de la planta según el tipo de hábito
  const getPlantColor = (color) => {
    switch (color) {
      case 'mint': return 'from-mint to-green-400';
      case 'lilac': return 'from-lilac to-purple-400';
      case 'rosa': return 'from-rosa to-pink-400';
      default: return 'from-mint to-lilac';
    }
  };

  return (
    <div className="relative w-full h-64 bg-gradient-to-b from-[#0F0A1A]/30 to-[#1a0a2e]/30 rounded-2xl border border-mint/20 overflow-hidden">
      {/* Fondo del jardín */}
      <div className="absolute inset-0">
        {/* Césped */}
        <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-green-800/30 to-transparent" />

        {/* Suelo con patrones */}
        <div
          className="absolute bottom-0 left-0 right-0 h-4 opacity-20"
          style={{
            backgroundImage: `repeating-linear-gradient(
              to right,
              transparent,
              transparent 10px,
              rgba(127, 239, 189, 0.1) 10px,
              rgba(127, 239, 189, 0.1) 20px
            )`,
          }}
        />
      </div>

      {/* Plantas del jardín */}
      <AnimatePresence>
        {gardenPlants.map((plant) => (
          <Plant
            key={plant.id}
            plant={plant}
            getPlantColor={getPlantColor}
          />
        ))}
      </AnimatePresence>

      {/* Plantas coleccionables desbloqueadas */}
      {unlockedCollectibles.map((collectible, index) => (
        <motion.div
          key={collectible.id}
          className="absolute bottom-4"
          style={{
            left: `${10 + index * 20}%`,
          }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: index * 0.3 }}
        >
          <div
            className={`w-12 h-12 bg-gradient-to-br ${getPlantColor(collectible.color)} rounded-full flex items-center justify-center text-2xl shadow-[0_0_10px_rgba(244,114,182,0.3)]`}
            title={collectible.name}
          >
            {collectible.emoji}
          </div>
        </motion.div>
      ))}

      {/* Luciérnagas */}
      <AnimatePresence>
        {fireflies.map((firefly) => (
          <motion.div
            key={firefly.id}
            className="absolute rounded-full bg-mint shadow-[0_0_10px_rgba(127,239,189,0.8)]"
            style={{
              left: `${firefly.x}%`,
              top: `${firefly.y}%`,
              width: `${firefly.size}px`,
              height: `${firefly.size}px`,
            }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{
              opacity: [0, 1, 0.5, 1, 0],
              scale: [0, 1, 1.2, 1, 0],
              x: [0, 20, -10, 15, 0],
              y: [0, -20, 10, -5, 0],
            }}
            transition={{
              duration: 3,
              delay: firefly.delay,
              repeat: Infinity,
              repeatType: 'loop',
            }}
          />
        ))}
      </AnimatePresence>

      {/* Miha regando las plantas */}
      {showMiha && (
        <motion.div
          className="absolute bottom-4 left-1/2 transform -translate-x-1/2"
          initial={{ x: -100, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 100, opacity: 0 }}
        >
          <div className="relative">
            {/* Miha chibi */}
            <div className="w-16 h-20">
              {/* Cabello con cuernos */}
              <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-12 h-10 bg-pink-400 rounded-full">
                <div className="absolute -top-1 -left-1 w-2 h-4 bg-pink-400 rounded-full -rotate-15" />
                <div className="absolute -top-1 -right-1 w-2 h-4 bg-pink-400 rounded-full rotate-15" />
              </div>
              {/* Cuerpo */}
              <div className="absolute top-8 left-1/2 transform -translate-x-1/2 w-10 h-12 bg-pink-300 rounded-xl" />
              {/* Regadera */}
              <motion.div
                className="absolute top-6 -right-4 w-6 h-4 bg-lilac rounded-full"
                animate={{ rotate: [0, 20, 0] }}
                transition={{ duration: 0.5, repeat: Infinity, repeatType: 'reverse' }}
              />
            </div>

            {/* Gotas de agua cayendo */}
            {Array.from({ length: 5 }).map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-1 h-4 bg-blue-300 rounded-full"
                style={{
                  left: `${20 + i * 10}px`,
                  top: '-10px',
                }}
                initial={{ y: 0, opacity: 0 }}
                animate={{
                  y: [0, 30, 60],
                  opacity: [0, 1, 0],
                }}
                transition={{
                  duration: 1,
                  delay: i * 0.2,
                  repeat: Infinity,
                  repeatDelay: 2,
                }}
              />
            ))}

            {/* Mensaje de Miha */}
            <motion.div
              className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-[#0F0A1A]/90 border border-mint/30 rounded-lg px-2 py-1 text-xs text-mint whitespace-nowrap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              ¡Bien hecho, Darling! 🌸
            </motion.div>
          </div>
        </motion.div>
      )}

      {/* Mensaje cuando el jardín está vacío */}
      {gardenPlants.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-center">
          <p className="text-gray-500 text-sm">
            Completa hábitos para hacer florecer tu jardín 🌱
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Plant - Componente individual de planta animada
 */
function Plant({ plant, getPlantColor }) {
  const [bloomed, setBloomed] = useState(false);

  // Florecer después de un momento
  useEffect(() => {
    const timer = setTimeout(() => {
      setBloomed(true);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <motion.div
      className="absolute"
      style={{
        left: `${plant.x}%`,
        bottom: '12%',
        transform: 'translateX(-50%)',
      }}
      initial={{ scale: 0, opacity: 0, y: 20 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0, opacity: 0, y: -20 }}
      transition={{ type: 'spring', damping: 15 }}
    >
      {/* Tallo */}
      <motion.div
        className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-1 bg-green-600 rounded-full"
        style={{ height: `${plant.size / 2}px` }}
        initial={{ height: 0 }}
        animate={{ height: `${plant.size / 2}px` }}
        transition={{ duration: 1 }}
      />

      {/* Hoja */}
      <motion.div
        className="absolute bottom-0 left-1/2 transform -translate-x-1/2 bg-green-500 rounded-full"
        style={{
          width: `${plant.size / 1.5}px`,
          height: `${plant.size / 1.5}px`,
          bottom: `${plant.size / 2 - 5}px`,
        }}
        initial={{ scale: 0 }}
        animate={{ scale: bloomed ? 1.1 : 1 }}
        transition={{ duration: 0.5 }}
      />

      {/* Flor que florece */}
      {bloomed && (
        <motion.div
          className={`absolute bottom-0 left-1/2 transform -translate-x-1/2 bg-gradient-to-br ${getPlantColor(plant.color)} rounded-full flex items-center justify-center text-lg shadow-[0_0_10px_rgba(244,114,182,0.5)]`}
          style={{
            width: `${plant.size / 1.2}px`,
            height: `${plant.size / 1.2}px`,
            bottom: `${plant.size / 2 + plant.size / 4}px`,
          }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 10 }}
        >
          {plant.emoji}

          {/* Brillo de la flor */}
          <div className="absolute inset-0 bg-gradient-to-br from-mint to-rosa opacity-30 blur-sm rounded-full animate-pulse" />
        </motion.div>
      )}

      {/* Nombre del hábito */}
      <motion.div
        className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full text-xs text-gray-400 mt-1 whitespace-nowrap"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        {plant.habitName}
      </motion.div>
    </motion.div>
  );
}
