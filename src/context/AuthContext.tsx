import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '../types/repository';

interface SetupStatus {
  adminClaimed: boolean;
  hasEnvPasscode: boolean;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  setupStatus: SetupStatus;
  isLoading: boolean;
  refreshSetupStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    affiliation?: string;
    department?: string;
  }) => Promise<User>;
  claimAdmin: (payload: {
    name: string;
    email: string;
    password: string;
    passcode?: string;
  }) => Promise<User>;
  updateProfile: (payload: {
    name: string;
    affiliation: string;
    department: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<User>;
  logout: () => void;
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keep Bearer session token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [setupStatus, setSetupStatus] = useState<SetupStatus>({
    adminClaimed: true,
    hasEnvPasscode: false,
  });
  const [isLoading, setIsLoading] = useState(true);

  const refreshSetupStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/setup-status');
      if (res.ok) {
        const data = (await res.json()) as SetupStatus;
        setSetupStatus(data);
      }
    } catch {
      // Ignore transient network errors on initial check
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSetupStatus();
  }, [refreshSetupStatus]);

  const apiFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const headers = new Headers(options.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...options, headers });
    },
    [token]
  );

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal masuk ke akun.');
    }
    setToken(data.token);
    setUser(data.user);
    return data.user as User;
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      affiliation?: string;
      department?: string;
    }) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registrasi gagal.');
      }
      setToken(data.token);
      setUser(data.user);
      return data.user as User;
    },
    []
  );

  const claimAdmin = useCallback(
    async (payload: { name: string; email: string; password: string; passcode?: string }) => {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Aktivasi administrator gagal.');
      }
      setToken(data.token);
      setUser(data.user);
      setSetupStatus((prev) => ({ ...prev, adminClaimed: true }));
      return data.user as User;
    },
    []
  );

  const updateProfile = useCallback(
    async (payload: {
      name: string;
      affiliation: string;
      department: string;
      currentPassword?: string;
      newPassword?: string;
    }) => {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui profil.');
      }
      setUser(data.user);
      return data.user as User;
    },
    [apiFetch]
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        setupStatus,
        isLoading,
        refreshSetupStatus,
        login,
        register,
        claimAdmin,
        updateProfile,
        logout,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
