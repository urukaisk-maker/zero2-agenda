// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { useTheme } from './useTheme';

describe('useTheme (fuente única del tema)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.className = '';
  });

  afterEach(() => cleanup());

  it('por defecto usa agenda-miha, persiste y aplica la clase al body', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('agenda-miha');
    expect(localStorage.getItem('theme')).toBe('agenda-miha');
    expect(document.body.className).toBe('theme-agenda-miha');
  });

  it('respeta el tema guardado en localStorage', () => {
    localStorage.setItem('theme', 'dark');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('dark');
    expect(document.body.className).toBe('theme-dark');
  });

  it('toggleTheme cicla agenda-miha → strelizia → dark → agenda-miha', () => {
    const { result } = renderHook(() => useTheme());
    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe('strelizia');
    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe('dark');
    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe('agenda-miha');
    expect(localStorage.getItem('theme')).toBe('agenda-miha');
  });
});
