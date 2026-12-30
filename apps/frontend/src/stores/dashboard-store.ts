import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type HouseFilter =
  | "ALL"
  | "ACTIVE_VIOLATIONS"
  | "PENDING_FINE"
  | "NO_CURRENT_ACTIVITY"
  | "INACTIVE";

/** "ALL" or a violation category id. */
export type CategoryFilter = string;

export const ALL_CATEGORIES: CategoryFilter = "ALL";

interface DashboardState {
  categoryFilter: CategoryFilter;
  houseFilter: HouseFilter;
  searchQuery: string;
  sidebarCollapsed: boolean;
  clearFilters: () => void;
  resetDashboard: () => void;
  setCategoryFilter: (filter: CategoryFilter) => void;
  setHouseFilter: (filter: HouseFilter) => void;
  setSearchQuery: (query: string) => void;
  toggleSidebar: () => void;
}

const noFilters = {
  categoryFilter: ALL_CATEGORIES,
  houseFilter: "ALL" as const,
  searchQuery: "",
};
const initialState = { ...noFilters, sidebarCollapsed: false };

// Session storage: a reload keeps the view, a new tab starts with every
// house showing.
export const useDashboardStore = create<DashboardState>()(
  persist(
    (set) => ({
      ...initialState,
      clearFilters: () => set(noFilters),
      resetDashboard: () => set(initialState),
      setCategoryFilter: (categoryFilter) => set({ categoryFilter }),
      setHouseFilter: (houseFilter) => set({ houseFilter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
    }),
    {
      name: "spk-r5-dashboard",
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
