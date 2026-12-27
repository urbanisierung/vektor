/** What can be seen this frame, worked out on the CPU before anything is recorded. */
import { type Camera, type Lights, MAX_LIGHTS, type Mirror, type Stats } from "../api";
import { lookAt, mat4, type Mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "./cull";
import { ALL_ROOMS, createRooms } from "./rooms";

/** The fog volume reaches at least this far indoors, metres. */
const MIN_FOG = 30;
const MAX_FOG = 120;

export type Sight = ReturnType<typeof createSight>;

/** Writes `m` times the reflection at the plane y = height. */
export function mirrorMatrix(out: Mat4, m: ArrayLike<number>, height: number): Mat4 {
  for (let r = 0; r < 4; r++) {
    out[r] = m[r]!;
    out[4 + r] = -m[4 + r]!;
    out[8 + r] = m[8 + r]!;
    out[12 + r] = m[12 + r]! + 2 * height * m[4 + r]!;
  }
  return out;
}

/** Whether the frustum may hold a part of the floor: false only if all of it lies beyond one plane. */
export function floorInView(planes: ArrayLike<number>, { height, min, max }: Mirror): boolean {
  for (let o = 0; o < 24; o += 4) {
    const x = planes[o]! > 0 ? max[0] : min[0];
    const z = planes[o + 2]! > 0 ? max[1] : min[1];
    if (planes[o]! * x + planes[o + 1]! * height + planes[o + 2]! * z + planes[o + 3]! < 0) {
      return false;
    }
  }
  return true;
}

const ones = (): Uint8Array<ArrayBuffer> => new Uint8Array(MAX_LIGHTS).fill(1);

export function createSight(camera: Camera, lights: Lights, stats: Stats, mirrors: boolean) {
  const rooms = createRooms();
  const view = mat4();
  const proj = mat4();
  const viewProj = mat4();
  const flipped = mat4();
  const planes = new Float32Array(24);
  const sight = {
    rooms,
    mirror: null as Mirror | null,
    /** Whether there are rooms, and so anything to leave out. */
    active: false,
    /** Rooms in view, a bit each. */
    seen: ALL_ROOMS,
    /** Rooms in view in the mirror; 0 also without a mirror, or with its floor off screen. */
    mirrored: 0,
    /** Per light, 1 if it reaches a room that is drawn. */
    shown: ones(),
    /** The same and those of the probe that is about to be captured. */
    lit: ones(),
    fogFar: 0,
    /** `probe` is where a reflection probe is captured this frame. */
    update(width: number, height: number, probe: ArrayLike<number> | undefined): void {
      const { mirror } = sight;
      sight.active = rooms.count > 0;
      sight.seen = ALL_ROOMS;
      sight.mirrored = 0;
      stats.rooms = 0;
      stats.lamps = lights.count;
      const wanted = mirror !== null && mirrors && camera.position[1]! > mirror.height;
      if (wanted || sight.active) {
        lookAt(view, camera.position, camera.target, camera.roll, camera.up);
        multiply(viewProj, perspective(proj, camera.fov, width / height, camera.near), view);
      }
      if (sight.active) sight.seen = rooms.look(viewProj, camera.position);
      if (wanted) {
        frustumPlanes(planes, 0, viewProj);
        if (floorInView(planes, mirror)) {
          mirrorMatrix(flipped, viewProj, mirror.height);
          sight.mirrored = rooms.reflect(flipped, camera.position, sight.seen, mirror);
        }
      }
      if (!sight.active) {
        sight.fogFar = 0;
        return;
      }
      sight.fogFar = Math.min(Math.max(rooms.span, MIN_FOG), MAX_FOG);
      const drawn = (sight.seen | sight.mirrored) >>> 0;
      for (let r = 0; r < rooms.count; r++) stats.rooms += (drawn >>> r) & 1;
      stats.lamps = rooms.lamps(sight.shown, lights, drawn);
      if (probe) rooms.lamps(sight.lit, lights, (drawn | rooms.around(probe)) >>> 0);
      else sight.lit.set(sight.shown);
    },
    /** After `rooms.set`: without rooms every light counts. */
    reset(): void {
      sight.shown.fill(1);
      sight.lit.fill(1);
    },
  };
  return sight;
}
