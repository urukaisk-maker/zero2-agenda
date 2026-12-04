import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import Diario from './pages/Diario';
import Agenda from './pages/Agenda';
import Cocina from './pages/Cocina';
import Dashboard from './pages/Dashboard';
import Peluqueria from './pages/Peluqueria';
import Musica from './pages/Musica';
import Proyectos from './pages/Proyectos';
import Lookbook from './pages/Lookbook';
import SalonCaja from './pages/SalonCaja';
import ViajesDeseos from './pages/ViajesDeseos';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Error inesperado' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0f0f23] text-white p-6">
          <div className="max-w-md w-full bg-[#1a1a2e] border border-[#ff69b4]/50 rounded-2xl p-6 text-center">
            <h1 className="text-2xl font-bold text-[#ff69b4] mb-2">Agenda Miha</h1>
            <p className="text-sm text-gray-300 mb-4">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#7FEFBD] to-[#ff69b4] text-[#0F0A1A] font-bold text-sm"
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Componente para proteger rutas privadas
function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0f0f23] via-[#1a1a2e] to-[#16213e]">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#ff69b4] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-300">Cargando...</p>
        </div>
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
}

// Componente de Login con fondo de Zero Two
function Login({ initialRegister = false }) {
  const { user, loading: authLoading, login, loginWithGoogle, register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isRegister, setIsRegister] = React.useState(initialRegister);
  const [error, setError] = React.useState('');
  const [infoMessage, setInfoMessage] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    setIsRegister(initialRegister);
  }, [initialRegister]);

  if (!authLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    
    let result;
    if (isRegister) {
      result = await register(email, password);
    } else {
      result = await login(email, password);
    }
    
    if (!result.success) {
      setError(result.error || 'Error de autenticación');
    } else if (result.message) {
      setInfoMessage(result.message);
    } else {
      navigate('/dashboard', { replace: true });
    }
    
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    const result = await loginWithGoogle();
    if (!result.success) {
      setError(result.error || 'Error al iniciar sesión con Google');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Fondo con imagen de Zero Two */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: 'url(/assets/zero-two-bg.svg)',
          opacity: 0.3
        }}
      />
      
      {/* Overlay de color */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0f0f23]/90 via-[#1a1a2e]/90 to-[#16213e]/90" />
      
      {/* Partículas decorativas */}
      <div className="absolute inset-0">
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-[#ff69b4] rounded-full animate-pulse"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 2}s`
            }}
          />
        ))}
      </div>

      {/* Card de login */}
      <div className="relative z-10 bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-md border-2 border-[#ff69b4]/50 rounded-2xl p-8 w-full max-w-md shadow-[0_0_30px_rgba(255,105,180,0.3)]">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#ff69b4] to-[#da70d6] drop-shadow-[0_0_10px_rgba(255,105,180,0.7)]">
            Agenda Miha
          </h1>
          <p className="text-xs text-[#7FEFBD] mt-1">
            Para Miha Casimiro Marín 💖
          </p>
          <p className="text-gray-300 mt-2">
            {isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
          </p>
        </div>
        
        {error && (
          <div className="bg-red-500/20 border border-red-500 text-red-300 px-4 py-2 rounded-lg mb-4">
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="bg-emerald-500/20 border border-emerald-500 text-emerald-200 px-4 py-2 rounded-lg mb-4">
            {infoMessage}
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-300 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 bg-[#0f0f23] border border-[#8a2be2] rounded-lg text-white focus:outline-none focus:border-[#ff69b4] transition-colors"
              required
              placeholder="tu@email.com"
            />
          </div>
          
          <div>
            <label className="block text-sm text-gray-300 mb-1">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 bg-[#0f0f23] border border-[#8a2be2] rounded-lg text-white focus:outline-none focus:border-[#ff69b4] transition-colors"
              required
              placeholder="••••••••"
            />
          </div>
          
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-[#ff69b4] to-[#da70d6] text-white rounded-lg font-bold hover:shadow-[0_0_15px_rgba(255,105,180,0.5)] transition-all disabled:opacity-50"
          >
            {loading ? 'Cargando...' : (isRegister ? 'Registrarse' : 'Iniciar sesión')}
          </button>
        </form>
        
        {/* Botón de Google */}
        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full mt-4 py-3 bg-[#0f0f23] border border-[#8a2be2] text-white rounded-lg font-medium hover:bg-[#1a1a2e] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M22.56 12.24c0-.77-.07-1.53-.2-2.27H12v4.51h5.92c-.26 1.37-1.04 2.53-2.21 3.32v2.76h3.57c2.08-1.92 3.28-4.74 3.28-8.32z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.21 1.06-3.51 1.06-2.68 0-4.94-1.81-5.74-4.23H2.75v2.66C4.5 20.53 7.72 23 12 23z" fill="#34A853"/>
            <path d="M5.84 15.2C5.02 14.43 4.5 13.37 4.5 12.24c0-1.13.52-2.19 1.34-2.96L8.17 6.88C7.44 8.23 7 9.73 7 11.24c0 1.51.44 2.91 1.2 4.07l-2.36 1.87z" fill="#FBBC05"/>
            <path d="M12 5.25c1.32 0 2.54.47 3.48 1.24l2.54-2.54C16.94 2.42 14.67 1 12 1 7.72 1 4.5 3.47 4.5 7.75v2.66l3.57 2.76C8.56 9.13 10.82 7.25 12 7.25z" fill="#EA4335"/>
          </svg>
          Continuar con Google
        </button>
        
        {/* Toggle login/register */}
        <div className="text-center mt-4">
          <button
            onClick={() => setIsRegister(!isRegister)}
            className="text-[#ff69b4] hover:text-[#da70d6] text-sm transition-colors"
          >
            {isRegister ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AppRoutes() {
  return (
    <AppErrorBoundary>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          {/* Rutas de acceso y registro */}
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Login initialRegister={true} />} />
          <Route path="/register" element={<Login initialRegister={true} />} />
          <Route path="/inicio" element={<Navigate to="/dashboard" replace />} />
          
          {/* Rutas protegidas con Layout */}
          <Route path="/" element={
            <PrivateRoute>
              <Layout />
            </PrivateRoute>
          }>
            <Route index element={<Dashboard />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="diario" element={<Diario />} />
            <Route path="agenda" element={<Agenda />} />
            <Route path="cocina" element={<Cocina />} />
            <Route path="peluqueria" element={<Peluqueria />} />
            <Route path="musica" element={<Musica />} />
          <Route path="proyectos" element={<Proyectos />} />
          <Route path="lookbook" element={<Lookbook />} />
          <Route path="salon" element={<SalonCaja />} />
          <Route path="viajes" element={<ViajesDeseos />} />
        </Route>
          
          {/* Redirección por defecto */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
