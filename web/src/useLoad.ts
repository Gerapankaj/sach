import { useEffect, useState, type DependencyList } from 'react';
import { ApiError } from './api.ts';

export type Load<T> = { data?: T; error?: ApiError; loading: boolean };

/** Runs an async loader when deps change, ignoring answers that arrive after the deps moved on. */
export function useLoad<T>(fn: () => Promise<T>, deps: DependencyList): Load<T> & { reload: () => void } {
  const [state, setState] = useState<Load<T>>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ data: s.data, loading: true }));
    fn().then(
      (data) => live && setState({ data, loading: false }),
      (e) => live && setState({ loading: false, error: e instanceof ApiError ? e : new ApiError(0, String(e)) }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}
