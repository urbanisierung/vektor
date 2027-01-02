/** Where the picture is taken from. */
import type { Engine } from "@vektor/engine";
import type { IslandSim } from "../core/sim";
import { yOf } from "../core/grid";
import { EYES } from "../core/world";
import type { Sea } from "../look/sea";

export class Eye {
  private y = 0;
  private known = false;
  private pace = 0;
  private shaken = 0;
  private tilt = 0;
  /** 0..1, how fast one goes on foot. */
  moving = 0;
  /** Radians from top to bottom. */
  fov = 1.18;
  /** Under water. */
  below = false;
  constructor(
    private readonly engine: Engine,
    private readonly sim: IslandSim,
  ) {}
  shake(by: number): void {
    this.shaken = Math.max(this.shaken, by);
  }
  cut(): void {
    this.known = false;
    this.engine.lens.cut = true;
  }
  update(dt: number, time: number, sea: Sea, yaw: number, pitch: number): void {
    const { sim, engine } = this;
    const { camera } = engine;
    const w = sim.world!;
    const { last, alpha } = sim;
    let [x, y, z] = [w.x, w.y, w.z];
    if (Math.hypot(last[0]! - x, last[2]! - z) < 1) {
      x = last[0]! + (x - last[0]!) * alpha;
      y = last[1]! + (y - last[1]!) * alpha;
      z = last[2]! + (z - last[2]!) * alpha;
    } else this.known = false;
    // Steps are taken softly.
    if (!this.known) this.y = y;
    this.known = true;
    const gap = y - this.y;
    this.y = Math.abs(gap) > 1.2 ? y : this.y + gap * (w.onGround ? 1 - Math.exp(-dt * 16) : 1 - Math.exp(-dt * 60)); // prettier-ignore
    const speed = Math.hypot(w.vx, w.vz);
    this.moving += ((w.onGround ? Math.min(1, speed / 5) : 0) - this.moving) * (1 - Math.exp(-dt * 8)); // prettier-ignore
    this.pace += speed * dt * 1.75;
    const bob = this.moving * 0.028;
    const swim = w.wet > 0.6 && !w.under ? 0.03 * Math.sin(time * 1.6) : 0;
    this.shaken *= Math.exp(-dt * 6);
    const s = this.shaken * 0.05;
    const px = x + Math.cos(this.pace) * bob * Math.cos(yaw);
    let py = this.y + (w.asleep ? 0.75 : EYES) + Math.abs(Math.sin(this.pace)) * bob * 1.2 + swim;
    const pz = z - Math.cos(this.pace) * bob * Math.sin(yaw);
    // The eye is either over the water or under it, never in it.
    const surface = this.surface(x, z, time, sea);
    this.below = w.under || py < surface - 0.02;
    if (this.below) py = Math.min(py, surface - 0.07);
    else if (py < surface + 0.09) py = surface + 0.09;
    camera.position[0] = px + s * Math.sin(time * 61);
    camera.position[1] = py + s * Math.sin(time * 73);
    camera.position[2] = pz;
    const flat = Math.cos(pitch);
    camera.target[0] = camera.position[0]! - Math.sin(yaw) * flat;
    camera.target[1] = camera.position[1]! + Math.sin(pitch);
    camera.target[2] = camera.position[2]! - Math.cos(yaw) * flat;
    this.tilt += ((w.asleep ? 0.25 : 0) - this.tilt) * (1 - Math.exp(-dt * 3));
    camera.roll = this.tilt + 0.4 * s * Math.sin(time * 47);
    camera.fov = this.fov * (w.input.run && this.moving > 0.8 ? 1.035 : 1);
    camera.near = 0.06;
  }
  private surface(x: number, z: number, time: number, sea: Sea): number {
    const w = this.sim.world!;
    if (w.wet <= 0) return -99;
    const c = w.columnHere();
    const top = w.water.surface(c, w.layerHere());
    return Math.abs(top - w.water.level) < 0.05 ? sea.height(x, z, time) : yOf(0) + top * 0.5;
  }
}
