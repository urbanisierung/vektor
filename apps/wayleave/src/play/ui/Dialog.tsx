/** A modal dialog: the browser keeps the keyboard inside, and gives the focus back when it closes. */
import { type ReactNode, useEffect, useRef } from "react";

export function Dialog(props: {
  label: string;
  className: string;
  /** Escape. */
  onBack: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={box}
      className={props.className}
      aria-label={props.label}
      onCancel={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        // The keys are the dialog's: none of them moves the camera behind it.
        e.stopPropagation();
        if (e.key !== "Escape") return;
        e.preventDefault();
        props.onBack();
      }}
    >
      {props.children}
    </dialog>
  );
}
