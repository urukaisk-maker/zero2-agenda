import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * HeartDrawCanvas - Canvas para dibujar un corazón
 *
 * Se usa en la pantalla de bloqueo del diario.
 * El usuario debe dibujar un corazón para acceder al diario secreto.
 *
 * @param {function} onHeartDrawn - Callback cuando se reconoce el corazón
 */
export default function HeartDrawCanvas({ onHeartDrawn }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [path, setPath] = useState([]);
  const [drawnPoints, setDrawnPoints] = useState([]);
  const [showHint, setShowHint] = useState(true);
  const [message, setMessage] = useState('');

  // Dimensiones del canvas
  const canvasWidth = 300;
  const canvasHeight = 300;

  // Coordenadas relativas al canvas
  const getRelativePos = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasWidth / rect.width;
    const scaleY = canvasHeight / rect.height;

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  // Iniciar dibujo
  const startDrawing = (e) => {
    e.preventDefault();
    setIsDrawing(true);
    const pos = getRelativePos(e);
    const newPath = [pos];
    setPath(newPath);
    setDrawnPoints([pos]);
    setShowHint(false);
  };

  // Dibujar
  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const pos = getRelativePos(e);
    setPath(prev => [...prev, pos]);
    setDrawnPoints(prev => [...prev, pos]);
  };

  // Finalizar dibujo
  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    checkHeart();
  };

  // Verificar si el dibujo forma un corazón
  const checkHeart = () => {
    if (drawnPoints.length < 10) {
      setMessage('¡Dibuja un corazón! ❤️');
      setTimeout(() => setMessage(''), 2000);
      return;
    }

    // Algoritmo simple de reconocimiento de corazón:
    // Un corazón tiene forma de "M" con curvas en la parte superior
    // y un punto en la parte inferior

    const minX = Math.min(...drawnPoints.map(p => p.x));
    const maxX = Math.max(...drawnPoints.map(p => p.x));
    const minY = Math.min(...drawnPoints.map(p => p.y));
    const maxY = Math.max(...drawnPoints.map(p => p.y));

    const width = maxX - minX;
    const height = maxY - minY;

    if (width < 50 || height < 50) {
      setMessage('¡Dibuja un corazón más grande! ❤️');
      setTimeout(() => setMessage(''), 2000);
      return;
    }

    // Contar puntos en la parte superior (dos picos = corazón)
    const midY = (minY + maxY) / 2;
    const topPoints = drawnPoints.filter(p => p.y < midY);
    const leftPoints = topPoints.filter(p => p.x < (minX + maxX) / 2);
    const rightPoints = topPoints.filter(p => p.x >= (minX + maxX) / 2);

    // Un corazón tiene puntos en ambos lados superiores
    if (leftPoints.length > 3 && rightPoints.length > 3) {
      // Verificar que hay un punto bajo (la punta del corazón)
      const bottomPoints = drawnPoints.filter(p => p.y > maxY - height * 0.3);

      if (bottomPoints.length > 2) {
        setMessage('¡Corazón reconocido! ❤️✨');
        setTimeout(() => {
          setMessage('');
          if (onHeartDrawn) onHeartDrawn();
        }, 500);
        return;
      }
    }

    setMessage('No es un corazón... ¡inténtalo de nuevo! ❤️');
    setTimeout(() => setMessage(''), 2000);
  };

  // Dibujar en el canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Limpiar canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // Dibujar fondo
    ctx.fillStyle = '#0F0A1A';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Dibujar puntos guía (sutiles)
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 0.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(50, 50);
    ctx.lineTo(250, 50);
    ctx.moveTo(50, 250);
    ctx.lineTo(250, 250);
    ctx.moveTo(150, 50);
    ctx.lineTo(150, 250);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dibujar el path del usuario
    if (path.length > 1) {
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      for (let i = 1; i < path.length; i++) {
        ctx.lineTo(path[i].x, path[i].y);
      }
      ctx.stroke();
    }

    // Dibujar contorno de un corazón translúcido como guía
    if (showHint && drawnPoints.length === 0) {
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      // Dibujar un corazón simple como guía
      const cx = 150;
      const cy = 150;
      const size = 60;
      ctx.moveTo(cx, cy + size / 4);
      ctx.bezierCurveTo(
        cx, cy - size / 2,
        cx - size, cy - size / 2,
        cx - size, cy + size / 4
      );
      ctx.bezierCurveTo(
        cx - size, cy + size,
        cx, cy + size * 1.2,
        cx, cy + size / 4
      );
      ctx.bezierCurveTo(
        cx, cy + size * 1.2,
        cx + size, cy + size,
        cx + size, cy + size / 4
      );
      ctx.bezierCurveTo(
        cx + size, cy - size / 2,
        cx, cy - size / 2,
        cx, cy + size / 4
      );
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }, [path, showHint]);

  // Limpiar canvas al montar
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0F0A1A';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }, []);

  // Limpiar dibujo
  const clearCanvas = () => {
    setPath([]);
    setDrawnPoints([]);
    setShowHint(true);
    setMessage('');

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0F0A1A';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Canvas de dibujo */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          className="border-2 border-lilac/30 rounded-2xl cursor-crosshair bg-[#0F0A1A]"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />

        {/* Overlay de mensaje */}
        {message && (
          <motion.div
            className="absolute -bottom-10 left-1/2 transform -translate-x-1/2 bg-rosa text-[#0F0A1A] px-4 py-2 rounded-full text-sm font-bold"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            {message}
          </motion.div>
        )}
      </div>

      {/* Instrucciones */}
      <p className="text-sm text-gray-400 text-center max-w-xs">
        Dibuja un corazón en el canvas para acceder al diario secreto
      </p>

      {/* Botón de limpiar */}
      <button
        onClick={clearCanvas}
        className="px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] hover:text-rosa transition-all card-hover"
      >
        🧹 Limpiar dibujo
      </button>
    </div>
  );
}
