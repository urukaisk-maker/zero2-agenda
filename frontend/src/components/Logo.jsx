import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

/**
 * Componente Logo de Agenda Miha
 * Combina un libro-agenda con pequeños cuernos y una cuchara cruzada.
 * Al hacer clic, navega al Dashboard.
 * Tiene un suave efecto de latido.
 */
export default function Logo({ size = 'md', showText = true }) {
  const navigate = useNavigate();

  const sizes = {
    sm: { width: 32, height: 32, text: 'text-xl' },
    md: { width: 48, height: 48, text: 'text-2xl' },
    lg: { width: 64, height: 64, text: 'text-3xl' },
  };

  const currentSize = sizes[size] || sizes.md;

  return (
    <motion.div
      className="logo-container flex items-center gap-3 cursor-pointer"
      onClick={() => navigate('/dashboard')}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
    >
      {/* Logo SVG animado con latido */}
      <motion.svg
        width={currentSize.width}
        height={currentSize.height}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        animate={{
          scale: [1, 1.03, 1],
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        {/* Fondo mint con degradado */}
        <defs>
          <linearGradient id="logoMint" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8CF3C9" />
            <stop offset="1" stopColor="#5CE8B0" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="url(#logoMint)" />

        {/* Cuernos rosados creciendo del M */}
        <path d="M15 25 Q12 13 23 6 Q20 14 25 24 Z" fill="#F472B6" />
        <path d="M49 25 Q52 13 41 6 Q44 14 39 24 Z" fill="#F472B6" />

        {/* Estrella central */}
        <path
          d="M32 6 L33.6 10.4 L38 12 L33.6 13.6 L32 18 L30.4 13.6 L26 12 L30.4 10.4 Z"
          fill="#FFFFFF"
        />

        {/* Letra M */}
        <path
          d="M14 50 L14 25 L24 25 L32 39 L40 25 L50 25 L50 50 L42 50 L42 36 L33 48 L31 48 L22 36 L22 50 Z"
          fill="#0F0A1A"
        />
      </motion.svg>

      {/* Texto del logo */}
      {showText && (
        <motion.span
          className={`title-miha font-bold ${currentSize.text}`}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          Agenda Miha
        </motion.span>
      )}
    </motion.div>
  );
}
