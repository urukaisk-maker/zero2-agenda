import { describe, it, expect } from 'vitest';
import { WASHI_COLORS, STICKY_COLORS, SAMPLE_EVENTS } from './agendaData';

describe('agendaData (constantes extraídas de la página)', () => {
  it('washi y post-it cubren las mismas categorías', () => {
    expect(Object.keys(WASHI_COLORS).sort()).toEqual(Object.keys(STICKY_COLORS).sort());
    expect(Object.keys(WASHI_COLORS)).toContain('trabajo');
    expect(Object.keys(WASHI_COLORS)).toContain('salud');
  });

  it('los eventos de ejemplo tienen horas y fecha de hoy (YYYY-MM-DD)', () => {
    const today = new Date().toISOString().split('T')[0];
    expect(SAMPLE_EVENTS.length).toBeGreaterThan(0);
    for (const ev of SAMPLE_EVENTS) {
      expect(ev.date).toBe(today);
      expect(ev.start_time).toMatch(/^\d{2}:\d{2}$/);
      expect(ev.end_time).toMatch(/^\d{2}:\d{2}$/);
      expect(ev.category).toBeTruthy();
    }
  });
});
