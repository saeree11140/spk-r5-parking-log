import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-error";
import { authApi } from "@/lib/api/auth-api";
import { renderWithRouter } from "@/test/render";

import { LoginPage } from "./login-page";

vi.mock("@/lib/api/auth-api", () => ({
  authApi: { login: vi.fn() },
}));

describe("LoginPage", () => {
  afterEach(() => vi.mocked(authApi.login).mockReset());

  it("shows generic login error without leaking account state", async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockRejectedValue(
      new ApiError(
        "Invalid username or password",
        "AUTH_INVALID_CREDENTIALS",
        401,
      ),
    );

    await renderWithRouter(<LoginPage />, { path: "/login" });
    await user.type(screen.getByLabelText("ชื่อผู้ใช้"), "admin");
    await user.type(screen.getByLabelText("รหัสผ่าน"), "WrongPassword123");
    await user.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
    );
  });

  it("tells a user with the right password that the account is locked", async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockRejectedValue(
      new ApiError("Account is temporarily locked", "AUTH_ACCOUNT_LOCKED", 423),
    );

    await renderWithRouter(<LoginPage />, { path: "/login" });
    await user.type(screen.getByLabelText("ชื่อผู้ใช้"), "admin");
    await user.type(screen.getByLabelText("รหัสผ่าน"), "StrongPassword123");
    await user.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "บัญชีถูกล็อกชั่วคราว กรุณาลองใหม่ภายหลังหรือติดต่อผู้ดูแลระบบ",
    );
  });

  it("ties each error to its field without changing the field's name", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<LoginPage />, { path: "/login" });

    await user.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));

    const username = await screen.findByRole("textbox", { name: "ชื่อผู้ใช้" });
    await waitFor(() => expect(username).toBeInvalid());
    expect(username).toHaveAccessibleDescription(/.+/);
    expect(screen.getByLabelText("รหัสผ่าน")).toBeInvalid();
  });
});
