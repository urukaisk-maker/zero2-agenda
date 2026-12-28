import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths, parseISO, getMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '../lib/supabase';
import { useMiha } from './MihaPet';
import {
  FINANCE_PIN_KEY,
  getStoredPinHash,
  hasPinConfigured,
  savePinHash,
  verifyPin as verifyVisualPin,
} from '../lib/pinLock';
import logger from '../lib/logger';

// Categorías con iconos de Miha
const CATEGORIES = [
  { id: 'food', name: 'Comida', emoji: '🍜', color: 'from-mint to-lilac', icon: 'bowl' },
  { id: 'entertainment', name: 'Ocio', emoji: '🍿', color: 'from-lilac to-rosa', icon: 'popcorn' },
  { id: 'clothing', name: 'Ropa', emoji: '👗', color: 'from-rosa to-mint', icon: 'dress' },
  { id: 'transport', name: 'Transporte', emoji: '🚗', color: 'from-mint to-rosa', icon: 'car' },
  { id: 'health', name: 'Salud', emoji: '🏥', color: 'from-lilac to-mint', icon: 'heart' },
  { id: 'shopping', name: 'Compras', emoji: '🛍️', color: 'from-rosa to-lilac', icon: 'shopping' },
  { id: 'other', name: 'Otros', emoji: '📌', color: 'from-gray-400 to-lilac', icon: 'pin' },
];

// Fondos especiales de Zero Two desbloqueados
const SPECIAL_BACKGROUNDS = [
  { id: 'zero-two-sunset', name: 'Atardecer de Zero Two', emoji: '🌅', description: 'Un atardecer rosado con las siluetas de las montañas' },
  { id: 'strelizia-interior', name: 'Interior de Strelizia', emoji: '🚀', description: 'El interior de la nave con luces azules y rosas' },
  { id: 'sakura-field', name: 'Campo de Cerezos', emoji: '🌸', description: 'Un campo de flores de cerezo bajo el sol' },
  { id: 'franxx-cockpit', name: 'Cabina de FranXX', emoji: '⚡', description: 'El asiento de piloto con controles luminosos' },
  { id: 'zero-two-smile', name: 'Sonrisa de Zero Two', emoji: '😊', description: 'Un retrato de Zero Two sonriendo' },
];

// Bloqueo visual de finanzas: el PIN lo fija la usuaria en este navegador
// (hash en localStorage, ver lib/pinLock.js). Sin PIN compartido en el código.

export default function KlaxoCoins({ user, miha: propMiha }) {
  const internalMiha = useMiha();
  const miha = propMiha || internalMiha;
  const [transactions, setTransactions] = useState([]);
  const [goals, setGoals] = useState([]);
  const [showAddTransaction, setShowAddTransaction] = useState(false);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [showLockModal, setShowLockModal] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [activeTab, setActiveTab] = useState('transactions');
  const [newTransaction, setNewTransaction] = useState({
    amount: '',
    type: 'expense',
    category: 'food',
    description: '',
    date: format(new Date(), 'yyyy-MM-dd'),
  });
  const [newGoal, setNewGoal] = useState({
    name: '',
    targetAmount: '',
    targetDate: '',
    icon: '💰',
  });
  const [loading, setLoading] = useState(false);

  // Cargar estado de bloqueo desde localStorage
  useEffect(() => {
    const locked = localStorage.getItem('klaxoCoinsLocked') === 'true';
    setIsLocked(locked);
  }, []);

  // Cargar datos
  useEffect(() => {
    if (user && !isLocked) {
      loadTransactions();
      loadGoals();
    }
  }, [user, isLocked]);

  const loadTransactions = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (error) throw error;
      setTransactions(data || []);
    } catch (error) {
      logger.error('Error cargando transacciones:', error);
    }
  };

  const loadGoals = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setGoals(data || []);
    } catch (error) {
      logger.error('Error cargando metas:', error);
    }
  };

  // Verificar PIN visual. Primera vez: el PIN introducido se guarda (hash).
  const verifyPin = () => {
    if (pinInput.length < 4) {
      miha.setConcerned('PIN incompleto... debe tener 4 dígitos');
      setPinInput('');
      return;
    }
    const storedHash = getStoredPinHash(FINANCE_PIN_KEY);
    if (!storedHash) savePinHash(FINANCE_PIN_KEY, pinInput);
    if (!storedHash || verifyVisualPin(pinInput, storedHash)) {
      setIsLocked(false);
      setShowLockModal(false);
      setPinInput('');
      localStorage.setItem('klaxoCoinsLocked', 'false');
      miha.setHappy('¡Bienvenida al reino de Klaxo-coins, Darling! 💰');
    } else {
      miha.setConcerned('PIN incorrecto... Miha no quiere compartir sus monedas');
      setPinInput('');
    }
  };

  // Bloquear finanzas
  const lockFinances = () => {
    setIsLocked(true);
    setShowLockModal(true);
    localStorage.setItem('klaxoCoinsLocked', 'true');
  };

  // Añadir transacción
  const addTransaction = async () => {
    if (!user || !newTransaction.amount || !newTransaction.description) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          amount: parseFloat(newTransaction.amount),
          type: newTransaction.type,
          category: newTransaction.category,
          description: newTransaction.description,
          date: newTransaction.date,
        });

      if (error) throw error;

      setNewTransaction({
        amount: '',
        type: 'expense',
        category: 'food',
        description: '',
        date: format(new Date(), 'yyyy-MM-dd'),
      });
      setShowAddTransaction(false);
      loadTransactions();
      miha.setHappy('¡Transacción registrada! Tus Klaxo-coins están seguras');
    } catch (error) {
      logger.error('Error añadiendo transacción:', error);
    }
    setLoading(false);
  };

  // Añadir meta de ahorro
  const addGoal = async () => {
    if (!user || !newGoal.name || !newGoal.targetAmount) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('goals')
        .insert({
          user_id: user.id,
          name: newGoal.name,
          target_amount: parseFloat(newGoal.targetAmount),
          current_amount: 0,
          target_date: newGoal.targetDate,
          icon: newGoal.icon,
          unlocked: false,
        });

      if (error) throw error;

      setNewGoal({
        name: '',
        targetAmount: '',
        targetDate: '',
        icon: '💰',
      });
      setShowAddGoal(false);
      loadGoals();
      miha.setHappy('¡Meta de ahorro creada! Miha te ayudará a alcanzarla');
    } catch (error) {
      logger.error('Error añadiendo meta:', error);
    }
    setLoading(false);
  };

  // Añadir ahorro a una meta
  const addToGoal = async (goalId, amount) => {
    if (!user) return;
    try {
      const goal = goals.find(g => g.id === goalId);
      const newAmount = (goal.current_amount || 0) + amount;
      const targetAmount = goal.target_amount;
      const unlocked = newAmount >= targetAmount;

      const { error } = await supabase
        .from('goals')
        .update({
          current_amount: newAmount,
          unlocked: unlocked,
        })
        .eq('id', goalId);

      if (error) throw error;

      loadGoals();
      if (unlocked) {
        miha.setHappy(`¡Meta alcanzada! Has desbloqueado el fondo especial: ${SPECIAL_BACKGROUNDS[goalId % SPECIAL_BACKGROUNDS.length]?.name || '¡Fondo especial!'}`);
      }
    } catch (error) {
      logger.error('Error actualizando meta:', error);
    }
  };

  // Eliminar transacción
  const deleteTransaction = async (id) => {
    try {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setTransactions(transactions.filter(t => t.id !== id));
    } catch (error) {
      logger.error('Error eliminando transacción:', error);
    }
  };

  // Eliminar meta
  const deleteGoal = async (id) => {
    try {
      const { error } = await supabase
        .from('goals')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setGoals(goals.filter(g => g.id !== id));
    } catch (error) {
      logger.error('Error eliminando meta:', error);
    }
  };

  // Calcular totales
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + (t.amount || 0), 0);
  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + (t.amount || 0), 0);
  const balance = totalIncome - totalExpenses;

  // Transacciones del mes actual
  const currentMonth = new Date().getMonth();
  const monthTransactions = transactions.filter(t => {
    const tDate = parseISO(t.date);
    return getMonth(tDate) === currentMonth;
  });

  // Gastos por categoría
  const expensesByCategory = {};
  monthTransactions.filter(t => t.type === 'expense').forEach(t => {
    expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + (t.amount || 0);
  });

  // Verificar metas completadas
  const completedGoals = goals.filter(g => g.unlocked);

  // Si está bloqueado, mostrar modal de PIN
  if (isLocked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] p-8 rounded-2xl border-2 border-mint shadow-[0_0_30px_rgba(127,239,189,0.3)]"
          initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.5, opacity: 0, rotate: 10 }}
          transition={{ type: 'spring', damping: 15 }}
        >
          <div className="flex justify-center mb-6">
            <motion.div
              className="relative w-16 h-16"
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <div className="w-full h-full bg-gradient-to-br from-mint to-rosa rounded-full transform rotate-45 relative">
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/4 w-4 h-4 bg-mint rounded-full"></div>
                <div className="absolute top-0 right-0 w-4 h-4 bg-rosa rounded-full"></div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center text-2xl">🔐</div>
            </motion.div>
          </div>

          <h2 className="text-2xl font-bold text-center mb-6 text-mint">
            🔐 Klaxo-coins - Código de seguridad
          </h2>
          <p className="text-center text-gray-300 mb-2">
            {hasPinConfigured(FINANCE_PIN_KEY)
              ? 'Ingresa tu PIN visual de 4 dígitos para acceder a tus finanzas'
              : 'Crea tu PIN visual de 4 dígitos para este navegador'}
          </p>
          <p className="text-center text-xs text-gray-500 mb-6">
            Bloqueo visual: solo oculta esta pantalla; no protege los datos en la nube.
          </p>
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="w-full px-4 py-3 bg-[#0f0f23] border-2 border-lilac rounded-lg text-center text-2xl text-white focus:outline-none focus:border-mint transition-colors"
            placeholder="••••"
            maxLength="4"
          />
          <button
            onClick={verifyPin}
            className="w-full mt-4 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-15px_rgba(244,114,182,0.5)] transition-all"
          >
            Acceder
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-rosa title-miha">
          💰 Klaxo-coins
        </h2>
        <div className="flex gap-2">
          <motion.button
            onClick={() => setShowAddTransaction(true)}
            className="px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            ➕ Transacción
          </motion.button>
          <motion.button
            onClick={lockFinances}
            className="px-3 py-1 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] hover:text-mint transition-all card-hover"
            title="Bloquear finanzas con PIN visual (solo este navegador)"
          >
            🔐
          </motion.button>
        </div>
      </div>

      {/* Descripción */}
      <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4">
        <p className="text-gray-300 text-sm">
          Control de gastos e ingresos con temática Miha. Registra tus transacciones,
          establece metas de ahorro y desbloquea fondos especiales de Zero Two.
          Totalmente opcional y con bloqueo de seguridad adicional.
        </p>
      </div>

      {/* Resumen financiero */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-mint/20 to-lilac/20 border border-mint/30 rounded-xl p-4 text-center">
          <div className="text-2xl mb-1">💵</div>
          <div className={`text-2xl font-bold ${balance >= 0 ? 'text-mint' : 'text-rosa'}`}>
            {balance.toFixed(2)}€
          </div>
          <div className="text-xs text-gray-400">Balance total</div>
        </div>
        <div className="bg-gradient-to-br from-rosa/20 to-mint/20 border border-rosa/30 rounded-xl p-4 text-center">
          <div className="text-2xl mb-1">📈</div>
          <div className="text-2xl font-bold text-rosa">+{totalIncome.toFixed(2)}€</div>
          <div className="text-xs text-gray-400">Ingresos</div>
        </div>
        <div className="bg-gradient-to-br from-lilac/20 to-rosa/20 border border-lilac/30 rounded-xl p-4 text-center">
          <div className="text-2xl mb-1">📉</div>
          <div className="text-2xl font-bold text-lilac">-{totalExpenses.toFixed(2)}€</div>
          <div className="text-xs text-gray-400">Gastos</div>
        </div>
      </div>

      {/* Navegación por pestañas */}
      <div className="flex gap-2 p-1 bg-[#1a1a2e]/50 rounded-xl border border-lilac/30">
        <button
          onClick={() => setActiveTab('transactions')}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'transactions'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
              : 'text-gray-400 hover:text-white hover:bg-[#2a1a3e]/50'
          }`}
        >
          📊 Transacciones
        </button>
        <button
          onClick={() => setActiveTab('goals')}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'goals'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
              : 'text-gray-400 hover:text-white hover:bg-[#2a1a3e]/50'
          }`}
        >
          🎯 Metas de ahorro
        </button>
        <button
          onClick={() => setActiveTab('backgrounds')}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'backgrounds'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
              : 'text-gray-400 hover:text-white hover:bg-[#2a1a3e]/50'
          }`}
        >
          🖼️ Fondos desbloqueados
        </button>
      </div>

      {/* Contenido de pestañas */}
      <AnimatePresence mode="wait">
        {activeTab === 'transactions' && (
          <motion.div
            key="transactions"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            {/* Gastos por categoría */}
            {Object.keys(expensesByCategory).length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-bold text-rosa mb-3">📊 Gastos por categoría (mes actual)</h3>
                <div className="space-y-3">
                  {Object.entries(expensesByCategory)
                    .sort(([,a], [,b]) => b - a)
                    .map(([category, amount]) => {
                      const catInfo = CATEGORIES.find(c => c.id === category) || CATEGORIES[CATEGORIES.length - 1];
                      const percentage = totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0;
                      return (
                        <div key={category} className="flex items-center gap-3">
                          <span className="text-2xl w-8">{catInfo.emoji}</span>
                          <div className="flex-1">
                            <div className="flex justify-between mb-1">
                              <span className="text-sm text-gray-300">{catInfo.name}</span>
                              <span className="text-sm text-rosa">{amount.toFixed(2)}€</span>
                            </div>
                            <div className="w-full h-2 bg-[#0F0A1A] rounded-full overflow-hidden">
                              <div
                                className={`h-full bg-gradient-to-r ${catInfo.color} transition-all`}
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Lista de transacciones */}
            <div className="space-y-3">
              {transactions.length === 0 ? (
                <div className="text-center py-12 text-gray-500 border-2 border-dashed border-lilac/20 rounded-xl">
                  <div className="text-5xl mb-4">💰</div>
                  <p className="text-lg mb-2">Aún no tienes transacciones registradas</p>
                  <p className="text-sm opacity-60">
                    Añade ingresos y gastos para empezar a controlar tus Klaxo-coins
                  </p>
                </div>
              ) : (
                transactions.map(t => {
                  const catInfo = CATEGORIES.find(c => c.id === t.category) || CATEGORIES[CATEGORIES.length - 1];
                  return (
                    <motion.div
                      key={t.id}
                      className={`p-4 rounded-xl border transition-all card-hover ${
                        t.type === 'income'
                          ? 'bg-gradient-to-r from-mint/20 to-lilac/20 border-mint/30'
                          : 'bg-[#1a1a2e]/50 border-lilac/20 hover:border-lilac/50'
                      }`}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{catInfo.emoji}</span>
                          <div>
                            <p className="font-medium text-gray-200">{t.description}</p>
                            <p className="text-xs text-gray-500">
                              {catInfo.name} · {format(parseISO(t.date), 'd MMMM', { locale: es })}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`font-bold ${t.type === 'income' ? 'text-mint' : 'text-rosa'}`}>
                            {t.type === 'income' ? '+' : '-'}{t.amount?.toFixed(2)}€
                          </span>
                          <button
                            onClick={() => deleteTransaction(t.id)}
                            className="text-gray-500 hover:text-rosa transition-colors text-sm"
                            title="Eliminar"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'goals' && (
          <motion.div
            key="goals"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-rosa">🎯 Metas de ahorro</h3>
              <motion.button
                onClick={() => setShowAddGoal(true)}
                className="px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                + Nueva meta
              </motion.button>
            </div>

            {goals.length === 0 ? (
              <div className="text-center py-12 text-gray-500 border-2 border-dashed border-lilac/20 rounded-xl">
                <div className="text-5xl mb-4">🎯</div>
                <p className="text-lg mb-2">No tienes metas de ahorro</p>
                <p className="text-sm opacity-60">
                  Crea una meta y empieza a ahorrar para desbloquear fondos especiales
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {goals.map(goal => {
                  const progress = goal.target_amount > 0 ? (goal.current_amount / goal.target_amount) * 100 : 0;
                  const isCompleted = goal.unlocked;

                  return (
                    <motion.div
                      key={goal.id}
                      className={`p-4 rounded-xl border transition-all card-hover ${
                        isCompleted
                          ? 'bg-gradient-to-br from-mint/30 to-rosa/30 border-mint/50 shadow-[0_0_15px_rgba(127,239,189,0.3)]'
                          : 'bg-[#1a1a2e]/50 border-lilac/20 hover:border-lilac/50'
                      }`}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl">{goal.icon || '💰'}</span>
                          <div>
                            <h4 className="font-bold text-rosa">{goal.name}</h4>
                            <p className="text-xs text-gray-500">
                              Objetivo: {goal.target_amount?.toFixed(2)}€
                            </p>
                          </div>
                        </div>
                        {isCompleted && (
                          <span className="text-xs bg-mint/20 text-mint px-2 py-1 rounded-full">
                            🎉 ¡Desbloqueado!
                          </span>
                        )}
                      </div>

                      {/* Termómetro de energía */}
                      <div className="mb-4">
                        <div className="flex justify-between text-xs text-gray-400 mb-1">
                          <span>{goal.current_amount?.toFixed(2)}€</span>
                          <span>{goal.target_amount?.toFixed(2)}€</span>
                        </div>
                        <div className="w-full h-8 bg-[#0F0A1A] rounded-full overflow-hidden relative">
                          <div
                            className={`h-full bg-gradient-to-r from-mint to-rosa transition-all relative overflow-hidden`}
                            style={{ width: `${Math.min(progress, 100)}%` }}
                          >
                            {/* Efecto de energía fluindo */}
                            <div className="absolute inset-0">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <div
                                  key={i}
                                  className="absolute w-1 h-4 bg-white/30 rounded-full"
                                  style={{
                                    left: `${i * 20}%`,
                                    top: '20%',
                                    animationDelay: `${i * 0.2}s`,
                                    animation: 'pulse 1s ease-in-out infinite',
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="text-center mt-1 text-xs text-gray-500">
                          {Math.round(progress)}% · {SPECIAL_BACKGROUNDS[goals.indexOf(goal) % SPECIAL_BACKGROUNDS.length]?.emoji} {SPECIAL_BACKGROUNDS[goals.indexOf(goal) % SPECIAL_BACKGROUNDS.length]?.name}
                        </div>
                      </div>

                      {/* Botón para añadir ahorro */}
                      {!isCompleted && (
                        <div className="flex gap-2">
                          <input
                            type="number"
                            placeholder="Cantidad a añadir"
                            className="flex-1 px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white text-sm focus:outline-none focus:border-rosa"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && e.target.value) {
                                addToGoal(goal.id, parseFloat(e.target.value));
                                e.target.value = '';
                              }
                            }}
                          />
                          <motion.button
                            onClick={(e) => {
                              const input = e.currentTarget.parentElement?.querySelector('input');
                              const amount = parseFloat(input?.value);
                              if (amount > 0) {
                                addToGoal(goal.id, amount);
                                input.value = '';
                              } else {
                                input?.focus();
                              }
                            }}
                            className="px-3 py-1 bg-mint text-[#0F0A1A] rounded-lg text-sm font-bold hover:shadow-[0_0-10px_rgba(127,239,189,0.5)] transition-all card-hover"
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                          >
                            Ahorrar
                          </motion.button>
                        </div>
                      )}

                      {/* Botón de eliminar */}
                      <div className="mt-3 text-right">
                        <button
                          onClick={() => deleteGoal(goal.id)}
                          className="text-xs text-gray-500 hover:text-rosa transition-colors"
                          title="Eliminar meta"
                        >
                          ✕ Eliminar
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'backgrounds' && (
          <motion.div
            key="backgrounds"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <h3 className="text-lg font-bold text-rosa mb-4">🖼️ Fondos especiales desbloqueados</h3>
            {completedGoals.length === 0 ? (
              <div className="text-center py-12 text-gray-500 border-2 border-dashed border-lilac/20 rounded-xl">
                <div className="text-5xl mb-4">🔒</div>
                <p className="text-lg mb-2">Aún no has desbloqueado fondos</p>
                <p className="text-sm opacity-60">
                  Alcanza tus metas de ahorro para desbloquear fondos especiales de Zero Two
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {completedGoals.map(goal => {
                  const bg = SPECIAL_BACKGROUNDS[goals.indexOf(goal) % SPECIAL_BACKGROUNDS.length];
                  return (
                    <motion.div
                      key={goal.id}
                      className="bg-gradient-to-br from-[#1a1a2e]/50 to-[#2a1a3e]/50 border border-mint/30 rounded-xl p-4 text-center card-hover"
                      whileHover={{ scale: 1.03 }}
                    >
                      <div className="text-4xl mb-3">{bg?.emoji || '🖼️'}</div>
                      <h4 className="font-bold text-mint mb-1">{bg?.name || 'Fondo especial'}</h4>
                      <p className="text-xs text-gray-400 mb-3">{bg?.description || '¡Fondo desbloqueado!'}</p>
                      <p className="text-xs text-gray-500">
                        Meta: {goal.name} ({goal.target_amount?.toFixed(2)}€)
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== MODAL: AÑADIR TRANSECCIÓN ===== */}
      <AnimatePresence>
        {showAddTransaction && (
          <motion.div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-3xl p-8 max-w-lg w-full mx-4"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <h3 className="text-xl font-bold text-rosa mb-6">➕ Nueva transacción</h3>

              <div className="space-y-4">
                {/* Tipo */}
                <div>
                  <label className="block text-sm text-gray-300 mb-2">Tipo</label>
                  <div className="flex gap-3">
                    <motion.button
                      onClick={() => setNewTransaction({ ...newTransaction, type: 'income' })}
                      className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                        newTransaction.type === 'income'
                          ? 'bg-gradient-to-r from-mint to-lilac text-[#0F0A1A]'
                          : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
                      }`}
                      whileHover={{ scale: 1.02 }}
                    >
                      📈 Ingreso
                    </motion.button>
                    <motion.button
                      onClick={() => setNewTransaction({ ...newTransaction, type: 'expense' })}
                      className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                        newTransaction.type === 'expense'
                          ? 'bg-gradient-to-r from-rosa to-mint text-[#0F0A1A]'
                          : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
                      }`}
                      whileHover={{ scale: 1.02 }}
                    >
                      📉 Gasto
                    </motion.button>
                  </div>
                </div>

                {/* Cantidad */}
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Cantidad (€)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newTransaction.amount}
                    onChange={(e) => setNewTransaction({ ...newTransaction, amount: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-rosa transition-colors"
                    placeholder="0.00"
                  />
                </div>

                {/* Categoría */}
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Categoría</label>
                  <div className="grid grid-cols-3 gap-2">
                    {CATEGORIES.map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setNewTransaction({ ...newTransaction, category: cat.id })}
                        className={`p-2 rounded-lg text-center transition-all ${
                          newTransaction.category === cat.id
                            ? `bg-gradient-to-r ${cat.color} text-[#0F0A1A] font-bold`
                            : 'bg-[#1a1a2e] text-gray-400 hover:text-white hover:bg-[#2a1a3e]'
                        }`}
                      >
                        <div className="text-xl mb-1">{cat.emoji}</div>
                        <div className="text-xs">{cat.name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Descripción */}
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Descripción</label>
                  <input
                    type="text"
                    value={newTransaction.description}
                    onChange={(e) => setNewTransaction({ ...newTransaction, description: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-rosa transition-colors"
                    placeholder="¿En qué gastaste? ¿O de dónde vino el ingreso?"
                  />
                </div>

                {/* Fecha */}
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={newTransaction.date}
                    onChange={(e) => setNewTransaction({ ...newTransaction, date: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-rosa transition-colors"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <motion.button
                  onClick={() => setShowAddTransaction(false)}
                  className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Cancelar
                </motion.button>
                <motion.button
                  onClick={addTransaction}
                  disabled={loading || !newTransaction.amount || !newTransaction.description}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all disabled:opacity-50 card-hover btn-animated"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {loading ? 'Guardando...' : '💾 Guardar'}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== MODAL: AÑADIR META ===== */}
      <AnimatePresence>
        {showAddGoal && (
          <motion.div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-rosa rounded-3xl p-8 max-w-lg w-full mx-4"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <h3 className="text-xl font-bold text-rosa mb-6">🎯 Nueva meta de ahorro</h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Nombre de la meta</label>
                  <input
                    type="text"
                    value={newGoal.name}
                    onChange={(e) => setNewGoal({ ...newGoal, name: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-rosa transition-colors"
                    placeholder="Ej: Viaje a Tokio, Nuevo teléfono..."
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-300 mb-1">Cantidad objetivo (€)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newGoal.targetAmount}
                    onChange={(e) => setNewGoal({ ...newGoal, targetAmount: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-rosa transition-colors"
                    placeholder="0.00"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-300 mb-1">Fecha límite</label>
                  <input
                    type="date"
                    value={newGoal.targetDate}
                    onChange={(e) => setNewGoal({ ...newGoal, targetDate: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-rosa transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-300 mb-1">Icono</label>
                  <input
                    type="text"
                    value={newGoal.icon}
                    onChange={(e) => setNewGoal({ ...newGoal, icon: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-center text-2xl focus:outline-none focus:border-rosa transition-colors"
                    maxLength="2"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <motion.button
                  onClick={() => setShowAddGoal(false)}
                  className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Cancelar
                </motion.button>
                <motion.button
                  onClick={addGoal}
                  disabled={loading || !newGoal.name || !newGoal.targetAmount}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all disabled:opacity-50 card-hover btn-animated"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {loading ? 'Guardando...' : '🎯 Crear meta'}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
