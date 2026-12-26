import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Library } from '../types';
import { assetUrl } from '../lib/format';

interface LibraryContextValue {
  library: Library | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  applyLibrary: (next: Library) => void;
  waitForLiveLibrary: (predicate: (library: Library) => boolean, timeoutMs?: number) => Promise<Library | null>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

function isLibrary(value: unknown): value is Library {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Library>;
  return typeof candidate.version === 'number' && typeof candidate.updatedAt === 'string' && Array.isArray(candidate.series);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchLibrary(): Promise<Library> {
  let response: Response;
  try {
    response = await fetch(`${assetUrl('library.json')}?t=${Date.now()}`, { cache: 'no-store' });
  } catch {
    throw new Error('Could not load the library. Check your internet connection and try again.');
  }
  if (!response.ok) {
    throw new Error(`The library file did not load (HTTP ${response.status}).`);
  }
  const data: unknown = await response.json();
  if (!isLibrary(data)) throw new Error('The library file is not in the expected format.');
  return data;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLibrary(await fetchLibrary());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load the library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const applyLibrary = useCallback((next: Library) => {
    setLibrary(next);
    setError(null);
  }, []);

  const waitForLiveLibrary = useCallback(
    async (predicate: (candidate: Library) => boolean, timeoutMs = 150000): Promise<Library | null> => {
      const startedAt = Date.now();
      while (Date.now() - startedAt < timeoutMs) {
        await sleep(3500);
        try {
          const next = await fetchLibrary();
          if (predicate(next)) {
            setLibrary(next);
            return next;
          }
        } catch {
          // The new build may still be in progress.
        }
      }
      return null;
    },
    [],
  );

  const value = useMemo<LibraryContextValue>(
    () => ({ library, loading, error, reload, applyLibrary, waitForLiveLibrary }),
    [library, loading, error, reload, applyLibrary, waitForLiveLibrary],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider.');
  return value;
}
