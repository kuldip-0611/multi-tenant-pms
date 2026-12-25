'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { fetchMe, login as loginRequest, logout as logoutRequest } from '@/lib/auth-api';
import { restoreSession } from '@/lib/api';
import { AuthUser, Organization, UserRole } from '@/lib/types';

type AuthContextValue = {
  user: AuthUser | null;
  organization: Organization | null;
  isBootstrapping: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const bootstrapStarted = useRef(false);

  useEffect(() => {
    if (bootstrapStarted.current) {
      return;
    }
    bootstrapStarted.current = true;

    const bootstrap = async () => {
      const session = await restoreSession();
      if (!session) {
        setIsBootstrapping(false);
        return;
      }

      try {
        const me = await fetchMe();
        setUser(me.user);
        setOrganization(me.organization);
      } catch {
        setUser(session.user);
        setOrganization(session.organization);
      } finally {
        setIsBootstrapping(false);
      }
    };

    void bootstrap();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const session = await loginRequest({ email, password });
    setUser(session.user);
    setOrganization(session.organization);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
      setOrganization(null);
      router.replace('/login');
    }
  }, [router]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => (user ? roles.includes(user.role) : false),
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      organization,
      isBootstrapping,
      login,
      logout,
      hasRole,
    }),
    [user, organization, isBootstrapping, login, logout, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
