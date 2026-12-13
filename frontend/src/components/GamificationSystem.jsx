import React, { useState, useEffect } from 'react';
import { readLS } from '../lib/safeStorage';

// Insignias de Zero Two
const BADGES = [
  { id: 'good_girl', name: 'Buena chica', description: 'Completa 5 tareas seguidas', icon: '🏅', requirement: 5, type: 'streak' },
  { id: 'strelizia_wings', name: 'Alas de Strelizia', description: 'Vacía la lista de pendientes en fin de semana', icon: '🏅', requirement: 1, type: 'weekend_clear' },
  { id: 'darling', name: 'Mi Darling', description: 'Completa 50 tareas en total', icon: '🏅', requirement: 50, type: 'total' },
  { id: 'franxx_pilot', name: 'Piloto FranXX', description: 'Usa el modo focus 10 veces', icon: '🏅', requirement: 10, type: 'focus' },
  { id: 'cherry_blossom', name: 'Flor de cerezo', description: 'Completa todas las tareas del día', icon: '🏅', requirement: 1, type: 'perfect_day' },
];

export default function GamificationSystem({ events = [], focusModeCount = 0, onBadgeUnlock }) {
  const [badges, setBadges] = useState([]);
  const [energyLevel, setEnergyLevel] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const [unlockedBadge, setUnlockedBadge] = useState(null);

  // Cargar insignias desbloqueadas desde localStorage
  useEffect(() => {
    const savedBadges = readLS('zeroTwoBadges', []);
    setBadges(savedBadges);
  }, []);

  // Calcular nivel de energía basado en productividad
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const todayEvents = events.filter(e => e.date === today);
    const completed = todayEvents.filter(e => e.completed).length;
    const total = todayEvents.length;
    
    if (total > 0) {
      const level = Math.min(100, (completed / total) * 100);
      setEnergyLevel(level);
      
      // Si la energía está al máximo, activar confeti
      if (level === 100 && completed > 0) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 3000);
      }
    } else {
      setEnergyLevel(0);
    }
  }, [events]);

  // Verificar insignias
  useEffect(() => {
    const checkBadges = () => {
      const totalCompleted = events.filter(e => e.completed).length;
      const today = new Date().toISOString().split('T')[0];
      const todayEvents = events.filter(e => e.date === today);
      const todayCompleted = todayEvents.filter(e => e.completed).length;
      const todayPending = todayEvents.filter(e => !e.completed).length;
      
      // Verificar días consecutivos
      let streak = 0;
      for (let i = 0; i < events.length; i++) {
        if (events[i].completed) {
          streak++;
        } else {
          break;
        }
      }

      BADGES.forEach(badge => {
        if (badges.includes(badge.id)) return;

        let unlocked = false;
        
        switch (badge.type) {
          case 'streak':
            unlocked = streak >= badge.requirement;
            break;
          case 'total':
            unlocked = totalCompleted >= badge.requirement;
            break;
          case 'focus':
            unlocked = focusModeCount >= badge.requirement;
            break;
          case 'perfect_day':
            unlocked = todayCompleted > 0 && todayPending === 0;
            break;
          case 'weekend_clear':
            const isWeekend = [0, 6].includes(new Date().getDay());
            unlocked = isWeekend && todayPending === 0 && todayCompleted > 0;
            break;
        }

        if (unlocked) {
          const newBadges = [...badges, badge.id];
          setBadges(newBadges);
          localStorage.setItem('zeroTwoBadges', JSON.stringify(newBadges));
          setUnlockedBadge(badge);
          setShowConfetti(true);
          
          if (onBadgeUnlock) {
            onBadgeUnlock(badge);
          }
          
          setTimeout(() => {
            setShowConfetti(false);
            setUnlockedBadge(null);
          }, 3000);
        }
      });
    };

    checkBadges();
  }, [events, focusModeCount, badges, onBadgeUnlock]);

  // Generar confeti
  const renderConfetti = () => {
    if (!showConfetti) return null;
    
    return (
      <div className="confetti-container">
        {Array.from({ length: 50 }).map((_, i) => (
          <div
            key={i}
            className="confetti-piece"
            style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 2}s`,
              backgroundColor: ['#ff69b4', '#00ff9d', '#8a2be2', '#ffd700'][Math.floor(Math.random() * 4)],
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="gamification-system">
      {renderConfetti()}
      
      {unlockedBadge && (
        <div className="badge-unlock-notification">
          <div className="badge-unlock-content">
            <span className="badge-icon">{unlockedBadge.icon}</span>
            <div>
              <h4>¡Insignia Desbloqueada!</h4>
              <p>{unlockedBadge.name} - {unlockedBadge.description}</p>
            </div>
          </div>
        </div>
      )}

      {/* Barra de energía FranXX */}
      <div className="energy-bar-container">
        <div className="energy-bar-header">
          <span className="energy-label">Energía FranXX</span>
          <span className="energy-value">{Math.round(energyLevel)}%</span>
        </div>
        <div className="energy-bar">
          <div 
            className="energy-fill"
            style={{ 
              width: `${energyLevel}%`,
              background: energyLevel === 100 
                ? 'linear-gradient(90deg, #00ff9d, #ff69b4)' 
                : 'linear-gradient(90deg, #ff69b4, #8a2be2)'
            }}
          />
        </div>
        {energyLevel === 100 && (
          <div className="energy-max-message">
            ¡Mi Darling! ¡Eres increíble! 🌸
          </div>
        )}
      </div>

      {/* Galería de insignias */}
      <div className="badges-gallery">
        <h3>🌸 Colección de Insignias</h3>
        <div className="badges-grid">
          {BADGES.map(badge => (
            <div 
              key={badge.id}
              className={`badge-item ${badges.includes(badge.id) ? 'unlocked' : 'locked'} card-hover``}
              title={badge.description}
            >
              <div className="badge-icon-container">
                {badges.includes(badge.id) ? badge.icon : '🔒'}
              </div>
              <div className="badge-name">{badge.name}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Hook para gestionar el contador de modo focus
export function useFocusMode() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem('focusModeCount') || '0';
    setCount(parseInt(saved));
  }, []);

  const increment = () => {
    const newCount = count + 1;
    setCount(newCount);
    localStorage.setItem('focusModeCount', newCount.toString());
  };

  return { count, increment };
}