/**
 * Photo mode: only the picture, with lens, hour and a tilted lens that makes the town a model of itself. P opens and closes it;
 * a bar has all of it for
 * fingers, too. While it is open [ and ] change the lens, comma and full stop the hour, T tilts.
 */
import type { Setup } from "../game";
import type { CityCamera } from "./camera";
import type { Sky } from "./sky";

export interface Photo {
  open: boolean;
  /** Degrees from top to bottom, 12..75. */
  degrees: number;
  /** 0..24, null as the game has it. */
  hour: number | null;
  /** 0..1 */
  tilt: number;
  /** Once a frame: what the camera looks at stays sharp while it moves. */
  update(): void;
  /** Keeps the picture; the display sets it. */
  save(): void;
}

const between = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export function createPhoto({ engine }: Setup, camera: CityCamera, sky: Sky): Photo {
  const { lens } = engine;
  const state = { open: false, degrees: 42, hour: null as number | null, tilt: 0 };
  const apply = (): void => {
    document.documentElement.toggleAttribute("data-photo", state.open);
    camera.lens(state.open ? state.degrees : null);
    sky.hold(state.open ? state.hour : null);
    bar.hidden = !state.open;
    lensAt.value = String(state.degrees);
    hourAt.value = String(state.hour ?? sky.hour);
    tiltAt.value = String(state.tilt);
    focus();
  };
  const focus = (): void => {
    lens.focus = camera.distance;
    // So wide for its distance as the lens of a camera over a model would be.
    lens.aperture = state.open ? state.tilt * camera.distance * 0.06 : 0;
  };
  const bar = document.createElement("div");
  bar.id = "photo";
  bar.hidden = true;
  const slider = (name: string, max: number, min: number, set: (v: number) => void) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    Object.assign(input, { type: "range", min, max, step: "any" });
    input.addEventListener("input", () => set(Number(input.value)));
    label.append(name, input);
    bar.append(label);
    return input;
  };
  const button = (name: string, act: () => void): void => {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = name;
    node.addEventListener("click", act);
    bar.append(node);
  };
  const lensAt = slider("Lens", 75, 12, (v) => (photo.degrees = v));
  const hourAt = slider("Hour", 23.9, 0, (v) => (photo.hour = v));
  const tiltAt = slider("Miniature", 1, 0, (v) => (photo.tilt = v));
  button("Save picture", () => photo.save());
  button("Done", () => (photo.open = false));
  document.body.append(bar);
  const photo: Photo = {
    save() {},
    update() {
      if (state.open) focus();
    },
    get open() {
      return state.open;
    },
    set open(open) {
      state.open = open;
      apply();
    },
    get degrees() {
      return state.degrees;
    },
    set degrees(degrees) {
      state.degrees = between(degrees, 12, 75);
      apply();
    },
    get hour() {
      return state.hour;
    },
    set hour(hour) {
      state.hour = hour === null ? null : (hour + 24) % 24;
      apply();
    },
    get tilt() {
      return state.tilt;
    },
    set tilt(tilt) {
      state.tilt = between(tilt, 0, 1);
      apply();
    },
  };
  addEventListener(
    "keydown",
    (e) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof HTMLInputElement && e.target.type !== "range")
      )
        return;
      if (e.code === "KeyP" && !document.querySelector("dialog[open]")) photo.open = !photo.open;
      if (!photo.open) return;
      if (e.code === "Escape") photo.open = false;
      else if (e.code === "BracketLeft") photo.degrees /= 1.12;
      else if (e.code === "BracketRight") photo.degrees *= 1.12;
      else if (e.code === "Comma") photo.hour = (photo.hour ?? sky.hour) - 0.5;
      else if (e.code === "Period") photo.hour = (photo.hour ?? sky.hour) + 0.5;
      else if (e.code === "KeyT") photo.tilt = photo.tilt > 0 ? 0 : 0.6;
      else return;
      // These keys mean something else to the tools.
      e.stopImmediatePropagation();
    },
    { capture: true },
  );
  return photo;
}
