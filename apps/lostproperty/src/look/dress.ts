/** What people hold in their hands or have on their faces. */
import type { V3 } from "@vektor/shell";
import type { Figure } from "./figures";
import { type Kit, Model } from "./kit";
import { sign, suitcase } from "./shapes";

type Dress = (f: Figure, kit: Kit) => void;
const cards = (kit: Kit): Model => {
  const m = new Model();
  for (let i = 0; i < 5; i++) m.box(kit.of("paper", i % 2 ? 0xf8f0dc : 0xf0e0c0), -0.08 + i * 0.04, -0.02 - Math.abs(i - 2) * 0.006, 0.07 + i * 0.004, 0.09, 0.14, 0.004, 0, (i - 2) * 0.1); // prettier-ignore
  return m;
};
export const DRESS: Readonly<Record<string, Dress>> = {
  sharpe(f, kit) {
    f.hold("bag", new Model().add(suitcase(kit, 0.34, 0.24, 0.1, 0x4a4e5a), 0.02, -0.3, 0.05));
  },
  crumb(f, kit) {
    const m = new Model();
    m.turned(kit.plain(0xf4ecd8, 0.25), 0.02, -0.02, 0.08, [[0, 0.01], [0, 0.045], [0.09, 0.062], [0.09, 0.052], [0.02, 0.03]], 14); // prettier-ignore
    f.hold("cup", m);
  },
  linger(f, kit) {
    const m = new Model();
    const p = kit.of("paper", 0xe8dcc0);
    m.sheet(p, [-0.17, 0.17].map((y): V3[] => [-0.12, 0.02, 0.14, 0.27, 0.4].map((x, i): V3 => [x, y + 0.06, 0.1 + (i === 2 ? 0.03 : i % 2 ? 0.0 : -0.02)]))); // prettier-ignore
    for (let i = 0; i < 6; i++) for (const x of [0.0, 0.27]) m.box(kit.plain(0x6a6258, 0.9), x, -0.06 + i * 0.045, 0.125, 0.17, 0.01, 0.004); // prettier-ignore
    f.hold("paper", m);
  },
  dot(f, kit) {
    const m = new Model();
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.2832;
      m.ball(kit.plain([0xc8433a, 0xe0a030, 0x2f7a78][i % 3]!, 0.3), 0.06 + Math.sin(a) * 0.09, -0.04 + Math.cos(a) * 0.06, 0.08, 0.017, [1, 1, 1], 6); // prettier-ignore
    }
    f.hold("beads", m);
    f.hold("cards", cards(kit));
  },
  strake(f, kit) {
    const m = new Model();
    m.pipe(
      kit.of("wood", 0x8a5a34),
      [
        [0, -1.1, 0.03],
        [0, 0.55, 0.03],
      ],
      0.02,
      7,
    );
    m.box(kit.of("cloth", 0xc8433a), 0.16, 0.36, 0.03, 0.3, 0.17, 0.01);
    f.hold("stick", m);
  },
  ida(f, kit) {
    const m = new Model();
    const steel = kit.brass(0xb8c0c8, 0.3);
    m.box(steel, 0, -0.03, 0.12, 0.035, 0.025, 0.3, 0.008).ring(steel, 0, -0.02, 0.3, 0.05, 0.014, 14, true); // prettier-ignore
    f.hold("spanner", m);
  },
  winifred(f, kit) {
    const m = new Model();
    const china = kit.plain(0xf0e8d8, 0.2);
    m.ball(china, 0.02, 0.02, 0.12, 0.085, [1, 0.85, 1], 14).pipe(china, [[0.02, 0.0, 0.18], [0.02, 0.03, 0.24], [0.02, 0.09, 0.27]], 0.014, 6).ball(kit.plain(0x3a7ab8, 0.3), 0.02, 0.1, 0.12, 0.02); // prettier-ignore
    f.hold("pot", m);
  },
  bassavel(f, kit) {
    f.hold("cards", cards(kit));
    const r = f.round;
    const m = new Model();
    m.sheet(kit.of("cloth", 0xfaf6ea), Array.from({ length: 6 }, (__, i): V3[] => {
      const y = r * (1.75 - i * 0.38);
      return Array.from({ length: 7 }, (_, j): V3 => {
        const x = (j / 6 - 0.5) * r * (1.5 + i * 0.12);
        return [x, y, Math.sqrt(Math.max(0.0001, r * r * 1.35 - x * x * 0.8)) * (i < 1 ? 0.88 : 1.0) + 0.012 * Math.sin(j * 2 + i)];
      });
    })); // prettier-ignore
    f.wear("napkin", m);
  },
  doubt(f, kit) {
    const m = new Model();
    m.box(kit.of("cloth", 0x8a3a4a), 0.05, -0.22, 0.12, 0.34, 0.24, 0.16, 0.05).ball(
      kit.brass(),
      0.05,
      0.03,
      0.12,
      0.02,
    );
    m.pipe(kit.plain(0x4a2430, 0.5), [[-0.06, 0.02, 0.12], [-0.02, 0.12, 0.12], [0.12, 0.12, 0.12], [0.16, 0.02, 0.12]], 0.012); // prettier-ignore
    f.hold("bag", m);
  },
  after(f, kit) {
    const m = new Model();
    m.ball(kit.plain(0x8a5a34, 0.4), 0.02, 0, 0.12, 0.07, [0.8, 0.7, 1.7], 10).turned(kit.plain(0x8a5a34, 0.4), 0.02, 0.0, 0.06, [[0, 0.055], [0.09, 0.05]], 10); // prettier-ignore
    f.hold("shoe", m);
  },
  stubb(f, kit) {
    const m = new Model();
    m.pipe(
      kit.of("wood", 0xa87a4a),
      [
        [0.02, -0.75, 0.05],
        [0.02, 1.0, 0.05],
      ],
      0.02,
      6,
    );
    m.box(kit.of("paper", 0xf4e8c8), 0.02, 0.95, 0.05, 1.05, 0.78, 0.03);
    const w = 1.05;
    const h = 0.78;
    const mat = kit.painted(384, 288, sign(["LET US NOT", "STAND FOR THIS", "ANY LONGER!", "^since the year of the great frost the undersigned", "^has been standing here and has put forward the following"], "#7a1f18", "#f6eccc", "#7a1f18")); // prettier-ignore
    m.copies.push([mat, { vertices: new Float32Array([[-w / 2, -h / 2, 0, 0, 0, 1, 0, 1], [w / 2, -h / 2, 0, 0, 0, 1, 1, 1], [w / 2, h / 2, 0, 0, 0, 1, 1, 0], [-w / 2, h / 2, 0, 0, 0, 1, 0, 0]].map(([x, y, , ...r]) => [x! + 0.02, y! + 0.95 + h / 2, 0.067, ...r]).flat()), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) }]); // prettier-ignore
    f.hold("placard", m);
  },
  pell(f, kit) {
    f.hold("case", new Model().add(suitcase(kit, 0.5, 0.34, 0.15, 0x3f8a5a), 0.02, -0.4, 0.05));
  },
};
