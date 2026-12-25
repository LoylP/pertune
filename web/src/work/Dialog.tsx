import { type ReactNode, useEffect, useRef } from "react";

import { useWork } from "./state";
import { Toast } from "./Toast";

type Props = {
  label: string;
  close: () => void;
  className?: string;
  /** What Escape does, when that is not closing. */
  escape?: () => void;
  /** Quick capture opens above any other window. */
  top?: boolean;
  children: ReactNode;
};

/** A window on top of the page. Messages show inside it, because nothing behind it can be used. */
export function Dialog({ label, close, className, escape, top, children }: Props) {
  const { capture } = useWork();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    // jsdom has no showModal.
    if (element && !element.open) element.showModal?.();
    return () => element?.close?.();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        (escape ?? close)();
      }}
      onPointerDown={(event) => {
        // The backdrop belongs to the dialog itself.
        const box = event.currentTarget.getBoundingClientRect();
        const inside =
          event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (event.target === event.currentTarget && !inside) close();
      }}
    >
      {children}
      {(top || !capture.on) && <Toast />}
    </dialog>
  );
}
