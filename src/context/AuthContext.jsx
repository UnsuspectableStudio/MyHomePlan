import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase.js';
import { api } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [needsAdmin, setNeedsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await api.me();
      setUser(data.user);
      setPendingCount(Number(data.pendingCount || 0));
    } catch {
      setUser(null);
      setPendingCount(0);
    } finally {
      setNeedsAdmin(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (api.isDemo) {
      refreshAuth();
      return undefined;
    }
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setPendingCount(0);
        setLoading(false);
        return;
      }
      await refreshAuth();
    });
    return () => unsub();
  }, [refreshAuth]);

  const login = async (email, password) => {
    const data = await api.login({ email, password });
    setUser(data.user);
    await refreshAuth();
    return data;
  };

  const register = async (name, email, password) => {
    const data = await api.register({ name, email, password });
    setUser(data.user);
    await refreshAuth();
    return data;
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setUser(null);
    setPendingCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        pendingCount,
        needsAdmin,
        loading,
        login,
        register,
        logout,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider');
  return ctx;
}
