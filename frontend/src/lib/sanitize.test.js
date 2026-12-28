// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { sanitizeHtml } from './sanitize';

describe('sanitizeHtml', () => {
  it('elimina scripts y handlers onerror (caso título de notificación)', () => {
    const out = sanitizeHtml('<img src=x onerror="alert(1)"><b>Hola</b>');
    expect(out).not.toContain('onerror');
    expect(out).not.toContain('<script');
    expect(out).toContain('<b>Hola</b>');
  });

  it('elimina javascript: en hrefs (caso texto traducido de terceros)', () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">click</a>');
    expect(out).not.toContain('javascript:');
  });

  it('conserva HTML inocuo de editores (Quill) y APIs de recetas', () => {
    const out = sanitizeHtml('<p>Hola <strong>Miha</strong></p><ul><li>1</li></ul>');
    expect(out).toContain('<strong>Miha</strong>');
    expect(out).toContain('<li>1</li>');
  });

  it('null/undefined/vacío → cadena vacía', () => {
    expect(sanitizeHtml(null)).toBe('');
    expect(sanitizeHtml(undefined)).toBe('');
    expect(sanitizeHtml('')).toBe('');
  });
});
