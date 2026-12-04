import React, { useState, useEffect } from 'react';

export default function Diary({ token }) {
  const [entries, setEntries] = useState([]);
  const [currentEntry, setCurrentEntry] = useState('');
  const [mood, setMood] = useState('feliz');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);

  const moods = [
    { id: 'feliz', name: 'Feliz', emoji: '😊' },
    { id: 'neutral', name: 'Neutral', emoji: '😐' },
    { id: 'triste', name: 'Triste', emoji: '😢' },
    { id: 'enfadado', name: 'Enfadado', emoji: '😠' },
    { id: 'emocionado', name: 'Emocionado', emoji: '🤗' },
    { id: 'cansado', name: 'Cansado', emoji: '😴' }
  ];

  useEffect(() => {
    fetchEntries();
  }, []);

  async function fetchEntries() {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/diary`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setEntries(data);
    } catch (error) {
      console.error('Error:', error);
    }
  }

  async function saveEntry() {
    if (!currentEntry.trim()) return;
    setLoading(true);
    try {
      await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/diary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ date: selectedDate, content: currentEntry, mood })
      });
      setCurrentEntry('');
      fetchEntries();
    } catch (error) {
      console.error('Error:', error);
    }
    setLoading(false);
  }

  const todayEntry = entries.find(e => e.date === selectedDate);

  return (
    <div className="diary-container">
      <h2>📓 Diario Zero Two</h2>
      <div className="diary-date-selector">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
        />
      </div>
      <div className="diary-mood-selector">
        {moods.map(m => (
          <button
            key={m.id}
            className={`mood-btn ${mood === m.id ? 'active' : ''}`}
            onClick={() => setMood(m.id)}
          >
            {m.emoji} {m.name}
          </button>
        ))}
      </div>
      <textarea
        className="diary-text"
        placeholder="¿Qué te gustaría escribir hoy?..."
        value={currentEntry}
        onChange={(e) => setCurrentEntry(e.target.value)}
        rows="6"
      />
      <button onClick={saveEntry} disabled={loading || !currentEntry.trim()} className="btn-primary">
        {loading ? 'Guardando...' : 'Guardar entrada'}
      </button>
      {todayEntry && (
        <div className="diary-entry-display">
          <div className="diary-entry-header">
            <span className="diary-entry-mood">{moods.find(m => m.id === todayEntry.mood)?.emoji || '😊'}</span>
            <span className="diary-entry-date">{todayEntry.date}</span>
          </div>
          <p className="diary-entry-content">{todayEntry.content}</p>
        </div>
      )}
      <div className="diary-history">
        <h3>Historial</h3>
        {entries.slice(0, 10).map(entry => (
          <div key={entry.id} className="diary-history-item">
            <span>{moods.find(m => m.id === entry.mood)?.emoji || '😊'}</span>
            <span>{entry.date}</span>
            <span className="diary-history-preview">{entry.content.substring(0, 50)}...</span>
          </div>
        ))}
      </div>
    </div>
  );
}
