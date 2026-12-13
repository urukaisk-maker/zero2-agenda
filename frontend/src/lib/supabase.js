import { createClient } from '@supabase/supabase-js';

// Configuración de Supabase
// Si no tienes Supabase configurado, la app usará datos mock/localStorage
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Solo crear cliente si tenemos configuración válida
const hasValidConfig = supabaseUrl && 
  supabaseUrl !== 'https://your-project.supabase.co' && 
  supabaseUrl !== 'https://tu-proyecto.supabase.co' &&
  supabaseUrl.startsWith('https://') &&
  supabaseUrl.includes('.supabase.co');

export const supabase = hasValidConfig 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Indicador de si Supabase está disponible
export const isSupabaseAvailable = hasValidConfig;

// Sin Supabase configurado solo se permite el modo demo (mock/localStorage) en
// desarrollo, o en producción si se activa explícitamente con VITE_DEMO_MODE=true.
// Así, olvidar las variables de entorno en producción NO crea usuarios falsos.
export const isDemoMode = !hasValidConfig &&
  (!import.meta.env.PROD || import.meta.env.VITE_DEMO_MODE === 'true');

export const SUPABASE_MISSING_MSG =
  'Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY y recompila' +
  (import.meta.env.PROD ? ' (o activa VITE_DEMO_MODE=true para modo demo).' : '.');

// Funciones de autenticación
export const auth = {
  signUp: async (email, password, username) => {
    if (!supabase) {
      if (!isDemoMode) return { data: null, error: { message: SUPABASE_MISSING_MSG } };
      // Fallback: crear usuario mock en localStorage
      const mockUser = {
        id: 'mock-user-' + Date.now(),
        email,
        user_metadata: { username, avatar_url: null },
        created_at: new Date().toISOString(),
      };
      localStorage.setItem('mockUser', JSON.stringify(mockUser));
      localStorage.setItem('mockSession', JSON.stringify({
        access_token: 'mock-token',
        user: mockUser,
      }));
      return { data: { user: mockUser, session: { access_token: 'mock-token' } }, error: null };
    }
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username } }
    });
    return { data, error };
  },

  signIn: async (email, password) => {
    if (!supabase) {
      if (!isDemoMode) return { data: null, error: { message: SUPABASE_MISSING_MSG } };
      // Fallback: usuario mock
      const mockUser = {
        id: 'mock-user-' + Date.now(),
        email,
        user_metadata: { username: email.split('@')[0], avatar_url: null },
        created_at: new Date().toISOString(),
      };
      localStorage.setItem('mockUser', JSON.stringify(mockUser));
      localStorage.setItem('mockSession', JSON.stringify({
        access_token: 'mock-token',
        user: mockUser,
      }));
      return { data: { user: mockUser, session: { access_token: 'mock-token' } }, error: null };
    }
    
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    return { data, error };
  },

  signOut: async () => {
    if (!supabase) {
      localStorage.removeItem('mockUser');
      localStorage.removeItem('mockSession');
      return { error: null };
    }
    
    const { error } = await supabase.auth.signOut();
    return { error };
  },

  getUser: async () => {
    if (!supabase) {
      if (!isDemoMode) return null;
      const mockUser = localStorage.getItem('mockUser');
      if (!mockUser) return null;
      try {
        return JSON.parse(mockUser);
      } catch {
        return null;
      }
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  },

  onAuthStateChange: (callback) => {
    if (!supabase) {
      if (!isDemoMode) {
        callback('SIGNED_OUT', null);
        return { data: { subscription: { unsubscribe: () => {} } } };
      }
      // Simular cambio de estado con localStorage
      const checkAuth = () => {
        const user = localStorage.getItem('mockUser');
        let parsed = null;
        if (user) {
          try { parsed = JSON.parse(user); } catch { parsed = null; }
        }
        callback('SIGNED_IN', parsed);
      };
      checkAuth();
      return { data: { subscription: { unsubscribe: () => {} } } };
    }
    
    return supabase.auth.onAuthStateChange(callback);
  }
};

// Funciones de base de datos con fallback a localStorage
export const db = {
  // Eventos
  getEvents: async (userId) => {
    if (!supabase) {
      const events = JSON.parse(localStorage.getItem(`events_${userId}`) || '[]');
      return { data: events, error: null };
    }
    
    const { data, error } = await supabase
      .from('events').select('*').eq('user_id', userId).order('date', { ascending: true });
    return { data, error };
  },

  createEvent: async (event) => {
    if (!supabase) {
      const events = JSON.parse(localStorage.getItem(`events_${event.user_id}`) || '[]');
      const newEvent = { ...event, id: Date.now() };
      events.push(newEvent);
      localStorage.setItem(`events_${event.user_id}`, JSON.stringify(events));
      return { data: [newEvent], error: null };
    }
    
    const { data, error } = await supabase.from('events').insert(event).select();
    return { data, error };
  },

  updateEvent: async (id, updates) => {
    if (!supabase) {
      // Buscar en todos los eventos del usuario
      const userId = updates.user_id;
      const events = JSON.parse(localStorage.getItem(`events_${userId}`) || '[]');
      const updated = events.map(e => e.id === id ? { ...e, ...updates } : e);
      localStorage.setItem(`events_${userId}`, JSON.stringify(updated));
      return { data: updated.filter(e => e.id === id), error: null };
    }
    
    const { data, error } = await supabase.from('events').update(updates).eq('id', id).select();
    return { data, error };
  },

  deleteEvent: async (id) => {
    if (!supabase) {
      // Buscar y eliminar en todos los eventos
      const keys = Object.keys(localStorage).filter(k => k.startsWith('events_'));
      keys.forEach(key => {
        const events = JSON.parse(localStorage.getItem(key) || '[]');
        const filtered = events.filter(e => e.id !== id);
        localStorage.setItem(key, JSON.stringify(filtered));
      });
      return { error: null };
    }
    
    const { error } = await supabase.from('events').delete().eq('id', id);
    return { error };
  },

  // Diario
  getDiaryEntries: async (userId) => {
    if (!supabase) {
      const entries = JSON.parse(localStorage.getItem(`diary_${userId}`) || '[]');
      return { data: entries, error: null };
    }
    
    const { data, error } = await supabase
      .from('diary_entries').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    return { data, error };
  },

  createDiaryEntry: async (entry) => {
    if (!supabase) {
      const entries = JSON.parse(localStorage.getItem(`diary_${entry.user_id}`) || '[]');
      const newEntry = { ...entry, id: Date.now() };
      entries.push(newEntry);
      localStorage.setItem(`diary_${entry.user_id}`, JSON.stringify(entries));
      return { data: [newEntry], error: null };
    }
    
    const { data, error } = await supabase.from('diary_entries').insert(entry).select();
    return { data, error };
  },

  // Misiones
  getMissions: async (userId) => {
    if (!supabase) {
      const missions = JSON.parse(localStorage.getItem(`missions_${userId}`) || '[]');
      return { data: missions, error: null };
    }
    
    const { data, error } = await supabase.from('missions').select('*').eq('user_id', userId);
    return { data, error };
  },

  createMission: async (mission) => {
    if (!supabase) {
      const missions = JSON.parse(localStorage.getItem(`missions_${mission.user_id}`) || '[]');
      const newMission = { ...mission, id: Date.now() };
      missions.push(newMission);
      localStorage.setItem(`missions_${mission.user_id}`, JSON.stringify(missions));
      return { data: [newMission], error: null };
    }
    
    const { data, error } = await supabase.from('missions').insert(mission).select();
    return { data, error };
  },

  // Hábitos
  getHabits: async (userId) => {
    if (!supabase) {
      const habits = JSON.parse(localStorage.getItem(`habits_${userId}`) || '[]');
      return { data: habits, error: null };
    }
    
    const { data, error } = await supabase.from('habits').select('*').eq('user_id', userId);
    return { data, error };
  },

  createHabit: async (habit) => {
    if (!supabase) {
      const habits = JSON.parse(localStorage.getItem(`habits_${habit.user_id}`) || '[]');
      const newHabit = { ...habit, id: Date.now() };
      habits.push(newHabit);
      localStorage.setItem(`habits_${habit.user_id}`, JSON.stringify(habits));
      return { data: [newHabit], error: null };
    }
    
    const { data, error } = await supabase.from('habits').insert(habit).select();
    return { data, error };
  },

  // Recetas
  getRecipes: async (userId) => {
    if (!supabase) {
      const recipes = JSON.parse(localStorage.getItem(`recipes_${userId}`) || '[]');
      return { data: recipes, error: null };
    }
    
    const { data, error } = await supabase.from('recipes').select('*').eq('user_id', userId);
    return { data, error };
  },

  createRecipe: async (recipe) => {
    if (!supabase) {
      const recipes = JSON.parse(localStorage.getItem(`recipes_${recipe.user_id}`) || '[]');
      const newRecipe = { ...recipe, id: Date.now() };
      recipes.push(newRecipe);
      localStorage.setItem(`recipes_${recipe.user_id}`, JSON.stringify(recipes));
      return { data: [newRecipe], error: null };
    }
    
    const { data, error } = await supabase.from('recipes').insert(recipe).select();
    return { data, error };
  }
};

// Funciones para APIs externas
export const api = {
  // Spoonacular API para recetas
  searchRecipes: async (query) => {
    const apiKey = import.meta.env.VITE_SPOONACULAR_API_KEY || 'YOUR_API_KEY';
    try {
      const response = await fetch(
        `https://api.spoonacular.com/recipes/complexSearch?apiKey=${apiKey}&query=${encodeURIComponent(query)}&number=10`
      );
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching recipes:', error);
      return { results: [] };
    }
  },

  getRecipeById: async (id) => {
    const apiKey = import.meta.env.VITE_SPOONACULAR_API_KEY || 'YOUR_API_KEY';
    try {
      const response = await fetch(
        `https://api.spoonacular.com/recipes/${id}/information?apiKey=${apiKey}`
      );
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching recipe:', error);
      return null;
    }
  },

  // LibreTranslate para traducción
  translateText: async (text, targetLang = 'es') => {
    const libreTranslateUrl = import.meta.env.VITE_LIBRETRANSLATE_URL || 'https://libretranslate.com';
    try {
      const response = await fetch(`${libreTranslateUrl}/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: text,
          source: 'en',
          target: targetLang,
          format: 'text'
        })
      });
      const data = await response.json();
      return data.translatedText;
    } catch (error) {
      console.error('Error translating text:', error);
      return text;
    }
  }
};
