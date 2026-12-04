import React, { useState, useEffect } from 'react';
import ZeroTwoAvatar from './ZeroTwoAvatar.jsx';
import GamificationSystem from './GamificationSystem.jsx';

const MOTIVATIONAL_QUOTES = [
  "La vida es bella, pero también es dura. Pero tú puedes con ella. - Zero Two",
  "No necesitas ser perfecto para ser valioso. - Zero Two",
  "Cada día es una nueva oportunidad para brillar. - Zero Two",
  "El miedo es solo un sentimiento. Tú eres más fuerte. - Zero Two",
  "Hazlo con pasión, o no lo hagas. - Zero Two",
  "Tu potencial es infinito. - Zero Two"
];

export default function Dashboard({ token, events, onNavigate }) {
  const [quote, setQuote] = useState('');
  const [todayEvents, setTodayEvents] = useState([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [showCherryBlossom, setShowCherryBlossom] = useState(false);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    setQuote(MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)]);
    
    const todayEvts = events.filter(e => e.date === today);
    setTodayEvents(todayEvts);
    setCompletedCount(todayEvts.filter(e => e.completed).length);
    setPendingCount(todayEvts.filter(e => !e.completed).length);
  }, [events, today]);

  // Cursor personalizado con pétalos de cerezo
  useEffect(() => {
    const handleMouseMove = (e) => {
      // Crear pétalos de cerezo al hacer clic
      if (showCherryBlossom) {
        const blossom = document.createElement('div');
        blossom.className = 'cherry-blossom';
        blossom.textContent = '🌸';
        blossom.style.left = `${e.clientX}px`;
        blossom.style.top = `${e.clientY}px`;
        document.body.appendChild(blossom);
        
        setTimeout(() => {
          if (blossom.parentNode) {
            blossom.parentNode.removeChild(blossom);
          }
        }, 2000);
      }
    };

    const handleClick = (e) => {
      if (showCherryBlossom) {
        for (let i = 0; i < 5; i++) {
          setTimeout(() => {
            const blossom = document.createElement('div');
            blossom.className = 'cherry-blossom';
            blossom.textContent = '🌸';
            blossom.style.left = `${e.clientX + (Math.random() - 0.5) * 40}px`;
            blossom.style.top = `${e.clientY + (Math.random() - 0.5) * 40}px`;
            document.body.appendChild(blossom);
            
            setTimeout(() => {
              if (blossom.parentNode) {
                blossom.parentNode.removeChild(blossom);
              }
            }, 2000);
          }, i * 100);
        }
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('click', handleClick);
    
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('click', handleClick);
    };
  }, [showCherryBlossom]);

  const progress = todayEvents.length > 0 ? (completedCount / todayEvents.length) * 100 : 0;

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1 className="zero-two-logo">AGENDA MIHA</h1>
        <p className="dashboard-date">{new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Avatar de Zero Two */}
      <div className="avatar-section">
        <ZeroTwoAvatar events={events} />
        <button 
          onClick={() => setShowCherryBlossom(!showCherryBlossom)}
          className={`cherry-toggle ${showCherryBlossom ? 'active' : ''}`}
        >
          {showCherryBlossom ? '🌸 Pétalos ON' : '🌸 Pétalos OFF'}
        </button>
      </div>

      {/* Sistema de gamificación */}
      <GamificationSystem events={events} />

      <div className="quote-card">
        <div className="quote-content">
          <span className="quote-icon">💮</span>
          <p className="quote-text">{quote}</p>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <span className="dashboard-card-icon">📅</span>
            <h3>Eventos de Hoy</h3>
          </div>
          <div className="progress-container">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress}%` }}></div>
            </div>
            <div className="progress-stats">
              <span className="progress-completed">{completedCount} completados</span>
              <span className="progress-pending">{pendingCount} pendientes</span>
            </div>
          </div>
          {todayEvents.length > 0 ? (
            <div className="today-events">
              {todayEvents.slice(0, 5).map(event => (
                <div key={event.id} className={`today-event-item ${event.completed ? 'completed' : ''}`}>
                  <span className="event-status">{event.completed ? '✓' : '○'}</span>
                  <span className="event-title">{event.title}</span>
                  <span className="event-time">{event.time}</span>
                </div>
              ))}
              {todayEvents.length > 5 && (
                <button onClick={() => onNavigate('events')} className="view-all-btn">
                  Ver todos ({todayEvents.length})
                </button>
              )}
            </div>
          ) : (
            <p className="no-events">No hay eventos para hoy. ¡Disfruta tu día! 🌸</p>
          )}
        </div>

        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <span className="dashboard-card-icon">🎯</span>
            <h3>Misión del Día</h3>
          </div>
          <div className="mission-highlight">
            <div className="mission-content">
              <h4>Completa tu rutina diaria</h4>
              <p>Recompensa: 💎 50 puntos</p>
            </div>
            <button className="btn-complete-small">Completar</button>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <span className="dashboard-card-icon">🔥</span>
            <h3>Hábito Destacado</h3>
          </div>
          <div className="habit-highlight">
            <div className="habit-info">
              <span className="habit-emoji">💧</span>
              <div>
                <h4>Beber agua</h4>
                <p>Racha: 7 días</p>
              </div>
            </div>
            <div className="habit-progress-mini">
              <div className="habit-bar">
                <div className="habit-fill" style={{ width: '80%' }}></div>
              </div>
              <span>4/5</span>
            </div>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <span className="dashboard-card-icon">⏰</span>
            <h3>Pomodoro</h3>
          </div>
          <div className="pomodoro-mini">
            <div className="pomodoro-time">25:00</div>
            <div className="pomodoro-controls-mini">
              <button className="pomodoro-btn-mini">▶</button>
              <button className="pomodoro-btn-mini">↺</button>
            </div>
          </div>
        </div>
      </div>

      <div className="dashboard-quick-actions">
        <h3>Acceso Rápido</h3>
        <div className="quick-actions-grid">
          <button onClick={() => onNavigate('calendar')} className="quick-action-btn">
            <span>🗓️</span> Calendario
          </button>
          <button onClick={() => onNavigate('diary')} className="quick-action-btn">
            <span>📓</span> Diario
          </button>
          <button onClick={() => onNavigate('missions')} className="quick-action-btn">
            <span>🎯</span> Misiones
          </button>
          <button onClick={() => onNavigate('habits')} className="quick-action-btn">
            <span>💎</span> Hábitos
          </button>
          <button onClick={() => onNavigate('kitchen')} className="quick-action-btn">
            <span>🍳</span> Cocina
          </button>
          <button onClick={() => onNavigate('stats')} className="quick-action-btn">
            <span>📊</span> Estadísticas
          </button>
        </div>
      </div>
    </div>
  );
}
