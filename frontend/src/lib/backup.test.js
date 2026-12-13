import { describe, it, expect } from 'vitest';
import { BACKUP_TABLES, buildBackup, createBackup, backupFilename } from './backup';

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

describe('buildBackup / backupFilename', () => {
  it('buildBackup respeta el exportedAt inyectado', () => {
    const b = buildBackup({ userId: 'u', tables: {}, exportedAt: '2026-12-13T00:00:00.000Z' });
    expect(b.exportedAt).toBe('2026-12-13T00:00:00.000Z');
  });

  it('filename con fecha YYYY-MM-DD', () => {
    expect(backupFilename(new Date('2026-01-05T12:00:00'))).toBe('agenda-miha-backup-2026-01-05.json');
  });
});
