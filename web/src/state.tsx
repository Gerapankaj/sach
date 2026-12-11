import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { PERSONAS, type Persona } from '@sach/shared';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private mode: nothing to keep */
  }
};

export interface RecentItem {
  id: number;
  name: string;
  score: number;
}

interface State {
  persona: Persona;
  setPersona: (p: Persona) => void;
  recent: RecentItem[];
  remember: (r: RecentItem) => void;
}

const Ctx = createContext<State | null>(null);

export function AppState({ children }: { children: ReactNode }) {
  const [persona, setPersonaState] = useState<Persona>(() => {
    const p = read<Persona>('sach.persona', 'all');
    return p in PERSONAS ? p : 'all';
  });
  const [recent, setRecent] = useState<RecentItem[]>(() => read('sach.recent', []));
  useEffect(() => write('sach.persona', persona), [persona]);
  useEffect(() => write('sach.recent', recent), [recent]);
  const remember = useCallback(
    (r: RecentItem) => setRecent((cur) => [r, ...cur.filter((x) => x.id !== r.id)].slice(0, 12)),
    [],
  );
  return <Ctx.Provider value={{ persona, setPersona: setPersonaState, recent, remember }}>{children}</Ctx.Provider>;
}

export const useAppState = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useAppState outside AppState');
  return s;
};
