import { createClient } from '@supabase/supabase-js';
import { evaluateSupabaseConfig } from './supabaseConfig';
import logger from './logger';

// Configuración de Supabase
// Si no tienes Supabase configurado, la app usará datos mock/localStorage.
// La evaluación normaliza comillas/espacios/barra final al pegar los valores
// en .env.local y exige URL y clave no-placeholder (ver supabaseConfig.js).
const { url: supabaseUrl, anonKey: supabaseAnonKey, hasValidConfig, issue: supabaseConfigIssue } =
  evaluateSupabaseConfig(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

export { supabaseConfigIssue };

if (!hasValidConfig && import.meta.env.DEV) {
  logger.warn(
    `[Agenda Miha] Supabase no configurado: ${supabaseConfigIssue} ` +
      'Tras editar frontend/.env.local hay que reiniciar Vite (Ctrl+C y npm run dev).'
  );
}

export const supabase = hasValidConfig 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Indicador de si Supabase está disponible
export const isSupabaseAvailable = hasValidConfig;

// Sin Supabase configurado solo se permite el modo demo (mock/localStorage) en
// desarrollo, o en producción si se activa explícitamente con VITE_DEMO_MODE=true.
// Así, olvidar las variables de entorno en producción NO crea usuarios falsos.
export const isDemoMode = !hasValidConfig &&
  (!import.meta.env.PROD || import.meta.env.VITE_DEMO_MODE === 'true');

export const SUPABASE_MISSING_MSG =
  'Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY y recompila' +
  (import.meta.env.PROD ? ' (o activa VITE_DEMO_MODE=true para modo demo).' : '.');
