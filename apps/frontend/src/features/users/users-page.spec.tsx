import type { UserSummary } from "@spk-r5-parking-log/shared-types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usersApi } from "@/lib/api/users-api";
import { useAuthStore } from "@/stores/auth-store";
import { makeAuthUser } from "@/test/fixtures";
import { renderWithRouter } from "@/test/render";

import { UsersPage } from "./users-page";

vi.mock("@/lib/api/users-api", () => ({
  usersApi: {
    create: vi.fn(),
    list: vi.fn(),
    resetPassword: vi.fn(),
    update: vi.fn(),
  },
}));

describe("UsersPage", () => {
  afterEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().setChecking();
  });

  it("lists status, role and forced-change state", async () => {
    useAuthStore.setState({
      status: "authenticated",
      user: makeAuthUser(),
    });
    vi.mocked(usersApi.list).mockResolvedValue([
      {
        ...makeAuthUser({
          displayName: "เจ้าหน้าที่หนึ่ง",
          id: "user-2",
          mustChangePassword: true,
          role: "STAFF",
          username: "staff.one",
        }),
        createdAt: "2026-08-01T00:00:00.000Z",
        lockedUntil: null,
        updatedAt: "2026-08-01T00:00:00.000Z",
      },
    ]);

    await renderWithRouter(<UsersPage />, { path: "/users" });

    expect(await screen.findByText("staff.one")).toBeInTheDocument();
    expect(screen.getByText("เจ้าหน้าที่")).toBeInTheDocument();
    expect(screen.getByText("รอเปลี่ยนรหัสผ่าน")).toBeInTheDocument();
  });

  it("does not offer deactivate or password reset for current admin", async () => {
    const admin = {
      ...makeAuthUser(),
      createdAt: "2026-08-01T00:00:00.000Z",
      lockedUntil: null,
      updatedAt: "2026-08-01T00:00:00.000Z",
    };
    useAuthStore.setState({ status: "authenticated", user: admin });
    vi.mocked(usersApi.list).mockResolvedValue([admin]);

    await renderWithRouter(<UsersPage />, { path: "/users" });

    await screen.findByText(admin.username);
    expect(
      screen.queryByRole("button", {
        name: `ปิดบัญชี ${admin.username}`,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: `Reset Password ${admin.username}`,
      }),
    ).not.toBeInTheDocument();
  });

  it("confirms by name after creating an account", async () => {
    const user = userEvent.setup();
    const admin = {
      ...makeAuthUser(),
      createdAt: "2026-08-01T00:00:00.000Z",
      lockedUntil: null,
      updatedAt: "2026-08-01T00:00:00.000Z",
    };
    useAuthStore.setState({ status: "authenticated", user: admin });
    vi.mocked(usersApi.list).mockResolvedValue([admin]);
    vi.mocked(usersApi.create).mockResolvedValue({
      ...admin,
      id: "user-2",
      role: "STAFF",
      username: "staff.one",
    });
    await renderWithRouter(<UsersPage />, { path: "/users" });

    await user.click(
      await screen.findByRole("button", { name: "สร้างผู้ใช้" }),
    );
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("ชื่อผู้ใช้"), "staff.one");
    await user.type(within(dialog).getByLabelText("ชื่อที่แสดง"), "หนึ่ง");
    await user.type(
      within(dialog).getByLabelText("รหัสผ่านชั่วคราว"),
      "StrongPassword123",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "สร้างผู้ใช้" }),
    );

    expect(
      await screen.findByText("สร้างผู้ใช้ staff.one แล้ว"),
    ).toBeInTheDocument();
  });

  describe("closing and opening an account", () => {
    function showUser(isActive: boolean): UserSummary {
      const target: UserSummary = {
        ...makeAuthUser({
          id: "user-2",
          isActive,
          role: "STAFF",
          username: "staff.one",
        }),
        createdAt: "2026-08-01T00:00:00.000Z",
        lockedUntil: null,
        updatedAt: "2026-08-01T00:00:00.000Z",
      };
      useAuthStore.setState({ status: "authenticated", user: makeAuthUser() });
      vi.mocked(usersApi.list).mockResolvedValue([target]);
      return target;
    }

    it("asks before closing an account", async () => {
      const user = userEvent.setup();
      const target = showUser(true);
      vi.mocked(usersApi.update).mockResolvedValue({
        ...target,
        isActive: false,
      });
      await renderWithRouter(<UsersPage />, { path: "/users" });

      await user.click(
        await screen.findByRole("button", { name: "ปิดบัญชี staff.one" }),
      );
      const dialog = screen.getByRole("dialog", {
        name: "ปิดบัญชี staff.one",
      });
      expect(usersApi.update).not.toHaveBeenCalled();

      await user.click(
        within(dialog).getByRole("button", { name: "ปิดบัญชี" }),
      );
      expect(await screen.findByText("ปิดบัญชีแล้ว")).toBeInTheDocument();
      expect(usersApi.update).toHaveBeenCalledWith("user-2", {
        isActive: false,
      });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("leaves the account alone when cancelled", async () => {
      const user = userEvent.setup();
      showUser(true);
      await renderWithRouter(<UsersPage />, { path: "/users" });

      await user.click(
        await screen.findByRole("button", { name: "ปิดบัญชี staff.one" }),
      );
      await user.click(screen.getByRole("button", { name: "ยกเลิก" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(usersApi.update).not.toHaveBeenCalled();
    });

    it("shows why closing failed and forgets it on cancel", async () => {
      const user = userEvent.setup();
      showUser(true);
      vi.mocked(usersApi.update).mockRejectedValue(new Error("Network down"));
      await renderWithRouter(<UsersPage />, { path: "/users" });

      await user.click(
        await screen.findByRole("button", { name: "ปิดบัญชี staff.one" }),
      );
      const dialog = screen.getByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: "ปิดบัญชี" }),
      );
      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Network down",
      );
      await user.click(within(dialog).getByRole("button", { name: "ยกเลิก" }));

      expect(screen.queryByText("Network down")).not.toBeInTheDocument();
    });

    it("replaces the old success message when opening an account fails", async () => {
      const user = userEvent.setup();
      const target = showUser(false);
      vi.mocked(usersApi.update).mockResolvedValueOnce({
        ...target,
        isActive: true,
      });
      vi.mocked(usersApi.update).mockRejectedValueOnce(
        new Error("Network down"),
      );
      await renderWithRouter(<UsersPage />, { path: "/users" });
      const openAccount = await screen.findByRole("button", {
        name: "เปิดบัญชี staff.one",
      });

      await user.click(openAccount);
      expect(await screen.findByText("เปิดบัญชีแล้ว")).toBeInTheDocument();
      await waitFor(() => expect(openAccount).toBeEnabled());
      await user.click(openAccount);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Network down",
      );
      expect(screen.queryByText("เปิดบัญชีแล้ว")).not.toBeInTheDocument();
    });
  });
});
