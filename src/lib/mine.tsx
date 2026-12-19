import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* Telefonda saklanan kişisel şeyler: yerlere kişisel notlar, son bakılan yerler, son aramalar.
   Hesap gerektirmez; hesapsız kullanımda da çalışır. */
const K = { notes: 'gezi-notes', recent: 'gezi-recent', search: 'gezi-searches' };
const RECENT_MAX = 20, SEARCH_MAX = 8, NOTE_MAX = 500;

type Mine = {
  notes: Record<string, string>;
  setNote: (id: string, text: string) => void;
  recent: string[];
  seen: (id: string) => void;
  clearRecent: () => void;
  searches: string[];
  addSearch: (q: string) => void;
  dropSearch: (q: string) => void;
  clearSearches: () => void;
};
const Ctx = createContext<Mine | null>(null);
export const useMine = () => useContext(Ctx) as Mine;

const load = async <T,>(k: string, fb: T): Promise<T> => { try { const v = await AsyncStorage.getItem(k); return v ? (JSON.parse(v) as T) : fb; } catch { return fb; } };
const store = (k: string, v: unknown) => { AsyncStorage.setItem(k, JSON.stringify(v)).catch(() => {}); };

export function MineProvider({ children }: { children: React.ReactNode }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [recent, setRecent] = useState<string[]>([]);
  const [searches, setSearches] = useState<string[]>([]);
  const loaded = useRef(false);
  useEffect(() => {
    Promise.all([load<Record<string, string>>(K.notes, {}), load<string[]>(K.recent, []), load<string[]>(K.search, [])]).then(([n, r, s]) => {
      if (n && typeof n === 'object') setNotes(n);
      if (Array.isArray(r)) setRecent(r.filter((x) => typeof x === 'string').slice(0, RECENT_MAX));
      if (Array.isArray(s)) setSearches(s.filter((x) => typeof x === 'string').slice(0, SEARCH_MAX));
      loaded.current = true;
    });
  }, []);
  const setNote = useCallback((id: string, text: string) => {
    setNotes((o) => {
      const n = { ...o }; const v = text.trim().slice(0, NOTE_MAX);
      if (v) n[id] = v; else delete n[id];
      store(K.notes, n); return n;
    });
  }, []);
  const seen = useCallback((id: string) => {
    setRecent((o) => { if (o[0] === id) return o; const n = [id, ...o.filter((x) => x !== id)].slice(0, RECENT_MAX); store(K.recent, n); return n; });
  }, []);
  const clearRecent = useCallback(() => { setRecent([]); store(K.recent, []); }, []);
  const addSearch = useCallback((q: string) => {
    const v = q.trim().slice(0, 60); if (v.length < 2) return;
    setSearches((o) => { const n = [v, ...o.filter((x) => x.toLocaleLowerCase() !== v.toLocaleLowerCase())].slice(0, SEARCH_MAX); store(K.search, n); return n; });
  }, []);
  const dropSearch = useCallback((q: string) => { setSearches((o) => { const n = o.filter((x) => x !== q); store(K.search, n); return n; }); }, []);
  const clearSearches = useCallback(() => { setSearches([]); store(K.search, []); }, []);
  const value = useMemo(() => ({ notes, setNote, recent, seen, clearRecent, searches, addSearch, dropSearch, clearSearches }),
    [notes, setNote, recent, seen, clearRecent, searches, addSearch, dropSearch, clearSearches]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
