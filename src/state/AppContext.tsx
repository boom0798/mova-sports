import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MovaApi } from '../data/api';
import { createDemoApi, type DemoStorage } from '../data/demoStore';
import { currentMode } from '../data/mode';
import { createSupabaseApi } from '../data/supabaseApi';
import type { City, Profile, Sport } from '../domain/types';

interface AppValue {
  mode: 'demo' | 'live';
  api: MovaApi;
  ready: boolean;
  bootError: string | null;
  user: Profile | null;
  city: City;
  setCity: (city: City) => void;
  sport: Sport | 'all';
  setSport: (sport: Sport | 'all') => void;
  epoch: number;
  refresh: () => Promise<void>;
}

const Context = createContext<AppValue | null>(null);

function webStorage(): DemoStorage | undefined {
  if (typeof localStorage === 'undefined') return undefined;
  return {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const mode = currentMode();
  const [epoch, setEpoch] = useState(0);
  const [user, setUser] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [city, setCity] = useState<City>('davao');
  const [sport, setSport] = useState<Sport | 'all'>('all');

  const api = useMemo(() => {
    const bump = () => setEpoch((value) => value + 1);
    return mode === 'live' ? createSupabaseApi(bump) : createDemoApi(webStorage(), bump);
  }, [mode]);

  const refresh = useCallback(async () => {
    try {
      const session = await api.getSession();
      setUser(session);
      setBootError(null);
    } catch (reason) {
      setBootError(reason instanceof Error ? reason.message : 'MOVA could not start.');
    } finally {
      setReady(true);
    }
  }, [api]);

  useEffect(() => {
    void refresh();
  }, [refresh, epoch]);

  const value = useMemo<AppValue>(
    () => ({ mode, api, ready, bootError, user, city, setCity, sport, setSport, epoch, refresh }),
    [mode, api, ready, bootError, user, city, sport, epoch, refresh],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppValue {
  const value = useContext(Context);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
