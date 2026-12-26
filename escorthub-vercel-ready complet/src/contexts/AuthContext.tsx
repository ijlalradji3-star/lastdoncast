import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import supabase from '../lib/supabase';
import { apiFetch } from '../lib/api';
import type { Profile } from '../lib/types';

interface AuthValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileError: string | null;
  isAdmin: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue>({
  user: null, session: null, profile: null, loading: true, profileError: null,
  isAdmin: false, refreshProfile: async () => undefined, signOut: async () => undefined,
});

type ProfileState = { token: string; profile: Profile | null; error: string | null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [resolved, setResolved] = useState<ProfileState | null>(null);
  const generation = useRef(0);
  const currentToken = useRef<string | null>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const token = nextSession?.access_token ?? null;
      if (currentToken.current !== token) {
        generation.current++;
        currentToken.current = token;
        setResolved(null);
      }
      setSession(nextSession);
      setInitializing(false);
    });
    return () => { generation.current++; subscription.unsubscribe(); };
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    const token = session.access_token;
    if (currentToken.current !== token) return;
    const request = ++generation.current;
    try {
      const data = await apiFetch<Profile>('/api/profile');
      if (!data || data.id !== session.user.id) throw new Error('Profil invalide.');
      if (request === generation.current && currentToken.current === token) {
        setResolved({ token, profile: data, error: null });
      }
    } catch {
      if (request === generation.current && currentToken.current === token) {
        setResolved({ token, profile: null, error: 'Le profil est indisponible. Réessayez.' });
      }
    }
  }, [session]);

  useEffect(() => {
    if (session) void refreshProfile();
  }, [session, refreshProfile]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const user = session?.user ?? null;
  const matching = session && resolved?.token === session.access_token ? resolved : null;
  const profile = matching?.profile ?? null;
  const profileError = matching?.error ?? null;
  const loading = initializing || Boolean(session && !matching);
  const value = useMemo(() => ({
    user, session, profile, loading, profileError,
    isAdmin: Boolean(user && profile?.role === 'admin'), refreshProfile, signOut,
  }), [user, session, profile, loading, profileError, refreshProfile, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
