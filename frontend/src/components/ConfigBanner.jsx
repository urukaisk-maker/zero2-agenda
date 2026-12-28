import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabaseConfigIssue } from '../lib/supabase';

// Aviso persistente cuando Supabase no está configurado:
// - modo demo (dev o VITE_DEMO_MODE): datos solo en este navegador
// - producción sin configurar: imposible iniciar sesión de verdad
export default function ConfigBanner() {
  const { isSupabaseAvailable, isDemoMode, resetDemoData } = useAuth();
  if (isSupabaseAvailable) return null;

  const demo = isDemoMode;
  return (
    <div
      role="status"
      className={`mx-4 mt-3 mb-1 px-4 py-2.5 rounded-xl border text-xs sm:text-sm leading-snug select-text ${
        demo
          ? 'bg-amber-500/15 border-amber-400/60 text-amber-100'
          : 'bg-red-500/15 border-red-400/70 text-red-100'
      }`}
    >
      {demo ? (
        <>
          ⚠️ <strong>Modo demo:</strong> Supabase no configurado. Tus datos se
          guardan solo en este navegador (localStorage), no en la nube.{' '}
          <button
            type="button"
            onClick={() => resetDemoData?.()}
            className="underline font-semibold hover:text-white"
          >
            Reiniciar datos demo
          </button>
        </>
      ) : (
        <>
          ❌ <strong>Supabase no configurado.</strong> Define{' '}
          <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>{' '}
          y recompila la app para poder iniciar sesión.
        </>
      )}
      {supabaseConfigIssue && (
        <span className="block mt-1 opacity-90">
          Detalle: {supabaseConfigIssue} Tras corregirlo, reinicia el servidor
          de desarrollo (Ctrl+C y <code>npm run dev</code>).
        </span>
      )}
    </div>
  );
}
