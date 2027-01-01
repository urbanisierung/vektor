/** The photo mode's own row: hour, sky, zoom and tilt, to save the picture and to go back. The flight keeps its hour and sky. */
import type { Views } from "../aircraft/camera";
import { HERE } from "../places";
import { settle, SKIES, type SkyKind, turnTo, type Weather } from "../weather";
import { clock, el, select, SKY_NAMES, slider, button } from "./forms";
import { touch } from "./touch";
import "./photo-panel.css";

export interface PhotoHost {
  views: Views;
  weather: Weather;
  /** Presses a key of the page, by its code. */
  press(code: string): void;
}

export function createPhotoPanel(root: HTMLElement, { views, weather, press }: PhotoHost) {
  const box = el("div", { className: "hd-photo", hidden: true });
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "Photo mode");
  root.append(box);
  /** What the flight goes on with. */
  const before = { hour: 0, sky: "clear" as SkyKind };
  // An arrow key flies the camera again as soon as a slider is let go.
  box.addEventListener("pointerup", () => (document.activeElement as HTMLElement | null)?.blur());

  const draw = (): void => {
    const { photo } = views;
    box.replaceChildren(
      slider(`Time in ${HERE.name}`, weather.hour, 0, 23.75, 0.25, clock, (v) => {
        weather.hour = v;
        settle(weather);
      }),
      select(
        "Sky",
        weather.sky,
        (Object.keys(SKIES) as SkyKind[]).map((sky) => [sky, SKY_NAMES[sky]] as const),
        (sky) => {
          turnTo(weather, sky);
          settle(weather);
        },
      ),
      slider(
        "Zoom",
        90 / photo.fov,
        1,
        8,
        0.05,
        (v) => `${v.toFixed(1)} ×`,
        (v) => (photo.fov = 90 / v),
      ),
      slider(
        "Tilt",
        photo.roll,
        -45,
        45,
        1,
        (v) => `${Math.round(v)}°`,
        (v) => (photo.roll = v),
      ),
      el(
        "footer",
        {},
        el(
          "span",
          {},
          touch.active
            ? "Drag to look around."
            : "WASD: move. Shift and Ctrl: up and down. Drag: look.",
        ),
        button("Save picture", () => press("Enter")),
        button("Back to the flight", () => press("KeyX")),
      ),
    );
  };

  return {
    /** Once per frame. */
    update(): void {
      const on = views.view === "photo";
      if (on !== box.hidden) return;
      box.hidden = !on;
      root.classList.toggle("photo", on);
      if (on) {
        before.hour = weather.hour;
        before.sky = weather.sky;
        draw();
      } else if (before.hour !== weather.hour || before.sky !== weather.sky) {
        weather.hour = before.hour;
        turnTo(weather, before.sky);
        settle(weather);
      }
    },
  };
}
