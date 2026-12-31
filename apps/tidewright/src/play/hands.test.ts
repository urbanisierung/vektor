import type { Look } from "@vektor/shell";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { type Acts, createHands } from "./hands";

let caught: (locked: boolean) => void = () => {};
const look = { locked: false, unlock: vi.fn(), lock: vi.fn() };
vi.mock("@vektor/engine", () => ({ createDevices: () => ({ keys: new Set() }) }));
vi.mock("@vektor/shell", () => ({
  isPhone: () => false,
  createLook: (_: unknown, onChange: (locked: boolean) => void): Look => {
    caught = onChange;
    return look as unknown as Look;
  },
}));
afterEach(() => vi.unstubAllGlobals());

test("a pointer that the browser catches only when a book is open is let go again", () => {
  const thing = { append() {}, addEventListener() {} };
  vi.stubGlobal("document", { createElement: () => ({ ...thing }) });
  vi.stubGlobal("addEventListener", () => {});
  let playing = true;
  const pause = vi.fn();
  createHands(thing as unknown as HTMLElement, thing as unknown as HTMLElement, { playing: () => playing, pause } as unknown as Acts, () => 1); // prettier-ignore
  // The book opens before the answer comes.
  playing = false;
  caught(true);
  expect(look.unlock).toHaveBeenCalledOnce();
  // Its end is no reason for a break afterwards; losing it while playing is one.
  caught(false);
  playing = true;
  caught(true);
  expect(pause).not.toHaveBeenCalled();
  caught(false);
  expect(pause).toHaveBeenCalledOnce();
  expect(look.unlock).toHaveBeenCalledOnce();
});
