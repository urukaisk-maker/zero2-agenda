import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function StatsDashboard({ token }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeChart, setActiveChart] = useState('bar');

  useEffect(() => {
    fetchStats();
  }, []);

  async function fetchStats() {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setStats(data);
    } catch (error) {
      console.error('Error:', error);
    }
    setLoading(false);
  }

  function exportCSV() {
    if (!stats) return;
    const csvContent = [
      ['Métrica', 'Valor'],
      ['Total Eventos', stats.total],
      ['Completados', stats.completed],
      ['Pendientes', stats.pending],
      ['Tasa de Completado', `${stats.completionRate}%`],
      ['Misiones Total', stats.missions?.total || 0],
      ['Misiones Completadas', stats.missions?.completed || 0],
      ['Hábitos Activos', stats.habits?.total || 0],
      ['Racha Total', stats.habits?.streak || 0],
      ['Entradas Diario', stats.diary?.entries || 0],
      ['Recetas', stats.recipes?.total || 0]
    ].map(row => row.join(',')).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'zero2-stats.csv');
    link.click();
  }

  function exportJSON() {
    if (!stats) return;
    const dataStr = JSON.stringify(stats, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const link = document.createElement('a');
    link.setAttribute('href', dataUri);
    link.setAttribute('download', 'zero2-stats.json');
    link.click();
  }

  if (loading) return <div className="stats-loading">Cargando estadísticas...</div>;
  if (!stats) return <div className="stats-error">Error al cargar estadísticas</div>;

  const categories = [
    { id: 'trabajo', name: 'Trabajo', color: '#FF6B6B', icon: '💼' },
    { id: 'personal', name: 'Personal', color: '#4ECDC4', icon: '👤' },
    { id: 'salud', name: 'Salud', color: '#45B7D1', icon: '🏥' },
    { id: 'finanzas', name: 'Finanzas', color: '#96CEB4', icon: '💰' },
    { id: 'estudio', name: 'Estudio', color: '#FFEAA7', icon: '📚' },
    { id: 'ocio', name: 'Ocio', color: '#DDA0DD', icon: '🎮' },
    { id: 'familia', name: 'Familia', color: '#F7DC6F', icon: '👨‍👩‍👧' },
    { id: 'otros', name: 'Otros', color: '#BB8FCE', icon: '📌' }
  ];

  const categoryData = {
    labels: categories.map(cat => cat.name),
    datasets: [{
      label: 'Eventos',
      data: categories.map(cat => stats.byCategory?.[cat.id] || 0),
      backgroundColor: categories.map(cat => cat.color),
      borderColor: categories.map(cat => cat.color),
      borderWidth: 1,
    }]
  };

  const barData = {
    labels: ['Completados', 'Pendientes'],
    datasets: [{
      label: 'Eventos',
      data: [stats.completed, stats.pending],
      backgroundColor: ['#28a745', '#ffc107'],
      borderColor: ['#28a745', '#ffc107'],
      borderWidth: 1,
    }]
  };

  const lineData = {
    labels: categories.map(cat => cat.name),
    datasets: [{
      label: 'Eventos por Categoría',
      data: categories.map(cat => stats.byCategory?.[cat.id] || 0),
      borderColor: '#ff69b4',
      backgroundColor: 'rgba(255,105,180,0.1)',
      tension: 0.4,
      fill: true,
      pointBackgroundColor: categories.map(cat => cat.color),
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#e0e0e0' }
      }
    },
    scales: {
      x: {
        ticks: { color: '#e0e0e0' },
        grid: { color: 'rgba(255,255,255,0.1)' }
      },
      y: {
        ticks: { color: '#e0e0e0' },
        grid: { color: 'rgba(255,255,255,0.1)' }
      }
    }
  };

  return (
    <div className="stats-dashboard">
      <div className="stats-header">
        <h2>📊 Dashboard de Productividad</h2>
        <div className="stats-actions">
          <button onClick={exportCSV} className="btn-export">📥 CSV</button>
          <button onClick={exportJSON} className="btn-export">📥 JSON</button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-icon">📅</span>
            <h3>Total Eventos</h3>
          </div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-icon">✅</span>
            <h3>Completados</h3>
          </div>
          <div className="stat-value success">{stats.completed}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-icon">⏳</span>
            <h3>Pendientes</h3>
          </div>
          <div className="stat-value warning">{stats.pending}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-icon">📈</span>
            <h3>Tasa Completado</h3>
          </div>
          <div className="stat-value">{stats.completionRate}%</div>
        </div>
      </div>

      <div className="charts-container">
        <div className="chart-controls">
          <button 
            className={`chart-btn ${activeChart === 'bar' ? 'active' : ''}`}
            onClick={() => setActiveChart('bar')}
          >📊 Barras</button>
          <button 
            className={`chart-btn ${activeChart === 'pie' ? 'active' : ''}`}
            onClick={() => setActiveChart('pie')}
          >🥧 Circular</button>
          <button 
            className={`chart-btn ${activeChart === 'line' ? 'active' : ''}`}
            onClick={() => setActiveChart('line')}
          >📈 Línea</button>
        </div>

        <div className="chart-wrapper">
          {activeChart === 'bar' && <Bar data={barData} options={chartOptions} />}
          {activeChart === 'pie' && <Pie data={categoryData} options={chartOptions} />}
          {activeChart === 'line' && <Line data={lineData} options={chartOptions} />}
        </div>
      </div>

      <div className="stats-section">
        <h3>Eventos por Categoría</h3>
        <div className="category-stats">
          {categories.map(cat => (
            <div key={cat.id} className="category-stat">
              <span className="category-icon">{cat.icon}</span>
              <span className="category-name">{cat.name}</span>
              <div className="category-bar">
                <div 
                  className="category-progress" 
                  style={{ width: `${stats.total > 0 ? (stats.byCategory?.[cat.id] / stats.total) * 100 : 0}%` }}
                ></div>
              </div>
              <span className="category-count">{stats.byCategory?.[cat.id] || 0}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="stats-section">
        <h3>Resumen Adicional</h3>
        <div className="stats-grid">
          <div className="stat-card">
            <h4>Misiones</h4>
            <p>{stats.missions?.completed || 0} de {stats.missions?.total || 0} completadas</p>
          </div>
          <div className="stat-card">
            <h4>Hábitos</h4>
            <p>{stats.habits?.total || 0} activos, racha total: {stats.habits?.streak || 0} días</p>
          </div>
          <div className="stat-card">
            <h4>Diario</h4>
            <p>{stats.diary?.entries || 0} entradas</p>
          </div>
          <div className="stat-card">
            <h4>Recetas</h4>
            <p>{stats.recipes?.total || 0} recetas guardadas</p>
          </div>
        </div>
      </div>
    </div>
  );
}
