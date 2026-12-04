import React, { useEffect, useMemo } from 'react';
import { useTheme } from './ThemeSystem';
import { Particles, ParticlesProvider } from '@tsparticles/react';
import { tsParticles } from '@tsparticles/engine';

/**
 * AnimatedBackground - Fondo animado con tsParticles
 * Partículas con forma de estrella, pétalos de sakura y corazones
 * Colores: mint (#7FEFBD), lilac (#C084FC), rosa (#F9A8D4)
 * Movimiento tipo constelación
 */
export default function AnimatedBackground() {
  const { theme } = useTheme();

  // Configuración de tsParticles
  const particlesOptions = useMemo(() => ({
    background: {
      color: {
        value: 'transparent',
      },
    },
    fpsLimit: 60,
    particles: {
      color: {
        value: ['#7FEFBD', '#C084FC', '#F9A8D4'],
      },
      links: {
        color: '#7FEFBD',
        distance: 150,
        enable: true,
        opacity: 0.2,
        width: 1,
      },
      move: {
        enable: true,
        speed: 0.5,
        direction: 'none',
        random: true,
        straight: false,
        outModes: {
          default: 'bounce',
        },
      },
      number: {
        density: {
          enable: true,
          area: 800,
        },
        value: 40,
      },
      opacity: {
        value: 0.4,
        random: true,
        anim: {
          enable: true,
          speed: 0.5,
          startValue: 'random',
          destroy: 'min',
        },
      },
      shape: {
        type: ['star', 'heart', 'circle'],
      },
      size: {
        value: { min: 1, max: 4 },
        random: true,
        anim: {
          enable: true,
          speed: 2,
          startValue: 'min',
          destroy: 'min',
        },
      },
      stroke: {
        color: {
          value: ['#7FEFBD', '#C084FC', '#F9A8D4'],
        },
        width: 1,
      },
    },
    detectRetina: true,
    // Interacciones
    interactivity: {
      events: {
        onClick: {
          enable: true,
          mode: 'push',
        },
        onHover: {
          enable: true,
          mode: 'grab',
          parallax: {
            enable: false,
            force: 60,
          },
        },
        resize: true,
      },
      modes: {
        push: {
          quantity: 3,
        },
        grab: {
          distance: 100,
          duration: 0.4,
        },
      },
    },
    // Efectos de movimiento suave tipo constelación
    motion: {
      disable: false,
      reduce: {
        factor: 2,
        value: false,
      },
    },
  }), []);

  // Inicializar tsparticles con todos los presets
  const particlesInit = async (main) => {
    await tsParticles.init(main);
  };

  return (
    <>
      {/* Fondo degradado radial oscuro para profundidad */}
      <div className="fixed inset-0 z-0 bg-gradient-to-b from-[#0F0A1A] via-[#1a0a2e] to-[#0F0A1A]" />

      {/* Contenedor de partículas (tsParticles) */}
      <div
        className="fixed inset-0 z-0"
        style={{
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <ParticlesProvider>
          <Particles
            id="tsparticles"
            init={particlesInit}
            options={particlesOptions}
          />
        </ParticlesProvider>
      </div>
    </>
  );
}
