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
    // The shell asks an upright phone to be turned. Its button must stay in reach of a finger,
    // which it is not behind a modal dialog.
    const stand = (): void => {
      const asking = document.querySelector("body > .turn") !== null;
      if (asking && dialog.open) dialog.close();
      else if (!asking && !dialog.open) dialog.showModal();
    };
    const watch = new MutationObserver(stand);
    watch.observe(document.body, { childList: true });
    stand();
    return () => {
      watch.disconnect();
      dialog.close();
    };
  }, []);
  // Another page of the menu takes the button that was pressed away, and the focus would be left outside,
  // where Escape reaches nothing.
  useEffect(() => {
    const dialog = box.current!;
    if (!dialog.open || dialog.contains(document.activeElement)) return;
    dialog.querySelector<HTMLElement>("button:not(:disabled), input, select")?.focus();
  });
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
