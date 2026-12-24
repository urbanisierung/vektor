/** What a command would make, as glowing lines on the ground: green when it can be done, red when not. A stand-in for a real overlay. */
import { BEAM_FLOATS, MAX_BEAMS } from "@vektor/engine";
import { type Command, PLOT, type Preview, ROAD_WIDTHS } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";

const GOOD = [0.3, 2.2, 1] as const;
const BAD = [3, 0.3, 0.15] as const;

export function createGhost({ engine, city, still }: Setup) {
  const { beams } = engine;
  /** x, z pairs of line after line: from, to. */
  const lines = new Float32Array(MAX_BEAMS * 4);
  let count = 0;
  let good = true;
  const line = (ax: number, az: number, bx: number, bz: number): void => {
    if (count === MAX_BEAMS) return;
    lines.set([ax, az, bx, bz], count++ * 4);
  };
  const ring = (x: number, z: number, radius: number, fine: boolean): void => {
    count = 0;
    good = fine;
    for (let i = 0; i < 24; i++) {
      const [a, b] = [(i * Math.PI) / 12, ((i + 1) * Math.PI) / 12];
      line(
        x + Math.cos(a) * radius,
        z + Math.sin(a) * radius,
        x + Math.cos(b) * radius,
        z + Math.sin(b) * radius,
      );
    }
  };
  return {
    clear(): void {
      count = 0;
    },
    ring,
    show(command: Command, { fault, floats: f, words }: Preview): void {
      count = 0;
      good = fault === 0;
      if (command.do === "zone") ring(...command.places[0]!, command.radius, true);
      else if (command.do === "road" && f.length >= 7) {
        const half = ROAD_WIDTHS[command.kind]! / 2;
        const parts = 30;
        let last: [number, number, number, number] | undefined;
        for (let i = 0; i <= parts; i++) {
          const [t, s] = [i / parts, 1 - i / parts];
          const x = s * s * f[1]! + 2 * s * t * f[3]! + t * t * f[5]!;
          const z = s * s * f[2]! + 2 * s * t * f[4]! + t * t * f[6]!;
          const dx = s * (f[3]! - f[1]!) + t * (f[5]! - f[3]!);
          const dz = s * (f[4]! - f[2]!) + t * (f[6]! - f[4]!);
          const k = half / (Math.hypot(dx, dz) || 1);
          const next: [number, number, number, number] = [
            x - dz * k,
            z + dx * k,
            x + dz * k,
            z - dx * k,
          ];
          if (last) {
            line(last[0], last[1], next[0], next[1]);
            line(last[2], last[3], next[2], next[3]);
          }
          last = next;
        }
      } else if (command.do === "place" && good) {
        const [x, z, bx, bz] = [f[1]!, f[2]!, f[3]!, f[4]!];
        const [w, d] = [(words[5]! * PLOT) / 2, (words[6]! * PLOT) / 2];
        const at = (u: number, v: number) => [x - bz * u + bx * v, z + bx * u + bz * v] as const;
        const corners = [at(-w, -d), at(w, -d), at(w, d), at(-w, d)];
        for (let i = 0; i < 4; i++) line(...corners[i]!, ...corners[(i + 1) % 4]!);
      } else if (command.do === "place" || command.do === "remove") ring(...command.at, 8, good);
    },
    draw(): void {
      if (still) return;
      const color = good ? GOOD : BAD;
      const up = 0.8;
      const wide = Math.max(0.12, engine.camera.position[1]! * 0.0012);
      for (let i = 0; i < count; i++) {
        const [ax, az, bx, bz] = [
          lines[i * 4]!,
          lines[i * 4 + 1]!,
          lines[i * 4 + 2]!,
          lines[i * 4 + 3]!,
        ];
        const at = i * BEAM_FLOATS;
        const { data } = beams;
        data[at] = ax;
        data[at + 1] = city.height(ax, az) + up;
        data[at + 2] = az;
        data[at + 3] = wide;
        data[at + 4] = bx;
        data[at + 5] = city.height(bx, bz) + up;
        data[at + 6] = bz;
        data[at + 7] = 0;
        for (let c = 0; c < 3; c++) data[at + 8 + c] = color[c]!;
        data[at + 11] = 0;
      }
      beams.count = count;
    },
  };
}
