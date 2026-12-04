import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function CustomCursor() {
  const ringRef = useRef(null);
  const posRef = useRef({ x: -100, y: -100 });
  const visibleRef = useRef(false);
  const rafRef = useRef(null);

  const [isDesktop, setIsDesktop] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isClicked, setIsClicked] = useState(false);
  const [isHoveringInteractive, setIsHoveringInteractive] = useState(false);
  const [sparkles, setSparkles] = useState([]);

  // Detectar desktop con ratón preciso (no pantallas táctiles)
  useEffect(() => {
    const checkDesktop = () => {
      const hasFinePointer =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(pointer: fine)').matches
          : window.innerWidth > 768;
      const reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setIsDesktop(hasFinePointer && !reducedMotion && window.innerWidth > 768);
    };

    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  useEffect(() => {
    // Asegurar que nunca ocultamos el cursor nativo del sistema
    document.body.classList.remove('custom-cursor');
    if (!isDesktop) return;

    let lastSparkleAt = 0;

    const createSparklesAt = (x, y, count = 5) => {
      const now = Date.now();
      if (now - lastSparkleAt < 80) return;
      lastSparkleAt = now;

      const batchId = now + Math.random();
      const newSparkles = Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const distance = 12 + Math.random() * 14;
        return {
          id: `${batchId}-${i}`,
          x: x + Math.cos(angle) * distance,
          y: y + Math.sin(angle) * distance,
          size: 4 + Math.random() * 4,
          color: i % 2 === 0 ? '#F472B6' : '#7FEFBD',
        };
      });

      setSparkles((prev) => [...prev.slice(-14), ...newSparkles]);
      setTimeout(() => {
        setSparkles((prev) => prev.filter((s) => !s.id.startsWith(`${batchId}-`)));
      }, 650);
    };

    const syncRingTransform = () => {
      rafRef.current = null;
      if (ringRef.current) {
        const { x, y } = posRef.current;
        ringRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      }
    };

    const handlePointerMove = (e) => {
      posRef.current = { x: e.clientX, y: e.clientY };
      if (!visibleRef.current) {
        visibleRef.current = true;
        setIsVisible(true);
      }
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(syncRingTransform);
      }

      const interactive = Boolean(
        e.target?.closest?.('a, button, [role="button"], input, select, textarea, label')
      );
      setIsHoveringInteractive((prev) => (prev !== interactive ? interactive : prev));
    };

    const handleMouseLeave = () => {
      visibleRef.current = false;
      setIsVisible(false);
    };

    const handleMouseDown = (e) => {
      setIsClicked(true);
      createSparklesAt(e.clientX, e.clientY, 6);
    };

    const handleMouseUp = () => {
      setIsClicked(false);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    window.addEventListener('blur', handleMouseLeave);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('blur', handleMouseLeave);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mouseup', handleMouseUp);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isDesktop]);

  if (!isDesktop) return null;

  return (
    <>
      {/* Halo anime suave que acompaña al ratón nativo sin ocultarlo nunca */}
      <div
        ref={ringRef}
        aria-hidden="true"
        className={`fixed top-0 left-0 pointer-events-none z-[99999] transition-opacity duration-150 ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          transform: `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0) translate(-50%, -50%)`,
          willChange: 'transform',
        }}
      >
        <div
          className={`rounded-full border transition-all duration-150 flex items-center justify-center ${
            isClicked
              ? 'w-6 h-6 border-[#7FEFBD] bg-[#F472B6]/25 shadow-[0_0_16px_rgba(127,239,189,0.75)] scale-90'
              : isHoveringInteractive
              ? 'w-10 h-10 border-[#F472B6] bg-[#F472B6]/10 shadow-[0_0_18px_rgba(244,114,182,0.55)]'
              : 'w-7 h-7 border-[#F472B6]/55 bg-[#C084FC]/5 shadow-[0_0_10px_rgba(244,114,182,0.3)]'
          }`}
        />
      </div>

      {/* Chispas al hacer clic */}
      <AnimatePresence>
        {sparkles.map((sparkle) => (
          <motion.div
            key={sparkle.id}
            aria-hidden="true"
            className="fixed pointer-events-none z-[99998] rounded-full"
            style={{
              left: `${sparkle.x}px`,
              top: `${sparkle.y}px`,
              width: `${sparkle.size}px`,
              height: `${sparkle.size}px`,
              backgroundColor: sparkle.color,
              boxShadow: `0 0 8px ${sparkle.color}`,
            }}
            initial={{ scale: 0.4, opacity: 0.95 }}
            animate={{ scale: [0.4, 1.25, 0], opacity: [0.95, 0.7, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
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
