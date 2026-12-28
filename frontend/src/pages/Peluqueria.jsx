import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { sanitizeHtml } from '../lib/sanitize';
import MihaPet, { useMiha } from '../components/MihaPet';
import { openMihaAIWithPrompt } from '../lib/aiClient';
import logger from '../lib/logger';

const QUICK_PRODUCT_QUERIES = [
  { label: 'Champú', query: 'champu cabello' },
  { label: 'Mascarilla', query: 'mascarilla capilar' },
  { label: 'Keratina', query: 'keratina' },
  { label: 'Tinte', query: 'tinte cabello' },
  { label: 'Aceite de Argán', query: 'aceite argan cabello' },
  { label: 'Acondicionador', query: 'acondicionador' },
  { label: 'Protector Térmico', query: 'protector termico cabello' },
];

const QUICK_WIKI_TOPICS = [
  'Colorimetría',
  'Balayage',
  'Queratina',
  'Decoloración',
  'Tricología',
  'Tinte',
  'Cabello',
  'Alisado',
];

const TONE_LEVELS = [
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

const NEUTRALIZATION_GUIDE = {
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

const OXIDANT_GUIDE = [
  { vol: '10 Vol (3%)', use: 'Matizar, oscurecer, baño de color o tono sobre tono', time: '15 - 25 min' },
  { vol: '20 Vol (6%)', use: 'Cobertura de canas (100%) y aclarar 1 a 2 tonos', time: '30 - 35 min' },
  { vol: '30 Vol (9%)', use: 'Aclarar de 2 a 3 tonos en bases naturales', time: '35 - 40 min' },
  { vol: '40 Vol (12%)', use: 'Superaclarantes (3 a 4 tonos). Evitar en cuero cabelludo sensible', time: '40 - 45 min' },
];

function analyzeIngredients(text = '') {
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

export default function Peluqueria() {
  const { user } = useAuth();
  const miha = useMiha();
  const [activeTab, setActiveTab] = useState('products'); // 'products' | 'encyclopedia' | 'colorimetry'

  // Estado Open Beauty Facts
  const [productQuery, setProductQuery] = useState('mascarilla capilar');
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productError, setProductError] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Estado Wikipedia ES
  const [wikiQuery, setWikiQuery] = useState('Colorimetría');
  const [wikiResults, setWikiResults] = useState([]);
  const [wikiSummary, setWikiSummary] = useState(null);
  const [loadingWiki, setLoadingWiki] = useState(false);
  const [wikiError, setWikiError] = useState('');

  // Estado Colorimetría
  const [selectedTone, setSelectedTone] = useState(7);
  const [unwantedTone, setUnwantedTone] = useState('amarillo');
  const [selectedOxidant, setSelectedOxidant] = useState(1);

  // Estado Calculadora de Mezclas
  const [dyeGrams, setDyeGrams] = useState(60);
  const [mixRatio, setMixRatio] = useState(1.5);
  const [mixVol, setMixVol] = useState('20 Vol');
  const [mixToneLabel, setMixToneLabel] = useState('7.1 + 7.2');

  // Estado Temporizadores de Salón
  const [timers, setTimers] = useState([]);
  const [timerLabel, setTimerLabel] = useState('');
  const [timerMinutes, setTimerMinutes] = useState(35);

  const playTimerChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.48);
      });
    } catch {
      // Sin audio disponible
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setTimers((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (!t.running || t.remainingSec <= 0) return t;
          changed = true;
          const remaining = t.remainingSec - 1;
          if (remaining === 0) {
            playTimerChime();
            miha.setExcited(`⏰ ¡Tiempo cumplido: ${t.label}!`);
            return { ...t, remainingSec: 0, running: false, finished: true };
          }
          return { ...t, remainingSec: remaining };
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const addTimer = (mins = timerMinutes, customName = timerLabel) => {
    const cleanMins = Math.max(1, Math.min(180, Number(mins) || 15));
    const label = customName.trim() || `Servicio ${timers.length + 1} (${cleanMins} min)`;
    setTimers((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        totalSec: cleanMins * 60,
        remainingSec: cleanMins * 60,
        running: true,
        finished: false,
      },
      ...prev,
    ]);
    setTimerLabel('');
    miha.setHappy(`⏱️ Temporizador "${label}" iniciado`);
  };

  const toggleTimerRunning = (id) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, running: !t.running, finished: false } : t
      )
    );
  };

  const resetTimer = (id) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, remainingSec: t.totalSec, running: false, finished: false }
          : t
      )
    );
  };

  const removeTimer = (id) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const oxidantGrams = Math.round((Number(dyeGrams) || 0) * Number(mixRatio) * 10) / 10;
  const totalMixGrams = Math.round(((Number(dyeGrams) || 0) + oxidantGrams) * 10) / 10;

  // Estado Fichas de Clientas
  const storageKey = `miha_salon_clients_${user?.id || 'default'}`;
  const [clients, setClients] = useState([]);
  const [clientFilter, setClientFilter] = useState('');
  const [newClient, setNewClient] = useState({
    name: '',
    service: 'Color + Matiz',
    formula: '',
    oxidant: '20 Vol · 35 min',
    porosity: 'Media',
    notes: '',
  });

  useEffect(() => {
    let active = true;
    const loadClients = async () => {
      let localList = [];
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) localList = JSON.parse(saved);
      } catch {
        localList = [];
      }

      if (supabase && user) {
        const { data, error } = await supabase
          .from('salon_clients')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && active) {
          if (data && data.length > 0) {
            const normalized = data.map((row) => ({
              id: row.id,
              name: row.name,
              service: row.service,
              formula: row.formula,
              oxidant: row.oxidant,
              porosity: row.porosity,
              date: row.visit_date || format(new Date(row.created_at), 'dd/MM/yyyy', { locale: es }),
              notes: row.notes || '',
            }));
            setClients(normalized);
            localStorage.setItem(storageKey, JSON.stringify(normalized));
            return;
          } else if (localList.length > 0) {
            // Migrar fichas locales previas a Supabase automáticamente
            const rowsToInsert = localList.map((c) => ({
              user_id: user.id,
              name: c.name,
              service: c.service || 'Color + Matiz',
              formula: c.formula,
              oxidant: c.oxidant || '20 Vol · 35 min',
              porosity: c.porosity || 'Media',
              visit_date: c.date || format(new Date(), 'dd/MM/yyyy', { locale: es }),
              notes: c.notes || '',
            }));
            const { data: inserted } = await supabase
              .from('salon_clients')
              .insert(rowsToInsert)
              .select();
            if (inserted && active) {
              const normalized = inserted.map((row) => ({
                id: row.id,
                name: row.name,
                service: row.service,
                formula: row.formula,
                oxidant: row.oxidant,
                porosity: row.porosity,
                date: row.visit_date,
                notes: row.notes || '',
              }));
              setClients(normalized);
              localStorage.setItem(storageKey, JSON.stringify(normalized));
              return;
            }
          }
        }
      }

      if (active) setClients(localList);
    };

    loadClients();
    return () => {
      active = false;
    };
  }, [storageKey, user]);

  useEffect(() => {
    searchProducts('mascarilla capilar');
    searchWikipedia('Colorimetría');
  }, []);

  // 1. Consulta gratuita Open Beauty Facts
  const searchProducts = async (customQuery) => {
    const q = (customQuery ?? productQuery).trim();
    if (!q) return;
    if (customQuery !== undefined) setProductQuery(customQuery);
    setLoadingProducts(true);
    setProductError('');
    miha.setHappy(`Consultando productos para "${q}" ✨`);

    try {
      const url = `https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=12`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Error consultando Open Beauty Facts');
      const data = await res.json();
      const valid = (data.products || []).filter(
        (p) => p.product_name || p.product_name_es || p.brands
      );
      setProducts(valid);
      if (valid.length === 0) {
        setProductError('No se encontraron productos con ese término. Prueba con otro nombre o marca.');
      }
    } catch (err) {
      logger.error(err);
      setProductError('No se pudo conectar ahora mismo con Open Beauty Facts.');
    } finally {
      setLoadingProducts(false);
    }
  };

  // 2. Consulta gratuita Wikipedia ES
  const loadWikiSummary = async (title) => {
    try {
      const res = await fetch(
        `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
      );
      if (res.ok) {
        const summary = await res.json();
        setWikiSummary(summary);
      }
    } catch (err) {
      logger.error('Error cargando resumen de Wikipedia:', err);
    }
  };

  const searchWikipedia = async (customTopic) => {
    const q = (customTopic ?? wikiQuery).trim();
    if (!q) return;
    if (customTopic !== undefined) setWikiQuery(customTopic);
    setLoadingWiki(true);
    setWikiError('');

    try {
      const url = `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&origin=*&srlimit=8`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Error consultando Wikipedia');
      const data = await res.json();
      const hits = data?.query?.search || [];
      setWikiResults(hits);
      if (hits.length > 0) {
        await loadWikiSummary(hits[0].title);
      } else {
        setWikiSummary(null);
        setWikiError('No se encontraron artículos técnicos para esa búsqueda.');
      }
    } catch (err) {
      logger.error(err);
      setWikiError('No se pudo consultar la enciclopedia en este momento.');
    } finally {
      setLoadingWiki(false);
    }
  };

  // 3. Guardar ficha de clienta (sincronizada con Supabase + respaldo local)
  const saveClientRecord = async (e) => {
    e.preventDefault();
    if (!newClient.name.trim() || !newClient.formula.trim()) return;
    const visitDate = format(new Date(), 'dd/MM/yyyy', { locale: es });
    let entry = {
      id: `local-${Date.now()}`,
      ...newClient,
      date: visitDate,
    };

    let cloudError = null;
    if (supabase && user) {
      const { data, error } = await supabase
        .from('salon_clients')
        .insert({
          user_id: user.id,
          name: newClient.name.trim(),
          service: newClient.service,
          formula: newClient.formula.trim(),
          oxidant: newClient.oxidant,
          porosity: newClient.porosity,
          visit_date: visitDate,
          notes: newClient.notes.trim(),
        })
        .select()
        .single();

      if (error) {
        cloudError = error;
      } else if (data) {
        entry = {
          id: data.id,
          name: data.name,
          service: data.service,
          formula: data.formula,
          oxidant: data.oxidant,
          porosity: data.porosity,
          date: data.visit_date || visitDate,
          notes: data.notes || '',
        };
      }
    }

    const updated = [entry, ...clients];
    setClients(updated);
    localStorage.setItem(storageKey, JSON.stringify(updated));
    setNewClient({
      name: '',
      service: 'Color + Matiz',
      formula: '',
      oxidant: '20 Vol · 35 min',
      porosity: 'Media',
      notes: '',
    });
    if (cloudError) {
      // La ficha queda en este navegador (no se pierde), pero no es un éxito
      // completo: hay que avisar de que la nube no la tiene.
      logger.error('Error guardando ficha en Supabase (guardada solo en local):', cloudError);
      miha.setConcerned(`⚠️ Ficha de ${entry.name} guardada solo en este navegador, no en la nube. Revisa tu conexión y vuelve a guardarla para sincronizarla.`);
    } else {
      miha.setHappy(`¡Ficha de ${entry.name} guardada en tu salón! ✂️💖`);
    }
  };

  const deleteClientRecord = async (id) => {
    const prevClients = clients;
    const updated = clients.filter((c) => c.id !== id);
    setClients(updated);
    localStorage.setItem(storageKey, JSON.stringify(updated));
    if (supabase && user && !String(id).startsWith('local-')) {
      const { error } = await supabase.from('salon_clients').delete().eq('id', id);
      if (error) {
        logger.error('Error borrando ficha:', error);
        setClients(prevClients);
        localStorage.setItem(storageKey, JSON.stringify(prevClients));
        miha.setConcerned('❌ No se pudo borrar la ficha en la nube; se ha restaurado. Inténtalo de nuevo.');
      }
    }
  };

  const filteredClients = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(clientFilter.toLowerCase()) ||
      c.formula.toLowerCase().includes(clientFilter.toLowerCase()) ||
      c.service.toLowerCase().includes(clientFilter.toLowerCase())
  );

  const toneInfo = TONE_LEVELS.find((t) => t.level === selectedTone) || TONE_LEVELS[6];
  const neutralInfo = NEUTRALIZATION_GUIDE[unwantedTone];

  return (
    <div className="max-w-6xl mx-auto p-4 pb-24">
      {/* Cabecera dedicada a Miha Casimiro Marín */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-6 bg-gradient-to-r from-[#1a1a2e]/85 via-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-rosa/40 rounded-2xl p-6">
        <div className="text-center md:text-left">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-rosa/20 text-rosa border border-rosa/40 mb-2">
            ✂️ Espacio Profesional · Miha Casimiro Marín
          </span>
          <h1 className="text-3xl md:text-4xl font-bold title-miha">
            Estudio de Peluquería Miha
          </h1>
          <p className="text-gray-300 text-sm mt-1">
            Consulta gratuita de productos e ingredientes INCI, guía técnica capilar, colorimetría y fórmulas de clientas.
          </p>
          <button
            onClick={() =>
              openMihaAIWithPrompt(
                `Soy Miha, peluquera profesional. Estoy viendo el tono base ${toneInfo.level} (${toneInfo.name}) y necesito neutralizar un reflejo ${unwantedTone}. ¿Qué mezcla y matiz recomiendas?`
              )
            }
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-mint/20 to-rosa/20 border border-rosa/40 text-xs font-semibold text-white hover:border-mint transition-all"
          >
            <span>✨</span> Consultar colorimetría con Miha IA
          </button>
        </div>
        <div className="shrink-0">
          <MihaPet mood={miha.mood} showMessage={true} customMessage={miha.message} />
        </div>
      </div>

      {/* Pestañas principales */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={() => setActiveTab('products')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'products'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30 hover:border-mint/50'
          }`}
        >
          🧴 Productos & INCI (Open Beauty Facts)
        </button>
        <button
          onClick={() => setActiveTab('encyclopedia')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'encyclopedia'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30 hover:border-mint/50'
          }`}
        >
          📖 Enciclopedia Capilar (Wikipedia ES)
        </button>
        <button
          onClick={() => setActiveTab('colorimetry')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'colorimetry'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30 hover:border-mint/50'
          }`}
        >
          🎨 Colorimetría & Clientas ({clients.length})
        </button>
        <button
          onClick={() => setActiveTab('tools')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'tools'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30 hover:border-mint/50'
          }`}
        >
          ⏱️ Temporizador & Mezclas {timers.some((t) => t.running) ? '●' : ''}
        </button>
      </div>

      {/* Cinta de temporizadores activos visible desde cualquier pestaña */}
      {timers.length > 0 && activeTab !== 'tools' && (
        <div className="mb-6 flex flex-wrap items-center gap-2 p-3 rounded-xl bg-[#1a1a2e]/90 border border-mint/40">
          <span className="text-xs font-bold text-mint mr-1">⏱️ En curso:</span>
          {timers.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab('tools')}
              className={`text-xs px-3 py-1 rounded-full border font-semibold ${
                t.finished
                  ? 'bg-rosa/25 border-rosa text-rosa animate-pulse'
                  : t.running
                  ? 'bg-mint/15 border-mint/50 text-mint'
                  : 'bg-[#0F0A1A] border-white/20 text-gray-300'
              }`}
            >
              {t.label} · {formatTimer(t.remainingSec)}
            </button>
          ))}
        </div>
      )}

      {/* TAB 1: OPEN BEAUTY FACTS */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="bg-[#1a1a2e]/80 border border-mint/30 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-mint mb-3">
              🔍 Buscador gratuito de cosmética capilar e INCI
            </h2>
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchProducts()}
                placeholder="Ej. champú keratina, mascarilla hidratante, Olaplex, Garnier..."
                className="!mb-0 flex-1 px-4 py-3 rounded-xl bg-[#0F0A1A] border border-lilac/40 text-white"
              />
              <button
                onClick={() => searchProducts()}
                disabled={loadingProducts}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold hover:opacity-95 transition-all disabled:opacity-50"
              >
                {loadingProducts ? 'Buscando...' : 'Consultar API'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_PRODUCT_QUERIES.map((item) => (
                <button
                  key={item.query}
                  onClick={() => searchProducts(item.query)}
                  className="px-3 py-1.5 rounded-full text-xs bg-[#0F0A1A]/80 border border-lilac/30 text-gray-200 hover:border-rosa hover:text-rosa transition-all"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {productError && (
            <div className="bg-amber-500/15 border border-amber-400/40 text-amber-200 px-4 py-3 rounded-xl text-sm">
              {productError}
            </div>
          )}

          {loadingProducts ? (
            <div className="text-center py-12 text-gray-300">
              <div className="w-10 h-10 border-4 border-rosa border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              Consultando base de datos Open Beauty Facts...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((product, idx) => {
                const name = product.product_name_es || product.product_name || 'Producto capilar';
                const ingredients = product.ingredients_text_es || product.ingredients_text || '';
                const badges = analyzeIngredients(ingredients);

                return (
                  <motion.div
                    key={product.code || idx}
                    whileHover={{ y: -4 }}
                    onClick={() => setSelectedProduct(product)}
                    className="bg-[#1a1a2e]/80 border border-lilac/30 hover:border-rosa/60 rounded-2xl p-4 cursor-pointer transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex gap-3 items-start mb-3">
                        {product.image_front_small_url || product.image_url ? (
                          <img
                            src={product.image_front_small_url || product.image_url}
                            alt={name}
                            className="w-16 h-16 object-cover rounded-xl bg-white/10 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-lilac/30 to-rosa/30 flex items-center justify-center text-2xl shrink-0">
                            🧴
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs text-mint font-semibold truncate">
                            {product.brands || 'Marca profesional'}
                          </p>
                          <h3 className="text-base font-bold text-white line-clamp-2 leading-snug">
                            {name}
                          </h3>
                          {product.quantity && (
                            <p className="text-xs text-gray-400 mt-0.5">{product.quantity}</p>
                          )}
                        </div>
                      </div>

                      {badges.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {badges.slice(0, 3).map((b, i) => (
                            <span
                              key={i}
                              className={`text-[11px] px-2 py-0.5 rounded-full border ${b.tone}`}
                            >
                              {b.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="text-xs text-rosa font-medium flex items-center justify-between pt-2 border-t border-white/10">
                      <span>{ingredients ? 'Ver INCI completo' : 'Ver ficha'}</span>
                      <span>→</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ENCICLOPEDIA WIKIPEDIA ES */}
      {activeTab === 'encyclopedia' && (
        <div className="space-y-6">
          <div className="bg-[#1a1a2e]/80 border border-lilac/30 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-lilac mb-3">
              📖 Consulta técnica de peluquería y tricología (Wikipedia ES)
            </h2>
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="text"
                value={wikiQuery}
                onChange={(e) => setWikiQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchWikipedia()}
                placeholder="Ej. Colorimetría, Balayage, Queratina, Decoloración..."
                className="!mb-0 flex-1 px-4 py-3 rounded-xl bg-[#0F0A1A] border border-lilac/40 text-white"
              />
              <button
                onClick={() => searchWikipedia()}
                disabled={loadingWiki}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-lilac to-rosa text-[#0F0A1A] font-bold hover:opacity-95 transition-all disabled:opacity-50"
              >
                {loadingWiki ? 'Consultando...' : 'Buscar'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_WIKI_TOPICS.map((topic) => (
                <button
                  key={topic}
                  onClick={() => searchWikipedia(topic)}
                  className="px-3 py-1.5 rounded-full text-xs bg-[#0F0A1A]/80 border border-mint/30 text-gray-200 hover:border-mint hover:text-mint transition-all"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {wikiError && (
            <div className="bg-amber-500/15 border border-amber-400/40 text-amber-200 px-4 py-3 rounded-xl text-sm">
              {wikiError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-[#1a1a2e]/80 border border-lilac/30 rounded-2xl p-4 space-y-2">
              <h3 className="text-base font-bold text-mint mb-2">Resultados</h3>
              {wikiResults.map((hit) => (
                <button
                  key={hit.pageid}
                  onClick={() => loadWikiSummary(hit.title)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    wikiSummary?.title === hit.title
                      ? 'bg-rosa/20 border-rosa text-white'
                      : 'bg-[#0F0A1A]/60 border-white/10 text-gray-300 hover:border-lilac/50'
                  }`}
                >
                  <div className="font-semibold text-sm">{hit.title}</div>
                  <div
                    className="text-xs text-gray-400 line-clamp-2 mt-1"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(hit.snippet) }}
                  />
                </button>
              ))}
            </div>

            <div className="lg:col-span-2 bg-[#1a1a2e]/80 border border-mint/30 rounded-2xl p-6">
              {wikiSummary ? (
                <div>
                  <div className="flex flex-col sm:flex-row gap-4 items-start mb-4">
                    {wikiSummary.thumbnail?.source && (
                      <img
                        src={wikiSummary.thumbnail.source}
                        alt={wikiSummary.title}
                        className="w-28 h-28 object-cover rounded-xl border border-lilac/40 shrink-0"
                      />
                    )}
                    <div>
                      <h3 className="text-2xl font-bold text-rosa">{wikiSummary.title}</h3>
                      {wikiSummary.description && (
                        <p className="text-xs text-mint mt-1 uppercase tracking-wide">
                          {wikiSummary.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="text-gray-200 text-sm leading-relaxed mb-5">
                    {wikiSummary.extract}
                  </p>
                  {wikiSummary.content_urls?.desktop?.page && (
                    <a
                      href={wikiSummary.content_urls.desktop.page}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block px-4 py-2 rounded-xl bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] text-sm font-bold"
                    >
                      Leer artículo completo en Wikipedia ↗
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">
                  Selecciona un tema o busca un concepto técnico de peluquería.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COLORIMETRÍA Y FICHAS DE CLIENTAS */}
      {activeTab === 'colorimetry' && (
        <div className="space-y-6">
          {/* Calculadora / Guía rápida de Colorimetría */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#1a1a2e]/80 border border-rosa/40 rounded-2xl p-5">
              <h2 className="text-xl font-bold text-rosa mb-4">
                🎨 Estrella de Colorimetría & Neutralización
              </h2>

              <label className="block text-xs text-gray-300 mb-1">
                1. Altura de tono / fondo de aclaración ({selectedTone})
              </label>
              <select
                value={selectedTone}
                onChange={(e) => setSelectedTone(Number(e.target.value))}
                className="px-3 py-2 rounded-xl bg-[#0F0A1A] border border-lilac/40 text-white"
              >
                {TONE_LEVELS.map((t) => (
                  <option key={t.level} value={t.level}>
                    Altura {t.level} — {t.name}
                  </option>
                ))}
              </select>

              <div className="p-3 rounded-xl bg-[#0F0A1A]/70 border border-mint/30 mb-4 text-sm">
                <span className="text-gray-400">Fondo de aclaración habitual: </span>
                <span className="text-mint font-semibold">{toneInfo.undertone}</span>
              </div>

              <label className="block text-xs text-gray-300 mb-2">
                2. Reflejo no deseado a neutralizar
              </label>
              <div className="grid grid-cols-2 gap-2 mb-4">
                {Object.entries(NEUTRALIZATION_GUIDE).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setUnwantedTone(key)}
                    className={`p-2.5 rounded-xl border text-left text-xs flex items-center gap-2 transition-all ${
                      unwantedTone === key
                        ? 'border-rosa bg-rosa/20 text-white'
                        : 'border-white/10 bg-[#0F0A1A]/60 text-gray-300'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full shrink-0 ${item.color}`}></span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-[#2a1a3e] to-[#0F0A1A] border border-rosa/40">
                <p className="text-xs text-rosa font-semibold mb-1">Neutralizador recomendado:</p>
                <p className="text-lg font-bold text-white mb-1">{neutralInfo.neutralizer}</p>
                <p className="text-xs text-gray-300">{neutralInfo.tip}</p>
              </div>
            </div>

            {/* Guía de Oxidantes */}
            <div className="bg-[#1a1a2e]/80 border border-mint/30 rounded-2xl p-5">
              <h2 className="text-xl font-bold text-mint mb-4">
                ⚗️ Guía de Oxidantes (Peróxido)
              </h2>
              <div className="space-y-2.5">
                {OXIDANT_GUIDE.map((ox, idx) => (
                  <button
                    key={ox.vol}
                    type="button"
                    onClick={() => setSelectedOxidant(idx)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      selectedOxidant === idx
                        ? 'border-mint bg-mint/15 text-white'
                        : 'border-white/10 bg-[#0F0A1A]/60 text-gray-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-sm text-mint">{ox.vol}</span>
                      <span className="text-xs text-rosa font-semibold">⏱ {ox.time}</span>
                    </div>
                    <p className="text-xs text-gray-300 mt-1">{ox.use}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Fichero de Clientas y Fórmulas */}
          <div className="bg-[#1a1a2e]/80 border border-lilac/40 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-lilac mb-4">
              📒 Fichas de Clientas & Fórmulas de Salón
            </h2>

            <form onSubmit={saveClientRecord} className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
              <input
                type="text"
                placeholder="Nombre de la clienta *"
                value={newClient.name}
                onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                required
                className="!mb-0"
              />
              <input
                type="text"
                placeholder="Servicio (ej. Balayage, Raíz + Matiz)"
                value={newClient.service}
                onChange={(e) => setNewClient({ ...newClient, service: e.target.value })}
                className="!mb-0"
              />
              <input
                type="text"
                placeholder="Oxidante y tiempo (ej. 20 Vol · 35 min)"
                value={newClient.oxidant}
                onChange={(e) => setNewClient({ ...newClient, oxidant: e.target.value })}
                className="!mb-0"
              />
              <input
                type="text"
                placeholder="Fórmula aplicada * (ej. 30g 7.1 + 30g 7.0)"
                value={newClient.formula}
                onChange={(e) => setNewClient({ ...newClient, formula: e.target.value })}
                required
                className="!mb-0 md:col-span-2"
              />
              <select
                value={newClient.porosity}
                onChange={(e) => setNewClient({ ...newClient, porosity: e.target.value })}
                className="!mb-0"
              >
                <option value="Baja">Porosidad Baja</option>
                <option value="Media">Porosidad Media</option>
                <option value="Alta">Porosidad Alta</option>
              </select>
              <input
                type="text"
                placeholder="Diagnóstico / notas (ej. Canas 40%, medios sensibilizados)"
                value={newClient.notes}
                onChange={(e) => setNewClient({ ...newClient, notes: e.target.value })}
                className="!mb-0 md:col-span-2"
              />
              <button
                type="submit"
                className="px-4 py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold hover:opacity-95 transition-all"
              >
                + Guardar Ficha
              </button>
            </form>

            <input
              type="text"
              placeholder="Buscar clienta o fórmula guardada..."
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="mb-4"
            />

            {filteredClients.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-6">
                Aún no hay fichas guardadas. Añade arriba la primera fórmula de tu salón ✂️✨
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredClients.map((client) => (
                  <div
                    key={client.id}
                    className="p-4 rounded-xl bg-[#0F0A1A]/75 border border-lilac/30 flex justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-bold text-white">{client.name}</h3>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-rosa/20 text-rosa">
                          {client.service}
                        </span>
                        <span className="text-xs text-gray-400">{client.date}</span>
                      </div>
                      <p className="text-sm text-mint font-semibold mt-1">
                        Fórmula: {client.formula}
                      </p>
                      <p className="text-xs text-gray-300 mt-1">
                        {client.oxidant} · Porosidad {client.porosity}
                      </p>
                      {client.notes && (
                        <p className="text-xs text-gray-400 mt-1 italic">{client.notes}</p>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openMihaAIWithPrompt(
                            `Clienta ${client.name} (${client.service}, porosidad ${client.porosity}). Última fórmula: "${client.formula}" con ${client.oxidant}. Notas: "${client.notes || 'sin notas'}". ¿Qué mantenimiento o retoque me sugieres para su próxima visita?`
                          )
                        }
                        className="mt-2 text-[11px] px-2.5 py-1 rounded-lg bg-mint/15 border border-mint/40 text-mint hover:bg-mint/25 transition-all"
                      >
                        ✨ Consultar próximo retoque con Miha IA
                      </button>
                    </div>
                    <button
                      onClick={() => deleteClientRecord(client.id)}
                      className="text-xs text-red-400 hover:text-red-300 self-start px-2 py-1"
                      title="Eliminar ficha"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TEMPORIZADOR DE SALÓN Y CALCULADORA DE MEZCLAS */}
      {activeTab === 'tools' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Temporizadores múltiples de salón */}
          <div className="bg-[#1a1a2e]/80 border border-rosa/40 rounded-2xl p-5 space-y-4">
            <h2 className="text-xl font-bold text-rosa">
              ⏱️ Temporizadores de Exposición
            </h2>
            <p className="text-xs text-gray-300">
              Controla varias clientas a la vez (raíz, matiz, deco, hidratación) con aviso sonoro al terminar.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={timerLabel}
                onChange={(e) => setTimerLabel(e.target.value)}
                placeholder="Ej. Matiz Lucía"
                className="!mb-0 sm:col-span-2"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(e.target.value)}
                  className="!mb-0 w-20"
                />
                <span className="text-xs text-gray-300">min</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[5, 10, 15, 20, 30, 35, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => addTimer(m, timerLabel || `Servicio ${m} min`)}
                  className="px-3 py-1.5 rounded-full text-xs bg-[#0F0A1A] border border-lilac/40 text-lilac hover:border-mint hover:text-mint transition-all"
                >
                  + {m} min
                </button>
              ))}
              <button
                type="button"
                onClick={() => addTimer(timerMinutes, timerLabel)}
                className="ml-auto px-4 py-1.5 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-xs"
              >
                Iniciar temporizador
              </button>
            </div>

            {timers.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0F0A1A]/60 border border-white/10 text-center text-xs text-gray-400">
                No hay temporizadores activos. Pulsa un tiempo rápido arriba para empezar.
              </div>
            ) : (
              <div className="space-y-3">
                {timers.map((t) => {
                  const pct = t.totalSec > 0 ? Math.round((t.remainingSec / t.totalSec) * 100) : 0;
                  return (
                    <div
                      key={t.id}
                      className={`p-3.5 rounded-xl border ${
                        t.finished
                          ? 'bg-rosa/15 border-rosa animate-pulse'
                          : 'bg-[#0F0A1A]/80 border-mint/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div>
                          <div className="text-sm font-bold text-white">{t.label}</div>
                          <div className="text-[11px] text-gray-400">
                            {t.finished
                              ? '¡Tiempo terminado!'
                              : t.running
                              ? 'Contando...'
                              : 'Pausado'}
                          </div>
                        </div>
                        <div className="text-2xl font-mono font-bold text-mint">
                          {formatTimer(t.remainingSec)}
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-black/50 overflow-hidden mb-3">
                        <div
                          className="h-full bg-gradient-to-r from-mint to-rosa transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleTimerRunning(t.id)}
                          className="px-3 py-1 rounded-lg bg-mint/20 text-mint font-semibold"
                        >
                          {t.running ? '⏸ Pausar' : '▶ Reanudar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => resetTimer(t.id)}
                          className="px-3 py-1 rounded-lg bg-white/10 text-gray-200"
                        >
                          ↺ Reiniciar
                        </button>
                        <button
                          type="button"
                          onClick={() => removeTimer(t.id)}
                          className="ml-auto px-2.5 py-1 rounded-lg text-rosa hover:bg-rosa/15"
                        >
                          ✕ Quitar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Calculadora de Mezcla Tinte + Oxidante */}
          <div className="bg-[#1a1a2e]/80 border border-mint/40 rounded-2xl p-5 space-y-4">
            <h2 className="text-xl font-bold text-mint">
              ⚖️ Calculadora de Mezcla & Proporción
            </h2>
            <p className="text-xs text-gray-300">
              Calcula al instante los gramos exactos de oxidante según el tubo y envíalo a la ficha de tu clienta.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-300 mb-1">Tono / fórmula</label>
                <input
                  type="text"
                  value={mixToneLabel}
                  onChange={(e) => setMixToneLabel(e.target.value)}
                  placeholder="Ej. 7.1 + 7.2"
                  className="!mb-0"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">Gramos de tinte / polvo (g)</label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={dyeGrams}
                  onChange={(e) => setDyeGrams(e.target.value)}
                  className="!mb-0"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-300 mb-1.5">Proporción de mezcla</label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: '1 : 1', val: 1 },
                  { label: '1 : 1.5', val: 1.5 },
                  { label: '1 : 2', val: 2 },
                  { label: '1 : 3', val: 3 },
                ].map((r) => (
                  <button
                    key={r.label}
                    type="button"
                    onClick={() => setMixRatio(r.val)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      Number(mixRatio) === r.val
                        ? 'bg-mint/20 border-mint text-mint'
                        : 'bg-[#0F0A1A] border-white/10 text-gray-300'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-300 mb-1.5">Volumen del oxidante</label>
              <div className="flex flex-wrap gap-2">
                {['6 Vol', '10 Vol', '20 Vol', '30 Vol', '40 Vol'].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMixVol(v)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                      mixVol === v
                        ? 'bg-rosa/20 border-rosa text-rosa font-bold'
                        : 'bg-[#0F0A1A] border-white/10 text-gray-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-[#0F0A1A]/85 border border-lilac/40 text-center">
              <div>
                <div className="text-[11px] text-gray-400">Color / Deco</div>
                <div className="text-xl font-bold text-white">{Number(dyeGrams) || 0} g</div>
              </div>
              <div>
                <div className="text-[11px] text-gray-400">Oxidante ({mixVol})</div>
                <div className="text-xl font-bold text-mint">{oxidantGrams} g</div>
              </div>
              <div>
                <div className="text-[11px] text-gray-400">Total mezcla</div>
                <div className="text-xl font-bold text-rosa">{totalMixGrams} g</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setNewClient((prev) => ({
                  ...prev,
                  formula: `${mixToneLabel || 'Fórmula'} (${dyeGrams}g + ${oxidantGrams}g · 1:${mixRatio})`,
                  oxidant: `${mixVol} · 35 min`,
                }));
                setActiveTab('colorimetry');
                miha.setHappy('¡Mezcla copiada al formulario de clientas! ⚖️✨');
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
            >
              📋 Pasar fórmula a Ficha de Clienta
            </button>
          </div>
        </div>
      )}

      {/* Modal de detalle de producto Open Beauty Facts */}
      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedProduct(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#1a1a2e] border-2 border-rosa/50 rounded-2xl p-6 max-w-xl w-full max-h-[85vh] overflow-y-auto"
            >
              <div className="flex justify-between items-start gap-4 mb-4">
                <div>
                  <p className="text-xs text-mint font-semibold">
                    {selectedProduct.brands || 'Producto capilar'}
                  </p>
                  <h3 className="text-2xl font-bold text-white">
                    {selectedProduct.product_name_es || selectedProduct.product_name || 'Sin nombre'}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedProduct(null)}
                  className="text-gray-400 hover:text-white text-xl"
                >
                  ✕
                </button>
              </div>

              {(selectedProduct.image_url || selectedProduct.image_front_small_url) && (
                <img
                  src={selectedProduct.image_url || selectedProduct.image_front_small_url}
                  alt={selectedProduct.product_name || 'Producto'}
                  className="w-40 h-40 object-contain mx-auto mb-4 rounded-xl bg-white/5 p-2"
                />
              )}

              <div className="space-y-3 text-sm">
                {selectedProduct.quantity && (
                  <p className="text-gray-300">
                    <strong className="text-lilac">Formato:</strong> {selectedProduct.quantity}
                  </p>
                )}
                {selectedProduct.categories && (
                  <p className="text-gray-300">
                    <strong className="text-lilac">Categorías:</strong> {selectedProduct.categories}
                  </p>
                )}
                <div>
                  <strong className="text-mint block mb-1">Ingredientes / INCI:</strong>
                  <p className="text-xs text-gray-200 bg-[#0F0A1A] p-3 rounded-xl border border-white/10 leading-relaxed">
                    {selectedProduct.ingredients_text_es ||
                      selectedProduct.ingredients_text ||
                      'INCI no registrado para este producto en Open Beauty Facts.'}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
