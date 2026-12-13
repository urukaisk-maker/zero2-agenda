import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import MihaPet, { useMiha } from '../components/MihaPet';
import { openMihaAIWithPrompt } from '../lib/aiClient';
import { readLS } from '../lib/safeStorage';

const DEFAULT_SERVICES_MENU = [
  { id: 's1', name: 'Corte + Lavado + Peinado', price: 32, duration: '45 min', category: 'Corte' },
  { id: 's2', name: 'Color Raíz + Brillo', price: 45, duration: '1h 15m', category: 'Color' },
  { id: 's3', name: 'Balayage / Babylights + Matiz', price: 95, duration: '2h 45m', category: 'Mechas' },
  { id: 's4', name: 'Matiz + Hidratación Profunda', price: 38, duration: '50 min', category: 'Tratamiento' },
  { id: 's5', name: 'Peinado Evento / Ondas', price: 30, duration: '40 min', category: 'Styling' },
];

const DEFAULT_STOCK = [
  { id: 'st-1', item_name: 'Tinte Permanente', brand: 'Salón Pro', shade: '7.1 Rubio Ceniza', quantity: 3, min_quantity: 2, unit: 'tubos' },
  { id: 'st-2', item_name: 'Matiz Irisado', brand: 'Salón Pro', shade: '9.21', quantity: 1, min_quantity: 2, unit: 'tubos' },
  { id: 'st-3', item_name: 'Oxidante 20 Vol', brand: 'Salón Pro', shade: '6%', quantity: 2, min_quantity: 1, unit: 'botellas' },
  { id: 'st-4', item_name: 'Decoloración Plex', brand: 'Salón Pro', shade: 'Polvo azul', quantity: 1, min_quantity: 2, unit: 'botes' },
];

export default function SalonCaja() {
  const { user } = useAuth();
  const miha = useMiha();
  const [activeTab, setActiveTab] = useState('caja'); // 'caja' | 'stock' | 'tarifas'

  const txKey = `miha_salon_tx_${user?.id || 'default'}`;
  const stockKey = `miha_salon_stock_${user?.id || 'default'}`;
  const menuKey = `miha_salon_menu_${user?.id || 'default'}`;

  const [transactions, setTransactions] = useState([]);
  const [stock, setStock] = useState([]);
  const [menu, setMenu] = useState(() => {
    try {
      const saved = localStorage.getItem(menuKey);
      return saved ? JSON.parse(saved) : DEFAULT_SERVICES_MENU;
    } catch {
      return DEFAULT_SERVICES_MENU;
    }
  });

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const monthPrefix = todayStr.slice(0, 7);

  const [newTx, setNewTx] = useState({
    client_name: '',
    service: 'Balayage / Babylights + Matiz',
    amount: '95',
    payment_method: 'Tarjeta',
    service_date: todayStr,
    notes: '',
  });

  const [newStock, setNewStock] = useState({
    item_name: '',
    brand: '',
    shade: '',
    quantity: '2',
    min_quantity: '2',
    unit: 'tubos',
  });

  const [newMenuItem, setNewMenuItem] = useState({
    name: '',
    price: '',
    duration: '45 min',
    category: 'Color',
  });

  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [copiedMenu, setCopiedMenu] = useState(false);

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      // Transactions
      let localTx = [];
      try {
        localTx = readLS(txKey, []);
      } catch {
        localTx = [];
      }

      if (supabase && user) {
        const { data: txData, error: txErr } = await supabase
          .from('salon_transactions')
          .select('*')
          .eq('user_id', user.id)
          .order('service_date', { ascending: false })
          .order('created_at', { ascending: false });

        if (!txErr && active) {
          setTransactions(txData || []);
          localStorage.setItem(txKey, JSON.stringify(txData || []));
        } else if (active) {
          setTransactions(localTx);
        }
      } else if (active) {
        setTransactions(localTx);
      }

      // Stock
      let localStock = [];
      try {
        const raw = localStorage.getItem(stockKey);
        localStock = raw ? JSON.parse(raw) : DEFAULT_STOCK;
      } catch {
        localStock = DEFAULT_STOCK;
      }

      if (supabase && user) {
        const { data: stData, error: stErr } = await supabase
          .from('salon_stock')
          .select('*')
          .eq('user_id', user.id)
          .order('quantity', { ascending: true });

        if (!stErr && active) {
          if (stData && stData.length > 0) {
            setStock(stData);
            localStorage.setItem(stockKey, JSON.stringify(stData));
          } else {
            const seedRows = DEFAULT_STOCK.map(({ id, ...rest }) => ({
              ...rest,
              user_id: user.id,
            }));
            const { data: seeded } = await supabase
              .from('salon_stock')
              .insert(seedRows)
              .select();
            setStock(seeded || DEFAULT_STOCK);
            localStorage.setItem(stockKey, JSON.stringify(seeded || DEFAULT_STOCK));
          }
        } else if (active) {
          setStock(localStock);
        }
      } else if (active) {
        setStock(localStock);
      }
    };

    loadAll();
    return () => {
      active = false;
    };
  }, [user, txKey, stockKey]);

  const addTransaction = async (e) => {
    e.preventDefault();
    if (!newTx.service.trim() || Number(newTx.amount) <= 0) return;

    let entry = {
      id: `local-${Date.now()}`,
      client_name: newTx.client_name.trim() || 'Clienta',
      service: newTx.service.trim(),
      amount: Number(newTx.amount),
      payment_method: newTx.payment_method,
      service_date: newTx.service_date || todayStr,
      notes: newTx.notes.trim(),
    };

    if (supabase && user) {
      const { data, error } = await supabase
        .from('salon_transactions')
        .insert({
          user_id: user.id,
          ...entry,
          id: undefined,
        })
        .select()
        .single();
      if (!error && data) entry = data;
    }

    const updated = [entry, ...transactions];
    setTransactions(updated);
    localStorage.setItem(txKey, JSON.stringify(updated));
    setNewTx((prev) => ({ ...prev, client_name: '', notes: '' }));
    miha.setHappy(`¡+${entry.amount}€ registrados en caja! 💼✨`);
  };

  const deleteTransaction = async (id) => {
    const updated = transactions.filter((t) => t.id !== id);
    setTransactions(updated);
    localStorage.setItem(txKey, JSON.stringify(updated));
    if (supabase && user && !String(id).startsWith('local-')) {
      await supabase.from('salon_transactions').delete().eq('id', id);
    }
  };

  const addStockItem = async (e) => {
    e.preventDefault();
    if (!newStock.item_name.trim()) return;

    let entry = {
      id: `local-${Date.now()}`,
      item_name: newStock.item_name.trim(),
      brand: newStock.brand.trim() || 'Salón',
      shade: newStock.shade.trim(),
      quantity: Math.max(0, parseInt(newStock.quantity, 10) || 0),
      min_quantity: Math.max(0, parseInt(newStock.min_quantity, 10) || 1),
      unit: newStock.unit || 'uds',
    };

    if (supabase && user) {
      const { data, error } = await supabase
        .from('salon_stock')
        .insert({
          user_id: user.id,
          item_name: entry.item_name,
          brand: entry.brand,
          shade: entry.shade,
          quantity: entry.quantity,
          min_quantity: entry.min_quantity,
          unit: entry.unit,
        })
        .select()
        .single();
      if (!error && data) entry = data;
    }

    const updated = [entry, ...stock];
    setStock(updated);
    localStorage.setItem(stockKey, JSON.stringify(updated));
    setNewStock({ item_name: '', brand: '', shade: '', quantity: '2', min_quantity: '2', unit: 'tubos' });
    miha.setHappy(`Producto "${entry.item_name}" añadido al inventario 📦`);
  };

  const changeStockQty = async (item, delta) => {
    const nextQty = Math.max(0, (item.quantity || 0) + delta);
    const updated = stock.map((s) => (s.id === item.id ? { ...s, quantity: nextQty } : s));
    setStock(updated);
    localStorage.setItem(stockKey, JSON.stringify(updated));
    if (supabase && user && !String(item.id).startsWith('local-') && !String(item.id).startsWith('st-')) {
      await supabase.from('salon_stock').update({ quantity: nextQty }).eq('id', item.id);
    }
  };

  const deleteStockItem = async (id) => {
    const updated = stock.filter((s) => s.id !== id);
    setStock(updated);
    localStorage.setItem(stockKey, JSON.stringify(updated));
    if (supabase && user && !String(id).startsWith('local-') && !String(id).startsWith('st-')) {
      await supabase.from('salon_stock').delete().eq('id', id);
    }
  };

  const addMenuService = (e) => {
    e.preventDefault();
    if (!newMenuItem.name.trim() || !newMenuItem.price) return;
    const updated = [
      ...menu,
      {
        id: `srv-${Date.now()}`,
        name: newMenuItem.name.trim(),
        price: Number(newMenuItem.price),
        duration: newMenuItem.duration || '45 min',
        category: newMenuItem.category,
      },
    ];
    setMenu(updated);
    localStorage.setItem(menuKey, JSON.stringify(updated));
    setNewMenuItem({ name: '', price: '', duration: '45 min', category: 'Color' });
  };

  const removeMenuService = (id) => {
    const updated = menu.filter((m) => m.id !== id);
    setMenu(updated);
    localStorage.setItem(menuKey, JSON.stringify(updated));
  };

  const copyMenuText = () => {
    const text = [
      '✂️ CARTA DE SERVICIOS · MIHA.ES ✨',
      ...menu.map((m) => `• ${m.name} (${m.duration}) — ${m.price}€`),
    ].join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedMenu(true);
    setTimeout(() => setCopiedMenu(false), 1800);
  };

  const exportCsv = () => {
    const rows = [
      ['Fecha', 'Clienta', 'Servicio', 'Metodo', 'Importe', 'Notas'],
      ...transactions.map((t) => [
        t.service_date,
        `"${(t.client_name || '').replace(/"/g, '""')}"`,
        `"${(t.service || '').replace(/"/g, '""')}"`,
        t.payment_method,
        t.amount,
        `"${(t.notes || '').replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caja-miha-${monthPrefix}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const todayTotal = transactions
    .filter((t) => t.service_date === todayStr)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const monthTotal = transactions
    .filter((t) => (t.service_date || '').startsWith(monthPrefix))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const lowStockItems = stock.filter((s) => (s.quantity || 0) <= (s.min_quantity || 1));
  const visibleStock = onlyLowStock ? lowStockItems : stock;

  return (
    <div className="max-w-6xl mx-auto p-4 pb-28">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-6 bg-gradient-to-r from-[#1a1a2e]/85 via-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-mint/40 rounded-2xl p-6">
        <div className="text-center md:text-left">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-mint/20 text-mint border border-mint/40 mb-2">
            💼 Gestión del Salón · Miha.es
          </span>
          <h1 className="text-3xl md:text-4xl font-bold title-miha">
            Caja, Tarifas & Stock
          </h1>
          <p className="text-gray-300 text-sm mt-1">
            Controla tus ingresos diarios, reposición de tintes y tu carta de precios profesional.
          </p>
        </div>
        <div className="shrink-0">
          <MihaPet mood={miha.mood} showMessage={true} customMessage={miha.message} />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-[#1a1a2e]/85 border border-mint/30 rounded-2xl p-4">
          <div className="text-xs text-gray-400">Caja de hoy ({format(new Date(), 'd MMM', { locale: es })})</div>
          <div className="text-3xl font-bold text-mint mt-1">{todayTotal.toFixed(2)} €</div>
        </div>
        <div className="bg-[#1a1a2e]/85 border border-rosa/30 rounded-2xl p-4">
          <div className="text-xs text-gray-400">Total del mes</div>
          <div className="text-3xl font-bold text-rosa mt-1">{monthTotal.toFixed(2)} €</div>
        </div>
        <div className="bg-[#1a1a2e]/85 border border-amber-400/40 rounded-2xl p-4">
          <div className="text-xs text-gray-400">Productos por reponer</div>
          <div className="text-3xl font-bold text-amber-300 mt-1">
            {lowStockItems.length} {lowStockItems.length === 1 ? 'aviso' : 'avisos'}
          </div>
        </div>
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={() => setActiveTab('caja')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'caja'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(127,239,189,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          💶 Caja & Servicios ({transactions.length})
        </button>
        <button
          onClick={() => setActiveTab('stock')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'stock'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(127,239,189,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          📦 Stock de Tintes ({lowStockItems.length} bajo mínimo)
        </button>
        <button
          onClick={() => setActiveTab('tarifas')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'tarifas'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(127,239,189,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          🏷️ Carta de Precios ({menu.length})
        </button>
      </div>

      {/* TAB 1: CAJA DIARIA */}
      {activeTab === 'caja' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={addTransaction}
            className="bg-[#1a1a2e]/85 border border-mint/40 rounded-2xl p-5 space-y-3 h-fit"
          >
            <h2 className="text-lg font-bold text-mint">➕ Registrar servicio</h2>
            <input
              type="text"
              placeholder="Clienta (ej. Laura)"
              value={newTx.client_name}
              onChange={(e) => setNewTx({ ...newTx, client_name: e.target.value })}
              className="!mb-0"
            />
            <select
              value={newTx.service}
              onChange={(e) => {
                const found = menu.find((m) => m.name === e.target.value);
                setNewTx({
                  ...newTx,
                  service: e.target.value,
                  amount: found ? String(found.price) : newTx.amount,
                });
              }}
              className="!mb-0"
            >
              {menu.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name} ({m.price}€)
                </option>
              ))}
              <option value="Otro servicio">Otro servicio</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.5"
                min="1"
                placeholder="Importe (€)"
                value={newTx.amount}
                onChange={(e) => setNewTx({ ...newTx, amount: e.target.value })}
                required
                className="!mb-0"
              />
              <select
                value={newTx.payment_method}
                onChange={(e) => setNewTx({ ...newTx, payment_method: e.target.value })}
                className="!mb-0"
              >
                <option value="Tarjeta">Tarjeta</option>
                <option value="Efectivo">Efectivo</option>
                <option value="Bizum">Bizum</option>
              </select>
            </div>
            <input
              type="date"
              value={newTx.service_date}
              onChange={(e) => setNewTx({ ...newTx, service_date: e.target.value })}
              className="!mb-0"
            />
            <input
              type="text"
              placeholder="Notas opcionales"
              value={newTx.notes}
              onChange={(e) => setNewTx({ ...newTx, notes: e.target.value })}
              className="!mb-0"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
            >
              Guardar en Caja
            </button>
          </form>

          <div className="lg:col-span-2 bg-[#1a1a2e]/85 border border-lilac/30 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold text-rosa">Historial de servicios</h2>
              {transactions.length > 0 && (
                <button
                  onClick={exportCsv}
                  className="px-3 py-1.5 rounded-lg bg-[#0F0A1A] border border-mint/40 text-mint text-xs font-semibold"
                >
                  📥 Exportar CSV
                </button>
              )}
            </div>
            {transactions.length === 0 ? (
              <p className="text-sm text-gray-400">
                Aún no hay servicios registrados. Añade el primero a la izquierda ✨
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded-xl bg-[#0F0A1A]/75 border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white text-sm">{tx.service}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-lilac/20 text-lilac">
                          {tx.payment_method}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {tx.client_name || 'Clienta'} · {tx.service_date}
                        {tx.notes ? ` · ${tx.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-lg font-bold text-mint">{Number(tx.amount).toFixed(2)} €</span>
                      <button
                        onClick={() => deleteTransaction(tx.id)}
                        className="text-xs text-rosa hover:text-red-300 px-1.5 py-1"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STOCK DE TINTES Y PRODUCTOS */}
      {activeTab === 'stock' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={addStockItem}
            className="bg-[#1a1a2e]/85 border border-lilac/40 rounded-2xl p-5 space-y-3 h-fit"
          >
            <h2 className="text-lg font-bold text-lilac">➕ Añadir al inventario</h2>
            <input
              type="text"
              placeholder="Producto * (ej. Tinte, Oxidante, Mascarilla)"
              value={newStock.item_name}
              onChange={(e) => setNewStock({ ...newStock, item_name: e.target.value })}
              required
              className="!mb-0"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Marca"
                value={newStock.brand}
                onChange={(e) => setNewStock({ ...newStock, brand: e.target.value })}
                className="!mb-0"
              />
              <input
                type="text"
                placeholder="Tono / Nº (ej. 8.1)"
                value={newStock.shade}
                onChange={(e) => setNewStock({ ...newStock, shade: e.target.value })}
                className="!mb-0"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Cantidad</label>
                <input
                  type="number"
                  min="0"
                  value={newStock.quantity}
                  onChange={(e) => setNewStock({ ...newStock, quantity: e.target.value })}
                  className="!mb-0"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Mínimo</label>
                <input
                  type="number"
                  min="0"
                  value={newStock.min_quantity}
                  onChange={(e) => setNewStock({ ...newStock, min_quantity: e.target.value })}
                  className="!mb-0"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Unidad</label>
                <input
                  type="text"
                  value={newStock.unit}
                  onChange={(e) => setNewStock({ ...newStock, unit: e.target.value })}
                  className="!mb-0"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-lilac to-rosa text-[#0F0A1A] font-bold text-sm"
            >
              Guardar en Stock
            </button>
          </form>

          <div className="lg:col-span-2 bg-[#1a1a2e]/85 border border-mint/30 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold text-mint">Inventario del Salón</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => setOnlyLowStock(!onlyLowStock)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    onlyLowStock
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-[#0F0A1A] border-white/15 text-gray-300'
                  }`}
                >
                  ⚠️ Solo bajo mínimo ({lowStockItems.length})
                </button>
                {lowStockItems.length > 0 && (
                  <button
                    onClick={() =>
                      openMihaAIWithPrompt(
                        `Prepara una lista de pedido organizada para mi proveedor de peluquería con estos productos bajos de stock: ${lowStockItems
                          .map((i) => `${i.item_name} ${i.shade || ''} (${i.quantity} ${i.unit})`)
                          .join(', ')}.`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-mint/15 border border-mint/40 text-mint text-xs font-semibold"
                  >
                    ✨ Lista pedido IA
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleStock.map((item) => {
                const isLow = (item.quantity || 0) <= (item.min_quantity || 1);
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border ${
                      isLow
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-[#0F0A1A]/75 border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-white text-sm">
                          {item.item_name} {item.shade ? `· ${item.shade}` : ''}
                        </h3>
                        <p className="text-xs text-gray-400">
                          {item.brand} · Mínimo: {item.min_quantity} {item.unit}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteStockItem(item.id)}
                        className="text-xs text-gray-400 hover:text-rosa"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <span
                        className={`text-sm font-bold ${
                          isLow ? 'text-amber-300' : 'text-mint'
                        }`}
                      >
                        {item.quantity} {item.unit} {isLow ? '⚠️ Reponer' : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => changeStockQty(item, -1)}
                          className="w-7 h-7 rounded-lg bg-white/10 text-white font-bold hover:bg-rosa/30"
                        >
                          -
                        </button>
                        <button
                          onClick={() => changeStockQty(item, 1)}
                          className="w-7 h-7 rounded-lg bg-mint/20 text-mint font-bold hover:bg-mint/30"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CARTA DE PRECIOS */}
      {activeTab === 'tarifas' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={addMenuService}
            className="bg-[#1a1a2e]/85 border border-rosa/40 rounded-2xl p-5 space-y-3 h-fit"
          >
            <h2 className="text-lg font-bold text-rosa">➕ Añadir servicio</h2>
            <input
              type="text"
              placeholder="Nombre del servicio *"
              value={newMenuItem.name}
              onChange={(e) => setNewMenuItem({ ...newMenuItem, name: e.target.value })}
              required
              className="!mb-0"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Precio (€) *"
                value={newMenuItem.price}
                onChange={(e) => setNewMenuItem({ ...newMenuItem, price: e.target.value })}
                required
                className="!mb-0"
              />
              <input
                type="text"
                placeholder="Duración (ej. 1h)"
                value={newMenuItem.duration}
                onChange={(e) => setNewMenuItem({ ...newMenuItem, duration: e.target.value })}
                className="!mb-0"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
            >
              Añadir a Carta
            </button>
          </form>

          <div className="lg:col-span-2 bg-[#1a1a2e]/85 border border-mint/30 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold text-mint">Carta de Servicios Miha.es</h2>
              <button
                onClick={copyMenuText}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] text-xs font-bold"
              >
                {copiedMenu ? 'Copiada para WhatsApp/IG ✓' : '📋 Copiar carta de precios'}
              </button>
            </div>
            <div className="space-y-2.5">
              {menu.map((srv) => (
                <div
                  key={srv.id}
                  className="p-3.5 rounded-xl bg-[#0F0A1A]/75 border border-lilac/25 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white text-sm">{srv.name}</div>
                    <div className="text-xs text-gray-400">⏱️ {srv.duration}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-rosa">{srv.price} €</span>
                    <button
                      onClick={() => removeMenuService(srv.id)}
                      className="text-xs text-gray-400 hover:text-rosa"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
