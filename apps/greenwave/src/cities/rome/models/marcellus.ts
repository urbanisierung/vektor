/**
 * The theatre of Marcellus: the curve of two rows of travertine arches that looks to the road, on it the houses of the Savelli and Orsini,
 * beside it the three columns of the temple of Apollo.
 */
import type { Model } from "@vektor/hudson/landmarks/model";
import type { P2, V3 } from "@vektor/shell/shape";
import { columns } from "../../paris/models/parts";
import { archFill, archWall, cornice, frame, panel } from "./arches";

/** Middle and radius of the curve, in the world. */
const [CX, CZ, R] = [-58, 480, 60];
const [FROM, TO, BAYS] = [-92, 4, 17];

/** The corner of the curve at bay `i`. */
const on = (i: number, r: number = R): P2 => {
  const a = ((FROM + ((TO - FROM) * i) / BAYS) * Math.PI) / 180;
  return [Math.cos(a) * r, Math.sin(a) * r];
};

export const marcellus: Model = {
  id: "marcellus",
  marks: [5],
  at: [CX, 16, CZ],
  far: 1000,
  build(kit) {
    for (let i = 0; i < BAYS; i++) {
      const f = frame(on(i), on(i + 1));
      const w = f.long;
      // The upper row has lost its arches towards both ends.
      const upper = i > 0 && i < BAYS - 2;
      const storeys = upper
        ? ([
            [-1.5, 10.6, 0, 7.8],
            [10.6, 20.4, 11.8, 18],
          ] as const)
        : ([[-1.5, 10.6, 0, 7.8]] as const);
      for (const [y0, y1, sill, top] of storeys) {
        archWall(kit, f, {
          x: [0, w],
          y: [y0, y1],
          arch: [w / 2, 3.7, Math.max(0, sill), top],
          depth: 2,
          wall: sill ? "floodStoneMid" : "floodStone",
          jamb: "floodStoneDim",
          soffit: "floodOchre",
          steps: 7,
        });
        // The half column with its capital, and the entablature.
        const n = Math.atan2(f.n[2], f.n[0]);
        const high = y1 - 1.5 - Math.max(0, sill);
        kit.near("floodCream").lathe(
          f.at(0, Math.max(0, sill)),
          [
            [0, 0.7],
            [0.6, 0.5],
            [high - 0.8, 0.44],
            [high - 0.15, 0.75],
            [high, 0.75],
          ],
          6,
          [n - Math.PI / 2, n + Math.PI / 2],
        );
        cornice(kit, "floodCream", f, [0, w], [y1 - 1.5, y1 - 0.9], 0.45);
        panel(kit, "floodStoneDim", f, [0, w], [y1 - 0.9, y1 - 0.5], 0.05);
        cornice(kit, "floodCream", f, [-0.1, w + 0.1], [y1 - 0.5, y1], 0.9);
        // The vault behind, shut up and lit.
        const [a, b] = [f.at(0, 0, -2), f.at(w, 0, -2)];
        const back = frame([a[0], a[2]], [b[0], b[2]]);
        panel(kit, "floodBrickDim", back, [0, back.long], [y0, y1]);
        archFill(
          kit,
          i % 3 ? "floodOchreDim" : "archGlow",
          back,
          [back.long / 2, 2.6, Math.max(0, sill), top - 0.8],
          0.1,
          6,
        );
      }
      // The palace on top: plaster in ochre, two rows of windows, a tiled edge. Ruined tufa where it does not reach.
      const s = frame(on(i, R - 1.2), on(i + 1, R - 1.2));
      if (upper) {
        const high = i > 10 ? 29 : 31;
        panel(kit, i > 6 && i < 11 ? "floodOchre" : "floodOchreDim", s, [0, s.long], [20.4, high]);
        for (const [y0, y1] of [
          [22.2, 24.6],
          [26.4, 28.4],
        ] as const)
          for (const x of [0.28, 0.72]) {
            const lit = (i * 3 + (x > 0.5 ? 1 : 0) + (y0 > 24 ? 2 : 0)) % 5 === 0;
            panel(
              kit,
              "floodCream",
              s,
              [s.long * x - 0.8, s.long * x + 0.8],
              [y0 - 0.25, y1 + 0.3],
              0.04,
            );
            panel(
              kit,
              lit ? "warmWindow" : "floodStoneDim",
              s,
              [s.long * x - 0.55, s.long * x + 0.55],
              [y0, y1],
              0.08,
            );
          }
        cornice(kit, "floodStoneMid", s, [0, s.long], [high - 0.5, high], 0.6);
        kit
          .near("clayRoof")
          .facing(
            [
              s.at(0, high, 0.6),
              s.at(s.long, high, 0.6),
              s.at(s.long, high + 1.8, -4),
              s.at(0, high + 1.8, -4),
            ],
            [0, 1, 0],
          );
        kit
          .near("floodStoneMid")
          .facing([f.at(0, 20.4), f.at(w, 20.4), s.at(s.long, 20.4), s.at(0, 20.4)], [0, 1, 0]);
      } else {
        panel(kit, "floodBrick", s, [0, s.long], [10.6, 14 + ((i * 5) % 4)]);
        panel(kit, "floodBrickDim", s, [0, s.long], [10.6, 14 + ((i * 5) % 4)], -0.6, "near", true);
      }
      // Its back, seen over the Tiber's side.
      const inner = frame(on(i, R - 14), on(i + 1, R - 14));
      panel(kit, "floodBrickDim", inner, [0, inner.long], [-1.5, upper ? 29 : 11], 0, "near", true);
      panel(kit, "floodOchreDim", f, [0, w], [-1.5, upper ? 29 : 12], -0.4, "far");
      panel(kit, "floodStone", f, [0, w], [9.8, 10.6], 0.1, "far");
      panel(kit, "archGlow", f, [w / 2 - 1.6, w / 2 + 1.6], [0.5, 7], 0.1, "far");
    }
    // Ends.
    for (const i of [0, BAYS]) {
      const [a, b] = [on(i), on(i, R - 14)];
      const end = i ? frame(b, a) : frame(a, b);
      panel(kit, "floodBrick", end, [0, end.long], [-1.5, 11]);
      panel(kit, "floodBrick", end, [0, end.long], [-1.5, 11], 0, "near", true);
    }
    // Apollo Sosianus: three white columns and the piece of frieze that they carry.
    const at: V3[] = [
      [14, 1.6, -69],
      [18.3, 1.6, -68],
      [22.6, 1.6, -67],
    ];
    kit.near("floodStoneMid").bar([12.4, 0.8, -69.4], [24.2, 0.8, -66.6], 3.2, 1.8, true);
    columns(kit, at, 13, 0.75, "floodMarble", 12);
    for (const [y, wide, tall, stuff] of [
      [15, 1.7, 0.9, "floodCream"],
      [15.9, 1.4, 0.9, "floodStoneDim"],
      [16.7, 2.3, 0.6, "floodCream"],
    ] as const)
      kit.near(stuff).bar([13, y, -69.2], [23.6, y, -66.8], wide, tall, true);
    kit.far("floodMarble").box([18.3, 9, -68], [7, 16, 5]);
  },
};
