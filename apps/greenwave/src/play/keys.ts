/** `KeyboardEvent.code`s of everything one can press on the road. */
export const KEYS = {
  go: ["ArrowUp", "KeyW"],
  brake: ["ArrowDown", "KeyS"],
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  boost: ["ShiftLeft", "ShiftRight"],
  drift: ["Space"],
  reset: ["KeyR"],
  camera: ["KeyC"],
  back: ["KeyB"],
  pause: ["KeyP", "Escape"],
} as const satisfies Record<string, readonly string[]>;
