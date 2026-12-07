import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fromExpo, type Db } from '../db/db';
import { errorMessage } from './errors';

export function useDb(): Db {
  const sqlite = useSQLiteContext();
  return useMemo(() => fromExpo(sqlite), [sqlite]);
}

/**
 * Loads data whenever the screen gains focus, so lists stay fresh after edits on other screens.
 * Each route push creates a new screen instance, so route params captured by `loader` stay correct.
 */
export function useFocusQuery<T>(loader: (db: Db) => Promise<T>) {
  const db = useDb();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  const requestId = useRef(0);

  // Keep the latest loader without re-subscribing the focus effect on every render.
  useLayoutEffect(() => {
    loaderRef.current = loader;
  });

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const result = await loaderRef.current(db);
      if (id === requestId.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (id === requestId.current) setError(errorMessage(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { data, error, loading, reload, db };
}

/** Runs an async action with a busy flag and a captured error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(errorMessage(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}
