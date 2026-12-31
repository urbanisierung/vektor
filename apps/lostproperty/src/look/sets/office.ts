import { Model } from "../kit";
import { carton, chair, door, hanging, jar, pane, shelves, side, sign, table, wall, wallClock } from "../shapes"; // prettier-ignore
import type { Set } from "../stage";

export function office(s: Set): void {
  const { kit, m } = s;
  s.air({ sun: [-0.7, 0.55, 0.5], sunHex: 0xa8c4ff, sunPower: 0.35, ambient: 0x98a0b8, ambientPower: 0.5, fog: 0x1a1a28, exposure: 1.12 }); // prettier-ignore
  const paper = kit.of("wall", 0x4f8a80);
  const boards = kit.of("wood", 0x6b4228);
  const dark = kit.of("wood", 0x4a2c1c);
  const brass = kit.brass();
  // The room: a wall behind, one on each side, and boards below.
  m.box(kit.of("planks", 0xa8764a), 0, -0.2, 0.6, 16, 0.2, 11);
  wall(m, paper, -7, 7, -4, 5.4, [
    [3, 1.4, 0, 2.5],
    [-5.3, 1.5, 1.35, 1.9],
  ]);
  side(m, paper, -7, -4, 4.6, 5.4, [[-0.6, 1.4, 0, 2.5]]);
  side(m, paper, 7, -4, 4.6, 5.4);
  for (const [x, w] of [
    [-6.55, 0.9],
    [-3.5, 1.9],
    [-1.1, 6.6],
    [5.5, 3],
  ] as const) {
    m.box(boards, x, 0, -3.96, w, 1.15, 0.08);
    m.box(dark, x, 1.15, -3.94, w, 0.08, 0.14, 0.02);
  }
  m.box(dark, 0, 0, -3.95, 14, 0.18, 0.12);
  for (const x of [-7, 7]) {
    const at = x + (x < 0 ? 0.04 : -0.04);
    m.box(boards, at, 0, 2.3, 0.08, 1.15, 4.4).box(dark, at, 1.15, 2.3, 0.14, 0.08, 4.4, 0.02);
    m.box(boards, at, 0, -2.7, 0.08, 1.15, 2.6).box(dark, at, 1.15, -2.7, 0.14, 0.08, 2.6, 0.02);
  }
  for (const x of [-4.4, 1.9]) m.box(dark, x, 0, -3.9, 0.22, 5.4, 0.22, 0.03);
  m.box(dark, 0, 5.1, -3.86, 14, 0.32, 0.3, 0.04);

  // Doors.
  const night = kit.glow(0x35507c, 0.7);
  m.add(door(kit, { wood: kit.of("wood", 0xb8562e), frame: dark, h: 2.42 }), 3, 0, -4);
  kit.board(kit.painted(384, 96, sign(["THE SHELVES", "^please close, things get out"], "#f3e2b8", "#5a2418", "#d9a648")), 3, 2.98, -3.78, 1.7, 0.42); // prettier-ignore
  m.add(door(kit, { wood: kit.of("wood", 0x2f6a78), frame: dark, pane: night, h: 2.42 }), -7, 0, -0.6, Math.PI / 2); // prettier-ignore

  // The window. At night there is a clerk behind it.
  const frame = kit.of("wood", 0xe8dcc0);
  s.part(pane(frame, kit.glow(0x4f78b8, 0.9), 1.4, 1.8), -5.3, 1.4, -4, (n) => !n.fact("act5"));
  s.part(pane(frame, kit.glass(0x20304a, 0.35), 1.4, 1.8), -5.3, 1.4, -4, (n) => n.fact("act5"));
  m.box(kit.glow(0x0c1424, 1), -5.3, 0.8, -6, 3, 3.4, 0.1);
  // Ice flowers.
  const ice = kit.glow(0xc8e0ff, 1.1);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 0.1 + 0.035 * (i % 5);
    m.ball(ice, -5.3 + (i % 2 ? 1 : -1) * (0.66 - ((i * 7) % 10) * 0.035), 1.44 + ((i * 13) % 26) * 0.012 + (i % 7 === 0 ? 1.4 : 0), -3.98 + Math.sin(a) * 0.004, r * 0.36, [1, 0.7, 0.12], 6); // prettier-ignore
  }

  // The counter.
  const front = kit.of("wood", 0x8a4f2c);
  m.box(front, -1.3, 0, -1.35, 5.7, 1.0, 0.85);
  m.box(dark, -1.3, 0, -1.3, 5.8, 0.14, 0.9);
  m.box(kit.of("wood", 0xb87440), -1.3, 1.0, -1.35, 6, 0.08, 1.08, 0.025);
  for (let i = 0; i < 6; i++) m.box(dark, -3.68 + i * 0.95, 0.24, -0.915, 0.78, 0.62, 0.03, 0.01).box(front, -3.68 + i * 0.95, 0.31, -0.9, 0.62, 0.48, 0.03, 0.012); // prettier-ignore
  kit.board(kit.painted(512, 96, sign(["LOST PROPERTY"], "#f6dfa4", "#3a1f16", "#d9a648")), -1.3, 0.56, -0.86, 2.4, 0.46); // prettier-ignore
  // Behind it, things that nobody has filed yet.
  m.add(shelves(kit, 2.1, 1.05, 2, 11), -3.2, 0, -3.6);
  m.add(shelves(kit, 1.5, 1.05, 2, 12), 0.9, 0, -3.6);

  const [bx, by, bz] = s.at("bell");
  m.turned(dark, bx, 1.08, bz, [[0, 0.01], [0, 0.12], [0.03, 0.11], [0.03, 0.01]]); // prettier-ignore
  m.turned(brass, bx, by - 0.09, bz, [[0, 0.115], [0.02, 0.11], [0.08, 0.06], [0.095, 0.012], [0.125, 0.012], [0.13, 0.001]]); // prettier-ignore
  s.part(new Model().add(sheet(s, ["BACK IN", "FIVE MINUTES"], 0.46, 0.26), 0, 0.2, 0.1, 0, 1, -0.12), bx, by - 0.1, bz, (n) => n.fact("patience.lost") && !n.fact("act2")); // prettier-ignore

  const [lx, ly, lz] = s.at("ledger");
  const book = new Model();
  book.box(kit.of("cloth", 0x6a2430), 0, 0, 0, 0.86, 0.05, 0.6, 0.01);
  for (const a of [-1, 1])
    book.box(kit.of("paper", 0xf4e8cc), a * 0.205, 0.05, 0, 0.4, 0.06, 0.55, 0.02);
  for (let i = 0; i < 9; i++) for (const a of [-1, 1]) book.box(kit.plain(0x4a5a8a, 0.9), a * 0.205, 0.111, -0.2 + i * 0.05, 0.3 - ((i * 7) % 4) * 0.03, 0.002, 0.008); // prettier-ignore
  m.add(book, lx, ly - 0.12, lz, 0.08);
  m.turned(kit.plain(0x1a2438, 0.2), lx + 0.62, 1.08, lz - 0.1, [[0, 0.01], [0, 0.06], [0.07, 0.06], [0.09, 0.035], [0.11, 0.035]]); // prettier-ignore
  m.pipe(kit.plain(0xf4f0e8, 0.8), [[lx + 0.62, 1.15, lz - 0.1], [lx + 0.72, 1.42, lz - 0.16]], 0.012, 5); // prettier-ignore

  // The box.
  const [px, py, pz] = s.at("parcel");
  const box = (tag: string): Model => {
    const b = carton(kit, 0.74, 0.5, 0.56, 0xc89a62, false);
    b.add(
      sheet(s, tag === "goods" ? ["FORGOOD", "^one way"] : ["TOMORROW", "^one"], 0.38, 0.22),
      0.1,
      0.26,
      0.29,
    );
    return b;
  };
  const light = kit.glow(0xffd070, 5);
  const crack = new Model().box(light, 0, 0.49, 0, 0.5, 0.012, 0.36);
  const lid = s.part(box(""), px, py - 0.34, pz, (n) => !n.fact("act5") || (n.fact("sharpe.doubt") && !n.fact("finished"))); // prettier-ignore
  s.part(box("goods"), px, py - 0.34, pz, (n) => n.fact("act5") && !n.fact("sharpe.doubt"));
  s.part(crack, px, py - 0.33, pz, (n) => !n.fact("finished"));
  s.tick(({ time }) => {
    // Now and then something moves in it.
    const t = time % 5.3;
    const k = t < 0.5 ? Math.sin(t * 44) * 0.025 : 0;
    if (s.parts.find((p) => p.slot === lid)) kit.put(lid, px, py - 0.34 + Math.abs(k) * 0.3, pz, k, 0, k * 0.8);
  }); // prettier-ignore

  // The number machine at the end of the counter.
  const [nx, ny, nz] = s.at("numbers");
  const red = kit.of("metal", 0xc8433a);
  m.box(red, nx, 1.08, nz, 0.42, 0.5, 0.34, 0.05).box(brass, nx, 1.08, nz, 0.48, 0.05, 0.4, 0.01);
  m.disc(kit.plain(0xf4ecd8, 0.5), nx, ny + 0.02, nz + 0.172, 0.13, 0.02, 20);
  m.pipe(brass, [[nx + 0.22, 1.3, nz], [nx + 0.32, 1.34, nz], [nx + 0.34, 1.55, nz + 0.02]], 0.016).ball(red, nx + 0.34, 1.58, nz + 0.02, 0.04); // prettier-ignore
  m.box(kit.of("paper", 0xfaf3de), nx, 1.1, nz + 0.2, 0.1, 0.012, 0.1);
  for (const [n, name] of [
    ["28", ""],
    ["29", "n29"],
    ["30", "n30"],
    ["31", "n31"],
  ] as const) {
    const later = { "28": "n29", "29": "n30", "30": "n31", "31": "act2" }[n];
    const p = new Model();
    p.add(sheet(s, [n], 0.2, 0.18, "#7a1f18", "#f7f0dc"), 0, 0, 0);
    s.part(p, nx, ny + 0.02, nz + 0.187, (now) => (name === "" || now.fact(name)) && (!now.fact(later) || n === "31")); // prettier-ignore
  }

  // Hephzibah.
  const [ox, , oz] = s.at("boiler");
  const iron = kit.of("metal", 0x3b4048);
  const b = new Model();
  b.turned(iron, 0, 0, 0, [[0.0, 0.01], [0, 0.98], [0.12, 0.98], [0.16, 0.86], [0.5, 0.95], [1.4, 1.0], [2.0, 0.9], [2.35, 0.62], [2.5, 0.3], [2.5, 0.01]], 26); // prettier-ignore
  for (const y of [0.52, 1.36, 1.98]) b.turned(brass, 0, y, 0, [[0, 0.8], [0, 1.02 - Math.abs(y - 1.36) * 0.1], [0.06, 1.02 - Math.abs(y - 1.36) * 0.1], [0.06, 0.8]], 26); // prettier-ignore
  for (let i = 0; i < 18; i++) b.ball(brass, Math.sin(i * 0.349) * 1.0, 0.44, Math.cos(i * 0.349) * 1.0, 0.03, [1, 1, 1], 6); // prettier-ignore
  b.disc(iron, 0, 0.92, 0.93, 0.44, 0.16, 26).ring(brass, 0, 0.92, 1.01, 0.44, 0.026, 26);
  for (const a of [-1, 1]) b.disc(brass, a * 0.42, 1.68, 0.86, 0.17, 0.12, 20).disc(kit.plain(0xf4ecd8, 0.4), a * 0.42, 1.68, 0.9, 0.135, 0.1, 20); // prettier-ignore
  b.pipe(
    iron,
    [
      [0, 2.4, 0],
      [0, 3.6, 0],
      [0.1, 4.1, -0.1],
      [0.7, 4.4, -0.3],
      [2.2, 4.5, -0.4],
    ],
    0.24,
    14,
  );
  b.pipe(
    brass,
    [
      [-0.8, 1.9, 0.2],
      [-1.1, 2.3, 0.1],
      [-1.1, 3, -0.4],
      [-1.1, 5.4, -0.6],
    ],
    0.05,
    8,
  );
  b.pipe(
    brass,
    [
      [0.75, 0.5, 0.5],
      [1.1, 0.5, 0.7],
      [1.1, 0.02, 0.8],
    ],
    0.05,
    8,
  );
  m.add(b, ox, 0, oz, -0.35);
  kit.board(kit.painted(384, 80, sign(["HEPHZIBAH"], "#f6dfa4", "#23262c", "#d9a648")), ox - 0.33, 2.22, oz + 0.86, 0.95, 0.2, -0.35, 0.28); // prettier-ignore
  const eye = (k: number): Model => new Model().box(kit.plain(0x1a1214, 0.4), 0, -0.004, 0, 0.018, 0.115 * k, 0.01); // prettier-ignore
  const needles = [kit.mover(eye(1)), kit.mover(eye(1))];
  // The grate: dark, then fire, and she has a mouth.
  const cold = new Model();
  for (let i = 0; i < 5; i++)
    cold.box(kit.plain(0x0c0c10, 0.9), -0.24 + i * 0.12, -0.16, 0, 0.06, 0.32, 0.02);
  const hot = new Model();
  for (let i = 0; i < 5; i++)
    hot.box(kit.glow(0xff7a28, 9), -0.24 + i * 0.12, -0.16, 0, 0.06, 0.32, 0.02);
  const [gx, gz] = [ox - Math.sin(0.35) * 1.03, oz + Math.cos(0.35) * 1.03];
  const [coldSlot, hotSlot] = [kit.mover(cold), kit.mover(hot, false)];
  const fire = s.light({ at: [gx - 0.2, 0.95, gz + 0.45], hex: 0xff8a3a, power: 26, range: 8 });
  const shine = s.light({
    at: [ox - 1.2, 2.6, oz + 1.6],
    hex: 0xffa860,
    power: 16,
    range: 9,
    dry: true,
  });
  let warmth = 0;
  s.tick(({ dt, time, fact, since }) => {
    warmth += ((fact("boiler") ? 1 : 0) - warmth) * Math.min(1, dt * 1.2);
    const on = fact("boiler");
    kit[on ? "hide" : "put"](coldSlot, gx, 0.92, gz, -0.35);
    if (on) kit.put(hotSlot, gx, 0.92, gz, -0.35, 0, 0, 1, 0.86 + 0.14 * Math.sin(time * 11), 1);
    else kit.hide(hotSlot);
    const flicker = warmth * (0.9 + 0.1 * Math.sin(time * 9.3) + 0.07 * Math.sin(time * 17));
    fire(flicker);
    shine(flicker);
    const cross = on ? 0.55 : 0;
    needles.forEach((slot, i) => {
      const a = i ? 0.42 : -0.42;
      const [x, z] = [ox + a * Math.cos(0.35) - 0.965 * Math.sin(0.35), oz + a * Math.sin(0.35) + 0.965 * Math.cos(0.35)]; // prettier-ignore
      kit.put(slot, x, 1.62, z, -0.35, 0, (i ? -1 : 1) * cross + 0.06 * Math.sin(time * 5 + i));
    });
    if (since("steam") < 1.4) s.puff(ox - 1.1, 2.6, oz, -1.2, 0.6, 1.2, dt * 20);
    else if (on && Math.random() < dt * 0.7) s.puff(ox - 1.1, 2.7, oz, -0.4, 0.5, 0.3, 1);
  }); // prettier-ignore

  // On the wall.
  const [rx, ry] = s.at("rules");
  kit.board(kit.painted(384, 288, sign(["REGULATIONS", "^One. Everything that is lost arrives.", "^Two. It goes back to whoever can describe it.", "^Three. What nobody claims goes to Forgood."], "#2f2a3a", "#f4e6c2", "#8a5a34")), rx, ry, -3.9, 1.35, 1.0); // prettier-ignore
  m.box(dark, rx, ry - 0.56, -3.98, 1.5, 1.12, 0.06);
  const [cx, cy] = s.at("calendar");
  m.box(kit.of("cloth", 0xc8433a), cx, cy + 0.12, -3.97, 0.5, 0.2, 0.08, 0.01);
  for (const [t, from, till] of [["31", "", "calendar"], ["31", "calendar", "none"]] as const) s.part(sheet(s, [t, "^December"], 0.44, 0.42), cx, cy - 0.09, from ? -3.925 : -3.92, (n) => (!from || n.fact(from)) && !n.fact(till)); // prettier-ignore
  wallClock(kit, m, s.at("clock")[0], s.at("clock")[1], -3.98, 0.42, 11 + 55 / 60);
  const [ix, iy] = s.at("signnail");
  m.box(brass, ix, iy + 0.21, -3.93, 0.03, 0.03, 0.08);
  s.part(sheet(s, ["BACK IN", "FIVE MINUTES"], 0.62, 0.34), ix, iy, -3.93, (n) => !n.fact("sign.taken")); // prettier-ignore

  const [hx, hy] = s.at("coats");
  m.box(dark, hx, hy + 0.3, -3.95, 1.0, 0.14, 0.06, 0.01);
  for (const a of [-0.32, 0, 0.32]) m.pipe(brass, [[hx + a, hy + 0.36, -3.92], [hx + a, hy + 0.34, -3.8], [hx + a, hy + 0.42, -3.77]], 0.014); // prettier-ignore
  const scarf = kit.of("cloth", 0xe0a030);
  m.box(scarf, hx - 0.36, hy - 0.45, -3.82, 0.12, 0.82, 0.04, 0.01).box(scarf, hx - 0.26, hy - 0.25, -3.81, 0.1, 0.62, 0.04, 0.01); // prettier-ignore
  m.turned(kit.of("cloth", 0x1f3550), hx, hy + 0.2, -3.78, [[0, 0.01], [0, 0.15], [0.06, 0.15], [0.09, 0.19], [0.13, 0.17], [0.14, 0.01]]); // prettier-ignore
  m.box(kit.of("cloth", 0x3f9a5a), hx + 0.32, hy - 0.2, -3.8, 0.045, 0.56, 0.012).box(kit.of("cloth", 0x3f9a5a), hx + 0.37, hy - 0.05, -3.8, 0.04, 0.4, 0.012, 0, 0.1); // prettier-ignore

  // A table with somebody's tea on it, and what is under it.
  table(m, kit.of("wood", 0x9a5f38), 4.7, 0, 1.35, 1.7, 0.82, 1);
  m.add(chair(kit, 0x7a4a2c, 0xc8433a), 3.35, 0, 1.6, 1.2);
  m.turned(kit.plain(0xf4ecd8, 0.3), 4.4, 0.82, 1.5, [[0, 0.01], [0, 0.11], [0.015, 0.12], [0.02, 0.04], [0.09, 0.07], [0.09, 0.06], [0.03, 0.03]]); // prettier-ignore
  m.add(carton(kit, 0.4, 0.26, 0.3, 0x4a6a9a), 5.1, 0.82, 1.25, 0.4);
  m.add(jar(kit, 0.09, 0.26, kit.glow(0x8ad07a, 1.4)), 4.75, 0.82, 1.1);
  const grey = new Model().ball(kit.of("cloth", 0x9a9aa2), 0, 0.09, 0, 0.1, [1.1, 0.9, 1], 14).ring(kit.of("cloth", 0x6a6a74), 0, 0.09, 0, 0.1, 0.012, 20, true); // prettier-ignore
  s.part(grey, 4.6, 0, 1.55, (n) => n.fact("patience.lost") && !n.fact("patience.taken"));

  // One glove after the other.
  const [gvx, , gvz] = s.at("gloves");
  m.turned(kit.of("cloth", 0xa8784a, { tiling: 4 }), gvx, 0, gvz, [[0, 0.01], [0, 0.4], [0.42, 0.52], [0.44, 0.56], [0.47, 0.52], [0.4, 0.46], [0.3, 0.01]], 22); // prettier-ignore
  const wool = [0xc8433a, 0x3f8a5a, 0xe0a030, 0x4a6a9a, 0xe8d8c0, 0x8a4a7a, 0x2f7a78];
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4;
    const r = 0.36 * Math.sqrt((i % 9) / 9);
    m.add(mitten(s, wool[i % wool.length]!), gvx + Math.sin(a) * r, 0.44 + 0.13 * (1 - r) + (i % 3) * 0.05, gvz + Math.cos(a) * r, a, 1, 0.9 + (i % 4) * 0.2, i); // prettier-ignore
  }
  // A rug, so that one's feet have something to come to.
  m.turned(kit.of("cloth", 0xb8453a), 0.6, 0.0, 1.5, [[0.012, 0.01], [0.015, 1.7], [0, 1.72]].toReversed() as [number, number][], 40); // prettier-ignore
  m.turned(
    kit.of("cloth", 0xe8c888),
    0.6,
    0.004,
    1.5,
    [
      [0, 1.42],
      [0.016, 1.4],
      [0.016, 1.28],
      [0, 1.26],
    ],
    40,
  );
  // A suitcase left on top of the shelf, and a birdcage that has something to say.
  m.add(hanging(kit, 0x2f7a68, 2.4, 1.15), -2.6, 3.0, -0.7).add(hanging(kit, 0x2f7a68, 2.4, 1.15), 0.6, 3.0, -0.7); // prettier-ignore
  s.light({ at: [-2.6, 2.9, -0.6], hex: 0xffb866, power: 34, range: 9 });
  s.light({ at: [0.6, 2.9, -0.6], hex: 0xffb866, power: 34, range: 9 });
  s.light({ at: [-3.5, 7, 8], to: [0, 0.4, -1], hex: 0xffdcb0, power: 640, range: 24, wide: 0.62, shadow: true, dry: true }); // prettier-ignore
  s.light({ at: [-5.3, 2.4, -3.2], hex: 0x7aa8ff, power: 12, range: 6, dry: true });
}
/** A card with words, both a board and a picture. */
export function sheet(
  s: Set,
  lines: readonly string[],
  w: number,
  h: number,
  ink = "#3a2430",
  paper = "#f8efd8",
): Model {
  // prettier-ignore
  const m = new Model();
  const mat = s.kit.painted(256, Math.max(16, Math.round((256 * h) / w / 16) * 16), sign(lines, ink, paper, "#b8863a")); // prettier-ignore
  m.copies.push([mat, { vertices: new Float32Array([[-w / 2, -h / 2, 0, 0, 0, 1, 0, 1], [w / 2, -h / 2, 0, 0, 0, 1, 1, 1], [w / 2, h / 2, 0, 0, 0, 1, 1, 0], [-w / 2, h / 2, 0, 0, 0, 1, 0, 0]].flat()), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) }]); // prettier-ignore
  m.box(s.kit.of("paper", 0xe8dcc0), 0, -h / 2, -0.012, w, h, 0.018);
  return m;
}
export function mitten(s: Set, hex: number): Model {
  const wool = s.kit.of("cloth", hex);
  return new Model().ball(wool, 0, 0.13, 0, 0.085, [0.9, 1.35, 0.45], 10).ball(wool, 0.075, 0.09, 0, 0.036, [0.9, 1.5, 0.8], 7).turned(s.kit.of("cloth", 0xf0e4cc), 0, -0.03, 0, [[0, 0.01], [0, 0.066], [0.07, 0.062], [0.07, 0.01]], 10); // prettier-ignore
}
