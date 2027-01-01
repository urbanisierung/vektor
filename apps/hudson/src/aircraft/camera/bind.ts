/** Keys and mouse of the views. The play session may replace this. */
import type { Views } from "./index";

/** Radians per pixel dragged. */
const DRAG = 0.005;
const GLANCES = { Digit1: "ahead", Digit2: "all", Digit3: "dials" } as const;

/**
 * V next view, 1 to 3 the glances in the cockpit, X photo and back (C, P, M and H are `play`'s); drag looks around, wheel zooms. In a photo: WASD or arrows fly, Shift and
 * Ctrl up and down, Q and E turn the horizon, Enter saves; a pad flies it by both sticks and the triggers. Call the result once per frame.
 */
export function bindCamera(
  camera: Views,
  canvas: HTMLElement,
  gamepad: () => Gamepad | null = () => null,
): (dt: number) => void {
  const keys = new Set<string>();
  let dragging = false;

  addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    if (e.code === "KeyV" && camera.view !== "photo") camera.next();
    else if (e.code in GLANCES && camera.view !== "photo") {
      camera.set("cockpit");
      camera.glance = GLANCES[e.code as keyof typeof GLANCES];
    } else if (e.code === "KeyX") {
      if (camera.view === "photo") camera.photo.stop();
      else camera.photo.start();
    } else if (e.code === "Enter" && camera.view === "photo") {
      void camera.photo.save().then((blob) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "hudson.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      });
    }
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => {
    keys.clear();
    dragging = false;
  });
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
  });
  const release = (): void => {
    dragging = false;
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointermove", (e) => {
    if (dragging) camera.look(e.movementX * DRAG, -e.movementY * DRAG);
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      camera.zoom(-Math.sign(e.deltaY));
    },
    { passive: false },
  );

  const axis = (more: string, less: string, also = "", alsoLess = ""): number =>
    Number(keys.has(more) || keys.has(also)) - Number(keys.has(less) || keys.has(alsoLess));

  const stick = (i: number): number => {
    const v = gamepad()?.axes[i] ?? 0;
    return Math.abs(v) < 0.12 ? 0 : v;
  };
  const trigger = (i: number): number => gamepad()?.buttons[i]?.value ?? 0;

  return (dt) => {
    if (dragging) camera.look(0, 0);
    if (camera.view !== "photo") return;
    camera.photo.move(
      axis("KeyD", "KeyA", "ArrowRight", "ArrowLeft") + stick(0),
      axis("ShiftLeft", "ControlLeft", "ShiftRight", "ControlRight") + trigger(7) - trigger(6),
      axis("KeyS", "KeyW", "ArrowDown", "ArrowUp") + stick(1),
      dt,
    );
    camera.look(stick(2) * 1.6 * dt, -stick(3) * 1.6 * dt);
    camera.photo.roll += axis("KeyE", "KeyQ") * 30 * dt;
  };
}
