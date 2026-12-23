/** Lettering: metal letters on walls, hanging banners and lit exit signs. */
import { Room } from "@vektor/heist-wasm";
import { glyphs, type Mesher, textWidth, type V3 } from "@vektor/shell";
import { type Kit, NO_ROOM } from "./kit";
import { onWall, type Palette, slab } from "./rooms";

/** Letters centred on `at`, standing `depth` off a wall that faces `yaw`. */
export function letters(
  m: Mesher,
  text: string,
  size: number,
  at: V3,
  yaw: number,
  depth = 0.004,
): void {
  const x = -textWidth(text, size) / 2;
  const u: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const origin = onWall(at, yaw, x, -size / 2, depth / 2);
  for (const poly of glyphs(text, size)) m.prism(poly, origin, u, [0, 1, 0], depth / 2);
}

/** A felt banner on two brass rods; `at` is the middle of its top on the wall. */
function banner(kit: Kit, p: Palette, at: V3, yaw: number, title: string, year: string): void {
  const room = Room.atrium;
  const cloth = kit.mesh(kit.materials.felt, room);
  const rod = kit.mesh(p.brass, room);
  const ink = kit.mesh(p.sill, room, false);
  const width = 1.15;
  const drop = 2.5;
  // Soft folds: narrow strips at changing depths.
  const n = 24;
  const rows = [0, -drop].map((y) =>
    Array.from({ length: n + 1 }, (_, i) =>
      onWall(at, yaw, (i / n - 0.5) * width, y, 0.055 + 0.014 * Math.sin(i * 0.9)),
    ),
  );
  cloth.grid(rows);
  for (const y of [0.01, -drop]) {
    rod.pipe(
      [onWall(at, yaw, -width / 2 - 0.08, y, 0.055), onWall(at, yaw, width / 2 + 0.08, y, 0.055)],
      0.018,
      8,
    );
  }
  letters(ink, title, 0.17, onWall(at, yaw, 0, -0.55, 0.075), yaw);
  letters(ink, year, 0.09, onWall(at, yaw, 0, -0.85, 0.075), yaw);
  slab(ink, onWall(at, yaw, -0.3, -1.06, 0.07), onWall(at, yaw, 0.3, -1.05, 0.074));
  const ring = 0.33;
  for (let k = 0; k < 2; k++) {
    ink.pipe(
      Array.from({ length: 33 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        return onWall(
          at,
          yaw,
          Math.cos(a) * ring * (k ? 0.45 : 1),
          -1.7 + Math.sin(a) * ring * (k ? 1 : 0.45),
          0.074,
        );
      }),
      0.008,
      5,
    );
  }
}

/** A green running sign with a lit word. */
export function exitSign(kit: Kit, at: V3, yaw: number, text = "EXIT →"): void {
  const body = kit.mesh(kit.materials.darkSteel, NO_ROOM, false);
  const face = kit.mesh(kit.glow([0.012, 0.42, 0.14]), NO_ROOM, false);
  const word = kit.mesh(kit.glow([1.2, 1.9, 1.4]), NO_ROOM, false);
  body.box(onWall(at, yaw, 0, 0, 0.025), [0.29, 0.1, 0.025], 0.008, yaw);
  face.box(onWall(at, yaw, 0, 0, 0.052), [0.265, 0.077, 0.003], 0, yaw);
  letters(word, text, 0.085, onWall(at, yaw, 0, 0, 0.056), yaw, 0.002);
}

export function buildSigns(kit: Kit, p: Palette): void {
  const north = -11.4;
  // The name over the corridor door, in brass, on a dark stone band.
  slab(
    kit.mesh(kit.materials.darkMarble, Room.atrium),
    [-3.2, 2.72, north],
    [3.2, 3.62, north + 0.04],
    0.008,
  );
  letters(kit.mesh(p.brass, Room.atrium), "MUSEUM OF FORM", 0.42, [0, 3.17, north + 0.04], 0, 0.05);
  banner(kit, p, [-4.1, 3.6, north], 0, "ANTIQUITY", "WEST WING");
  banner(kit, p, [4.1, 3.6, north], 0, "INDUSTRY", "EAST WING");
  for (const [x, z, yaw, word] of [
    [-6.3, 7, Math.PI / 2, "ANTIQUITIES"],
    [6.3, 7, -Math.PI / 2, "DESIGN"],
    [6.3, -5.8, -Math.PI / 2, "VAULT"],
    [-6.3, -5.7, Math.PI / 2, "ARCHIVE"],
  ] as const) {
    letters(kit.mesh(p.brass, Room.atrium), word, 0.17, [x, 2.92, z], yaw, 0.02);
  }
  const Q = Math.PI / 2;
  exitSign(kit, [0, 2.65, north], 0);
  exitSign(kit, [-7.7, 2.85, 7], -Q, "← EXIT");
  exitSign(kit, [7.7, 2.85, 7], Q);
  exitSign(kit, [-14, 2.95, 0.1], 0);
  exitSign(kit, [14, 2.95, 0.1], 0);
  exitSign(kit, [-15, 2.2, -11.6], Math.PI, "← EXIT");
  exitSign(kit, [15, 2.2, -11.6], Math.PI);
  exitSign(kit, [-14, 7.05, 0.1], 0);
  exitSign(kit, [14, 7.05, 0.1], 0);
}
