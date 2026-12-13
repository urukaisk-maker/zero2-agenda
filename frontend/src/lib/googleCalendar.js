// ===== Festivos de España =====
// Calculados por año (fijos + Semana Santa via cálculo de Pascua) para que no
// caduca como la antigua lista hardcodeada. Se añaden también los días
// locales/no laborables que venía mostrando la app (Nochebuena, San Esteban,
// Sagrada Familia, Nochevieja).

function pad2(n) {
  return String(n).padStart(2, '0');
}

// Pascua (algoritmo de Meeus/Jones/Butcher) → domingo de Pascua del año `year`.
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

// Suma n días a una fecha 'YYYY-MM-DD' (aritmética UTC, sin problemas de husos).
export function addDaysToDate(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

// Festivos nacionales de España para un año concreto, ordenados por fecha.
export function getSpainHolidays(year) {
  const easter = easterSunday(year);
  const easterStr = `${easter.getUTCFullYear()}-${pad2(easter.getUTCMonth() + 1)}-${pad2(easter.getUTCDate())}`;
  const easterOffset = (n) => addDaysToDate(easterStr, n);

  const holidays = [
    { date: `${year}-01-01`, title: 'Año Nuevo' },
    { date: `${year}-01-06`, title: 'Epifanía del Señor (Reyes)' },
    { date: easterOffset(-3), title: 'Jueves Santo' },
    { date: easterOffset(-2), title: 'Viernes Santo' },
    { date: `${year}-05-01`, title: 'Fiesta del Trabajo' },
    { date: easterOffset(60), title: 'Corpus Christi' },
    { date: `${year}-08-15`, title: 'Asunción de la Virgen' },
    { date: `${year}-10-12`, title: 'Fiesta Nacional de España' },
    { date: `${year}-11-01`, title: 'Todos los Santos' },
    { date: `${year}-12-06`, title: 'Día de la Constitución Española' },
    { date: `${year}-12-08`, title: 'La Inmaculada Concepción' },
    { date: `${year}-12-24`, title: 'Nochebuena' },
    { date: `${year}-12-25`, title: 'Navidad' },
    { date: `${year}-12-26`, title: 'San Esteban' },
    { date: `${year}-12-27`, title: 'Día de la Sagrada Familia' },
    { date: `${year}-12-31`, title: 'Nochevieja' },
  ];

  return holidays.sort((x, y) => x.date.localeCompare(y.date));
}

function formatGCalStamp(dateStr, timeStr) {
  const cleanDate = (dateStr || '').replace(/-/g, '');
  if (!timeStr) return cleanDate;
  const [hh = '09', mm = '00'] = timeStr.split(':');
  return `${cleanDate}T${pad2(hh)}${pad2(mm)}00`;
}

// Fin efectivo de un evento. Devuelve { date, time } nunca igual al inicio:
// - sin hora de fin → +30 minutos (puede cruzar la medianoche)
// - fin < inicio → fin al día siguiente (eventos que cruzan medianoche)
// - sin hora de inicio (todo el día) → día siguiente
export function computeEventEnd(date, startTime, endTime) {
  if (!startTime) {
    return { date: addDaysToDate(date, 1), time: null };
  }
  if (endTime && endTime > startTime) {
    return { date, time: endTime };
  }
  if (endTime && endTime < startTime) {
    return { date: addDaysToDate(date, 1), time: endTime };
  }
  // Sin fin (o fin = inicio): +30 min por defecto, con cruce de medianoche
  const [hh = '0', mm = '0'] = startTime.split(':');
  const start = new Date(`${date}T${pad2(hh)}:${pad2(mm)}:00Z`);
  start.setUTCMinutes(start.getUTCMinutes() + 30);
  return {
    date: `${start.getUTCFullYear()}-${pad2(start.getUTCMonth() + 1)}-${pad2(start.getUTCDate())}`,
    time: `${pad2(start.getUTCHours())}:${pad2(start.getUTCMinutes())}`,
  };
}

export function buildGoogleCalendarAddUrl(event) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || 'Evento Agenda Miha',
  });

  if (event.date) {
    if (event.start_time) {
      const end = computeEventEnd(event.date, event.start_time, event.end_time);
      const start = formatGCalStamp(event.date, event.start_time);
      const endStamp = end.time
        ? formatGCalStamp(end.date, end.time)
        : end.date.replace(/-/g, '');
      params.set('dates', `${start}/${endStamp}`);
    } else {
      const d = event.date.replace(/-/g, '');
      const endD = addDaysToDate(event.date, 1).replace(/-/g, '');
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
      const end = computeEventEnd(ev.date, ev.start_time, ev.end_time);
      lines.push(`DTSTART;TZID=Europe/Madrid:${formatGCalStamp(ev.date, ev.start_time)}`);
      lines.push(
        `DTEND;TZID=Europe/Madrid:${formatGCalStamp(end.date, end.time)}`
      );
    } else {
      // Todo el día: DTEND debe ser EXCLUSIVO (día siguiente), igual que en
      // Google Calendar; con DTEND = DTSTART los calendarios lo descartan.
      lines.push(`DTSTART;VALUE=DATE:${ev.date.replace(/-/g, '')}`);
      lines.push(`DTEND;VALUE=DATE:${addDaysToDate(ev.date, 1).replace(/-/g, '')}`);
    }
    lines.push(`SUMMARY:${summary}`);
    if (desc) lines.push(`DESCRIPTION:${desc}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

// Desplaza un timestamp horario a hora local de Madrid (Europe/Madrid, con
// horario de verano europeo: último domingo de marzo 01:00Z → +2, último
// domingo de octubre 01:00Z → +1). Acepta 'YYYYMMDDTHHMMSS' con 'Z' final.
function parseIcsDateTime(raw) {
  if (!raw) return { date: null, time: null };
  const val = raw.trim();
  const dateOnly = val.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    return { date: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`, time: null };
  }
  const dateTime = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (dateTime) {
    const [, y, mo, d, hh, mm, , isUtc] = dateTime;
    if (isUtc) {
      const utc = Date.UTC(+y, +mo - 1, +d, +hh, +mm);
      const local = new Date(utc + madridOffsetMinutes(new Date(utc)) * 60000);
      return {
        date: `${local.getUTCFullYear()}-${pad2(local.getUTCMonth() + 1)}-${pad2(local.getUTCDate())}`,
        time: `${pad2(local.getUTCHours())}:${pad2(local.getUTCMinutes())}`,
      };
    }
    return {
      date: `${y}-${mo}-${d}`,
      time: `${hh}:${mm}`,
    };
  }
  return { date: null, time: null };
}

// Offset (minutos) de Europe/Madrid para un instante UTC.
function madridOffsetMinutes(utcDate) {
  const year = utcDate.getUTCFullYear();
  const lastSundayOfMonth = (monthIdx) => {
    const lastDay = new Date(Date.UTC(year, monthIdx + 1, 0));
    lastDay.setUTCDate(lastDay.getUTCDate() - lastDay.getUTCDay());
    return lastDay;
  };
  const dstStart = lastSundayOfMonth(2); // último domingo de marzo
  dstStart.setUTCHours(1, 0, 0, 0);
  const dstEnd = lastSundayOfMonth(9); // último domingo de octubre
  dstEnd.setUTCHours(1, 0, 0, 0);
  return utcDate >= dstStart && utcDate < dstEnd ? 120 : 60;
}

export function parseIcsEvents(icsText) {
  const unfolded = (icsText || '').replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const parsed = [];
  // Dedup por UID: un mismo evento (o sus instancias/overrides) solo entra una
  // vez; gana el de mayor SEQUENCE y, en empate, el último del archivo.
  const byUid = new Map();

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
    const uid = getField('UID');
    const sequence = parseInt(getField('SEQUENCE') || '0', 10) || 0;
    const hasRecurrence = Boolean(getField('RRULE'));

    if (!summary || !dtStart.date) continue;

    const event = {
      title: summary,
      date: dtStart.date,
      start_time: dtStart.time,
      end_time: dtEnd.time,
      description: description || 'Importado desde Google Calendar (.ics)',
      category: 'personal',
      recurring: hasRecurrence,
      completed: false,
    };

    if (uid) {
      const existing = byUid.get(uid);
      if (existing && existing.sequence > sequence) continue;
      byUid.set(uid, { sequence, event });
    } else {
      parsed.push(event);
    }
  }

  // Respeta el orden del archivo para los eventos con UID
  for (const { event } of byUid.values()) parsed.push(event);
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
  const end = computeEventEnd(event.date, event.start_time, event.end_time);
  const payload = {
    summary: event.title,
    description: event.description || 'Creado desde Agenda Miha (miha.es)',
    start: event.start_time
      ? { dateTime: `${event.date}T${event.start_time.slice(0, 5)}:00`, timeZone: 'Europe/Madrid' }
      : { date: event.date },
    end: event.start_time
      ? {
          dateTime: `${end.date}T${end.time.slice(0, 5)}:00`,
          timeZone: 'Europe/Madrid',
        }
      : { date: end.date },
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
