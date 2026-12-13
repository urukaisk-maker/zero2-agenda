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
  return data;
}

// Filas a insertar de una tabla:
//  · solo entradas exportadas con ok:true
//  · `id` se descarta → cada restauración crea filas nuevas (sin colisiones
//    con datos actuales ni riesgo de pisar filas de otro usuario)
//  · `user_id` se fuerza al usuario actual (anti mass-assignment)
export function rowsToRestore(entry, userId) {
  if (!entry || entry.ok !== true || !Array.isArray(entry.rows)) return [];
  return entry.rows.map(({ id, ...rest }) => ({ ...rest, user_id: userId }));
}

// Inserta las filas del backup en Supabase. No lanza: los fallos por tabla
// quedan en results.errors.
export async function restoreBackup({ supabase, backup, userId, onProgress } = {}) {
  const results = { inserted: 0, skipped: 0, errors: [] };

  for (const table of BACKUP_TABLES) {
    const rows = rowsToRestore(backup?.tables?.[table], userId);
    if (rows.length === 0) {
      results.skipped += 1;
      onProgress?.(table, 0);
      continue;
    }
    try {
      const { error } = await supabase.from(table).insert(rows);
      if (error) results.errors.push(`${table}: ${error.message}`);
      else results.inserted += rows.length;
    } catch (err) {
      results.errors.push(`${table}: ${err.message || err}`);
    }
    onProgress?.(table, rows.length);
  }
  return results;
}
