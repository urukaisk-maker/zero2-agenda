import React, { useState, useEffect } from 'react';

export default function Habits({ token }) {
  const [habits, setHabits] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '', emoji: '💧', target: 1, unit: 'veces'
  });

  const habitEmojis = ['💧', '🏃', '📖', '🧘', '🌙', '🌞', '💪', '🎯', '📝', '🎵', '🍎', '☕', '🚭', '🛏️', '🧹', '💊'];

  useEffect(() => {
    fetchHabits();
  }, []);

  async function fetchHabits() {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/habits`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setHabits(data);
    } catch (error) {
      console.error('Error:', error);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/habits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(formData)
      });
      setShowForm(false);
      setFormData({ name: '', emoji: '💧', target: 1, unit: 'veces' });
      fetchHabits();
    } catch (error) {
      console.error('Error:', error);
    }
  }

  async function completeHabit(habit) {
    await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/habits/${habit.id}/complete`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    fetchHabits();
  }

  return (
    <div className="habits-container">
      <div className="habits-header">
        <h2>💎 Hábitos Zero Two</h2>
        <button onClick={() => setShowForm(true)} className="btn-add">+</button>
      </div>
      <div className="habits-summary">
        <div className="habit-stat">
          <span className="habit-stat-value">{habits.length}</span>
          <span>Hábitos activos</span>
        </div>
        <div className="habit-stat">
          <span className="habit-stat-value">{habits.reduce((sum, h) => sum + h.streak, 0)}</span>
          <span>Racha total</span>
        </div>
      </div>
      <div className="habits-grid">
        {habits.length === 0 ? (
          <p className="no-habits">¡Crea tu primer hábito! 🎯</p>
        ) : (
          habits.map(habit => (
            <div key={habit.id} className="habit-card">
              <div className="habit-header">
                <span className="habit-emoji">{habit.emoji}</span>
                <h3>{habit.name}</h3>
                <span className="habit-target">{habit.target} {habit.unit}/día</span>
              </div>
              <div className="habit-streak">
                <span>🔥 {habit.streak}</span>
                <span className="streak-label">días consecutivos</span>
              </div>
              <div className="habit-progress">
                <div
                  className="habit-progress-bar"
                  style={{ width: `${Math.min((habit.completedDates.length / habit.target) * 100, 100)}%` }}
                ></div>
              </div>
              <button onClick={() => completeHabit(habit)} className="btn-complete">
                ✓ Completado hoy
              </button>
            </div>
          ))
        )}
      </div>
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Nuevo Hábito</h3>
            <form onSubmit={handleSubmit} className="habit-form">
              <input
                type="text"
                placeholder="Nombre del hábito"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
              <div className="emoji-selector">
                {habitEmojis.map(emoji => (
                  <button
                    key={emoji}
                    type="button"
                    className={`emoji-btn ${formData.emoji === emoji ? 'active' : ''}`}
                    onClick={() => setFormData({ ...formData, emoji })}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <div className="form-row">
                <input
                  type="number"
                  placeholder="Objetivo diario"
                  value={formData.target}
                  onChange={(e) => setFormData({ ...formData, target: parseInt(e.target.value) || 1 })}
                  min="1"
                />
                <input
                  type="text"
                  placeholder="Unidad"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
                <button type="submit" className="btn-primary">Crear</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
