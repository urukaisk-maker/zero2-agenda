import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, parseISO, startOfYear, endOfYear, eachMonthOfInterval, getMonth, getYear } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '../lib/supabase';
import { sanitizeHtml } from '../lib/sanitize';
import logger from '../lib/logger';

// Mapeo de moods a colores (debe coincidir con MOOD_OPTIONS de Diario.jsx)
const MOOD_COLORS = {
  happy: { bg: 'from-mint-300 to-lilac-300', text: 'text-mint-300', glow: 'rgba(127, 239, 189, 0.5)', emoji: '😊' },
  tired: { bg: 'from-lilac-300 to-rosa-300', text: 'text-lilac-300', glow: 'rgba(192, 132, 252, 0.5)', emoji: '😴' },
  energetic: { bg: 'from-rosa-300 to-mint-300', text: 'text-rosa-300', glow: 'rgba(244, 114, 182, 0.5)', emoji: '⚡' },
  sad: { bg: 'from-gray-400 to-lilac-300', text: 'text-gray-400', glow: 'rgba(156, 163, 172, 0.5)', emoji: '😢' },
  romantic: { bg: 'from-rosa-300 to-rosa-400', text: 'text-rosa-300', glow: 'rgba(244, 114, 182, 0.5)', emoji: '💖' },
};

// Nombres de meses en español
const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

// Extraer un preview de texto del contenido HTML
const extractPreview = (content, maxLength = 80) => {
  if (!content) return 'Sin contenido...';
  const text = content
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text || 'Sin contenido...';
};

// Extraer emojis del contenido
const extractEmojis = (content) => {
  if (!content) return [];
  const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;
  return content.match(emojiRegex) || [];
};

// Agrupar entradas por año y mes
const groupEntriesByYear = (entries) => {
  const years = {};
  entries.forEach(entry => {
    const date = parseISO(entry.date);
    const year = getYear(date);
    if (!years[year]) years[year] = [];
    years[year].push(entry);
  });
  return years;
};

// Árbol de ramas - cada entrada es un nodo
function TreeNode({ entry, depth, onNodeClick, isExpanded, expandedNodes }) {
  const moodInfo = MOOD_COLORS[entry.mood] || MOOD_COLORS.happy;
  const emojis = extractEmojis(entry.content);
  const preview = extractPreview(entry.content);
  const nodeId = entry.id;
  const hasChildren = false; // Las entradas no tienen hijos en este modelo
  const isNodeExpanded = expandedNodes.includes(nodeId);

  // Posición relativa basada en la profundidad
  const offsetX = depth * 120;

  return (
    <motion.div
      className="relative"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: depth * 0.05 }}
    >
      {/* Nodo de la entrada */}
      <motion.div
        className="relative cursor-pointer group"
        onClick={() => onNodeClick(entry)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.98 }}
      >
        {/* Brillo del estado de ánimo */}
        <div
          className="absolute -inset-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle, ${moodInfo.glow} 0%, transparent 70%)`,
            zIndex: -1,
          }}
        />

        {/* Círculo del nodo con color del mood */}
        <div
          className={`w-12 h-12 rounded-full bg-gradient-to-br ${moodInfo.bg} flex items-center justify-center text-xl shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all group-hover:shadow-[0_0_25px_rgba(244,114,182,0.8)]`}
        >
          {moodInfo.emoji}
        </div>

        {/* Badge de fecha */}
        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-[#0F0A1A] border-2 border-[#1a1a2e] rounded-full flex items-center justify-center text-xs text-lilac">
          {parseISO(entry.date).getDate()}
        </div>
      </motion.div>

      {/* Línea conectora hacia abajo */}
      <div
        className="absolute top-6 left-1/2 w-px bg-lilac/30"
        style={{ height: '60px', transform: 'translateX(-50%)' }}
      />

      {/* Sub-nodos (emojis encontrados en el contenido) */}
      {emojis.length > 0 && (
        <div
          className="absolute top-16 flex gap-2"
          style={{ left: `${offsetX}px` }}
        >
          {emojis.slice(0, 5).map((emoji, i) => (
            <motion.div
              key={i}
              className="w-6 h-6 rounded-full bg-gradient-to-br from-rosa to-lilac flex items-center justify-center text-sm shadow-[0_0_10px_rgba(244,114,182,0.3)]"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3 + i * 0.1 }}
            >
              {emoji}
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// Rama del árbol para un año
function YearBranch({ year, entries, onNodeClick, expandedNodes, toggleNode }) {
  const [isExpanded, setIsExpanded] = useState(true);
  const entryCount = entries.length;

  // Agrupar por mes
  const monthGroups = {};
  entries.forEach(entry => {
    const date = parseISO(entry.date);
    const month = getMonth(date);
    if (!monthGroups[month]) monthGroups[month] = [];
    monthGroups[month].push(entry);
  });

  const months = Object.keys(monthGroups).sort((a, b) => parseInt(a) - parseInt(b));

  return (
    <motion.div
      className="relative mb-12"
      initial={{ opacity: 0, x: -50 }}
      animate={{ opacity: 1, x: 0 }}
    >
      {/* Nodo raíz del año */}
      <div className="relative flex items-center gap-4 mb-6">
        <motion.div
          className="w-16 h-16 rounded-full bg-gradient-to-br from-mint to-lilac flex items-center justify-center text-2xl font-bold text-white shadow-[0_0_20px_rgba(244,114,182,0.5)] cursor-pointer"
          whileHover={{ scale: 1.1, rotate: 5 }}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {year}
        </motion.div>
        <div className="text-gray-300">
          <div className="font-medium">{entryCount} {entryCount === 1 ? 'entrada' : 'entradas'}</div>
          <div className="text-sm opacity-70">
            {months.map(m => MONTH_NAMES[parseInt(m)]).join(', ')}
          </div>
        </div>
      </div>

      {/* Línea vertical del año */}
      <div className="absolute top-8 left-8 w-px h-full bg-lilac/20" />

      {/* Meses */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            className="ml-16 space-y-8"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
          >
            {months.map(monthIndex => {
              const monthEntries = monthGroups[monthIndex];
              const monthName = MONTH_NAMES[parseInt(monthIndex)];

              return (
                <div key={monthIndex} className="relative">
                  {/* Header del mes */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rosa to-mint flex items-center justify-center text-sm font-bold text-white shadow-[0_0_15px_rgba(244,114,182,0.4)]">
                      {monthName}
                    </div>
                    <span className="text-gray-400 text-sm">
                      {monthEntries.length} {monthEntries.length === 1 ? 'entrada' : 'entradas'}
                    </span>
                  </div>

                  {/* Línea vertical del mes */}
                  <div className="absolute top-1 left-5 w-px h-full bg-lilac/10" />

                  {/* Entradas del mes */}
                  <div className="ml-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {monthEntries.map((entry, idx) => (
                      <TreeNode
                        key={entry.id}
                        entry={entry}
                        depth={idx}
                        onNodeClick={onNodeClick}
                        isExpanded={isExpanded}
                        expandedNodes={expandedNodes}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function MemoryTree({ user }) {
  const [entries, setEntries] = useState([]);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [expandedNodes, setExpandedNodes] = useState([]);
  const [viewMode, setViewMode] = useState('tree'); // 'tree' o 'gallery'
  const [filterMood, setFilterMood] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      loadEntries();
    }
  }, [user]);

  const loadEntries = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (error) throw error;
      setEntries(data || []);
    } catch (error) {
      logger.error('Error cargando entradas:', error);
    }
    setLoading(false);
  };

  const toggleNode = (nodeId) => {
    if (expandedNodes.includes(nodeId)) {
      setExpandedNodes(expandedNodes.filter(id => id !== nodeId));
    } else {
      setExpandedNodes([...expandedNodes, nodeId]);
    }
  };

  const handleNodeClick = (entry) => {
    setSelectedEntry(entry);
  };

  const closeDetail = () => {
    setSelectedEntry(null);
  };

  // Filtrar entradas por mood
  const filteredEntries = filterMood
    ? entries.filter(e => e.mood === filterMood)
    : entries;

  const yearGroups = groupEntriesByYear(filteredEntries);
  const years = Object.keys(yearGroups).sort((a, b) => parseInt(b) - parseInt(a));

  // Estadísticas de moods
  const moodStats = {};
  entries.forEach(e => {
    if (e.mood) {
      moodStats[e.mood] = (moodStats[e.mood] || 0) + 1;
    }
  });

  return (
    <div className="relative">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-rosa title-miha">
          🌳 Árbol de Recuerdos
        </h2>
        <div className="flex gap-2">
          {/* Filtro de moods */}
          <div className="flex gap-1">
            <button
              onClick={() => setFilterMood(null)}
              className={`px-2 py-1 rounded-lg text-xs transition-all ${
                filterMood === null
                  ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold'
                  : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
              }`}
            >
              Todos
            </button>
            {Object.entries(moodStats).map(([mood, count]) => {
              const info = MOOD_COLORS[mood];
              if (!info) return null;
              return (
                <button
                  key={mood}
                  onClick={() => setFilterMood(mood)}
                  className={`px-2 py-1 rounded-lg text-xs transition-all flex items-center gap-1 ${
                    filterMood === mood
                      ? `bg-gradient-to-r ${info.bg} text-white font-bold`
                      : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
                  }`}
                  title={`${count} entradas ${info.emoji}`}
                >
                  {info.emoji} {count}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Descripción */}
      <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4 mb-6">
        <p className="text-gray-300 text-sm">
          Cada entrada de tu diario es una rama en tu árbol de recuerdos.
          Las ramas brillan con los colores de tu estado de ánimo.
          Haz clic en cualquier entrada para ver su contenido completo.
        </p>
      </div>

      {/* Árbol de recuerdos */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-12 h-12 border-4 border-rosa border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-12 text-gray-500 border-2 border-dashed border-lilac/20 rounded-xl">
          <div className="text-5xl mb-4">🌳</div>
          <p className="text-lg mb-2">Tu árbol de recuerdos aún está vacío</p>
          <p className="text-sm opacity-60">
            Escribe entradas en tu diario y aparecerán aquí como ramas del árbol
          </p>
        </div>
      ) : (
        <div className="relative">
          {/* Línea central del árbol */}
          <div className="absolute top-0 bottom-0 left-8 w-px bg-lilac/20" />

          {/* Raíz del árbol */}
          <div className="relative mb-8">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-mint via-rosa to-lilac flex items-center justify-center text-3xl shadow-[0_0_30px_rgba(244,114,182,0.5)] mx-auto">
              🌸
            </div>
            <div className="text-center mt-2 text-gray-400 text-sm">
              {entries.length} momentos guardados
            </div>
          </div>

          {/* Ramas por año */}
          <div className="ml-4 space-y-4">
            {years.map(year => (
              <YearBranch
                key={year}
                year={year}
                entries={yearGroups[year]}
                onNodeClick={handleNodeClick}
                expandedNodes={expandedNodes}
                toggleNode={toggleNode}
              />
            ))}
          </div>
        </div>
      )}

      {/* Modal de detalle de entrada */}
      <AnimatePresence>
        {selectedEntry && (
          <motion.div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-rosa rounded-3xl p-8 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              {/* Header */}
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-16 h-16 rounded-full bg-gradient-to-br ${
                      MOOD_COLORS[selectedEntry.mood]?.bg || MOOD_COLORS.happy.bg
                    } flex items-center justify-center text-3xl shadow-[0_0_20px_rgba(244,114,182,0.5)]`}
                  >
                    {MOOD_COLORS[selectedEntry.mood]?.emoji || '😊'}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-rosa">
                      {format(parseISO(selectedEntry.date), 'EEEE, d MMMM yyyy', { locale: es })}
                    </h3>
                    <p className="text-gray-400 text-sm">
                      Estado de ánimo: {MOOD_COLORS[selectedEntry.mood]?.name || 'Desconocido'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeDetail}
                  className="text-gray-500 hover:text-rosa transition-colors text-2xl"
                >
                  ✕
                </button>
              </div>

              {/* Contenido */}
              <div
                className="text-gray-200 leading-relaxed mb-6"
                style={{ fontFamily: 'Caveat, cursive', fontSize: '16px' }}
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(selectedEntry.content) || '<p class="text-gray-500">Sin contenido...</p>',
                }}
              />

              {/* Medios adjuntos */}
              {selectedEntry.media && selectedEntry.media.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-sm font-medium text-gray-400 mb-3 flex items-center gap-2">
                    <span>📎</span> Medios adjuntos
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {selectedEntry.media.map((media, idx) => {
                      if (media.type === 'photo') {
                        return (
                          <div key={idx} className="rounded-xl overflow-hidden border-2 border-lilac/30">
                            <img src={media.url} alt={media.name} className="w-full h-24 object-cover" />
                          </div>
                        );
                      }
                      if (media.type === 'voice') {
                        return (
                          <div key={idx} className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-3 flex items-center gap-2">
                            <span className="text-lg">🎙️</span>
                            <span className="text-sm text-gray-300 truncate">{media.name}</span>
                          </div>
                        );
                      }
                      return null;
                    })}
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="mt-6 pt-4 border-t border-lilac/20 text-xs text-gray-600">
                Creada el {format(new Date(selectedEntry.created_at), 'dd/MM/yyyy')}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
