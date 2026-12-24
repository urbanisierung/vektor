/** Phones and tablets: the main pointer is a finger and nothing hovers. */
export function isPhone(win: Partial<Pick<Window, "matchMedia">> = globalThis): boolean {
  return win.matchMedia?.("(pointer: coarse) and (hover: none)").matches ?? false;
}
