import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../hooks/useTranslation';
import { useFooterEasterEgg, default as DancingZeroTwo } from './FooterEasterEgg';
import FloatingControlBar from './FloatingControlBar';
import NotificationSystem from './NotificationSystem';
import CustomCursor from './CustomCursor';
import { useFocusMode, FocusModeOverlay } from '../hooks/useFocusMode.jsx';
import { useArtGallery } from './ArtGallery';
import { StreliziaParticles, useTheme } from './ThemeSystem';
import AnimatedBackground from './AnimatedBackground';
import MihaPet, { useMiha } from './MihaPet';
import Logo from './Logo';
import MihaAIChat from './MihaAIChat';
import ConfigBanner from './ConfigBanner';

class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Error inesperado' };
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto mt-12 p-6 rounded-2xl bg-[#1a1a2e]/90 border border-rosa/50 text-center">
          <h2 className="text-2xl font-bold text-rosa mb-2">Ups, algo falló en esta vista</h2>
          <p className="text-sm text-gray-300 mb-4">{this.state.message}</p>
          <button
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
          >
            Reintentar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function Layout() {
  const [musicMinimized, setMusicMinimized] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showMobileDock, setShowMobileDock] = useState(true);
  const [vinylExpanded, setVinylExpanded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(0);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { translateCurrentRecipe } = useTranslation();
  const { dancingPopup, handleFooterClick, closeDancingPopup } = useFooterEasterEgg();
  const { theme, toggleTheme } = useTheme();
  const miha = useMiha();
  const focusMode = useFocusMode();
  const { ArtGallery } = useArtGallery();

  // Detectar tamaño de pantalla
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Playlist de Spotify (lofi anime)
  const SPOTIFY_PLAYLIST = 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8Uebhn9wzrS?si=lofi-anime';

  // Verificar si estamos en la sección de Cocina
  const isKitchenSection = location.pathname.includes('cocina');

  // Items de navegación con iconos personalizados
  const navItems = [
    { path: '/dashboard', label: 'Inicio', icon: '🏠', customIcon: 'home-horns' },
    { path: '/diario', label: 'Diario', icon: '📒', customIcon: 'book-ribbon' },
    { path: '/agenda', label: 'Agenda', icon: '📅', customIcon: 'calendar-star' },
    { path: '/correo', label: 'Correo', icon: '📬', customIcon: 'mail-star' },
    { path: '/cocina', label: 'Cocina', icon: '🍳', customIcon: 'pot-heart' },
    { path: '/peluqueria', label: 'Peluquería', icon: '✂️', customIcon: 'scissors-star' },
    { path: '/musica', label: 'Música', icon: '🎵', customIcon: 'music-note' },
    { path: '/proyectos', label: 'Proyectos', icon: '📋', customIcon: 'projects-star' },
    { path: '/lookbook', label: 'Lookbook', icon: '✨', customIcon: 'lookbook-heart' },
    { path: '/salon', label: 'Caja & Stock', icon: '💼', customIcon: 'salon-coin' },
    { path: '/viajes', label: 'Viajes', icon: '✈️', customIcon: 'trips-star' },
    { path: '/portada', label: 'Portada Anime', icon: '🌸', customIcon: 'anime-sakura' },
  ];

  // Variantes de animación para transición de página (entrada desde abajo con opacidad y escala)
  const pageVariants = {
    initial: { opacity: 0, y: 20, scale: 0.95 },
    in: { opacity: 1, y: 0, scale: 1 },
    out: { opacity: 0, y: -20, scale: 0.95 },
  };

  const pageTransition = {
    type: 'tween',
    ease: 'anticipate',
    duration: 0.4,
  };

  return (
    <NotificationSystem>
      <div className="min-h-screen flex flex-col theme-agenda-miha relative overflow-x-hidden">
      {/* Cursor personalizado (solo desktop) */}
      <CustomCursor />

      {/* Fondo animado con tsParticles */}
      <AnimatedBackground />

      {/* Partículas Strelizia */}
      <StreliziaParticles />

      {/* Header superior */}
      <header className="fixed top-0 left-0 right-0 z-50 h-16 flex items-center justify-between px-4 bg-gradient-to-r from-[#0F0A1A]/80 to-[#1a0a2e]/80 backdrop-blur-md border-b border-mint/20">
        {/* Avatar Miha a la izquierda */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <MihaPet mood={miha.mood} showMessage={false} />
          </div>
          {/* Logo "Agenda Miha" manuscrito en neón rosa */}
          <Logo size="sm" showText={true} />
        </div>

        {/* Usuario y acciones */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAiChatOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-mint/20 to-rosa/20 border border-rosa/50 text-white hover:border-mint hover:shadow-[0_0_15px_rgba(127,239,189,0.4)] transition-all text-xs sm:text-sm font-semibold flex items-center gap-1.5"
          >
            <span>✨</span>
            <span>Miha IA</span>
          </button>
          {user ? (
            <>
              <div className="relative group">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-mint to-rosa flex items-center justify-center overflow-hidden border-2 border-lilac cursor-pointer transition-all duration-300 group-hover:scale-110 group-hover:shadow-[0_0_15px_rgba(244,114,182,0.5)]">
                  {user.user_metadata?.avatar_url ? (
                    <img
                      src={user.user_metadata.avatar_url}
                      alt="Avatar"
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <span className="text-lg font-bold text-white">
                      {user.email?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-mint rounded-full border-2 border-[#0F0A1A]"></div>
              </div>
              <button
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
                className="px-3 py-1 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] hover:text-rosa transition-all text-sm card-hover btn-animated"
              >
                Salir
              </button>
            </>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-medium hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all flex items-center gap-2 card-hover btn-animated"
            >
              <span>🔑</span>
              Iniciar sesión
            </button>
          )}
        </div>
      </header>

      {/* Barra lateral izquierda (desktop) */}
      {!isMobile && (
        <aside className="fixed left-0 top-16 bottom-0 w-20 z-40 flex flex-col items-center py-4 gap-3 overflow-y-auto bg-gradient-to-b from-[#0F0A1A]/70 to-[#1a0a2e]/70 backdrop-blur-md border-r border-mint/20">
          {navItems.map((item) => (
            <div key={item.path} className="relative group">
              <NavLink
                to={item.path}
                className={({ isActive }) => `
                  w-14 h-14 rounded-2xl flex items-center justify-center text-2xl
                  transition-all duration-300 card-hover
                  ${isActive
                    ? 'bg-gradient-to-br from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.5)]'
                    : 'bg-[#1a1a2e]/50 text-gray-400 hover:bg-[#2a1a3e]/50 hover:text-lilac hover:shadow-[0_0_15px_rgba(192,132,252,0.3)]'
                  }
                `}
              >
                {/* Iconos personalizados */}
                {item.customIcon === 'home-horns' && (
                  <div className="relative">
                    <span>🏠</span>
                    <div className="absolute -top-2 -left-1 w-1 h-3 bg-rosa rounded-full"></div>
                    <div className="absolute -top-2 -right-1 w-1 h-3 bg-rosa rounded-full"></div>
                  </div>
                )}
                {item.customIcon === 'book-ribbon' && (
                  <div className="relative">
                    <span>📒</span>
                    <div className="absolute -top-1 left-1/2 transform -translate-x-1/2 w-3 h-1 bg-rosa rounded-full"></div>
                  </div>
                )}
                {item.customIcon === 'calendar-star' && (
                  <div className="relative">
                    <span>📅</span>
                    <div className="absolute -top-1 -right-1 text-xs">⭐</div>
                  </div>
                )}
                {item.customIcon === 'mail-star' && (
                  <div className="relative">
                    <span>📬</span>
                    <div className="absolute -top-1 -right-1 text-xs">⭐</div>
                  </div>
                )}
                {item.customIcon === 'pot-heart' && (
                  <div className="relative">
                    <span>🍳</span>
                    <div className="absolute -top-1 -right-1 text-xs">💖</div>
                  </div>
                )}
                {item.customIcon === 'scissors-star' && (
                  <div className="relative">
                    <span>✂️</span>
                    <div className="absolute -top-1 -right-1 text-xs">✨</div>
                  </div>
                )}
                {item.customIcon === 'music-note' && (
                  <div className="relative">
                    <span>🎵</span>
                    <div className="absolute -top-1 -right-1 text-xs">💖</div>
                  </div>
                )}
                {item.customIcon === 'projects-star' && (
                  <div className="relative">
                    <span>📋</span>
                    <div className="absolute -top-1 -right-1 text-xs">🚀</div>
                  </div>
                )}
                {item.customIcon === 'lookbook-heart' && (
                  <div className="relative">
                    <span>✨</span>
                    <div className="absolute -top-1 -right-1 text-xs">🪞</div>
                  </div>
                )}
                {item.customIcon === 'salon-coin' && (
                  <div className="relative">
                    <span>💼</span>
                    <div className="absolute -top-1 -right-1 text-xs">💶</div>
                  </div>
                )}
                {item.customIcon === 'trips-star' && (
                  <div className="relative">
                    <span>✈️</span>
                    <div className="absolute -top-1 -right-1 text-xs">💖</div>
                  </div>
                )}
                {item.customIcon === 'anime-sakura' && (
                  <div className="relative">
                    <span>🌸</span>
                    <div className="absolute -top-1 -right-1 text-xs">✨</div>
                  </div>
                )}
              </NavLink>

              {/* Etiqueta flotante */}
              <div className="absolute left-16 top-1/2 transform -translate-y-1/2 bg-[#0F0A1A]/90 backdrop-blur-sm border border-lilac/30 text-sm px-3 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap pointer-events-none shadow-[0_0_10px_rgba(192,132,252,0.3)]">
                {item.label}
              </div>
            </div>
          ))}
        </aside>
      )}

      {/* Contenido principal */}
      <main className={`flex-1 pt-16 pb-28 ${!isMobile ? 'ml-20' : ''} main-content-wrapper`}>
        <ConfigBanner />
        <RouteErrorBoundary resetKey={location.pathname}>
          <div key={location.pathname} className="min-h-full">
            <Outlet />
          </div>
        </RouteErrorBoundary>
      </main>

      {/* Barra de control flotante (reemplaza el footer) */}
      <FloatingControlBar />

      {/* Dock móvil (barra inferior táctil con animación de resorte) */}
      {isMobile && (
        <motion.div
          className="fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-[#0F0A1A]/90 to-[#1a0a2e]/90 backdrop-blur-md border-t border-mint/20 md:hidden"
          initial={{ y: 100 }}
          animate={{ y: showMobileDock ? 0 : 100 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
        >
          <div className="flex items-center h-16 py-2 px-2 gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `
                  flex flex-col items-center justify-center shrink-0 w-16 h-14 rounded-xl
                  transition-all duration-300
                  ${isActive
                    ? 'text-rosa scale-110'
                    : 'text-gray-400 hover:text-lilac hover:scale-105'
                  }
                `}
              >
                <span className="text-xl">{item.icon}</span>
                <span className="text-[10px] mt-0.5 font-medium">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </motion.div>
      )}

      {/* Easter egg: Zero Two bailando */}
      {dancingPopup && <DancingZeroTwo onClose={closeDancingPopup} />}
    </div>

      {/* Overlay de modo concentración */}
      <FocusModeOverlay focusMode={focusMode} />

      {/* Galería de arte conceptual (tecla M 3 veces) */}
      <ArtGallery />

      {/* Asistente local Miha IA */}
      <MihaAIChat
        isOpen={aiChatOpen}
        onOpen={() => setAiChatOpen(true)}
        onClose={() => setAiChatOpen(false)}
      />
    </NotificationSystem>
  );
}
