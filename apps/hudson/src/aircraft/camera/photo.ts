/** Time stands still and the camera flies free. Also saves the picture, with its credit. */
import { aim, clamp, DEG, direction, ease, floorAt } from "./aim";
import type { Seeing } from "./seeing";

export const CREDIT = "© OpenStreetMap contributors, Overture Maps Foundation";
/** How far from the aircraft, metres, and how fast. */
const LEASH = 400;
const SPEED = 30;

export interface Photo {
  start(): void;
  stop(): void;
  /** -1..1 to the right, up and back as the camera looks, for `dt` seconds. */
  move(x: number, y: number, z: number, dt: number): void;
  /** Degrees, 8..90. */
  fov: number;
  /** Degrees, the horizon turns. */
  roll: number;
  /** Metres. Depth of field is not in the engine yet: stored for it. */
  focus: number;
  /** The next picture drawn, as a PNG with the credit. */
  save(): Promise<Blob>;
}

/** The canvas as it has just been drawn: only good in the same task as the render. */
function capture(): Promise<Blob> {
  const view = document.getElementById("view") as HTMLCanvasElement;
  const { width, height } = view;
  const out = new OffscreenCanvas(width, height);
  const g = out.getContext("2d")!;
  g.drawImage(view, 0, 0);
  const size = Math.max(10, Math.round(Math.min(height / 55, width / 60)));
  g.fillStyle = "rgba(0, 0, 0, 0.45)";
  g.fillRect(0, height - size * 2, width, size * 2);
  g.fillStyle = "#fff";
  g.font = `${size}px system-ui, sans-serif`;
  g.textBaseline = "middle";
  g.fillText("Hudson", size, height - size);
  g.textAlign = "right";
  g.fillText(CREDIT, width - size, height - size);
  return out.convertToBlob({ type: "image/png" });
}

export function createPhoto(seeing: Seeing, onStart: () => void, onStop: () => void) {
  const { camera, craft, city } = seeing;
  const eye = new Float64Array(3);
  const speed = new Float64Array(3);
  const forward = new Float64Array(3);
  let yaw = 0;
  let pitch = 0;
  let active = false;
  let fov = 50;
  let waiting: { done(blob: Blob): void; failed(error: unknown): void }[] = [];

  const shoot = (): void => {
    const all = waiting;
    waiting = [];
    if (all.length === 0) return;
    capture().then(
      (blob) => all.forEach((w) => w.done(blob)),
      (error: unknown) => all.forEach((w) => w.failed(error)),
    );
  };

  /** Within the leash, out of houses and water. */
  const fly = (dt: number): void => {
    const x = eye[0]! + speed[0]! * dt;
    const z = eye[2]! + speed[2]! * dt;
    let y = eye[1]! + speed[1]! * dt;
    // A wall ahead stops; a low step is climbed.
    if (floorAt(city, x, z) <= Math.max(y, eye[1]!) + 2) {
      eye[0] = x;
      eye[2] = z;
    }
    const { position } = craft;
    const dx = eye[0]! - position[0]!;
    const dz = eye[2]! - position[2]!;
    y = clamp(y, position[1]! - LEASH, position[1]! + LEASH);
    const far = Math.hypot(dx, y - position[1]!, dz);
    const keep = far > LEASH ? LEASH / far : 1;
    eye[0] = position[0]! + dx * keep;
    eye[1] = position[1]! + (y - position[1]!) * keep;
    eye[2] = position[2]! + dz * keep;
    eye[1] = Math.max(eye[1], floorAt(city, eye[0], eye[2]));
  };

  const photo: Photo = {
    start() {
      if (active) return;
      onStart();
      active = true;
      // From where the camera is now.
      const { position, target } = camera;
      for (let c = 0; c < 3; c++) {
        eye[c] = position[c]!;
        forward[c] = target[c]! - position[c]!;
      }
      speed.fill(0);
      yaw = Math.atan2(forward[0]!, -forward[2]!);
      pitch = Math.atan2(forward[1]!, Math.hypot(forward[0]!, forward[2]!));
      photo.fov = camera.fov / DEG;
      photo.roll = camera.roll / DEG;
      photo.focus = Math.hypot(
        craft.position[0]! - eye[0]!,
        craft.position[1]! - eye[1]!,
        craft.position[2]! - eye[2]!,
      );
    },
    stop() {
      if (!active) return;
      active = false;
      onStop();
    },
    move(x, y, z, dt) {
      if (!active || dt <= 0) return;
      const follow = ease(4, dt);
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      // Forwards goes where one looks, up is the world's.
      const level = Math.cos(pitch);
      speed[0]! += ((x * cos - z * sin * level) * SPEED - speed[0]!) * follow;
      speed[1]! += ((y - z * Math.sin(pitch)) * SPEED - speed[1]!) * follow;
      speed[2]! += ((x * sin + z * cos * level) * SPEED - speed[2]!) * follow;
      fly(dt);
    },
    get fov() {
      return fov;
    },
    set fov(value) {
      fov = clamp(value, 8, 90);
    },
    roll: 0,
    focus: 100,
    save() {
      return new Promise<Blob>((done, failed) => waiting.push({ done, failed }));
    },
  };

  return {
    photo,
    get active(): boolean {
      return active;
    },
    /** Once per frame, before the render. */
    update(): void {
      // A microtask runs after this frame's synchronous `engine.render`, while the canvas still holds it.
      if (waiting.length > 0) queueMicrotask(shoot);
      if (!active) return;
      // `seeing.yaw` and `.pitch` are what the mouse has added since the last frame.
      yaw += seeing.yaw;
      pitch = clamp(pitch + seeing.pitch, -88 * DEG, 88 * DEG);
      seeing.yaw = seeing.pitch = 0;
      direction(forward, yaw, pitch);
      camera.fov = fov * DEG;
      camera.near = 0.3;
      aim(camera, eye, forward, photo.roll * DEG);
    },
  };
}
