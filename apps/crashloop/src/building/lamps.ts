/** Lamps with their fixtures, and the ones that hang in every area by its look. */
import { LightKind, type MaterialId, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { Duty, type DutyId, type Lamp, local, type RoomKit, times } from "./kit";
import { type Look, LOOKS } from "./looks";
import type { Area } from "./plan";

/** How much of a lamp's face goes into the bounce light. */
const BOUNCE: Rgb = [0.75, 0.75, 0.75];
const FACE = 9;
/** Light of a ceiling lamp of strength 1, at one metre. */
const POWER = 15;

export interface LampOptions {
  tint?: Rgb;
  strength?: number;
  duty?: DutyId;
  /** From `Kit.group`, when the face is made by the caller. */
  group?: number;
  range?: number;
  /** Half angle of the cone in radians. */
  outer?: number;
  shadow?: boolean;
}

/** A light that shines down from under a fixture. */
export function shine(
  r: RoomKit,
  at: V3,
  {
    tint = [1, 0.9, 0.78],
    strength = 1,
    duty = Duty.normal,
    group = r.kit.group(duty),
    range = 7,
    outer = 1.3,
    shadow = false,
  }: LampOptions = {},
  direction: V3 = [0, -1, 0],
): Lamp {
  return r.kit.lamp(
    {
      kind: LightKind.spot,
      position: at,
      direction,
      color: times(tint, POWER * strength),
      range,
      outer,
      inner: outer * 0.3,
      castsShadow: shadow,
    },
    group,
  );
}

/** The glowing face of a lamp, and a dull one behind it for when it is off. */
const face = (r: RoomKit, { tint = [1, 0.9, 0.78], strength = 1, group }: LampOptions, k = 1) =>
  r.glow(times(tint, FACE * k * Math.min(1.3, 0.55 + 0.45 * strength)), BOUNCE, group);

/** Flush panel in the ceiling; `at` is the middle of its face. */
export function panel(r: RoomKit, at: V3, o: LampOptions = {}, half = 0.29): Lamp {
  o = { ...o, group: o.group ?? r.kit.group(o.duty) };
  r.mesh(r.m.plasticWhite, false).box(
    [at[0], at[1] - 0.004, at[2]],
    [half + 0.012, 0.008, half + 0.012],
    0.003,
  );
  face(r, o, 0.7).box([at[0], at[1] - 0.011, at[2]], [half - 0.01, 0.003, half - 0.01]);
  return shine(r, [at[0], at[1] - 0.05, at[2]], o);
}

/** A profile of `length` on two wires. `at` is its middle; it hangs from the height `top`. */
export function linear(
  r: RoomKit,
  at: V3,
  length: number,
  top: number,
  alongX: boolean,
  o: LampOptions = {},
): Lamp {
  o = { ...o, group: o.group ?? r.kit.group(o.duty) };
  const h = length / 2;
  const half = (across: number, y: number, long: number): V3 =>
    alongX ? [long, y, across] : [across, y, long];
  const body = r.mesh(r.m.plasticBlack, false);
  body.box([at[0], at[1] + 0.03, at[2]], half(0.035, 0.03, h), 0.004);
  face(r, o).box([at[0], at[1] - 0.002, at[2]], half(0.027, 0.004, h - 0.01));
  for (const s of [-1, 1]) {
    const [x, z] = alongX ? [at[0] + s * h * 0.75, at[2]] : [at[0], at[2] + s * h * 0.75];
    body.box([x, (at[1] + 0.06 + top) / 2, z], [0.0015, (top - at[1] - 0.06) / 2, 0.0015]);
    body.box([x, top - 0.01, z], [0.03, 0.01, 0.03], 0.004);
  }
  return shine(r, [at[0], at[1] - 0.05, at[2]], o);
}

/** A bare tube on a white batten under the ceiling. */
export function batten(
  r: RoomKit,
  at: V3,
  length: number,
  alongX: boolean,
  o: LampOptions = {},
): Lamp {
  o = { ...o, group: o.group ?? r.kit.group(o.duty) };
  const h = length / 2;
  const half = (across: number, y: number, long: number): V3 =>
    alongX ? [long, y, across] : [across, y, long];
  r.mesh(r.m.paintWhite, false).box([at[0], at[1] - 0.03, at[2]], half(0.035, 0.03, h), 0.006);
  const end = (s: number, k: number): V3 =>
    alongX ? [at[0] + s * h * k, at[1] - 0.085, at[2]] : [at[0], at[1] - 0.085, at[2] + s * h * k];
  face(r, o).pipe([end(-1, 0.95), end(1, 0.95)], 0.014, 8);
  for (const s of [-1, 1])
    r.mesh(r.m.plasticWhite, false).box(end(s, 0.965), half(0.016, 0.03, 0.014), 0.003);
  return shine(r, [at[0], at[1] - 0.14, at[2]], o);
}

/** A round lamp let into the ceiling. */
export function downlight(r: RoomKit, at: V3, o: LampOptions = {}): Lamp {
  o = { ...o, group: o.group ?? r.kit.group(o.duty) };
  r.mesh(r.m.plasticWhite, false).lathe(
    [
      [0.001, 0.075],
      [-0.006, 0.092],
      [-0.001, 0.1],
      [0.002, 0.1],
    ],
    20,
    at,
    "y",
  );
  face(r, o, 1.4).box([at[0], at[1] - 0.002, at[2]], [0.052, 0.002, 0.052], 0.0015);
  return shine(r, [at[0], at[1] - 0.04, at[2]], { outer: 0.95, ...o });
}

/** A shade on a cable: `at` is the lower rim's middle. */
export function pendant(
  r: RoomKit,
  at: V3,
  top: number,
  radius: number,
  shade: MaterialId,
  o: LampOptions = {},
): Lamp {
  o = { ...o, group: o.group ?? r.kit.group(o.duty) };
  const m = r.mesh(shade, false);
  const R = radius;
  // Outside up, then inside down again.
  m.lathe(
    [
      [0, R],
      [R * 0.35, R * 0.86],
      [R * 0.62, R * 0.52],
      [R * 0.74, R * 0.16],
      [R * 0.95, R * 0.12],
      [R * 0.95, 0.001],
    ],
    28,
    at,
    "y",
  );
  r.mesh(r.m.plasticWhite, false).lathe(
    [
      [R * 0.7, 0.001],
      [R * 0.7, R * 0.14],
      [R * 0.58, R * 0.49],
      [R * 0.33, R * 0.83],
      [0, R * 0.985],
    ],
    28,
    at,
    "y",
  );
  face(r, o, 1.3).box([at[0], at[1] + R * 0.3, at[2]], [R * 0.2, R * 0.2, R * 0.2], R * 0.12);
  r.mesh(r.m.cableBlack, false).pipe(
    [
      [at[0], at[1] + R * 0.94, at[2]],
      [at[0], top, at[2]],
    ],
    0.004,
    6,
  );
  return shine(r, [at[0], at[1] + R * 0.05, at[2]], { outer: 1.05, ...o });
}

/** A green running man over a door: `at` on the wall, `yaw` as for `local`. */
export function exitSign(r: RoomKit, at: V3, yaw: number): void {
  r.mesh(r.m.plasticWhite, false).box(local(at, yaw, 0, 0, 0.022), [0.17, 0.09, 0.022], 0.006, yaw);
  r.glow([0.12, 1.5, 0.5]).box(local(at, yaw, 0, 0, 0.046), [0.158, 0.078, 0.003], 0, yaw);
  // An arrow, a door and somebody in a hurry, in white.
  const w = r.glow([2.2, 2.4, 2.2]);
  const b = (u: number, y: number, hu: number, hy: number) =>
    w.box(local(at, yaw, u, y, 0.05), [hu, hy, 0.001], 0, yaw);
  b(0.095, 0, 0.03, 0.052);
  b(-0.09, 0, 0.04, 0.008);
  b(-0.125, 0, 0.007, 0.022);
  b(0.01, 0.045, 0.01, 0.01);
  b(0.004, 0.012, 0.011, 0.02);
  b(-0.012, -0.024, 0.016, 0.006);
  b(0.02, -0.03, 0.006, 0.018);
}

/** The lamps that the look of an area asks for. */
export function hangLamps(r: RoomKit, area: Area, look: Look = LOOKS[area.id]): void {
  if (look.lamp === "none") return;
  const { min, max } = area;
  const top = max[1];
  const o: LampOptions = { tint: look.tint, strength: look.strength };
  const [w, d] = [max[0] - min[0], max[2] - min[2]];
  const nx = Math.max(1, Math.round(w / look.spacing));
  const nz = Math.max(1, Math.round(d / look.spacing));
  // Ceiling tiles lie on whole multiples of 60 cm: a panel takes the place of one.
  const snap = (v: number): number => (look.lamp === "panel" ? Math.floor(v / 0.6) * 0.6 + 0.3 : v);
  const range = 2.1 * (top - min[1]);
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      const x = snap(min[0] + ((i + 0.5) * w) / nx);
      const z = snap(min[2] + ((k + 0.5) * d) / nz);
      const opts = { ...o, range };
      if (look.lamp === "panel") panel(r, [x, top, z], opts);
      else if (look.lamp === "down") downlight(r, [x, top, z], opts);
      else if (look.lamp === "batten") batten(r, [x, top, z], 1.5, w >= d, opts);
      else linear(r, [x, top - 0.75, z], 2.2, top, w >= d, opts);
    }
  }
}
