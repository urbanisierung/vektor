/** The Grand Palais, 1900: a nave of glass and iron 190 m long, a dome where the halls cross. Its stone below is the map's. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell/shape";
import { group } from "@vektor/hudson/landmarks/parts";

const [FOOT, RISE, HALF] = [25, 17.5, 21.5];

/** A long glass vault with hipped ends along z (or x, `turned`). */
function vault(kit: Kit, long: number, turned: boolean): void {
  const at = (x: number, y: number, z: number): V3 => (turned ? [-z, y, x] : [x, y, z]);
  const steps = 14;
  const arch = (z: number, over = 0, tight = 1): V3[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = Math.PI * (1 - i / steps);
      return at(Math.cos(a) * (HALF + over) * tight, FOOT + Math.sin(a) * (RISE + over) * tight, z);
    });
  const half = long / 2;
  const rows: [number, number][] = [
    [-half, 0.001],
    [-half + 1.2, 0.45],
    [-half + 4, 0.75],
    [-half + 9, 0.95],
    [-half + 14, 1],
    [half - 14, 1],
    [half - 9, 0.95],
    [half - 4, 0.75],
    [half - 1.2, 0.45],
    [half, 0.001],
  ];
  kit.both("vaultGlass").grid(rows.map(([z, tight]) => arch(z, 0, tight)));
  const line = kit.near("lineFloodSteel");
  for (let z = -half + 14; z <= half - 13.9; z += 5.6) line.line(arch(z, 0.12), 0.13);
  for (let i = 1; i < steps; i++) {
    const a = Math.PI * (i / steps);
    const p = (z: number): V3 =>
      at(Math.cos(a) * (HALF + 0.1), FOOT + Math.sin(a) * (RISE + 0.1), z);
    line.line([p(-half + 14), p(half - 14)], i === steps / 2 ? 0.3 : 0.07);
  }
}

export const grandPalais: Model = {
  id: "grand-palais",
  marks: [5],
  at: [-708.4, 37.4, -496.6],
  bearing: 4.4,
  far: 800,
  build(kit) {
    vault(kit, 188, false);
    vault(kit, 96, true);
    const dome: [number, number][] = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * (Math.PI / 2);
      return [Math.sin(a) * 15, 4 + Math.cos(a) * 19.5];
    });
    kit.both("vaultGlass").lathe([0, FOOT + 9, 0], dome, 32);
    const line = kit.near("lineFloodSteel");
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      line.line(
        dome.map(([y, r]): V3 => [Math.cos(a) * (r + 0.1), FOOT + 9 + y, Math.sin(a) * (r + 0.1)]),
        0.14,
      );
    }
    kit.both("floodSteelBright").lathe(
      [0, FOOT + 23, 0],
      [
        [0, 7.4],
        [0.8, 7.4],
        [0.9, 4],
        [3.6, 4],
        [4, 4.6],
        [5.6, 2.4],
        [6.6, 0.6],
        [9, 0.4],
        [9.2, 0],
      ],
      20,
    );
    kit.near("bronzeDark").bar([0, 54, 0], [0, 70, 0], 0.22);
    // Teams of four horses leap from the corners of the front.
    for (const x of [-26, 26])
      for (const z of [-70, 70]) group(kit, [x, 24, z], [6, 7, 5], 5, "floodCopper");
  },
};
