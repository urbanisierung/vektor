/** Small hardware of a cockpit and the frame it is laid out in. Only while loading. */
import type { MaterialId } from "@vektor/engine";
import { add, cross, glyphs, Mesher, scale, sub, textWidth, unit, type V3 } from "@vektor/shell";
import type { Joint, Rig } from "../rig";
import { Skin } from "../shape";

/** A tilted plane: `a` to the right, `b` up it, `d` out of it towards the seat. */
export interface Frame {
  readonly right: V3;
  readonly up: V3;
  readonly out: V3;
  at(a: number, b: number, d?: number): V3;
}
export function frame(origin: V3, right: V3, up: V3): Frame {
  const r = unit(right);
  const u = unit(up);
  const out = unit(cross(r, u));
  return {
    right: r,
    up: u,
    out,
    at: (a, b, d = 0) => add(origin, add(add(scale(r, a), scale(u, b)), scale(out, d))),
  };
}
/** The same directions about another point: for meshes on joints, `(0, 0, 0)` of the joint. */
export const about = (f: Frame, origin: V3): Frame => frame(origin, f.right, f.up);

/** When a piece shows: the night's copy is lit from behind. */
export type Shown = "both" | "day" | "night";

interface Piece {
  skin: Skin;
  mesher: Mesher;
  material: MaterialId;
  on: Joint;
  shown: Shown;
}

/** Collects everything by material and joint, so that each pair is one batch. */
export function createBuild(rig: Rig) {
  const pieces = new Map<string, Piece>();
  const piece = (material: MaterialId, on: Joint, shown: Shown): Piece => {
    const key = `${material} ${on.index} ${shown}`;
    let p = pieces.get(key);
    if (!p) {
      p = { skin: new Skin(), mesher: new Mesher(), material, on, shown };
      pieces.set(key, p);
    }
    return p;
  };
  return {
    /** For hard-edged things. */
    mesh: (material: MaterialId, on: Joint = rig.root, shown: Shown = "both"): Mesher =>
      piece(material, on, shown).mesher,
    /** For smooth surfaces and textures. */
    skin: (material: MaterialId, on: Joint = rig.root, shown: Shown = "both"): Skin =>
      piece(material, on, shown).skin,
    /** Adds it all to the rig. Returns the triangles and what to switch at night. */
    flush() {
      let triangles = 0;
      const day: { show(wanted: boolean): void }[] = [];
      const night: { show(wanted: boolean): void }[] = [];
      for (const { skin, mesher, material, on, shown } of pieces.values()) {
        if (mesher.triangles > 0) skin.add(mesher);
        const data = skin.build();
        if (data.indices.length === 0) continue;
        if (shown !== "night") triangles += data.indices.length / 3;
        const handle = rig.add(data, material, {
          on,
          group: "inside",
          shadow: shown !== "night",
        });
        if (shown === "day") day.push(handle);
        if (shown === "night") night.push(handle);
      }
      pieces.clear();
      return { triangles, day, night };
    },
  };
}
export type Build = ReturnType<typeof createBuild>;

/** Turns a profile of [along the axis, radius] about `f.out` through (a, b). */
export function turned(
  m: Mesher,
  f: Frame,
  a: number,
  b: number,
  profile: readonly (readonly [number, number])[],
  segments = 20,
): void {
  const rows = profile.map(([d, r]) =>
    Array.from({ length: segments }, (_, k) => {
      const t = (k / segments) * Math.PI * 2;
      return f.at(a + Math.cos(t) * r, b + Math.sin(t) * r, d);
    }),
  );
  m.grid(rows, true);
}

/** A flat disc or ring facing out, textured by `uv` of the place in shares of `r`: -1..1. */
export function disc(
  skin: Skin,
  f: Frame,
  a: number,
  b: number,
  d: number,
  r: number,
  uv: (x: number, y: number) => readonly [number, number] = (x, y) => [x, y],
  segments = 40,
  inner = 0,
): void {
  skin.patch(
    (s, t) => f.at(a + Math.cos(t) * s, b + Math.sin(t) * s, d),
    [inner, r],
    Array.from({ length: segments + 1 }, (_, i) => (i / segments) * Math.PI * 2),
    { uv: (s, t) => uv((Math.cos(t) * s) / r, (Math.sin(t) * s) / r) },
  );
}

/** A flat convex shape of [a, b] points, `thick` deep, its face at `d`. */
export function plate(
  m: Mesher,
  f: Frame,
  points: readonly (readonly [number, number])[],
  d: number,
  thick: number,
): void {
  m.prism(points, f.at(0, 0, d - thick / 2), f.right, f.up, thick / 2);
}
export const rect = (a: number, b: number, w: number, h: number): [number, number][] => [
  [a - w / 2, b - h / 2],
  [a + w / 2, b - h / 2],
  [a + w / 2, b + h / 2],
  [a - w / 2, b + h / 2],
];

/** Engraved letters, centred at (a, b); `size` is the cap height. */
export function label(
  m: Mesher,
  f: Frame,
  text: string,
  a: number,
  b: number,
  size: number,
  d = 0.0008,
): void {
  const x = a - textWidth(text, size) / 2;
  for (const poly of glyphs(text, size))
    m.face(
      poly.map(([px, py]) => f.at(x + px, b - size / 2 + py, d)),
      f.out,
    );
}

/** A countersunk screw with its slot left at any angle. */
export function screw(
  head: Mesher,
  slot: Mesher,
  f: Frame,
  a: number,
  b: number,
  angle: number,
  r = 0.0045,
  d = 0,
): void {
  turned(
    head,
    f,
    a,
    b,
    [
      [d, r],
      [d + 0.0014, r * 0.75],
      [d + 0.0018, 0],
    ],
    8,
  );
  const [c, s] = [Math.cos(angle) * r * 0.75, Math.sin(angle) * r * 0.75];
  const w = 0.14;
  slot.face(
    [
      f.at(a - c + s * w, b - s - c * w, d + 0.0021),
      f.at(a + c + s * w, b + s - c * w, d + 0.0021),
      f.at(a + c - s * w, b + s + c * w, d + 0.0021),
      f.at(a - c - s * w, b - s + c * w, d + 0.0021),
    ],
    f.out,
  );
}

/** A push-pull or turning knob on its nut, `length` out of the panel. */
export function knob(
  body: Mesher,
  metal: Mesher,
  f: Frame,
  a: number,
  b: number,
  r: number,
  length: number,
  ribs = 0,
): void {
  turned(
    metal,
    f,
    a,
    b,
    [
      [0, r * 0.75],
      [0.004, r * 0.7],
      [0.004, r * 0.3],
      [length - r * 0.5, r * 0.3],
    ],
    12,
  );
  turned(body, f, a, b, [
    [length - r * 0.7, r * 0.35],
    [length - r * 0.5, r * 0.92],
    [length - r * 0.2, r],
    [length + r * 0.35, r * 0.94],
    [length + r * 0.55, r * 0.7],
    [length + r * 0.6, 0],
  ]);
  for (let i = 0; i < ribs; i++) {
    const t = (i / ribs) * Math.PI * 2;
    body.pipe(
      [
        f.at(a + Math.cos(t) * r, b + Math.sin(t) * r, length - r * 0.4),
        f.at(a + Math.cos(t) * r * 0.95, b + Math.sin(t) * r * 0.95, length + r * 0.3),
      ],
      r * 0.09,
      4,
    );
  }
}

/** A toggle switch: nut and bat, thrown up or down. */
export function toggle(metal: Mesher, f: Frame, a: number, b: number, up: boolean): void {
  turned(
    metal,
    f,
    a,
    b,
    [
      [0, 0.0085],
      [0.003, 0.008],
      [0.0035, 0.005],
      [0.006, 0.0035],
    ],
    8,
  );
  const to = f.at(a, b + (up ? 0.011 : -0.011), 0.022);
  metal.pipe([f.at(a, b, 0.003), to], 0.0028, 7);
  turned(
    metal,
    about(f, sub(to, [0, 0, 0])),
    0,
    0,
    [
      [-0.003, 0.0028],
      [0.001, 0.0042],
      [0.004, 0],
    ],
    8,
  );
}

/** A toggle that goes up and down: one of two copies shows. */
export function switched(
  build: Build,
  rig: Rig,
  metal: MaterialId,
  f: Frame,
  a: number,
  b: number,
) {
  const [up, down] = [rig.joint(), rig.joint()];
  toggle(build.mesh(metal, up), f, a, b, true);
  toggle(build.mesh(metal, down), f, a, b, false);
  return {
    set(on: boolean): void {
      up.visible = on;
      down.visible = !on;
    },
  };
}

/** Radians from the middle to OFF and to BOTH, as the letters stand around the switch. */
const KEY = Math.PI / 3;
/** The key: `draw` makes it upright about (0, 0). Turned with the engine. */
export function ignition(
  rig: Rig,
  f: Frame,
  a: number,
  b: number,
  draw: (on: Joint, own: Frame) => void,
) {
  const joint = rig.joint(f.at(a, b), f.out);
  draw(joint, about(f, [0, 0, 0]));
  joint.angle = -KEY;
  return {
    set(on: boolean, dt: number): void {
      const wanted = on ? -KEY : KEY;
      joint.angle = wanted + (joint.angle - wanted) * Math.exp(-dt / 0.07);
    },
  };
}
