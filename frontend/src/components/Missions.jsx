import React, { useState, useEffect } from 'react';

export default function Missions({ token }) {
  const [missions, setMissions] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '', description: '', type: 'daily', reward: 10, dueDate: ''
  });

  useEffect(() => {
    fetchMissions();
  }, []);

  async function fetchMissions() {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/missions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setMissions(data);
    } catch (error) {
      console.error('Error:', error);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/missions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(formData)
      });
      setShowForm(false);
      setFormData({ title: '', description: '', type: 'daily', reward: 10, dueDate: '' });
      fetchMissions();
    } catch (error) {
      console.error('Error:', error);
    }
  }

  async function completeMission(mission) {
    await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/missions/${mission.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ status: 'completed' })
    });
    fetchMissions();
  }

  const pendingMissions = missions.filter(m => m.status === 'pending');
  const completedMissions = missions.filter(m => m.status === 'completed');
  const totalReward = completedMissions.reduce((sum, m) => sum + (m.reward || 0), 0);

  return (
    <div className="missions-container">
      <div className="missions-header">
        <h2>🎯 Misiones Zero Two</h2>
        <button onClick={() => setShowForm(true)} className="btn-add">+</button>
      </div>
      <div className="missions-summary">
        <div className="mission-stat">
          <span className="mission-stat-value">{pendingMissions.length}</span>
          <span>Pendientes</span>
        </div>
        <div className="mission-stat">
          <span className="mission-stat-value">{completedMissions.length}</span>
          <span>Completadas</span>
        </div>
        <div className="mission-stat">
          <span className="mission-stat-value">💎 {totalReward}</span>
          <span>Puntos</span>
        </div>
      </div>
      <div className="missions-section">
        <h3>📋 Misiones Pendientes</h3>
        {pendingMissions.length === 0 ? (
          <p className="no-missions">¡No hay misiones pendientes! 🎉</p>
        ) : (
          pendingMissions.map(mission => (
            <div key={mission.id} className="mission-item">
              <div className="mission-content">
                <span className="mission-type">{mission.type === 'daily' ? '📅' : '📆'} {mission.type}</span>
                <h4>{mission.title}</h4>
                {mission.description && <p>{mission.description}</p>}
                {mission.dueDate && <span className="mission-due">Fecha límite: {mission.dueDate}</span>}
                <span className="mission-reward">Recompensa: 💎 {mission.reward}</span>
              </div>
              <button onClick={() => completeMission(mission)} className="btn-complete">Completar</button>
            </div>
          ))
        )}
      </div>
      <div className="missions-section">
        <h3>✅ Misiones Completadas</h3>
        {completedMissions.length === 0 ? (
          <p className="no-missions">Aún no has completado misiones</p>
        ) : (
          completedMissions.slice(0, 10).map(mission => (
            <div key={mission.id} className="mission-item completed">
              <div className="mission-content">
                <span className="mission-type">{mission.type === 'daily' ? '📅' : '📆'} {mission.type}</span>
                <h4>{mission.title}</h4>
                <span className="mission-reward">Recompensa: 💎 {mission.reward}</span>
              </div>
              <span className="mission-completed-badge">✓</span>
            </div>
          ))
        )}
      </div>
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Nueva Misión</h3>
            <form onSubmit={handleSubmit} className="mission-form">
              <input
                type="text"
                placeholder="Título de la misión"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
              <textarea
                placeholder="Descripción (opcional)"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              >
                <option value="daily">Diaria</option>
                <option value="weekly">Semanal</option>
                <option value="special">Especial</option>
              </select>
              <input
                type="number"
                placeholder="Recompensa (puntos)"
                value={formData.reward}
                onChange={(e) => setFormData({ ...formData, reward: parseInt(e.target.value) || 0 })}
                min="0"
              />
              <input
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
              />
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
