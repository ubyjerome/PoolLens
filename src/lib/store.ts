import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PoolSummary } from '@shared/types';

export type ViewMode = 'beginner' | 'advanced';

interface AppStore {
  compare: PoolSummary[];
  view: ViewMode;
  addCompare: (pool: PoolSummary) => boolean;
  removeCompare: (address: string) => void;
  clearCompare: () => void;
  setView: (view: ViewMode) => void;
}

export const MAX_COMPARE = 4;

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      compare: [],
      view: 'beginner',
      addCompare: (pool) => {
        const current = get().compare;
        if (current.length >= MAX_COMPARE) return false;
        if (current.some((p) => p.address === pool.address)) return false;
        set({ compare: [...current, pool] });
        return true;
      },
      removeCompare: (address) => {
        set({ compare: get().compare.filter((p) => p.address !== address) });
      },
      clearCompare: () => set({ compare: [] }),
      setView: (view) => set({ view }),
    }),
    {
      name: 'poollens-v1',
      partialize: (state) => ({ compare: state.compare, view: state.view }),
      merge: (persisted, current) => {
        const value = persisted as Partial<AppStore> | undefined;
        const compare = Array.isArray(value?.compare)
          ? value!.compare.filter(
              (pool): pool is PoolSummary =>
                Boolean(pool && typeof pool.address === 'string' && pool.address.length >= 32),
            )
          : [];
        return {
          ...current,
          compare: compare.slice(0, MAX_COMPARE),
          view: value?.view === 'advanced' ? 'advanced' : 'beginner',
        };
      },
    },
  ),
);
