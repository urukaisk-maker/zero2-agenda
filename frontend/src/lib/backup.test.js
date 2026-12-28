import { describe, it, expect } from 'vitest';
import {
  BACKUP_TABLES,
  buildBackup,
  createBackup,
  backupFilename,
  parseBackup,
  rowsToRestore,
  restoreBackup,
  rowSignature,
  dedupeRows,
  MAX_BACKUP_ROWS_PER_TABLE,
  MAX_RESTORE_ROWS_PER_TABLE,
} from './backup';

describe('BACKUP_TABLES', () => {
  it('contiene las 17 tablas del esquema', () => {
    expect(BACKUP_TABLES).toHaveLength(17);
    expect(new Set(BACKUP_TABLES).size).toBe(17, 'sin duplicados');
    expect(BACKUP_TABLES).toContain('events');
    expect(BACKUP_TABLES).toContain('salon_transactions');
    expect(BACKUP_TABLES).toContain('wishlist_trips');
  });
});

describe('createBackup', () => {
  it('recorre las 17 tablas y construye el JSON de backup', async () => {
    const called = [];
    const backup = await createBackup({
      userId: 'user-1',
      fetchTable: async (table) => {
        called.push(table);
        return { ok: true, rows: [{ id: `${table}-1` }] };
      },
    });

    expect(called).toEqual(BACKUP_TABLES);
    expect(backup.app).toBe('agenda-miha');
    expect(backup.schema).toBe(1);
    expect(backup.userId).toBe('user-1');
    expect(backup.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(Object.keys(backup.tables)).toHaveLength(17);
    expect(backup.tables.events.rows[0].id).toBe('events-1');
  });

  it('una tabla con error no rompe el backup (queda marcada)', async () => {
    const backup = await createBackup({
      userId: 'user-1',
      fetchTable: async (table) =>
        table === 'sleep'
          ? { ok: false, error: 'relation does not exist' }
          : { ok: true, rows: [] },
    });
    expect(backup.tables.sleep).toEqual({ ok: false, error: 'relation does not exist' });
    expect(backup.tables.events).toEqual({ ok: true, rows: [] });
  });
});

describe('parseBackup (validación de archivos importados)', () => {
  const valid = JSON.stringify(buildBackup({ userId: 'u', tables: {} }));

  it('acepta un backup válido', () => {
    expect(parseBackup(valid).userId).toBe('u');
  });

  it('rechaza JSON corrupto', () => {
    expect(() => parseBackup('{no soy json')).toThrow('JSON válido');
  });

  it('rechaza archivos que no son de Agenda Miha', () => {
    expect(() => parseBackup('{"app":"otra","schema":1,"tables":{}}')).toThrow('Agenda Miha');
    expect(() => parseBackup('null')).toThrow('Agenda Miha');
  });

  it('rechaza versiones de schema desconocidas', () => {
    expect(() => parseBackup('{"app":"agenda-miha","schema":99,"tables":{}}')).toThrow('99');
  });

  it('rechaza backups sin tablas', () => {
    expect(() => parseBackup('{"app":"agenda-miha","schema":1}')).toThrow('tablas');
  });
});

describe('rowsToRestore (anti mass-assignment)', () => {
  it('descarta id y fuerza user_id al usuario actual', () => {
    const rows = rowsToRestore(
      { ok: true, rows: [{ id: 'uuid-ajeno', title: 'hola', user_id: 'atacante' }] },
      'user-real'
    );
    expect(rows).toEqual([{ title: 'hola', user_id: 'user-real' }]);
    expect(rows[0].id).toBeUndefined();
  });

  it('ignora tablas con error o vacías', () => {
    expect(rowsToRestore({ ok: false, error: 'x' }, 'u')).toEqual([]);
    expect(rowsToRestore({ ok: true, rows: [] }, 'u')).toEqual([]);
    expect(rowsToRestore(undefined, 'u')).toEqual([]);
  });
});

describe('restoreBackup', () => {
  it('inserta solo las tablas con filas y resume el resultado', async () => {
    const inserts = [];
    const supabase = {
      from: (table) => ({
        insert: async (rows) => {
          inserts.push({ table, rows });
          return { error: null };
        },
      }),
    };
    const backup = buildBackup({
      userId: 'u1',
      tables: {
        events: { ok: true, rows: [{ id: 'a', title: 'x' }] },
        sleep: { ok: false, error: 'no existe' },
        habits: { ok: true, rows: [] },
      },
    });

    const res = await restoreBackup({ supabase, backup, userId: 'u1' });
    expect(inserts).toHaveLength(1);
    expect(inserts[0].table).toBe('events');
    expect(res.inserted).toBe(1);
    expect(res.skipped).toBe(BACKUP_TABLES.length - 1);
    expect(res.errors).toEqual([]);
  });

  it('un fallo de una tabla queda en errors sin frenar el resto', async () => {
    const supabase = {
      from: (table) => ({
        insert: async () =>
          table === 'events' ? { error: { message: 'RLS' } } : { error: null },
      }),
    };
    const backup = buildBackup({
      userId: 'u1',
      tables: {
        events: { ok: true, rows: [{ id: 'a' }] },
        diary_entries: { ok: true, rows: [{ id: 'b' }] },
      },
    });
    const res = await restoreBackup({ supabase, backup, userId: 'u1' });
    expect(res.errors).toEqual(['events: RLS']);
    expect(res.inserted).toBe(1);
  });
});

describe('buildBackup / backupFilename', () => {
  it('buildBackup respeta el exportedAt inyectado', () => {
    const b = buildBackup({ userId: 'u', tables: {}, exportedAt: '2026-12-13T00:00:00.000Z' });
    expect(b.exportedAt).toBe('2026-12-13T00:00:00.000Z');
  });

  it('filename con fecha YYYY-MM-DD', () => {
    expect(backupFilename(new Date('2026-01-05T12:00:00'))).toBe('agenda-miha-backup-2026-01-05.json');
  });
});

describe('rowSignature / dedupeRows (restauración idempotente)', () => {
  it('la huella usa los campos naturales e ignora id y timestamps', () => {
    const a = { id: '1', title: 'Cita', date: '2026-01-01', user_id: 'u', created_at: 'x' };
    const b = { id: '2', title: 'Cita', date: '2026-01-01', user_id: 'u', created_at: 'y' };
    expect(rowSignature(a)).toBe(rowSignature(b));
    expect(rowSignature({ ...a, date: '2026-01-02' })).not.toBe(rowSignature(a));
  });

  it('dedupeRows quita duplicados contra la BD y dentro del backup', () => {
    const rows = [
      { title: 'A', date: '2026-01-01' },
      { title: 'A', date: '2026-01-01' },
      { title: 'B', date: '2026-01-01' },
      { title: 'C', date: '2026-01-01' },
    ];
    const existing = [{ title: 'C', date: '2026-01-01' }];
    const { rows: unique, duplicates } = dedupeRows(rows, existing);
    expect(unique.map((r) => r.title)).toEqual(['A', 'B']);
    expect(duplicates).toBe(2);
  });
});

describe('restoreBackup endurecida (dedup, por-fila, caps)', () => {
  it('restaurar dos veces no duplica: lo ya presente se omite', async () => {
    const insertedRows = [];
    const supabase = {
      from: (table) => ({
        insert: async (rows) => {
          insertedRows.push(...rows);
          return { error: null };
        },
      }),
    };
    const backup = buildBackup({
      userId: 'u1',
      tables: {
        events: {
          ok: true,
          rows: [
            { id: 'a', title: 'Cita', date: '2026-01-01' },
            { id: 'b', title: 'Otra', date: '2026-01-02' },
          ],
        },
      },
    });
    const res = await restoreBackup({
      supabase,
      backup,
      userId: 'u1',
      // Ya existe la primera fila (p.ej. de una restauración anterior)
      fetchExisting: async () => [{ title: 'Cita', date: '2026-01-01' }],
    });
    expect(res.inserted).toBe(1);
    expect(res.duplicates).toBe(1);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0].title).toBe('Otra');
  });

  it('una fila mala no tumba su tabla: las buenas entran y la mala cuenta failed', async () => {
    const good = [];
    const supabase = {
      from: (table) => ({
        insert: async (rows) => {
          if (rows.some((r) => r.title === 'mala')) {
            return { error: { message: 'check constraint' } };
          }
          good.push(...rows);
          return { error: null };
        },
      }),
    };
    const backup = buildBackup({
      userId: 'u1',
      tables: {
        events: {
          ok: true,
          rows: [
            { title: 'buena 1' },
            { title: 'mala' },
            { title: 'buena 2' },
          ],
        },
      },
    });
    const res = await restoreBackup({
      supabase,
      backup,
      userId: 'u1',
      fetchExisting: async () => [],
    });
    expect(res.inserted).toBe(2);
    expect(res.failed).toBe(1);
    expect(res.errors).toEqual(['events: check constraint']);
    expect(good.map((r) => r.title)).toEqual(['buena 1', 'buena 2']);
  });

  it('cap por tabla: no inserta más de MAX_RESTORE_ROWS_PER_TABLE filas', async () => {
    let totalInserted = 0;
    const supabase = {
      from: () => ({
        insert: async (rows) => {
          totalInserted += rows.length;
          return { error: null };
        },
      }),
    };
    const many = Array.from({ length: MAX_RESTORE_ROWS_PER_TABLE + 50 }, (_, i) => ({
      title: `fila-${i}`,
    }));
    const backup = buildBackup({
      userId: 'u1',
      tables: { events: { ok: true, rows: many } },
    });
    const res = await restoreBackup({
      supabase,
      backup,
      userId: 'u1',
      fetchExisting: async () => [],
    });
    expect(res.inserted).toBe(MAX_RESTORE_ROWS_PER_TABLE);
    expect(totalInserted).toBe(MAX_RESTORE_ROWS_PER_TABLE);
    expect(res.errors[0]).toContain('superan el máximo');
  });
});

describe('parseBackup (caps de tamaño)', () => {
  it('rechaza tablas con más filas que el máximo', () => {
    const rows = Array.from({ length: MAX_BACKUP_ROWS_PER_TABLE + 1 }, () => ({}));
    const text = JSON.stringify(
      buildBackup({ userId: 'u', tables: { events: { ok: true, rows } } })
    );
    expect(() => parseBackup(text)).toThrow('demasiadas filas');
  });

  it('rechaza archivos gigantes', () => {
    const text = '{"app":"agenda-miha","schema":1,"tables":{},"pad":"' + 'x'.repeat(11 * 1024 * 1024) + '"}';
    expect(() => parseBackup(text)).toThrow('demasiado grande');
  });
});
