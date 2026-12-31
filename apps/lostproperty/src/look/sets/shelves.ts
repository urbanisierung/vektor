import type { V3 } from "@vektor/shell";
import { Model } from "../kit";
import { door, hanging, jar, shelves as unit, side, sign } from "../shapes";
import type { Set } from "../stage";
import { sheet } from "./office";

export function shelves(s: Set): void {
  const { kit, m } = s;
  s.air({ ambient: 0x6a5a8a, ambientPower: 0.6, fog: 0x2a1c30, fogDensity: 0.022, sunPower: 0.1, exposure: 1.45 }); // prettier-ignore
  const oak = kit.of("wood", 0x7a4a2c);
  const dark = kit.of("wood", 0x4a2c1c);
  const brass = kit.brass();
  m.box(kit.of("planks", 0x9a6a44), 0, -0.2, -14, 40, 0.2, 38);
  // Four of them in front, with room for what matters.
  m.add(unit(kit, 2.6, 4.68, 6, 3, 0.95, 0x8a5a38, [[5, 0.25, 0.8], [1, -0.55, 0.5]]), -4.85, 0, -3.15); // prettier-ignore
  m.add(
    unit(kit, 2.6, 4.68, 6, 4, 0.95, 0x8a5a38, [
      [5, 0.1, 0.9],
      [2, 0.5, 0.5],
    ]),
    -2.2,
    0,
    -3.15,
  );
  m.add(unit(kit, 2.6, 4.68, 6, 5, 0.95, 0x8a5a38, [[2, 0.2, 0.55], [1, 1.1, 0.5], [3, -0.7, 0.5]]), 2.2, 0, -3.15); // prettier-ignore
  m.add(unit(kit, 2.6, 4.68, 6, 6, 0.95, 0x8a5a38), 4.85, 0, -3.15);
  for (const x of [-3.5, 3.5]) m.box(oak, x, 4.68, -3.1, 5.5, 0.16, 0.75, 0.03).box(dark, x, 4.84, -3.1, 5.7, 0.08, 0.85, 0.02); // prettier-ignore
  const plate = (text: string, x: number): void => kit.board(kit.painted(256, 48, sign([text], "#f6e2b0", "#4a2418", "#c89848")), x, 4.76, -2.71, 1.5, 0.24); // prettier-ignore
  plate("ACHES to BETS", -4.85);
  plate("CALM to CHANCES", -2.2);
  plate("TASTE to TEMPERS", 2.2);
  plate("THREADS to WAYS", 4.85);
  // And they go on. Nobody has been to the end.
  const long = [unit(kit, 3, 5.4, 6, 21, 0.9), unit(kit, 3, 5.4, 6, 22, 0.9)];
  for (let i = 0; i < 11; i++) for (const a of [-1, 1]) m.add(long[(i + (a > 0 ? 1 : 0)) % 2]!, a * 1.75, 0, -5.2 - i * 3.05, -a * Math.PI * 0.5); // prettier-ignore
  const far = unit(kit, 4, 5.4, 6, 23, 0.85);
  for (let i = 0; i < 5; i++) for (const a of [-1, 1]) m.add(far, a * (4.2 + i * 4.1), 2.3 + i * 0.3, -9 - i * 2.4, 0, 1.6); // prettier-ignore
  for (let i = 0; i < 5; i++) {
    const z = -4.6 - i * 6;
    m.add(hanging(kit, 0xc8433a, 5, 1.1, 10), 0, 3.6, z);
    s.light({ at: [0, 3.2, z], hex: 0xffa850, power: 52, range: 10 });
  }
  side(m, kit.of("brick", 0x9a5a48), 7, -4, 5, 6, [[0.7, 1.4, 0, 2.5]]);
  side(m, kit.of("brick", 0x9a5a48), -7, -4, 5, 6);
  m.add(door(kit, { wood: kit.of("wood", 0xb8562e), frame: dark, h: 2.42 }), 7, 0, 0.7, -Math.PI / 2); // prettier-ignore
  kit.board(kit.painted(256, 80, sign(["OFFICE"], "#f3e2b8", "#5a2418", "#d9a648")), 6.86, 2.9, 0.7, 1, 0.32, -Math.PI / 2); // prettier-ignore

  // The one with the temper.
  const [tx, ty, tz] = s.at("temperjar");
  const hot = kit.mover(jar(kit, 0.17, 0.42, kit.glow(0xff4a1c, 11)));
  const heat = s.light({ at: [tx, ty + 0.1, tz + 0.5], hex: 0xff5a20, power: 13, range: 4.5 });
  s.tick(({ time, dt, fact }) => {
    if (fact("temper.taken")) {
      kit.hide(hot);
      heat(0);
      return;
    }
    const a = Math.max(0, Math.sin(time * 1.7));
    const j = a * 0.018;
    kit.put(hot, tx + Math.sin(time * 61) * j, ty - 0.2 + Math.abs(Math.sin(time * 47)) * j, tz, Math.sin(time * 53) * j * 5, 0, Math.sin(time * 41) * j * 4); // prettier-ignore
    heat(0.7 + 0.4 * a);
    if (Math.random() < dt * 0.7) s.puff(tx, ty + 0.3, tz, 0, 0.5, 0.1, 1);
  });

  // The drawers that always want to go the same way.
  const [dx, , dz] = s.at("drawers");
  const chest = new Model();
  chest.box(oak, 0, 0, 0, 1.6, 1.9, 0.8, 0.03).box(dark, 0, 1.9, 0, 1.72, 0.08, 0.92, 0.02).box(dark, 0, 0, 0, 1.68, 0.12, 0.86); // prettier-ignore
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
    const [x, y] = [-0.585 + c * 0.39, 0.18 + r * 0.34];
    chest.box(kit.of("wood", 0x9a6238), x, y, 0.4, 0.36, 0.3, 0.03, 0.01).ball(brass, x, y + 0.1, 0.43, 0.024).box(kit.of("paper", 0xf4e8cc), x, y + 0.19, 0.415, 0.16, 0.06, 0.008);
  } // prettier-ignore
  m.turned(kit.of("cloth", 0x8a3a4a), dx, 0, dz, [[0.001, 0.01], [0.006, 1.2], [0, 1.22]].toReversed() as [number, number][], 30); // prettier-ignore
  const cabinet = kit.mover(chest);
  const one = kit.mover(new Model().box(kit.of("wood", 0x9a6238), 0, 0, 0, 0.36, 0.3, 0.36, 0.01).ball(brass, 0, 0.1, 0.2, 0.026)); // prettier-ignore
  s.tick(({ time, fact }) => {
    const turn = -0.75 + (fact("direction.taken") ? 0 : 0.16 * Math.sin(time * 0.9) + 0.02 * Math.sin(time * 31) * Math.max(0, Math.sin(time * 0.9))); // prettier-ignore
    kit.put(cabinet, dx, 0, dz, turn);
    const out = fact("direction.taken") ? 0.2 : 0.06 + 0.05 * Math.sin(time * 2.2);
    const [sn, cs] = [Math.sin(turn), Math.cos(turn)];
    kit.put(one, dx + cs * 0.195 + sn * (0.26 + out), 0.86, dz - sn * 0.195 + cs * (0.26 + out), turn); // prettier-ignore
  });

  // Empty jars.
  const [jx, , jz] = s.at("jars");
  const crate = kit.of("planks", 0xb8884e);
  m.box(crate, jx, 0, jz, 1.3, 0.08, 0.95);
  for (const a of [-1, 1]) m.box(crate, jx + a * 0.62, 0, jz, 0.06, 0.42, 0.95).box(crate, jx, 0, jz + a * 0.45, 1.3, 0.42, 0.06); // prettier-ignore
  const empty = jar(kit, 0.13, 0.38);
  for (let i = 0; i < 11; i++) m.add(empty, jx - 0.45 + (i % 4) * 0.3, 0.1 + (i > 7 ? 0.34 : 0), jz - 0.26 + (Math.floor(i / 4) % 3) * 0.27); // prettier-ignore
  kit.board(kit.painted(256, 64, sign(["FOR THINGS THAT", "HAVE NO EDGES"], "#3a2418", "#e8cc98")), jx, 0.21, jz + 0.485, 0.85, 0.24); // prettier-ignore

  // The ladder leans against everything there is.
  const [ax, , az] = s.at("ladder");
  const rung = kit.of("wood", 0xc08a50);
  for (const a of [-0.24, 0.24])
    m.pipe(
      rung,
      [
        [ax + a, 0, az + 0.55],
        [ax + a * 0.9, 6.4, az - 0.5],
      ],
      0.035,
      7,
    );
  for (let i = 0; i < 17; i++) m.pipe(rung, [[ax - 0.24, 0.3 + i * 0.36, az + 0.5 - i * 0.0591], [ax + 0.24, 0.3 + i * 0.36, az + 0.5 - i * 0.0591]], 0.02, 6); // prettier-ignore

  const [vx, vy, vz] = s.at("voicejar");
  const voice = kit.mover(jar(kit, 0.27, 0.6, kit.glow(0x4a5aff, 2.6)));
  s.tick(({ time, fact }) => {
    if (fact("voice.taken")) kit.hide(voice);
    else kit.put(voice, vx, vy - 0.28, vz, Math.sin(time * 38) * 0.02, 0, Math.sin(time * 29) * 0.02, 1 + 0.012 * Math.sin(time * 46)); // prettier-ignore
  });
  const [wx, wy, wz] = s.at("vacancybox");
  s.part(new Model().box(kit.of("paper", 0xfaf6ea), 0, 0, 0, 0.56, 0.4, 0.4, 0.01).add(sheet(s, ["VACANCY"], 0.34, 0.13), 0, 0.2, 0.215), wx, wy - 0.2, wz, (n) => !n.fact("vacancy.taken")); // prettier-ignore

  // A weekend, in a cage.
  const [cx, , cz] = s.at("weekend");
  const cage = new Model();
  cage.turned(brass, 0, 0.0, 0, [[0, 0.01], [0, 0.52], [0.08, 0.52], [0.08, 0.01]], 22).turned(kit.of("sand", 0xe8c870), 0, 0.08, 0, [[0, 0.5], [0.04, 0.4], [0.05, 0.01]], 18); // prettier-ignore
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.2832;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    cage.pipe(brass, [[x * 0.49, 0.05, z * 0.49], [x * 0.49, 0.85, z * 0.49], [x * 0.38, 1.1, z * 0.38], [0, 1.24, 0]], 0.011, 5); // prettier-ignore
  }
  cage.ring(brass, 0, 1.31, 0, 0.07, 0.014, 14);
  // Saturday and Sunday.
  for (const [a, hex] of [[-0.17, 0xffc040], [0.17, 0xff8a50]] as const) cage.ball(kit.glow(hex, 1.6), a, 0.27, 0.05, 0.16, [1, 1, 1], 14).ball(kit.plain(0x2a1a14, 0.3), a - 0.05, 0.3, 0.2, 0.017).ball(kit.plain(0x2a1a14, 0.3), a + 0.05, 0.3, 0.2, 0.017); // prettier-ignore
  const cloth = kit.of("cloth", 0x3f6a8a);
  cage.sheet(cloth, Array.from({ length: 6 }, (__, i) => Array.from({ length: 17 }, (_, k): V3 => {
    const a = Math.PI * 0.62 + (k / 16) * 4.0;
    const r = [0.03, 0.4, 0.52, 0.55, 0.57, 0.6][i]! + (i > 2 ? 0.03 * Math.sin(k * 2) : 0);
    return [Math.sin(a) * r, [1.27, 1.13, 0.86, 0.6, 0.35, 0.14][i]! + (i === 5 ? 0.05 * Math.sin(k * 1.3) : 0), Math.cos(a) * r];
  }))); // prettier-ignore
  m.add(cage, cx, 0, cz);
  s.light({ at: [cx - 0.2, 0.5, cz + 0.3], hex: 0xffb050, power: 4, range: 3 });

  const [ox, oy, oz] = s.at("lastword");
  const small = kit.mover(new Model().box(kit.of("paper", 0xc8433a), 0, 0, 0, 0.2, 0.15, 0.16, 0.01).box(brass, 0, 0.06, 0.08, 0.04, 0.04, 0.01)); // prettier-ignore
  s.tick(({ time }) => {
    const k = time % 4 < 0.7 ? Math.abs(Math.sin(time * 22)) * 0.05 : 0;
    kit.put(small, ox, oy - 0.1 + k, oz, 0.2);
  });
  const [gx, gy, gz] = s.at("marblebag");
  m.ball(kit.of("cloth", 0x7a5a9a), gx, gy - 0.07, gz, 0.13, [1.1, 0.8, 0.9], 14).turned(kit.of("cloth", 0x7a5a9a), gx, gy + 0.01, gz, [[0, 0.05], [0.04, 0.035], [0.1, 0.08]], 12).ring(kit.of("cloth", 0xe8c060), gx, gy + 0.045, gz, 0.045, 0.012, 14, true); // prettier-ignore
  const [ex, ey, ez] = s.at("echo");
  const echo = kit.mover(jar(kit, 0.14, 0.38, kit.glow(0x9ad8e8, 1.8)));
  const [kx, ky, kz] = s.at("chance");
  m.add(jar(kit, 0.15, 0.34, kit.glow(0xd8e860, 1.2)), kx, ky - 0.2, kz);
  const moths = Array.from({ length: 5 }, () => kit.mover(new Model().ball(kit.glow(0xe8f070, 5), 0, 0, 0, 0.022, [1, 1, 1], 6), false)); // prettier-ignore
  const [px, py, pz] = s.at("sleep");
  const pillow = kit.mover(
    new Model().ball(kit.of("cloth", 0xe8ecf8), 0, 0, 0, 0.4, [1.1, 0.5, 0.7], 16),
  );
  const net = kit.plain(0xb88a50, 0.9);
  for (const a of [-1, 1]) m.pipe(net, [[px + a * 1.0, 4.62, pz], [px + a * 0.55, 3.8, pz], [px, 3.44, pz + 0.16]], 0.014, 5).pipe(net, [[px + a * 1.0, 4.62, pz], [px + a * 0.55, 3.75, pz + 0.22], [px, 3.4, pz]], 0.014, 5); // prettier-ignore
  s.tick(({ time }) => {
    kit.put(echo, ex, ey - 0.18, ez, Math.sin(time * 2) * 0.1, 0, 0, 1 + 0.03 * Math.max(0, Math.sin(time * 5)) * Math.max(0, Math.sin(time * 0.8))); // prettier-ignore
    moths.forEach((slot, i) => {
      const t = (time * 0.35 + i * 0.2) % 1;
      kit.put(slot, kx + Math.sin(t * 9 + i) * 0.2 * t, ky + 0.12 + t * 0.7, kz + 0.1 + t * 0.35, 0, 0, 0, 1 - t); // prettier-ignore
    });
    kit.put(pillow, px, py - 0.08, pz, 0, 0, 0, 1, 1 + 0.12 * Math.sin(time * 1.4), 1);
  });

  // The index, on a stand of its own.
  const [ix, iy, iz] = s.at("index");
  m.turned(dark, ix, 0, iz, [[0, 0.01], [0, 0.34], [0.07, 0.3], [0.13, 0.07], [iy - 0.2, 0.06], [iy - 0.16, 0.2], [iy - 0.12, 0.01]], 16); // prettier-ignore
  const book = new Model().box(kit.of("cloth", 0x2f5a6a), 0, 0, 0, 1.0, 0.05, 0.66, 0.01);
  for (const a of [-1, 1])
    book.box(kit.of("paper", 0xf4e8cc), a * 0.24, 0.05, 0, 0.46, 0.1, 0.6, 0.03);
  for (let i = 0; i < 8; i++) for (const a of [-1, 1]) book.box(kit.plain(0x5a4a5a, 0.9), a * 0.24, 0.151, -0.22 + i * 0.06, 0.34 - ((i * 5) % 3) * 0.05, 0.002, 0.01); // prettier-ignore
  m.add(book, ix, iy - 0.12, iz + 0.05, 0, 1, 0.38);
  s.light({ at: [-4, 7, 7], to: [-0.6, 0.6, -1.6], hex: 0xffd8b0, power: 1150, range: 24, wide: 0.68, shadow: true, dry: true }); // prettier-ignore
  s.light({ at: [-3.4, 3.4, 0.5], hex: 0xffa860, power: 46, range: 8, dry: true });
  s.light({ at: [3.6, 3.4, 0.5], hex: 0xffa860, power: 46, range: 8, dry: true });
}
