/**
 * The views. `behind` (default), `cockpit`, `wing`, `flyby`, `tower` in that order, and `photo` apart from them.
 * `?view=wing` starts in one; `?cam=x,y,z&look=x,y,z` stands still in the aircraft's axes, for stills.
 */
import type { Camera } from "@vektor/engine";
import { type Craft, toWorld } from "../craft";
import type { World } from "../index";
import { clamp, DEG, ease } from "./aim";
import { createBehind } from "./behind";
import { createCockpit } from "./cockpit";
import { createPhoto, type Photo } from "./photo";
import type { Glance, Seeing, Viewpoint } from "./seeing";
import { createFlyby, createTower } from "./standing";
import { createWing } from "./wing";

export { bindCamera } from "./bind";

export const VIEW_NAMES = ["behind", "cockpit", "wing", "flyby", "tower"] as const;
export type ViewName = (typeof VIEW_NAMES)[number] | "photo";

/** Seconds without looking around after which the head comes back. */
const IDLE = 4;

export interface Views {
  readonly view: ViewName;
  /** Time stands still: the photo mode is on. */
  readonly frozen: boolean;
  next(): void;
  set(name: ViewName): void;
  /** Radians to the right and up. `look(0, 0)` while a button is held keeps the head from coming back. */
  look(dyaw: number, dpitch: number): void;
  /** Steps of the wheel, above 0 is closer. */
  zoom(steps: number): void;
  recentre(): void;
  /** Where the pilot looks in the cockpit. */
  glance: Glance;
  /** Width of the picture by its height. */
  aspect: number;
  /** No shake, lean, breathing or tilt. */
  reducedMotion: boolean;
  readonly photo: Photo;
  update(dt: number): void;
}

/** Stands still in the aircraft's axes; `&inside=1`: that is the cockpit. */
function createFixed(camera: Camera, craft: Craft, params: URLSearchParams) {
  const eye = params.get("cam")!.split(",").map(Number) as [number, number, number];
  const look = (params.get("look") ?? "0,0,0").split(",").map(Number) as [number, number, number];
  const inside = params.has("inside");
  const at = new Float64Array(3);
  camera.fov = (Number(params.get("fov") ?? 45) * Math.PI) / 180;
  camera.near = inside ? 0.05 : 0.2;
  const far = look.map((v, c) => eye[c]! + (v - eye[c]!) * 500) as [number, number, number];
  return (): void => {
    craft.view.inside = inside;
    craft.view.eye.set(eye);
    toWorld(at, craft, ...eye);
    camera.position.set(at);
    toWorld(at, craft, ...far);
    camera.target.set(at);
    camera.roll = -craft.bank;
  };
}

export function createCamera(
  { engine: { camera }, city, params, session }: World,
  craft: Craft,
): Views {
  const fixed = params.has("cam") ? createFixed(camera, craft, params) : null;
  const seeing: Seeing = {
    camera,
    craft,
    city,
    reducedMotion: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    yaw: 0,
    pitch: 0,
    zoom: 1,
    aspect: 16 / 9,
    glance: "all",
  };
  const viewpoints: readonly Viewpoint[] = [
    createBehind(seeing),
    createCockpit(seeing),
    createWing(seeing),
    createFlyby(seeing),
    createTower(seeing),
  ];
  const last = new Float64Array(3);
  let current = 0;
  let cut = true;
  let idle = 0;
  let wasPaused = false;

  const fresh = (): void => {
    seeing.yaw = seeing.pitch = 0;
    seeing.zoom = 1;
    cut = true;
  };
  const show = (index: number): void => {
    if (index === current) return;
    current = index;
    fresh();
  };

  const still = createPhoto(
    seeing,
    () => {
      // From inside the cabin the free camera would start in the seat: start behind instead.
      if (current === 1) {
        craft.view.inside = false;
        viewpoints[0]!.update(0, true);
      }
      wasPaused = session?.paused ?? false;
      if (session) session.paused = true;
      seeing.yaw = seeing.pitch = 0;
    },
    () => {
      if (session) session.paused = wasPaused;
      fresh();
    },
  );

  const views: Views = {
    get view(): ViewName {
      return still.active ? "photo" : VIEW_NAMES[current]!;
    },
    get frozen() {
      return still.active;
    },
    next() {
      if (still.active) return still.photo.stop();
      show((current + 1) % VIEW_NAMES.length);
    },
    set(name) {
      if (name === "photo") return still.photo.start();
      const index = VIEW_NAMES.indexOf(name);
      if (index < 0) return;
      still.photo.stop();
      show(index);
    },
    look(dyaw, dpitch) {
      idle = 0;
      const free = still.active;
      const most = VIEW_NAMES[current] === "cockpit" ? 150 * DEG : Math.PI;
      seeing.yaw = free ? seeing.yaw + dyaw : clamp(seeing.yaw + dyaw, -most, most);
      seeing.pitch = free
        ? seeing.pitch + dpitch
        : clamp(seeing.pitch + dpitch, -60 * DEG, 75 * DEG);
    },
    zoom(steps) {
      if (still.active) still.photo.fov *= 0.9 ** steps;
      else seeing.zoom = clamp(seeing.zoom * 1.1 ** steps, 0.5, 2);
    },
    recentre() {
      idle = IDLE;
    },
    get glance() {
      return seeing.glance;
    },
    set glance(value) {
      seeing.glance = value;
      seeing.yaw = seeing.pitch = 0;
      seeing.zoom = 1;
    },
    get aspect() {
      return seeing.aspect;
    },
    set aspect(value) {
      seeing.aspect = value;
    },
    get reducedMotion() {
      return seeing.reducedMotion;
    },
    set reducedMotion(value) {
      seeing.reducedMotion = value;
    },
    photo: still.photo,
    update(dt) {
      if (fixed) {
        fixed();
        still.update();
        return;
      }
      const { position } = craft;
      if (!still.active) {
        // Put elsewhere (a new start): nothing swings across the city.
        if (Math.hypot(position[0]! - last[0]!, position[2]! - last[2]!) > 150) cut = true;
        idle += dt;
        if (idle >= IDLE) {
          const back = 1 - ease(2.5, dt);
          seeing.yaw *= back;
          seeing.pitch *= back;
        }
        craft.view.inside = false;
        viewpoints[current]!.update(dt, cut);
        cut = false;
      } else craft.view.inside = false;
      last.set(position);
      still.update();
    },
  };
  const wanted = params.get("view") as ViewName | null;
  if (wanted && wanted !== "photo") views.set(wanted);
  return views;
}
