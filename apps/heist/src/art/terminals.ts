import { type Rgb } from "@vektor/engine";
import { Match, TERMINALS, terminals } from "@vektor/heist-wasm";
import { type GameFrame, glyphs, Mesher, type Sim, type V3 } from "@vektor/shell";
import { attach, noise, obox, torus } from "./drones";
import { type Kit, NO_ROOM, type Part } from "./kit";

// The sim's position is the middle of the screens; the floor is 1.4 m below, and the console fills
// the 0.6 x 1.1 x 0.6 m block that the sim collides with.

const FOOT = -1.4;
const TILT = 0.22;
/** Screen size, 16:10, and how far its middle stands off the block's axis. */
const WIDE = 0.64;
const HIGH = 0.4;
const OFF = 0.072;
const DIGIT = 0.12;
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
    // The keyboard deck slopes out from under the screens, with a brushed lip.
    const lean: V3 = [0, Math.cos(0.2), Math.sin(0.2) * side];
    const out: V3 = [0, -Math.sin(0.2), Math.cos(0.2) * side];
    const deck = (x: number, y: number, z: number): V3 =>
      p(x, -0.315 + y * lean[1] + z * out[1], side * 0.195 + y * lean[2] + z * out[2]);
    obox(dark, deck(0, 0, 0), [0.255, 0.012, 0.09], 0.008, u, lean, out);
    obox(steel, deck(0, 0, 0.092), [0.255, 0.009, 0.006], 0.004, u, lean, out);
    obox(black, deck(-0.03, 0.0128, 0.002), [0.19, 0.0016, 0.066], 0.001, u, lean, out);
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 12; k++) {
        const x = -0.198 + k * 0.0282 + (row % 2) * 0.006;
        obox(
          dark,
          deck(x, 0.0158, -0.044 + row * 0.027),
          [0.0115, 0.0028, 0.0105],
          0,
          u,
          lean,
          out,
        );
      }
    obox(dark, deck(-0.04, 0.0158, 0.064), [0.085, 0.0028, 0.008], 0.002, u, lean, out);
    // Track pad and card slot.
    obox(glass, deck(0.2, 0.0135, 0.01), [0.032, 0.0016, 0.042], 0.0012, u, lean, out);
    obox(black, deck(0.2, 0.014, -0.06), [0.03, 0.0016, 0.004], 0.001, u, lean, out);
    // Service door: a proud panel in a dark gap, handle, vents and screws.
    const front = side * 0.19;
    obox(black, p(0, -0.83, front), [0.19, 0.36, 0.003], 0.002);
    obox(dark, p(0, -0.83, front + side * 0.004), [0.183, 0.353, 0.004], 0.003);
    obox(steel, p(0.14, -0.72, front + side * 0.012), [0.008, 0.05, 0.005], 0.003);
    for (let i = 0; i < 7; i++)
      obox(black, p(0, -1.03 - i * 0.019, front + side * 0.0085), [0.12, 0.0042, 0.0012], 0.0006);
    for (const x of [-0.162, 0.162])
      for (const y of [-0.51, -1.155])
        black.pipe([p(x, y, front + side * 0.007), p(x, y, front + side * 0.011)], 0.006, 8);
    // The groove that the status light sits in.
    obox(black, p(0, -0.44, front), [0.19, 0.012, 0.004], 0.002);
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
  // Neck with a bearing, and the pedestal: a solid column on a plinth plate.
  dark.pipe([p(0, -0.2, 0), p(0, -0.31, 0)], 0.075, 28);
  torus(steel, p(0, -0.245, 0), 0.077, 0.006, 32, 6);
  torus(black, p(0, -0.268, 0), 0.076, 0.008, 32, 6);
  obox(dark, p(0, -0.343, 0), [0.25, 0.035, 0.18], 0.016);
  obox(black, p(0, -0.383, 0), [0.232, 0.006, 0.172], 0.002);
  obox(dark, p(0, (FOOT + 0.07 - 0.39) / 2, 0), [0.235, (-0.39 - FOOT - 0.07) / 2, 0.19], 0.028);
  obox(black, p(0, FOOT + 0.058, 0), [0.22, 0.014, 0.175], 0.004);
  obox(steel, p(0, FOOT + 0.025, 0), [0.265, 0.025, 0.225], 0.01);
  for (const x of [-0.232, 0.232])
    for (const z of [-0.192, 0.192])
      black.pipe([p(x, FOOT + 0.048, z), p(x, FOOT + 0.058, z)], 0.014, 8);
  // Side ribs and the armoured cable into the floor.
  for (const k of [-1, 1])
    for (let i = 0; i < 5; i++)
      obox(black, p(k * 0.2355, -0.62 - i * 0.03, 0), [0.0012, 0.006, 0.11], 0);
  black.pipe(
    [
      p(0.23, -1.12, -0.06),
      p(0.27, -1.18, -0.07),
      p(0.28, -1.3, -0.08),
      p(0.3, FOOT + 0.012, -0.11),
    ],
    0.016,
    10,
  );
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
  [0, HIGH / 2 - 0.012, WIDE - 0.02, 0.0055],
  [0, -HIGH / 2 + 0.012, WIDE - 0.02, 0.0055],
  [-WIDE / 2 + 0.012, 0, 0.0055, HIGH - 0.03],
  [WIDE / 2 - 0.012, 0, 0.0055, HIGH - 0.03],
  // Rule under the header, three marks at its right.
  [0, 0.075, WIDE - 0.07, 0.003],
  [0.21, 0.128, 0.022, 0.022],
  [0.245, 0.128, 0.022, 0.022],
  [0.28, 0.128, 0.022, 0.022],
  // Frame of the gauge.
  [0, BAR_Y + 0.034, BAR + 0.026, 0.004],
  [0, BAR_Y - 0.034, BAR + 0.026, 0.004],
  [-BAR / 2 - 0.011, BAR_Y, 0.004, 0.063],
  [BAR / 2 + 0.011, BAR_Y, 0.004, 0.063],
];
/** Lines of the data listing at the left; they scroll while the data flows. */
const ROWS = 6;
const DASHES = 3;
/** Segments of a digit: x, y in digit heights from its middle, lying or standing. */
const SEGMENTS = [
  [0, 0.5, 1],
  [0.3, 0.25, 0],
  [0.3, -0.25, 0],
  [0, -0.5, 1],
  [-0.3, -0.25, 0],
  [-0.3, 0.25, 0],
  [0, 0, 1],
] as const;
/** Which segments each figure lights. */
const LIT = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f] as const;
/** Instances per screen: bars, the gauge's fill, the listing, three digits. */
const PER_SCREEN = BARS.length + 1 + ROWS * DASHES + 3 * SEGMENTS.length;
/** Instances per terminal beside the screens: the light strips on the pedestal. */
const STRIPS = 2;

export function createTerminals(kit: Kit, sim: Sim): Part {
  const { engine } = kit;
  // The positions are the level's: fill them in before the first frame.
  sim.view(1);
  const faces = new Float32Array(TERMINALS * 2 * 16);
  const strips = new Float32Array(TERMINALS * 2 * 16);
  const placed: boolean[] = [];
  for (let t = 0; t < TERMINALS; t++) {
    const at: V3 = terminals[t]!;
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
      strips.set(
        [side, 0, 0, 0, 0, 1, 0, 0, 0, 0, side, 0, at[0], at[1] - 0.44, at[2] + side * 0.1945, 1],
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
  const room = TERMINALS * (2 * PER_SCREEN + STRIPS);
  const states = COLORS.map((color) => {
    const data = new Float32Array(room * 16);
    const transforms = engine.createTransforms(room);
    const batch = engine.addBatch({
      mesh: quad,
      material: kit.glow(color),
      transforms,
      instances: Uint32Array.from({ length: room }, (_, i) => i),
      castsShadow: false,
    });
    return { data, transforms, batch, used: 0 };
  });

  const before = new Int16Array(TERMINALS).fill(-1);
  const risingUntil = new Float64Array(TERMINALS);
  const figures = new Uint8Array(3);

  return {
    update({ time }: GameFrame): void {
      for (const g of states) {
        g.data.fill(0);
        g.used = 0;
      }
      for (let t = 0; t < TERMINALS; t++) {
        if (!placed[t]) continue;
        const percent = Math.min(100, sim.words[Match.terminals + t]!);
        if (before[t]! >= 0 && percent > before[t]!) risingUntil[t] = time + 1;
        before[t] = percent;
        const state = percent >= 100 ? 2 : time < risingUntil[t]! ? 1 : 0;
        const beat = state === 1 ? 0.5 + 0.5 * Math.sin(time * 8) : 0;
        const color = COLORS[state]!;
        const lit = states[state]!;
        const put = (face: number, x: number, y: number, w: number, h: number): void =>
          attach(lit.data, lit.used++ * 16, faces, face, x, y, 0.005, 0, 0, 0, w, h, 1);

        let n = 0;
        if (percent >= 100) figures[n++] = 1;
        if (percent >= 10) figures[n++] = Math.floor(percent / 10) % 10;
        figures[n++] = percent % 10;
        const scroll = state === 1 ? Math.floor(time * 7) : t * 3;

        for (let side = 0; side < 2; side++) {
          const face = (t * 2 + side) * 16;
          for (let i = 0; i < BARS.length; i++) {
            const [x, y, w, h] = BARS[i]!;
            // The marks at the top run while data flows.
            const blink =
              state === 1 && i >= 5 && i <= 7 && (Math.floor(time * 6) + i) % 3 === 0 ? 0.35 : 1;
            const swell = i < 4 ? 1 + beat * 1.4 : 1;
            put(face, x, y, w * (w < 0.01 ? swell : blink), h * (h < 0.01 ? swell : blink));
          }
          const wide = (BAR * percent) / 100;
          if (wide > 0) put(face, -BAR / 2 + wide / 2, BAR_Y, wide, 0.048);
          for (let row = 0; row < ROWS; row++) {
            let x = -0.285;
            for (let k = 0; k < DASHES; k++) {
              const w = 0.015 + noise((row + scroll) * 3.1 + k * 7.7 + t) * 0.05;
              put(face, x + w / 2, 0.048 - row * 0.022, w, 0.006);
              x += w + 0.01;
            }
          }
          // Digits end at the same place, before the percent sign.
          let x = 0.135;
          for (let i = n - 1; i >= 0; i--) {
            const bits = LIT[figures[i]!]!;
            for (let k = 0; k < SEGMENTS.length; k++) {
              if (!((bits >> k) & 1)) continue;
              const [sx, sy, lying] = SEGMENTS[k]!;
              put(
                face,
                x + sx * DIGIT * 0.9 + sy * DIGIT * 0.08,
                -0.01 + sy * DIGIT,
                DIGIT * (lying ? 0.46 : 0.12),
                DIGIT * (lying ? 0.11 : 0.4),
              );
            }
            x -= DIGIT * 0.78;
          }
        }
        for (let side = 0; side < STRIPS; side++)
          attach(
            lit.data,
            lit.used++ * 16,
            strips,
            (t * 2 + side) * 16,
            0,
            0,
            0,
            0,
            0,
            0,
            0.34,
            0.007 + beat * 0.006,
            1,
          );

        const at = terminals[t]!;
        const glow = state === 1 ? 0.6 + beat * 1.2 : 0.7;
        kit.point(
          at[0],
          at[1] + 0.42,
          at[2],
          1.4,
          color[0] * glow,
          color[1] * glow,
          color[2] * glow,
        );
      }
      for (const g of states) {
        g.batch.visible = g.used > 0;
        g.transforms.write(g.data);
      }
    },
  };
}
