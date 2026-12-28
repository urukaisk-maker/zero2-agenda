import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import MihaPet, { useMiha } from '../components/MihaPet';
import { openMihaAIWithPrompt } from '../lib/aiClient';
import { readLS } from '../lib/safeStorage';
import logger from '../lib/logger';

const STATUS_OPTIONS = [
  { id: 'idea', label: '💡 Idea', badge: 'bg-lilac/20 text-lilac border-lilac/40' },
  { id: 'in_progress', label: '🚀 En progreso', badge: 'bg-mint/20 text-mint border-mint/40' },
  { id: 'review', label: '✨ Revisión', badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
  { id: 'done', label: '✅ Completado', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
];

const CATEGORY_OPTIONS = [
  { id: 'peluqueria', label: '✂️ Peluquería' },
  { id: 'web', label: '🌐 Web Miha.es' },
  { id: 'personal', label: '🌸 Personal' },
  { id: 'finanzas', label: '💰 Finanzas' },
];

const STARTER_PROJECTS = [
  {
    title: 'Lanzar mi web profesional miha.es',
    description: 'Preparar portfolio de peluquería, servicios, horarios y enlace directo de citas.',
    category: 'web',
    status: 'in_progress',
    priority: 'alta',
    due_date: '',
    tasks: [
      { id: 't1', text: 'Elegir 6 fotos de mejores trabajos en el Lookbook', done: true },
      { id: 't2', text: 'Definir carta de precios y servicios de color', done: false },
      { id: 't3', text: 'Publicar en el dominio miha.es', done: false },
    ],
  },
  {
    title: 'Menú de tratamientos de keratina y botox capilar',
    description: 'Diseñar fichas técnicas con tiempos de exposición, productos y precios.',
    category: 'peluqueria',
    status: 'idea',
    priority: 'media',
    due_date: '',
    tasks: [
      { id: 't4', text: 'Revisar INCI de mascarillas y proteínas en Estudio Peluquería', done: false },
      { id: 't5', text: 'Calcular coste por servicio', done: false },
    ],
  },
];

export default function Proyectos() {
  const { user } = useAuth();
  const miha = useMiha();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [newTaskInputs, setNewTaskInputs] = useState({});
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'peluqueria',
    status: 'idea',
    priority: 'media',
    due_date: '',
    initialTasks: '',
  });

  const localKey = `miha_projects_${user?.id || 'default'}`;

  useEffect(() => {
    loadProjects();
  }, [user]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      if (supabase && user) {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error) {
          if (data && data.length > 0) {
            setProjects(data);
            setLoading(false);
            return;
          }
          // Crear proyectos iniciales de bienvenida la primera vez
          const seedRows = STARTER_PROJECTS.map((p) => ({ ...p, user_id: user.id }));
          const { data: inserted } = await supabase.from('projects').insert(seedRows).select();
          setProjects(inserted || seedRows);
          setLoading(false);
          return;
        }
      }

      const local = readLS(localKey, null);
      if (local && local.length > 0) {
        setProjects(local);
      } else {
        const fallback = STARTER_PROJECTS.map((p, idx) => ({ ...p, id: `local-${idx}` }));
        localStorage.setItem(localKey, JSON.stringify(fallback));
        setProjects(fallback);
      }
    } catch (err) {
      logger.error('Error cargando proyectos:', err);
    } finally {
      setLoading(false);
    }
  };

  const persistLocal = (updated) => {
    try {
      localStorage.setItem(localKey, JSON.stringify(updated));
    } catch { /* almacenamiento no disponible: se ignora */ }
  };

  const createProject = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    const tasks = formData.initialTasks
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text, i) => ({ id: `${Date.now()}-${i}`, text, done: false }));

    const payload = {
      user_id: user?.id,
      title: formData.title.trim(),
      description: formData.description.trim(),
      category: formData.category,
      status: formData.status,
      priority: formData.priority,
      due_date: formData.due_date || null,
      tasks,
    };

    try {
      if (supabase && user) {
        const { data, error } = await supabase.from('projects').insert(payload).select();
        if (error) throw error;
        if (!data?.[0]) throw new Error('Supabase no devolvió la fila creada');
        setProjects((prev) => [data[0], ...prev]);
        miha.setHappy(`¡Proyecto "${data[0].title}" creado! 🚀`);
      } else {
        const localRow = { ...payload, id: `proj-${Date.now()}` };
        const updated = [localRow, ...projects];
        setProjects(updated);
        persistLocal(updated);
        miha.setHappy(`¡Proyecto "${localRow.title}" guardado! 🚀`);
      }
      setFormData({
        title: '',
        description: '',
        category: 'peluqueria',
        status: 'idea',
        priority: 'media',
        due_date: '',
        initialTasks: '',
      });
      setShowForm(false);
    } catch (err) {
      // No se limpia el formulario: el proyecto no se ha creado y se puede reintentar.
      logger.error('Error creando proyecto:', err);
      miha.setConcerned('❌ No se ha podido crear el proyecto en la nube. El formulario se ha conservado: inténtalo de nuevo.');
    }
  };

  const updateProject = async (projectId, patch) => {
    const prevProjects = projects;
    const updated = projects.map((p) => (p.id === projectId ? { ...p, ...patch } : p));
    setProjects(updated);
    persistLocal(updated);

    if (supabase && user && !String(projectId).startsWith('local-') && !String(projectId).startsWith('proj-')) {
      const { error } = await supabase.from('projects').update(patch).eq('id', projectId);
      if (error) {
        logger.error('Error actualizando proyecto:', error);
        setProjects(prevProjects);
        persistLocal(prevProjects);
        miha.setConcerned('❌ No se pudo guardar el cambio en la nube; se ha restaurado el estado anterior.');
        return false;
      }
    }
    return true;
  };

  const toggleSubtask = async (project, taskId) => {
    const nextTasks = (project.tasks || []).map((t) =>
      t.id === taskId ? { ...t, done: !t.done } : t
    );
    await updateProject(project.id, { tasks: nextTasks });
  };

  const addSubtask = async (project) => {
    const text = (newTaskInputs[project.id] || '').trim();
    if (!text) return;
    const nextTasks = [...(project.tasks || []), { id: `${Date.now()}`, text, done: false }];
    const ok = await updateProject(project.id, { tasks: nextTasks });
    if (ok) setNewTaskInputs((prev) => ({ ...prev, [project.id]: '' }));
  };

  const deleteProject = async (projectId) => {
    const prevProjects = projects;
    const updated = projects.filter((p) => p.id !== projectId);
    setProjects(updated);
    persistLocal(updated);

    if (supabase && user && !String(projectId).startsWith('local-') && !String(projectId).startsWith('proj-')) {
      const { error } = await supabase.from('projects').delete().eq('id', projectId);
      if (error) {
        logger.error('Error borrando proyecto:', error);
        setProjects(prevProjects);
        persistLocal(prevProjects);
        miha.setConcerned('❌ No se pudo borrar el proyecto en la nube; se ha restaurado. Inténtalo de nuevo.');
      }
    }
  };

  const filtered = projects.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
    return true;
  });

  const stats = {
    total: projects.length,
    active: projects.filter((p) => p.status === 'in_progress').length,
    done: projects.filter((p) => p.status === 'done').length,
  };

  return (
    <div className="max-w-6xl mx-auto p-4 pb-28">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-6 bg-gradient-to-r from-[#1a1a2e]/85 via-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-lilac/40 rounded-2xl p-6">
        <div className="text-center md:text-left">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-lilac/20 text-lilac border border-lilac/40 mb-2">
            📋 Metas y Proyectos · Miha Casimiro Marín
          </span>
          <h1 className="text-3xl md:text-4xl font-bold title-miha">
            Tablero de Proyectos
          </h1>
          <p className="text-gray-300 text-sm mt-1">
            Organiza tus ideas para el salón, tu web miha.es y tus metas personales paso a paso.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() =>
              openMihaAIWithPrompt(
                'Ayúdame a desglosar en pasos concretos el próximo hito para mi marca miha.es y mi salón de peluquería.'
              )
            }
            className="px-4 py-3 rounded-xl bg-[#0F0A1A]/70 border border-mint/40 text-mint font-semibold text-sm hover:bg-mint/10 transition-all"
          >
            ✨ Ideas con Miha IA
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm shadow-[0_0_15px_rgba(244,114,182,0.4)]"
          >
            {showForm ? 'Cerrar' : '+ Nuevo Proyecto'}
          </button>
          <div className="hidden sm:block">
            <MihaPet mood={miha.mood} showMessage={true} customMessage={miha.message} />
          </div>
        </div>
      </div>

      {/* Resumen rápido */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-[#1a1a2e]/80 border border-mint/30 rounded-2xl p-4 text-center">
          <div className="text-2xl font-bold text-mint">{stats.total}</div>
          <div className="text-xs text-gray-400">Proyectos totales</div>
        </div>
        <div className="bg-[#1a1a2e]/80 border border-rosa/30 rounded-2xl p-4 text-center">
          <div className="text-2xl font-bold text-rosa">{stats.active}</div>
          <div className="text-xs text-gray-400">En progreso</div>
        </div>
        <div className="bg-[#1a1a2e]/80 border border-lilac/30 rounded-2xl p-4 text-center">
          <div className="text-2xl font-bold text-lilac">{stats.done}</div>
          <div className="text-xs text-gray-400">Completados</div>
        </div>
      </div>

      {/* Formulario Nuevo Proyecto */}
      {showForm && (
        <form
          onSubmit={createProject}
          className="bg-[#1a1a2e]/90 border-2 border-mint/40 rounded-2xl p-5 mb-6 space-y-3"
        >
          <h2 className="text-xl font-bold text-mint">✨ Crear nuevo proyecto</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Nombre del proyecto *"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              className="!mb-0"
            />
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="!mb-0"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="!mb-0"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="!mb-0"
              >
                <option value="alta">🔥 Alta</option>
                <option value="media">⭐ Media</option>
                <option value="baja">🌿 Baja</option>
              </select>
              <input
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                className="!mb-0"
              />
            </div>
          </div>
          <textarea
            placeholder="Descripción u objetivo..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={2}
            className="!mb-0"
          />
          <textarea
            placeholder="Tareas iniciales (una por línea, opcional)"
            value={formData.initialTasks}
            onChange={(e) => setFormData({ ...formData, initialTasks: e.target.value })}
            rows={3}
            className="!mb-0"
          />
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
          >
            Guardar Proyecto
          </button>
        </form>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setStatusFilter('all')}
          className={`px-3 py-1.5 rounded-full text-xs border ${
            statusFilter === 'all' ? 'bg-mint/20 border-mint text-mint' : 'bg-[#1a1a2e]/70 border-white/10 text-gray-300'
          }`}
        >
          Todos los estados
        </button>
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setStatusFilter(s.id)}
            className={`px-3 py-1.5 rounded-full text-xs border ${
              statusFilter === s.id ? 'bg-rosa/20 border-rosa text-rosa' : 'bg-[#1a1a2e]/70 border-white/10 text-gray-300'
            }`}
          >
            {s.label}
          </button>
        ))}
        <span className="mx-1 text-gray-600">|</span>
        <button
          onClick={() => setCategoryFilter('all')}
          className={`px-3 py-1.5 rounded-full text-xs border ${
            categoryFilter === 'all' ? 'bg-lilac/20 border-lilac text-lilac' : 'bg-[#1a1a2e]/70 border-white/10 text-gray-300'
          }`}
        >
          Todas las áreas
        </button>
        {CATEGORY_OPTIONS.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategoryFilter(c.id)}
            className={`px-3 py-1.5 rounded-full text-xs border ${
              categoryFilter === c.id ? 'bg-lilac/20 border-lilac text-lilac' : 'bg-[#1a1a2e]/70 border-white/10 text-gray-300'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Lista de Proyectos */}
      {loading ? (
        <div className="text-center py-12 text-gray-300">Cargando proyectos...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-400 bg-[#1a1a2e]/60 rounded-2xl border border-white/10">
          No hay proyectos en este filtro. ¡Crea uno nuevo arriba!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((project) => {
            const tasks = project.tasks || [];
            const doneCount = tasks.filter((t) => t.done).length;
            const pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
            const cat = CATEGORY_OPTIONS.find((c) => c.id === project.category);

            return (
              <motion.div
                key={project.id}
                whileHover={{ y: -3 }}
                className="bg-[#1a1a2e]/85 border border-lilac/35 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/10 text-gray-200">
                        {cat?.label || '🌸 Personal'}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-rosa/15 text-rosa">
                        Prioridad {project.priority || 'media'}
                      </span>
                      {project.due_date && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-mint/15 text-mint">
                          📅 {project.due_date}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => deleteProject(project.id)}
                      className="text-xs text-red-400 hover:text-red-300 px-1"
                      title="Eliminar proyecto"
                    >
                      ✕
                    </button>
                  </div>

                  <h3 className="text-xl font-bold text-white">{project.title}</h3>
                  {project.description && (
                    <p className="text-xs text-gray-300 mt-1">{project.description}</p>
                  )}

                  {/* Progreso */}
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-gray-400 mb-1">
                      <span>Progreso ({doneCount}/{tasks.length})</span>
                      <span className="text-mint font-bold">{pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-[#0F0A1A] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-mint to-rosa transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Checklist */}
                  <div className="mt-4 space-y-2">
                    {tasks.map((task) => (
                      <label
                        key={task.id}
                        className="flex items-center gap-2.5 text-sm cursor-pointer bg-[#0F0A1A]/60 px-3 py-2 rounded-xl border border-white/5 hover:border-mint/30"
                      >
                        <input
                          type="checkbox"
                          checked={!!task.done}
                          onChange={() => toggleSubtask(project, task.id)}
                          className="!w-4 !h-4 !m-0 accent-[#7FEFBD]"
                        />
                        <span className={task.done ? 'line-through text-gray-500' : 'text-gray-200'}>
                          {task.text}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Añadir subtarea + cambiar estado */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Añadir paso..."
                      value={newTaskInputs[project.id] || ''}
                      onChange={(e) =>
                        setNewTaskInputs((prev) => ({ ...prev, [project.id]: e.target.value }))
                      }
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSubtask(project))}
                      className="!mb-0 !py-2 text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => addSubtask(project)}
                      className="px-3 py-2 rounded-xl bg-mint/20 text-mint text-xs font-bold hover:bg-mint/30"
                    >
                      + Paso
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_OPTIONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateProject(project.id, { status: s.id })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] border transition-all ${
                          project.status === s.id
                            ? s.badge
                            : 'bg-[#0F0A1A]/50 border-white/10 text-gray-400 hover:text-white'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
