import { describe, it, expect } from 'vitest';
import {
  QUICK_PRODUCT_QUERIES,
  QUICK_WIKI_TOPICS,
  TONE_LEVELS,
  NEUTRALIZATION_GUIDE,
  OXIDANT_GUIDE,
  analyzeIngredients,
} from './peluqueriaData';

describe('peluqueriaData (constantes extraídas de la página)', () => {
  it('TONE_LEVELS cubre los niveles 1..10 en orden', () => {
    expect(TONE_LEVELS.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(TONE_LEVELS[9].name).toContain('platino');
  });

  it('NEUTRALIZATION_GUIDE tiene guía para amarillo, naranja, rojo y verde', () => {
    expect(Object.keys(NEUTRALIZATION_GUIDE).sort()).toEqual(['amarillo', 'naranja', 'rojo', 'verde']);
    for (const entry of Object.values(NEUTRALIZATION_GUIDE)) {
      expect(entry.neutralizer).toBeTruthy();
      expect(entry.tip).toBeTruthy();
    }
  });

  it('OXIDANT_GUIDE cubre 10/20/30/40 vol', () => {
    expect(OXIDANT_GUIDE.map((o) => o.vol)).toEqual([
      '10 Vol (3%)',
      '20 Vol (6%)',
      '30 Vol (9%)',
      '40 Vol (12%)',
    ]);
  });

  it('consultas rápidas y temas wiki no están vacíos', () => {
    expect(QUICK_PRODUCT_QUERIES.length).toBeGreaterThan(0);
    expect(QUICK_WIKI_TOPICS).toContain('Colorimetría');
  });
});

describe('analyzeIngredients (INCI)', () => {
  it('detecta proteína/keratina, pantenol y aceites', () => {
    const badges = analyzeIngredients('Hydrolyzed Keratin, Panthenol, Argania Spinosa Oil');
    const labels = badges.map((b) => b.label);
    expect(labels).toContain('Proteína / Keratina');
    expect(labels).toContain('Pantenol (B5)');
    expect(labels).toContain('Aceites nutritivos');
  });

  it('marca los sulfatos cuando aparecen (y no el positivo)', () => {
    const labels = analyzeIngredients('Aqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine')
      .map((b) => b.label);
    expect(labels).toContain('Contiene sulfatos (SLS/SLES)');
    expect(labels).not.toContain('Sin SLS/SLES detectados');
  });

  it('sin sulfatos y texto largo → badge positivo; siliconas aparte', () => {
    const badges = analyzeIngredients(
      'Aqua, Glycerin, Dimethicone, Tocopherol, Parfum, Citric Acid, Phenoxyethanol'
    );
    const labels = badges.map((b) => b.label);
    expect(labels).toContain('Sin SLS/SLES detectados');
    expect(labels).toContain('Siliconas protectoras');
  });

  it('texto muy corto sin nada reconocible → sin badges', () => {
    expect(analyzeIngredients('aqua')).toEqual([]);
    expect(analyzeIngredients()).toEqual([]);
  });
});
