/** Horses with and without riders or wings, as monuments carry them: about 4 m long and 3.5 m high at size 1. */
import type { Shape, V3 } from "@vektor/shell/shape";

/** A smooth limb through `path`, `radii` thick at its points. Its ends are closed by a radius of nought. */
export function limb(shape: Shape, path: readonly V3[], radii: readonly number[], sides = 6): void {
  shape.grid(
    path.map((p, i) => {
      const [a, b] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!];
      const t: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const long = Math.hypot(...t) || 1;
      // Across the limb: sideways, and at right angles to both.
      const flat = Math.hypot(t[0], t[2]);
      const u: V3 = flat > long * 0.05 ? [t[2] / flat, 0, -t[0] / flat] : [1, 0, 0];
      const v: V3 = [
        (t[1] * u[2] - t[2] * u[1]) / long,
        (t[2] * u[0] - t[0] * u[2]) / long,
        (t[0] * u[1] - t[1] * u[0]) / long,
      ];
      return Array.from({ length: sides + 1 }, (_, k): V3 => {
        const turn = ((k % sides) / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(turn) * radii[i]!, Math.sin(turn) * radii[i]!];
        return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
      });
    }),
  );
}

/**
 * A horse with its hooves at `at`, its head towards -z turned by `yaw`. `rear`: up on its hind legs. `wings` spread, else a rider if `rider`.
 */
export function horse(
  shape: Shape,
  at: V3,
  yaw: number,
  size: number,
  { rear = false, wings = false, rider = false } = {},
): void {
  shape.place(at, yaw);
  // Rearing: all but the hind legs swings up about the hips.
  const tilt = rear ? 0.62 : 0;
  const p = (x: number, y: number, z: number): V3 => {
    const [dy, dz] = [y - 1.9, z - 1];
    return [
      x * size,
      (1.9 + dy * Math.cos(tilt) - dz * Math.sin(tilt)) * size,
      (1 + dz * Math.cos(tilt) + dy * Math.sin(tilt)) * size,
    ];
  };
  const q = (x: number, y: number, z: number): V3 => [x * size, y * size, z * size];
  const tube = (path: readonly V3[], radii: readonly number[], sides = 6): void =>
    limb(
      shape,
      path,
      radii.map((r) => r * size),
      sides,
    );
  tube(
    [p(0, 2.2, 1.55), p(0, 2.2, 1.2), p(0, 2.05, 0.3), p(0, 2.15, -0.7), p(0, 2.2, -1.05)],
    [0, 0.6, 0.52, 0.6, 0],
    8,
  );
  tube(
    [p(0, 2.2, -0.75), p(0, 2.95, -1.25), p(0, 3.45, -1.45), p(0, 3.55, -1.55)],
    [0.45, 0.3, 0.2, 0],
  );
  tube([p(0, 3.5, -1.3), p(0, 3.25, -1.75), p(0, 2.85, -2.05)], [0.22, 0.2, 0.1]);
  for (const x of [-0.14, 0.14]) tube([p(x, 3.55, -1.4), p(x * 1.3, 3.85, -1.4)], [0.08, 0], 4);
  tube([p(0, 2.4, 1.45), p(0, 2.2, 1.95), p(0, 1.3, 2.05), p(0, 0.8, 1.85)], [0.12, 0.24, 0.2, 0]);
  for (const x of [-0.34, 0.34]) {
    tube(
      [p(x, 2, 1.1), q(x, 1.1, 1.45), q(x, 0.55, 1.2), q(x, 0, 1.25)],
      [0.3, 0.15, 0.1, 0.14],
      5,
    );
    const raised = rear || x > 0;
    tube(
      raised
        ? [p(x, 2, -0.8), p(x, 1.35, -1.45), p(x, 0.8, -1.05), p(x, 0.6, -1.05)]
        : [p(x, 2, -0.8), p(x, 1.1, -0.8), p(x, 0.55, -0.82), p(x, 0, -0.85)],
      [0.24, 0.13, 0.1, 0.13],
      5,
    );
  }
  if (rider) {
    tube(
      [p(0, 2.55, 0.05), p(0, 3.2, -0.05), p(0, 3.85, -0.15), p(0, 4, -0.15)],
      [0.3, 0.3, 0.3, 0],
    );
    tube(
      [p(0, 3.95, -0.15), p(0, 4.2, -0.18), p(0, 4.45, -0.18), p(0, 4.55, -0.18)],
      [0.12, 0.24, 0.2, 0],
    );
    // Legs, a cloak, and the arm that points ahead.
    for (const x of [-0.55, 0.55])
      tube([p(x * 0.4, 2.7, 0.1), p(x, 2.3, -0.45), p(x, 1.45, -0.3)], [0.22, 0.17, 0.11], 5);
    tube([p(0, 3.8, 0.1), p(0, 3.1, 0.6), p(0, 2.55, 1.15)], [0.2, 0.42, 0.1], 5);
    tube([p(0.3, 3.7, -0.15), p(0.65, 3.75, -0.7), p(0.7, 4.25, -1.25)], [0.16, 0.12, 0.08], 5);
  }
  if (wings)
    for (const x of [-1, 1]) {
      // A wing: a swept plane, seen from both sides.
      const edge = [
        p(x * 0.4, 2.55, -0.55),
        p(x * 1.3, 4.1, -0.5),
        p(x * 2.1, 4.8, 0.2),
        p(x * 1.9, 4.1, 0.8),
        p(x * 1.45, 3.4, 1.1),
        p(x * 0.45, 2.5, 0.65),
      ];
      shape.face(edge);
      shape.face(edge.toReversed());
      shape.bar(edge[0]!, edge[1]!, 0.22 * size, 0.22 * size);
      shape.bar(edge[1]!, edge[2]!, 0.16 * size, 0.16 * size);
    }
  shape.place();
}
