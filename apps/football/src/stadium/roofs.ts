/** Four roofs, by which one knows the four grounds from afar: ring, sheds with corner masts, sails, wave. And the lamps on them. */
import type { Club } from "../clubs/list";
import { spot } from "./front";
import {
  type Bank,
  CANOPY_MASTS,
  crown,
  type Ground,
  MAST,
  type Roof,
  type Stand,
  type V3,
} from "./ground";
import type { Home } from "./homes";
import { concrete, glow, type Kit, line, paint, sheet, steel, type Stuff } from "./kit";
import { lengths, point, strip } from "./stands";
import { letters } from "./word";

type Lattice = (s: number, d: number) => V3;
const surface =
  ({ front }: Stand, roof: Roof, up = 0): Lattice =>
  (s, d) =>
    point(front, s, d, roof.height(s, d) + up);

/** The roof's skin, seen from above and below. uv: ribs run from the pitch outwards. */
function skin(
  kit: Kit,
  stuff: Stuff,
  below: Stuff,
  stand: Stand,
  roof: Roof,
  along: readonly number[],
  depths: readonly number[],
  thick = 0.16,
): void {
  const w = (s: number, d: number): number => {
    // Metres along at the outer edge, so that ribs keep their width there.
    const { front } = stand;
    return (s / front.length) * (front.length + (front.closed ? Math.PI * 2 * d : 0));
  };
  const [top, under] = [surface(stand, roof, thick), surface(stand, roof)];
  const far = depths.at(-1)!;
  const uv =
    (list: readonly number[]) =>
    (row: number, i: number): readonly [number, number] => [
      w(list[i]!, far) / 2,
      -depths[row]! / 2,
    ];
  const back = along.toReversed();
  kit.of(stuff).grid(
    depths.map((d) => along.map((s) => top(s, d))),
    uv(along),
  );
  kit.of(below).grid(
    depths.map((d) => back.map((s) => under(s, d))),
    uv(back),
  );
}
const steps = (from: number, to: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** A lattice girder from a to b, `high` metres from chord to chord. */
function truss(
  kit: Kit,
  colour: Stuff,
  thin: Stuff,
  a: V3,
  b: V3,
  high: number,
  bays: number,
  wide = 0.22,
): void {
  const chord = kit.of(colour);
  const web = kit.of(thin);
  const at = (t: number, y: number): V3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t + y,
    a[2] + (b[2] - a[2]) * t,
  ];
  chord.bar(at(0, 0), at(1, 0), wide, wide);
  chord.bar(at(0, high), at(1, high), wide, wide);
  for (let i = 0; i < bays; i++) {
    const [p, q, m] = [i / bays, (i + 1) / bays, (i + 0.5) / bays];
    web.line([at(p, 0), at(m, high), at(q, 0)], 0.055, 0, kit.lean ? 3 : 4);
  }
}

/** Lamps in a frame: they look at `aim`. */
function fixture(
  kit: Kit,
  { at, aim, size: [w, h] }: Bank,
  columns: number,
  rows: number,
  home: Home,
): void {
  const n: V3 = [aim[0] - at[0], aim[1] - at[1], aim[2] - at[2]];
  const l = Math.hypot(...n);
  const [x, y, z] = [n[0] / l, n[1] / l, n[2] / l];
  const flat = Math.hypot(x, z);
  const right: V3 = [-z / flat, 0, x / flat];
  const up: V3 = [-(x * y) / flat, flat, -(z * y) / flat];
  const put = (u: number, v: number, out: number): V3 => [
    at[0] + right[0] * u + up[0] * v + x * out,
    at[1] + up[1] * v + y * out,
    at[2] + right[2] * u + up[2] * v + z * out,
  ];
  const frame = kit.of(line(home.steel));
  const body = kit.of(paint([0.09, 0.09, 0.095], 0.5));
  const face = kit.of(glow([0.62, 0.63, 0.65], [26, 25, 23]));
  for (let r = 0; r <= rows; r++) {
    const v = (r / rows - 0.5) * h;
    frame.line([put(-w / 2, v, -0.35), put(w / 2, v, -0.35)], 0.04);
  }
  for (const u of [-w / 2, 0, w / 2]) frame.line([put(u, -h / 2, -0.4), put(u, h / 2, -0.4)], 0.05);
  const radius = Math.min(w / columns, h / rows) * 0.42;
  const sides = kit.lean ? 5 : 9;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const [u, v] = [((c + 0.5) / columns - 0.5) * w, ((r + 0.5) / rows - 0.5) * h];
      const round = (size: number, out: number): V3[] =>
        Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * Math.PI * 2;
          return put(u + Math.cos(a) * size, v + Math.sin(a) * size, out);
        });
      const [front, back] = [round(radius, 0), round(radius * 0.45, -0.32)];
      face.facing(round(radius * 0.9, -0.03), [x, y, z]);
      if (kit.lean) continue;
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const m = (((i + 0.5) / sides) * Math.PI * 2) as number;
        const out: V3 = [
          right[0] * Math.cos(m) + up[0] * Math.sin(m),
          up[1] * Math.sin(m),
          right[2] * Math.cos(m) + up[2] * Math.sin(m),
        ];
        body.facing([front[i]!, front[j]!, back[j]!, back[i]!], out);
      }
      body.facing(back, [-x, -y, -z]);
    }
}

const P = { x: 0, z: 0, nx: 0, nz: 0 };

function ring(kit: Kit, stand: Stand, roof: Roof, home: Home): void {
  const { front } = stand;
  const { lean } = kit;
  const all = lengths(front, 0, front.length, lean);
  const { d } = crown(stand);
  const clear = roof.inner + (roof.outer - roof.inner) * 0.3;
  skin(
    kit,
    sheet(home.roof),
    sheet([0.5, 0.5, 0.5]),
    stand,
    roof,
    all,
    steps(clear, roof.outer, lean ? 1 : 3),
  );
  // Its inner third lets light through to the grass.
  const pane: Stuff = { baseColor: [0.62, 0.68, 0.7], roughness: 0.25, opacity: 0.32 };
  kit
    .of(pane, { castsShadow: false })
    .grid([roof.inner, clear].map((at) => all.map((s) => surface(stand, roof, 0.1)(s, at))));
  const bright = kit.of(steel(home.steel));
  const cable = kit.of(line(home.steel));
  // Two tension rings of cables, one above the other; between them struts, from them cables to the outer ring.
  const at = (s: number, dd: number, y: number): V3 => point(front, s, dd, roof.height(s, dd) + y);
  const high = 6.5;
  for (const y of [-0.35, high])
    for (const off of lean ? [0] : [-0.16, 0, 0.16])
      cable.line(
        all.map((s) => at(s, roof.inner + off, y)),
        0.07,
      );
  const outerY = roof.height(0, roof.outer);
  const radius = 0.62;
  for (const [y, r] of [
    [outerY + 0.9, radius],
    [outerY - 4.2, radius * 0.75],
  ] as const) {
    const sides = lean ? 5 : 10;
    bright.grid(
      Array.from({ length: sides + 1 }, (_, k) => {
        const a = (-k / sides) * Math.PI * 2;
        return all.map((s) =>
          point(front, s, roof.outer + 0.5 + Math.cos(a) * r, y + Math.sin(a) * r),
        );
      }),
    );
  }
  const n = lean ? 30 : 60;
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * front.length;
    const e = roof.outer + 0.5;
    const top = point(front, s, e, outerY + 0.9);
    cable.line([at(s, roof.inner, high), top], 0.055);
    cable.line([at(s, roof.inner, -0.35), point(front, s, e, outerY - 0.2)], 0.06);
    cable.line([at(s, roof.inner, -0.35), at(s, roof.inner, high)], 0.09);
    if (!lean)
      for (const t of [0.25, 0.5, 0.75]) {
        const dd = roof.inner + (e - roof.inner) * t;
        const [a, b] = [at(s, roof.inner, high), top];
        cable.line(
          [
            at(s, dd, 0),
            [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
          ],
          0.03,
        );
      }
    // Leaning columns outside carry the ring.
    const foot = point(front, s, d + 5.5, 0);
    bright.bar(foot, point(front, s, e, outerY + 0.9), 0.5, 0.5);
    if (!lean && i % 5 === 0) {
      const next = point(front, ((i + 1.5) / n) * front.length, e, outerY - 4.2);
      cable.line([foot, next], 0.05);
      cable.line(
        [
          point(front, ((i + 1.5) / n) * front.length, d + 5.5, 0),
          point(front, s, e, outerY - 4.2),
        ],
        0.05,
      );
    }
  }
  // Light on the outside at night: a band under the ring.
  const band = kit.of(glow(home.accent, home.night), { castsShadow: false });
  strip(band, front, all, [roof.outer + 1.1, outerY - 1.6], [roof.outer + 1.1, outerY - 2.3]);
}

function sails(kit: Kit, stand: Stand, roof: Roof, home: Home): void {
  const { front } = stand;
  const { lean } = kit;
  const per = lean ? 4 : 8;
  const along = steps(0, front.length, CANOPY_MASTS * per);
  const depths = steps(roof.inner, roof.outer, lean ? 4 : 9);
  // It glows from within when the lamps burn: white, a little of the club's colour at the outside.
  const cloth: Stuff = {
    baseColor: home.roof,
    roughness: 0.62,
    lit: true,
    atNight: true,
    emissive: [0.62, 0.66, 0.7],
  };
  const over: Stuff = {
    ...cloth,
    emissive: [
      0.35 + home.night[0] * 0.18,
      0.35 + home.night[1] * 0.18,
      0.35 + home.night[2] * 0.18,
    ],
  };
  skin(kit, over, cloth, stand, roof, along, depths, 0.05);
  const bright = kit.of(steel([0.8, 0.81, 0.8]));
  const cable = kit.of(line([0.72, 0.73, 0.72]));
  const at = surface(stand, roof);
  for (const d of [roof.inner, roof.outer])
    cable.line(
      along.filter((_, i) => i % (lean ? 2 : 1) === 0).map((s) => at(s, d)),
      0.09,
    );
  const { d } = crown(stand);
  for (let i = 0; i < CANOPY_MASTS; i++) {
    const s = (i / CANOPY_MASTS) * front.length;
    const ridge = steps(roof.inner, roof.outer, lean ? 3 : 8).map((dd) => at(s, dd));
    cable.line(ridge, 0.07);
    // Slender, thicker in the middle, leaning out; tied down behind.
    const [foot, head] = [
      point(front, s, d + 3.4, 0),
      point(front, s, d + 5.2, roof.height(s, d) + 11),
    ];
    const mast = (t: number): V3 => [
      foot[0] + (head[0] - foot[0]) * t,
      foot[1] + (head[1] - foot[1]) * t,
      foot[2] + (head[2] - foot[2]) * t,
    ];
    if (lean) bright.bar(foot, head, 0.5);
    else {
      const rows = [0, 0.12, 0.4, 0.7, 0.93, 1].map((t, k) => {
        const r = [0.2, 0.34, 0.46, 0.4, 0.2, 0.05][k]!;
        const c = mast(t);
        return Array.from({ length: 9 }, (_, j): V3 => {
          const a = (-j / 8) * Math.PI * 2;
          return [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r];
        }).toReversed();
      });
      bright.grid(rows);
    }
    for (const t of lean ? [0.1] : [0.02, 0.3, 0.58])
      cable.line([mast(0.985), at(s, roof.inner + (roof.outer - roof.inner) * t)], 0.045);
    cable.line([mast(0.985), point(front, s, d + 13, 0.3)], 0.05);
    cable.line([at(s, roof.outer), point(front, s, d + 13, 0.3)], 0.04);
    kit
      .of(concrete([0.5, 0.49, 0.47]))
      .box([...point(front, s, d + 13, 0.25)] as unknown as V3, [1.1, 0.7, 1.1], false);
    // Valleys between the masts are held down.
    const v = ((i + 0.5) / CANOPY_MASTS) * front.length;
    cable.line(
      steps(roof.inner, roof.outer, lean ? 3 : 8).map((dd) => at(v, dd)),
      0.05,
    );
    cable.line([at(v, roof.outer), point(front, v, d + 9, 0.3)], 0.045);
  }
}

function sheds(kit: Kit, stand: Stand, roof: Roof, home: Home, name: string | null): void {
  const { front } = stand;
  const { lean } = kit;
  const long = front.length;
  const { d } = crown(stand);
  const all = steps(0, long, lean ? 1 : 2);
  skin(kit, sheet(home.roof), sheet([0.42, 0.42, 0.42]), stand, roof, all, [
    roof.inner,
    roof.outer,
  ]);
  const colour = steel(home.steel);
  const thin = line(home.steel);
  const beam = kit.of(colour);
  const at = (s: number, dd: number, y: number): V3 => point(front, s, dd, roof.height(s, dd) + y);
  // The deep girder over the front edge between two end columns; rafters hang from it; purlins across.
  const g = roof.inner + 5;
  truss(
    kit,
    colour,
    thin,
    at(0.6, g, 0.5),
    at(long - 0.6, g, 0.5),
    4.2,
    Math.round(long / 6),
    0.42,
  );
  for (const s of [0.6, long - 0.6]) {
    beam.bar(point(front, s, g, 0), at(s, g, 4.8), 0.7, 0.7);
    beam.bar(point(front, s, d + 0.8, 0), at(s, d + 0.8, 0), 0.5, 0.5);
    truss(
      kit,
      colour,
      thin,
      at(s, roof.inner + 0.3, -1.25),
      at(s, roof.outer - 0.3, -1.25),
      1,
      lean ? 5 : 12,
      0.2,
    );
  }
  const n = Math.round(long / 6.2);
  for (let i = 1; i < n; i++) {
    const s = (i / n) * long;
    beam.bar(at(s, roof.inner + 0.2, -0.24), at(s, roof.outer - 0.2, -0.24), 0.2, 0.42);
    kit.of(thin).line([at(s, g, 0.5), at(s, roof.inner + 0.6, 0)], 0.04);
    beam.bar(point(front, s, d + 0.8, crown(stand).y), at(s, d + 0.8, -0.3), 0.24);
  }
  if (!lean)
    for (let dd = roof.inner + 1.6; dd < roof.outer; dd += 2.6)
      kit.of(thin).line([at(0, dd, -0.06), at(long, dd, -0.06)], 0.05, 2.6);
  // Fascia with the stadium's name.
  const board = kit.of(steel(home.accent));
  const edge = (s: number, y: number, out = 0): V3 => {
    const p = at(s, roof.inner - 0.1 - out, 0);
    return [p[0], p[1] + y, p[2]];
  };
  const back = kit.of(paint([0.12, 0.12, 0.125]));
  board.face([edge(0, -0.35), edge(long, -0.35), edge(long, 1.15), edge(0, 1.15)]);
  back.face([
    edge(long, -0.35, -0.12),
    edge(0, -0.35, -0.12),
    edge(0, 1.15, -0.12),
    edge(long, 1.15, -0.12),
  ]);
  board.face([edge(0, 1.15), edge(long, 1.15), edge(long, 1.15, -0.12), edge(0, 1.15, -0.12)]);
  board.face([edge(long, -0.35), edge(0, -0.35), edge(0, -0.35, -0.12), edge(long, -0.35, -0.12)]);
  if (name) {
    const text = kit.of(glow([0.86, 0.85, 0.8], [2.2, 2.1, 1.9]));
    for (const poly of letters(name, 0.95))
      text.facing(
        poly.map(([x, y]) => edge(long / 2 + x, y - 0.08, 0.05)),
        edgeOut(front),
      );
  }
  // Glass at the ends keeps the wind out.
  const pane: Stuff = { baseColor: [0.5, 0.56, 0.58], roughness: 0.12, opacity: 0.25 };
  for (const s of [0.1, long - 0.1]) {
    const [from, to] = [roof.inner + 8, d];
    const y = (dd: number): number => {
      const tier = stand.tiers.findLast((t) => t.d <= dd)!;
      return tier.y[Math.min(tier.y.length - 1, Math.floor((dd - tier.d) / 0.8))]! + 1.1;
    };
    const corners = [
      point(front, s, from, y(from)),
      point(front, s, to, y(to)),
      at(s, to, -1.3),
      at(s, from, -1.3),
    ];
    kit.of(pane, { castsShadow: false }).face(corners);
    kit.of(pane, { castsShadow: false }).face(corners.toReversed());
  }
}
const edgeOut = (front: Stand["front"]): V3 => {
  spot(front, front.length / 2, 0, P);
  return [-P.nx, 0, -P.nz];
};

function masts(kit: Kit, home: Home): void {
  const web = kit.of(line(home.steel));
  const leg = kit.of(steel(home.steel));
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const at = (y: number, sx: number, sz: number): V3 => {
        const half = 1.9 - 1.15 * (y / MAST.y);
        return [x * MAST.x + sx * half, y, z * MAST.z + sz * half];
      };
      const top = MAST.y - 3.6;
      kit
        .of(concrete([0.45, 0.44, 0.42]))
        .box([x * MAST.x, 0.4, z * MAST.z], [5.4, 0.8, 5.4], false);
      const n = kit.lean ? 6 : 13;
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const)
        leg.bar(at(0.8, sx, sz), at(top, sx, sz), 0.24);
      for (let i = 0; i < n; i++) {
        const [a, b] = [0.8 + ((top - 0.8) * i) / n, 0.8 + ((top - 0.8) * (i + 1)) / n];
        for (const [p, q] of [
          [
            [-1, -1],
            [1, -1],
          ],
          [
            [1, -1],
            [1, 1],
          ],
          [
            [1, 1],
            [-1, 1],
          ],
          [
            [-1, 1],
            [-1, -1],
          ],
        ] as const) {
          web.line([at(a, p[0], p[1]), at(b, q[0], q[1])], 0.05);
          web.line([at(a, q[0], q[1]), at(b, p[0], p[1])], 0.05);
          web.line([at(b, p[0], p[1]), at(b, q[0], q[1])], 0.05);
        }
      }
      if (kit.lean) continue;
      // A ladder, and a platform under the lamps.
      const rung = (y: number, side: number): V3 => [x * MAST.x + side * 0.22, y, z * MAST.z];
      for (const side of [-1, 1]) web.line([rung(0.8, side), rung(top, side)], 0.025);
      for (let y = 1.2, i = 0; y < top; y += 0.4, i++)
        web.line([rung(y, -1), rung(y, 1)], 0.014, 0.4);
      leg.box([x * MAST.x, top, z * MAST.z], [4.6, 0.12, 3.2]);
    }
}

function wave(kit: Kit, stand: Stand, roof: Roof, home: Home): void {
  const { front } = stand;
  const { lean } = kit;
  const { d, y: last } = crown(stand);
  const long = front.length;
  const all = lengths(front, 0, long, lean).flatMap((s, i, list) => {
    const next = list[i + 1];
    if (next === undefined) return [s];
    const cut = Math.max(1, Math.round((next - s) / (lean ? 24 : 7)));
    return steps(s, next, cut).slice(0, -1);
  });
  const depths = steps(roof.inner, roof.outer, lean ? 4 : 10);
  // Boards of larch below, sheet above.
  const boards: Stuff = { ...sheet([0.42, 0.25, 0.13]) };
  skin(kit, sheet(home.roof), boards, stand, roof, all, depths, 0.5);
  const at = surface(stand, roof);
  const rim = kit.of(steel(home.steel));
  for (const [dd, out] of [
    [roof.inner, 1],
    [roof.outer, -1],
  ] as const) {
    const list = out > 0 ? all : all.toReversed();
    rim.grid([0, 0.5].map((up) => list.map((s) => point(front, s, dd, roof.height(s, dd) + up))));
  }
  for (const [s, out] of [
    [0, 1],
    [long, -1],
  ] as const) {
    const list = out > 0 ? depths : depths.toReversed();
    rim.grid(
      [0, 0.5].map((up) =>
        list.map((dd) => point(front, s, dd, roof.height(s, dd) + up)).toReversed(),
      ),
    );
  }
  // Ribs of glued wood, each on a column that forks.
  const rib = kit.of(paint([0.36, 0.2, 0.1], 0.6));
  const post = kit.of(steel(home.steel));
  const n = lean ? 16 : 34;
  for (let i = 0; i <= n; i++) {
    const s = 0.4 + (i / n) * (long - 0.8);
    const path = steps(roof.inner + 0.4, roof.outer - 0.4, lean ? 3 : 8).map((dd): V3 => {
      const p = at(s, dd);
      return [p[0], p[1] - 0.3, p[2]];
    });
    rib.bars(path, 0.28, 0.6);
    const knee = point(front, s, d + 1.6, last - 1);
    post.bar(point(front, s, d + 1.6, 0), knee, 0.55);
    for (const dd of [d - 5, d + 4]) {
      const p = at(s, dd);
      post.bar(knee, [p[0], p[1] - 0.5, p[2]], 0.3);
    }
  }
  const band = kit.of(glow(home.accent, home.night), { castsShadow: false });
  band.grid(
    [-0.32, -0.1].map((up) =>
      all
        .toReversed()
        .map((s) => point(front, s, roof.outer + 0.02, roof.height(s, roof.outer) + up)),
    ),
  );
}

/** Beside the water: railing, bollards, lamps. */
function promenade(kit: Kit, home: Home): void {
  const x = 99.4;
  const rails = kit.of(line(home.steel));
  for (const y of [0.45, 0.8, 1.1])
    rails.line(
      [
        [x, y, -96],
        [x, y, 96],
      ],
      y > 1 ? 0.03 : 0.018,
      y > 1 ? 0 : 0.4,
    );
  for (let z = -96, i = 0; z <= 96; z += 2, i++) {
    rails.line(
      [
        [x, 0, z],
        [x, 1.1, z],
      ],
      0.025,
      2,
    );
    if (i % 6 !== 0) continue;
    kit.of(paint([0.05, 0.05, 0.055], 0.5)).lathe(
      [x + 0.3, 0, z + 1],
      [
        [0, 0.2],
        [0.1, 0.16],
        [0.36, 0.15],
        [0.42, 0.26],
        [0.52, 0.24],
        [0.56, 0],
      ],
      kit.lean ? 6 : 10,
    );
    if (i % 12 !== 0) continue;
    kit.of(steel([0.1, 0.11, 0.12])).bar([x - 3, 0, z], [x - 3, 5.2, z], 0.12);
    kit.of(glow([0.7, 0.68, 0.6], [7, 5.2, 3])).lathe(
      [x - 3, 5.1, z],
      [
        [0, 0.12],
        [0.1, 0.24],
        [0.4, 0.24],
        [0.5, 0.05],
      ],
      8,
    );
  }
}

export function buildRoof(kit: Kit, ground: Ground, home: Home, club: Club): void {
  const { kind, stands, banks } = ground;
  for (const stand of stands) {
    const { roof } = stand;
    if (!roof) continue;
    if (kind === "bowl") ring(kit, stand, roof, home);
    else if (kind === "canopy") sails(kit, stand, roof, home);
    else if (kind === "harbour") wave(kit, stand, roof, home);
    else
      sheds(
        kit,
        stand,
        roof,
        home,
        stand === stands[0] ? club.stadium.name : stand === stands[2] ? club.name : null,
      );
  }
  for (const bank of banks) {
    if (kind === "tight") fixture(kit, bank, 10, 6, home);
    else {
      fixture(kit, bank, 5, 2, home);
      const [x, y, z] = bank.at;
      if (!kit.lean)
        kit.of(line(home.steel)).line(
          [
            [x, y, z],
            [x, y + 0.75, z],
          ],
          0.05,
        );
    }
  }
  if (kind === "tight") masts(kit, home);
  if (kind === "harbour") promenade(kit, home);
}
