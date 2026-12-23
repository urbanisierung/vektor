import { type MaterialId, type Rgb } from "@vektor/engine";
import { Match, TERMINALS, TERMINALS_AT } from "@vektor/heist-wasm";
import { type GameFrame, glyphs, Mesher, type Sim, type V3 } from "@vektor/shell";
import { attach, obox, torus } from "./drones";
import { type Kit, NO_ROOM, type Part } from "./kit";

// The sim's position is the middle of the screen block; the stand reaches down from it.

const FOOT = -1.2;
const TILT = 0.22;
/** Screen size, 16:10, and how far its middle stands off the block's axis. */
const WIDE = 0.64;
const HIGH = 0.4;
const OFF = 0.072;
const DIGIT = 0.17;
const BAR = 0.54;
const BAR_Y = -0.133;

const CYAN: Rgb = [0.03, 1, 1.7];
const AMBER: Rgb = [1.9, 0.75, 0.02];
const GREEN: Rgb = [0.08, 1.7, 0.25];
const COLORS = [CYAN, AMBER, GREEN] as const;

/** A point of a screen (right, up, out) in the world; `side` 1 faces +Z, -1 faces -Z. */
function onScreen(at: V3, side: number, x: number, y: number, z: number): V3 {
  const [c, s] = [Math.cos(TILT), Math.sin(TILT)];
  return [at[0] + side * x, at[1] + y * c + z * s, at[2] + side * (OFF - y * s + z * c)];
}

function stand(kit: Kit, at: V3): void {
  const { materials } = kit;
  const steel = kit.mesh(materials.steel, NO_ROOM);
  const dark = kit.mesh(materials.darkSteel, NO_ROOM);
  const black = kit.mesh(materials.black, NO_ROOM);
  const glass = kit.mesh(materials.lens, NO_ROOM, false);
  const p = (x: number, y: number, z: number): V3 => [at[0] + x, at[1] + y, at[2] + z];
  const [c, s] = [Math.cos(TILT), Math.sin(TILT)];
  for (const side of [1, -1]) {
    const u: V3 = [side, 0, 0];
    const v: V3 = [0, c, -s * side];
    const w: V3 = [0, s, c * side];
    const q = (x: number, y: number, z: number): V3 => onScreen(at, side, x, y, z);
    // Housing, a brushed frame around the glass and its screws.
    obox(dark, q(0, 0, -0.022), [WIDE / 2 + 0.018, HIGH / 2 + 0.018, 0.02], 0.008, u, v, w);
    for (const k of [-1, 1]) {
      obox(steel, q(0, k * (HIGH / 2 + 0.01), 0), [WIDE / 2 + 0.02, 0.01, 0.008], 0.004, u, v, w);
      obox(steel, q(k * (WIDE / 2 + 0.01), 0, 0), [0.01, HIGH / 2 + 0.001, 0.008], 0.004, u, v, w);
      for (const l of [-1, 1]) {
        const corner = q(k * (WIDE / 2 + 0.01), l * (HIGH / 2 + 0.01), 0.006);
        black.pipe(
          [corner, [corner[0], corner[1] + w[1] * 0.004, corner[2] + w[2] * 0.004]],
          0.005,
          6,
        );
      }
    }
    obox(glass, q(0, 0, -0.004), [WIDE / 2, HIGH / 2, 0.004], 0.001, u, v, w);
    // Keyboard shelf on two brackets, keys, card slot.
    const z = side * 0.165;
    obox(steel, p(0, -0.43, z), [0.23, 0.01, 0.085], 0.006);
    obox(black, p(0, -0.419, z + side * 0.004), [0.2, 0.0025, 0.066], 0.001);
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 12; k++) {
        const x = -0.168 + k * 0.0285 + (row % 2) * 0.007;
        obox(dark, p(x, -0.414, z + side * (-0.04 + row * 0.027)), [0.011, 0.004, 0.0105]);
      }
    }
    obox(dark, p(0.02, -0.414, z + side * 0.068), [0.09, 0.0035, 0.008], 0.002);
    for (const x of [-0.17, 0.17]) {
      steel.pipe([p(x, -0.442, z + side * 0.05), p(x * 0.45, -0.56, side * 0.045)], 0.011, 8);
    }
    obox(black, p(0.02, -0.31, side * 0.045), [0.034, 0.05, 0.006], 0.003);
    obox(glass, p(0.02, -0.29, side * 0.052), [0.022, 0.012, 0.0015], 0.001);
    obox(black, p(0.02, -0.34, side * 0.0525), [0.022, 0.002, 0.002], 0);
    // Service panel low on the column.
    obox(dark, p(0, -0.8, side * 0.042), [0.05, 0.19, 0.004], 0.002);
    for (let i = 0; i < 6; i++)
      obox(black, p(0, -0.72 - i * 0.018, side * 0.047), [0.034, 0.004, 0.0015], 0);
    for (const y of [-0.62, -0.98])
      black.pipe([p(0, y, side * 0.043), p(0, y, side * 0.05)], 0.007, 6);
  }
  // Ends of the wedge, a spine along the top and the hinge below.
  for (const k of [-1, 1]) {
    const x = k * (WIDE / 2 + 0.008);
    dark.prism(
      [
        [-(OFF + 0.035), -0.2],
        [OFF + 0.035, -0.2],
        [OFF - 0.045, 0.2],
        [-(OFF - 0.045), 0.2],
      ],
      p(x, 0, 0),
      [0, 0, -1],
      [0, 1, 0],
      0.012,
    );
    for (let i = 0; i < 5; i++)
      obox(black, p(x + k * 0.0125, -0.09 + i * 0.022, 0), [0.0012, 0.005, 0.05 - i * 0.005], 0);
  }
  obox(black, p(0, -0.19, 0), [WIDE / 2, 0.02, OFF], 0.006);
  steel.pipe([p(-WIDE / 2 - 0.01, 0.228, 0), p(WIDE / 2 + 0.01, 0.228, 0)], 0.017, 12);
  black.pipe([p(0.24, 0.24, 0), p(0.24, 0.27, 0)], 0.014, 10);
  black.pipe([p(0.24, 0.27, 0), p(0.245, 0.37, 0)], 0.004, 6);
  dark.pipe([p(0, -0.2, 0), p(0, -0.27, 0)], 0.055, 20);
  torus(black, p(0, -0.236, 0), 0.056, 0.008, 24, 6);
  // Column with grooves, and the base plate with its anchors.
  obox(steel, p(0, (FOOT - 0.27) / 2, 0), [0.078, (-0.27 - FOOT) / 2, 0.04], 0.022);
  for (const k of [-1, 1]) obox(black, p(k * 0.05, -0.72, 0), [0.004, 0.42, 0.0415], 0.001);
  dark.lathe(
    [
      [FOOT, 0.25],
      [FOOT + 0.018, 0.25],
      [FOOT + 0.032, 0.23],
      [FOOT + 0.038, 0.13],
      [FOOT + 0.07, 0.11],
      [FOOT + 0.075, 0.001],
    ],
    40,
    [at[0], at[1], at[2]],
    "y",
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const [x, z] = [Math.cos(a) * 0.19, Math.sin(a) * 0.19];
    steel.pipe([p(x, FOOT + 0.03, z), p(x, FOOT + 0.05, z)], 0.016, 6);
  }
  // Cables from the block down into the plate.
  for (const [x, z, bow, r] of [
    [0.1, 0.02, 0.012, 0.012],
    [0.125, -0.022, 0.028, 0.008],
    [-0.11, -0.015, -0.02, 0.011],
  ] as const) {
    black.pipe(
      [
        p(x, -0.195, z),
        p(x, -0.27, z),
        p(x * 0.85 + bow, -0.45, z),
        p(x * 0.85, -0.66, z),
        p(x * 0.85 + bow, -0.92, z),
        p(x * 0.9 + bow, FOOT + 0.09, z),
        p(x * 1.25, FOOT + 0.03, z * 2),
      ],
      r,
      8,
    );
  }
  obox(black, p(0, -0.66, 0), [0.108, 0.014, 0.048], 0.004);
}

function box(x: number, y: number, w: number, h: number): [number, number][] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

/** The terminal's letter, the percent sign and the gauge's divisions: always the same. */
function printed(kit: Kit, at: V3, index: number): void {
  const white = kit.mesh(kit.glow([1.1, 1.5, 1.8]), NO_ROOM, false);
  const black = kit.mesh(kit.materials.black, NO_ROOM);
  for (const side of [1, -1]) {
    const q = (x: number, y: number, z = 0.005): V3 => onScreen(at, side, x, y, z);
    const out: V3 = [0, Math.sin(TILT), Math.cos(TILT) * side];
    const poly = (m: Mesher, points: readonly (readonly [number, number])[], z?: number): void =>
      m.face(
        points.map(([x, y]) => q(x, y, z)),
        out,
      );
    for (const g of glyphs(String.fromCharCode(65 + index), 0.078))
      poly(
        white,
        g.map(([x, y]) => [x - 0.285, y + 0.09]),
      );
    for (const g of glyphs("DATA", 0.028))
      poly(
        white,
        g.map(([x, y]) => [x - 0.2, y + 0.09]),
      );
    // Percent sign.
    for (const [x, y] of [
      [0.185, 0.02],
      [0.245, -0.07],
    ] as const) {
      poly(white, box(x, y + 0.028, 0.038, 0.009));
      poly(white, box(x, y, 0.038, 0.009));
      poly(white, box(x, y + 0.009, 0.009, 0.019));
      poly(white, box(x + 0.029, y + 0.009, 0.009, 0.019));
    }
    poly(white, [
      [0.194, -0.07],
      [0.214, -0.07],
      [0.276, 0.057],
      [0.256, 0.057],
    ]);
    for (let i = 1; i < 10; i++)
      poly(black, box(-BAR / 2 + (BAR * i) / 10 - 0.0025, BAR_Y - 0.026, 0.005, 0.052), 0.007);
  }
}

/** Flat rectangles of a screen, in its own units: x, y, width, height. */
const BARS: readonly (readonly [number, number, number, number])[] = [
  // Frame around the screen.
  [0, HIGH / 2 - 0.012, WIDE - 0.02, 0.006],
  [0, -HIGH / 2 + 0.012, WIDE - 0.02, 0.006],
  [-WIDE / 2 + 0.012, 0, 0.006, HIGH - 0.03],
  [WIDE / 2 - 0.012, 0, 0.006, HIGH - 0.03],
  // Rule under the header, three marks at its right.
  [0, 0.075, WIDE - 0.07, 0.004],
  [0.21, 0.128, 0.022, 0.022],
  [0.245, 0.128, 0.022, 0.022],
  [0.28, 0.128, 0.022, 0.022],
  // Frame of the gauge.
  [0, BAR_Y + 0.034, BAR + 0.026, 0.005],
  [0, BAR_Y - 0.034, BAR + 0.026, 0.005],
  [-BAR / 2 - 0.011, BAR_Y, 0.005, 0.063],
  [BAR / 2 + 0.011, BAR_Y, 0.005, 0.063],
];
/** Instances per screen: the bars above and the gauge's fill. */
const PER_SCREEN = BARS.length + 1;

export function createTerminals(kit: Kit, sim: Sim): Part {
  const { engine } = kit;
  // The positions are the level's: fill them in before the first frame.
  sim.view(1);
  const faces = new Float32Array(TERMINALS * 2 * 16);
  const placed: boolean[] = [];
  for (let t = 0; t < TERMINALS; t++) {
    const o = TERMINALS_AT + t * 3;
    const at: V3 = [sim.floats[o]!, sim.floats[o + 1]!, sim.floats[o + 2]!];
    placed[t] = at.some((v) => v !== 0);
    if (!placed[t]) continue;
    stand(kit, at);
    printed(kit, at, t);
    for (const [i, side] of [1, -1].entries()) {
      const [c, s] = [Math.cos(TILT), Math.sin(TILT)];
      const [x, y, z] = onScreen(at, side, 0, 0, 0);
      faces.set(
        [side, 0, 0, 0, 0, c, -s * side, 0, 0, s, c * side, 0, x, y, z, 1],
        (t * 2 + i) * 16,
      );
    }
  }

  const unit = new Mesher();
  unit.face(
    [
      [-0.5, -0.5, 0],
      [0.5, -0.5, 0],
      [0.5, 0.5, 0],
      [-0.5, 0.5, 0],
    ],
    [0, 0, 1],
  );
  const quad = engine.addMesh(unit.build());
  const group = (n: number, mesh: ReturnType<typeof engine.addMesh>, material: MaterialId) => {
    const data = new Float32Array(n * 16);
    const transforms = engine.createTransforms(n);
    const batch = engine.addBatch({
      mesh,
      material,
      transforms,
      instances: Uint32Array.from({ length: n }, (_, i) => i),
      castsShadow: false,
    });
    return { data, transforms, batch, used: 0 };
  };
  const states = COLORS.map((color) => group(TERMINALS * 2 * PER_SCREEN, quad, kit.glow(color)));
  const ink = kit.glow([1.5, 2, 2.3]);
  const digits = Array.from({ length: 10 }, (_, d) => {
    const m = new Mesher();
    for (const polygon of glyphs(String(d), 1))
      m.face(
        polygon.map(([x, y]): V3 => [x, y, 0]),
        [0, 0, 1],
      );
    return group(TERMINALS * 2 * 3, engine.addMesh(m.build()), ink);
  });
  /** Width of each digit in cap heights. */
  const widths = Float32Array.from({ length: 10 }, (_, d) =>
    Math.max(...glyphs(String(d), 1).flatMap((p) => p.map(([x]) => x))),
  );

  const before = new Int16Array(TERMINALS).fill(-1);
  const risingUntil = new Float64Array(TERMINALS);
  const figures = new Uint8Array(3);

  return {
    update({ time }: GameFrame): void {
      for (const g of states) g.data.fill(0);
      for (const g of digits) {
        g.data.fill(0);
        g.used = 0;
      }
      for (const g of states) g.used = 0;
      for (let t = 0; t < TERMINALS; t++) {
        if (!placed[t]) continue;
        const percent = Math.min(100, sim.words[Match.terminals + t]!);
        if (before[t]! >= 0 && percent > before[t]!) risingUntil[t] = time + 1;
        before[t] = percent;
        const state = percent >= 100 ? 2 : time < risingUntil[t]! ? 1 : 0;
        const beat = state === 1 ? 0.5 + 0.5 * Math.sin(time * 8) : 0;
        const color = COLORS[state]!;
        states[state]!.used++;
        const lit = states[state]!;

        let n = 0;
        if (percent >= 100) figures[n++] = 1;
        if (percent >= 10) figures[n++] = Math.floor(percent / 10) % 10;
        figures[n++] = percent % 10;

        for (let side = 0; side < 2; side++) {
          const face = (t * 2 + side) * 16;
          const base = (t * 2 + side) * PER_SCREEN;
          for (let i = 0; i < BARS.length; i++) {
            const bar = BARS[i]!;
            // The marks at the top run while data flows.
            const blink =
              state === 1 && i >= 5 && i <= 7 && (Math.floor(time * 6) + i) % 3 === 0 ? 0.35 : 1;
            const swell = i < 4 ? 1 + beat * 1.4 : 1;
            attach(
              lit.data,
              (base + i) * 16,
              faces,
              face,
              bar[0],
              bar[1],
              0.005,
              0,
              0,
              0,
              bar[2] * (bar[2] < 0.01 ? swell : blink),
              bar[3] * (bar[3] < 0.01 ? swell : blink),
              1,
            );
          }
          const wide = (BAR * percent) / 100;
          if (wide > 0) {
            attach(
              lit.data,
              (base + BARS.length) * 16,
              faces,
              face,
              -BAR / 2 + wide / 2,
              BAR_Y,
              0.0055,
              0,
              0,
              0,
              wide,
              0.052,
              1,
            );
          }
          // Digits end at the same place, before the percent sign.
          let x = 0.165;
          for (let i = n - 1; i >= 0; i--) {
            const d = figures[i]!;
            x -= widths[d]! * DIGIT + 0.016;
            const g = digits[d]!;
            attach(g.data, g.used++ * 16, faces, face, x, -0.07, 0.006, 0, 0, 0, DIGIT);
          }
        }

        const o = TERMINALS_AT + t * 3;
        const glow = state === 1 ? 0.6 + beat * 1.2 : 0.7;
        kit.point(
          sim.floats[o]!,
          sim.floats[o + 1]! + 0.42,
          sim.floats[o + 2]!,
          4,
          color[0] * glow,
          color[1] * glow,
          color[2] * glow,
        );
      }
      for (const g of states) {
        g.batch.visible = g.used > 0;
        g.transforms.write(g.data);
      }
      for (const g of digits) {
        g.batch.visible = g.used > 0;
        g.transforms.write(g.data);
      }
    },
  };
}
