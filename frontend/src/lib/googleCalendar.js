export const SPAIN_HOLIDAYS = [
  { date: '2026-12-06', title: 'Día de la Constitución Española' },
  { date: '2026-12-08', title: 'La Inmaculada Concepción' },
  { date: '2026-12-24', title: 'Nochebuena' },
  { date: '2026-12-25', title: 'Navidad' },
  { date: '2026-12-26', title: 'San Esteban' },
  { date: '2026-12-27', title: 'Día de la Sagrada Familia' },
  { date: '2026-12-31', title: 'Nochevieja' },
  { date: '2027-01-01', title: 'Año Nuevo' },
  { date: '2027-01-06', title: 'Epifanía del Señor (Reyes)' },
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatGCalStamp(dateStr, timeStr) {
  const cleanDate = (dateStr || '').replace(/-/g, '');
  if (!timeStr) return cleanDate;
  const [hh = '09', mm = '00'] = timeStr.split(':');
  return `${cleanDate}T${pad2(hh)}${pad2(mm)}00`;
}

export function buildGoogleCalendarAddUrl(event) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || 'Evento Agenda Miha',
  });

  if (event.date) {
    if (event.start_time) {
      const start = formatGCalStamp(event.date, event.start_time);
      const end = formatGCalStamp(
        event.date,
        event.end_time || event.start_time
      );
      params.set('dates', `${start}/${end}`);
    } else {
      const d = event.date.replace(/-/g, '');
      const next = new Date(`${event.date}T12:00:00`);
      next.setDate(next.getDate() + 1);
      const endD = `${next.getFullYear()}${pad2(next.getMonth() + 1)}${pad2(next.getDate())}`;
      params.set('dates', `${d}/${endD}`);
    }
  }

  if (event.description) {
    params.set('details', event.description);
  }
  params.set('ctz', 'Europe/Madrid');

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function exportEventsToIcs(events) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Agenda Miha//Miha.es//ES',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Agenda Miha',
    'X-WR-TIMEZONE:Europe/Madrid',
  ];

  events.forEach((ev, idx) => {
    if (!ev.date) return;
    const uid = `${ev.id || idx}-${ev.date}@miha.es`;
    const summary = (ev.title || 'Evento').replace(/\n/g, ' ');
    const desc = (ev.description || '').replace(/\n/g, '\\n');

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}`);
    if (ev.start_time) {
      lines.push(`DTSTART;TZID=Europe/Madrid:${formatGCalStamp(ev.date, ev.start_time)}`);
      lines.push(
        `DTEND;TZID=Europe/Madrid:${formatGCalStamp(ev.date, ev.end_time || ev.start_time)}`
      );
    } else {
      lines.push(`DTSTART;VALUE=DATE:${ev.date.replace(/-/g, '')}`);
      lines.push(`DTEND;VALUE=DATE:${ev.date.replace(/-/g, '')}`);
    }
    lines.push(`SUMMARY:${summary}`);
    if (desc) lines.push(`DESCRIPTION:${desc}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function parseIcsDateTime(raw) {
  if (!raw) return { date: null, time: null };
  const val = raw.trim();
  const dateOnly = val.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    return { date: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`, time: null };
  }
  const dateTime = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
  if (dateTime) {
    return {
      date: `${dateTime[1]}-${dateTime[2]}-${dateTime[3]}`,
      time: `${dateTime[4]}:${dateTime[5]}`,
    };
  }
  return { date: null, time: null };
}

export function parseIcsEvents(icsText) {
  const unfolded = (icsText || '').replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const parsed = [];

  for (const block of blocks) {
    const body = block.split('END:VEVENT')[0];
    const getField = (name) => {
      const m = body.match(new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, 'm'));
      return m ? m[1].trim() : '';
    };

    const summary = getField('SUMMARY').replace(/\\n/g, ' ').replace(/\\,/g, ',');
    const description = getField('DESCRIPTION').replace(/\\n/g, '\n').replace(/\\,/g, ',');
    const dtStart = parseIcsDateTime(getField('DTSTART'));
    const dtEnd = parseIcsDateTime(getField('DTEND'));

    if (summary && dtStart.date) {
      parsed.push({
        title: summary,
        date: dtStart.date,
        start_time: dtStart.time,
        end_time: dtEnd.time,
        description: description || 'Importado desde Google Calendar (.ics)',
        category: 'personal',
        recurring: false,
        completed: false,
      });
    }
  }

  return parsed;
}

export async function fetchGoogleCalendarEvents(providerToken, timeMinIso, timeMaxIso) {
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '100',
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${providerToken}`,
      },
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Google Calendar HTTP ${res.status}`);
  }

  const data = await res.json();
  return (data.items || [])
    .filter((item) => item.status !== 'cancelled')
    .map((item) => {
      const startIso = item.start?.dateTime || item.start?.date || '';
      const endIso = item.end?.dateTime || item.end?.date || '';
      const date = startIso.slice(0, 10);
      const start_time = item.start?.dateTime ? startIso.slice(11, 16) : null;
      const end_time = item.end?.dateTime ? endIso.slice(11, 16) : null;
      return {
        title: item.summary || 'Evento Google Calendar',
        date,
        start_time,
        end_time,
        description: item.description || item.location || 'Sincronizado con Google Calendar',
        category: 'personal',
        recurring: false,
        completed: false,
      };
    })
    .filter((ev) => ev.date);
}

export async function pushEventToGoogleCalendar(providerToken, event) {
  const payload = {
    summary: event.title,
    description: event.description || 'Creado desde Agenda Miha (miha.es)',
    start: event.start_time
      ? { dateTime: `${event.date}T${event.start_time.slice(0, 5)}:00`, timeZone: 'Europe/Madrid' }
      : { date: event.date },
    end: event.start_time
      ? {
          dateTime: `${event.date}T${(event.end_time || event.start_time).slice(0, 5)}:00`,
          timeZone: 'Europe/Madrid',
        }
      : { date: event.date },
  };

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${providerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Error subiendo a Google Calendar (${res.status})`);
  }

  return res.json();
}
