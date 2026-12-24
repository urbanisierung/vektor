/**
 * Photo mode: only the picture, with lens, hour and a tilted lens that makes the town a model of itself. P opens and closes it;
 * while it is open [ and ] change the lens, comma and full stop the hour, T tilts.
 */
import type { Setup } from "../game";
import type { CityCamera } from "./camera";
import type { Sky } from "./sky";

/** What engines with a lens have (docs/plan/football). */
interface Lens {
  focus: number;
  aperture: number;
}

export interface Photo {
  open: boolean;
  /** Degrees from top to bottom, 12..75. */
  degrees: number;
  /** 0..24, null as the game has it. */
  hour: number | null;
  /** 0..1. Does nothing in an engine without `lens`. */
  tilt: number;
}

const between = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export function createPhoto({ engine }: Setup, camera: CityCamera, sky: Sky): Photo {
  const lens = (engine as { lens?: Lens }).lens;
  const state = { open: false, degrees: 42, hour: null as number | null, tilt: 0 };
  const apply = (): void => {
    document.documentElement.toggleAttribute("data-photo", state.open);
    camera.lens(state.open ? state.degrees : null);
    sky.hold(state.open ? state.hour : null);
    if (!lens) return;
    lens.focus = camera.distance;
    // So wide for its distance as the lens of a camera over a model would be.
    lens.aperture = state.open ? state.tilt * camera.distance * 0.06 : 0;
  };
  const photo: Photo = {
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
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      if (e.code === "KeyP") photo.open = !photo.open;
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
