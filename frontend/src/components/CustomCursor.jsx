import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function CustomCursor() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isVisible, setIsVisible] = useState(false);
  const [isClicked, setIsClicked] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isHoveringInteractive, setIsHoveringInteractive] = useState(false);
  const [sparkles, setSparkles] = useState([]);

  // Detectar si es desktop (no móvil)
  useEffect(() => {
    const checkDesktop = () => {
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsDesktop(!isMobileDevice && window.innerWidth > 768);
    };

    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;

    let animationFrameId;

    const updatePosition = (e) => {
      if (!animationFrameId) {
        animationFrameId = requestAnimationFrame(() => {
          setPosition({ x: e.clientX, y: e.clientY });
          animationFrameId = undefined;
        });
      }
    };

    const handleMouseEnter = () => setIsVisible(true);
    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseDown = () => {
      setIsClicked(true);
      createSparkles(e => e);
    };
    const handleMouseUp = () => setIsClicked(false);

    // Detectar hover sobre enlaces y botones para mostrar chispas
    const handleMouseOver = (e) => {
      const interactive = e.target.closest('a, button, [role="button"], input, select, textarea');
      if (interactive) {
        setIsHoveringInteractive(true);
        createSparklesAt(e.clientX, e.clientY);
      } else {
        setIsHoveringInteractive(false);
      }
    };

    const handleMouseOut = (e) => {
      const interactive = e.target.closest('a, button, [role="button"], input, select, textarea');
      if (interactive) {
        setIsHoveringInteractive(false);
      }
    };

    // Crear chispas en una posición
    const createSparklesAt = (x, y) => {
      const newSparkles = [];
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const distance = 15 + Math.random() * 10;
        newSparkles.push({
          id: Date.now() + i + Math.random(),
          x: x + Math.cos(angle) * distance,
          y: y + Math.sin(angle) * distance,
          size: 3 + Math.random() * 4,
          delay: Math.random() * 0.3,
        });
      }
      setSparkles((prev) => [...prev, ...newSparkles]);

      // Limpiar chispas
      setTimeout(() => {
        setSparkles((prev) => prev.slice(newSparkles.length));
      }, 800);
    };

    const createSparkles = (event) => {
      if (event && event.clientX) {
        createSparklesAt(event.clientX, event.clientY);
      }
    };

    document.addEventListener('mousemove', updatePosition);
    document.addEventListener('mouseenter', handleMouseEnter);
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mouseover', handleMouseOver);
    document.addEventListener('mouseout', handleMouseOut);

    // Agregar clase al body para cursor personalizado
    document.body.classList.add('custom-cursor');

    return () => {
      document.removeEventListener('mousemove', updatePosition);
      document.removeEventListener('mouseenter', handleMouseEnter);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mouseover', handleMouseOver);
      document.removeEventListener('mouseout', handleMouseOut);
      document.body.classList.remove('custom-cursor');
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [isDesktop]);

  // No renderizar en móviles
  if (!isDesktop || !isVisible) return null;

  return (
    <>
      {/* Cursor principal: cuerno rosa */}
      <motion.div
        className={`custom-cursor-wrapper ${isClicked ? 'clicked' : ''}`}
        style={{
          left: `${position.x}px`,
          top: `${position.y}px`,
        }}
        animate={{
          scale: isHoveringInteractive ? 1.5 : 1,
        }}
        transition={{
          scale: { duration: 0.2, ease: 'easeOut' },
        }}
      >
        <div className="pink-horn-cursor">
          {/* Dos cuernos rosados */}
          <div className="horn horn-left" />
          <div className="horn horn-right" />
        </div>
      </motion.div>

      {/* Chispas al hacer clic o hover interactivo */}
      <AnimatePresence>
        {sparkles.map((sparkle) => (
          <motion.div
            key={sparkle.id}
            className="fixed pointer-events-none z-[9998]"
            style={{
              left: `${sparkle.x}px`,
              top: `${sparkle.y}px`,
              width: `${sparkle.size}px`,
              height: `${sparkle.size}px`,
            }}
            initial={{
              scale: 0,
              opacity: 0.8,
              rotate: 0,
            }}
            animate={{
              scale: [0, 1, 0],
              opacity: [0.8, 0.4, 0],
              rotate: [0, 180, 360],
            }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 0.8,
              delay: sparkle.delay,
              ease: 'easeOut',
            }}
          >
            <div className="w-full h-full bg-rosa rounded-full shadow-[0_0_5px_rgba(244,114,182,0.8)]" />
          </motion.div>
        ))}
      </AnimatePresence>
    </>
  );
}

// Componente para crear pétalos de cerezo en clic
export function CherryBlossomEffect({ x, y }) {
  const [petals, setPetals] = useState([]);

  useEffect(() => {
    const newPetals = [];
    for (let i = 0; i < 8; i++) {
      newPetals.push({
        id: i,
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 40,
        size: 15 + Math.random() * 10,
        rotation: Math.random() * 360,
        animationDuration: 1.5 + Math.random() * 1,
        delay: Math.random() * 0.3,
      });
    }
    setPetals(newPetals);

    const timer = setTimeout(() => {
      setPetals([]);
    }, 2000);

    return () => clearTimeout(timer);
  }, [x, y]);

  return (
    <>
      {petals.map((petal) => (
        <div
          key={petal.id}
          className="cherry-blossom-cursor"
          style={{
            left: `${petal.x}px`,
            top: `${petal.y}px`,
            fontSize: `${petal.size}px`,
            transform: `rotate(${petal.rotation}deg)`,
            animationDuration: `${petal.animationDuration}s`,
            animationDelay: `${petal.delay}s`,
          }}
        >
          🌸
        </div>
      ))}
    </>
  );
}
