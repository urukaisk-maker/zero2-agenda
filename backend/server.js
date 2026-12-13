const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3001;
// DATA_DIR configurable: los tests usan un directorio temporal aislado
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');

// Secreto JWT: nunca usar un valor hardcodeado. En producción sin JWT_SECRET
// (o con el placeholder de .env.example) el servidor no arranca; en desarrollo
// usa una clave efímera (los tokens caducan al reiniciar).
const PLACEHOLDER_SECRET = 'cambia-esta-clave';
const SECRET_KEY = (() => {
  const secret = process.env.JWT_SECRET;
  const isUsable = typeof secret === 'string'
    && secret.length >= 32
    && !secret.startsWith(PLACEHOLDER_SECRET);
  if (isUsable) return secret;
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'FATAL: JWT_SECRET no está definido o sigue siendo un placeholder. ' +
      'Genera uno con `openssl rand -hex 32` y exporta JWT_SECRET antes de arrancar.'
    );
    process.exit(1);
  }
  console.warn('AVISO: JWT_SECRET no definido — usando clave efímera solo para desarrollo.');
  return crypto.randomBytes(32).toString('hex');
})();

// CORS restringido si se define CORS_ORIGIN (lista separada por comas),
// abierto por defecto con aviso en producción.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : {}));
if (!allowedOrigins.length && process.env.NODE_ENV === 'production') {
  console.warn('AVISO: CORS_ORIGIN no definido — el backend acepta peticiones de cualquier origen.');
}
app.use(express.json({ limit: '1mb' }));

const RESERVED_BODY_FIELDS = ['id', 'userId', 'createdAt', 'updatedAt'];

// Copia del body descartando campos reservados: evita que un PUT sobrescriba
// id/userId/createdAt (mass assignment).
function safeBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
  const clean = { ...body };
  RESERVED_BODY_FIELDS.forEach((k) => { delete clean[k]; });
  return clean;
}

async function ensureDataDir() {
  try { await fs.mkdir(DATA_DIR, { recursive: true }); } catch (error) { console.error('Error:', error); }
}

async function readJSON(filename) {
  try {
    const data = await fs.readFile(path.join(DATA_DIR, filename), 'utf8');
    return JSON.parse(data);
  } catch (error) { return []; }
}

async function writeJSON(filename, data) {
  await fs.writeFile(path.join(DATA_DIR, filename), JSON.stringify(data, null, 2));
}

const CATEGORIES = [
  { id: 'trabajo', name: 'Trabajo', color: '#FF6B6B', icon: '💼' },
  { id: 'personal', name: 'Personal', color: '#4ECDC4', icon: '👤' },
  { id: 'salud', name: 'Salud', color: '#45B7D1', icon: '🏥' },
  { id: 'finanzas', name: 'Finanzas', color: '#96CEB4', icon: '💰' },
  { id: 'estudio', name: 'Estudio', color: '#FFEAA7', icon: '📚' },
  { id: 'ocio', name: 'Ocio', color: '#DDA0DD', icon: '🎮' },
  { id: 'familia', name: 'Familia', color: '#F7DC6F', icon: '👨‍👩‍👧' },
  { id: 'otros', name: 'Otros', color: '#BB8FCE', icon: '📌' }
];

const HABIT_EMOJIS = ['💧', '🏃', '📖', '🧘', '🌙', '🌞', '💪', '🎯', '📝', '🎵'];

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.sendStatus(401);
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
}

// ===== AUTENTICACIÓN =====
app.post('/api/auth/register', async (req, res) => {
  try {
    await ensureDataDir();
    const users = await readJSON('users.json');
    const { username, password, email } = req.body || {};
    if (typeof username !== 'string' || !username.trim()) return res.status(400).json({ error: 'Usuario requerido' });
    if (typeof password !== 'string' || password.length < 4) return res.status(400).json({ error: 'Contraseña requerida (mínimo 4 caracteres)' });
    if (users.find(u => u.username === username)) return res.status(400).json({ error: 'Usuario ya existe' });
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = { id: Date.now().toString(), username, email, password: hashedPassword, createdAt: new Date().toISOString() };
    users.push(newUser);
    await writeJSON('users.json', users);
    const token = jwt.sign({ id: newUser.id, username }, SECRET_KEY, { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: newUser.id, username, email } });
  } catch (error) { res.status(500).json({ error: 'Error en registro' }); }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureDataDir();
    const users = await readJSON('users.json');
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    const user = users.find(u => u.username === username);
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(400).json({ error: 'Credenciales inválidas' });
    const token = jwt.sign({ id: user.id, username }, SECRET_KEY, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, username, email: user.email } });
  } catch (error) { res.status(500).json({ error: 'Error en login' }); }
});

// ===== CATEGORIAS =====
app.get('/api/categories', (req, res) => res.json(CATEGORIES));

// ===== EVENTOS =====
app.get('/api/events', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const events = await readJSON('events.json');
    const userEvents = events.filter(e => e.userId === req.user.id);
    res.json(userEvents);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/events', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const events = await readJSON('events.json');
    const newEvent = {
      id: Date.now().toString(), userId: req.user.id,
      title: req.body.title, description: req.body.description || '',
      date: req.body.date, time: req.body.time, category: req.body.category || 'otros',
      priority: req.body.priority || 'normal', completed: false,
      reminder: req.body.reminder || false, reminderTime: req.body.reminderTime || null,
      recurring: req.body.recurring || null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    events.push(newEvent);
    await writeJSON('events.json', events);
    res.status(201).json(newEvent);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.put('/api/events/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const events = await readJSON('events.json');
    const index = events.findIndex(e => e.id === req.params.id && e.userId === req.user.id);
    if (index === -1) return res.status(404).json({ error: 'No encontrado' });
    events[index] = { ...events[index], ...safeBody(req.body), updatedAt: new Date().toISOString() };
    await writeJSON('events.json', events);
    res.json(events[index]);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.delete('/api/events/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const events = await readJSON('events.json');
    const filtered = events.filter(e => !(e.id === req.params.id && e.userId === req.user.id));
    if (filtered.length === events.length) return res.status(404).json({ error: 'No encontrado' });
    await writeJSON('events.json', filtered);
    res.json({ message: 'Eliminado' });
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== DIARIO =====
app.get('/api/diary', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const entries = await readJSON('diary.json');
    const userEntries = entries.filter(e => e.userId === req.user.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(userEntries);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/diary', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const entries = await readJSON('diary.json');
    const existingIndex = entries.findIndex(e => e.userId === req.user.id && e.date === req.body.date);
    if (existingIndex !== -1) {
      entries[existingIndex] = { ...entries[existingIndex], ...safeBody(req.body), updatedAt: new Date().toISOString() };
    } else {
      entries.push({ id: Date.now().toString(), userId: req.user.id, ...safeBody(req.body), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    await writeJSON('diary.json', entries);
    res.status(201).json(entries[existingIndex >= 0 ? existingIndex : entries.length - 1]);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== TIME CAPSULES =====
app.get('/api/capsules', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const capsules = await readJSON('capsules.json');
    const userCapsules = capsules.filter(c => c.userId === req.user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    // Marcar cuáles están liberadas
    const now = new Date();
    const result = userCapsules.map(c => ({
      ...c,
      isUnlocked: new Date(c.unlockDate) <= now,
    }));
    res.json(result);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/capsules', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const capsules = await readJSON('capsules.json');
    const newCapsule = {
      id: Date.now().toString(),
      userId: req.user.id,
      content: req.body.content,
      unlockDate: req.body.unlockDate,
      isLocked: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    capsules.push(newCapsule);
    await writeJSON('capsules.json', capsules);
    res.status(201).json(newCapsule);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.put('/api/capsules/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const capsules = await readJSON('capsules.json');
    const index = capsules.findIndex(c => c.id === req.params.id && c.userId === req.user.id);
    if (index === -1) return res.status(404).json({ error: 'No encontrado' });
    capsules[index] = { ...capsules[index], ...safeBody(req.body), updatedAt: new Date().toISOString() };
    await writeJSON('capsules.json', capsules);
    res.json(capsules[index]);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.delete('/api/capsules/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const capsules = await readJSON('capsules.json');
    const filtered = capsules.filter(c => !(c.id === req.params.id && c.userId === req.user.id));
    if (filtered.length === capsules.length) return res.status(404).json({ error: 'No encontrado' });
    await writeJSON('capsules.json', filtered);
    res.json({ message: 'Eliminada' });
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== SLEEP TRACKING =====
app.get('/api/sleep', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const sleep = await readJSON('sleep.json');
    const userSleep = sleep.filter(s => s.userId === req.user.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(userSleep);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/sleep', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const sleep = await readJSON('sleep.json');
    const existingIndex = sleep.findIndex(s => s.userId === req.user.id && s.date === req.body.date);
    if (existingIndex !== -1) {
      sleep[existingIndex] = { ...sleep[existingIndex], ...safeBody(req.body), updatedAt: new Date().toISOString() };
    } else {
      sleep.push({ id: Date.now().toString(), userId: req.user.id, ...safeBody(req.body), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    await writeJSON('sleep.json', sleep);
    res.status(201).json(sleep[existingIndex >= 0 ? existingIndex : sleep.length - 1]);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== FINANZAS (KLAXO-COINS) =====
app.get('/api/finance/transactions', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const transactions = await readJSON('transactions.json');
    const userTransactions = transactions.filter(t => t.userId === req.user.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(userTransactions);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/finance/transactions', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const transactions = await readJSON('transactions.json');
    const newTransaction = {
      id: Date.now().toString(),
      userId: req.user.id,
      amount: req.body.amount,
      type: req.body.type, // 'income' o 'expense'
      category: req.body.category,
      description: req.body.description || '',
      date: req.body.date,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    transactions.push(newTransaction);
    await writeJSON('transactions.json', transactions);
    res.status(201).json(newTransaction);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.delete('/api/finance/transactions/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const transactions = await readJSON('transactions.json');
    const filtered = transactions.filter(t => !(t.id === req.params.id && t.userId === req.user.id));
    if (filtered.length === transactions.length) return res.status(404).json({ error: 'No encontrado' });
    await writeJSON('transactions.json', filtered);
    res.json({ message: 'Eliminada' });
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== METAS DE AHORRO =====
app.get('/api/finance/goals', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const goals = await readJSON('goals.json');
    const userGoals = goals.filter(g => g.userId === req.user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(userGoals);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/finance/goals', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const goals = await readJSON('goals.json');
    const newGoal = {
      id: Date.now().toString(),
      userId: req.user.id,
      name: req.body.name,
      targetAmount: req.body.targetAmount,
      currentAmount: req.body.currentAmount || 0,
      targetDate: req.body.targetDate,
      icon: req.body.icon || '💰',
      unlocked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    goals.push(newGoal);
    await writeJSON('goals.json', goals);
    res.status(201).json(newGoal);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.put('/api/finance/goals/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const goals = await readJSON('goals.json');
    const index = goals.findIndex(g => g.id === req.params.id && g.userId === req.user.id);
    if (index === -1) return res.status(404).json({ error: 'No encontrado' });
    goals[index] = { ...goals[index], ...safeBody(req.body), updatedAt: new Date().toISOString() };
    await writeJSON('goals.json', goals);
    res.json(goals[index]);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.delete('/api/finance/goals/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const goals = await readJSON('goals.json');
    const filtered = goals.filter(g => !(g.id === req.params.id && g.userId === req.user.id));
    if (filtered.length === goals.length) return res.status(404).json({ error: 'No encontrado' });
    await writeJSON('goals.json', filtered);
    res.json({ message: 'Eliminada' });
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== MISIONES =====
app.get('/api/missions', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const missions = await readJSON('missions.json');
    const userMissions = missions.filter(m => m.userId === req.user.id);
    res.json(userMissions);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/missions', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const missions = await readJSON('missions.json');
    const newMission = {
      id: Date.now().toString(), userId: req.user.id,
      title: req.body.title, description: req.body.description || '',
      type: req.body.type || 'daily', status: 'pending',
      reward: req.body.reward || 10, dueDate: req.body.dueDate || null,
      createdAt: new Date().toISOString()
    };
    missions.push(newMission);
    await writeJSON('missions.json', missions);
    res.status(201).json(newMission);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.put('/api/missions/:id', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const missions = await readJSON('missions.json');
    const index = missions.findIndex(m => m.id === req.params.id && m.userId === req.user.id);
    if (index === -1) return res.status(404).json({ error: 'No encontrado' });
    missions[index] = { ...missions[index], ...safeBody(req.body) };
    await writeJSON('missions.json', missions);
    res.json(missions[index]);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== HÁBITOS =====
app.get('/api/habits', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const habits = await readJSON('habits.json');
    const userHabits = habits.filter(h => h.userId === req.user.id);
    res.json(userHabits);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/habits', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const habits = await readJSON('habits.json');
    const newHabit = {
      id: Date.now().toString(), userId: req.user.id,
      name: req.body.name, emoji: req.body.emoji || HABIT_EMOJIS[Math.floor(Math.random() * HABIT_EMOJIS.length)],
      target: req.body.target || 1, unit: req.body.unit || 'veces',
      streak: 0, lastCompleted: null, completedDates: [],
      createdAt: new Date().toISOString()
    };
    habits.push(newHabit);
    await writeJSON('habits.json', habits);
    res.status(201).json(newHabit);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.put('/api/habits/:id/complete', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const habits = await readJSON('habits.json');
    const index = habits.findIndex(h => h.id === req.params.id && h.userId === req.user.id);
    if (index === -1) return res.status(404).json({ error: 'No encontrado' });
    const habit = habits[index];
    const today = new Date().toISOString().split('T')[0];
    if (!habit.completedDates.includes(today)) {
      const previousLastCompleted = habit.lastCompleted;
      habit.completedDates.push(today);
      habit.lastCompleted = today;
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];
      // Racha solo si el último completado fue ayer; si hubo un hueco, se reinicia.
      habit.streak = previousLastCompleted === yesterdayStr ? habit.streak + 1 : 1;
    }
    await writeJSON('habits.json', habits);
    res.json(habit);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== COCINA =====
app.get('/api/recipes', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const recipes = await readJSON('recipes.json');
    const userRecipes = recipes.filter(r => r.userId === req.user.id);
    res.json(userRecipes);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.post('/api/recipes', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const recipes = await readJSON('recipes.json');
    const newRecipe = {
      id: Date.now().toString(), userId: req.user.id,
      name: req.body.name, ingredients: req.body.ingredients || [],
      instructions: req.body.instructions || [], prepTime: req.body.prepTime || 0,
      difficulty: req.body.difficulty || 'fácil', category: req.body.category || 'otros',
      createdAt: new Date().toISOString()
    };
    recipes.push(newRecipe);
    await writeJSON('recipes.json', recipes);
    res.status(201).json(newRecipe);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== ESTADÍSTICAS =====
app.get('/api/stats', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const events = await readJSON('events.json');
    const missions = await readJSON('missions.json');
    const habits = await readJSON('habits.json');
    const diary = await readJSON('diary.json');
    const recipes = await readJSON('recipes.json');

    const userEvents = events.filter(e => e.userId === req.user.id);
    const userMissions = missions.filter(m => m.userId === req.user.id);
    const userHabits = habits.filter(h => h.userId === req.user.id);
    const userDiary = diary.filter(d => d.userId === req.user.id);
    const userRecipes = recipes.filter(r => r.userId === req.user.id);

    const total = userEvents.length;
    const completed = userEvents.filter(e => e.completed).length;
    const byCategory = {};
    CATEGORIES.forEach(cat => { byCategory[cat.id] = userEvents.filter(e => e.category === cat.id).length; });
    const byPriority = { high: 0, normal: 0, low: 0 };
    userEvents.forEach(e => { byPriority[e.priority] = (byPriority[e.priority] || 0) + 1; });

    const completedMissions = userMissions.filter(m => m.status === 'completed').length;
    const totalHabits = userHabits.length;
    const totalStreak = userHabits.reduce((sum, h) => sum + h.streak, 0);
    const diaryEntries = userDiary.length;
    const totalRecipes = userRecipes.length;

    res.json({
      total, completed, pending: total - completed,
      byCategory, byPriority,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      missions: { total: userMissions.length, completed: completedMissions },
      habits: { total: totalHabits, streak: totalStreak },
      diary: { entries: diaryEntries },
      recipes: { total: totalRecipes }
    });
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

// ===== EXPORTACIÓN =====
app.get('/api/export', authenticateToken, async (req, res) => {
  try {
    await ensureDataDir();
    const events = await readJSON('events.json');
    const userEvents = events.filter(e => e.userId === req.user.id);
    res.json(userEvents);
  } catch (error) { res.status(500).json({ error: 'Error' }); }
});

app.listen(PORT, '0.0.0.0', () => console.log(`Servidor backend corriendo en puerto ${PORT}`));