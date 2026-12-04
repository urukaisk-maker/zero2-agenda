import React, { useState } from 'react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, subMonths, addWeeks, subWeeks, isSameDay } from 'date-fns';
import { es } from 'date-fns/locale';

export default function CalendarView({ events, onDateClick, onEventClick }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState('month');

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const days = [];
  let day = startDate;
  while (day <= endDate) {
    days.push(day);
    day = addDays(day, 1);
  }

  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  function getEventsForDate(date) {
    return events.filter(e => e.date === format(date, 'yyyy-MM-dd'));
  }

  function navigate(direction) {
    if (view === 'month') {
      setCurrentDate(direction === 'next' ? addMonths(currentDate, 1) : subMonths(currentDate, 1));
    } else if (view === 'week') {
      setCurrentDate(direction === 'next' ? addWeeks(currentDate, 1) : subWeeks(currentDate, 1));
    }
  }

  return (
    <div className="calendar-view">
      <div className="calendar-header">
        <button onClick={() => navigate('prev')}>‹</button>
        <h3>{format(currentDate, 'MMMM yyyy', { locale: es })}</h3>
        <button onClick={() => navigate('next')}>›</button>
      </div>
      <div className="calendar-view-toggle">
        <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}>Mes</button>
        <button className={view === 'week' ? 'active' : ''} onClick={() => setView('week')}>Semana</button>
      </div>
      {view === 'month' && (
        <>
          <div className="calendar-weekdays">
            {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(day => (
              <div key={day} className="weekday">{day}</div>
            ))}
          </div>
          <div className="calendar-days">
            {weeks.map((week, i) => (
              <div key={i} className="calendar-week">
                {week.map((day, j) => {
                  const dayEvents = getEventsForDate(day);
                  const isCurrentMonth = day >= monthStart && day <= monthEnd;
                  return (
                    <div 
                      key={j} 
                      className={`calendar-day ${isCurrentMonth ? 'current' : 'other'} ${isSameDay(day, new Date()) ? 'today' : ''}`}
                      onClick={() => onDateClick(format(day, 'yyyy-MM-dd'))}
                    >
                      <span className="day-number">{format(day, 'd')}</span>
                      <div className="day-events">
                        {dayEvents.slice(0, 3).map(event => (
                          <div 
                            key={event.id} 
                            className="mini-event"
                            style={{ backgroundColor: getCategoryColor(event.category) }}
                            onClick={(e) => { e.stopPropagation(); onEventClick(event); }}
                          >
                            {event.title}
                          </div>
                        ))}
                        {dayEvents.length > 3 && <span className="more-events">+{dayEvents.length - 3}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function getCategoryColor(categoryId) {
  const colors = {
    trabajo: '#FF6B6B',
    personal: '#4ECDC4',
    salud: '#45B7D1',
    finanzas: '#96CEB4',
    estudio: '#FFEAA7',
    ocio: '#DDA0DD',
    familia: '#F7DC6F',
    otros: '#BB8FCE'
  };
  return colors[categoryId] || colors.otros;
}