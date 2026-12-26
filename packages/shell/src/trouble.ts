/**
 * What went wrong, on the screen and not only in the console: a phone has no console to look into. One refused shader
 * is enough for a black picture, and the browser says why only in such an error.
 */
import { isPhone } from "./phone";

const MOST = 6;
const LONG = 400;

export interface Trouble {
  /** Notes an error; the same one counts once. */
  add(message: string): void;
  readonly messages: readonly string[];
}

/** Safari sends the whole translated shader along: its first line and what the compiler says are enough. */
const brief = (message: string): string => {
  const lines = message.split("\n");
  const wrong = lines.filter((line, i) => i === 0 || line.includes("error:"));
  const text = wrong.length > 1 ? wrong.slice(0, 4).join("\n") : message;
  return text.length > LONG ? `${text.slice(0, LONG)}...` : text;
};

/** The text a player can send us: the errors, and which browser said them. */
export const report = (messages: readonly string[], agent: string): string =>
  [...messages.map(brief), agent].join("\n\n");

const BOX =
  "position:fixed;z-index:50;left:50%;translate:-50% 0;top:calc(0.75rem + env(safe-area-inset-top));" +
  "box-sizing:border-box;width:min(40rem,calc(100vw - 1.5rem - 2*env(safe-area-inset-left)));max-height:70vh;overflow:auto;" +
  "padding:0.9rem 1rem;border-radius:8px;background:#151a22;color:#eef3f8;font:0.9rem/1.45 system-ui,sans-serif";
const BUTTON =
  "min-height:44px;margin:0.6rem 0.6rem 0 0;padding:0 1rem;border:0;border-radius:6px;background:#33415a;color:#fff;font:inherit";

function button(label: string, act: () => void): HTMLButtonElement {
  const made = document.createElement("button");
  made.type = "button";
  made.textContent = label;
  made.style.cssText = BUTTON;
  made.addEventListener("click", act);
  return made;
}

function show(messages: readonly string[]): () => void {
  const box = document.createElement("div");
  box.role = "alert";
  box.style.cssText = BOX;
  const title = document.createElement("strong");
  title.textContent = "Something in this game does not work in your browser.";
  const text = document.createElement("pre");
  text.style.cssText =
    "margin:0.5rem 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font:0.75rem/1.4 ui-monospace,monospace;user-select:text;-webkit-user-select:text";
  const copy = button("Copy", () => {
    navigator.clipboard?.writeText(text.textContent ?? "").then(
      () => (copy.textContent = "Copied"),
      () => (copy.textContent = "Please take a screenshot"),
    );
  });
  box.append(
    title,
    text,
    copy,
    button("Close", () => box.remove()),
  );
  document.body.append(box);
  const write = (): void => void (text.textContent = report(messages, navigator.userAgent));
  write();
  return write;
}

/** Shown on phones at once; elsewhere only with `?errors`, the console has them there. */
export function createTrouble(
  visible = isPhone() || new URLSearchParams(location.search).has("errors"),
  open = show,
): Trouble {
  const messages: string[] = [];
  let write: (() => void) | undefined;
  return {
    messages,
    add(message) {
      if (messages.length >= MOST || messages.includes(message)) return;
      messages.push(message);
      if (!visible) return;
      if (write) write();
      else write = open(messages);
    },
  };
}
