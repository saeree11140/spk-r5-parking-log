import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/render";

import { Modal } from "./modal";

function ModalHarness({
  dirty = false,
  onClose = () => undefined,
  pending = false,
  portalChild = false,
}: {
  dirty?: boolean;
  onClose?: () => void;
  pending?: boolean;
  portalChild?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [removed, setRemoved] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
        เปิด
      </button>
      <Modal
        dirty={dirty}
        initialFocus="input"
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        open={open}
        pending={pending}
        returnFocusRef={triggerRef}
        title="ทดสอบ Modal"
      >
        <label>
          เหตุผล
          <input name="reason" />
        </label>
        <label>
          หมายเหตุ
          <input
            onChange={(event) => setNote(event.target.value)}
            value={note}
          />
        </label>
        {removed ? null : (
          <button type="button" onClick={() => setRemoved(true)}>
            ยืนยัน
          </button>
        )}
      </Modal>
      {open && portalChild
        ? createPortal(
            <button type="button">ปุ่มใน Popover</button>,
            document.body,
          )
        : null}
    </>
  );
}

describe("Modal", () => {
  it("exposes a labelled dialog and moves focus inside", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ModalHarness />);

    await user.click(screen.getByRole("button", { name: "เปิด" }));

    expect(screen.getByRole("dialog", { name: "ทดสอบ Modal" })).toHaveAttribute(
      "aria-modal",
      "true",
    );
    expect(screen.getByRole("textbox", { name: "เหตุผล" })).toHaveFocus();
  });

  it("keeps focus where the user is typing when the caller re-renders", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ModalHarness />);
    await user.click(screen.getByRole("button", { name: "เปิด" }));

    const note = screen.getByRole("textbox", { name: "หมายเหตุ" });
    await user.click(note);
    await user.keyboard("Somsri");

    expect(note).toHaveFocus();
    expect(note).toHaveValue("Somsri");
    expect(screen.getByRole("textbox", { name: "เหตุผล" })).toHaveValue("");
  });

  it("still answers the keyboard after the focused button disappears", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithQueryClient(<ModalHarness onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "เปิด" }));

    await user.click(screen.getByRole("button", { name: "ยืนยัน" }));
    expect(document.body).toHaveFocus();
    await user.keyboard("{Tab}");
    expect(screen.getByRole("button", { name: "ปิด" })).toHaveFocus();

    act(() => (document.activeElement as HTMLElement).blur());
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes with Escape and restores focus to the trigger", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithQueryClient(<ModalHarness onClose={onClose} />);
    const trigger = screen.getByRole("button", { name: "เปิด" });

    await user.click(trigger);
    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("dialog", { name: "ทดสอบ Modal" }),
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("does not close while a mutation is pending", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithQueryClient(<ModalHarness onClose={onClose} pending />);

    await user.click(screen.getByRole("button", { name: "เปิด" }));
    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("ignores Escape from a portaled nested overlay", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithQueryClient(<ModalHarness onClose={onClose} portalChild />);

    await user.click(screen.getByRole("button", { name: "เปิด" }));
    const popoverButton = screen.getByRole("button", {
      name: "ปุ่มใน Popover",
    });
    popoverButton.focus();
    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  describe("with unsaved input", () => {
    async function openAndEscape() {
      const user = userEvent.setup();
      const onClose = vi.fn();
      renderWithQueryClient(<ModalHarness dirty onClose={onClose} />);
      await user.click(screen.getByRole("button", { name: "เปิด" }));
      await user.click(screen.getByRole("textbox", { name: "หมายเหตุ" }));
      await user.keyboard("{Escape}");
      return { onClose, user };
    }

    it("asks before closing and returns to the same field", async () => {
      const { onClose, user } = await openAndEscape();

      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("ยังไม่ได้บันทึก");
      expect(screen.getByRole("button", { name: "กรอกต่อ" })).toHaveFocus();

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "หมายเหตุ" })).toHaveFocus();
      expect(onClose).not.toHaveBeenCalled();
    });

    it("closes once the user agrees to lose it", async () => {
      const { onClose, user } = await openAndEscape();

      await user.click(screen.getByRole("button", { name: "ปิดโดยไม่บันทึก" }));

      expect(onClose).toHaveBeenCalledOnce();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
