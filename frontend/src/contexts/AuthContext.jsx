import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isSupabaseAvailable, isDemoMode, SUPABASE_MISSING_MSG } from '../lib/supabase';
import { useSeedData } from '../hooks/useSeedData';
import { createPersistentMockUser, clearDemoLocalData } from '../lib/demoUser';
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
            setUser(JSON.parse(mockUser));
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
        setUser({
          id: session.user.id,
          email: session.user.email,
          user_metadata: session.user.user_metadata || {},
          app_metadata: session.user.app_metadata || {}
        });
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
          setUser({
            id: session.user.id,
            email: session.user.email,
            user_metadata: session.user.user_metadata || {},
            app_metadata: session.user.app_metadata || {}
          });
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
        return { success: true };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;
      if (data?.user) {
        setUser({
          id: data.user.id,
          email: data.user.email,
          user_metadata: data.user.user_metadata || {},
          app_metadata: data.user.app_metadata || {},
        });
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
        return { success: true, message: 'Cuenta creada (modo desarrollo)' };
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: cleanName
          ? {
              data: {
                full_name: cleanName,
                username: cleanName,
              },
            }
          : undefined,
      });

      if (error) throw error;
      if (data?.session && data?.user) {
        setUser({
          id: data.user.id,
          email: data.user.email,
          user_metadata: data.user.user_metadata || {},
          app_metadata: data.user.app_metadata || {},
        });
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
