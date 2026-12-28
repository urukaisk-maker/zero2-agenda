// Evaluación pura de la configuración de Supabase (sin `import.meta.env`):
// permite testearla y reutilizarla fuera del arranque de Vite.
//
// Motivo habitual del banner "Modo demo: Supabase no configurado":
// VITE_SUPABASE_URL ausente, con el placeholder de .env.example
// (https://tu-proyecto.supabase.co), o pegada con comillas/espacios.
// Por eso se normaliza (trim + quitar comillas envolventes + barra final)
// antes de validar, y el motivo concreto se expone para mostrarlo en la UI.

const PLACEHOLDER_URLS = new Set([
  'https://your-project.supabase.co',
  'https://tu-proyecto.supabase.co',
]);

const PLACEHOLDER_KEYS = new Set([
  'tu_supabase_anon_key',
  'tu-anon-key-aqui',
  'YOUR_API_KEY',
]);

function cleanEnvValue(value) {
  return String(value ?? '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
}

export function evaluateSupabaseConfig(rawUrl, rawKey) {
  const url = cleanEnvValue(rawUrl).replace(/\/+$/, '');
  const anonKey = cleanEnvValue(rawKey);

  const urlLooksValid =
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && !PLACEHOLDER_URLS.has(url);

  const keyLooksValid =
    anonKey.length >= 20 && !PLACEHOLDER_KEYS.has(anonKey);

  let issue = null;
  if (!urlLooksValid) {
    issue =
      'VITE_SUPABASE_URL ausente o inválida en frontend/.env.local ' +
      '(debe ser https://<tu-ref>.supabase.co, sin comillas).';
  } else if (!keyLooksValid) {
    issue =
      'VITE_SUPABASE_ANON_KEY ausente o placeholder en frontend/.env.local ' +
      '(pega la anon key nueva de Supabase → Project Settings → API).';
  }

  return { url, anonKey, hasValidConfig: urlLooksValid && keyLooksValid, issue };
}
