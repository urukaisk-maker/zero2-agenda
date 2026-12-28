// Datos y lógica pura de la página de Peluquería, extraídos del componente
// (Tarea 5.1) para poder testearlos sin montar la página completa.

export const QUICK_PRODUCT_QUERIES = [
  { label: 'Champú', query: 'champu cabello' },
  { label: 'Mascarilla', query: 'mascarilla capilar' },
  { label: 'Keratina', query: 'keratina' },
  { label: 'Tinte', query: 'tinte cabello' },
  { label: 'Aceite de Argán', query: 'aceite argan cabello' },
  { label: 'Acondicionador', query: 'acondicionador' },
  { label: 'Protector Térmico', query: 'protector termico cabello' },
];

export const QUICK_WIKI_TOPICS = [
  'Colorimetría',
  'Balayage',
  'Queratina',
  'Decoloración',
  'Tricología',
  'Tinte',
  'Cabello',
  'Alisado',
];

export const TONE_LEVELS = [
  { level: 1, name: 'Negro', undertone: 'Rojo intenso' },
  { level: 2, name: 'Moreno', undertone: 'Rojo' },
  { level: 3, name: 'Castaño oscuro', undertone: 'Rojo' },
  { level: 4, name: 'Castaño medio', undertone: 'Rojo - Naranja' },
  { level: 5, name: 'Castaño claro', undertone: 'Naranja - Rojo' },
  { level: 6, name: 'Rubio oscuro', undertone: 'Naranja' },
  { level: 7, name: 'Rubio medio', undertone: 'Naranja - Amarillo' },
  { level: 8, name: 'Rubio claro', undertone: 'Amarillo' },
  { level: 9, name: 'Rubio muy claro', undertone: 'Amarillo pálido' },
  { level: 10, name: 'Rubio platino', undertone: 'Amarillo muy pálido' },
];

export const NEUTRALIZATION_GUIDE = {
  amarillo: {
    label: 'Amarillo / Dorado (.3)',
    color: 'bg-yellow-400',
    neutralizer: 'Violeta / Iridiscente (.2)',
    tip: 'Usa matiz .2 (ej. 9.2 o 10.21) con 10 vol sobre cabello húmedo de 5 a 15 min controlando visualmente.',
  },
  naranja: {
    label: 'Naranja / Cobrizo (.4)',
    color: 'bg-orange-400',
    neutralizer: 'Azul / Ceniza (.1)',
    tip: 'Neutraliza con base ceniza .1 (ej. 7.1 u 8.1). Ideal para alturas 6-7 con fondo cálido.',
  },
  rojo: {
    label: 'Rojo / Caoba (.6)',
    color: 'bg-red-500',
    neutralizer: 'Verde / Mate (.7)',
    tip: 'Matiza con reflejo verde/mate .7 o mezcla corrector verde en fórmulas de castaños.',
  },
  verde: {
    label: 'Verdoso / Mate (.7)',
    color: 'bg-emerald-400',
    neutralizer: 'Rojo / Caoba (.6 o .5)',
    tip: 'Aplica una pre-pigmentación o matiz cálido suave (.35 / .6) para devolver calidez natural.',
  },
};

export const OXIDANT_GUIDE = [
  { vol: '10 Vol (3%)', use: 'Matizar, oscurecer, baño de color o tono sobre tono', time: '15 - 25 min' },
  { vol: '20 Vol (6%)', use: 'Cobertura de canas (100%) y aclarar 1 a 2 tonos', time: '30 - 35 min' },
  { vol: '30 Vol (9%)', use: 'Aclarar de 2 a 3 tonos en bases naturales', time: '35 - 40 min' },
  { vol: '40 Vol (12%)', use: 'Superaclarantes (3 a 4 tonos). Evitar en cuero cabelludo sensible', time: '40 - 45 min' },
];

export function analyzeIngredients(text = '') {
  const lower = text.toLowerCase();
  const badges = [];
  if (lower.includes('keratin') || lower.includes('hydrolyzed')) {
    badges.push({ label: 'Proteína / Keratina', tone: 'bg-mint/20 text-mint border-mint/40' });
  }
  if (lower.includes('panthenol')) {
    badges.push({ label: 'Pantenol (B5)', tone: 'bg-mint/20 text-mint border-mint/40' });
  }
  if (lower.includes('argania') || lower.includes('cocos') || lower.includes('oil')) {
    badges.push({ label: 'Aceites nutritivos', tone: 'bg-lilac/20 text-lilac border-lilac/40' });
  }
  if (lower.includes('sodium laureth sulfate') || lower.includes('sodium lauryl sulfate')) {
    badges.push({ label: 'Contiene sulfatos (SLS/SLES)', tone: 'bg-amber-500/20 text-amber-300 border-amber-400/40' });
  } else if (lower.length > 20) {
    badges.push({ label: 'Sin SLS/SLES detectados', tone: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' });
  }
  if (lower.includes('dimethicone') || lower.includes('cyclopentasiloxane')) {
    badges.push({ label: 'Siliconas protectoras', tone: 'bg-rosa/20 text-rosa border-rosa/40' });
  }
  return badges;
}
