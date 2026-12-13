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
