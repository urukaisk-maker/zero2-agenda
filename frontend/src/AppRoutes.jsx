import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import AnimeAuthPage from './pages/AnimeAuthPage';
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

export default function AppRoutes() {
  return (
    <AppErrorBoundary>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          {/* Rutas de acceso, registro y portada anime */}
          <Route path="/login" element={<AnimeAuthPage />} />
          <Route path="/registro" element={<AnimeAuthPage initialRegister={true} />} />
          <Route path="/register" element={<AnimeAuthPage initialRegister={true} />} />
          <Route path="/portada" element={<AnimeAuthPage previewMode={true} />} />
          <Route path="/anime" element={<AnimeAuthPage previewMode={true} />} />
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
