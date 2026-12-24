/** Mast, swashplate and head, three blades on their own joints, the tail rotor, and the discs that stand for them. */
import { add, Mesher, scale, sub, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { airfoil, curve, Skin, steps, type Surface } from "../shape";
import { eased, outward, revolve, rod } from "../kite/kit";
import { type Kit, screw } from "./kit";
import { MAST, RADIUS, TAIL_HUB, TAIL_RADIUS } from "./shape";

export const BLADES = 3;
const TURN = Math.PI * 2;
/** Radius of the flapping hinge, of the blade's root and of where it bends. */
const HINGE = 0.17;
const ROOT = 0.62;
const BEND = 2.7;
const CHORD = 0.22;
/** Height of the swashplate, and where the pitch links stand. */
const PLATE = 1.4;
const LINK = 0.17;

/** Turns about the mast: from the blade that points to +x, anticlockwise seen from above. */
const about =
  (a: number) =>
  ([x, y, z]: V3): V3 => [Math.cos(a) * x + Math.sin(a) * z, y, Math.cos(a) * z - Math.sin(a) * x];

const twist = curve([
  [ROOT, 0.13],
  [2.5, 0.06],
  [RADIUS, 0.0],
]);
/** The blade that points to +x, its leading edge ahead at -z. `t` as `airfoil`. */
const blade: Surface = (r, t) => {
  const tip = Math.max(0, (r - (RADIUS - 0.14)) / 0.14);
  const root = Math.min(1, (r - ROOT) / 0.22);
  const chord = CHORD * (0.55 + 0.45 * root) * (1 - 0.3 * tip ** 3);
  const [along, up] = airfoil(t, (0.11 + 0.08 * (1 - root)) * (1 - 0.7 * tip ** 2), 0.012);
  const a = twist(r)[0]!;
  const back = (along - 0.25) * chord + 0.04 * tip * tip;
  return [
    r,
    MAST[1] + up * chord * Math.cos(a) - back * Math.sin(a),
    back * Math.cos(a) + up * chord * Math.sin(a),
  ];
};

/** A blade's parts between two radii, each paint its own skin. */
function bladeSpan(skins: { paint: Skin; metal: Skin; tip: Skin }, rs: number[]): void {
  const inside: V3 = [(rs[0]! + rs.at(-1)!) / 2, MAST[1], 0.02];
  const back = [...eased(0, 0.38, 7), ...eased(0.62, 1, 7)];
  const half = back.length / 2;
  const plain = rs.filter((r) => r <= 4.62);
  const tip = rs.filter((r) => r >= 4.62);
  for (const [list, skin] of [
    [plain, skins.paint],
    [tip, skins.tip],
  ] as const) {
    if (list.length < 2) continue;
    outward(skin, blade, list, back.slice(0, half), inside);
    outward(skin, blade, list, back.slice(half), inside);
  }
  // The strip on the leading edge.
  outward(skins.metal, blade, rs, eased(0.38, 0.62, 8), inside);
}

function closing(skin: Skin, r: number, side: number): void {
  const ring = steps(0, 1, 24)
    .slice(0, -1)
    .map((t) => blade(r, t));
  const mesher = new Mesher();
  mesher.face(ring, [side, 0, 0]);
  skin.add(mesher);
}

export interface MainRotor {
  /** Turns with the rotor. */
  head: Joint;
  blades: readonly { flap: Joint; pitch: Joint; inner: Joint; bend: Joint }[];
  links: readonly Joint[];
  /** The swashplate: tilts and slides. */
  plate: { x: Joint; z: Joint; ring: Joint };
  /** The disc's tilt, back and right. */
  disc: { x: Joint; z: Joint };
}

const plateRing = (skin: Skin, y: number, r: number, high: number): void => {
  revolve(
    skin,
    [
      [0, 0.06],
      [0, r - 0.012],
      [0.012, r],
      [high - 0.012, r],
      [high, r - 0.012],
      [high, 0.06],
    ],
    [0, y, 0],
    [0, 1, 0],
    28,
  );
};

function buildHead(kit: Kit): Omit<MainRotor, "disc"> {
  const head = kit.joint(MAST, [0, 1, 0]);
  const [, hy] = MAST;

  // The transmission under its collar, and the mast.
  revolve(
    kit.skin("cast"),
    [
      [0, 0.23],
      [0.09, 0.2],
      [0.15, 0.11],
      [0.19, 0.085],
      [0.21, 0.05],
    ],
    [0, 1.04, 0],
    [0, 1, 0],
    28,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TURN;
    screw(
      kit.skin("alloy"),
      [Math.cos(a) * 0.19, 1.145, Math.sin(a) * 0.19],
      [Math.cos(a), 1.4, Math.sin(a)],
      0.011,
    );
  }
  revolve(
    kit.skin("steel"),
    [
      [0, 0.045],
      [hy - 1.1, 0.045],
    ],
    [0, 1.1, 0],
    [0, 1, 0],
    20,
  );

  // Swashplate: a standing ring and a turning one.
  const tiltX = kit.joint([0, PLATE, 0], [1, 0, 0]);
  const tiltZ = kit.joint([0, PLATE, 0], [0, 0, 1], tiltX);
  const ring = kit.joint([0, PLATE, 0], [0, 1, 0], tiltZ);
  plateRing(kit.skin("cast", tiltZ), PLATE - 0.05, 0.15, 0.042);
  plateRing(kit.skin("alloy", ring), PLATE, 0.17, 0.036);
  const rods = new Mesher();
  for (const a of [0.7, 2.6, 4.5]) {
    const at: V3 = [Math.cos(a) * 0.13, 1.1, Math.sin(a) * 0.13];
    rods.pipe([at, [at[0], PLATE - 0.03, at[2]]], 0.012, 8);
  }
  kit.skin("steel").add(rods, 40);
  // Scissor that turns the ring with the mast.
  const scissor = new Mesher();
  scissor.pipe(
    [
      [-0.13, PLATE + 0.02, 0.02],
      [-0.19, 1.57, 0.02],
      [-0.06, 1.7, 0.02],
    ],
    0.012,
    6,
  );
  kit.skin("cast", head).add(scissor, 40);

  // The hub.
  revolve(
    kit.skin("cast", head),
    [
      [-0.12, 0.055],
      [-0.085, 0.07],
      [-0.06, 0.13],
      [0.045, 0.14],
      [0.065, 0.1],
      [0.085, 0.085],
    ],
    MAST,
    [0, 1, 0],
    30,
  );
  revolve(
    kit.skin("chrome", head),
    [
      [0.08, 0.075],
      [0.13, 0.062],
      [0.175, 0.03],
      [0.19, 0],
    ],
    MAST,
    [0, 1, 0],
    24,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TURN + 0.2;
    screw(
      kit.skin("alloy", head),
      [Math.cos(a) * 0.112, hy + 0.066, Math.sin(a) * 0.112],
      [0, 1, 0],
      0.012,
    );
  }

  const blades: MainRotor["blades"][number][] = [];
  const links: Joint[] = [];
  for (let k = 0; k < BLADES; k++) {
    const turn = about((k / BLADES) * TURN);
    const at = (x: number, y: number, z: number): V3 => turn([x, hy + y, z]);
    const flap = kit.joint(at(HINGE, 0, 0), turn([0, 0, 1]), head);
    const pitch = kit.joint(at(HINGE, 0, 0), turn([1, 0, 0]), flap);
    // The blade itself, apart from its grip, so that it can give way to the blur.
    const inner = kit.joint(at(HINGE, 0, 0), turn([1, 0, 0]), pitch);
    const bend = kit.joint(at(BEND, 0, 0), turn([0, 0, 1]), inner);
    blades.push({ flap, pitch, inner, bend });

    // The yoke's arm and the hinge's bolt.
    const yoke = new Mesher();
    for (const y of [-0.042, 0.042]) yoke.pipe([at(0.08, y, 0), at(HINGE + 0.03, y, 0)], 0.022, 8);
    kit.skin("cast", head).add(yoke, 40);
    revolve(
      kit.skin("steel", head),
      [
        [0, 0.02],
        [0.14, 0.02],
        [0.15, 0],
      ],
      at(HINGE, -0.07, 0),
      [0, 1, 0],
      12,
    );

    // The grip: a sleeve with collars, the cuff and its two bolts.
    revolve(
      kit.skin("alloy", pitch),
      [
        [0, 0.03],
        [0.02, 0.05],
        [0.07, 0.052],
        [0.08, 0.04],
        [0.27, 0.038],
        [0.28, 0.052],
        [0.33, 0.052],
        [0.34, 0.03],
      ],
      at(HINGE + 0.03, 0, 0),
      turn([1, 0, 0]),
      18,
    );
    const cuff = new Mesher();
    for (const y of [-0.02, 0.02])
      cuff.prism(
        [
          [0.46, -0.045],
          [0.74, -0.04],
          [0.76, 0.05],
          [0.46, 0.04],
        ].map(([u, v]) => [u!, v!] as const),
        at(0, y, 0),
        turn([1, 0, 0]),
        turn([0, 0, 1]),
        0.006,
      );
    kit.skin("cast", pitch).add(cuff, 30);
    for (const r of [0.67, 0.72])
      screw(kit.skin("chrome", pitch), at(r, 0.028, 0.004 + (r - 0.67) * 0.3), [0, 1, 0], 0.016);
    // Pitch horn towards the leading edge, and the link down to the swashplate.
    const horn = new Mesher();
    horn.pipe([at(0.27, 0, -0.02), at(0.21, -0.035, -0.125)], 0.018, 8);
    kit.skin("cast", pitch).add(horn, 40);
    const link = kit.joint([0, PLATE, 0], [0, 1, 0], head);
    links.push(link);
    const foot = turn([LINK * Math.cos(0.55), PLATE + 0.03, -LINK * Math.sin(0.55)]);
    const knee = at(0.21, -0.035, -0.125);
    const bar = new Mesher();
    bar.pipe([foot, knee], 0.011, 8);
    kit.skin("steel", link).add(bar, 40);
    for (const end of [foot, knee])
      revolve(
        kit.skin("alloy", link),
        [
          [-0.02, 0],
          [-0.018, 0.02],
          [0.018, 0.02],
          [0.02, 0],
        ],
        end,
        [0, 1, 0],
        10,
      );
    // Damper.
    const damper = new Mesher();
    damper.pipe([turn([0.09, hy - 0.03, 0.1]), at(0.33, -0.01, 0.06)], 0.018, 8);
    kit.skin("skid", head).add(damper, 40);

    // The blade itself, inboard and outboard of the bend.
    const whole = { paint: new Skin(), metal: new Skin(), tip: new Skin() };
    const outer = { paint: new Skin(), metal: new Skin(), tip: new Skin() };
    bladeSpan(whole, [ROOT, 0.68, 0.76, 0.84, ...steps(1.1, BEND, 5)]);
    bladeSpan(
      outer,
      [...steps(BEND, 4.62, 6), 4.62, 4.72, 4.82, 4.9, 4.95, 4.98, RADIUS].filter(
        (r, i, a) => a.indexOf(r) === i,
      ),
    );
    closing(whole.paint, ROOT, -1);
    closing(outer.tip, RADIUS, 1);
    // A trim tab.
    const tab = new Mesher();
    tab.box([3.5, MAST[1] - 0.014, CHORD * 0.75 + 0.012], [0.16, 0.0025, 0.022]);
    outer.metal.add(tab, 30);
    for (const [skins, joint] of [
      [whole, inner],
      [outer, bend],
    ] as const) {
      kit.skin("blade", joint).append(skins.paint, turn, turn);
      kit.skin("alloy", joint).append(skins.metal, turn, turn);
      kit.skin("bladeTip", joint).append(skins.tip, turn, turn);
    }
  }
  return { head, blades, links, plate: { x: tiltX, z: tiltZ, ring } };
}

export function buildMainRotor(kit: Kit): MainRotor {
  const made = buildHead(kit);
  const x = kit.joint(MAST, [1, 0, 0]);
  const z = kit.joint(MAST, [0, 0, 1], x);
  return { ...made, disc: { x, z } };
}

/** u from the hub to the tips, v once around the way they turn; coned as in the hover. About the mast's head. */
export function mainDisc(): Skin {
  return new Skin().patch(
    (r, v) => [
      Math.cos(v * TURN) * r * RADIUS,
      0.01 + r * RADIUS * 0.028,
      -Math.sin(v * TURN) * r * RADIUS,
    ],
    steps(0.12, 1, 10),
    steps(0, 1, 72),
    { uv: (r, v) => [r, v] },
  );
}

// ---- tail rotor ----

export function buildTailRotor(kit: Kit): { head: Joint; blades: Joint } {
  const head = kit.joint(TAIL_HUB, [1, 0, 0]);
  const blades = kit.joint(TAIL_HUB, [1, 0, 0], head);
  const [hx, hy, hz] = TAIL_HUB;
  revolve(
    kit.skin("alloy", head),
    [
      [-0.05, 0.045],
      [0.03, 0.045],
      [0.05, 0.025],
      [0.075, 0],
    ],
    TAIL_HUB,
    [-1, 0, 0],
    16,
  );
  for (const side of [-1, 1]) {
    // Its blade stands up (side 1) or hangs; the other is its mirror through the hub.
    const surface: Surface = (r, t) => {
      const chord = 0.105 * (r < 0.14 ? 0.65 : 1);
      const [along, up] = airfoil(t, 0.11, 0);
      const a = 0.16;
      const back = (along - 0.3) * chord;
      return [
        hx - up * chord * Math.cos(a) + back * Math.sin(a),
        hy + side * r,
        hz + side * (back * Math.cos(a) + up * chord * Math.sin(a)),
      ];
    };
    const inside: V3 = [hx, hy + side * 0.25, hz];
    const around = [...eased(0, 0.5, 8), ...eased(0.5, 1, 8).slice(1)];
    outward(kit.skin("placard", blades), surface, [0.1, 0.14, 0.2, 0.33], around, inside);
    outward(kit.skin("warning", blades), surface, [0.33, 0.39], around, inside);
    outward(kit.skin("placard", blades), surface, [0.39, TAIL_RADIUS - 0.03], around, inside);
    outward(
      kit.skin("warning", blades),
      surface,
      [TAIL_RADIUS - 0.03, TAIL_RADIUS],
      around,
      inside,
    );
    const end = new Mesher();
    end.face(
      around.slice(0, -1).map((t) => surface(TAIL_RADIUS, t)),
      [0, side, 0],
    );
    kit.skin("warning", blades).add(end);
    rod(
      kit.skin("cast", head),
      [hx, hy + side * 0.02, hz],
      [hx, hy + side * 0.14, hz],
      0.022,
      0.018,
      [0, 0, 1],
      10,
    );
    // Horn and link for its pitch.
    const link = new Mesher();
    const horn = add([hx, hy, hz], [0.0, side * 0.09, side * -0.06]);
    link.pipe([[hx, hy + side * 0.09, hz], horn, add(horn, [0.07, side * -0.04, 0])], 0.007, 6);
    link.pipe(
      [
        add(horn, [0.07, side * -0.04, 0]),
        sub(add([hx, hy, hz], scale([1, 0, 0], 0.07)), [0, 0, 0]),
      ],
      0.006,
      6,
    );
    kit.skin("steel", head).add(link, 40);
    screw(kit.skin("chrome", head), [hx - 0.022, hy + side * 0.12, hz], [-1, 0, 0], 0.011);
  }
  return { head, blades };
}

export function tailDisc(): Skin {
  const [hx, hy, hz] = TAIL_HUB;
  return new Skin().patch(
    (r, v) => [
      hx,
      hy + Math.cos(v * TURN) * r * TAIL_RADIUS,
      hz + Math.sin(v * TURN) * r * TAIL_RADIUS,
    ],
    steps(0.16, 1, 5),
    steps(0, 1, 48),
    { uv: (r, v) => [r, v] },
  );
}
