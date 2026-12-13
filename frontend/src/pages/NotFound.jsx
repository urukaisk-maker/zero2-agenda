import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

// Página 404: se muestra dentro del Layout para rutas desconocidas
export default function NotFound() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <p className="text-7xl font-black tracking-tight text-white/10 select-none">404</p>
        <h1 className="text-xl font-bold text-white mt-2">Página no encontrada</h1>
        <p className="text-sm text-gray-500 mt-2 break-all">
          No existe nada en <span className="text-mint font-mono">{location.pathname}</span>
        </p>
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={() => navigate('/dashboard')}
            className="px-5 py-2.5 rounded-xl bg-mint text-[#0d0d12] text-sm font-bold hover:bg-mint/90 transition-colors"
          >
            🏠 Volver al inicio
          </button>
          <button
            onClick={() => navigate(-1)}
            className="px-5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-gray-300 text-sm font-medium hover:bg-white/[0.09] transition-colors"
          >
            ← Atrás
          </button>
        </div>
      </div>
    </div>
  );
}
