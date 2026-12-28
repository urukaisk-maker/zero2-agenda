// Copia de seguridad de todos los datos del usuario en Supabase → JSON.
// Exporta las 17 tablas del esquema (ver seed-schema.sql).

export const BACKUP_TABLES = [
  'events',
  'diary_entries',
  'time_capsules',
  'missions',
  'habits',
  'recipes',
  'meal_plan',
  'task_completion',
  'transactions',
  'goals',
  'sleep',
  'projects',
  'lookbook_items',
  'salon_clients',
  'salon_transactions',
  'salon_stock',
  'wishlist_trips',
];

// Límites de seguridad para archivos importados (un backup falso o corrupto
// no debe poder inundar Supabase ni tumbar la pestaña al parsearlo).
export const MAX_BACKUP_TEXT_LENGTH = 10 * 1024 * 1024; // 10 MB de JSON
export const MAX_BACKUP_ROWS_PER_TABLE = 5000;
export const MAX_RESTORE_ROWS_PER_TABLE = 2000;
export const INSERT_CHUNK_SIZE = 100;

export function buildBackup({ userId, tables, exportedAt = new Date().toISOString() }) {
  return {
    app: 'agenda-miha',
    schema: 1,
    exportedAt,
    userId,
    tables,
  };
}

// Descarga cada tabla del usuario. `fetchTable` es inyectable para tests.
export async function createBackup({ supabase, userId, fetchTable } = {}) {
  const fetcher =
    fetchTable ||
    (async (table) => {
      const { data, error } = await supabase.from(table).select('*').eq('user_id', userId);
      if (error) return { ok: false, error: error.message };
      return { ok: true, rows: data || [] };
    });

  const tables = {};
  for (const table of BACKUP_TABLES) {
    tables[table] = await fetcher(table);
  }
  return buildBackup({ userId, tables });
}

export function backupFilename(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `agenda-miha-backup-${y}-${m}-${d}.json`;
}

export function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── Restauración ────────────────────────────────────────────────────────────

// Valida un archivo importado. Lanza Error con mensaje en español si no lo es.
export function parseBackup(text) {
  if (typeof text !== 'string' || text.length === 0) {
    throw new Error('El archivo está vacío');
  }
  if (text.length > MAX_BACKUP_TEXT_LENGTH) {
    throw new Error('El archivo es demasiado grande para ser un backup de Agenda Miha');
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es JSON válido');
  }
  if (!data || data.app !== 'agenda-miha') {
    throw new Error('No es un backup de Agenda Miha');
  }
  if (data.schema !== 1) {
    throw new Error(`Versión de backup no soportada (${data.schema})`);
  }
  if (!data.tables || typeof data.tables !== 'object') {
    throw new Error('El backup no contiene tablas');
  }
  for (const [table, entry] of Object.entries(data.tables)) {
    if (entry && Array.isArray(entry.rows) && entry.rows.length > MAX_BACKUP_ROWS_PER_TABLE) {
      throw new Error(
        `La tabla ${table} tiene demasiadas filas (${entry.rows.length}); backup rechazado`
      );
    }
  }
  return data;
}

// Filas a insertar de una tabla:
//  · solo entradas exportadas con ok:true
//  · solo objetos planos (una fila corrupta no debe colar claves raras)
//  · `id` se descarta → cada restauración crea filas nuevas (sin colisiones
//    con datos actuales ni riesgo de pisar filas de otro usuario)
//  · `user_id` se fuerza al usuario actual (anti mass-assignment)
export function rowsToRestore(entry, userId) {
  if (!entry || entry.ok !== true || !Array.isArray(entry.rows)) return [];
  return entry.rows
    .filter((row) => row && typeof row === 'object' && !Array.isArray(row))
    .map(({ id, ...rest }) => ({ ...rest, user_id: userId }));
}

// Huella de identidad de una fila para deduplicar: si restauras el mismo
// backup dos veces, la segunda no debe duplicar nada. Se usan los campos
// "naturales" de cada tabla (título, fecha, importe…) cuando existen; si la
// fila no tiene ninguno, se firma con todo su contenido salvo id/user/timestamps.
const VOLATILE_FIELDS = ['id', 'user_id', 'created_at', 'updated_at'];
const IDENTITY_FIELDS = [
  'title', 'name', 'date', 'day', 'start_time',
  'amount', 'description', 'destination', 'concept', 'recipe_id', 'category',
];

export function rowSignature(row) {
  if (!row || typeof row !== 'object') return '';
  const present = IDENTITY_FIELDS.filter(
    (f) => row[f] !== undefined && row[f] !== null && row[f] !== ''
  );
  if (present.length > 0) {
    return present.map((f) => `${f}=${row[f]}`).join('|');
  }
  const rest = {};
  for (const key of Object.keys(row).sort()) {
    if (!VOLATILE_FIELDS.includes(key)) rest[key] = row[key];
  }
  return JSON.stringify(rest);
}

// Quita duplicados: contra las filas ya presentes en la BD y dentro del
// propio backup. Devuelve { rows, duplicates }.
export function dedupeRows(rows, existingRows = []) {
  const seen = new Set((existingRows || []).map(rowSignature));
  const unique = [];
  let duplicates = 0;
  for (const row of rows) {
    const sig = rowSignature(row);
    if (seen.has(sig)) {
      duplicates += 1;
      continue;
    }
    seen.add(sig);
    unique.push(row);
  }
  return { rows: unique, duplicates };
}

function chunkOf(list, size) {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
  return chunks;
}

// Inserta las filas del backup en Supabase. No lanza: los fallos quedan en
// results.errors. Estrategia por tabla:
//  · se deduplica contra lo ya existente (restaurar dos veces = no-op)
//  · inserción por chunks; si un chunk falla, se reintenta fila a fila para
//    no perder las filas buenas por culpa de una mala
//  · `fetchExisting` inyectable para tests; si la lectura falla se sigue sin
//    deduplicar contra la BD (mejor esfuerzo)
export async function restoreBackup({ supabase, backup, userId, onProgress, fetchExisting } = {}) {
  const results = { inserted: 0, skipped: 0, duplicates: 0, failed: 0, errors: [] };

  const fetcher =
    fetchExisting ||
    (async (table) => {
      const { data, error } = await supabase.from(table).select('*').eq('user_id', userId);
      if (error) throw error;
      return data || [];
    });

  const pushError = (table, message) => {
    const text = `${table}: ${message}`;
    // Como mucho 3 mensajes distintos por tabla: si todo falla por RLS no
    // queremos 2000 líneas de error idéntico.
    const tableErrors = results.errors.filter((e) => e.startsWith(`${table}:`));
    if (!results.errors.includes(text) && tableErrors.length < 3) {
      results.errors.push(text);
    }
  };

  for (const table of BACKUP_TABLES) {
    let rows = rowsToRestore(backup?.tables?.[table], userId);

    if (rows.length > MAX_RESTORE_ROWS_PER_TABLE) {
      pushError(
        table,
        `${rows.length} filas superan el máximo de ${MAX_RESTORE_ROWS_PER_TABLE}; se restauran las primeras`
      );
      rows = rows.slice(0, MAX_RESTORE_ROWS_PER_TABLE);
    }

    let existing = [];
    if (rows.length > 0) {
      try {
        existing = await fetcher(table);
      } catch {
        existing = [];
      }
    }
    const deduped = dedupeRows(rows, existing);
    results.duplicates += deduped.duplicates;
    rows = deduped.rows;

    if (rows.length === 0) {
      results.skipped += 1;
      onProgress?.(table, 0);
      continue;
    }

    for (const chunk of chunkOf(rows, INSERT_CHUNK_SIZE)) {
      let chunkError = null;
      try {
        const { error } = await supabase.from(table).insert(chunk);
        chunkError = error;
      } catch (err) {
        chunkError = err;
      }
      if (!chunkError) {
        results.inserted += chunk.length;
        continue;
      }
      // El chunk falló: reintentar fila a fila salvando las filas buenas.
      // (Si el chunk era de 1 fila, este es el mismo intento y solo cuenta una vez.)
      for (const row of chunk) {
        try {
          const { error } = await supabase.from(table).insert([row]);
          if (error) {
            results.failed += 1;
            pushError(table, error.message || 'error de inserción');
          } else {
            results.inserted += 1;
          }
        } catch (err) {
          results.failed += 1;
          pushError(table, err.message || String(err));
        }
      }
    }
    onProgress?.(table, rows.length);
  }
  return results;
}
