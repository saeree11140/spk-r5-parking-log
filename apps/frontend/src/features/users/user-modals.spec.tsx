import type { UserSummary } from "@spk-r5-parking-log/shared-types";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usersApi } from "@/lib/api/users-api";
import { userKeys } from "@/lib/query/keys";
import { makeAuthUser } from "@/test/fixtures";
import { createTestQueryClient, renderWithQueryClient } from "@/test/render";

import { CreateUserModal } from "./create-user-modal";
import { EditUserModal } from "./edit-user-modal";
import { ResetPasswordModal } from "./reset-password-modal";

vi.mock("@/lib/api/users-api", () => ({
  usersApi: {
    create: vi.fn(),
    resetPassword: vi.fn(),
    update: vi.fn(),
  },
}));

function makeUser(id: string, username: string): UserSummary {
  return {
    ...makeAuthUser({ id, role: "STAFF", username }),
    createdAt: "2026-08-01T00:00:00.000Z",
    lockedUntil: null,
    updatedAt: "2026-08-01T00:00:00.000Z",
  };
}

const FIRST = makeUser("user-2", "staff.one");
const SECOND = makeUser("user-3", "staff.two");

function TargetHarness({
  modal: TargetModal,
}: {
  modal: typeof EditUserModal;
}) {
  const [target, setTarget] = useState<UserSummary | null>(null);
  return (
    <>
      <button type="button" onClick={() => setTarget(FIRST)}>
        คนแรก
      </button>
      <button type="button" onClick={() => setTarget(SECOND)}>
        คนถัดไป
      </button>
      <TargetModal
        onClose={() => setTarget(null)}
        onSaved={vi.fn()}
        open={target !== null}
        target={target}
      />
    </>
  );
}

describe("user modals", () => {
  afterEach(() => vi.clearAllMocks());

  it("invalidates user query after create", async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
    vi.mocked(usersApi.create).mockResolvedValue({
      ...makeAuthUser({ id: "user-2", role: "STAFF" }),
      createdAt: "2026-08-01T00:00:00.000Z",
      lockedUntil: null,
      updatedAt: "2026-08-01T00:00:00.000Z",
    });

    renderWithQueryClient(
      <CreateUserModal onClose={vi.fn()} onSaved={vi.fn()} open />,
      {
        queryClient,
      },
    );
    await user.type(screen.getByLabelText("ชื่อผู้ใช้"), "staff.one");
    await user.type(screen.getByLabelText("ชื่อที่แสดง"), "เจ้าหน้าที่หนึ่ง");
    await user.type(
      screen.getByLabelText("รหัสผ่านชั่วคราว"),
      "StrongPassword123",
    );
    await user.click(screen.getByRole("button", { name: "สร้างผู้ใช้" }));

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: userKeys.all,
    });
  });

  it.each([["ยกเลิก"], ["ปิด", "ปิดโดยไม่บันทึก"]])(
    "does not carry a typed password to the next user after %s",
    async (...closeButtons) => {
      const user = userEvent.setup();
      vi.mocked(usersApi.resetPassword).mockRejectedValue(
        new Error("Network down"),
      );
      renderWithQueryClient(<TargetHarness modal={ResetPasswordModal} />);

      await user.click(screen.getByRole("button", { name: "คนแรก" }));
      await user.type(
        screen.getByLabelText("รหัสผ่านชั่วคราว"),
        "LeakToNext123",
      );
      await user.click(
        screen.getByRole("button", { name: "ตั้งรหัสผ่านชั่วคราว" }),
      );
      expect(await screen.findByText("Network down")).toBeInTheDocument();
      for (const name of closeButtons) {
        await user.click(screen.getByRole("button", { name }));
      }
      await user.click(screen.getByRole("button", { name: "คนถัดไป" }));

      expect(screen.getByLabelText("รหัสผ่านชั่วคราว")).toHaveValue("");
      expect(screen.queryByText("Network down")).not.toBeInTheDocument();
    },
  );

  it("does not carry an edit error to the next user", async () => {
    const user = userEvent.setup();
    vi.mocked(usersApi.update).mockRejectedValue(new Error("Network down"));
    renderWithQueryClient(<TargetHarness modal={EditUserModal} />);

    await user.click(screen.getByRole("button", { name: "คนแรก" }));
    await user.click(screen.getByRole("button", { name: "บันทึก" }));
    expect(await screen.findByText("Network down")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "ยกเลิก" }));
    await user.click(screen.getByRole("button", { name: "คนถัดไป" }));

    expect(screen.queryByText("Network down")).not.toBeInTheDocument();
  });

  it("uses a password input when resetting a password", () => {
    renderWithQueryClient(
      <ResetPasswordModal
        onClose={vi.fn()}
        onSaved={vi.fn()}
        open
        target={{
          ...makeAuthUser({ id: "user-2", username: "staff.one" }),
          createdAt: "2026-08-01T00:00:00.000Z",
          lockedUntil: null,
          updatedAt: "2026-08-01T00:00:00.000Z",
        }}
      />,
    );

    expect(screen.getByLabelText("รหัสผ่านชั่วคราว")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("shows and hides the typed password on request", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<TargetHarness modal={ResetPasswordModal} />);
    await user.click(screen.getByRole("button", { name: "คนแรก" }));
    const input = screen.getByLabelText("รหัสผ่านชั่วคราว");

    await user.click(screen.getByRole("button", { name: "แสดงรหัสผ่าน" }));
    expect(input).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "ซ่อนรหัสผ่าน" }));
    expect(input).toHaveAttribute("type", "password");
  });
});
