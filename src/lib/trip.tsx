import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* Gezi listem: gezmek istediğin yerler, senin belirlediğin sırayla (telefonda saklanır).
   Gün gün plan: her yer bir güne bağlıdır (1…days). Sıra tek listedir; bir günün durakları bu sırayla dolaşılır.
   İsteğe bağlı başlangıç tarihi: günlere tarih yazılır, hatırlatma ve takvime ekleme bunu kullanır. */
export const TRIP_MAX = 24;
export const DAYS_MAX = 14;
type Plan = { days: number; day: Record<string, number>; start: string | null; remind: boolean };
type Trip = {
  ids: string[]; has: (id: string) => boolean;
  add: (id: string) => boolean; addMany: (ids: string[], dayCounts?: number[]) => number; remove: (id: string) => void;
  move: (id: string, d: -1 | 1) => void; setAll: (ids: string[]) => void; clear: () => void;
  /* silinen durakları eski yerine ve gününe koyar */
  restore: (items: { id: string; at: number; day: number }[]) => void;
  /* gün gün */
  days: number; dayOf: (id: string) => number; idsOfDay: (d: number) => string[];
  setDay: (id: string, d: number) => void; setDays: (n: number) => void;
  spread: (orderedIds: string[]) => void;       // sıralı listeyi günlere eşit böl
  start: string | null; setStart: (iso: string | null) => void;
  remind: boolean; setRemind: (on: boolean) => void;
  dayCounts: () => number[];                     // paylaşım bağlantısı için: gün başına durak sayısı (sırayla)
};
const TripCtx = createContext<Trip | null>(null);
export const useTrip = () => useContext(TripCtx) as Trip;
const PLAN_KEY = 'gezi-trip-plan';
const EMPTY: Plan = { days: 1, day: {}, start: null, remind: false };

export function TripProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [plan, setPlan] = useState<Plan>(EMPTY);
  useEffect(() => {
    AsyncStorage.multiGet(['gezi-trip', PLAN_KEY]).then(([[, v], [, p]]) => {
      try { const x = JSON.parse(v || '[]'); if (Array.isArray(x)) setIds(x.filter((i) => typeof i === 'string').slice(0, TRIP_MAX)); } catch { /* */ }
      try {
        const y = JSON.parse(p || 'null');
        if (y && typeof y === 'object') setPlan({ days: Math.max(1, Math.min(DAYS_MAX, +y.days || 1)), day: y.day && typeof y.day === 'object' ? y.day : {}, start: typeof y.start === 'string' ? y.start : null, remind: !!y.remind });
      } catch { /* */ }
    }).catch(() => {});
  }, []);
  const save = useCallback((next: string[]) => { setIds(next); AsyncStorage.setItem('gezi-trip', JSON.stringify(next)).catch(() => {}); }, []);
  const savePlan = useCallback((f: (p: Plan) => Plan) => {
    setPlan((o) => { const n = f(o); AsyncStorage.setItem(PLAN_KEY, JSON.stringify(n)).catch(() => {}); return n; });
  }, []);
  const dayOf = useCallback((id: string) => Math.max(1, Math.min(plan.days, plan.day[id] || 1)), [plan]);
  // yeni eklenen yer son güne girer
  const add = useCallback((id: string) => {
    if (ids.includes(id)) return true;
    if (ids.length >= TRIP_MAX) return false;
    save([...ids, id]); savePlan((p) => ({ ...p, day: { ...p.day, [id]: p.days } })); return true;
  }, [ids, save, savePlan]);
  const addMany = useCallback((xs: string[], dayCounts?: number[]) => {
    const next = ids.slice(); const added: string[] = [];
    xs.forEach((x) => { if (!next.includes(x) && next.length < TRIP_MAX) { next.push(x); added.push(x); } });
    save(next);
    // liste boşken gün planlı bir paylaşım eklendiyse günleri de al
    const fresh = !ids.length && dayCounts && dayCounts.length > 1 && dayCounts.reduce((a, b) => a + b, 0) === xs.length;
    savePlan((p) => {
      if (fresh) {
        const day: Record<string, number> = {}; let k = 0;
        dayCounts!.slice(0, DAYS_MAX).forEach((c, di) => { for (let i = 0; i < c; i++) { const id = xs[k++]; if (id) day[id] = di + 1; } });
        return { ...p, days: Math.min(DAYS_MAX, dayCounts!.length), day };
      }
      const day = { ...p.day }; added.forEach((x) => { day[x] = p.days; }); return { ...p, day };
    });
    return added.length;
  }, [ids, save, savePlan]);
  const remove = useCallback((id: string) => { save(ids.filter((x) => x !== id)); savePlan((p) => { const day = { ...p.day }; delete day[id]; return { ...p, day }; }); }, [ids, save, savePlan]);
  // aynı gündeki bir önceki/sonraki durakla yer değiştir
  const move = useCallback((id: string, d: -1 | 1) => {
    const i = ids.indexOf(id); if (i < 0) return;
    const dd = dayOf(id);
    let j = i + d; while (j >= 0 && j < ids.length && dayOf(ids[j]) !== dd) j += d;
    if (j < 0 || j >= ids.length) return;
    const next = ids.slice(); [next[i], next[j]] = [next[j], next[i]]; save(next);
  }, [ids, save, dayOf]);
  const idsOfDay = useCallback((d: number) => ids.filter((x) => dayOf(x) === d), [ids, dayOf]);
  const setDay = useCallback((id: string, d: number) => savePlan((p) => ({ ...p, day: { ...p.day, [id]: Math.max(1, Math.min(p.days, d)) } })), [savePlan]);
  // gün sayısı azalınca artan günlerin durakları son güne geçer
  const setDays = useCallback((n: number) => savePlan((p) => {
    const days = Math.max(1, Math.min(DAYS_MAX, n)); const day = { ...p.day };
    Object.keys(day).forEach((k) => { if (day[k] > days) day[k] = days; });
    return { ...p, days, day };
  }), [savePlan]);
  const spread = useCallback((ordered: string[]) => {
    save(ordered);
    savePlan((p) => {
      const per = Math.ceil(ordered.length / p.days) || 1, day: Record<string, number> = {};
      ordered.forEach((id, i) => { day[id] = Math.min(p.days, Math.floor(i / per) + 1); });
      return { ...p, day };
    });
  }, [save, savePlan]);
  const setStart = useCallback((iso: string | null) => savePlan((p) => ({ ...p, start: iso })), [savePlan]);
  const setRemind = useCallback((on: boolean) => savePlan((p) => ({ ...p, remind: on })), [savePlan]);
  const dayCounts = useCallback(() => {
    // paylaşımda sıra gün gün gider: önce 1. günün durakları, sonra 2. gün…
    const out: number[] = []; for (let d = 1; d <= plan.days; d++) out.push(ids.filter((x) => dayOf(x) === d).length);
    return out;
  }, [ids, plan.days, dayOf]);
  const clear = useCallback(() => { save([]); savePlan((p) => ({ ...p, day: {} })); }, [save, savePlan]);
  const restore = useCallback((items: { id: string; at: number; day: number }[]) => {
    const next = ids.slice(), back = items.filter((x) => !next.includes(x.id)).sort((a, b) => a.at - b.at);
    back.forEach((x) => next.splice(Math.min(x.at, next.length), 0, x.id));
    save(next);
    savePlan((p) => { const day = { ...p.day }; back.forEach((x) => { day[x.id] = Math.max(1, Math.min(p.days, x.day)); }); return { ...p, day }; });
  }, [ids, save, savePlan]);
  const value = useMemo(() => ({
    ids, has: (id: string) => ids.includes(id), add, addMany, remove, move, setAll: save, clear, restore,
    days: plan.days, dayOf, idsOfDay, setDay, setDays, spread, start: plan.start, setStart, remind: plan.remind, setRemind, dayCounts,
  }), [ids, add, addMany, remove, move, save, clear, restore, plan, dayOf, idsOfDay, setDay, setDays, spread, setStart, setRemind, dayCounts]);
  return <TripCtx.Provider value={value}>{children}</TripCtx.Provider>;
}

/* yerel tarih yardımcıları (YYYY-AA-GG) */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayDate = (start: string | null, d: number) => {
  if (!start) return null; const [y, m, dd] = start.split('-').map(Number); if (!y || !m || !dd) return null;
  return new Date(y, m - 1, dd + d - 1);
};
