import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  addDaysToDate,
  computeEventEnd,
  buildGoogleCalendarAddUrl,
  exportEventsToIcs,
  parseIcsEvents,
  getSpainHolidays,
  pushEventToGoogleCalendar,
} from './googleCalendar';

describe('addDaysToDate', () => {
  it('suma días cruzando meses y años', () => {
    expect(addDaysToDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDate('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysToDate('2024-02-28', 1)).toBe('2024-02-29'); // bisiesto
  });
});

describe('computeEventEnd', () => {
  it('todo el día termina al día siguiente', () => {
    expect(computeEventEnd('2026-06-10', null, null)).toEqual({
      date: '2026-06-11',
      time: null,
    });
  });

  it('sin hora de fin usa +30 minutos por defecto', () => {
    expect(computeEventEnd('2026-06-10', '09:00', null)).toEqual({
      date: '2026-06-10',
      time: '09:30',
    });
  });

  it('fin igual al inicio no produce duración cero', () => {
    expect(computeEventEnd('2026-06-10', '09:00', '09:00')).toEqual({
      date: '2026-06-10',
      time: '09:30',
    });
  });

  it('fin anterior al inicio cruza la medianoche', () => {
    expect(computeEventEnd('2026-06-10', '22:00', '01:00')).toEqual({
      date: '2026-06-11',
      time: '01:00',
    });
  });

  it('el default +30 puede cruzar la medianoche', () => {
    expect(computeEventEnd('2026-06-10', '23:45', null)).toEqual({
      date: '2026-06-11',
      time: '00:15',
    });
  });

  it('respeta una hora de fin válida', () => {
    expect(computeEventEnd('2026-06-10', '09:00', '10:30')).toEqual({
      date: '2026-06-10',
      time: '10:30',
    });
  });
});

describe('buildGoogleCalendarAddUrl', () => {
  it('evento de todo el día abarca dos días (DTEND exclusivo)', () => {
    const url = buildGoogleCalendarAddUrl({ title: 'Prueba', date: '2026-06-10' });
    const dates = new URL(url).searchParams.get('dates');
    expect(dates).toBe('20260610/20260611');
  });

  it('evento con hora sin fin termina a las +30 min', () => {
    const url = buildGoogleCalendarAddUrl({
      title: 'Prueba',
      date: '2026-06-10',
      start_time: '09:00',
    });
    const dates = new URL(url).searchParams.get('dates');
    expect(dates).toBe('20260610T090000/20260610T093000');
  });
});

describe('exportEventsToIcs', () => {
  it('todo el día: DTEND = día siguiente', () => {
    const ics = exportEventsToIcs([
      { id: 1, title: 'Todo el día', date: '2026-06-10' },
    ]);
    expect(ics).toContain('DTSTART;VALUE=DATE:20260610');
    expect(ics).toContain('DTEND;VALUE=DATE:20260611');
    expect(ics).not.toMatch(/DTEND;VALUE=DATE:20260610/);
  });

  it('con hora y sin fin: DTEND = inicio + 30 min', () => {
    const ics = exportEventsToIcs([
      { id: 1, title: 'Cita', date: '2026-06-10', start_time: '09:00' },
    ]);
    expect(ics).toContain('DTSTART;TZID=Europe/Madrid:20260610T090000');
    expect(ics).toContain('DTEND;TZID=Europe/Madrid:20260610T093000');
  });

  it('con hora de fin válida la respeta', () => {
    const ics = exportEventsToIcs([
      { id: 1, title: 'Cita', date: '2026-06-10', start_time: '09:00', end_time: '10:30' },
    ]);
    expect(ics).toContain('DTEND;TZID=Europe/Madrid:20260610T103000');
  });

  it('exporta UID y estructura VCALENDAR válida', () => {
    const ics = exportEventsToIcs([
      { id: 42, title: 'Con UID', date: '2026-06-10', start_time: '09:00', end_time: '10:00' },
    ]);
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR')).toBe(true);
    expect(ics).toContain('UID:42-2026-06-10@miha.es');
    expect(ics).toContain('SUMMARY:Con UID');
  });
});

describe('parseIcsEvents', () => {
  const wrap = (vevents) =>
    ['BEGIN:VCALENDAR', 'VERSION:2.0', ...vevents, 'END:VCALENDAR'].join('\r\n');

  it('parsea evento con hora local y devuelve date/start/end', () => {
    const ics = wrap([
      'BEGIN:VEVENT',
      'UID:a@t',
      'DTSTART;TZID=Europe/Madrid:20260610T090000',
      'DTEND;TZID=Europe/Madrid:20260610T103000',
      'SUMMARY:Cita con Miha',
      'END:VEVENT',
    ]);
    const [ev] = parseIcsEvents(ics);
    expect(ev).toMatchObject({
      title: 'Cita con Miha',
      date: '2026-06-10',
      start_time: '09:00',
      end_time: '10:30',
      recurring: false,
    });
  });

  it('evento de todo el día no tiene horas', () => {
    const ics = wrap([
      'BEGIN:VEVENT',
      'UID:b@t',
      'DTSTART;VALUE=DATE:20260610',
      'DTEND;VALUE=DATE:20260611',
      'SUMMARY:Todo el día',
      'END:VEVENT',
    ]);
    const [ev] = parseIcsEvents(ics);
    expect(ev.date).toBe('2026-06-10');
    expect(ev.start_time).toBeNull();
    expect(ev.end_time).toBeNull();
  });

  it('convierte timestamps Z de Google a hora local de Madrid', () => {
    // Verano (CEST, +2): 09:00Z → 11:00
    const summer = wrap([
      'BEGIN:VEVENT',
      'UID:z1@t',
      'DTSTART:20260701T090000Z',
      'SUMMARY:Verano',
      'END:VEVENT',
    ]);
    expect(parseIcsEvents(summer)[0]).toMatchObject({
      date: '2026-07-01',
      start_time: '11:00',
    });

    // Invierno (CET, +1): 09:00Z → 10:00
    const winter = wrap([
      'BEGIN:VEVENT',
      'UID:z2@t',
      'DTSTART:20260115T090000Z',
      'SUMMARY:Invierno',
      'END:VEVENT',
    ]);
    expect(parseIcsEvents(winter)[0]).toMatchObject({
      date: '2026-01-15',
      start_time: '10:00',
    });
  });

  it('deduplica por UID y gana el de mayor SEQUENCE', () => {
    const ics = wrap([
      'BEGIN:VEVENT',
      'UID:dup@t',
      'SEQUENCE:0',
      'DTSTART;TZID=Europe/Madrid:20260610T090000',
      'SUMMARY:Versión vieja',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:dup@t',
      'SEQUENCE:2',
      'DTSTART;TZID=Europe/Madrid:20260610T100000',
      'SUMMARY:Versión nueva',
      'END:VEVENT',
    ]);
    const parsed = parseIcsEvents(ics);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('Versión nueva');
    expect(parsed[0].start_time).toBe('10:00');
  });

  it('marca recurring=true cuando hay RRULE', () => {
    const ics = wrap([
      'BEGIN:VEVENT',
      'UID:r@t',
      'DTSTART;TZID=Europe/Madrid:20260610T090000',
      'RRULE:FREQ=WEEKLY;BYDAY=MO',
      'SUMMARY:Semanal',
      'END:VEVENT',
    ]);
    expect(parseIcsEvents(ics)[0].recurring).toBe(true);
  });

  it('descpliega líneas plegadas (folded)', () => {
    const ics = wrap([
      'BEGIN:VEVENT',
      'UID:f@t',
      'DTSTART;TZID=Europe/Madrid:20260610T090000',
      'SUMMARY:Una descripción muy larga que viene',
      ' plegada en varias líneas según RFC 5545',
      'END:VEVENT',
    ]);
    const [ev] = parseIcsEvents(ics);
    expect(ev.title).toContain('plegada en varias líneas');
  });

  it('exporta → parsea sin pérdidas (roundtrip)', () => {
    const original = [
      { id: 7, title: 'Concierto', date: '2026-07-04', start_time: '21:00', end_time: '23:30' },
      { id: 8, title: 'Viaje', date: '2026-07-05' },
    ];
    const parsed = parseIcsEvents(exportEventsToIcs(original));
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      title: 'Concierto',
      date: '2026-07-04',
      start_time: '21:00',
      end_time: '23:30',
    });
    expect(parsed[1]).toMatchObject({ title: 'Viaje', date: '2026-07-05' });
    // El evento de todo el día nunca debe tener end == start
    expect(parsed[1].end_time).toBeNull();
  });
});

describe('getSpainHolidays', () => {
  it('incluye los festivos fijos del año pedido', () => {
    const dates = getSpainHolidays(2026).map((h) => h.date);
    expect(dates).toContain('2026-01-01'); // Año Nuevo
    expect(dates).toContain('2026-01-06'); // Reyes
    expect(dates).toContain('2026-12-06'); // Constitución
    expect(dates).toContain('2026-12-25'); // Navidad
  });

  it('calcula la Semana Santa (Pascua 2026 = 5 abril)', () => {
    const dates = getSpainHolidays(2026);
    expect(dates.find((h) => h.title === 'Jueves Santo')?.date).toBe('2026-04-02');
    expect(dates.find((h) => h.title === 'Viernes Santo')?.date).toBe('2026-04-03');
    expect(dates.find((h) => h.title === 'Corpus Christi')?.date).toBe('2026-06-04');
  });

  it('Pascua 2027 = 28 de marzo', () => {
    const dates = getSpainHolidays(2027);
    expect(dates.find((h) => h.title === 'Jueves Santo')?.date).toBe('2027-03-25');
    expect(dates.find((h) => h.title === 'Corpus Christi')?.date).toBe('2027-05-27');
  });

  it('devuelve fechas únicas ordenadas', () => {
    const dates = getSpainHolidays(2027).map((h) => h.date);
    expect(new Set(dates).size).toBe(dates.length);
    const sorted = [...dates].sort();
    expect(dates).toEqual(sorted);
  });
});

describe('pushEventToGoogleCalendar', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const mockFetch = () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'gcal-1' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('todo el día: end = día siguiente (nunca igual a start)', async () => {
    const fetchMock = mockFetch();
    await pushEventToGoogleCalendar('tok', { title: 'Todo el día', date: '2026-06-10' });
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.start).toEqual({ date: '2026-06-10' });
    expect(payload.end).toEqual({ date: '2026-06-11' });
  });

  it('con hora y sin fin: end = inicio + 30 min', async () => {
    const fetchMock = mockFetch();
    await pushEventToGoogleCalendar('tok', {
      title: 'Cita',
      date: '2026-06-10',
      start_time: '09:00',
    });
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.start.dateTime).toBe('2026-06-10T09:00:00');
    expect(payload.end.dateTime).toBe('2026-06-10T09:30:00');
    expect(payload.end.timeZone).toBe('Europe/Madrid');
  });

  it('propaga errores de la API de Google', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: 'Invalid Credentials' } }),
      })
    );
    await expect(
      pushEventToGoogleCalendar('bad-token', { title: 'X', date: '2026-06-10' })
    ).rejects.toThrow('Invalid Credentials');
  });
});
