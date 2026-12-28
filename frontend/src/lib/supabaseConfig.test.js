import { describe, it, expect } from 'vitest';
import { evaluateSupabaseConfig } from './supabaseConfig';

const VALID_URL = 'https://abcdefghij.supabase.co';
const VALID_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.firma';

describe('evaluateSupabaseConfig', () => {
  it('configuración válida → hasValidConfig y sin issue', () => {
    const r = evaluateSupabaseConfig(VALID_URL, VALID_KEY);
    expect(r.hasValidConfig).toBe(true);
    expect(r.issue).toBeNull();
    expect(r.url).toBe(VALID_URL);
  });

  it('normaliza comillas, espacios y barra final al pegar en .env.local', () => {
    const r = evaluateSupabaseConfig(`  "${VALID_URL}/"  `, ` '${VALID_KEY}' `);
    expect(r.hasValidConfig).toBe(true);
    expect(r.url).toBe(VALID_URL);
    expect(r.anonKey).toBe(VALID_KEY);
  });

  it('URL placeholder del .env.example → inválida con motivo de URL', () => {
    const r = evaluateSupabaseConfig('https://tu-proyecto.supabase.co', VALID_KEY);
    expect(r.hasValidConfig).toBe(false);
    expect(r.issue).toMatch(/VITE_SUPABASE_URL/);
  });

  it('URL ausente, http o de otro host → inválida', () => {
    for (const bad of ['', undefined, 'http://abc.supabase.co', 'https://example.com']) {
      const r = evaluateSupabaseConfig(bad, VALID_KEY);
      expect(r.hasValidConfig).toBe(false);
      expect(r.issue).toMatch(/VITE_SUPABASE_URL/);
    }
  });

  it('placeholder disfrazado con sufijo y comentario en la línea → inválida', () => {
    const r = evaluateSupabaseConfig(VALID_URL, 'tu_supabase_anon_key_XYZ   # comentario');
    expect(r.hasValidConfig).toBe(false);
    expect(r.anonKey).toBe('tu_supabase_anon_key_XYZ');
    expect(r.issue).toMatch(/VITE_SUPABASE_ANON_KEY/);
  });

  it('clave ausente, corta o placeholder → inválida con motivo de clave', () => {
    for (const bad of ['', 'tu_supabase_anon_key', 'corta']) {
      const r = evaluateSupabaseConfig(VALID_URL, bad);
      expect(r.hasValidConfig).toBe(false);
      expect(r.issue).toMatch(/VITE_SUPABASE_ANON_KEY/);
    }
  });

  it('URL válida pero sin clave ya no crea un cliente roto en silencio', () => {
    // Antes: hasValidConfig solo miraba la URL y el banner se ocultaba aunque
    // la clave fuera el placeholder (todos los requests con 401 crípticos).
    const r = evaluateSupabaseConfig(VALID_URL, 'tu_supabase_anon_key');
    expect(r.hasValidConfig).toBe(false);
  });
});
