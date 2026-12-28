/** The elevated railway in pieces of 150 m: riveted posts beside the course, cross girders, four girders under two tracks, open ties, stations. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { BAY, isFree, LINE_COUNT, stationAt, type Step, steps, TRACK } from "../street/rail";

const PIECE = 10;
/** Posts stand so far from the middle of the course below, metres. */
const POST = 7.85;
/** Heights under the top of the rails. */
const TIE = -0.18;
const GIRDER = { top: -0.4, high: 0.75 };
const CROSS = { top: -0.95, high: 0.8 };
/** Edge of the platforms, and their back. */
const EDGE = 3.62;
const BACK = 7.6;

const place =
  ({ at: [x, y, z], ahead: [ax, az] }: Step) =>
  /** Metres to the right, up from the rails, ahead. */
  (right: number, up: number, on = 0): V3 => [
    x - az * right + ax * on,
    y + up,
    z + ax * right + az * on,
  ];

function post(kit: Kit, put: ReturnType<typeof place>, x: number, on: number, far: boolean): void {
  const [top, foot] = [CROSS.top, -11];
  const side = Math.sign(x);
  if (far) {
    kit.far("steelTan").bar(put(x, foot, on), put(x, top, on), 0.42);
    return;
  }
  const steel = kit.near("steelTan");
  // Two flanges and the web between them.
  for (const d of [-0.2, 0.2]) steel.bar(put(x, foot, on + d), put(x, top, on + d), 0.4, 0.05);
  steel.bar(put(x, foot, on), put(x, top, on), 0.07, 0.36);
  // A foot of concrete against bumps, with a yellow band.
  kit.near("concrete").bar(put(x, foot, on), put(x, -6.6, on), 0.62, 0.62, true);
  kit.near("steelOrange").bar(put(x, -6.25, on), put(x, -5.95, on), 0.43, 0.43);
  // Curved brackets under the cross girder.
  for (const [a, b, c, d] of [
    [0.1, 1.95, 0.5, 1.4],
    [0.5, 1.4, 1.5, 0.82],
  ] as const)
    steel.bar(put(x - side * a, top - b, on), put(x - side * c, top - d, on), 0.3, 0.09);
}

function bay(kit: Kit, a: Step, b: Step, station: { modern: boolean } | null): void {
  const [p, q] = [place(a), place(b)];
  const steel = kit.near("steelTan");
  for (const t of [-TRACK, TRACK])
    for (const d of [-0.75, 0.75]) {
      const mid = GIRDER.top - GIRDER.high / 2;
      steel.bar(p(t + d, mid), q(t + d, mid), 0.24, GIRDER.high);
      kit.near("chrome").bar(p(t + d, -0.07), q(t + d, -0.07), 0.07, 0.14);
    }
  kit.far("steelBrown").bar(p(0, GIRDER.top - 0.35), q(0, GIRDER.top - 0.35), 5.8, GIRDER.high);
  // Stiffeners on the outer girders, which one sees from the pavement and from afar.
  for (let k = 1; k < 8; k++) {
    const on = (BAY * k) / 8;
    // Only the outer face: 3 cm of depth do not show.
    for (const s of [-1, 1]) {
      const out = s * (TRACK + 0.92);
      const corner = (up: number, d: number): V3 => p(out, up, on + d);
      const [low, high] = [GIRDER.top - GIRDER.high, GIRDER.top];
      steel.facing(
        [corner(low, -0.03), corner(low, 0.03), corner(high, 0.03), corner(high, -0.03)],
        [-a.ahead[1] * s, 0, a.ahead[0] * s],
      );
    }
  }
  // Ties with air between them; every one is seen from below and from the front.
  const wood = kit.near("planks");
  const n = Math.round(BAY / 0.95);
  for (let i = 0; i < n; i++) {
    const on = (BAY * (i + 0.5)) / n;
    for (const t of [-TRACK, TRACK]) {
      const c = [
        p(t - 1.25, TIE - 0.2, on - 0.13),
        p(t + 1.25, TIE - 0.2, on - 0.13),
        p(t + 1.25, TIE - 0.2, on + 0.13),
        p(t - 1.25, TIE - 0.2, on + 0.13),
      ];
      wood.facing(c, [0, -1, 0]);
      for (const f of [-1, 1])
        wood.facing(
          [
            p(t - 1.25, TIE - 0.2, on + f * 0.13),
            p(t + 1.25, TIE - 0.2, on + f * 0.13),
            p(t + 1.25, TIE, on + f * 0.13),
            p(t - 1.25, TIE, on + f * 0.13),
          ],
          [a.ahead[0] * f, 0, a.ahead[1] * f],
        );
    }
  }
  if (station) return platform(kit, a, b, station.modern);
  // Outside a footway with a railing.
  for (const s of [-1, 1]) {
    wood.bar(p(s * 4.05, TIE - 0.06), q(s * 4.05, TIE - 0.06), 0.8, 0.08);
    for (const y of [0.45, 0.95])
      kit.near("lineBrown").line([p(s * 4.45, y), q(s * 4.45, y)], 0.03);
    for (let k = 0; k < 5; k++)
      kit.near("lineBrown").line([p(s * 4.45, TIE, k * 3), p(s * 4.45, 0.95, k * 3)], 0.03, 3);
  }
}

function platform(kit: Kit, a: Step, b: Step, modern: boolean): void {
  const [p, q] = [place(a), place(b)];
  const [mid, wide] = [(EDGE + BACK) / 2, BACK - EDGE];
  for (const s of [-1, 1]) {
    kit.near("concrete").bar(p(s * mid, 0.95), q(s * mid, 0.95), wide, 0.25, true);
    kit.far("concrete").bar(p(s * mid, 0.95), q(s * mid, 0.95), wide, 0.3);
    kit.near("steelTan").bar(p(s * (BACK - 0.1), 0.6), q(s * (BACK - 0.1), 0.6), 0.2, 0.8);
    kit.near("lampAmber").bar(p(s * (EDGE + 0.12), 1.085), q(s * (EDGE + 0.12), 1.085), 0.14, 0.02);
    if (modern) {
      // White ribs that rise from the back and lean over the platform, glass between them.
      const rib = [
        [BACK, 1],
        [BACK + 0.35, 2.6],
        [BACK - 0.1, 4],
        [BACK - 1.5, 4.9],
        [EDGE + 0.2, 5.2],
      ] as const;
      for (let k = 0; k < 6; k++)
        kit.near("floodSteelWhite").bars(
          rib.map(([x, y]) => p(s * x, y, k * 2.5)),
          0.12,
          0.3,
        );
      rib.slice(1).forEach(([x, y], i) => {
        const [u, v] = rib[i]!;
        const pane = [p(s * u, v), q(s * u, v), q(s * x, y), p(s * x, y)];
        for (const shape of [kit.near("clearGlass")]) {
          shape.face(pane);
          shape.face(pane.toReversed());
        }
      });
      kit.far("floodSteelWhite").bar(p(s * 5.6, 5), q(s * 5.6, 5), 4, 0.2);
      kit.near("lampWhite").bar(p(s * 5.4, 4.93), q(s * 5.4, 4.93), 0.12, 0.08);
    } else {
      // Boards on the back, a roof of sheet metal on slender posts.
      kit.near("steelGreen").bar(p(s * BACK, 1.7), q(s * BACK, 1.7), 0.08, 1.3);
      kit
        .near("steelGreen")
        .bar(p(s * (mid + 0.2), 4), q(s * (mid + 0.2), 4), wide - 0.2, 0.14, true);
      kit.far("steelGreen").bar(p(s * (mid + 0.2), 4), q(s * (mid + 0.2), 4), wide - 0.2, 0.2);
      kit
        .near("steelGreen")
        .bar(p(s * (EDGE + 0.35), 3.85), q(s * (EDGE + 0.35), 3.85), 0.06, 0.45);
      for (const k of [0, 5, 10]) {
        kit.near("steelGreen").bar(p(s * (mid + 0.4), 1, k), p(s * (mid + 0.4), 4, k), 0.16);
        for (const d of [-1.2, 1.2])
          kit
            .near("steelGreen")
            .bar(p(s * (mid + 0.4), 3, k), p(s * (mid + 0.4) + d, 3.9, k), 0.08);
        kit.near("lampWarm").box(p(s * mid, 3.84, k + 2.5), [0.3, 0.1, 0.3]);
        // A blank board for the station's name.
        kit
          .near("lampWindow")
          .bar(p(s * (BACK - 0.1), 2.1, k + 1.2), p(s * (BACK - 0.1), 2.1, k + 3.8), 0.03, 0.42);
      }
    }
    kit.both("lineLampWarm").lamp(p(s * mid, 3.7, 7), 0.14, 15);
  }
}

function made(line: number, from: number, all: readonly Step[]): Model {
  const mine = all.slice(from, from + PIECE + 1);
  const middle = mine[Math.floor(mine.length / 2)]!.at;
  const at: V3 = [Math.round(middle[0]), 0, Math.round(middle[2])];
  const here = (s: Step): Step => ({ ...s, at: [s.at[0] - at[0], s.at[1], s.at[2] - at[2]] });
  return {
    id: `elevated-${line}-${from / PIECE}`,
    at,
    far: 240,
    ahead: 120,
    build(kit) {
      mine.forEach((step, i) => {
        const put = place(here(step));
        const real = place(step);
        const next = mine[i + 1];
        if (next) {
          const [a, b] = [here(step), here(next)];
          const station = stationAt(line, step.at) && stationAt(line, next.at);
          bay(kit, a, b, station ?? null);
        } else if (from + PIECE < all.length - 1) return;
        // A post that would stand on a crossing or on the course moves along, or is left out.
        const feet = [-1, 1].map((side) => {
          for (const on of [0, 2, -2, 4, -4, 6, -6])
            for (let out = POST; out < POST + 2.4; out += 0.3) {
              const [x, , z] = real(side * out, 0, on);
              if (isFree(x, z)) return { on, x: side * out };
            }
          return null;
        });
        const none = feet[0] ?? feet[1] ?? { on: 0, x: 0 };
        feet.forEach((f) => {
          if (f === null) return;
          for (const far of [false, true]) post(kit, put, f.x, f.on, far);
        });
        const mid = CROSS.top - CROSS.high / 2;
        // Where a foot is missing the beam ends under the outer girder.
        const [l, r] = [-1, 1].map(
          (side, k) => feet[k] ?? { on: none.on, x: side * (TRACK + 1.4) },
        ) as [{ on: number; x: number }, { on: number; x: number }];
        const steel = kit.near("steelTan");
        steel.bar(put(l.x - 0.2, mid, l.on), put(r.x + 0.2, mid, r.on), 0.07, CROSS.high);
        for (const y of [CROSS.top, CROSS.top - CROSS.high])
          steel.bar(put(l.x - 0.2, y, l.on), put(r.x + 0.2, y, r.on), 0.36, 0.06);
        kit.far("steelTan").bar(put(l.x, mid, l.on), put(r.x, mid, r.on), 0.4, CROSS.high);
      });
    },
  };
}

export const ELEVATED: readonly Model[] = Array.from({ length: LINE_COUNT }, (_0, line) => {
  const all = steps(line, BAY);
  return Array.from({ length: Math.ceil((all.length - 1) / PIECE) }, (_, i) =>
    made(line, i * PIECE, all),
  );
}).flat();
