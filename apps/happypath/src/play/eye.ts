/** The camera: behind the hare, over the whole diagram, or slowly around something. Moving from one to the other it glides. */
import type { Camera } from "@vektor/engine";
import { turnTo } from "../hero/actor";

export interface Pose {
  x: number;
  y: number;
  z: number;
  /** Which way it looks: 0 towards +z, like everybody's yaw. */
  yaw: number;
  /** Radians downwards. */
  pitch: number;
  far: number;
  fov: number;
}
const LOW = 0.02;
const STEEP = 1.15;

export class Eye {
  /** Where the picture is now. */
  readonly now: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.3, far: 8, fov: 0.85 };
  /** Behind the hare. */
  readonly walk: Pose = { ...this.now };
  /** Over the diagram. */
  readonly map: Pose = { x: 0, y: 2, z: 0, yaw: Math.PI, pitch: 1.42, far: 90, fov: 0.5 };
  /** Around something: the Ministry, the end of a case. */
  readonly tour: Pose = { ...this.now, far: 16 };
  mode: "walk" | "map" | "tour" = "walk";
  /** Height of the ground, so that the camera stays above it. */
  floor: (x: number, z: number) => number = () => -99;
  private from: Pose = { ...this.now };
  private glide = 1;
  /** Seconds since somebody turned it by hand. */
  private alone = 9;
  private wish: number | null = null;

  private get goal(): Pose {
    return this[this.mode];
  }
  set(mode: Eye["mode"], fast = false): void {
    if (mode === this.mode && !fast) return;
    this.mode = mode;
    this.from = { ...this.now };
    this.glide = fast ? 1 : 0;
  }
  /** To the hare's new place without a flight, for time that goes back. */
  cut(): void {
    this.from = { ...this.now };
    this.glide = Math.min(this.glide, 0.25);
  }
  drag(dx: number, dy: number, height: number): void {
    const p = this.goal;
    if (this.mode === "map") {
      const k = (2 * p.far * Math.tan(p.fov / 2)) / height;
      p.x -= dx * k;
      p.z -= dy * k;
      return;
    }
    this.alone = 0;
    this.wish = null;
    p.yaw -= dx * 0.0052;
    p.pitch = Math.max(LOW, Math.min(STEEP, p.pitch + dy * 0.0042));
  }
  pinch(k: number): void {
    const p = this.goal;
    const [least, most] = this.mode === "map" ? [30, 420] : [4, 17];
    p.far = Math.max(least, Math.min(most, p.far / k));
  }
  /** Turns there by itself unless a hand turns it. */
  face(yaw: number): void {
    if (this.alone > 2.5) this.wish = yaw;
  }

  /** `heading`: where the hare runs to, or null when it stands. */
  update(dt: number, x: number, y: number, z: number, heading: number | null): void {
    const { walk, now, goal } = this;
    this.alone += dt;
    const near = 1 - Math.exp(-9 * dt);
    walk.x += (x - walk.x) * near;
    walk.z += (z - walk.z) * near;
    walk.y += (y - walk.y) * (1 - Math.exp(-5 * dt));
    if (heading !== null) {
      this.wish = null;
      if (this.alone > 1.1) {
        // Running towards the camera does not turn it around.
        const d = turnTo(walk.yaw, heading);
        walk.yaw += Math.sin(d) * (1 - Math.exp(-1.7 * dt)) * Math.min(1, (this.alone - 1.1) * 2);
        walk.pitch += (0.3 - walk.pitch) * (1 - Math.exp(-0.5 * dt));
      }
    } else if (this.wish !== null)
      walk.yaw += turnTo(walk.yaw, this.wish) * (1 - Math.exp(-2.2 * dt));
    this.glide = Math.min(1, this.glide + dt / 1.1);
    const g = this.glide;
    const k = g * g * (3 - 2 * g);
    const f = this.from;
    now.x = f.x + (goal.x - f.x) * k;
    now.y = f.y + (goal.y - f.y) * k;
    now.z = f.z + (goal.z - f.z) * k;
    now.yaw = f.yaw + turnTo(f.yaw, goal.yaw) * k;
    now.pitch = f.pitch + (goal.pitch - f.pitch) * k;
    now.far = f.far * (goal.far / f.far) ** k;
    now.fov = f.fov + (goal.fov - f.fov) * k;
  }

  apply(camera: Camera, aspect: number): void {
    const { x, y, z, yaw, pitch, fov } = this.now;
    // Upright phones see little to the sides: from further away.
    const far =
      this.now.far *
      (this.mode === "map" ? 1 : Math.max(1, Math.min(1.45, 1.15 / Math.sqrt(aspect))));
    const flat = Math.cos(pitch) * far;
    const [px, pz] = [x - Math.sin(yaw) * flat, z - Math.cos(yaw) * flat];
    const py = Math.max(y + Math.sin(pitch) * far, this.floor(px, pz) + 0.7);
    camera.position.set([px, py, pz]);
    camera.target.set([x, y, z]);
    camera.fov = fov;
    camera.near = far > 40 ? 1 : 0.15;
    camera.roll = 0;
  }
  /** How much of it is the view from above. */
  get above(): number {
    return Math.max(0, Math.min(1, (this.now.pitch - 0.7) / 0.6));
  }
}
