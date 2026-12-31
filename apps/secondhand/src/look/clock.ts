/** What stands: the face, the case around it, the gates, the wheels below, the stand of the flame, and the two hands. */
import type { MeshData } from "@vektor/engine";
import { isLean } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ARENA, HAND } from "../core/tuning";
import { drawDial } from "./dial";
import { type Kit, Model } from "./kit";

const TAU = Math.PI * 2;
/** A level disc whose picture lies as one sees it from above, twelve away from the player. */
function face(radius: number): MeshData {
  const [rings, n] = [10, 72];
  const vertices = new Float32Array((rings * n + 1) * 8);
  const put = (i: number, x: number, z: number): void =>
    vertices.set([x, 0, z, 0, 1, 0, x / radius / 2 + 0.5, z / radius / 2 + 0.5], i * 8);
  put(0, 0, 0);
  for (let r = 0; r < rings; r++)
    for (let k = 0; k < n; k++) {
      const [a, d] = [(k / n) * TAU, ((r + 1) / rings) * radius];
      put(1 + r * n + k, Math.sin(a) * d, Math.cos(a) * d);
    }
  const indices: number[] = [];
  for (let k = 0; k < n; k++) {
    const next = (k + 1) % n;
    indices.push(0, 1 + k, 1 + next);
    for (let r = 0; r < rings - 1; r++) {
      const [a, b, c, d] = [1 + r * n + k, 1 + r * n + next, 1 + (r + 1) * n + k, 1 + (r + 1) * n + next]; // prettier-ignore
      indices.push(a, c, d, a, d, b);
    }
  }
  return { vertices, indices: new Uint32Array(indices) };
}
/** A wheel with teeth and spokes, flat, in the plane of the face. */
export function wheel(kit: Kit, radius: number, teeth: number): Model {
  const m = new Model();
  const brass = kit.of("brass", 0xb07a35, { metallic: 1 });
  const ring = (r: number, w: number, h: number): void =>
    m.round(brass).lathe(
      [
        [-h, r - w],
        [-h, r],
        [h, r],
        [h, r - w],
        [-h, r - w],
      ],
      56,
      [0, 0, 0],
      "y",
    );
  ring(radius, radius * 0.16, 0.2);
  ring(radius * 0.24, radius * 0.16, 0.3);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    m.flat(brass).box([Math.sin(a) * (radius + 0.16), 0, Math.cos(a) * (radius + 0.16)], [0.17, 0.18, 0.24], 0.03, a); // prettier-ignore
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    m.round(brass).pipe([[Math.sin(a) * radius * 0.2, 0, Math.cos(a) * radius * 0.2], [Math.sin(a) * radius * 0.88, 0, Math.cos(a) * radius * 0.88]], radius * 0.045, 8); // prettier-ignore
  }
  return m;
}
/** Points to where the next ones come from: short, with a heart. Built towards -z. */
export function hourHand(kit: Kit): Model {
  const m = new Model();
  const gold = kit.of("brass", 0xd9a441, { metallic: 1 });
  const flat = (outline: (readonly [number, number])[], half = 0.03): void =>
    m.flat(gold).prism(outline, [0, 0.05, 0], [1, 0, 0], [0, 0, -1], half);
  flat([
    [-0.13, 1.2],
    [0.13, 1.2],
    [0.09, 4.6],
    [-0.09, 4.6],
  ]);
  flat([[-0.09, 4.55], [0.09, 4.55], [0.42, 5.1], [0.42, 5.4], [0, 6.5], [-0.42, 5.4], [-0.42, 5.1]]); // prettier-ignore
  m.flat(kit.glow(0xff7a3a, 3)).prism([[-0.2, 5.25], [0, 4.98], [0.2, 5.25], [0, 5.95]], [0, 0.09, 0], [1, 0, 0], [0, 0, -1], 0.012); // prettier-ignore
  return m;
}
/** Goes round once in a loop, at the height of a knee. */
export function bigHand(kit: Kit): Model {
  const m = new Model();
  const gold = kit.of("brass", 0xf0c25a, { metallic: 1 });
  const h = HAND.reach;
  m.flat(gold).prism([[-0.16, 1.1], [0.16, 1.1], [0.1, h - 1.2], [0, h], [-0.1, h - 1.2]], [0, 0.3, 0], [1, 0, 0], [0, 0, -1], 0.035); // prettier-ignore
  m.flat(kit.glow(0xffd98a, 5)).prism([[-0.03, 1.5], [0.03, 1.5], [0.02, h - 1], [-0.02, h - 1]], [0, 0.345, 0], [1, 0, 0], [0, 0, -1], 0.008); // prettier-ignore
  return m;
}
/** The light over a gate. */
export function gateLight(kit: Kit, colour: number, times: number): Model {
  const m = new Model();
  m.round(kit.glow(colour, times)).lathe([[-0.2, 0], [-0.14, 0.14], [0, 0.2], [0.14, 0.14], [0.2, 0]], 12, [0, 0, 0], "y"); // prettier-ignore
  return m;
}
export function tongue(kit: Kit): Model {
  const m = new Model();
  m.round(kit.glow(0xff8a2a, 9)).lathe([[0, 0], [0.05, 0.2], [0.25, 0.3], [0.55, 0.22], [0.85, 0.09], [1.12, 0]], 14, [0, 0, 0], "y"); // prettier-ignore
  return m;
}
export const GATE_HIGH = 2.05;

export function placeClock(kit: Kit): void {
  const { engine } = kit;
  const lean = isLean(engine.context.quality.tier);
  const size = lean ? 1024 : 2048;
  const picture = engine.createPicture(size, size);
  picture.update(drawDial(size));
  engine.addBatch({
    mesh: engine.addMesh(face(ARENA)),
    material: engine.addMaterial({ baseColor: [0.05, 0.08, 0.18], roughness: 0.42, picture, gilding: 34, relief: 2 }), // prettier-ignore
    transforms: kit.still,
    instances: new Uint32Array([0]),
  });
  const m = new Model();
  const brass = kit.of("brass", 0xc48f3e, { metallic: 1 });
  const wood = kit.of("wood", 0x4a2a1c);
  // The rim: a groove of brass, then the case.
  m.round(brass).lathe([[-0.3, ARENA], [0.16, ARENA], [0.24, ARENA + 0.1], [0.24, ARENA + 0.32], [0.1, ARENA + 0.42], [-0.05, ARENA + 0.42]].map(([y, r]) => [y!, r!] as const).toReversed(), 120, [0, 0, 0], "y"); // prettier-ignore
  m.round(wood).lathe([[-1.3, 11.2], [-1.3, 13.5], [-0.9, 13.9], [-0.35, 13.8], [-0.12, 13.3], [-0.06, 11.4]], 120, [0, 0, 0], "y"); // prettier-ignore
  m.round(brass).lathe([[-0.5, 13.72], [-0.5, 13.94], [-0.38, 13.94], [-0.38, 13.72]], 120, [0, 0, 0], "y"); // prettier-ignore
  // Twelve gates, each a small arch over the way in.
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * TAU;
    const at = (side: number, y: number, r = 12.35): V3 => [
      Math.sin(a) * r + Math.cos(a) * side,
      y,
      Math.cos(a) * r - Math.sin(a) * side,
    ];
    m.round(brass).pipe([at(-1.35, -0.1), at(-1.35, 0.9), ...Array.from({ length: 9 }, (_, i) => at(-Math.cos((i / 8) * Math.PI) * 1.35, 0.9 + Math.sin((i / 8) * Math.PI) * 0.85)), at(1.35, 0.9), at(1.35, -0.1)], 0.085, 8); // prettier-ignore
    for (const s of [-1.35, 1.35]) {
      const [x, , z] = at(s, 0);
      m.round(brass).lathe(
        [
          [-0.1, 0.2],
          [0.1, 0.2],
          [0.16, 0.13],
          [0.16, 0],
        ],
        14,
        [x, 0, z],
        "y",
      );
    }
  }
  // Where the flame stands.
  m.round(brass).lathe([[0, 1.05], [0.1, 1.05], [0.16, 0.95], [0.18, 0.7], [0.42, 0.46], [0.7, 0.36], [0.82, 0.5], [0.9, 0.62], [0.98, 0.62], [1.0, 0.5], [0.94, 0.3], [0.92, 0]], 32, [0, 0, 0], "y"); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const p = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    m.round(brass).pipe([p(0.55, 0.95), p(0.72, 1.5), p(0.5, 2.15), p(0.1, 2.45)], 0.026, 6);
  }
  m.round(brass).lathe([[2.38, 0], [2.4, 0.2], [2.46, 0.14], [2.62, 0.04], [2.7, 0]], 16, [0, 0, 0], "y"); // prettier-ignore
  kit.place(m);
}
