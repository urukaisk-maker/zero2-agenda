import { describe, it, expect } from 'vitest';
import {
  normalizeMailboxLocalPart,
  validateMailboxLocalPart,
  deriveMailboxLocalPart,
  mailboxAddress,
  validateMailboxPassword,
  getMailboxStorageKey,
  buildMailboxLocalPartCandidates,
  getMailboxStatusLabel,
  isMihaMailboxOwner,
  normalizePersonName,
  OVH_WEBMAIL_URL,
} from './mihaMailbox';

describe('normalizeMailboxLocalPart', () => {
  it('quita acentos y convierte espacios en puntos', () => {
    expect(normalizeMailboxLocalPart('María José Núñez')).toBe('maria.jose.nunez');
  });

  it('colapsa separadores repetidos y recorta los extremos', () => {
    expect(normalizeMailboxLocalPart('  Ana__María--López  ')).toBe('ana.maria.lopez');
  });

  it('respeta el máximo de 32 caracteres sin dejar separador final', () => {
    const normalized = normalizeMailboxLocalPart('a'.repeat(31) + '.bcdef');
    expect(normalized.length).toBeLessThanOrEqual(32);
    expect(normalized.endsWith('.')).toBe(false);
  });
});

describe('validateMailboxLocalPart', () => {
  it('acepta una parte local válida', () => {
    expect(validateMailboxLocalPart('maria.jose')).toEqual({ valid: true, error: '' });
  });

  it('rechaza demasiado corta, con separadores repetidos o terminación inválida', () => {
    expect(validateMailboxLocalPart('a').valid).toBe(false);
    expect(validateMailboxLocalPart('ana..maria').valid).toBe(false);
    expect(validateMailboxLocalPart('ana.').valid).toBe(false);
  });
});

describe('deriveMailboxLocalPart', () => {
  it('prefiere la dirección ya guardada en el perfil', () => {
    const user = {
      email: 'otra.persona@gmail.com',
      user_metadata: { miha_mailbox_localpart: 'reservado', full_name: 'Otra Persona' },
    };
    expect(deriveMailboxLocalPart(user)).toBe('reservado');
  });

  it('usa el nombre elegido en el registro antes que el correo', () => {
    const user = {
      email: 'x@gmail.com',
      user_metadata: { full_name: 'Lucía Fernández' },
    };
    expect(deriveMailboxLocalPart(user)).toBe('lucia.fernandez');
  });

  it('usa la parte local del correo de registro como último recurso habitual', () => {
    expect(deriveMailboxLocalPart({ email: 'Juan.Perez@correo.es' })).toBe('juan.perez');
  });
});

describe('mailboxAddress y contraseña del buzón', () => {
  it('construye la dirección @miha.es solo si es válida', () => {
    expect(mailboxAddress('María José')).toBe('maria.jose@miha.es');
    expect(mailboxAddress('a')).toBe('');
  });

  it('exige la contraseña fuerte de OVH/Zimbra', () => {
    expect(validateMailboxPassword('Segura123!')).toEqual({ valid: true, error: '' });
    expect(validateMailboxPassword('corta1!').valid).toBe(false);
    expect(validateMailboxPassword('segura123!').valid).toBe(false);
    expect(validateMailboxPassword('Seguraaaa!').valid).toBe(false);
    expect(validateMailboxPassword('Segura1234').valid).toBe(false);
    expect(validateMailboxPassword('Ségura123!').valid).toBe(false);
  });

  it('construye la clave de almacenamiento por usuario', () => {
    expect(getMailboxStorageKey('u1')).toBe('mihaMailbox:u1');
    expect(getMailboxStorageKey('')).toBe('');
  });
});

describe('buildMailboxLocalPartCandidates', () => {
  it('genera la base y sufijos numéricos únicos', () => {
    expect(buildMailboxLocalPartCandidates('maria.jose', 4)).toEqual([
      'maria.jose',
      'maria.jose2',
      'maria.jose3',
      'maria.jose4',
    ]);
  });

  it('nunca supera los 32 caracteres aunque la base sea larga', () => {
    const candidates = buildMailboxLocalPartCandidates('a'.repeat(32), 12);
    expect(candidates).toHaveLength(12);
    expect(candidates.every((c) => c.length <= 32)).toBe(true);
    expect(new Set(candidates).size).toBe(12);
  });
});

describe('buzón personal único de Miha Casimiro Marín', () => {
  it('reconoce su cuenta por el nombre de registro, con o sin acentos', () => {
    expect(
      isMihaMailboxOwner({
        email: 'personal@correo.es',
        user_metadata: { full_name: 'Miha Casimiro Marín' },
      }),
    ).toBe(true);
    expect(
      isMihaMailboxOwner({
        email: 'personal@correo.es',
        user_metadata: { username: 'Miha Casimiro' },
      }),
    ).toBe(true);
    expect(normalizePersonName('  Miha   Casimiro Marín ')).toBe('miha casimiro marin');
  });

  it('reconoce la dirección corta miha@miha.es y rechaza otras cuentas', () => {
    expect(isMihaMailboxOwner({ email: 'miha@miha.es' })).toBe(true);
    expect(
      isMihaMailboxOwner({
        email: 'lucia@correo.es',
        user_metadata: { full_name: 'Lucía Fernández' },
      }),
    ).toBe(false);
  });

  it('si el servidor fija el correo de la titular, solo vale ese correo exacto', () => {
    const user = {
      email: 'otra@correo.es',
      user_metadata: { full_name: 'Miha Casimiro Marín' },
    };
    expect(isMihaMailboxOwner(user, 'miha.personal@correo.es')).toBe(false);
    expect(isMihaMailboxOwner({ ...user, email: 'Miha.Personal@correo.es' }, 'miha.personal@correo.es')).toBe(true);
  });

  it('su dirección personal es miha@miha.es, no el nombre completo', () => {
    expect(
      deriveMailboxLocalPart({
        email: 'personal@correo.es',
        user_metadata: { full_name: 'Miha Casimiro Marín' },
      }),
    ).toBe('miha');
    expect(mailboxAddress('miha')).toBe('miha@miha.es');
  });

  it('etiqueta el acceso restringido para otras cuentas', () => {
    expect(getMailboxStatusLabel('restricted')).toContain('Solo para Miha');
  });
});

describe('estado y webmail', () => {
  it('traduce los estados internos a etiquetas para la usuaria', () => {
    expect(getMailboxStatusLabel('ready')).toContain('activo');
    expect(getMailboxStatusLabel('no_slots')).toContain('Sin slot');
    expect(getMailboxStatusLabel('desconocido')).toContain('Pendiente');
  });

  it('apunta al webmail oficial de OVHcloud en español', () => {
    expect(OVH_WEBMAIL_URL).toBe('https://www.ovhcloud.com/es/mail/');
  });
});
