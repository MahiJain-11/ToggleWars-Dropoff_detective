import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '../config/supabaseClient.js';
import { fetchAdminMe } from '../services/adminService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children, testSessionOverride = null }) {
  const supabase = getSupabaseClient();
  const [session, setSession] = useState(testSessionOverride?.session || null);
  const [adminProfile, setAdminProfile] = useState(testSessionOverride?.adminProfile || null);
  const [loading, setLoading] = useState(!testSessionOverride && Boolean(supabase));
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (testSessionOverride || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    const syncAdminSession = async (nextSession) => {
      if (!nextSession?.access_token) {
        if (active) {
          setSession(null);
          setAdminProfile(null);
          setLoading(false);
        }
        return;
      }

      try {
        const profile = await fetchAdminMe(nextSession.access_token);
        if (active) {
          setSession(nextSession);
          setAdminProfile(profile);
          setAuthError('');
        }
      } catch (err) {
        if (active) {
          setSession(null);
          setAdminProfile(null);
          setAuthError(err.message || 'Administrator authorization required.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      syncAdminSession(data?.session || null);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      syncAdminSession(nextSession);
    });

    return () => {
      active = false;
      subscription?.subscription?.unsubscribe();
    };
  }, [supabase, testSessionOverride]);

  const signIn = async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in client/.env.');
    }
    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      throw new Error(error.message || 'Invalid login credentials.');
    }
    const profile = await fetchAdminMe(data.session.access_token);
    setSession(data.session);
    setAdminProfile(profile);
    return profile;
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setAdminProfile(null);
  };

  const value = useMemo(
    () => ({
      supabaseConfigured: Boolean(supabase) || Boolean(testSessionOverride),
      session,
      token: session?.access_token || null,
      adminProfile,
      isAdmin: Boolean(session?.access_token && adminProfile?.role === 'admin'),
      loading,
      authError,
      signIn,
      signOut
    }),
    [supabase, testSessionOverride, session, adminProfile, loading, authError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
