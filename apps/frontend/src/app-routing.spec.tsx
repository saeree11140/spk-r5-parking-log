import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-error";
import { authApi } from "@/lib/api/auth-api";
import { parkingApi } from "@/lib/api/parking-api";
import { usersApi } from "@/lib/api/users-api";
import { useAuthStore } from "@/stores/auth-store";
import { makeAuthUser } from "@/test/fixtures";
import { renderApp } from "@/test/render";

vi.mock("@/lib/api/auth-api", () => ({
  authApi: { me: vi.fn(), logout: vi.fn() },
}));
vi.mock("@/lib/api/parking-api", () => ({
  parkingApi: {
    getHouses: vi.fn().mockResolvedValue([]),
    getHouse: vi.fn().mockReturnValue(new Promise(() => undefined)),
    getViolationCategories: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock("@/lib/api/users-api", () => ({
  usersApi: { list: vi.fn().mockResolvedValue([]) },
}));

const signedOut = () =>
  new ApiError("Authentication required", "AUTH_REQUIRED", 401);

async function expectPath(
  router: { state: { location: { pathname: string } } },
  pathname: string,
) {
  await waitFor(() => expect(router.state.location.pathname).toBe(pathname));
}

describe("application routing", () => {
  // Loading every route module is slow under a parallel test run; keep it
  // out of the first test's timeout.
  beforeAll(() => import("@/routeTree.gen"), 30_000);

  afterEach(() => {
    // Unmount first: a mounted router would react to the store reset below.
    cleanup();
    vi.mocked(authApi.me).mockReset();
    vi.mocked(parkingApi.getHouses).mockClear();
    vi.mocked(usersApi.list).mockClear();
    vi.mocked(parkingApi.getHouse).mockClear();
    useAuthStore.getState().setChecking();
  });

  it("sends a signed-out visitor to login without loading protected data", async () => {
    vi.mocked(authApi.me).mockRejectedValue(signedOut());

    const { router } = await renderApp("/");

    await expectPath(router, "/login");
    expect(await screen.findByLabelText("ชื่อผู้ใช้")).toBeInTheDocument();
    expect(parkingApi.getHouses).not.toHaveBeenCalled();
  });

  it("keeps a forced-change user on change-password", async () => {
    vi.mocked(authApi.me).mockResolvedValue(
      makeAuthUser({ mustChangePassword: true }),
    );

    const { router } = await renderApp("/houses");

    await expectPath(router, "/change-password");
    expect(parkingApi.getHouses).not.toHaveBeenCalled();
  });

  it("sends a signed-in user away from login and change-password", async () => {
    vi.mocked(authApi.me).mockResolvedValue(makeAuthUser());

    const login = await renderApp("/login");
    await expectPath(login.router, "/");
    login.unmount();

    const changePassword = await renderApp("/change-password");
    await expectPath(changePassword.router, "/");
  });

  it("keeps STAFF out of user management", async () => {
    vi.mocked(authApi.me).mockResolvedValue(makeAuthUser({ role: "STAFF" }));

    const { router } = await renderApp("/users");

    await expectPath(router, "/");
    expect(usersApi.list).not.toHaveBeenCalled();
  });

  it("lets ADMIN open user management", async () => {
    vi.mocked(authApi.me).mockResolvedValue(makeAuthUser({ role: "ADMIN" }));

    const { router } = await renderApp("/users");

    await waitFor(() => expect(usersApi.list).toHaveBeenCalled());
    expect(router.state.location.pathname).toBe("/users");
  });

  it("returns to login when the session expires", async () => {
    vi.mocked(authApi.me).mockResolvedValue(makeAuthUser());
    const { router } = await renderApp("/");
    await screen.findByText(makeAuthUser().displayName);

    act(() => useAuthStore.getState().setUnauthenticated());

    await expectPath(router, "/login");
  });

  it.each(["/houses/R5-165", "/houses/R5-000", "/houses/abc"])(
    "shows house not found for %s without requesting it",
    async (path) => {
      vi.mocked(authApi.me).mockResolvedValue(makeAuthUser());

      await renderApp(path);

      expect(await screen.findByText("ไม่พบบ้าน")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "กลับหน้าภาพรวม" }),
      ).toHaveAttribute("href", "/");
      expect(parkingApi.getHouse).not.toHaveBeenCalled();
    },
  );

  it("shows a Thai not-found page with the menu for an unknown URL", async () => {
    vi.mocked(authApi.me).mockResolvedValue(makeAuthUser());

    await renderApp("/no-such-page");

    expect(
      await screen.findByRole("heading", { level: 1, name: "ไม่พบหน้านี้" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "กลับหน้าภาพรวม" }),
    ).toHaveAttribute("href", "/");
    expect(
      screen.getByRole("navigation", { name: "เมนูหลัก" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  it("offers a signed-out visitor login instead of the menu on an unknown URL", async () => {
    vi.mocked(authApi.me).mockRejectedValue(signedOut());

    await renderApp("/no-such-page");

    expect(
      await screen.findByRole("heading", { level: 1, name: "ไม่พบหน้านี้" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "ไปหน้าเข้าสู่ระบบ" }),
    ).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  it("opens a house that exists", async () => {
    vi.mocked(authApi.me).mockResolvedValue(makeAuthUser());

    await renderApp("/houses/R5-164");

    await waitFor(() =>
      expect(parkingApi.getHouse).toHaveBeenCalledWith("R5-164"),
    );
    expect(screen.queryByText("ไม่พบบ้าน")).not.toBeInTheDocument();
  });

  it("re-checks the session when the page is restored from the back-forward cache", async () => {
    vi.mocked(authApi.me).mockResolvedValue(
      makeAuthUser({ displayName: "local.001" }),
    );
    const { router } = await renderApp("/");
    await screen.findByText("local.001");
    vi.mocked(authApi.me).mockRejectedValue(signedOut());

    act(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });

    expect(screen.queryByText("local.001")).not.toBeInTheDocument();
    await expectPath(router, "/login");
  });

  it.each([
    ["/", "ภาพรวม"],
    ["/houses", "รายชื่อบ้าน"],
    ["/houses/R5-164", "บ้าน R5-164"],
    ["/houses/R5-999", "ไม่พบบ้าน"],
    ["/violation-categories", "หมวดการกระทำผิด"],
    ["/users", "ผู้ใช้งาน"],
    ["/changelog", "มีอะไรใหม่"],
    ["/no-such-page", "ไม่พบหน้านี้"],
  ])("names the browser tab on %s", async (path, title) => {
    vi.mocked(authApi.me).mockResolvedValue(makeAuthUser());

    await renderApp(path);

    await waitFor(() =>
      expect(document.title).toBe(`${title} | SPK R5 Parking Log`),
    );
  });
});
