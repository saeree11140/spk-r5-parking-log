import { X } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { Button } from "./button";

interface ModalDialogProps {
  children: ReactNode;
  /** Unsaved input: Escape, the backdrop and × ask before throwing it away. */
  dirty?: boolean;
  footer?: ReactNode;
  initialFocus?: string;
  onClose: () => void;
  pending?: boolean;
  returnFocusRef?: RefObject<HTMLElement | null>;
  title: string;
}

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[href]",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function Modal({
  open,
  ...dialog
}: ModalDialogProps & { open: boolean }) {
  return open ? <ModalDialog {...dialog} /> : null;
}

function ModalDialog({
  children,
  dirty = false,
  footer,
  initialFocus,
  onClose,
  pending = false,
  returnFocusRef,
  title,
}: ModalDialogProps) {
  const titleId = useId();
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusBeforeAskingRef = useRef<Element | null>(null);
  const [closeRequested, setCloseRequested] = useState(false);
  const askingToDiscard = closeRequested && dirty;

  function requestClose() {
    if (pending || askingToDiscard) return;
    if (!dirty) {
      onClose();
      return;
    }
    focusBeforeAskingRef.current = document.activeElement;
    setCloseRequested(true);
  }

  function keepEditing() {
    setCloseRequested(false);
    if (focusBeforeAskingRef.current instanceof HTMLElement) {
      focusBeforeAskingRef.current.focus();
    }
  }

  // Callers pass a new `onClose` on every render. Reading it through an
  // effect event keeps it out of the effect below, which would otherwise run
  // again and pull focus back to `initialFocus` while the user is typing.
  const handleEscape = useEffectEvent(() => {
    if (askingToDiscard) keepEditing();
    else requestClose();
  });

  useEffect(() => {
    const panel = panelRef.current;
    const returnFocusElement =
      returnFocusRef?.current ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    const preferred = initialFocus
      ? panel?.querySelector<HTMLElement>(initialFocus)
      : null;
    const firstFocusable =
      preferred ??
      panel?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ??
      panel;
    firstFocusable?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (!panel || !(event.target instanceof Node)) return;
      // Focus falls back to <body> when the focused control is removed or
      // disabled; the dialog still owns the keyboard then.
      const focusLost = event.target === document.body;
      if (!focusLost && !panel.contains(event.target)) return;

      if (event.key === "Escape") {
        handleEscape();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && (focusLost || document.activeElement === first)) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (focusLost || document.activeElement === last)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      returnFocusElement?.focus();
    };
  }, [initialFocus, returnFocusRef]);

  // A phone's keyboard covers the page without resizing it. Fit the dialog
  // into what is still visible so its buttons stay above the keyboard.
  useEffect(() => {
    const viewport = window.visualViewport;
    const backdrop = backdropRef.current;
    if (!viewport || !backdrop) return;
    const { style } = backdrop;

    function fit() {
      // Pinch zoom also shrinks the visual viewport; leave the layout alone.
      const zoomed = viewport!.scale > 1.01;
      const top = zoomed ? 0 : viewport!.offsetTop;
      const covered = zoomed
        ? 0
        : document.documentElement.clientHeight - top - viewport!.height;
      style.top = `${top}px`;
      style.bottom = `${Math.max(0, covered)}px`;
    }

    function handleResize() {
      fit();
      if (panelRef.current?.contains(document.activeElement)) {
        document.activeElement?.scrollIntoView({ block: "nearest" });
      }
    }

    fit();
    viewport.addEventListener("resize", handleResize);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", handleResize);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);

  function handleBackdropMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    // Keeps focus in the dialog when it stays open.
    event.preventDefault();
    requestClose();
  }

  return (
    <div
      ref={backdropRef}
      className="modal-backdrop"
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        ref={panelRef}
        aria-labelledby={titleId}
        aria-modal="true"
        className="modal-panel"
        role="dialog"
        tabIndex={-1}
      >
        <header className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <Button
            aria-label="ปิด"
            disabled={pending}
            icon={X}
            onClick={requestClose}
            variant="ghost"
          />
        </header>
        <div className="modal-content">{children}</div>
        {askingToDiscard ? (
          <footer className="modal-footer modal-footer--discard" key="discard">
            <p role="alert">
              ยังไม่ได้บันทึก ถ้าปิดตอนนี้ข้อมูลที่กรอกไว้จะหาย
            </p>
            <Button autoFocus onClick={keepEditing}>
              กรอกต่อ
            </Button>
            <Button onClick={onClose} variant="danger">
              ปิดโดยไม่บันทึก
            </Button>
          </footer>
        ) : footer ? (
          <footer className="modal-footer" key="actions">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
