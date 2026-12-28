import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import MihaPet, { useMiha } from '../components/MihaPet';
import { openMihaAIWithPrompt } from '../lib/aiClient';
import { readLS } from '../lib/safeStorage';
import logger from '../lib/logger';

const FACE_SHAPES = [
  {
    id: 'ovalado',
    name: 'Ovalado',
    emoji: '🥚',
    cuts: 'Casi cualquier corte favorece: Bob clásico, capas largas, pixie o flequillo cortina.',
    volume: 'Equilibrado en coronilla y laterales.',
    colorTip: 'Puedes jugar con balayage, money piece frontal o tonos uniformes.',
  },
  {
    id: 'redondo',
    name: 'Redondo',
    emoji: '🌕',
    cuts: 'Long bob (clavícula), capas largas desfiladas por debajo del mentón y raya lateral.',
    volume: 'Añade altura en la coronilla; evita volumen excesivo a la altura de las mejillas.',
    colorTip: 'Mechas verticales y contouring oscuro en laterales para estilizar el rostro.',
  },
  {
    id: 'cuadrado',
    name: 'Cuadrado',
    emoji: '⬜',
    cuts: 'Ondas suaves, capas degradadas alrededor del rostro y flequillo desfilado o cortina.',
    volume: 'Suaviza la línea de la mandíbula con puntas texturizadas.',
    colorTip: 'Iluminaciones cálidas o babylights suaves en medios y puntas.',
  },
  {
    id: 'alargado',
    name: 'Alargado',
    emoji: '📏',
    cuts: 'Media melena (midi), corte bob con ondas y flequillo recto o denso que acorte visualmente.',
    volume: 'Aporta volumen lateral en sienes y pómulos; evita largos lisos sin capas.',
    colorTip: 'Degradados suaves desde la altura de los ojos para ensanchar visualmente.',
  },
  {
    id: 'corazon',
    name: 'Corazón / Triángulo inv.',
    emoji: '💖',
    cuts: 'Bob a la altura de la mandíbula, shag suave y flequillo largo abierto.',
    volume: 'Potencia el movimiento y volumen en puntas/mandíbula para compensar la frente.',
    colorTip: 'Puntos de luz en la parte baja de la melena.',
  },
];

const HAIR_TEXTURES = [
  { id: 'liso', name: 'Liso / Fino', tip: 'Corte con base recta o microcapas internas para dar densidad sin vaciar puntas.' },
  { id: 'ondulado', name: 'Ondulado', tip: 'Capas largas conectadas y definición ligera sin peso (mousse o crema fluida).' },
  { id: 'rizado', name: 'Rizado (Curly)', tip: 'Cortar en seco rizo a rizo respetando el encogimiento; hidratación intensa.' },
  { id: 'grueso', name: 'Grueso / Abundante', tip: 'Descarga controlada con tijera de esculpir o navaja en zonas medias.' },
];

const SOCIAL_TEMPLATES = [
  {
    title: '✨ Transformación Balayage / Color',
    text: 'Cambio de luz y movimiento diseñado a medida ✨ Matiz personalizado y cuidado de la fibra capilar en todo el proceso. ¿Qué te parece este resultado? 💖✂️ #Peluqueria #Balayage #Miha',
  },
  {
    title: '💆‍♀️ Ritual de Keratina / Brillo',
    text: 'Brillo espejo, suavidad extrema y cero encrespamiento 🌸 Porque un cabello sano es la base de cualquier look espectacular. Reserva tu diagnóstico capilar ✨',
  },
  {
    title: '✂️ Corte & Visagismo',
    text: 'No es solo cortar, es adaptar cada línea a tus facciones y a tu ritmo diario 🪞 Un nuevo corte que se peina casi solo. #Visagismo #Estilismo #MihaEs',
  },
];

export default function Lookbook() {
  const { user } = useAuth();
  const miha = useMiha();
  const [activeTab, setActiveTab] = useState('portfolio'); // 'portfolio' | 'visagismo' | 'inspiracion'

  // Portfolio
  const [items, setItems] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    technique: 'Balayage Miel',
    hair_type: 'Ondulado',
    face_shape: 'Ovalado',
    image_url: '',
    notes: '',
  });

  // Visagismo
  const [selectedFace, setSelectedFace] = useState('ovalado');
  const [selectedTexture, setSelectedTexture] = useState('ondulado');

  // Inspiración (Wikimedia Commons gratuita)
  const [inspQuery, setInspQuery] = useState('hairstyle balayage');
  const [wikiImages, setWikiImages] = useState([]);
  const [loadingInsp, setLoadingInsp] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);

  const localKey = `miha_lookbook_${user?.id || 'default'}`;

  useEffect(() => {
    loadLookbook();
  }, [user]);

  useEffect(() => {
    if (activeTab === 'inspiracion' && wikiImages.length === 0) {
      searchInspiration('hairstyle');
    }
  }, [activeTab]);

  const loadLookbook = async () => {
    try {
      if (supabase && user) {
        const { data, error } = await supabase
          .from('lookbook_items')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        if (!error && data) {
          setItems(data);
          return;
        }
      }
      const local = readLS(localKey, []);
      setItems(local);
    } catch (err) {
      logger.error('Error cargando lookbook:', err);
    }
  };

  const handleImageFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setFormData((prev) => ({ ...prev, image_url: canvas.toDataURL('image/jpeg', 0.8) }));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  const saveLook = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return;
    const payload = {
      user_id: user?.id,
      ...formData,
      is_favorite: false,
    };

    try {
      if (supabase && user) {
        const { data, error } = await supabase.from('lookbook_items').insert(payload).select();
        if (error) throw error;
        if (!data?.[0]) throw new Error('Supabase no devolvió la fila creada');
        setItems((prev) => [data[0], ...prev]);
      } else {
        const localRow = { ...payload, id: `look-${Date.now()}` };
        const updated = [localRow, ...items];
        setItems(updated);
        localStorage.setItem(localKey, JSON.stringify(updated));
      }
      setFormData({
        title: '',
        technique: 'Balayage Miel',
        hair_type: 'Ondulado',
        face_shape: 'Ovalado',
        image_url: '',
        notes: '',
      });
      setShowAdd(false);
      miha.setHappy('¡Nuevo look guardado en tu portfolio de miha.es! ✨💖');
    } catch (err) {
      // No se limpia el formulario ni se muestra éxito: el look no se ha perdido
      // y la usuaria puede reintentarlo.
      logger.error('Error guardando look:', err);
      miha.setConcerned('❌ No se ha podido guardar el look en la nube. El formulario se ha conservado: revisa tu conexión e inténtalo de nuevo.');
    }
  };

  const toggleFav = async (item) => {
    const prevItems = items;
    const next = !item.is_favorite;
    const updated = items.map((i) => (i.id === item.id ? { ...i, is_favorite: next } : i));
    setItems(updated);
    localStorage.setItem(localKey, JSON.stringify(updated));
    if (supabase && user && !String(item.id).startsWith('look-')) {
      const { error } = await supabase.from('lookbook_items').update({ is_favorite: next }).eq('id', item.id);
      if (error) {
        logger.error('Error marcando favorito:', error);
        setItems(prevItems);
        localStorage.setItem(localKey, JSON.stringify(prevItems));
        miha.setConcerned('❌ No se pudo actualizar el favorito en la nube; se ha restaurado el estado anterior.');
      }
    }
  };

  const deleteLook = async (id) => {
    const prevItems = items;
    const updated = items.filter((i) => i.id !== id);
    setItems(updated);
    localStorage.setItem(localKey, JSON.stringify(updated));
    if (supabase && user && !String(id).startsWith('look-')) {
      const { error } = await supabase.from('lookbook_items').delete().eq('id', id);
      if (error) {
        logger.error('Error borrando look:', error);
        setItems(prevItems);
        localStorage.setItem(localKey, JSON.stringify(prevItems));
        miha.setConcerned('❌ No se pudo borrar el look en la nube; se ha restaurado. Inténtalo de nuevo.');
      }
    }
  };

  const searchInspiration = async (customQ) => {
    const q = (customQ ?? inspQuery).trim();
    if (!q) return;
    if (customQ !== undefined) setInspQuery(customQ);
    setLoadingInsp(true);
    try {
      const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        q
      )}&gsrnamespace=6&gsrlimit=9&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=500&format=json&origin=*`;
      const res = await fetch(url);
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      setWikiImages(
        pages
          .filter((p) => p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url)
          .map((p) => ({
            id: p.pageid,
            title: p.title.replace(/^File:/, '').replace(/\.[^.]+$/, ''),
            url: p.imageinfo[0].thumburl || p.imageinfo[0].url,
          }))
      );
    } catch (err) {
      logger.error('Error buscando inspiración:', err);
    } finally {
      setLoadingInsp(false);
    }
  };

  const faceInfo = FACE_SHAPES.find((f) => f.id === selectedFace) || FACE_SHAPES[0];
  const textureInfo = HAIR_TEXTURES.find((t) => t.id === selectedTexture) || HAIR_TEXTURES[0];

  return (
    <div className="max-w-6xl mx-auto p-4 pb-28">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-6 bg-gradient-to-r from-[#1a1a2e]/85 via-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-rosa/40 rounded-2xl p-6">
        <div className="text-center md:text-left">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-rosa/20 text-rosa border border-rosa/40 mb-2">
            ✨ Recomendado para Miha.es · Lookbook & Visagismo
          </span>
          <h1 className="text-3xl md:text-4xl font-bold title-miha">
            Lookbook & Portfolio Miha
          </h1>
          <p className="text-gray-300 text-sm mt-1">
            Guarda tus trabajos favoritos de peluquería, consulta visagismo con tus clientas y prepara ideas para redes.
          </p>
          <button
            onClick={() =>
              openMihaAIWithPrompt(
                `Crea 2 opciones de copy para Instagram (con hashtags) para un trabajo de peluquería en @miha.es pensado para rostro ${faceInfo.name} y cabello ${textureInfo.name}.`
              )
            }
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-mint/20 to-rosa/20 border border-rosa/40 text-xs font-semibold text-white hover:border-mint transition-all"
          >
            <span>✨</span> Generar copy Instagram con Miha IA
          </button>
        </div>
        <div className="shrink-0">
          <MihaPet mood={miha.mood} showMessage={true} customMessage={miha.message} />
        </div>
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={() => setActiveTab('portfolio')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'portfolio'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          📸 Mi Portfolio ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('visagismo')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'visagismo'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          🪞 Consultor de Visagismo
        </button>
        <button
          onClick={() => setActiveTab('inspiracion')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'inspiracion'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          ✨ Inspiración & Textos Redes
        </button>
      </div>

      {/* TAB 1: PORTFOLIO */}
      {activeTab === 'portfolio' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-mint">📸 Trabajos guardados</h2>
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
            >
              {showAdd ? 'Cerrar' : '+ Añadir Look'}
            </button>
          </div>

          {showAdd && (
            <form
              onSubmit={saveLook}
              className="bg-[#1a1a2e]/90 border-2 border-rosa/40 rounded-2xl p-5 space-y-3"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Título del look * (ej. Balayage caramelo en onda)"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  className="!mb-0"
                />
                <input
                  type="text"
                  placeholder="Técnica (ej. Babylights + Matiz 9.21)"
                  value={formData.technique}
                  onChange={(e) => setFormData({ ...formData, technique: e.target.value })}
                  className="!mb-0"
                />
                <select
                  value={formData.hair_type}
                  onChange={(e) => setFormData({ ...formData, hair_type: e.target.value })}
                  className="!mb-0"
                >
                  <option value="Liso">Cabello Liso</option>
                  <option value="Ondulado">Cabello Ondulado</option>
                  <option value="Rizado">Cabello Rizado</option>
                  <option value="Fino">Cabello Fino</option>
                </select>
                <select
                  value={formData.face_shape}
                  onChange={(e) => setFormData({ ...formData, face_shape: e.target.value })}
                  className="!mb-0"
                >
                  {FACE_SHAPES.map((f) => (
                    <option key={f.id} value={f.name}>
                      Rostro {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                <input
                  type="url"
                  placeholder="URL de foto (opcional)"
                  value={formData.image_url.startsWith('data:') ? '' : formData.image_url}
                  onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                  className="!mb-0"
                />
                <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-[#0F0A1A] border border-mint/40 text-mint text-xs font-semibold text-center">
                  📷 O subir foto desde tu galería
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFile(e.target.files?.[0])}
                  />
                </label>
              </div>

              {formData.image_url && (
                <img
                  src={formData.image_url}
                  alt="Preview"
                  className="w-36 h-36 object-cover rounded-xl border border-rosa/40"
                />
              )}

              <textarea
                placeholder="Notas de fórmula, producto de acabado o comentario..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={2}
                className="!mb-0"
              />
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
              >
                Guardar en Portfolio
              </button>
            </form>
          )}

          {items.length === 0 ? (
            <div className="text-center py-12 bg-[#1a1a2e]/70 border border-white/10 rounded-2xl text-gray-300">
              <p className="text-3xl mb-2">✂️📸</p>
              <p className="text-sm">
                Tu portfolio está listo para llenarse con tus trabajos para <strong>miha.es</strong>. ¡Pulsa "+ Añadir Look"!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((item) => (
                <motion.div
                  key={item.id}
                  whileHover={{ y: -4 }}
                  className="bg-[#1a1a2e]/85 border border-lilac/35 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-48 object-cover"
                    />
                  ) : (
                    <div className="w-full h-36 bg-gradient-to-br from-mint/20 via-lilac/20 to-rosa/20 flex items-center justify-center text-4xl">
                      💇‍♀️
                    </div>
                  )}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="text-lg font-bold text-white">{item.title}</h3>
                        <button
                          onClick={() => toggleFav(item)}
                          className={`text-lg ${item.is_favorite ? 'text-rosa' : 'text-gray-500'}`}
                        >
                          ♥
                        </button>
                      </div>
                      <p className="text-xs text-mint font-semibold mt-1">{item.technique}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {item.hair_type} · Rostro {item.face_shape}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-gray-300 mt-2 italic">{item.notes}</p>
                      )}
                    </div>
                    <button
                      onClick={() => deleteLook(item.id)}
                      className="text-xs text-red-400 hover:text-red-300 self-end mt-3"
                    >
                      Eliminar
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VISAGISMO */}
      {activeTab === 'visagismo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#1a1a2e]/85 border border-mint/40 rounded-2xl p-5 space-y-4">
            <h2 className="text-xl font-bold text-mint">🪞 Forma de rostro de la clienta</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {FACE_SHAPES.map((face) => (
                <button
                  key={face.id}
                  onClick={() => setSelectedFace(face.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selectedFace === face.id
                      ? 'bg-mint/20 border-mint text-white'
                      : 'bg-[#0F0A1A]/60 border-white/10 text-gray-300'
                  }`}
                >
                  <div className="text-xl mb-1">{face.emoji}</div>
                  <div className="text-xs font-bold">{face.name}</div>
                </button>
              ))}
            </div>

            <h3 className="text-base font-bold text-lilac pt-2">Textura del cabello</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {HAIR_TEXTURES.map((tex) => (
                <button
                  key={tex.id}
                  onClick={() => setSelectedTexture(tex.id)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold text-left transition-all ${
                    selectedTexture === tex.id
                      ? 'bg-rosa/20 border-rosa text-white'
                      : 'bg-[#0F0A1A]/60 border-white/10 text-gray-300'
                  }`}
                >
                  {tex.name}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#2a1a3e]/90 to-[#0F0A1A]/90 border-2 border-rosa/40 rounded-2xl p-6 space-y-4">
            <h2 className="text-2xl font-bold text-rosa">
              Recomendación para rostro {faceInfo.name} + {textureInfo.name}
            </h2>
            <div className="p-3.5 rounded-xl bg-[#0F0A1A]/70 border border-mint/30">
              <p className="text-xs text-mint font-bold mb-1">✂️ Cortes ideales:</p>
              <p className="text-sm text-gray-200">{faceInfo.cuts}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0F0A1A]/70 border border-lilac/30">
              <p className="text-xs text-lilac font-bold mb-1">💫 Volumen y equilibrio:</p>
              <p className="text-sm text-gray-200">{faceInfo.volume}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0F0A1A]/70 border border-rosa/30">
              <p className="text-xs text-rosa font-bold mb-1">🎨 Ubicación de color / luz:</p>
              <p className="text-sm text-gray-200">{faceInfo.colorTip}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0F0A1A]/70 border border-white/15">
              <p className="text-xs text-amber-300 font-bold mb-1">🌿 Técnica según textura:</p>
              <p className="text-sm text-gray-200">{textureInfo.tip}</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INSPIRACIÓN Y TEXTOS REDES */}
      {activeTab === 'inspiracion' && (
        <div className="space-y-6">
          <div className="bg-[#1a1a2e]/85 border border-lilac/40 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-lilac mb-3">
              📱 Textos listos para tus posts de Instagram / TikTok (miha.es)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SOCIAL_TEMPLATES.map((tpl, idx) => (
                <div
                  key={tpl.title}
                  className="bg-[#0F0A1A]/75 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <h3 className="text-sm font-bold text-rosa mb-2">{tpl.title}</h3>
                    <p className="text-xs text-gray-300 leading-relaxed">{tpl.text}</p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(tpl.text);
                      setCopiedIdx(idx);
                      setTimeout(() => setCopiedIdx(null), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-mint/20 text-mint text-xs font-bold hover:bg-mint/30"
                  >
                    {copiedIdx === idx ? '✓ ¡Copiado!' : '📋 Copiar texto'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#1a1a2e]/85 border border-mint/40 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-mint mb-3">
              🖼️ Galería de referencia visual (Wikimedia Commons gratis)
            </h2>
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="text"
                value={inspQuery}
                onChange={(e) => setInspQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchInspiration()}
                placeholder="Ej. hairstyle, braid, hair color, updo..."
                className="!mb-0 flex-1"
              />
              <button
                onClick={() => searchInspiration()}
                disabled={loadingInsp}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
              >
                {loadingInsp ? 'Buscando...' : 'Buscar Ideas'}
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {wikiImages.map((img) => (
                <div
                  key={img.id}
                  className="bg-[#0F0A1A]/70 border border-white/10 rounded-xl overflow-hidden"
                >
                  <img src={img.url} alt={img.title} className="w-full h-44 object-cover" />
                  <p className="p-2 text-xs text-gray-300 truncate">{img.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
