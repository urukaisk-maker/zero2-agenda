import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';

const ANIME_MOODS = {
  sakura: {
    id: 'sakura',
    label: '🌸 Sakura Darling',
    short: '🌸 Sakura',
    katakana: 'サクラ · ダーリン',
    accent: '#F472B6',
    secondary: '#C084FC',
    mint: '#7FEFBD',
    petalColors: ['#F9A8D4', '#F472B6', '#FBCFE8', '#C084FC'],
    badgeBg: 'from-pink-500/25 via-fuchsia-500/20 to-purple-500/25',
    borderGlow: 'border-pink-400/50 shadow-[0_0_45px_rgba(244,114,182,0.28)]',
    buttonGrad: 'from-[#F472B6] via-[#C084FC] to-[#7FEFBD]',
    skyTint: 'from-[#1a0928]/85 via-[#120822]/80 to-[#090512]/90',
  },
  cyber: {
    id: 'cyber',
    label: '⚡ Cyber Tokyo',
    short: '⚡ Cyber',
    katakana: 'サイバー · 東京美容室',
    accent: '#7FEFBD',
    secondary: '#38BDF8',
    mint: '#F472B6',
    petalColors: ['#7FEFBD', '#38BDF8', '#F472B6', '#A7F3D0'],
    badgeBg: 'from-emerald-400/20 via-cyan-500/20 to-pink-500/20',
    borderGlow: 'border-emerald-300/50 shadow-[0_0_45px_rgba(127,239,189,0.26)]',
    buttonGrad: 'from-[#7FEFBD] via-[#38BDF8] to-[#F472B6]',
    skyTint: 'from-[#061826]/88 via-[#0e102b]/82 to-[#070514]/92',
  },
  ghibli: {
    id: 'ghibli',
    label: '🌙 Noche Estelar',
    short: '🌙 Estelar',
    katakana: '星月夜 · 魔法の夢',
    accent: '#FDE68A',
    secondary: '#C084FC',
    mint: '#7FEFBD',
    petalColors: ['#FDE68A', '#FCD34D', '#DDD6FE', '#F9A8D4'],
    badgeBg: 'from-amber-300/20 via-purple-500/20 to-indigo-500/20',
    borderGlow: 'border-amber-200/45 shadow-[0_0_45px_rgba(253,230,138,0.22)]',
    buttonGrad: 'from-[#FDE68A] via-[#F472B6] to-[#C084FC]',
    skyTint: 'from-[#14102c]/88 via-[#191136]/82 to-[#090615]/92',
  },
};

const MANGA_SFX = ['✦ キラッ!', '🌸 ふわふわ!', '⚡ ドキドキ!', '✂️ シュッ!', '💖 ダーリン!', '✨ 魔法!'];

const CHARACTER_QUOTES = [
  '«¡Bienvenida a tu universo anime, Miha Casimiro Marín! Este mundo es un regalo hecho para ti ✨»',
  '«Hoy va a ser un día legendario en el salón. ¿Preparamos un balayage mágico bajo luces de Tokio? ✂️🌸»',
  '«Recuerda, Darling: cada clienta que sale sonriendo suma +100 XP de estilo y magia 💖»',
  '«¿Sin ideas para una fórmula de tinte o una receta? ¡Miha IA está despierta 24/7 para ayudarte! 🤖✨»',
  '«Pon tu playlist lo-fi anime favorita, coge tus tijeras estelares y brilla sin límites 🎧🌙»',
  '«¿Próxima escapada soñada? Apúntala en Viajes & Deseos y ve tachando sueños ✈️🌟»',
];

const VISUAL_NOVEL_TIPS = [
  'Guiño para Miha 💖 · Agenda Miha (Miha.es) es un regalo hecho con muchísimo cariño para acompañar tu talento.',
  'Tip Anime #1 · Haz clic en cualquier parte del cielo estrellado para lanzar destellos sakura 🌸',
  'Tip Anime #2 · Con Google entras en 1 clic y sincronizas tu Google Calendar y festivos al instante 📅',
  'Tip Anime #3 · Dentro te esperan Peluquería Pro, Caja & Stock, Music Studio y Miha IA sin límites ✨',
  'Tip Anime #4 · Toca «💌 Dedicatoria» en tu ficha de personaje para leer tu nota especial.',
];

const APP_FEATURES = [
  { icon: '✂️', title: 'Peluquería & Mezclas', jp: '美容室', desc: 'Fichas, tintes y timers' },
  { icon: '✨', title: 'Miha IA Gratis', jp: '魔法AI', desc: 'Asistente 24/7 sin API key' },
  { icon: '📅', title: 'Agenda + Google', jp: '予定表', desc: 'Sync y festivos España' },
  { icon: '💼', title: 'Caja & Stock', jp: '会計', desc: 'Ingresos, tarifas y tubos' },
  { icon: '🎵', title: 'Music Studio', jp: '音楽', desc: 'MP3 local y lo-fi anime' },
  { icon: '✈️', title: 'Viajes & Deseos', jp: '旅行', desc: 'Metas y escapadas' },
];

function playKawaiiChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.065);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + i * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.065 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.065);
      osc.stop(ctx.currentTime + i * 0.065 + 0.3);
    });
  } catch {
    // Silenciar si WebAudio está bloqueado
  }
}

function getPasswordPower(pw) {
  if (!pw) return { level: 0, label: 'Esperando conjuro...', color: 'bg-white/15' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 9) score += 1;
  if (/[A-Z]/.test(pw) || /\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) && pw.length >= 8) score += 1;

  if (score <= 1) return { level: 1, label: '🌱 Nivel Chibi (añade más caracteres)', color: 'bg-amber-400' };
  if (score === 2) return { level: 2, label: '⚡ Nivel Genin (buen comienzo)', color: 'bg-sky-400' };
  if (score === 3) return { level: 3, label: '🌸 Estilista Pro (muy segura)', color: 'bg-pink-400' };
  return { level: 4, label: '👑 Darling Supremo ✨ (impenetrable)', color: 'bg-emerald-400' };
}

function AnimeSakuraCanvas({ mood, petalsEnabled }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: -999, y: -999 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    const handlePointer = (e) => {
      pointerRef.current = { x: e.clientX, y: e.clientY };
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointer, { passive: true });

    const colors = mood.petalColors;
    const petals = Array.from({ length: width < 768 ? 22 : 38 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 5 + Math.random() * 7,
      speedY: 0.7 + Math.random() * 1.4,
      speedX: -0.4 + Math.random() * 0.9,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.04,
      swayPhase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 0.45 + Math.random() * 0.45,
    }));

    const stars = Array.from({ length: width < 768 ? 24 : 45 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.75,
      r: 1 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.03,
    }));

    const shootingStars = [];

    const drawPetal = (p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.6, p.size * 0.9, p.size * 0.6, 0, p.size);
      ctx.bezierCurveTo(-p.size * 0.9, p.size * 0.6, -p.size * 0.9, -p.size * 0.6, 0, -p.size);
      ctx.fill();
      ctx.restore();
    };

    const drawFourPointStar = (x, y, size, alpha, color) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -size * 2.2);
      ctx.quadraticCurveTo(0, 0, size * 2.2, 0);
      ctx.quadraticCurveTo(0, 0, 0, size * 2.2);
      ctx.quadraticCurveTo(0, 0, -size * 2.2, 0);
      ctx.quadraticCurveTo(0, 0, 0, -size * 2.2);
      ctx.fill();
      ctx.restore();
    };

    let frame = 0;
    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      // Estrellas anime titilantes
      stars.forEach((s) => {
        s.phase += s.speed;
        const alpha = 0.25 + (Math.sin(s.phase) + 1) * 0.35;
        drawFourPointStar(s.x, s.y, s.r, alpha, '#FFFFFF');
      });

      // Estrellas fugaces ocasionales
      if (frame % 170 === 0 && shootingStars.length < 2) {
        shootingStars.push({
          x: Math.random() * width * 0.7 + width * 0.15,
          y: Math.random() * height * 0.25,
          vx: -7 - Math.random() * 4,
          vy: 3.5 + Math.random() * 2.5,
          life: 1,
        });
      }
      for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
        const st = shootingStars[i];
        ctx.save();
        ctx.strokeStyle = mood.accent;
        ctx.globalAlpha = st.life * 0.85;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 6, st.y - st.vy * 6);
        ctx.stroke();
        ctx.restore();
        st.x += st.vx;
        st.y += st.vy;
        st.life -= 0.025;
        if (st.life <= 0) shootingStars.splice(i, 1);
      }

      // Pétalos sakura / luciérnagas
      if (petalsEnabled) {
        petals.forEach((p) => {
          p.swayPhase += 0.025;
          p.x += p.speedX + Math.sin(p.swayPhase) * 0.55;
          p.y += p.speedY;
          p.angle += p.spin;

          // Brisa suave al pasar el ratón
          const dx = p.x - pointerRef.current.x;
          const dy = p.y - pointerRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 110 && dist > 1) {
            p.x += (dx / dist) * 1.4;
            p.y += (dy / dist) * 0.8;
          }

          if (p.y > height + 20) {
            p.y = -20;
            p.x = Math.random() * width;
          }
          if (p.x > width + 20) p.x = -20;
          if (p.x < -20) p.x = width + 20;

          if (mood.id === 'ghibli') {
            ctx.save();
            ctx.globalAlpha = p.alpha * (0.5 + 0.5 * Math.sin(p.swayPhase * 2));
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.36, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            drawPetal(p);
          }
        });
      }

      animationId = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointer);
    };
  }, [mood, petalsEnabled]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-[1]"
      aria-hidden="true"
    />
  );
}

export default function AnimeAuthPage({ initialRegister = false, previewMode = false }) {
  const { user, loading: authLoading, login, loginWithGoogle, register } = useAuth();
  const navigate = useNavigate();

  const [moodKey, setMoodKey] = useState('sakura');
  const [petalsEnabled, setPetalsEnabled] = useState(true);
  const [speedlinesEnabled, setSpeedlinesEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [isRegister, setIsRegister] = useState(initialRegister);
  const [stylistName, setStylistName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState('');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const [quoteIdx, setQuoteIdx] = useState(0);
  const [tipIdx, setTipIdx] = useState(0);
  const [bursts, setBursts] = useState([]);
  const [showDedication, setShowDedication] = useState(false);

  const mood = ANIME_MOODS[moodKey];

  useEffect(() => {
    setIsRegister(initialRegister);
    setError('');
    setInfoMessage('');
  }, [initialRegister]);

  // Rotar tips automáticamente estilo Visual Novel
  useEffect(() => {
    const timer = setInterval(() => {
      setTipIdx((prev) => (prev + 1) % VISUAL_NOVEL_TIPS.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  const triggerBurst = useCallback(
    (x, y, customLabel) => {
      const id = Date.now() + Math.random();
      const label = customLabel || MANGA_SFX[Math.floor(Math.random() * MANGA_SFX.length)];
      setBursts((prev) => [...prev.slice(-7), { id, x, y, label }]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 950);
    },
    []
  );

  const handleStageClick = (e) => {
    if (e.target.closest('button, input, a, form, label')) return;
    triggerBurst(e.clientX, e.clientY);
    if (soundEnabled) playKawaiiChime();
  };

  const handleMoodChange = (key) => {
    setMoodKey(key);
    if (soundEnabled) playKawaiiChime();
  };

  const handleHeroTap = (e) => {
    const nextIdx = (quoteIdx + 1) % CHARACTER_QUOTES.length;
    setQuoteIdx(nextIdx);
    const rect = e.currentTarget.getBoundingClientRect();
    triggerBurst(rect.left + rect.width * 0.5, rect.top + 60, '💖 キラッ!');
    if (soundEnabled) playKawaiiChime();
  };

  const speakCurrentLine = (text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/[«»✨🌸✂️💖🤖🎧🌙✈️🌟]/g, ''));
      utter.lang = 'es-ES';
      utter.pitch = 1.18;
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignorar si speechSynthesis no está disponible
    }
  };

  if (!previewMode && !authLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  // Diálogo reactivo del personaje anime según lo que está haciendo el usuario
  let liveSpeech = CHARACTER_QUOTES[quoteIdx];
  if (loading) {
    liveSpeech = '«¡Invocando portal mágico hacia Miha.es...! ⚡✨»';
  } else if (error) {
    liveSpeech = '«¡Ups! Revisa ese conjuro mágico (email o clave) e inténtalo de nuevo 💫»';
  } else if (infoMessage) {
    liveSpeech = '«¡Contrato estelar enviado! Revisa tu bandeja mágica de correo 💌🌸»';
  } else if (focusedField === 'password') {
    liveSpeech = '«Shhh... ¡modo secreto activado! Guardando tu contraseña bajo llave 🔐✨»';
  } else if (focusedField === 'email') {
    liveSpeech = '«Escribe tu correo para abrir tu grimorio personal de Miha.es 💌»';
  } else if (focusedField === 'name') {
    liveSpeech = '«¡Tu nombre de protagonista anime quedará genial en el estudio! 🌟»';
  } else if (isRegister) {
    liveSpeech = '«¡Nuevo Contrato Estelar! Crea tu cuenta y desbloquea todo el estudio 🌸»';
  }

  const passwordPower = getPasswordPower(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);

    const result = isRegister
      ? await register(email, password, stylistName)
      : await login(email, password);

    if (!result.success) {
      setError(result.error || 'Error de autenticación');
    } else if (result.message) {
      setInfoMessage(result.message);
      if (soundEnabled) playKawaiiChime();
    } else {
      if (soundEnabled) playKawaiiChime();
      navigate('/dashboard', { replace: true });
    }
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    const result = await loginWithGoogle('/dashboard');
    if (!result.success) {
      setError(result.error || 'Error al iniciar sesión con Google');
    }
    setLoading(false);
  };

  return (
    <div
      onClick={handleStageClick}
      className="min-h-screen relative overflow-x-hidden overflow-y-auto bg-[#090512] text-white select-none"
    >
      {/* Fondo cielo nocturno Tokyo Sakura */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat scale-105 transition-transform duration-1000"
        style={{ backgroundImage: 'url(/assets/anime-sakura-sky.webp)' }}
        aria-hidden="true"
      />
      <div
        className={`fixed inset-0 bg-gradient-to-br ${mood.skyTint} transition-colors duration-700`}
        aria-hidden="true"
      />

      {/* Patrón manga halftone y speedlines */}
      <div className="fixed inset-0 manga-halftone opacity-40 pointer-events-none" aria-hidden="true" />
      {speedlinesEnabled && (
        <div className="fixed inset-0 manga-speedlines opacity-65 pointer-events-none" aria-hidden="true" />
      )}

      {/* Partículas Canvas Sakura + Estrellas */}
      <AnimeSakuraCanvas mood={mood} petalsEnabled={petalsEnabled} />

      {/* Onomatopeyas manga al hacer clic */}
      <AnimatePresence>
        {bursts.map((b) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 1, scale: 0.6, y: 0 }}
            animate={{ opacity: 0, scale: 1.35, y: -56 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="fixed z-50 pointer-events-none font-anime font-extrabold text-sm md:text-base px-2.5 py-1 rounded-full bg-black/60 border border-pink-400/60 text-pink-200 shadow-[0_0_15px_rgba(244,114,182,0.5)]"
            style={{ left: b.x - 40, top: b.y - 20 }}
          >
            {b.label}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Contenido principal */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 min-h-screen flex flex-col justify-between gap-5">
        {/* TOP ANIME HUD BAR */}
        <header className="flex flex-wrap items-center justify-between gap-3 bg-[#120924]/75 backdrop-blur-xl border border-white/15 rounded-2xl px-4 py-2.5 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F472B6] via-[#C084FC] to-[#7FEFBD] p-[2px] shadow-[0_0_16px_rgba(244,114,182,0.45)]">
              <div className="w-full h-full rounded-[10px] bg-[#0F0A1A] flex items-center justify-center text-lg">
                🌸
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-anime font-extrabold text-base sm:text-lg tracking-wide bg-clip-text text-transparent bg-gradient-to-r from-[#7FEFBD] via-[#F472B6] to-[#C084FC]">
                  AGENDA MIHA
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-pink-500/20 border border-pink-400/40 text-pink-200">
                  MIHA.ES
                </span>
              </div>
              <p className="text-[11px] text-purple-200/80 tracking-wider">
                {mood.katakana} · Para Miha Casimiro Marín 💖
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Selector de Mood Anime */}
            <div className="flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-white/10">
              {Object.values(ANIME_MOODS).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleMoodChange(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    moodKey === m.id
                      ? 'bg-gradient-to-r from-pink-500/80 to-purple-500/80 text-white shadow-[0_0_12px_rgba(244,114,182,0.45)]'
                      : 'text-gray-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {m.short}
                </button>
              ))}
            </div>

            {/* Toggles de efectos */}
            <button
              type="button"
              onClick={() => setPetalsEnabled((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                petalsEnabled
                  ? 'bg-pink-500/20 border-pink-400/50 text-pink-200'
                  : 'bg-white/5 border-white/10 text-gray-400'
              }`}
              title="Activar/desactivar lluvia sakura"
            >
              🌸 {petalsEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => setSpeedlinesEnabled((v) => !v)}
              className={`hidden sm:inline-flex px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                speedlinesEnabled
                  ? 'bg-emerald-400/15 border-emerald-300/40 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-gray-400'
              }`}
              title="Activar/desactivar líneas de velocidad manga"
            >
              ⚡ Manga
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKawaiiChime();
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                  : 'bg-white/5 border-white/10 text-gray-400'
              }`}
              title="Sonido kawaii al interactuar"
            >
              {soundEnabled ? '🔔' : '🔕'}
            </button>

            {user && (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#7FEFBD] to-[#F472B6] text-[#0F0A1A] shadow-md hover:scale-[1.03] transition-transform cursor-pointer"
              >
                ✨ Ir a mi Agenda
              </button>
            )}
          </div>
        </header>

        {/* GRID PRINCIPAL: FICHA PERSONAJE ANIME + GRIMORIO LOGIN/REGISTRO */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center my-auto">
          {/* COLUMNA IZQUIERDA: HOJA DE PERSONAJE ANIME */}
          <motion.section
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7 flex flex-col gap-4"
          >
            {/* Tarjeta protagonista + Speech Bubble */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
              {/* Retrato holográfico Anime */}
              <div
                onClick={handleHeroTap}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleHeroTap(e)}
                title="Haz clic para cambiar la frase de Miha-chan"
                className={`sm:col-span-5 relative rounded-3xl overflow-hidden border-2 ${mood.borderGlow} bg-[#140a26]/85 backdrop-blur-xl anime-holo-card group cursor-pointer transition-transform duration-300 hover:-translate-y-1`}
              >
                {/* Esquinas manga */}
                <span className="absolute top-2.5 left-2.5 z-20 text-xs font-mono text-emerald-300/90">⌜</span>
                <span className="absolute top-2.5 right-2.5 z-20 text-xs font-mono text-pink-300/90">⌝</span>
                <span className="absolute bottom-2.5 left-2.5 z-20 text-xs font-mono text-pink-300/90">⌞</span>
                <span className="absolute bottom-2.5 right-2.5 z-20 text-xs font-mono text-emerald-300/90">⌟</span>

                {/* Cinta washi superior */}
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-0.5 rounded-full bg-black/65 backdrop-blur-md border border-pink-400/50 text-[10px] font-bold tracking-widest uppercase text-pink-200 whitespace-nowrap">
                  ✂️ STYLIST · LVL 99
                </div>

                <div className="relative h-64 sm:h-full min-h-[260px] max-h-[370px] overflow-hidden">
                  <img
                    src="/assets/anime-hero-miha.webp"
                    alt="Miha Anime Stylist"
                    className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0d061a] via-transparent to-transparent" />

                  <div className="absolute bottom-3 inset-x-3 z-20 flex items-end justify-between gap-2">
                    <div>
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 mb-1">
                        キャラ · HEROÍNA
                      </span>
                      <h2 className="font-anime text-xl font-black text-white leading-tight drop-shadow">
                        Miha Casimiro
                      </h2>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-1 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 text-pink-200">
                      Tócame ✨
                    </span>
                  </div>
                </div>
              </div>

              {/* Panel derecho de la ficha: Título, Bocadillo Manga & Stats RPG */}
              <div className="sm:col-span-7 flex flex-col justify-between gap-3.5 bg-[#120924]/75 backdrop-blur-xl border border-white/15 rounded-3xl p-5 shadow-xl">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gradient-to-r ${mood.badgeBg} border border-pink-400/40 text-pink-100`}>
                      🌸 HOJA ANIME · PARA MIHA
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDedication(true);
                        if (soundEnabled) playKawaiiChime();
                      }}
                      className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-pink-500/25 hover:bg-pink-500/40 border border-pink-300/60 text-pink-100 transition-all cursor-pointer animate-pulse"
                    >
                      💌 Dedicatoria
                    </button>
                  </div>

                  <h1 className="font-anime text-3xl sm:text-4xl font-black leading-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-pink-200 to-[#7FEFBD]">
                    Tu Estudio Mágico &amp; Mundo Anime
                  </h1>
                  <p className="text-xs sm:text-sm text-purple-100/80 mt-1.5 leading-relaxed">
                    Organiza tu peluquería, fórmulas de tinte, citas con Google Calendar, música,
                    proyectos, caja diaria y viajes con la ayuda de <strong className="text-pink-300">Miha IA</strong>.
                  </p>
                </div>

                {/* Bocadillo de diálogo anime reactivo */}
                <div className="relative rounded-2xl bg-gradient-to-br from-pink-500/15 via-purple-500/15 to-emerald-400/10 border border-pink-400/40 p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-pink-300">
                      💬 Miha-chan dice:
                    </span>
                    <button
                      type="button"
                      onClick={() => speakCurrentLine(liveSpeech)}
                      className="text-[11px] px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-200 transition-colors cursor-pointer"
                      title="Escuchar voz"
                    >
                      🔊 Voz
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-white/95 font-medium leading-snug select-text">
                    {liveSpeech}
                  </p>
                </div>

                {/* Barras de Stats RPG */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-pink-200">✂️ Visagismo &amp; Colorimetría</span>
                    <span className="text-emerald-300">99 / 100</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/45 overflow-hidden border border-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: '99%' }}
                      transition={{ duration: 1.1, delay: 0.15 }}
                      className="h-full rounded-full bg-gradient-to-r from-[#F472B6] to-[#C084FC]"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-emerald-200">✨ Poder Miha IA (Keyless)</span>
                    <span className="text-pink-300">∞ MAX</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/45 overflow-hidden border border-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: '100%' }}
                      transition={{ duration: 1.2, delay: 0.3 }}
                      className="h-full rounded-full bg-gradient-to-r from-[#7FEFBD] via-[#38BDF8] to-[#F472B6]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Mini-paneles manga de lo que hay dentro */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {APP_FEATURES.map((item, idx) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 * idx }}
                  whileHover={{ y: -3, scale: 1.02 }}
                  className="rounded-2xl bg-[#140a26]/75 backdrop-blur-md border border-white/15 hover:border-pink-400/50 px-3 py-2.5 flex items-center gap-2.5 shadow-md transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-lg shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white truncate">{item.title}</span>
                      <span className="text-[9px] text-pink-300/90 font-mono shrink-0">{item.jp}</span>
                    </div>
                    <p className="text-[11px] text-gray-300/85 truncate">{item.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>

          {/* COLUMNA DERECHA: PORTAL DE INICIO Y REGISTRO */}
          <motion.section
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-5"
          >
            <div
              className={`relative rounded-3xl bg-[#130a24]/85 backdrop-blur-2xl border-2 ${mood.borderGlow} p-6 sm:p-7 overflow-hidden`}
            >
              {/* Detalle superior tipo sello manga */}
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-emerald-300">
                    {isRegister ? '新規登録 · NUEVO CONTRATO' : 'ログイン · PORTAL ESTELAR'}
                  </span>
                  <h2 className="font-anime text-2xl sm:text-3xl font-black text-white mt-0.5">
                    {isRegister ? 'Crea tu Ficha Anime' : 'Entra a tu Agenda'}
                  </h2>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-pink-500/25 to-emerald-400/25 border border-pink-400/40 flex items-center justify-center text-2xl anime-float-slow">
                  {isRegister ? '📜' : '🗝️'}
                </div>
              </div>

              {/* Tabs Iniciar Sesión / Crear Cuenta */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/45 border border-white/10 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister(false);
                    setError('');
                    setInfoMessage('');
                    if (soundEnabled) playKawaiiChime();
                  }}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    !isRegister
                      ? `bg-gradient-to-r ${mood.buttonGrad} text-[#0F0A1A] shadow-lg`
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  🔑 Iniciar Sesión
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister(true);
                    setError('');
                    setInfoMessage('');
                    if (soundEnabled) playKawaiiChime();
                  }}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    isRegister
                      ? `bg-gradient-to-r ${mood.buttonGrad} text-[#0F0A1A] shadow-lg`
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  ✨ Crear Cuenta
                </button>
              </div>

              {error && (
                <div className="bg-red-500/20 border border-red-400/70 text-red-200 px-3.5 py-2.5 rounded-xl mb-4 text-xs sm:text-sm select-text">
                  ⚠️ {error}
                </div>
              )}

              {infoMessage && (
                <div className="bg-emerald-500/20 border border-emerald-400/70 text-emerald-100 px-3.5 py-2.5 rounded-xl mb-4 text-xs sm:text-sm select-text">
                  💌 {infoMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <AnimatePresence initial={false}>
                  {isRegister && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <label className="block text-xs font-semibold text-pink-200 mb-1.5">
                        🌸 Nombre de Estilista / Heroína (opcional)
                      </label>
                      <input
                        type="text"
                        value={stylistName}
                        onFocus={() => setFocusedField('name')}
                        onBlur={() => setFocusedField('')}
                        onChange={(e) => setStylistName(e.target.value)}
                        className="!mb-0 w-full px-4 py-2.5 bg-[#0b0618]/90 border border-purple-500/45 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-pink-400"
                        placeholder="Ej: Miha Casimiro"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1.5">
                    💌 Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField('')}
                    onChange={(e) => setEmail(e.target.value)}
                    className="!mb-0 w-full px-4 py-2.5 bg-[#0b0618]/90 border border-purple-500/45 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-pink-400"
                    required
                    placeholder="miha@miha.es"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-200 mb-1.5">
                    🔐 Contraseña
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField('')}
                      onChange={(e) => setPassword(e.target.value)}
                      className="!mb-0 w-full px-4 py-2.5 pr-11 bg-[#0b0618]/90 border border-purple-500/45 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-pink-400"
                      required
                      minLength={6}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-base text-gray-300 hover:text-white cursor-pointer"
                      title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    >
                      {showPassword ? '🙈' : '👁️'}
                    </button>
                  </div>

                  {/* Medidor de magia en modo Registro */}
                  {isRegister && (
                    <div className="mt-2">
                      <div className="grid grid-cols-4 gap-1.5 mb-1">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1.5 rounded-full transition-all ${
                              passwordPower.level >= step ? passwordPower.color : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-purple-200/85">{passwordPower.label}</p>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full py-3 rounded-xl bg-gradient-to-r ${mood.buttonGrad} text-[#0F0A1A] font-extrabold text-sm sm:text-base shadow-[0_0_24px_rgba(244,114,182,0.4)] hover:scale-[1.015] active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer`}
                >
                  {loading
                    ? '⏳ Invocando portal...'
                    : isRegister
                    ? '🌸 Crear mi Cuenta Anime'
                    : '⚡ Entrar a Miha.es'}
                </button>
              </form>

              {/* Separador manga */}
              <div className="flex items-center gap-3 my-4">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent to-purple-400/40" />
                <span className="text-[11px] uppercase tracking-widest text-purple-200/75 font-bold">
                  o acceso rápido
                </span>
                <div className="h-px flex-1 bg-gradient-to-l from-transparent to-pink-400/40" />
              </div>

              {/* Botón de Google */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#0b0618]/90 border border-purple-400/45 hover:border-emerald-300/70 text-white rounded-xl font-semibold text-sm hover:bg-[#190e33] transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.56 12.24c0-.77-.07-1.53-.2-2.27H12v4.51h5.92c-.26 1.37-1.04 2.53-2.21 3.32v2.76h3.57c2.08-1.92 3.28-4.74 3.28-8.32z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.21 1.06-3.51 1.06-2.68 0-4.94-1.81-5.74-4.23H2.75v2.66C4.5 20.53 7.72 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 15.2C5.02 14.43 4.5 13.37 4.5 12.24c0-1.13.52-2.19 1.34-2.96L8.17 6.88C7.44 8.23 7 9.73 7 11.24c0 1.51.44 2.91 1.2 4.07l-2.36 1.87z" fill="#FBBC05"/>
                  <path d="M12 5.25c1.32 0 2.54.47 3.48 1.24l2.54-2.54C16.94 2.42 14.67 1 12 1 7.72 1 4.5 3.47 4.5 7.75v2.66l3.57 2.76C8.56 9.13 10.82 7.25 12 7.25z" fill="#EA4335"/>
                </svg>
                <span>Continuar con Google</span>
                <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-300/40 text-emerald-200">
                  + Calendar
                </span>
              </button>

              <p className="text-center text-xs text-purple-200/80 mt-4">
                {isRegister ? '¿Ya tienes tu ficha?' : '¿Primera vez en Miha.es?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister((v) => !v);
                    setError('');
                    setInfoMessage('');
                  }}
                  className="text-pink-300 hover:text-emerald-300 font-bold underline underline-offset-4 cursor-pointer"
                >
                  {isRegister ? 'Inicia sesión aquí' : 'Regístrate gratis'}
                </button>
              </p>
            </div>
          </motion.section>
        </main>

        {/* FOOTER VISUAL NOVEL DIALOGUE BOX */}
        <footer
          onClick={() => setTipIdx((prev) => (prev + 1) % VISUAL_NOVEL_TIPS.length)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setTipIdx((prev) => (prev + 1) % VISUAL_NOVEL_TIPS.length)}
          className="bg-[#110822]/85 backdrop-blur-xl border border-pink-400/35 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-lg cursor-pointer hover:border-emerald-300/50 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="shrink-0 px-2.5 py-1 rounded-lg bg-gradient-to-r from-pink-500/30 to-purple-500/30 border border-pink-400/40 text-[11px] font-extrabold text-pink-200">
              🎭 Zero-Miha
            </span>
            <p className="text-xs sm:text-sm text-purple-100/90 truncate sm:whitespace-normal">
              {VISUAL_NOVEL_TIPS[tipIdx]}
            </p>
          </div>
          <span className="shrink-0 text-[11px] text-emerald-300 font-semibold self-end sm:self-center">
            Siguiente tip ▸
          </span>
        </footer>
      </div>

      {/* Modal de dedicatoria personal para Miha */}
      <AnimatePresence>
        {showDedication && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDedication(false)}
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 12, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-md w-full rounded-3xl bg-gradient-to-br from-[#1c0f33] via-[#140a26] to-[#230c2e] border-2 border-pink-400/60 p-6 shadow-[0_0_50px_rgba(244,114,182,0.35)] text-center relative"
            >
              <button
                type="button"
                onClick={() => setShowDedication(false)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-bold cursor-pointer"
                aria-label="Cerrar dedicatoria"
              >
                ✕
              </button>
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-[#F472B6] to-[#7FEFBD] p-[2px] shadow-lg">
                <div className="w-full h-full rounded-[14px] bg-[#0F0A1A] flex items-center justify-center text-2xl">
                  💌
                </div>
              </div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">
                ミハへ · REGALO ESPECIAL
              </span>
              <h3 className="font-anime text-2xl font-black text-white mt-1 mb-3">
                Para Miha Casimiro Marín 💖
              </h3>
              <p className="text-sm text-purple-100/90 leading-relaxed mb-4">
                Este rincón en <strong className="text-pink-300">Miha.es</strong> está creado con todo el cariño
                como tu propio mundo anime y estudio creativo: para tus citas, tus fórmulas de color, tu caja del salón,
                tu música y tus viajes soñados. Que nunca te falte magia en tus manos ni brillo en tu camino, Darling ✨✂️🌸
              </p>
              <button
                type="button"
                onClick={() => setShowDedication(false)}
                className={`px-6 py-2.5 rounded-xl bg-gradient-to-r ${mood.buttonGrad} text-[#0F0A1A] font-extrabold text-sm shadow-lg cursor-pointer`}
              >
                ¡Gracias, a brillar! 🌸✨
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
