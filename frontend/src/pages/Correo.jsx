import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  loadMyMailbox,
  activateMailbox,
  resetMailboxPassword,
  syncMailboxStatus,
} from '../lib/mailboxService';
import {
  MAILBOX_OWNER_ADDRESS,
  MAILBOX_OWNER_NAME,
  MAILBOX_STATUS,
  OVH_WEBMAIL_URL,
  deriveMailboxLocalPart,
  getMailboxStatusLabel,
  mailboxAddress,
  validateMailboxPassword,
} from '../lib/mihaMailbox';

const STATUS_BADGE_CLS = {
  ready: 'bg-mint/20 text-mint border-mint/40',
  provisioning: 'bg-lilac/20 text-lilac border-lilac/40',
  no_slots: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  error: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
  demo: 'bg-lilac/20 text-lilac border-lilac/40',
  pending_activation: 'bg-white/10 text-gray-200 border-white/25',
};

const inputCls =
  'w-full rounded-xl bg-[#0F0A1A] border border-lilac/40 px-3.5 py-2.5 text-sm text-white placeholder:text-gray-500 focus:border-mint focus:outline-none';

export default function Correo() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [source, setSource] = useState('fallback');
  const [restricted, setRestricted] = useState(false);
  const [provisioningWarning, setProvisioningWarning] = useState(null);
  const [setupMissing, setSetupMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState(null);

  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [showNewPasswords, setShowNewPasswords] = useState(false);

  const address =
    profile?.mailbox_address || mailboxAddress(deriveMailboxLocalPart(user)) || MAILBOX_OWNER_ADDRESS;
  const status = profile?.mailbox_status || MAILBOX_STATUS.PENDING;
  const isReady = status === MAILBOX_STATUS.READY;
  const isDemo = source === 'demo' || status === MAILBOX_STATUS.DEMO;
  const passwordValidation = validateMailboxPassword(password);
  const newPasswordValidation = validateMailboxPassword(newPassword);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const result = await loadMyMailbox(user);
      if (!active) return;
      setProfile(result.profile);
      setSource(result.source);
      setRestricted(Boolean(result.restricted));
      setProvisioningWarning(result.provisioningWarning || null);
      setSetupMissing(Boolean(result.setupMissing));
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const applyResult = (result, successText) => {
    if (result?.profile) setProfile(result.profile);
    if (result?.success) {
      setNotice({ type: 'success', text: result.message || successText });
    } else {
      setNotice({
        type: 'error',
        text:
          result?.message ||
          'No se pudo completar la operación. Inténtalo de nuevo en unos minutos.',
      });
    }
  };

  const reloadProfile = async () => {
    const result = await loadMyMailbox(user);
    setProfile(result.profile);
    setSource(result.source);
    setRestricted(Boolean(result.restricted));
    setProvisioningWarning(result.provisioningWarning || null);
    setSetupMissing(Boolean(result.setupMissing));
  };

  const handleActivate = async (event) => {
    event.preventDefault();
    if (!passwordValidation.valid) {
      setNotice({ type: 'error', text: passwordValidation.error });
      return;
    }
    if (password !== passwordConfirm) {
      setNotice({ type: 'error', text: 'Las contraseñas no coinciden.' });
      return;
    }
    setBusyAction('activate');
    setNotice(null);
    try {
      const result = await activateMailbox(user, password);
      applyResult(result, 'Tu buzón @miha.es está activo. Ya puedes entrar en el webmail de OVH.');
      if (!result?.profile) await reloadProfile();
    } finally {
      setPassword('');
      setPasswordConfirm('');
      setBusyAction('');
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    if (!newPasswordValidation.valid) {
      setNotice({ type: 'error', text: newPasswordValidation.error });
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setNotice({ type: 'error', text: 'Las contraseñas no coinciden.' });
      return;
    }
    setBusyAction('reset');
    setNotice(null);
    try {
      const result = await resetMailboxPassword(user, newPassword);
      applyResult(result, 'Contraseña del buzón actualizada. Úsala la próxima vez que entres al webmail.');
      if (!result?.profile) await reloadProfile();
    } finally {
      setNewPassword('');
      setNewPasswordConfirm('');
      setBusyAction('');
    }
  };

  const handleSync = async () => {
    setBusyAction('sync');
    setNotice(null);
    try {
      const result = await syncMailboxStatus(user);
      setProfile(result.profile);
      setSource(result.source || source);
      setRestricted(Boolean(result.restricted));
      setProvisioningWarning(result.provisioningWarning || null);
      setSetupMissing(Boolean(result.setupMissing));
      if (result.profile?.mailbox_status === MAILBOX_STATUS.READY) {
        setNotice({ type: 'success', text: 'Tu buzón @miha.es está activo.' });
      } else {
        setNotice({
          type: 'info',
          text: 'Todavía no aparece activo en OVH. Si acabas de activarlo, espera unos segundos y vuelve a comprobar.',
        });
      }
    } finally {
      setBusyAction('');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice({ type: 'error', text: 'No se pudo copiar automáticamente; copia la dirección manualmente.' });
    }
  };

  if (restricted && !loading) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        <header className="mb-6">
          <h1 className="text-3xl font-black text-white">
            📬 Correo <span className="text-mint">@miha.es</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-300">
            El correo de este dominio es el buzón personal de{' '}
            <strong className="text-white">{MAILBOX_OWNER_NAME}</strong>.
          </p>
        </header>
        <section className="rounded-3xl border border-lilac/40 bg-[#1a1a2e]/85 p-6 text-center">
          <p className="text-4xl" aria-hidden="true">🔒</p>
          <h2 className="mt-3 text-xl font-bold text-white">Solo para {MAILBOX_OWNER_NAME}</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-gray-300">
            Esta dirección (<strong className="text-white">{MAILBOX_OWNER_ADDRESS}</strong>) es únicamente de Miha.
            Si has entrado con otra cuenta, aquí no hay buzón que activar: inicia sesión con la cuenta de Miha
            Casimiro Marín para ver y activar su correo.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-gray-400">
            Cuenta actual: {user?.email || '—'}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
      <header className="mb-6">
        <h1 className="text-3xl font-black text-white">
          📬 Correo <span className="text-mint">@miha.es</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-300">
          El correo <strong className="text-white">@miha.es</strong> es el buzón personal de{' '}
          <strong className="text-white">{MAILBOX_OWNER_NAME}</strong> 💖 El buzón real lo aloja OVHcloud (Zimbra):
          desde su cuenta se activa y se entra a leer y enviar correos.
        </p>
      </header>

      {notice && (
        <div
          role="status"
          className={`mb-5 rounded-2xl border px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'border-mint/50 bg-mint/15 text-mint'
              : notice.type === 'error'
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                : 'border-lilac/50 bg-lilac/15 text-lilac'
          }`}
        >
          {notice.text}
        </div>
      )}

      {provisioningWarning?.code === 'function_not_deployed' && (
        <div className="mb-5 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm text-amber-200">
          <strong>Servicio de correo aún no conectado:</strong> falta desplegar la Edge Function{' '}
          <code>provision-mailbox</code> en Supabase (con los secrets de OVH). Sigue los pasos 3–4 de{' '}
          <code>docs/CORREO_OVH.md</code> en el repo y vuelve a esta página: tu dirección{' '}
          {address} quedará sincronizada automáticamente con OVH.
        </div>
      )}

      {setupMissing && (
        <div className="mb-5 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm text-amber-200">
          <strong>Instalación pendiente:</strong> en Supabase aún falta la tabla <code>profiles</code> del correo.
          Ejecuta la sección «6. PERFILES Y BUZÓN @miha.es» de{' '}
          <code>frontend/src/lib/seed-schema.sql</code> en el SQL Editor y despliega la Edge Function{' '}
          <code>provision-mailbox</code> (ver <code>docs/CORREO_OVH.md</code>). Tu dirección prevista es la mostrada
          abajo; quedará reservada en cuanto se ejecute el script.
        </div>
      )}

      {isDemo && (
        <div className="mb-5 rounded-2xl border border-lilac/50 bg-lilac/15 px-4 py-3 text-sm text-lilac">
          🧪 <strong>Modo demo:</strong> sin Supabase no hay OVH real, así que no se crea ningún buzón de verdad.
          La dirección mostrada es la que se reservaría para esta cuenta.
        </div>
      )}

      <section className="mb-5 rounded-3xl border border-mint/30 bg-[#1a1a2e]/85 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-400">Tu dirección de correo</p>
            <p className="mt-1 break-all text-2xl font-black text-white">{loading ? 'Cargando…' : address}</p>
            <p className="mt-1 text-xs text-gray-400">
              Cuenta de Agenda: {user?.email || '—'} · Es la dirección que usarás como remitente en OVH.
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
              STATUS_BADGE_CLS[status] || STATUS_BADGE_CLS.pending_activation
            }`}
          >
            {getMailboxStatusLabel(status)}
          </span>
        </div>

        {status === MAILBOX_STATUS.NO_SLOTS && (
          <p className="mt-4 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
            El dominio <strong>miha.es</strong> incluye <strong>un único</strong> buzón Zimbra Starter gratuito, que
            es este buzón personal de Miha. Si ahora mismo no hay ningún slot libre, significa que está ocupado por
            otra cuenta antigua en OVHcloud: hay que liberar/asignar ese slot a Miha (o añadir un slot Starter/Pro).
            Cuando esté libre, pulsa «Reintentar activación».
          </p>
        )}
        {status === MAILBOX_STATUS.ERROR && profile?.last_error && (
          <p className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs leading-relaxed text-rose-200">
            Último problema registrado: {profile.last_error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-xl border border-lilac/50 bg-[#0F0A1A] px-3.5 py-2 text-sm font-semibold text-lilac transition-all hover:border-mint hover:text-mint"
          >
            {copied ? '✅ Copiada' : '⧉ Copiar dirección'}
          </button>
          {isReady ? (
            <a
              href={OVH_WEBMAIL_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-gradient-to-r from-mint to-rosa px-4 py-2 text-sm font-bold text-[#0F0A1A] transition-all hover:opacity-90"
            >
              ✉️ Abrir mi correo en OVH
            </a>
          ) : (
            !isDemo && (
              <button
                type="button"
                onClick={handleSync}
                disabled={Boolean(busyAction)}
                className="rounded-xl border border-lilac/50 bg-[#0F0A1A] px-3.5 py-2 text-sm font-semibold text-lilac transition-all hover:border-mint hover:text-mint disabled:opacity-50"
              >
                {busyAction === 'sync' ? 'Comprobando…' : '🔄 Comprobar estado'}
              </button>
            )
          )}
        </div>
        {isReady && (
          <p className="mt-3 text-xs leading-relaxed text-gray-400">
            En el webmail de OVH entra con tu <strong className="text-gray-200">dirección completa @miha.es</strong> y
            la contraseña del buzón que creaste abajo (no la contraseña de la Agenda). OVH puede pedirte el acceso
            dos veces: primero en su página de webmail y después en la ventana de Zimbra.
          </p>
        )}
      </section>

      {!isReady && !isDemo && (
        <section className="mb-5 rounded-3xl border border-lilac/30 bg-[#1a1a2e]/85 p-5">
          <h2 className="text-lg font-bold text-white">Activa tu buzón</h2>
          <p className="mt-1 text-sm leading-relaxed text-gray-400">
            Crea la contraseña <strong className="text-gray-200">propia del buzón</strong> (distinta de la de la Agenda).
            Se envía cifrada a tu espacio de Supabase, se usa una sola vez para crear la cuenta en OVH y{' '}
            <strong className="text-gray-200">no se guarda</strong> en la Agenda.
          </p>
          <form onSubmit={handleActivate} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mailbox-password" className="mb-1 block text-xs font-semibold text-gray-300">
                Contraseña del buzón
              </label>
              <input
                id="mailbox-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={setupMissing || busyAction === 'activate'}
                className={inputCls}
                placeholder="Mín. 10 caracteres"
              />
              {password && !passwordValidation.valid && (
                <p className="mt-1 text-xs text-rose-300">{passwordValidation.error}</p>
              )}
            </div>
            <div>
              <label htmlFor="mailbox-password-confirm" className="mb-1 block text-xs font-semibold text-gray-300">
                Repite la contraseña
              </label>
              <input
                id="mailbox-password-confirm"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(event) => setPasswordConfirm(event.target.value)}
                disabled={setupMissing || busyAction === 'activate'}
                className={inputCls}
                placeholder="Vuelve a escribirla"
              />
              {passwordConfirm && password !== passwordConfirm && (
                <p className="mt-1 text-xs text-rose-300">Las contraseñas no coinciden.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={setupMissing || busyAction === 'activate' || !passwordValidation.valid || password !== passwordConfirm}
                className="rounded-xl bg-gradient-to-r from-mint to-rosa px-4 py-2.5 text-sm font-bold text-[#0F0A1A] transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyAction === 'activate'
                  ? 'Activando en OVH…'
                  : status === MAILBOX_STATUS.NO_SLOTS || status === MAILBOX_STATUS.ERROR
                    ? '🔁 Reintentar activación'
                    : '🚀 Activar mi correo @miha.es'}
              </button>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-400">
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(event) => setShowPasswords(event.target.checked)}
                  className="h-4 w-4 accent-pink-400"
                />
                Mostrar contraseñas
              </label>
            </div>
            <p className="text-[11px] leading-relaxed text-gray-500 sm:col-span-2">
              Requisitos OVH/Zimbra: 10–64 caracteres, al menos una mayúscula, una minúscula, un número y un carácter
              especial; sin acentos ni espacios. Guárdala en tu gestor de contraseñas.
            </p>
          </form>
        </section>
      )}

      {isReady && !isDemo && (
        <section className="mb-5 rounded-3xl border border-lilac/30 bg-[#1a1a2e]/85 p-5">
          <h2 className="text-lg font-bold text-white">Cambiar la contraseña del buzón</h2>
          <p className="mt-1 text-sm leading-relaxed text-gray-400">
            Solo cambia la contraseña para entrar al webmail de OVH. Tu contraseña de la Agenda no cambia.
          </p>
          <form onSubmit={handleResetPassword} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mailbox-new-password" className="mb-1 block text-xs font-semibold text-gray-300">
                Nueva contraseña del buzón
              </label>
              <input
                id="mailbox-new-password"
                type={showNewPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                disabled={busyAction === 'reset'}
                className={inputCls}
                placeholder="Mín. 10 caracteres"
              />
              {newPassword && !newPasswordValidation.valid && (
                <p className="mt-1 text-xs text-rose-300">{newPasswordValidation.error}</p>
              )}
            </div>
            <div>
              <label htmlFor="mailbox-new-password-confirm" className="mb-1 block text-xs font-semibold text-gray-300">
                Repite la nueva contraseña
              </label>
              <input
                id="mailbox-new-password-confirm"
                type={showNewPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPasswordConfirm}
                onChange={(event) => setNewPasswordConfirm(event.target.value)}
                disabled={busyAction === 'reset'}
                className={inputCls}
                placeholder="Vuelve a escribirla"
              />
              {newPasswordConfirm && newPassword !== newPasswordConfirm && (
                <p className="mt-1 text-xs text-rose-300">Las contraseñas no coinciden.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={busyAction === 'reset' || !newPasswordValidation.valid || newPassword !== newPasswordConfirm}
                className="rounded-xl border border-lilac/50 bg-[#0F0A1A] px-4 py-2.5 text-sm font-semibold text-lilac transition-all hover:border-mint hover:text-mint disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyAction === 'reset' ? 'Actualizando en OVH…' : '🔑 Cambiar contraseña del buzón'}
              </button>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-400">
                <input
                  type="checkbox"
                  checked={showNewPasswords}
                  onChange={(event) => setShowNewPasswords(event.target.checked)}
                  className="h-4 w-4 accent-pink-400"
                />
                Mostrar contraseñas
              </label>
            </div>
          </form>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl border border-white/10 bg-[#1a1a2e]/70 p-4">
          <h3 className="text-sm font-bold text-white">📖 Cómo entrar a tu correo</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-gray-400">
            <li>Activa el buzón con el formulario de arriba.</li>
            <li>Pulsa «Abrir mi correo en OVH».</li>
            <li>Escribe tu dirección completa @miha.es y la contraseña del buzón.</li>
            <li>Si OVH vuelve a pedirla en la ventana de Zimbra, escríbela otra vez («Username» = dirección completa).</li>
          </ol>
        </div>
        <div className="rounded-3xl border border-white/10 bg-[#1a1a2e]/70 p-4">
          <h3 className="text-sm font-bold text-white">⚙️ En apps de correo (IMAP/SMTP)</h3>
          <ul className="mt-2 space-y-1 text-xs leading-relaxed text-gray-400">
            <li>Usuario: tu dirección @miha.es completa</li>
            <li>IMAP: <code className="text-gray-200">imap.mail.ovh.net</code> · puerto 993 (SSL)</li>
            <li>SMTP: <code className="text-gray-200">smtp.mail.ovh.net</code> · puerto 465 (SSL)</li>
            <li>Contraseña: la del buzón (la de arriba), no la de la Agenda</li>
          </ul>
        </div>
        <div className="rounded-3xl border border-white/10 bg-[#1a1a2e]/70 p-4">
          <h3 className="text-sm font-bold text-white">🔒 Seguridad y límites</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-gray-400">
            <li>Las claves de OVHcloud viven solo en el servidor (Edge Function), nunca en esta página.</li>
            <li>La contraseña del buzón no se guarda en la Agenda.</li>
            <li>Es un único buzón personal para {MAILBOX_OWNER_NAME}; solo su cuenta puede activarlo.</li>
            <li>La lectura/envío ocurre en el webmail de OVH; la Agenda no muestra la bandeja incrustada.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
