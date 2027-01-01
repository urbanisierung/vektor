/** What the gamepad does beside flying: view and photo mode in the air, and every button and slider of an open dialog. */
export interface PadHost {
  /** A dialog is open: the menu, a card. */
  open(): boolean;
  /** The photo mode, in which the instructor is silent. */
  photo?(): boolean;
  /** Presses a key of the page, by its code. */
  press(code: string): void;
}
/** Buttons of the standard layout. */
const [A, B, X, LEFT, RIGHT, VIEW, UP, DOWN, WEST, EAST] = [0, 1, 2, 4, 5, 8, 12, 13, 14, 15];
const READ = [A, B, X, LEFT, RIGHT, VIEW, UP, DOWN, WEST, EAST] as const;
/** Seconds until a direction that is held repeats, and between two repeats. */
const WAIT = 0.4;
const AGAIN = 0.11;

/** The next of `count` tabs. */
const step = (nav: Element, by: 1 | -1): void => {
  const tabs = [...nav.querySelectorAll<HTMLElement>('[role="tab"]')];
  const at = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
  const next = tabs[(at + by + tabs.length) % tabs.length];
  next?.click();
  next?.focus();
};

/** Presses a key on whatever has the focus, or does what the key would do there. */
const key = (name: string, back = false): void => {
  const target = document.activeElement ?? document.body;
  // A slider moves only by a real key.
  if (target instanceof HTMLInputElement && target.type === "range" && name.startsWith("Arrow")) {
    if (name === "ArrowRight") target.stepUp();
    else target.stepDown();
    target.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (target instanceof HTMLSelectElement && (name === "ArrowLeft" || name === "ArrowRight")) {
    const next = target.selectedIndex + (name === "ArrowRight" ? 1 : -1);
    if (next < 0 || next >= target.options.length) return;
    target.selectedIndex = next;
    target.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, shiftKey: back, bubbles: true, cancelable: true }),
  );
};

export function createPad(gamepad: () => Gamepad | null, { open, photo, press }: PadHost) {
  let was = 0;
  let held = 0;
  const act = (button: number): void => {
    if (!open() && photo?.()) {
      if (button === A) press("Enter");
      else if (button === B || button === VIEW) press("KeyX");
      return;
    }
    if (!open()) {
      if (button === X) press("KeyV");
      else if (button === VIEW) press("KeyX");
      // The instructor: ask, take the controls, show me, go on. `PAD_KEYS` in `school/words.ts` says so on its card.
      else if (button === UP) press("KeyG");
      else if (button === DOWN) press("KeyJ");
      else if (button === WEST) press("KeyT");
      else if (button === EAST) press("Enter");
      return;
    }
    const target = document.activeElement;
    if (button === UP) key("Tab", true);
    else if (button === DOWN) key("Tab");
    else if (button === WEST) key("ArrowLeft");
    else if (button === EAST) key("ArrowRight");
    else if (button === A && target instanceof HTMLElement) target.click();
    else if (button === B) key("Escape");
    else if (button === LEFT || button === RIGHT) {
      const nav = document.querySelector('.hd-menu:not([hidden]) [role="tablist"]');
      if (nav) step(nav, button === RIGHT ? 1 : -1);
    }
  };
  return {
    /** Once per frame, also while the flight rests. */
    update(dt: number): void {
      const buttons = gamepad()?.buttons;
      if (!buttons) return;
      let now = 0;
      for (let i = 0; i < READ.length; i++) if (buttons[READ[i]!]?.pressed) now |= 1 << READ[i]!;
      const fresh = now & ~was;
      const directions = now & ((1 << UP) | (1 << DOWN) | (1 << WEST) | (1 << EAST));
      held = directions && now === was ? held + dt : 0;
      let hit = fresh;
      if (held > WAIT) {
        held -= AGAIN;
        if (open()) hit |= directions;
      }
      was = now;
      if (hit) for (let i = 0; i < READ.length; i++) if (hit & (1 << READ[i]!)) act(READ[i]!);
    },
  };
}
