import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isSupabaseAvailable } from '../lib/supabase';
import { useSeedData } from '../hooks/useSeedData';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [googleToken, setGoogleToken] = useState(() =>
    typeof localStorage !== 'undefined' ? localStorage.getItem('google_provider_token') || '' : ''
  );
  const [loading, setLoading] = useState(true);

  // Función para crear usuario mock
  const createMockUser = (email, displayName = '') => ({
    id: 'mock-user-' + Date.now(),
    email: email,
    user_metadata: {
      username: displayName?.trim() || email.split('@')[0],
      full_name: displayName?.trim() || email.split('@')[0],
      avatar_url: null,
    },
    app_metadata: {},
    created_at: new Date().toISOString(),
  });

  // Escuchar cambios en la autenticación
  useEffect(() => {
    if (!isSupabaseAvailable) {
      // Modo sin Supabase: usar localStorage
      const mockUser = localStorage.getItem('mockUser');
      if (mockUser) {
        setUser(JSON.parse(mockUser));
      }
      setLoading(false);
      return;
    }

    // Modo con Supabase
    // Obtener sesión actual
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.provider_token) {
        setGoogleToken(session.provider_token);
        localStorage.setItem('google_provider_token', session.provider_token);
      }
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          user_metadata: session.user.user_metadata || {},
          app_metadata: session.user.app_metadata || {}
        });
      }
      setLoading(false);
    });

    // Escuchar cambios en la autenticación
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.provider_token) {
          setGoogleToken(session.provider_token);
          localStorage.setItem('google_provider_token', session.provider_token);
        }
        if (session?.user) {
          setUser({
            id: session.user.id,
            email: session.user.email,
            user_metadata: session.user.user_metadata || {},
            app_metadata: session.user.app_metadata || {}
          });
        } else {
          setUser(null);
          setGoogleToken('');
          localStorage.removeItem('google_provider_token');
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

  // Login con Google OAuth (con permiso de Google Calendar)
  async function loginWithGoogle(redirectPath = '/agenda') {
    try {
      if (!isSupabaseAvailable) {
        return { success: false, error: 'Google OAuth requiere Supabase configurado' };
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}${redirectPath}`,
          scopes: 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly',
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        }
      });

      if (error) throw error;
      return { success: true };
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
      console.error('Error al cerrar sesión:', error);
      return { success: false, error: error.message };
    }
  }

  const value = {
    user,
    googleToken,
    loading,
    login,
    register,
    loginWithGoogle,
    logout,
    isSupabaseAvailable,
  };

  // Seed de datos automático después del primer login
  useSeedData(user);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
