import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import MihaPet, { useMiha } from '../components/MihaPet';
import { openMihaAIWithPrompt } from '../lib/aiClient';

const DEFAULT_TRIPS = [
  {
    id: 'trip-1',
    kind: 'trip',
    title: 'Escapada a París & Inspiración Moda',
    location: 'París, Francia',
    target_date: '2027-04-15',
    budget: 800,
    saved_amount: 250,
    status: 'planning',
    priority: 'alta',
    notes: 'Visitar salones de tendencia, Montmartre y hacer fotos para miha.es',
    image_url: '',
  },
  {
    id: 'wish-1',
    kind: 'wish',
    title: 'Tijeras Japonesas Profesionales + Estuche',
    location: 'Salón Miha',
    target_date: '',
    budget: 240,
    saved_amount: 120,
    status: 'dream',
    priority: 'alta',
    notes: 'Acero japonés 6.0 pulgadas ergonómicas',
    image_url: '',
  },
];

const STATUS_BADGES = {
  dream: { label: '🌠 Soñado', cls: 'bg-lilac/20 text-lilac border-lilac/40' },
  planning: { label: '🧳 Planeando', cls: 'bg-mint/20 text-mint border-mint/40' },
  done: { label: '✅ Cumplido', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
};

export default function ViajesDeseos() {
  const { user } = useAuth();
  const miha = useMiha();
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'trip' | 'wish'
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    kind: 'trip',
    title: '',
    location: '',
    target_date: '',
    budget: '',
    saved_amount: '0',
    status: 'dream',
    priority: 'media',
    notes: '',
    image_url: '',
  });

  const localKey = `miha_wishlist_trips_${user?.id || 'default'}`;

  useEffect(() => {
    let active = true;
    const loadItems = async () => {
      let localList = [];
      try {
        const raw = localStorage.getItem(localKey);
        localList = raw ? JSON.parse(raw) : DEFAULT_TRIPS;
      } catch {
        localList = DEFAULT_TRIPS;
      }

      if (supabase && user) {
        const { data, error } = await supabase
          .from('wishlist_trips')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && active) {
          if (data && data.length > 0) {
            setItems(data);
            localStorage.setItem(localKey, JSON.stringify(data));
          } else {
            const seedRows = DEFAULT_TRIPS.map(({ id, ...rest }) => ({
              ...rest,
              user_id: user.id,
            }));
            const { data: seeded } = await supabase
              .from('wishlist_trips')
              .insert(seedRows)
              .select();
            setItems(seeded || DEFAULT_TRIPS);
            localStorage.setItem(localKey, JSON.stringify(seeded || DEFAULT_TRIPS));
          }
          return;
        }
      }

      if (active) setItems(localList);
    };

    loadItems();
    return () => {
      active = false;
    };
  }, [user, localKey]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    let entry = {
      id: `local-${Date.now()}`,
      kind: form.kind,
      title: form.title.trim(),
      location: form.location.trim(),
      target_date: form.target_date,
      budget: Number(form.budget) || 0,
      saved_amount: Number(form.saved_amount) || 0,
      status: form.status,
      priority: form.priority,
      notes: form.notes.trim(),
      image_url: form.image_url.trim(),
    };

    if (supabase && user) {
      const { data, error } = await supabase
        .from('wishlist_trips')
        .insert({
          user_id: user.id,
          kind: entry.kind,
          title: entry.title,
          location: entry.location,
          target_date: entry.target_date,
          budget: entry.budget,
          saved_amount: entry.saved_amount,
          status: entry.status,
          priority: entry.priority,
          notes: entry.notes,
          image_url: entry.image_url,
        })
        .select()
        .single();
      if (!error && data) entry = data;
    }

    const updated = [entry, ...items];
    setItems(updated);
    localStorage.setItem(localKey, JSON.stringify(updated));
    setForm({
      kind: form.kind,
      title: '',
      location: '',
      target_date: '',
      budget: '',
      saved_amount: '0',
      status: 'dream',
      priority: 'media',
      notes: '',
      image_url: '',
    });
    setShowForm(false);
    miha.setExcited(`¡Añadido "${entry.title}" a tus sueños! ✈️✨`);
  };

  const updateItem = async (id, patch) => {
    const updated = items.map((it) => (it.id === id ? { ...it, ...patch } : it));
    setItems(updated);
    localStorage.setItem(localKey, JSON.stringify(updated));
    if (supabase && user && !String(id).startsWith('local-') && !String(id).startsWith('trip-') && !String(id).startsWith('wish-')) {
      await supabase.from('wishlist_trips').update(patch).eq('id', id);
    }
  };

  const removeItem = async (id) => {
    const updated = items.filter((it) => it.id !== id);
    setItems(updated);
    localStorage.setItem(localKey, JSON.stringify(updated));
    if (supabase && user && !String(id).startsWith('local-') && !String(id).startsWith('trip-') && !String(id).startsWith('wish-')) {
      await supabase.from('wishlist_trips').delete().eq('id', id);
    }
  };

  const filtered = items.filter((i) => activeTab === 'all' || i.kind === activeTab);

  return (
    <div className="max-w-6xl mx-auto p-4 pb-28">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-6 bg-gradient-to-r from-[#1a1a2e]/85 via-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-lilac/40 rounded-2xl p-6">
        <div className="text-center md:text-left">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-lilac/20 text-lilac border border-lilac/40 mb-2">
            ✈️ Sueños & Escapadas · Miha Casimiro Marín
          </span>
          <h1 className="text-3xl md:text-4xl font-bold title-miha">
            Viajes & Lista de Deseos
          </h1>
          <p className="text-gray-300 text-sm mt-1">
            Guarda los destinos que quieres conocer, escapadas, caprichos y metas con tu ahorro paso a paso.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm shadow-[0_0_15px_rgba(244,114,182,0.4)]"
          >
            {showForm ? 'Cerrar' : '+ Nuevo Sueño / Viaje'}
          </button>
          <div className="hidden sm:block">
            <MihaPet mood={miha.mood} showMessage={true} customMessage={miha.message} />
          </div>
        </div>
      </div>

      {/* Formulario */}
      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAdd}
          className="mb-6 bg-[#1a1a2e]/90 border border-mint/40 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          <select
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value })}
            className="!mb-0"
          >
            <option value="trip">✈️ Viaje / Escapada</option>
            <option value="wish">🎁 Lista de Deseos</option>
          </select>
          <input
            type="text"
            placeholder="Título * (ej. Roma, Dyson Airwrap...)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
            className="!mb-0"
          />
          <input
            type="text"
            placeholder="Lugar / Tienda"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="!mb-0"
          />
          <input
            type="date"
            value={form.target_date}
            onChange={(e) => setForm({ ...form, target_date: e.target.value })}
            className="!mb-0"
          />
          <input
            type="number"
            placeholder="Presupuesto (€)"
            value={form.budget}
            onChange={(e) => setForm({ ...form, budget: e.target.value })}
            className="!mb-0"
          />
          <input
            type="number"
            placeholder="Ahorrado (€)"
            value={form.saved_amount}
            onChange={(e) => setForm({ ...form, saved_amount: e.target.value })}
            className="!mb-0"
          />
          <input
            type="text"
            placeholder="Notas o detalles..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="!mb-0 md:col-span-2"
          />
          <button
            type="submit"
            className="py-2.5 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
          >
            Guardar
          </button>
        </motion.form>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: 'all', label: `✨ Todo (${items.length})` },
          { id: 'trip', label: `✈️ Viajes (${items.filter((i) => i.kind === 'trip').length})` },
          { id: 'wish', label: `🎁 Deseos (${items.filter((i) => i.kind === 'wish').length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tarjetas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((item) => {
          const budget = Number(item.budget || 0);
          const saved = Number(item.saved_amount || 0);
          const pct = budget > 0 ? Math.min(100, Math.round((saved / budget) * 100)) : 0;
          const badge = STATUS_BADGES[item.status] || STATUS_BADGES.dream;

          return (
            <div
              key={item.id}
              className="bg-[#1a1a2e]/85 border border-lilac/35 rounded-2xl p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg">{item.kind === 'trip' ? '✈️' : '🎁'}</span>
                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                    {item.target_date && (
                      <span className="text-xs text-gray-400">📅 {item.target_date}</span>
                    )}
                  </div>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-xs text-gray-400 hover:text-rosa"
                  >
                    ✕
                  </button>
                </div>

                <h3 className="text-lg font-bold text-white">{item.title}</h3>
                {item.location && (
                  <p className="text-xs text-mint mt-0.5">📍 {item.location}</p>
                )}
                {item.notes && (
                  <p className="text-xs text-gray-300 mt-2">{item.notes}</p>
                )}
              </div>

              {budget > 0 && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-400">
                      Ahorro: <strong className="text-mint">{saved}€</strong> / {budget}€
                    </span>
                    <span className="text-rosa font-bold">{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-black/50 overflow-hidden mb-2">
                    <div
                      className="h-full bg-gradient-to-r from-mint to-rosa transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => updateItem(item.id, { saved_amount: saved + 25 })}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-mint/15 border border-mint/40 text-mint font-semibold"
                    >
                      +25€ ahorrados
                    </button>
                    <select
                      value={item.status}
                      onChange={(e) => updateItem(item.id, { status: e.target.value })}
                      className="!mb-0 !py-1 !px-2 !text-xs !w-auto bg-[#0F0A1A] border border-lilac/40 rounded-lg text-white"
                    >
                      <option value="dream">🌠 Soñado</option>
                      <option value="planning">🧳 Planeando</option>
                      <option value="done">✅ Cumplido</option>
                    </select>
                    <button
                      onClick={() =>
                        openMihaAIWithPrompt(
                          item.kind === 'trip'
                            ? `Prepara una mini guía bonita de 3 días para viajar a ${item.location || item.title} con presupuesto aproximado de ${budget}€.`
                            : `Dame consejos o alternativas interesantes para conseguir "${item.title}" (${item.notes || ''}).`
                        )
                      }
                      className="ml-auto text-[11px] px-2.5 py-1 rounded-lg bg-lilac/15 border border-lilac/40 text-lilac"
                    >
                      ✨ Ideas Miha IA
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
