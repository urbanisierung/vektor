/** Raw device state. The game maps it to actions. Owner: ws/game. */
export interface Devices {
  /** `KeyboardEvent.code` of every key that is down. */
  readonly keys: ReadonlySet<string>;
  /** The first connected gamepad, polled now. */
  gamepad(): Gamepad | null;
  destroy(): void;
}

export function createDevices(target: Window = window): Devices {
  const keys = new Set<string>();
  const abort = new AbortController();
  const { signal } = abort;
  target.addEventListener("keydown", (e) => keys.add(e.code), { signal });
  target.addEventListener("keyup", (e) => keys.delete(e.code), { signal });
  // A key released while the window is in the background sends no keyup.
  target.addEventListener("blur", () => keys.clear(), { signal });
  return {
    keys,
    gamepad: () => navigator.getGamepads().find((p) => p !== null) ?? null,
    destroy: () => abort.abort(),
  };
}
