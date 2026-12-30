import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { supabase, isSupabaseAvailable, isDemoMode, SUPABASE_MISSING_MSG } from '../lib/supabase';
import { useSeedData } from '../hooks/useSeedData';
import { createPersistentMockUser, clearDemoLocalData } from '../lib/demoUser';
import { deriveMailboxLocalPart, isMihaMailboxOwner } from '../lib/mihaMailbox';
import { ensureMailboxProfile } from '../lib/mailboxService';
import logger from '../lib/logger';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Usuario mock con id estable por navegador (si el id cambiase en cada
  // login, los datos demo guardados como events_<userId> se perderían).
  const createMockUser = (email, displayName = '') =>
    createPersistentMockUser(email, displayName);

  // Comprobación del buzón personal de Miha una sola vez por sesión y solo
  // para su cuenta (el correo @miha.es es solo para Miha Casimiro Marín).
  const mailboxEnsureAttempted = useRef(new Set());
  const scheduleMailboxEnsure = (account) => {
    const accountId = account?.id;
    if (!accountId || mailboxEnsureAttempted.current.has(accountId)) return;
    if (!isMihaMailboxOwner(account)) return;
    mailboxEnsureAttempted.current.add(accountId);
    void ensureMailboxProfile(account);
  };

  // Escuchar cambios en la autenticación
  useEffect(() => {
    if (!isSupabaseAvailable) {
      // Sin Supabase: solo se recupera la sesión mock si el modo demo está
      // permitido (dev o VITE_DEMO_MODE=true). En producción sin configurar,
      // no se auto-login con datos locales.
      if (isDemoMode) {
        const mockUser = localStorage.getItem('mockUser');
        if (mockUser) {
          try {
            const restoredUser = JSON.parse(mockUser);
            setUser(restoredUser);
            scheduleMailboxEnsure(restoredUser);
          } catch {
            localStorage.removeItem('mockUser');
          }
        }
      }
      setLoading(false);
      return;
    }

    // Modo con Supabase
    // Obtener sesión actual
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const sessionUser = {
          id: session.user.id,
          email: session.user.email,
          user_metadata: session.user.user_metadata || {},
          app_metadata: session.user.app_metadata || {}
        };
        setUser(sessionUser);
        scheduleMailboxEnsure(sessionUser);
      }
      setLoading(false);
    }).catch((err) => {
      // Sin catch, loading queda true y PrivateRoute muestra spinner infinito.
      logger.error('Error obteniendo sesión de Supabase:', err);
      setLoading(false);
    });

    // Escuchar cambios en la autenticación
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          const sessionUser = {
            id: session.user.id,
            email: session.user.email,
            user_metadata: session.user.user_metadata || {},
            app_metadata: session.user.app_metadata || {}
          };
          setUser(sessionUser);
          scheduleMailboxEnsure(sessionUser);
        } else {
          setUser(null);
        }
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Login con email/password
  async function login(email, password) {
    try {
      if (!isSupabaseAvailable) {
        if (!isDemoMode) return { success: false, error: SUPABASE_MISSING_MSG };
        // Fallback: crear usuario mock
        const mockUser = createMockUser(email);
        localStorage.setItem('mockUser', JSON.stringify(mockUser));
        localStorage.setItem('mockSession', JSON.stringify({
          access_token: 'mock-token',
          user: mockUser,
        }));
        setUser(mockUser);
        scheduleMailboxEnsure(mockUser);
        return { success: true };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;
      if (data?.user) {
        const signedInUser = {
          id: data.user.id,
          email: data.user.email,
          user_metadata: data.user.user_metadata || {},
          app_metadata: data.user.app_metadata || {},
        };
        setUser(signedInUser);
        scheduleMailboxEnsure(signedInUser);
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Registro con email/password
  async function register(email, password, displayName = '') {
    try {
      const cleanName = displayName?.trim() || '';
      if (!isSupabaseAvailable) {
        if (!isDemoMode) return { success: false, error: SUPABASE_MISSING_MSG };
        // Fallback: crear usuario mock
        const mockUser = createMockUser(email, cleanName);
        localStorage.setItem('mockUser', JSON.stringify(mockUser));
        localStorage.setItem('mockSession', JSON.stringify({
          access_token: 'mock-token',
          user: mockUser,
        }));
        setUser(mockUser);
        scheduleMailboxEnsure(mockUser);
        return { success: true, message: 'Cuenta creada (modo desarrollo)' };
      }

      // El buzón @miha.es es solo de Miha Casimiro Marín: si esta cuenta es
      // la suya, su dirección personal (miha@miha.es) queda en metadatos.
      const mailboxCandidate = {
        email,
        user_metadata: { full_name: cleanName, username: cleanName },
      };
      const isMailboxOwnerAccount = isMihaMailboxOwner(mailboxCandidate);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            ...(cleanName ? { full_name: cleanName, username: cleanName } : {}),
            ...(isMailboxOwnerAccount
              ? { miha_mailbox_localpart: deriveMailboxLocalPart(mailboxCandidate) }
              : {}),
          },
        },
      });

      if (error) throw error;
      if (data?.session && data?.user) {
        const nextUser = {
          id: data.user.id,
          email: data.user.email,
          user_metadata: data.user.user_metadata || {},
          app_metadata: data.user.app_metadata || {},
        };
        setUser(nextUser);
        scheduleMailboxEnsure(nextUser);
        return { success: true };
      }
      return { success: true, message: 'Revisa tu email para confirmar la cuenta' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Logout
  async function logout() {
    try {
      if (!isSupabaseAvailable) {
        localStorage.removeItem('mockUser');
        localStorage.removeItem('mockSession');
        setUser(null);
        return { success: true };
      }

      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setUser(null);
      return { success: true };
    } catch (error) {
      logger.error('Error al cerrar sesión:', error);
      return { success: false, error: error.message };
    }
  }

  // Reinicio total del modo demo: borra sesión y datos locales del usuario
  // demo actual y recarga (el siguiente login estrenará un id nuevo).
  async function resetDemoData() {
    if (isSupabaseAvailable) {
      return { success: false, error: 'El reinicio de datos demo solo aplica sin Supabase.' };
    }
    clearDemoLocalData();
    window.location.reload();
    return { success: true };
  }

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    resetDemoData,
    isSupabaseAvailable,
    isDemoMode,
  };

  // Seed de datos automático después del primer login
  useSeedData(user);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
