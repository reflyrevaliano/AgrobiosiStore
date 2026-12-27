import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { resolveUserRole, type UserRole } from '@/types/auth';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  role: UserRole;
  isAdmin: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  isPreviewMode: boolean;
  authError: string;
  setAuthError: (message: string) => void;
  setExpectedLoginRole: (role: UserRole | null) => void;
  enterPreviewMode: (selectedRole?: UserRole) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function buildPreviewUser(role: UserRole): User {
  if (role === 'admin') {
    return {
      id: 'preview-admin-local',
      email: 'admin.demo@agrobiostore.local',
      app_metadata: { role: 'admin' },
      user_metadata: { callsign: 'Admin Agrobio', role: 'admin' },
    } as unknown as User;
  }

  return {
    id: 'preview-farmer-local',
    email: 'petani.demo@agrobiostore.local',
    app_metadata: { role: 'user' },
    user_metadata: { callsign: 'Petani Demo', role: 'user' },
  } as unknown as User;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewRole, setPreviewRole] = useState<UserRole>('user');
  const [authError, setAuthError] = useState('');
  const expectedLoginRoleRef = useRef<UserRole | null>(null);

  const setExpectedLoginRole = useCallback((nextRole: UserRole | null) => {
    expectedLoginRoleRef.current = nextRole;
  }, []);

  useEffect(() => {
    if (!supabase) {
      setSession(null);
      setIsLoading(false);
      return;
    }

    let mounted = true;
    let receivedAuthEvent = false;

    // Dengarkan perubahan login/logout dan refresh token dari Supabase.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      receivedAuthEvent = true;

      // Cegah kilatan masuk ke layar (app) bila role akun tidak sesuai tab login yang dipilih.
      const expectedRole = expectedLoginRoleRef.current;
      if (event === 'SIGNED_IN' && nextSession?.user && expectedRole) {
        const actualRole = resolveUserRole(
          nextSession.user.app_metadata as Record<string, unknown> | undefined,
          nextSession.user.user_metadata as Record<string, unknown> | undefined
        );
        if (actualRole !== expectedRole) {
          expectedLoginRoleRef.current = null;
          setAuthError(
            expectedRole === 'admin'
              ? 'Akun ini terdaftar sebagai User, bukan Admin. Pilih menu "User" untuk masuk atau minta pengelola menetapkan role admin pada akun Anda.'
              : 'Akun ini terdaftar sebagai Admin, bukan User. Pilih menu "Admin" untuk masuk ke Portal Admin AgrobioStore.'
          );
          setSession(null);
          setIsPreviewMode(false);
          setIsLoading(false);
          void supabase?.auth.signOut();
          return;
        }
        expectedLoginRoleRef.current = null;
      }

      setSession(nextSession);
      setIsPreviewMode(false);
      setIsLoading(false);
    });

    // Pulihkan sesi persisten yang sebelumnya disimpan melalui SecureStore.
    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!mounted || receivedAuthEvent) return;
        if (error) console.warn('Gagal memulihkan sesi:', error.message);
        setSession(data.session);
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (!mounted || receivedAuthEvent) return;
        console.warn('Gagal membaca sesi AgrobioStore:', error);
        setSession(null);
        setIsLoading(false);
      });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const enterPreviewMode = useCallback((selectedRole: UserRole = 'user') => {
    // Hanya aktif bila file .env Supabase belum dikonfigurasi pada perangkat demo.
    if (isSupabaseConfigured) return;
    setPreviewRole(selectedRole);
    setIsPreviewMode(true);
  }, []);

  const signOut = useCallback(async () => {
    if (isPreviewMode) {
      setIsPreviewMode(false);
      setPreviewRole('user');
      return;
    }
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, [isPreviewMode]);

  const activeUser = useMemo<User | null>(
    () => session?.user ?? (isPreviewMode ? buildPreviewUser(previewRole) : null),
    [session, isPreviewMode, previewRole]
  );

  const role = useMemo<UserRole>(() => {
    if (!activeUser) return 'user';
    if (isPreviewMode && !session?.user) return previewRole;
    return resolveUserRole(
      activeUser.app_metadata as Record<string, unknown> | undefined,
      activeUser.user_metadata as Record<string, unknown> | undefined
    );
  }, [activeUser, isPreviewMode, session, previewRole]);

  const value = useMemo<AuthContextValue>(() => ({
    user: activeUser,
    session,
    role,
    isAdmin: role === 'admin',
    isLoading,
    isConfigured: isSupabaseConfigured,
    isPreviewMode,
    authError,
    setAuthError,
    setExpectedLoginRole,
    enterPreviewMode,
    signOut,
  }), [activeUser, session, role, isLoading, isPreviewMode, authError, setExpectedLoginRole, enterPreviewMode, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return context;
}
