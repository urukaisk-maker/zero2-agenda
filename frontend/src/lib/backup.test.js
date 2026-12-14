import { describe, it, expect } from 'vitest';
import {
  BACKUP_TABLES,
  buildBackup,
  createBackup,
  backupFilename,
  parseBackup,
  rowsToRestore,
  restoreBackup,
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
