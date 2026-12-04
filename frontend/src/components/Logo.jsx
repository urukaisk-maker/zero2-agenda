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
        {/* Fondo redondeado */}
        <rect width="64" height="64" rx="12" fill="#0F0A1A" />

        {/* Cuernos rosados */}
        <path
          d="M18 12 C16 8 22 8 20 12 C18 16 14 16 16 20 C18 24 24 24 24 20 C24 16 20 16 20 12"
          fill="#F472B6"
          stroke="#F472B6"
          strokeWidth="1"
        />
        <path
          d="M40 12 C38 8 44 8 42 12 C40 16 36 16 38 20 C40 24 46 24 46 20 C46 16 42 16 42 12"
          fill="#F472B6"
          stroke="#F472B6"
          strokeWidth="1"
        />

        {/* Libro agenda (abierto) */}
        <path
          d="M16 26 C14 26 12 28 12 30 C12 32 14 34 16 34 L20 34 C22 34 24 32 24 30 C24 28 22 26 20 26"
          fill="#7FEFBD"
          stroke="#7FEFBD"
          strokeWidth="1"
        />
        <path
          d="M40 26 C38 26 36 28 36 30 C36 32 38 34 40 34 L44 34 C46 34 48 32 48 30 C48 28 46 26 44 26"
          fill="#7FEFBD"
          stroke="#7FEFBD"
          strokeWidth="1"
        />

        {/* Páginas del libro */}
        <rect x="20" y="28" width="20" height="12" rx="2" fill="#C084FC" opacity="0.7" />
        <rect x="24" y="28" width="12" height="12" rx="2" fill="#C084FC" opacity="0.5" />

        {/* Cuchara cruzada */}
        <rect x="28" y="18" width="2" height="22" fill="#FFD700" rx="1" />
        <rect x="22" y="38" width="16" height="2" fill="#FFD700" rx="1" />

        {/* Brillo suave */}
        <circle cx="20" cy="30" r="3" fill="#FFFFFF" opacity="0.3" />
        <circle cx="40" cy="30" r="3" fill="#FFFFFF" opacity="0.3" />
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
