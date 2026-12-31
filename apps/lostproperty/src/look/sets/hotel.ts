/** The Grand Hotel Meanwhile: lobby, winter garden, corridor, and the room of somebody who left. */
import type { V3 } from "@vektor/shell";
import { Chance } from "../../core/chance";
import { Model } from "../kit";
import { chair, dial, door, hanging, palm, pane, roundTable, side, sign, suitcase, table, wall } from "../shapes"; // prettier-ignore
import type { Set } from "../stage";
import { sheet } from "./office";
import { snowfall } from "./outside";
import { frieze, portrait, rug, stageLight } from "./town";

export function lobby(s: Set): void {
  const { kit, m } = s;
  s.air({ ambient: 0xb09a90, ambientPower: 0.42, fog: 0x2a1820, exposure: 1.12 });
  const paper = kit.of("wall", 0x9a3a48);
  const cream = kit.of("wood", 0xf0e0c0);
  const oak = kit.of("wood", 0x7a4a2c);
  const dark = kit.of("wood", 0x4a2a1c);
  const gold = kit.brass(0xe0ac48, 0.35);
  const red = kit.of("cloth", 0xb8322a);
  m.box(kit.of("tile", 0xd0c0b0), 0, -0.2, 0.6, 16, 0.2, 11);
  wall(m, paper, -7, 7, -4, 6.6, [[0.8, 1.9, 0, 3]]);
  side(m, paper, -7, -4, 4.6, 6.6, [[0.4, 1.8, 0, 2.7]]);
  side(m, paper, 7, -4, 4.6, 6.6, [[-0.2, 1.8, 0, 2.7]]);
  frieze(m, cream, kit.of("wood", 0xd8c09a), -7, 7, -4, 1.2, [[0.8, 2]]);
  m.box(cream, 0, 4.7, -3.84, 14, 0.36, 0.34, 0.05).box(gold, 0, 4.62, -3.7, 14, 0.07, 0.1, 0.02);
  for (const x of [-1.35, 2.75, 6.6]) m.box(cream, x, 0, -3.88, 0.36, 4.7, 0.24, 0.03).box(gold, x, 4.36, -3.8, 0.46, 0.16, 0.28, 0.03); // prettier-ignore
  // The lift: a cage in a gilded frame, and an arrow above it that knows only two places.
  const [lx] = s.at("liftdoor");
  const shaft = kit.of("wood", 0x6a3a2a);
  m.box(kit.plain(0x161016, 1), lx, 0, -6.2, 2.4, 4, 0.1).box(shaft, lx - 1.05, 0, -5.1, 0.1, 3.4, 2).box(shaft, lx + 1.05, 0, -5.1, 0.1, 3.4, 2); // prettier-ignore
  for (const a of [-1, 1]) m.box(gold, lx + a * 1.02, 0, -3.92, 0.18, 3.1, 0.26, 0.04);
  m.box(gold, lx, 3, -3.92, 2.3, 0.18, 0.26, 0.04);
  const half = Array.from(
    { length: 15 },
    (_, i) => [-Math.cos((i / 14) * Math.PI) * 0.75, Math.sin((i / 14) * Math.PI) * 0.75] as const,
  );
  m.cut(cream, lx, 3.18, -3.94, half, 0.08).ring(gold, lx, 3.18, -3.88, 0.05, 0.04, 10);
  for (let i = 0; i < 5; i++)
    m.ball(
      dark,
      lx - Math.cos(0.5 + i * 0.535) * 0.6,
      3.18 + Math.sin(0.5 + i * 0.535) * 0.6,
      -3.89,
      0.035,
      [1, 1, 0.4],
      7,
    );
  const arrow = kit.mover(new Model().box(kit.plain(0x7a1f18, 0.5), 0, 0, 0, 0.04, 0.55, 0.02));
  const cab = new Model();
  cab.box(shaft, 0, 0, -1.7, 1.9, 2.9, 0.06).box(red, 0, 0, -0.85, 1.9, 0.06, 1.7).box(kit.glow(0xffd8a0, 3), 0, 2.72, -0.85, 1.0, 0.05, 0.8).box(kit.glass(0xe0e8f0, 0.4), 0, 1.1, -1.65, 1.2, 1.3, 0.02).box(gold, 0, 0.98, -1.6, 1.8, 0.06, 0.06); // prettier-ignore
  const cabin = kit.mover(cab);
  const gate = new Model();
  for (let i = 0; i < 6; i++) gate.box(gold, -0.42 + i * 0.165, 0, 0, 0.03, 2.9, 0.03);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) gate.add(new Model().box(gold, 0, -0.24, 0, 0.018, 0.5, 0.014), -0.34 + i * 0.165, 0.3 + k * 0.46, 0.01, 0, 1, 0, (k + i) % 2 ? 0.33 : -0.33); // prettier-ignore
  const gates = [kit.mover(gate), kit.mover(gate)];
  let up = -1;
  const inside = s.light({ at: [lx, 2.3, -4.6], hex: 0xffd8a0, power: 12, range: 4 });
  s.tick(({ dt, fact, time }) => {
    const want = fact("lift") ? 1 : 0;
    up = up < 0 ? want : up + Math.sign(want - up) * Math.min(Math.abs(want - up), dt * 0.4);
    kit.put(cabin, lx, 2.7 * (1 - up) + (fact("lift") ? 0 : 0.01 * Math.sin(time * 9)), -4.1);
    inside(up);
    kit.put(arrow, lx, 3.2, -3.86, 0, 0, 1.05 - up * 2.1);
    const open = Math.max(0, up - 0.6) * 2.5;
    gates.forEach((slot, i) => kit.put(slot, lx + (i ? 1 : -1) * (0.47 + open * 0.36), 0, -4.0, 0, 0, 0, 1 - open * 0.75, 1, 1)); // prettier-ignore
  });
  // Reception.
  m.box(oak, -4.1, 0, -1.6, 4.8, 1.05, 0.75, 0.02).box(kit.of("stone", 0xf0e4d4), -4.1, 1.05, -1.58, 5, 0.08, 0.95, 0.03).box(dark, -4.1, 0, -1.56, 4.86, 0.16, 0.8); // prettier-ignore
  for (let i = 0; i < 6; i++) m.box(gold, -6.08 + i * 0.79, 0.28, -1.21, 0.64, 0.6, 0.02, 0.01).box(oak, -6.08 + i * 0.79, 0.31, -1.2, 0.58, 0.54, 0.03, 0.012); // prettier-ignore
  kit.board(
    kit.painted(384, 72, sign(["RECEPTION"], "#f6e2b0", "#4a1f1a", "#d9a648")),
    -4.1,
    0.58,
    -1.16,
    1.9,
    0.34,
  );
  const [kx, ky] = s.at("keyboard");
  m.box(oak, kx, ky - 0.8, -3.9, 2.9, 1.65, 0.16, 0.03).box(
    dark,
    kx,
    ky + 0.85,
    -3.86,
    3.1,
    0.1,
    0.26,
    0.02,
  );
  for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
    const [x, y] = [kx - 1.24 + c * 0.31, ky + 0.42 - r * 0.38];
    m.box(dark, x, y, -3.81, 0.27, 0.32, 0.03, 0.01);
    if ((r * 9 + c * 5) % 7 > 1) m.ball(gold, x, y + 0.24, -3.77, 0.018, [1, 1, 1], 5).box(gold, x, y + 0.1, -3.77, 0.02, 0.13, 0.012).ring(gold, x, y + 0.08, -3.77, 0.03, 0.009, 8).box(red, x + 0.04, y + 0.02, -3.77, 0.05, 0.1, 0.014); // prettier-ignore
    else if ((r + c) % 2) m.box(kit.of("paper", 0xf4ecd8), x, y + 0.02, -3.78, 0.17, 0.12, 0.02);
  } // prettier-ignore
  kit.board(kit.painted(512, 72, sign(["YOU WERE HERE IN THE MEANWHILE"], "#ffe9b0", "#5a1f28", "#d9a648")), kx, 3.78, -3.92, 3.4, 0.46); // prettier-ignore
  const [bx, , bz] = s.at("guestbook");
  m.add(new Model().box(kit.of("cloth", 0x2f5a4a), 0, 0, 0, 0.66, 0.05, 0.46, 0.01).box(kit.of("paper", 0xf4ecd8), -0.16, 0.05, 0, 0.3, 0.05, 0.42, 0.015).box(kit.of("paper", 0xf4ecd8), 0.16, 0.05, 0, 0.3, 0.05, 0.42, 0.015), bx, 1.13, bz, 0.1, 1, 0.14); // prettier-ignore
  m.turned(
    gold,
    -3.3,
    1.13,
    -1.35,
    [
      [0, 0.11],
      [0.02, 0.1],
      [0.08, 0.05],
      [0.1, 0.01],
    ],
    14,
  );
  // The goldfish.
  const [gx, , gz] = s.at("goldfish");
  m.turned(kit.glass(0xc8ecf8, 0.35), gx, 1.13, gz, [[0, 0.1], [0.05, 0.2], [0.18, 0.25], [0.32, 0.2], [0.38, 0.13], [0.4, 0.16]], 20).turned(kit.of("sand", 0xe8d090), gx, 1.14, gz, [[0, 0.01], [0, 0.14], [0.04, 0.17], [0.05, 0.01]], 14).pipe(kit.of("leaf", 0x3f9a5a), [[gx - 0.08, 1.18, gz], [gx - 0.1, 1.28, gz], [gx - 0.07, 1.38, gz]], 0.012, 5); // prettier-ignore
  const fish = kit.mover(new Model().ball(kit.glow(0xff8a28, 1.4), 0, 0, 0, 0.05, [0.6, 0.9, 1.5], 10).cut(kit.glow(0xffa040, 1.2), 0, 0, -0.1, [[-0.006, -0.02], [0.006, -0.02], [0.02, 0.05], [-0.02, 0.05]], 0.05)); // prettier-ignore
  s.tick(({ time }) => {
    const a = time * 0.8 + 0.6 * Math.sin(time * 0.5);
    kit.put(
      fish,
      gx + Math.sin(a) * 0.12,
      1.33 + 0.03 * Math.sin(time * 0.9),
      gz + Math.cos(a) * 0.12,
      a + 1.57,
    );
  });
  // The cloakroom: Grote's kingdom.
  m.box(oak, 4.9, 0, -1.6, 3.4, 1.0, 0.7, 0.02).box(dark, 4.9, 1.0, -1.58, 3.55, 0.08, 0.85, 0.03).box(dark, 4.9, 0, -1.56, 3.44, 0.14, 0.74); // prettier-ignore
  kit.board(
    kit.painted(384, 72, sign(["CLOAKROOM"], "#f6e2b0", "#2f3a4a", "#d9a648")),
    4.9,
    0.56,
    -1.23,
    1.7,
    0.34,
  );
  m.pipe(
    gold,
    [
      [3.2, 2.35, -3.4],
      [6.6, 2.35, -3.4],
    ],
    0.03,
    7,
  );
  const c = new Chance(9);
  for (let i = 0; i < 15; i++) {
    const x = 3.35 + i * 0.22;
    const cloth = kit.of(
      "cloth",
      [0x3a4a6a, 0x7a5a3a, 0x2f5a4a, 0x8a3a4a, 0x4a4450, 0xc88a3a][c.below(6)]!,
    );
    const h = 1.1 + c.next() * 0.4;
    m.add(new Model().turned(cloth, 0, 0, 0, [[-h, 0.17], [-0.5, 0.13], [-0.08, 0.13], [0, 0.03]], 9), x, 2.24, -3.4, c.next(), 1).pipe(gold, [[x, 2.25, -3.4], [x, 2.36, -3.4]], 0.01, 4); // prettier-ignore
  }
  m.box(oak, 4.9, 2.7, -3.6, 3.5, 0.06, 0.6);
  for (let i = 0; i < 7; i++) {
    const hat = [0x2a2a34, 0x7a4a2c, 0x3f6a5a, 0x8a3a4a][i % 4]!;
    m.turned(kit.of("cloth", hat), 3.5 + i * 0.47, 2.76, -3.55, [[0, 0.01], [0, 0.21], [0.02, 0.21], [0.03, 0.13], [i % 3 ? 0.18 : 0.32, 0.12], [i % 3 ? 0.2 : 0.33, 0.01]], 14); // prettier-ignore
  }
  // Palm, trolley, rug, doors.
  const [px, , pz] = s.at("lobbypalm");
  palm(kit, m, px, 0, pz, 2.1, 3, 0x2f6a78);
  const [tx, , tz] = s.at("trolley");
  const cart = new Model()
    .box(gold, 0, 0.18, 0, 1.3, 0.05, 0.75, 0.02)
    .box(red, 0, 0.23, 0, 1.22, 0.03, 0.67);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      cart.ball(kit.plain(0x23202a, 0.6), a * 0.55, 0.09, b * 0.3, 0.09, [0.5, 1, 1], 9);
  for (const b of [-0.3, 0.3]) cart.pipe(gold, [[-0.6, 0.2, b], [-0.6, 1.3, b], [-0.35, 1.75, b], [0.35, 1.75, b], [0.6, 1.3, b], [0.6, 0.2, b]], 0.022, 7); // prettier-ignore
  cart.pipe(
    gold,
    [
      [0, 1.75, -0.3],
      [0, 1.75, 0.3],
    ],
    0.022,
    6,
  );
  cart.add(suitcase(kit, 0.8, 0.5, 0.3, 0x7a4a2c), -0.1, 0.26, 0.1).add(suitcase(kit, 0.6, 0.36, 0.26, 0x3f6a8a), 0.05, 0.8, 0.08).turned(kit.of("cloth", 0xe8c8a0), -0.05, 1.16, 0.08, [[0, 0.01], [0, 0.2], [0.18, 0.2], [0.2, 0.22], [0.24, 0.2], [0.24, 0.01]], 16); // prettier-ignore
  m.add(cart, tx, 0, tz, -0.35);
  m.box(red, 0.8, 0, -0.6, 1.9, 0.014, 6.6).box(gold, -0.1, 0, -0.6, 0.05, 0.017, 6.6).box(gold, 1.7, 0, -0.6, 0.05, 0.017, 6.6); // prettier-ignore
  for (const [x, z, yaw] of [[-7, 0.4, Math.PI / 2], [7, -0.2, -Math.PI / 2]] as const) m.add(door(kit, { w: 1.7, wood: cream, frame: gold, pane: x < 0 ? kit.glow(0x3f64a8, 0.9) : kit.glow(0x8ac078, 1.1), h: 2.6 }), x, 0, z, yaw); // prettier-ignore
  m.add(sheet(s, ["WINTER GARDEN"], 1.5, 0.3, "#ffe9b0", "#2f5a3a"), 6.8, 3.1, -0.2, -Math.PI / 2);
  m.add(chair(kit, 0x7a4a2c, 0x3f7a6a, 1.1), -3.4, 0, 1.9, 0.6, 1.15);
  roundTable(m, oak, dark, -2.5, 0, 2.2, 0.42, 0.62);
  m.turned(
    kit.glow(0xffd090, 1.8),
    -2.5,
    0.92,
    2.2,
    [
      [0, 0.2],
      [0.24, 0.1],
    ],
    14,
  ).post(gold, -2.5, 0.62, 2.2, 0.03, 0.34);
  s.light({ at: [-2.5, 1.0, 2.5], hex: 0xffc070, power: 8, range: 5 });
  // A chandelier of its own.
  const lamp = new Model()
    .ring(gold, 0, 0, 0, 0.7, 0.03, 30, true)
    .pipe(
      gold,
      [
        [0, 0, 0],
        [0, 2, 0],
      ],
      0.02,
      5,
    )
    .ball(gold, 0, 0, 0, 0.12);
  for (let i = 0; i < 8; i++) lamp.ball(kit.glow(0xffe0a8, 5), Math.sin(i * 0.785) * 0.7, 0.13, Math.cos(i * 0.785) * 0.7, 0.085).pipe(gold, [[0, 0.02, 0], [Math.sin(i * 0.785) * 0.7, 0.02, Math.cos(i * 0.785) * 0.7]], 0.014, 4); // prettier-ignore
  m.add(lamp, 0.8, 4.0, -0.6);
  s.light({ at: [0.8, 3.7, -0.4], hex: 0xffc888, power: 54, range: 11 });
  s.light({ at: [-4, 2.9, -2.6], hex: 0xffb870, power: 16, range: 6 });
  s.light({ at: [4.9, 2.6, -2.4], hex: 0xffb870, power: 14, range: 6 });
  stageLight(s, 0xffe4c8, 540);
}

export function garden(s: Set): void {
  const { kit, m } = s;
  s.air({ sun: [0.3, 0.75, 0.5], sunHex: 0xa8c8ff, sunPower: 0.6, sky: 0.5, ambient: 0x88b0a0, ambientPower: 0.36, fog: 0x1c3a3a, fogDensity: 0.01, exposure: 1.12 }); // prettier-ignore
  const white = kit.of("metal", 0xe8f0e4);
  const leaf = kit.of("leaf", 0x3f8a52);
  const deep = kit.of("leaf", 0x2a6a48);
  const gold = kit.brass();
  const night = kit.glass(0x6a90c0, 0.2);
  m.box(kit.of("tile", 0xc0c8b0), 0, -0.2, 0.6, 18, 0.2, 11);
  m.box(kit.of("snow", 0xdfe8fa), 0, -0.5, -12, 60, 0.4, 16);
  // Iron and glass, and the night with its snow behind it.
  m.box(kit.of("brick", 0xa86a58), 0, 0, -4, 15, 0.7, 0.3).box(
    white,
    0,
    0.7,
    -4,
    15,
    0.1,
    0.4,
    0.03,
  );
  for (let i = 0; i <= 10; i++) {
    const x = -7 + i * 1.4;
    m.box(white, x, 0.7, -4, 0.08, 3.5, 0.1).pipe(white, [[x, 4.2, -4], [x * 0.95, 4.9, -3.7], [x * 0.86, 5.6, -2.9], [x * 0.8, 6.1, -1.5]], 0.045, 6); // prettier-ignore
    if (i < 10) m.box(night, x + 0.7, 0.8, -4.02, 1.32, 3.4, 0.02).cut(white, x + 0.7, 3.7, -4, [[-0.68, 0.5], [-0.68, 0.36], [-0.4, 0.1], [0, 0], [0.4, 0.1], [0.68, 0.36], [0.68, 0.5]].map(([a, b]) => [a!, 0.5 - b!] as const).toReversed(), 0.04); // prettier-ignore
  }
  for (const y of [2.2, 4.2]) m.box(white, 0, y, -4, 14.2, 0.07, 0.12);
  m.pipe(
    white,
    [
      [-6.65, 4.9, -3.7],
      [6.65, 4.9, -3.7],
    ],
    0.04,
    6,
  ).pipe(
    white,
    [
      [-6, 5.6, -2.9],
      [6, 5.6, -2.9],
    ],
    0.04,
    6,
  );
  side(m, kit.of("brick", 0xa86a58), -7.1, -4, 4.6, 5, [[1.6, 1.7, 0, 2.6]]);
  m.add(door(kit, { w: 1.6, wood: kit.of("wood", 0xf0e0c0), frame: gold, pane: kit.glow(0xffb868, 1.4), h: 2.5 }), -7.1, 0, 1.6, Math.PI / 2); // prettier-ignore
  side(m, kit.of("brick", 0xa86a58), 7.1, -4, 4.6, 5);
  for (const [x, z, h, n] of [
    [-6.4, -0.9, 2.9, 1],
    [6.5, -3.2, 3.2, 5],
    [6.6, 1.9, 2.3, 7],
    [0.95, -3.4, 2.6, 2],
  ] as const)
    palm(kit, m, x, 0, z, h, n);
  // Whatever climbs, climbs.
  const c = new Chance(4);
  for (let i = 0; i < 70; i++) {
    const a = c.next() < 0.5 ? -1 : 1;
    const y = c.next() * 4.6;
    const x = a * (6.9 - c.next() * (0.4 + y * 0.35));
    m.ball(
      i % 3 ? leaf : deep,
      x,
      y,
      -3.8 + c.next() * 0.3,
      0.13 + c.next() * 0.1,
      [1, 0.8, 0.4],
      7,
    );
    if (i % 6 === 0)
      m.ball(kit.plain(i % 4 ? 0xf08a9a : 0xf8e070, 0.6), x, y, -3.5, 0.06, [1, 1, 0.6], 7);
  }
  for (let i = 0; i < 26; i++) {
    const x = -6.8 + i * 0.54;
    if (Math.abs(x - 2.3) < 1 || Math.abs(x - 5.1) < 1.2 || Math.abs(x - 0.3) < 0.9) continue;
    m.ball(i % 2 ? deep : leaf, x, 0.35, -3.35, 0.36 + (i % 3) * 0.1, [1, 1, 0.7], 9);
  }
  // Tea for two who are not speaking.
  const cloth = kit.of("cloth", 0xf4f0e4);
  roundTable(m, cloth, gold, -3.1, 0, -0.95, 0.62, 0.78);
  m.turned(
    cloth,
    -3.1,
    0.3,
    -0.95,
    [
      [0, 0.72],
      [0.2, 0.66],
      [0.48, 0.63],
    ],
    24,
  );
  for (const a of [-0.32, 0.32]) m.turned(kit.plain(0x5a8ac0, 0.3), -3.1 + a, 0.78, -0.8, [[0, 0.01], [0, 0.09], [0.015, 0.1], [0.02, 0.04], [0.08, 0.06], [0.08, 0.05], [0.03, 0.02]], 12); // prettier-ignore
  m.turned(kit.plain(0xf0a0a8, 0.4), -3.1, 0.78, -1.1, [[0, 0.01], [0, 0.05], [0.1, 0.02], [0.12, 0.17], [0.13, 0.17], [0.14, 0.01]], 14).ball(kit.of("sand", 0xc87a34), -3.05, 0.96, -1.06, 0.06).ball(kit.of("sand", 0xc87a34), -3.16, 0.96, -1.1, 0.06); // prettier-ignore
  m.add(chair(kit, 0xd8d0c0, 0x5a8ac0), -4.25, 0, -1.05, 1.18, 1.05).add(chair(kit, 0xd8d0c0, 0x5a8ac0), -1.95, 0, -1.05, -1.18, 1.05); // prettier-ignore
  // Seven tiers. The one on top is not sure.
  const [kx, , kz] = s.at("cake");
  roundTable(m, cloth, gold, kx, 0, kz, 0.72, 0.8);
  m.turned(
    cloth,
    kx,
    0.05,
    kz,
    [
      [0, 0.86],
      [0.4, 0.78],
      [0.75, 0.73],
    ],
    28,
  );
  let y = 0.8;
  for (let i = 0; i < 7; i++) {
    const r = 0.6 - i * 0.075;
    const pink = kit.plain(i % 2 ? 0xf4b8c0 : 0xfaf4e8, 0.5);
    m.turned(
      pink,
      kx,
      y,
      kz,
      [
        [0, 0.01],
        [0, r],
        [0.2, r],
        [0.22, r - 0.02],
        [0.22, 0.01],
      ],
      26,
    );
    const n = Math.round(r * 26);
    for (let k = 0; k < n; k++) m.ball(kit.plain(0xffffff, 0.5), kx + Math.sin((k / n) * 6.2832) * r, y + 0.2, kz + Math.cos((k / n) * 6.2832) * r, 0.034, [1, 0.8, 1], 6); // prettier-ignore
    if (i % 2 === 0) for (let k = 0; k < 6; k++) m.ball(kit.plain(0xd83a4a, 0.4), kx + Math.sin(k * 1.047 + i) * (r + 0.01), y + 0.09, kz + Math.cos(k * 1.047 + i) * (r + 0.01), 0.032, [1, 1, 1], 7); // prettier-ignore
    y += 0.22;
  }
  m.turned(kit.plain(0xfafaf4, 0.5), kx - 0.05, y, kz, [[0, 0.06], [0.16, 0.02]], 9).ball(kit.plain(0xe0a888, 0.6), kx - 0.05, y + 0.18, kz, 0.03).post(kit.plain(0x23202a, 0.6), kx + 0.06, y, kz, 0.03, 0.13).ball(kit.plain(0xc88a68, 0.6), kx + 0.06, y + 0.17, kz, 0.03); // prettier-ignore
  // The bridegroom's tub.
  const tub = kit.of("metal", 0x9ab0b8);
  m.turned(
    tub,
    0.3,
    0,
    -2.2,
    [
      [0, 0.01],
      [0, 0.4],
      [0.3, 0.5],
      [0.33, 0.53],
      [0.3, 0.47],
      [0.14, 0.42],
      [0.14, 0.01],
    ],
    22,
  );
  for (let i = 0; i < 12; i++) m.box(kit.glass(0xc8ecff, 0.65), 0.3 + Math.sin(i * 2.4) * 0.3, 0.16 + (i % 3) * 0.05, -2.2 + Math.cos(i * 2.4) * 0.3, 0.14, 0.12, 0.13, 0.02, i); // prettier-ignore
  // Cards for a Count, a piano for nobody, an orange tree.
  table(m, kit.of("wood", 0x7a3a2a), 5.1, 0, 0.2, 1.5, 0.74, 1);
  m.box(kit.of("cloth", 0x2f7a4a), 5.1, 0.74, 0.2, 1.4, 0.012, 0.9).add(
    chair(kit, 0x7a3a2a, 0xb8322a, 1.2),
    5.2,
    0,
    -0.5,
    -0.2,
  );
  for (let i = 0; i < 7; i++) m.box(kit.of("paper", i % 2 ? 0xf8f0e0 : 0xc8433a), 4.6 + i * 0.15, 0.755 + i * 0.002, 0.3 - (i % 3) * 0.1, 0.12, 0.006, 0.18, 0, i * 0.5); // prettier-ignore
  const black = kit.plain(0x18141c, 0.18);
  const [px, , pz] = s.at("piano");
  m.box(black, px, 0.62, pz, 1.6, 0.3, 1.0, 0.04).box(black, px, 0.55, pz + 0.6, 1.5, 0.1, 0.3, 0.02).box(kit.plain(0xf8f4e8, 0.4), px, 0.65, pz + 0.62, 1.4, 0.02, 0.2).add(new Model().box(black, 0, 0, 0, 1.6, 0.03, 0.95), px - 0.1, 0.95, pz, 0, 1, 0, 0.55); // prettier-ignore
  for (const [a, b] of [
    [-0.7, 0.4],
    [0.7, 0.4],
    [0, -0.4],
  ] as const)
    m.post(black, px + a, 0, pz + b, 0.04, 0.62, 0.06);
  for (let i = 0; i < 17; i++)
    if (i % 7 !== 2 && i % 7 !== 6)
      m.box(black, px - 0.66 + i * 0.082, 0.67, pz + 0.58, 0.04, 0.02, 0.12);
  const [ox, , oz] = s.at("orange");
  m.turned(kit.of("plaster", 0x3f7a98), ox, 0, oz, [[0, 0.01], [0, 0.34], [0.55, 0.42], [0.62, 0.42], [0.62, 0.36], [0.56, 0.01]], 18).post(kit.of("wood", 0x7a5a3a), ox, 0.5, oz, 0.06, 0.8); // prettier-ignore
  for (let i = 0; i < 12; i++)
    m.ball(
      i % 2 ? leaf : deep,
      ox + Math.sin(i * 2.4) * 0.34,
      1.55 + Math.cos(i * 1.7) * 0.34,
      oz + Math.cos(i * 2.4) * 0.34,
      0.34,
      [1, 1, 1],
      9,
    );
  for (let i = 0; i < 9; i++) m.ball(kit.plain(0xff8a20, 0.45), ox + Math.sin(i * 2.1) * 0.6, 1.35 + ((i * 5) % 9) * 0.08, oz + Math.abs(Math.cos(i * 2.1)) * 0.55 + 0.08, 0.085, [1, 1, 1], 9); // prettier-ignore
  // Lanterns on strings.
  const string = kit.plain(0x3a4a40, 0.8);
  for (const [z, y0] of [
    [-2.2, 4.2],
    [0.2, 4.5],
  ] as const) {
    const path = Array.from({ length: 15 }, (_, i): V3 => [
      -6.8 + i * 0.971,
      y0 - 0.55 * Math.abs(Math.sin((i / 14) * Math.PI * 2)),
      z,
    ]);
    m.pipe(string, path, 0.012, 4);
    path.forEach(([x, py, pz2], i) => {
      if (i % 2) m.ball(kit.glow([0xffc060, 0xff8a70, 0xb8e080][i % 3]!, 2.6), x, py - 0.17, pz2, 0.14, [1, 1.1, 1], 12).ball(string, x, py - 0.02, pz2, 0.05, [1, 0.5, 1], 7); // prettier-ignore
    });
  }
  for (const x of [-4, 0.6, 4.6])
    s.light({ at: [x, 3.3, -0.4], hex: 0xffc078, power: 38, range: 9 });
  s.light({ at: [0.3, 4.6, -5.5], hex: 0x88b0ff, power: 26, range: 10, dry: true });
  stageLight(s, 0xf0f0d8, 480);
  rug(m, kit.of("cloth", 0x7ab0a0), -3.1, -0.8, 1.7);
  snowfall(s, -9, 9, -9, -4.6, 7, 260);
}

export function corridor(s: Set): void {
  const { kit, m } = s;
  s.air({ ambient: 0x90809a, ambientPower: 0.5, fog: 0x201828, exposure: 1.3 });
  const paper = kit.of("wall", 0x3f7a80);
  const cream = kit.of("wood", 0xeadcc0);
  const oak = kit.of("wood", 0x8a4a2c);
  const gold = kit.brass(0xe0ac48, 0.35);
  const red = kit.of("cloth", 0xb03038);
  m.box(kit.of("planks", 0x8a5a3a), 0, -0.2, 1.4, 16, 0.2, 9);
  wall(m, paper, -8, 8, -3.1, 4.4, [
    [-5.2, 1.6, 0, 2.7],
    [-1.1, 1.35, 0, 2.5],
    [2.9, 1.35, 0, 2.5],
  ]);
  frieze(m, cream, kit.of("wood", 0xd0b890), -8, 8, -3.1, 1.0, [
    [-5.2, 1.7],
    [-1.1, 1.35],
    [2.9, 1.35],
  ]);
  m.box(cream, 0, 3.75, -2.98, 16, 0.26, 0.26, 0.05).box(
    kit.of("plaster", 0xc0b0a0),
    0,
    4.4,
    0,
    16,
    0.1,
    7,
  );
  m.box(red, 0, 0, 0.2, 16, 0.014, 2.6);
  for (const z of [-0.95, 1.35]) m.box(gold, 0, 0, z, 16, 0.018, 0.06);
  for (let i = 0; i < 17; i++)
    m.add(new Model().box(gold, 0, 0, 0, 0.2, 0.017, 0.2), -7.6 + i * 0.95, 0, 0.2, 0.785);
  for (const [x, n] of [
    [-1.1, "31"],
    [2.9, "32"],
  ] as const) {
    m.add(door(kit, { wood: oak, frame: cream, h: 2.42 }), x, 0, -3.1);
    kit.board(kit.painted(96, 64, sign([n], "#4a2a1c", "#e8b84a")), x, 1.95, -2.93, 0.34, 0.22);
  }
  // The lift.
  m.box(kit.of("wood", 0x6a3a2a), -5.2, 0, -4.3, 1.8, 2.9, 0.1).box(
    kit.glow(0xffd8a0, 2.6),
    -5.2,
    2.6,
    -3.8,
    0.9,
    0.06,
    0.6,
  );
  for (const a of [-1, 1]) m.box(gold, -5.2 + a * 0.9, 0, -3.05, 0.16, 2.8, 0.22, 0.03);
  m.box(gold, -5.2, 2.72, -3.05, 1.96, 0.16, 0.22, 0.03).ball(
    kit.glow(0xffc060, 3),
    -5.2,
    3.05,
    -2.98,
    0.09,
    [1, 1, 0.5],
  );
  for (let i = 0; i < 9; i++) m.box(gold, -5.95 + i * 0.187, 0, -3.12, 0.025, 2.7, 0.025);
  s.light({ at: [-5.2, 2.2, -3.6], hex: 0xffd8a0, power: 9, range: 4 });
  // The portrait: oils, a gold frame, and a face that is not painted.
  const [px, py] = s.at("portrait");
  m.box(gold, px, py - 0.68, -3.05, 1.12, 1.4, 0.1, 0.04).box(
    gold,
    px,
    py + 0.7,
    -3.0,
    0.4,
    0.12,
    0.1,
    0.04,
  );
  kit.board(kit.painted(160, 208, (c, w, h) => {
    c.fillStyle = "#2f4a3f";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#4a1f2a";
    c.beginPath();
    c.ellipse(w / 2, h * 1.02, w * 0.46, h * 0.42, 0, 0, 7);
    c.fill();
    c.fillStyle = "#f4ecd8";
    c.fillRect(w * 0.41, h * 0.62, w * 0.18, h * 0.2);
    c.fillStyle = "#d8a848";
    for (let i = 0; i < 3; i++) c.fillRect(w * 0.48, h * (0.84 + i * 0.05), w * 0.04, h * 0.02);
  }), px, py, -2.99, 0.92, 1.2); // prettier-ignore
  const skin = kit.of("skin", 0xf0c4a0);
  const hair = kit.of("cloth", 0x23181a);
  const face = new Model()
    .ball(skin, 0, 0, 0, 0.23, [0.95, 1.12, 0.4], 18)
    .ball(skin, 0, -0.03, 0.09, 0.05, [0.8, 1.1, 1], 8);
  for (const a of [-1, 1]) face.pipe(hair, [[0, -0.09, 0.09], [a * 0.09, -0.08, 0.09], [a * 0.18, -0.02, 0.07], [a * 0.21, 0.04, 0.05]], 0.024, 7).pipe(hair, [[a * 0.05, 0.13, 0.085], [a * 0.14, 0.12, 0.07]], 0.013, 5); // prettier-ignore
  const faceSlot = kit.mover(face);
  const eyes = kit.mover(new Model().ball(kit.plain(0x1c1418, 0.2), -0.085, 0, 0, 0.025, [1, 1.3, 0.6], 8).ball(kit.plain(0x1c1418, 0.2), 0.085, 0, 0, 0.025, [1, 1.3, 0.6], 8)); // prettier-ignore
  const clock = new Model().disc(gold, 0, 0, 0, 0.28, 0.05, 26);
  s.part(clock, px, py + 0.12, -2.95, (n) => n.fact("swapped"));
  s.part(sheet(s, ["XII", "IX   ·   III", "VI"], 0.36, 0.36), px, py + 0.12, -2.9, (n) =>
    n.fact("swapped"),
  );
  s.tick(({ fact, time }) => {
    if (fact("swapped")) {
      kit.hide(faceSlot);
      kit.hide(eyes);
      return;
    }
    kit.put(faceSlot, px, py + 0.12, -2.95);
    const shut = time % 4.1 < 0.13 ? 0.1 : 1;
    const look = 0.02 * Math.max(-1, Math.min(1, Math.sin(time * 0.6) * 2));
    kit.put(eyes, px + look, py + 0.18, -2.865, 0, 0, 0, 1, shut, 1);
  });
  // Lamps along the wall. One of them is nervous.
  const sconce = (x: number, y: number): void => {
    m.pipe(gold, [[x, y - 0.3, -3.05], [x, y - 0.25, -2.9], [x, y - 0.12, -2.86]], 0.02, 6).ball(gold, x, y - 0.3, -3.03, 0.06, [1, 1, 0.5]); // prettier-ignore
  };
  const shade = (glow: number): Model => new Model().turned(kit.glow(0xffc878, glow), 0, 0, 0, [[-0.13, 0.17], [0.13, 0.1]], 14).turned(gold, 0, 0, 0, [[-0.15, 0.175], [-0.125, 0.175]], 14); // prettier-ignore
  for (const x of [1.9 + 3.6, 1.95]) {
    sconce(x, 2.35);
    m.add(shade(3), x, 2.35, -2.86);
    s.light({ at: [x, 2.35, -2.3], hex: 0xffb868, power: 20, range: 6 });
  }
  const [nx, ny] = s.at("nervouslamp");
  sconce(nx, ny);
  const [lit, dim] = [kit.mover(shade(4)), kit.mover(shade(0.4))];
  const nerve = s.light({ at: [nx, ny, -2.3], hex: 0xffb868, power: 22, range: 6 });
  s.tick(({ time }) => {
    const on = Math.sin(time * 3.1) + Math.sin(time * 7.7) + Math.sin(time * 17) > -0.9;
    kit.put(lit, nx, ny + (on ? 0 : -50), -2.86, 0.06 * Math.sin(time * 40));
    kit.put(dim, nx, ny + (on ? -50 : 0), -2.86, 0.06 * Math.sin(time * 40));
    nerve(on ? 1 : 0.15);
  });
  // Breakfast from yesterday.
  const [bx, , bz] = s.at("breakfast");
  m.box(gold, bx, 0.02, bz, 0.75, 0.03, 0.5, 0.01).turned(kit.plain(0xf4ecd8, 0.3), bx - 0.15, 0.05, bz, [[0, 0.01], [0, 0.12], [0.02, 0.17], [0.03, 0.16]], 16).ball(gold, bx - 0.15, 0.09, bz, 0.13, [1, 0.8, 1], 14).turned(kit.plain(0xf4ecd8, 0.3), bx + 0.2, 0.05, bz + 0.08, [[0, 0.05], [0.09, 0.07], [0.09, 0.06], [0.02, 0.03]], 12).turned(kit.glass(), bx + 0.22, 0.05, bz - 0.12, [[0, 0.03], [0.2, 0.04]], 10).ball(kit.plain(0xd83a4a, 0.5), bx + 0.22, 0.29, bz - 0.12, 0.045); // prettier-ignore
  // Somebody small lives here, with a front door.
  const [hx] = s.at("mousehole");
  m.cut(kit.plain(0x120a0c, 1), hx, 0, -2.97, Array.from({ length: 11 }, (_, i) => [-Math.cos((i / 10) * Math.PI) * 0.17, 0.12 + Math.sin((i / 10) * Math.PI) * 0.2] as const).concat([[0.17, 0], [-0.17, 0]]), 0.02); // prettier-ignore
  m.box(kit.of("wood", 0xb8322a), hx + 0.28, 0, -2.9, 0.2, 0.3, 0.02, 0, 0.5)
    .box(kit.of("cloth", 0x7a5a3a), hx, 0, -2.8, 0.24, 0.012, 0.12)
    .ball(kit.glow(0xffc060, 4), hx + 0.0, 0.42, -2.95, 0.025);
  const mouse = kit.mover(new Model().ball(kit.of("cloth", 0x9a90a0), 0, 0.06, 0, 0.07, [0.9, 0.9, 1.2], 9).ball(kit.of("cloth", 0xe0b0b0), -0.05, 0.13, 0.03, 0.03, [1, 1, 0.4], 7).ball(kit.of("cloth", 0xe0b0b0), 0.05, 0.13, 0.03, 0.03, [1, 1, 0.4], 7).ball(kit.plain(0x18120e, 0.3), 0, 0.06, 0.085, 0.014).ball(kit.plain(0x18120e, 0.3), -0.03, 0.09, 0.065, 0.01).ball(kit.plain(0x18120e, 0.3), 0.03, 0.09, 0.065, 0.01), false); // prettier-ignore
  s.tick(({ time }) => {
    const k = Math.max(0, Math.min(1, Math.sin(time * 0.5) * 3 - 1.4));
    kit.put(mouse, hx, 0, -3.1 + k * 0.24, 0.3 * Math.sin(time * 3) * k);
  });
  for (const x of [-6.9, 6.2]) {
    m.box(gold, x, 1.7, -3.05, 0.9, 1.1, 0.06, 0.02);
    kit.board(kit.painted(160, 208, portrait(x < 0 ? 2 : 1)), x, 2.25, -3.0, 0.76, 0.96);
  }
  table(m, oak, 5.6, 0, -2.4, 1.0, 0.8, 0.45);
  m.turned(
    kit.plain(0x3f6a9a, 0.3),
    5.6,
    0.8,
    -2.4,
    [
      [0, 0.01],
      [0, 0.08],
      [0.15, 0.13],
      [0.28, 0.06],
      [0.32, 0.08],
    ],
    14,
  );
  for (let i = 0; i < 5; i++) m.pipe(kit.of("leaf", 0x3f8a52), [[5.6, 1.1, -2.4], [5.6 + Math.sin(i * 1.3) * 0.2, 1.5, -2.4 + Math.cos(i) * 0.08]], 0.01, 4).ball(kit.of("cloth", [0xf0c040, 0xf08a9a, 0xf8f0e0][i % 3]!), 5.6 + Math.sin(i * 1.3) * 0.2, 1.52, -2.4 + Math.cos(i) * 0.08, 0.075); // prettier-ignore
  stageLight(s, 0xffe0d0, 330, [-3, 6.5, 7.5]);
}

export function room31(s: Set): void {
  const { kit, m } = s;
  s.air({ ambient: 0xa090a8, ambientPower: 0.36, fog: 0x201828, exposure: 1.12 });
  const paper = kit.of("wall", 0x6a78a8);
  const cream = kit.of("wood", 0xeadcc0);
  const oak = kit.of("wood", 0x8a5230);
  const dark = kit.of("wood", 0x5a3420);
  const gold = kit.brass();
  m.box(kit.of("planks", 0xa8744a), 0, -0.2, 1, 14, 0.2, 9);
  wall(m, paper, -6, 6, -3.3, 5, [[-3.3, 1.3, 1.6, 1.7]]);
  side(m, paper, -5.8, -3.3, 4.2, 5, [[0.3, 1.35, 0, 2.5]]);
  side(m, paper, 5.8, -3.3, 4.2, 5);
  m.box(cream, 0, 0, -3.22, 12, 0.22, 0.1, 0.02).box(cream, 0, 4.1, -3.18, 12, 0.16, 0.2, 0.04);
  m.add(door(kit, { wood: oak, frame: cream, h: 2.42 }), -5.8, 0, 0.3, Math.PI / 2);
  m.add(pane(cream, kit.glow(0x3f64a8, 1), 1.3, 1.7), -3.3, 1.6, -3.3);
  const curtain = kit.of("cloth", 0xe0b060);
  for (const a of [-1, 1]) m.sheet(curtain, Array.from({ length: 6 }, (__, i) => Array.from({ length: 11 }, (_, k): V3 => [-3.3 + a * (0.98 - (k / 10) * (0.42 + 0.05 * i)), 3.5 - i * 0.44, -3.12 + 0.045 * Math.sin(k * 2.2)]))); // prettier-ignore
  m.pipe(
    gold,
    [
      [-4.4, 3.52, -3.1],
      [-2.2, 3.52, -3.1],
    ],
    0.025,
    6,
  );
  // Notes. All of them say the same, in different words.
  const c = new Chance(31);
  const tints = [0xf8f0d8, 0xf4e4b0, 0xe8f0e0, 0xf4d8d0];
  for (let i = 0; i < 46; i++) {
    const [x, y] = [-2.2 + c.next() * 2.75, 1.25 + c.next() * 2.4];
    const tilt = (c.next() - 0.5) * 0.5;
    const note = new Model().box(
      kit.of("paper", tints[i % 4]!),
      0,
      -0.13,
      0,
      0.24 + c.next() * 0.1,
      0.26,
      0.008,
    );
    for (let k = 0; k < 4; k++)
      note.box(
        kit.plain(0x4a4a6a, 0.9),
        0,
        0.06 - k * 0.048,
        0.006,
        0.19 - ((i + k) % 3) * 0.04,
        0.012,
        0.004,
      );
    m.add(
      note.ball(kit.plain(0xc8322a, 0.4), 0, 0.12, 0.01, 0.016),
      x,
      y,
      -3.27 + (i % 5) * 0.009,
      0,
      1,
      0,
      tilt,
    );
  }
  for (let i = 0; i < 7; i++) m.pipe(kit.plain(0xc8322a, 0.8), [[-2 + ((i * 7) % 5) * 0.55, 1.4 + ((i * 3) % 5) * 0.45, -3.2], [-1.9 + ((i * 4) % 6) * 0.42, 1.5 + ((i * 5) % 6) * 0.35, -3.2]], 0.006, 4); // prettier-ignore
  // Her desk under the window.
  table(m, oak, -3.3, 0, -2.3, 2, 0.84, 0.85);
  m.box(oak, -2.65, 0.3, -2.3, 0.55, 0.5, 0.75, 0.01).ball(gold, -2.65, 0.55, -1.91, 0.025).add(chair(kit, 0x6a4a2c, 0x3f8a5a), -3.5, 0, -1.6, 3.3); // prettier-ignore
  m.post(gold, -4.05, 0.84, -2.45, 0.025, 0.42).turned(
    kit.glow(0x4ac080, 2),
    -4.05,
    1.24,
    -2.45,
    [
      [0, 0.2],
      [0.13, 0.1],
      [0.16, 0.02],
    ],
    16,
  );
  s.light({ at: [-3.8, 1.3, -1.9], hex: 0xc8f0b0, power: 12, range: 5 });
  for (let i = 0; i < 9; i++) m.box(kit.of("paper", tints[i % 4]!), -3.5 + (i % 3) * 0.3, 0.845 + i * 0.006, -2.35 + ((i * 5) % 4) * 0.12, 0.22, 0.007, 0.3, 0, i * 0.7); // prettier-ignore
  m.turned(
    kit.plain(0x1a2438, 0.2),
    -2.9,
    0.84,
    -2.5,
    [
      [0, 0.06],
      [0.08, 0.05],
      [0.1, 0.03],
    ],
    12,
  );
  // The sewing box.
  const [sx, , sz] = s.at("sewing");
  table(m, dark, sx, 0, sz, 1.1, 0.8, 0.6);
  const wicker = kit.of("cloth", 0xc89a5a, { tiling: 5 });
  m.box(wicker, sx, 0.8, sz, 0.62, 0.26, 0.42, 0.04).add(new Model().box(wicker, 0, 0, 0, 0.62, 0.42, 0.06, 0.03).box(kit.of("cloth", 0xe88a9a), 0, 0.03, 0.035, 0.54, 0.35, 0.02), sx, 1.05, sz - 0.2, 0, 1, -0.25); // prettier-ignore
  for (let i = 0; i < 5; i++) m.turned(kit.of("cloth", [0xc8322a, 0x3f8a5a, 0xe0b040, 0x4a6ab0, 0xf4ecd8][i]!), sx - 0.22 + i * 0.11, 1.05, sz + 0.05 + (i % 2) * 0.08, [[0, 0.045], [0.02, 0.035], [0.09, 0.035], [0.11, 0.045]], 10); // prettier-ignore
  s.part(new Model().turned(kit.glow(0xffd860, 3), 0, 0, 0, [[0, 0.05], [0.02, 0.045], [0.12, 0.045], [0.14, 0.05]], 12).pipe(kit.glow(0xffd860, 3), [[0.04, 0.1, 0.02], [0.2, 0.0, 0.16], [0.34, -0.2, 0.22], [0.3, -0.5, 0.24]], 0.007, 4), sx + 0.12, 1.06, sz + 0.1, (n) => !n.fact("thread.taken")); // prettier-ignore
  // The bed. Made. That is what is sad about it.
  const quilt = [0x3f8a7a, 0xe8c070, 0xc8605a, 0xf0e4d0];
  m.box(dark, 3, 0.18, -1.45, 1.7, 0.2, 2.9, 0.03).box(dark, 3, 0, -2.95, 1.8, 1.35, 0.1, 0.04).box(dark, 3, 0, 0.02, 1.8, 0.75, 0.1, 0.04); // prettier-ignore
  m.box(kit.of("cloth", 0xf4f0e8), 3, 0.38, -1.45, 1.6, 0.26, 2.8, 0.08).ball(
    kit.of("cloth", 0xfaf6ee),
    3,
    0.74,
    -2.5,
    0.42,
    [1.35, 0.4, 0.75],
    14,
  );
  for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) m.box(kit.of("cloth", quilt[(i * 3 + k * 2 + (i * k) % 3) % 4]!), 2.32 + i * 0.34, 0.62, -1.83 + k * 0.34, 0.33, 0.07, 0.33, 0.025); // prettier-ignore
  for (let k = 0; k < 6; k++)
    m.box(kit.of("cloth", quilt[k % 4]!), 2.14, 0.32, -1.83 + k * 0.34, 0.05, 0.36, 0.33, 0.02);
  // The wardrobe, one empty hanger.
  const [wx, , wz] = s.at("wardrobe");
  m.box(oak, wx, 0.1, wz, 1.25, 2.4, 0.85, 0.03)
    .box(dark, wx, 2.5, wz, 1.4, 0.12, 1.0, 0.03)
    .box(dark, wx, 0, wz, 1.3, 0.12, 0.9);
  for (const a of [-1, 1]) m.box(dark, wx + a * 0.3, 0.3, wz + 0.43, 0.54, 2.05, 0.03, 0.01).box(oak, wx + a * 0.3, 0.38, wz + 0.45, 0.4, 1.88, 0.03, 0.012).ball(gold, wx + a * 0.07, 1.3, wz + 0.48, 0.03); // prettier-ignore
  m.add(suitcase(kit, 0.75, 0.24, 0.5, 0x8a6a4a), wx - 0.1, 2.62, wz);
  rug(m, kit.of("cloth", 0x4a8a6a), -0.6, 0.6, 1.6);
  rug(m, kit.of("cloth", 0xe8d8b0), -0.6, 0.6, 1.44, 1.3, 0.017);
  m.box(kit.of("wood", 0x8a5230), 1.95, 0, -2.6, 0.5, 0.62, 0.5, 0.02).disc(
    gold,
    1.95,
    0.76,
    -2.55,
    0.12,
    0.07,
    18,
  );
  kit.board(kit.painted(96, 96, dial(9.2)), 1.95, 0.76, -2.51, 0.2, 0.2, 0, 0, true);
  m.add(hanging(kit, 0xe0b060, 2, 1.15), -0.4, 3.1, -0.9);
  s.light({ at: [-0.4, 2.9, -0.8], hex: 0xffc078, power: 40, range: 9 });
  s.light({ at: [-3.3, 2.6, -2.8], hex: 0x7aa8ff, power: 9, range: 5, dry: true });
  stageLight(s, 0xffe4d0, 380, [-3, 6.5, 7.5]);
}
