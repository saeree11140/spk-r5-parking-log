import { beforeEach, describe, expect, it } from "vitest";

import { useDashboardStore } from "./dashboard-store";

describe("dashboard store", () => {
  beforeEach(() => {
    useDashboardStore.getState().resetDashboard();
  });

  it("updates search and filter state", () => {
    useDashboardStore.getState().setSearchQuery("164");
    useDashboardStore.getState().setHouseFilter("PENDING_FINE");

    expect(useDashboardStore.getState()).toMatchObject({
      houseFilter: "PENDING_FINE",
      searchQuery: "164",
    });
  });

  it("toggles the sidebar", () => {
    useDashboardStore.getState().toggleSidebar();

    expect(useDashboardStore.getState().sidebarCollapsed).toBe(true);
  });

  it("resets all dashboard state", () => {
    useDashboardStore.getState().setSearchQuery("164");
    useDashboardStore.getState().setHouseFilter("INACTIVE");
    useDashboardStore.getState().toggleSidebar();

    useDashboardStore.getState().resetDashboard();

    expect(useDashboardStore.getState()).toMatchObject({
      houseFilter: "ALL",
      searchQuery: "",
      sidebarCollapsed: false,
    });
  });

  it("clears the filters but leaves the sidebar alone", () => {
    const store = useDashboardStore.getState();
    store.setSearchQuery("164");
    store.setHouseFilter("INACTIVE");
    store.setCategoryFilter("category-pet");
    store.toggleSidebar();

    store.clearFilters();

    expect(useDashboardStore.getState()).toMatchObject({
      categoryFilter: "ALL",
      houseFilter: "ALL",
      searchQuery: "",
      sidebarCollapsed: true,
    });
  });

  it("restores the view after a reload", async () => {
    useDashboardStore.getState().setSearchQuery("164");
    useDashboardStore.getState().toggleSidebar();
    const saved = sessionStorage.getItem("spk-r5-dashboard")!;
    useDashboardStore.getState().resetDashboard();

    sessionStorage.setItem("spk-r5-dashboard", saved);
    await useDashboardStore.persist.rehydrate();

    expect(useDashboardStore.getState()).toMatchObject({
      searchQuery: "164",
      sidebarCollapsed: true,
    });
  });
});
