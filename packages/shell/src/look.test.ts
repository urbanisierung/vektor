import { afterEach, expect, test, vi } from "vite-plus/test";
import { createLook } from "./look";

afterEach(() => void vi.unstubAllGlobals());

test("without pointer lock, as on an iPhone, lock and unlock do nothing", () => {
  vi.stubGlobal("document", Object.assign(new EventTarget(), { pointerLockElement: undefined }));
  const look = createLook(new EventTarget() as unknown as HTMLElement);
  expect(() => look.lock()).not.toThrow();
  expect(() => look.unlock()).not.toThrow();
});
