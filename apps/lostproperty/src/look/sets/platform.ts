import { Model } from "../kit";
import { door, heap, lampPost, pane, sign, wall } from "../shapes";
import type { Set } from "../stage";
import { hill, snowfall } from "./outside";

export function platform(s: Set): void {
  station(s, false);
}
export function station(s: Set, morning: boolean): void {
  const { kit, m } = s;
  if (morning) s.air({ sun: [0.75, 0.62, 0.62], sunHex: 0xffcf9c, sunPower: 5.4, sky: 1.9, ambient: 0xd8d8ff, ambientPower: 0.4, fog: 0xffd0c0, fogDensity: 0.0012, night: 0, exposure: 1.15, clouds: 0.45 }); // prettier-ignore
  else s.air({ sun: [-0.35, 0.6, 0.5], sunHex: 0x9ab8ff, sunPower: 0.75, sky: 0.55, ambient: 0x6a88c8, ambientPower: 0.32, fog: 0x24375e, fogDensity: 0.012, exposure: 1.12, clouds: 0.3 }); // prettier-ignore
  const snow = kit.of("snow", 0xe8eefc);
  const trod = kit.of("snow", 0xb8c0d4);
  const brick = kit.of("brick", 0xb0604a);
  const cream = kit.of("wood", 0xeadcbc);
  const dark = kit.of("wood", 0x4a2c1c);
  const iron = kit.of("metal", 0x2f5a58);
  const steel = kit.brass(0xaab4c0, 0.35);
  // Ground, the edge of the platform, two rails.
  m.box(trod, -2.8, -0.5, 0, 14.2, 0.5, 13);
  m.box(kit.of("stone", 0xd8d0c0), 4.45, -0.5, -6, 0.5, 0.53, 28, 0.03);
  m.box(snow, 6, -1.5, -12, 60, 0.75, 60);
  for (let i = 0; i < 30; i++) m.box(dark, 6.1, -0.77, 6 - i * 0.85, 2.3, 0.1, 0.28);
  for (const x of [5.4, 6.8]) m.box(steel, x, -0.68, -12, 0.07, 0.12, 40);
  heap(m, snow, 10.5, -0.9, -4, 6, 1.9, 16, 2);
  heap(m, snow, -9.5, -0.2, 3.2, 5, 1.1, 4, 4);

  // The station.
  wall(m, brick, -10, 0.4, -3.6, 4.6, [[-5.5, 1.5, 0, 2.5], [-1.4, 1.5, 0, 2.5], [-3.45, 1.3, 1, 1.35], [-7.6, 1.2, 1, 1.6], [0, 0.2, 0, 0]]); // prettier-ignore
  m.box(brick, 0.3, 0, -5.2, 0.24, 4.6, 3.4);
  m.box(kit.of("stone", 0xd8c8b0), -4.8, 0, -3.56, 10.4, 0.5, 0.12, 0.02);
  const warm = kit.glow(morning ? 0xffd8a0 : 0xffa848, morning ? 0.7 : 2.6);
  m.box(warm, -4.8, 0.2, -4.5, 9.8, 3, 0.05);
  m.add(
    door(kit, { wood: kit.of("wood", 0x2f6a78), frame: cream, pane: warm, h: 2.42 }),
    -5.5,
    0,
    -3.68,
  );
  m.add(
    door(kit, { wood: kit.of("wood", 0xa83a34), frame: cream, pane: warm, h: 2.42 }),
    -1.4,
    0,
    -3.68,
  );
  m.add(pane(cream, warm, 1.3, 1.35, 3, 2), -3.45, 1, -3.68).add(
    pane(cream, warm, 1.2, 1.6, 2, 3),
    -7.6,
    1,
    -3.68,
  );
  // The roof over the platform, on iron with curls.
  m.box(iron, -4.8, 3.42, -2.5, 10.6, 0.16, 2.3, 0.03);
  for (let i = 0; i < 27; i++) m.cut(cream, -9.95 + i * 0.4, 3.18, -1.37, [[-0.19, 0.26], [-0.19, 0.1], [0, 0], [0.19, 0.1], [0.19, 0.26]], 0.04); // prettier-ignore
  m.box(snow, -4.8, 3.58, -2.5, 10.8, 0.2, 2.45, 0.08);
  m.cut(
    kit.of("wood", 0x5a4a5a),
    -4.8,
    4.6,
    -5.3,
    [
      [-5.9, 0],
      [5.7, 0],
      [4.7, 1.6],
      [-4.9, 1.6],
    ],
    3.8,
  );
  m.cut(
    snow,
    -4.8,
    4.72,
    -5.25,
    [
      [-5.95, 0],
      [5.75, 0],
      [4.72, 1.66],
      [-4.92, 1.66],
    ],
    3.6,
  );
  for (const x of [-9.4, -3.45, 0.2]) {
    m.turned(
      iron,
      x,
      0,
      -1.55,
      [
        [0, 0.01],
        [0, 0.13],
        [0.2, 0.11],
        [0.3, 0.06],
        [3.42, 0.05],
      ],
      10,
    );
    for (const a of [-1, 1]) m.pipe(iron, [[x, 2.6, -1.55], [x + a * 0.16, 3.0, -1.55], [x + a * 0.5, 3.36, -1.55]], 0.03, 6).ring(iron, x + a * 0.2, 3.2, -1.55, 0.1, 0.018, 14); // prettier-ignore
  }
  m.box(kit.of("brick", 0x9a5040), -7.2, 4.6, -5, 0.7, 2.7, 0.7).box(
    snow,
    -7.2,
    7.3,
    -5,
    0.78,
    0.12,
    0.78,
  );
  kit.board(kit.painted(512, 96, sign(["LOST PROPERTY"], "#f6e2b0", "#1f4a56", "#d9a648")), -5.8, 2.92, -3.53, 1.95, 0.39); // prettier-ignore
  kit.board(kit.painted(512, 96, sign(["WAITING ROOM"], "#f6e2b0", "#7a2420", "#d9a648")), -1.4, 2.92, -3.53, 1.9, 0.4); // prettier-ignore
  const [bx, by] = s.at2("board", -3.4, 2.7);
  m.box(dark, bx, by - 0.4, -3.5, 1.45, 0.86, 0.12, 0.02);
  kit.board(kit.painted(384, 224, (c, w, h) => {
    c.fillStyle = "#14181c";
    c.fillRect(0, 0, w, h);
    c.font = "bold 25px 'Courier New', monospace";
    const rows = morning ? [["8.02", "THE LAKE", "ON TIME"], ["9.14", "EVERYWHERE", "ON TIME"], ["11.00", "THE CHURCH", "YES"], ["", "", ""]] : [["MIDNIGHT", "FORGOOD", "GOODS"], ["TOMORROW", "THE LAKE", "LATE"], ["TOMORROW", "ANYWHERE", "LATE"], ["", "", ""]]; // prettier-ignore
    c.fillStyle = "#f0b040";
    c.fillText("DEPARTURES", 18, 36);
    rows.forEach((r, i) => {
      c.fillStyle = i === 0 && !morning ? "#ff7a50" : "#f4e8c8";
      c.font = "bold 20px 'Courier New', monospace";
      c.fillText(r[0]!, 18, 80 + i * 38);
      c.fillText(r[1]!, 140, 80 + i * 38);
      c.fillText(r[2]!, 288, 80 + i * 38);
    });
  }, 1.1), bx, by + 0.02, -3.42, 1.3, 0.76); // prettier-ignore

  // The lamp with its trench.
  const [lx, , lz] = s.place.things["lamp"] ?? [-3.3, 1.9, 1.5];
  lampPost(kit, m, lx, 0, lz, 3);
  m.turned(kit.of("snow", 0x98a4c0), lx, 0, lz, [[0.012, 0.62], [0.012, 1.3]].toReversed() as [number, number][], 40); // prettier-ignore
  for (const [r0, r1] of [[1.28, 1.62], [0.4, 0.66]] as const) m.turned(snow, lx, 0, lz, [[0, r0], [0.13, (r0 * 2 + r1) / 3], [0.15, (r0 + r1) / 2], [0.1, (r0 + r1 * 2) / 3], [0, r1]].toReversed() as [number, number][], 40); // prettier-ignore
  s.light({ at: [lx, 3.1, lz], hex: 0xffb458, power: morning ? 4 : 62, range: 12, shadow: false });
  for (const x of [-7.6, -3.45, 0])
    s.light({ at: [x, 2.7, -2], hex: 0xffa850, power: morning ? 2 : 15, range: 6.5 });
  if (!morning) s.light({ at: [-3, 8, 8.5], to: [-0.8, 0.4, -1], hex: 0xc8d4ff, power: 420, range: 26, wide: 0.7, shadow: true, dry: true }); // prettier-ignore

  // A snowman who is on duty.
  const [nx, , nz] = [-6.9, 0, 2.3];
  m.ball(snow, nx, 0.42, nz, 0.5, [1, 0.9, 1], 18).ball(snow, nx, 1.02, nz, 0.36, [1, 0.95, 1], 16).ball(snow, nx, 1.5, nz, 0.26, [1, 1, 1], 16); // prettier-ignore
  const coal = kit.plain(0x18161a, 0.6);
  for (const a of [-1, 1]) m.ball(coal, nx + a * 0.09, 1.56, nz + 0.235, 0.028, [1, 1, 0.6], 7);
  for (let i = 0; i < 3; i++)
    m.ball(coal, nx, 0.72 + i * 0.2, nz + 0.4 - i * 0.03, 0.03, [1, 1, 0.6], 7);
  m.pipe(
    kit.plain(0xf08030, 0.6),
    [
      [nx, 1.49, nz + 0.23],
      [nx + 0.05, 1.47, nz + 0.45],
    ],
    0.03,
    7,
  );
  m.turned(kit.of("cloth", 0x1f3550), nx, 1.66, nz - 0.02, [[0, 0.01], [0, 0.22], [0.08, 0.23], [0.12, 0.28], [0.17, 0.26], [0.18, 0.01]], 18).ball(kit.brass(), nx, 1.75, nz + 0.21, 0.035, [1, 1, 0.5], 8); // prettier-ignore
  m.pipe(dark, [[nx + 0.32, 1.05, nz], [nx + 0.7, 1.3, nz + 0.1], [nx + 0.85, 1.55, nz + 0.12]], 0.02, 5).pipe(dark, [[nx - 0.32, 1.05, nz], [nx - 0.75, 1.0, nz + 0.1]], 0.02, 5); // prettier-ignore

  if (!morning || s.place.things["post"]) {
    const red = kit.of("metal", 0xc8322a);
    m.turned(red, 0.6, 0, -2.9, [[0, 0.01], [0, 0.3], [0.12, 0.3], [0.14, 0.25], [1.25, 0.25], [1.28, 0.31], [1.36, 0.3], [1.46, 0.14], [1.48, 0.01]], 20); // prettier-ignore
    m.box(kit.plain(0x18100e, 0.8), 0.6, 1.08, -2.66, 0.26, 0.04, 0.04).box(kit.of("paper", 0xf6ecd4), 0.66, 1.08, -2.6, 0.13, 0.012, 0.12, 0, 0.3).ball(snow, 0.6, 1.47, -2.9, 0.27, [1, 0.3, 1], 12); // prettier-ignore
    kit.board(
      kit.painted(128, 96, sign(["NEXT COLLECTION", "TOMORROW"], "#2a2430", "#f4e8cc")),
      0.6,
      0.78,
      -2.638,
      0.3,
      0.2,
    );
  }

  // The gap in the fence, the drift, the plough.
  hill(s, 3.6, -0.6, -24, 17);
  for (const [x, w] of [[1.35, 0.9], [4.4, 0.5]] as const) for (let i = 0; i < w / 0.18; i++) m.box(cream, x - w / 2 + i * 0.18, 0, -4.4, 0.1, 1.05, 0.05, 0.01); // prettier-ignore
  m.box(cream, 1.35, 0.7, -4.4, 0.95, 0.08, 0.07).box(cream, 4.4, 0.7, -4.4, 0.55, 0.08, 0.07);
  for (const x of [1.75, 3.3 + 0.75]) m.box(dark, x, 0, -4.4, 0.16, 1.4, 0.16, 0.02).ball(snow, x, 1.42, -4.4, 0.14, [1, 0.5, 1], 10); // prettier-ignore
  const lane = (n: { fact(f: string): boolean }): boolean => !n.fact("road") && !morning;
  const drift = new Model();
  heap(drift, snow, 0, 0, 0, 3.2, 1.75, 2.0, 7);
  heap(drift, snow, 0.9, 0, 0.3, 1.8, 1.1, 1.3, 3);
  s.part(drift, 2.7, 0, -4.1, lane);
  const robin = new Model().ball(kit.plain(0x6a4a34, 0.8), 0, 0.07, 0, 0.07, [1, 1, 1.2], 9).ball(kit.plain(0xe0602a, 0.8), 0, 0.075, 0.03, 0.058, [1, 1, 1], 9).ball(kit.plain(0x1a1210, 0.3), 0.03, 0.11, 0.07, 0.009); // prettier-ignore
  s.part(robin, 2.6, 1.78, -4.0, lane);
  if (!morning) {
    const plough = new Model();
    const green = kit.of("metal", 0xe0a030);
    plough.box(green, 0, 0.35, -0.35, 1.25, 0.85, 1.4, 0.06).box(green, 0, 1.2, -0.65, 1.0, 0.75, 0.75, 0.05).box(kit.glow(0xffc060, 1.5), 0, 1.4, -0.3, 0.7, 0.4, 0.06).box(iron, 0, 1.95, -0.65, 1.15, 0.08, 0.95, 0.02); // prettier-ignore
    plough
      .post(iron, 0.35, 1.2, 0, 0.08, 0.85, 0.11)
      .box(snow, 0, 2.03, -0.65, 1.1, 0.1, 0.9, 0.04);
    for (const a of [-1, 1]) for (const z of [-0.75, 0.1]) plough.add(new Model().disc(iron, 0, 0, 0, 0.3, 0.12, 18).disc(steel, 0, 0, 0.02, 0.1, 0.12, 12), a * 0.68, 0.3, z, Math.PI / 2); // prettier-ignore
    for (const a of [-1, 1]) plough.ball(kit.glow(0xfff0c0, 3), a * 0.38, 1.02, 0.38, 0.12, [1, 1, 0.6], 12).ball(coal, a * 0.36, 1.02, 0.45, 0.05, [1, 1, 0.5], 8); // prettier-ignore
    const blade = new Model();
    blade.sheet(kit.of("metal", 0xc8433a), Array.from({ length: 6 }, (__, i) => Array.from({ length: 11 }, (_, k): [number, number, number] => {
      const x = (k / 10 - 0.5) * 2.1;
      const a = i / 5;
      return [x, a * 0.92, 0.16 * Math.cos(a * 3) - Math.abs(x) * 0.34];
    }))); // prettier-ignore
    // A mouth that somebody has painted on it.
    blade.pipe(kit.plain(0xfff4e0, 0.5), [[-0.55, 0.5, 0.12], [-0.3, 0.36, 0.12], [0, 0.31, 0.15], [0.3, 0.36, 0.12], [0.55, 0.5, 0.12]], 0.035, 7); // prettier-ignore
    const [truck, mouth] = [kit.mover(plough), kit.mover(blade)];
    s.tick(({ time, fact, since, dt }) => {
      const run = Math.min(1, since("plough") / 4.5);
      const k = fact("road") ? (since("plough") < 5 ? run : 1) : 0;
      const e = k * k * (3 - 2 * k);
      const [x, z] = [2.45 + e * 5.2, -1.9 - e * 9];
      const back = Math.PI * 0.94 - e * 0.5;
      const shake = k > 0 && k < 1 ? 0.03 * Math.sin(time * 40) : 0.006 * Math.sin(time * 9);
      kit.put(truck, x, shake, z, back);
      kit.put(mouth, x + Math.sin(back) * 0.72, 0.03 + shake + (k > 0 && k < 1 ? 0.12 * Math.abs(Math.sin(time * 14)) : 0), z + Math.cos(back) * 0.72, back); // prettier-ignore
      if (k > 0 && k < 1) for (let i = 0; i < 3; i++) s.puff(x + Math.sin(back), 0.7, z + Math.cos(back), Math.sin(time * 9 + i * 2) * 2, 2, 1, dt * 16); // prettier-ignore
    });
  }
  // The train of thought.
  if (!morning) train(s);
  for (let i = 0; i < 5; i++) heap(m, snow, [-10, -7.2, 4.0, 4.2, -9][i]!, 0, [-2.6, -3.1, 4.4, -4.6, 5.2][i]!, 1.8, 0.5, 1.2, i); // prettier-ignore
  if (!morning) snowfall(s, -10, 11, -9, 6, 8, 420);
}
/** A sleeping car with its lamps on. */
function train(s: Set): void {
  const { kit } = s;
  const m = new Model();
  const blue = kit.of("metal", 0x2a3f7a);
  const cream = kit.of("metal", 0xe8d8b0);
  const gold = kit.brass();
  const iron = kit.of("metal", 0x23242c);
  const warm = kit.glow(0xffb050, 3);
  const roof = kit.of("metal", 0x59606e);
  m.box(blue, 0, 0.1, -6, 2.3, 1.15, 13, 0.05).box(cream, 0, 1.25, -6, 2.28, 1.35, 13, 0.04).box(gold, 0, 1.22, -6, 2.34, 0.06, 13.02).box(gold, 0, 2.58, -6, 2.34, 0.05, 13.02); // prettier-ignore
  const arch: [number, number, number][][] = [0.52, -12.55].map((z) => Array.from({ length: 13 }, (_, i): [number, number, number] => [-Math.cos((i / 12) * Math.PI) * 1.22, 2.6 + Math.sin((i / 12) * Math.PI) * 0.6, z])); // prettier-ignore
  m.sheet(roof, arch).cut(cream, 0, 2.6, 0.5, Array.from({ length: 13 }, (_, i) => [-Math.cos((i / 12) * Math.PI) * 1.18, Math.sin((i / 12) * Math.PI) * 0.57] as const), 0.05); // prettier-ignore
  m.sheet(kit.of("snow", 0xffffff), [0.5, -12.5].map((z) => Array.from({ length: 9 }, (_, i): [number, number, number] => { const a = 0.6 + (i / 8) * 1.94; return [-Math.cos(a) * 1.25, 2.66 + Math.sin(a) * 0.62, z]; }))); // prettier-ignore
  for (let i = 0; i < 7; i++) {
    const z = -1.7 - i * 1.65;
    m.box(warm, -1.15, 1.5, z, 0.03, 0.8, 0.95).box(gold, -1.16, 1.46, z, 0.05, 0.05, 1.05).box(gold, -1.16, 2.3, z, 0.05, 0.05, 1.05); // prettier-ignore
    for (const a of [-1, 1])
      m.box(kit.of("cloth", 0xb8403a), -1.17, 1.5, z + a * 0.36, 0.03, 0.8, 0.22);
  }
  // The door on our side, and the face of the last carriage.
  m.box(kit.of("wood", 0x8a3a2c), -1.16, 0.15, -0.35, 0.06, 2.2, 0.95, 0.01).box(warm, -1.2, 1.35, -0.35, 0.03, 0.75, 0.6).ball(gold, -1.22, 1.05, 0, 0.05); // prettier-ignore
  m.box(warm, -0.62, 1.45, 0.52, 0.55, 0.8, 0.03).box(warm, 0.62, 1.45, 0.52, 0.55, 0.8, 0.03).box(kit.of("wood", 0x8a3a2c), 0, 0.2, 0.52, 0.62, 2.15, 0.04, 0.01).box(warm, 0, 1.45, 0.55, 0.4, 0.75, 0.02); // prettier-ignore
  for (const a of [-1, 1]) m.ball(kit.glow(0xff3a28, 6), a * 0.95, 0.62, 0.56, 0.1, [1, 1, 0.6], 10).add(new Model().disc(iron, 0, 0, 0, 0.18, 0.16, 16), a * 0.62, 0.05, 0.75); // prettier-ignore
  for (const z of [-1.2, -2.2, -9.5, -10.5]) for (const a of [-1, 1]) m.add(new Model().disc(iron, 0, 0, 0, 0.4, 0.14, 20).disc(kit.brass(0xaab4c0, 0.4), 0, 0, 0.02, 0.32, 0.13, 20, 0.24), a * 0.7, -0.28, z, Math.PI / 2); // prettier-ignore
  m.box(iron, 0, -0.1, -6, 1.9, 0.25, 12.6);
  const slot = kit.mover(m);
  const glow = s.light({ at: [4.3, 1.9, -0.6], hex: 0xffb050, power: 26, range: 7 });
  s.tick(({ fact, since, dt, time }) => {
    const here = fact("train") && !fact("act4");
    if (!here) {
      kit.hide(slot);
      glow(0);
      return;
    }
    const t = Math.min(1, since("train") / 5);
    const k = since("train") > 90 ? 0 : (1 - t) ** 3;
    kit.put(slot, 6.1, -0.12 + 0.006 * Math.sin(time * 2), -0.2 - k * 46);
    glow(1 - k);
    if (since("train") < 7) s.puff(5 + Math.sin(time * 5), 0, 0.8 - k * 40, -1, 0.4, 0.6, dt * 10);
  }); // prettier-ignore
}
