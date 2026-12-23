/** Keys and mouse of the views. The play session may replace this. */
import type { Views } from "./index";

/** Radians per pixel dragged. */
const DRAG = 0.005;

/**
 * C next view, V cockpit and back, P photo; drag looks around, wheel zooms. In a photo: WASD or arrows fly, Shift and
 * Ctrl up and down, Q and E turn the horizon, Enter saves. Call the result once per frame.
 */
export function bindCamera(camera: Views, canvas: HTMLElement): (dt: number) => void {
  const keys = new Set<string>();
  let dragging = false;
  let before: Views["view"] = "behind";

  addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    if (e.code === "KeyC") camera.next();
    else if (e.code === "KeyV") {
      if (camera.view === "cockpit") camera.set(before);
      else {
        before = camera.view === "photo" ? "behind" : camera.view;
        camera.set("cockpit");
      }
    } else if (e.code === "KeyP") {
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

  return (dt) => {
    if (dragging) camera.look(0, 0);
    if (camera.view !== "photo") return;
    camera.photo.move(
      axis("KeyD", "KeyA", "ArrowRight", "ArrowLeft"),
      axis("ShiftLeft", "ControlLeft", "ShiftRight", "ControlRight"),
      axis("KeyS", "KeyW", "ArrowDown", "ArrowUp"),
      dt,
    );
    camera.photo.roll += axis("KeyE", "KeyQ") * 30 * dt;
  };
}
