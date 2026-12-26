/** Paints a team's picture: the pattern on the skin, sponsors, panel gaps, number plates, helmets, and the dirt of a race. */
import { glyphs, textWidth } from "@vektor/shell";
import { ISLAND, type Rect } from "./atlas";
import { ARC, arcAtHeight, arcAtSide, arcAtTop, NOSE, TAIL } from "./skin";
import { type Helmet, SEATS, type Team } from "./teams";

type Ink = OffscreenCanvasRenderingContext2D;
type Line = (z: number) => number;
const DARK = "#0c0d0f";
const step = 0.04;

/** Brightness 0..1, for letters that can be read on it. */
export const light = (hex: string): number => {
  const c = [1, 3, 5].map((i) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.21 * c[0]! + 0.72 * c[1]! + 0.07 * c[2]!;
};
const on = (ground: string, team: Team): string => {
  const all = [...team.colors, "#ffffff", DARK];
  return all.reduce(
    (best, c) =>
      Math.abs(Math.sqrt(light(c)) - Math.sqrt(light(ground))) >
      Math.abs(Math.sqrt(light(best)) - Math.sqrt(light(ground))) + 0.12
        ? c
        : best,
    all[2]!,
  );
};

/** The skin of both sides as a surface to draw on: z along the car, metres along the skin from its top. */
class Skin {
  constructor(
    readonly ink: Ink,
    readonly w: number,
    readonly h: number,
  ) {}
  x(z: number): number {
    return ((z - NOSE) / (TAIL - NOSE)) * this.w;
  }
  private y(arc: number, side: number): number {
    const [, v, , high] = side > 0 ? ISLAND.right : ISLAND.left;
    return (v + Math.min(1, Math.max(0, arc / ARC)) * high) * this.h;
  }
  /** Whatever `draw` does, on each side in turn. */
  private each(draw: (side: number) => void): void {
    for (const side of [1, -1]) {
      this.ink.save();
      this.ink.beginPath();
      this.ink.rect(0, this.y(0, side), this.w, this.y(ARC, side) - this.y(0, side));
      this.ink.clip();
      draw(side);
      this.ink.restore();
    }
  }
  /** Between two lines, metres along the skin. */
  band(color: string, z0: number, z1: number, upper: Line, lower: Line): void {
    this.each((side) => {
      const { ink } = this;
      ink.fillStyle = color;
      ink.beginPath();
      for (let z = z0; z < z1 + step; z += step)
        ink.lineTo(this.x(Math.min(z, z1)), this.y(upper(Math.min(z, z1)), side));
      for (let z = z1; z > z0 - step; z -= step)
        ink.lineTo(this.x(Math.max(z, z0)), this.y(lower(Math.max(z, z0)), side));
      ink.fill();
    });
  }
  all(color: string, z0 = NOSE, z1 = TAIL): void {
    this.band(
      color,
      z0,
      z1,
      () => 0,
      () => ARC,
    );
  }
  /** Down the skin from z `top` to `foot`, `wide` metres of it. */
  slash(color: string, top: number, foot: number, wide: number, footWide = wide, bend = 1): void {
    this.each((side) => {
      const { ink } = this;
      ink.fillStyle = color;
      ink.beginPath();
      const place = (a: number): number => this.x(top + (foot - top) * (a / ARC) ** bend);
      for (let a = 0; a <= ARC; a += step) ink.lineTo(place(a), this.y(a, side));
      for (let a = ARC; a > -step; a -= step)
        ink.lineTo(
          place(Math.max(0, a)) + this.x(NOSE + wide + ((footWide - wide) * a) / ARC),
          this.y(Math.max(0, a), side),
        );
      ink.fill();
    });
  }
  /** Thin line along points of the skin. */
  seam(
    points: readonly (readonly [number, number])[],
    wide = 0.005,
    color = "rgba(4,5,7,0.8)",
  ): void {
    this.each((side) => {
      const { ink } = this;
      ink.strokeStyle = color;
      ink.lineWidth = Math.max(0.7, (wide / (TAIL - NOSE)) * this.w);
      ink.beginPath();
      for (const [z, arc] of points) ink.lineTo(this.x(z), this.y(arc, side));
      ink.stroke();
    });
  }
  /** Letters with their middle at z and height h, `size` metres high, to be read from the side. `climb`: metres up for each metre back. */
  word(
    text: string,
    color: string,
    z: number,
    h: number,
    size: number,
    lean = 0.18,
    climb = 0,
  ): void {
    const half = textWidth(text, size) / 2;
    this.each((side) => {
      const { ink } = this;
      ink.fillStyle = color;
      ink.beginPath();
      for (const piece of glyphs(text, size)) {
        piece.forEach(([x, y], i) => {
          // Every corner is laid onto the skin by itself: letters keep their shape where it curves away.
          const up = y - size / 2;
          const place = z - side * (x - half + up * lean);
          const [px, py] = [
            this.x(place),
            this.y(arcAtHeight(place, h + (place - z) * climb + up), side),
          ];
          if (i) ink.lineTo(px, py);
          else ink.moveTo(px, py);
        });
        ink.closePath();
      }
      ink.fill();
    });
  }
}
/** Around the origin, x right, y down. */
function letters(ink: Ink, text: string, color: string, size: number, lean = 0): void {
  ink.fillStyle = color;
  ink.save();
  ink.transform(1, 0, -lean, 1, -textWidth(text, size) / 2, size / 2);
  ink.beginPath();
  for (const piece of glyphs(text, size)) {
    piece.forEach(([x, y], i) => (i ? ink.lineTo(x, -y) : ink.moveTo(x, -y)));
    ink.closePath();
  }
  ink.fill();
  ink.restore();
}

/** `draw` in metres on a rectangle of the picture that is `wide` x `high` of them, clipped to it. */
function on2(
  ink: Ink,
  w: number,
  h: number,
  [u, v, a, b]: Rect,
  wide: number,
  high: number,
  draw: () => void,
): void {
  ink.save();
  ink.beginPath();
  ink.rect(u * w, v * h, a * w, b * h);
  ink.clip();
  ink.translate(u * w, v * h);
  ink.scale((a * w) / wide, (b * h) / high);
  draw();
  ink.restore();
}
const fill = (ink: Ink, color: string, ...points: (readonly [number, number])[]): void => {
  ink.fillStyle = color;
  ink.beginPath();
  for (const [x, y] of points) ink.lineTo(x, y);
  ink.fill();
};

const at =
  (h: number): Line =>
  (z) =>
    arcAtHeight(z, h);

/** That far from the middle of the top. */
const below =
  (far: number): Line =>
  (z) =>
    arcAtTop(z) + far;
/** Edge of the stripe along the top, which widens to the airbox. */
const spineEdge: Line = (z) =>
  arcAtTop(z) + (z < -0.7 ? 0.05 + (z + 2.7) * 0.04 : z < 0.355 ? 0.13 : 0.36 - (z - 0.36) * 0.06);
const down = (z: number, from = 0, to = ARC, lean = 0): (readonly [number, number])[] =>
  Array.from(
    { length: 12 },
    (_, i) => [z + (lean * i) / 11, from + ((to - from) * i) / 11] as const,
  );
const along = (z0: number, z1: number, line: Line): (readonly [number, number])[] =>
  Array.from(
    { length: 24 },
    (_, i) => [z0 + ((z1 - z0) * i) / 23, line(z0 + ((z1 - z0) * i) / 23)] as const,
  );

/** The pattern on the skin. */
function paintPattern(s: Skin, { pattern, colors: [first, second, third] }: Team): void {
  s.all(first);
  switch (pattern) {
    case "blade":
      // A flame-coloured blade from the nose that opens over the sidepods.
      s.band(
        second,
        NOSE,
        -0.35,
        (z) => arcAtHeight(z, 0.33 + (z + 2.7) * 0.02),
        () => ARC,
      );
      s.slash(second, 0.25, -0.75, 0.5, 0.32, 0.8);
      s.slash(third, 0.8, -0.38, 0.045, 0.045, 0.8);
      s.band(
        second,
        1.35,
        TAIL,
        (z) => arcAtTop(z) + 0.32 - (z - 1.35) * 0.3,
        () => ARC,
      );
      break;
    case "split":
      s.slash(second, 0.1, -0.55, 3, 3.6, 0.9);
      s.slash(third, 0.02, -0.63, 0.08, 0.08, 0.9);
      s.band(second, NOSE, -1.9, () => 0, below(0.045));
      break;
    case "waterline":
      s.band(
        second,
        NOSE,
        TAIL,
        (z) => arcAtHeight(z, 0.4 - 0.05 * Math.cos((z + 0.4) * 1.4) - Math.max(0, z - 0.6) * 0.1),
        () => ARC,
      );
      s.band(
        third,
        NOSE,
        TAIL,
        (z) =>
          arcAtHeight(z, 0.4 - 0.05 * Math.cos((z + 0.4) * 1.4) - Math.max(0, z - 0.6) * 0.1) -
          0.014,
        (z) =>
          arcAtHeight(z, 0.4 - 0.05 * Math.cos((z + 0.4) * 1.4) - Math.max(0, z - 0.6) * 0.1) +
          0.006,
      );
      s.all(second, NOSE, -2.42);
      break;
    case "leaf":
      for (let i = 0; i < 6; i++)
        s.slash(second, 0.35 + i * 0.36, -0.35 + i * 0.3, 0.12 + i * 0.035, 0.03, 1.5);
      s.band(
        second,
        NOSE,
        -0.5,
        () => 0,
        (z) => arcAtTop(z) + 0.03 + (z + 2.7) * 0.055,
      );
      break;
    case "zebra":
      for (let i = 0; i < 9; i++)
        s.slash(second, -0.25 + i * 0.3, -0.75 + i * 0.32, 0.05 + i * 0.022, 0.05 + i * 0.022);
      s.all(second, NOSE, -2.3);
      break;
    case "hoops":
      for (const [z, wide] of [
        [-2.62, 0.2],
        [-2.2, 0.09],
        [-1.95, 0.045],
        [-0.28, 0.42],
        [0.42, 0.16],
        [0.75, 0.08],
        [1.45, 0.67],
      ] as const)
        s.slash(second, z, z, wide);
      s.slash(third, 0.16, 0.16, 0.03);
      break;
    case "bands":
      s.band(
        second,
        NOSE,
        TAIL,
        (z) => arcAtTop(z) + 0.07 + 0.02 * Math.sin(z * 2),
        (z) => arcAtTop(z) + 0.11 + 0.02 * Math.sin(z * 2) + Math.max(0, z + 0.4) * 0.05,
      );
      s.band(second, POD0, 1.5, at(0.44), at(0.3));
      s.band(third, POD0, 1.5, at(0.28), at(0.265));
      s.all(second, NOSE, -2.5);
      break;
    case "spine":
      s.band(second, NOSE, TAIL, () => 0, spineEdge);
      s.band(third, NOSE, TAIL, spineEdge, (z) => spineEdge(z) + 0.022);
      break;
    case "skirt":
      s.band(
        second,
        NOSE,
        TAIL,
        (z) => arcAtHeight(z, z < -0.4 ? 0.385 : 0.5 + 0.04 * Math.sin((z + 0.4) * 9)),
        () => ARC,
      );
      s.slash(second, 1.36, 1.62, 2);
      s.slash(third, 1.32, 1.58, 0.035);
      break;
    case "chevron":
      s.all(second, NOSE, -1.95);
      for (let i = 0; i < 3; i++)
        s.slash(second, -1.8 + i * 0.22, -1.5 + i * 0.22, 0.11 - i * 0.025);
      for (let i = 0; i < 3; i++)
        s.slash(second, 0.2 + i * 0.34, 0.75 + i * 0.34, 0.2 - i * 0.04, 0.2 - i * 0.04);
      s.slash(third, 1.35, 1.9, 1.5);
      break;
  }
}
const POD0 = -0.4;

function words(s: Skin, team: Team, ink: Ink): void {
  const { sponsors } = team;
  /** The colour that is there now decides that of the letters. */
  const read = (z: number, h: number): string => {
    const [x, y] = [
      Math.round(s.x(z)),
      Math.round((ISLAND.left[1] + (arcAtHeight(z, h) / ARC) * ISLAND.left[3]) * s.h),
    ];
    const [r, g, b] = ink.getImageData(x, y, 1, 1).data;
    return `#${[r!, g!, b!].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  };
  const write = (
    text: string,
    z: number,
    h: number,
    size: number,
    lean?: number,
    climb?: number,
  ): void => s.word(text, on(read(z, h), team), z, h, size, lean, climb);
  // On the flank of the sidepod, which falls to the rear.
  write(sponsors[0], 0.33, 0.365, Math.min(0.15, 0.98 / textWidth(sponsors[0], 1)), 0.18, -0.13);
  write(sponsors[1], 1.12, 0.6, 0.075, 0.18, -0.25);
  write(sponsors[2], -1.05, 0.46, 0.085);
  write(team.name.toUpperCase(), -1.95, 0.36, 0.05);
  write(sponsors[2], -0.02, 0.6, 0.032, 0);
  write("KOLVA", 1.22, 0.24, 0.045, 0.18, -0.1);
}

function seams(s: Skin): void {
  s.seam(down(-2.31), 0.006);
  s.seam(down(-0.72, 0, arcAtTop(-0.72) + 0.62), 0.004);
  s.seam(down(-0.345, arcAtTop(-0.345) + 0.12, ARC), 0.007);
  s.seam(along(-0.34, 0.62, at(0.665)), 0.005);
  s.seam(down(0.62, arcAtHeight(0.62, 0.665), arcAtHeight(0.62, 0.12), 0.1), 0.005);
  s.seam(
    along(0.62, 1.95, (z) => arcAtHeight(z, 0.4 - (z - 0.62) * 0.09)),
    0.005,
  );
  s.seam(down(1.62, 0, arcAtTop(1.62) + 0.8, 0.05), 0.005);
  s.seam(along(-2.3, -0.75, at(0.33)), 0.003, "rgba(4,5,7,0.45)");
  // Louvres on the sidepods, where the hot air leaves.
  for (let i = 0; i < 7; i++) {
    const z = 0.36 + i * 0.075;
    const a = arcAtSide(z, 0.3 - i * 0.012);
    s.seam(
      [
        [z + 0.03, a],
        [z, a + 0.05],
        [z - 0.012, a + 0.15],
      ],
      0.02,
      "rgba(3,3,4,0.93)",
    );
    s.seam(
      [
        [z + 0.045, a],
        [z + 0.015, a + 0.05],
        [z + 0.003, a + 0.15],
      ],
      0.005,
      "rgba(255,255,255,0.25)",
    );
  }
  // Fasteners.
  for (const z of [-2.27, -0.76, 0.58, 1.58])
    for (let a = arcAtTop(z) + 0.08; a < arcAtTop(z) + 0.8; a += 0.11)
      s.seam(
        [
          [z, a],
          [z + 0.007, a],
        ],
        0.007,
        "rgba(30,31,34,0.75)",
      );
  // Bare carbon low down, where stones hit.
  s.band("rgba(12,13,15,0.96)", -0.35, TAIL, at(0.15), () => ARC);
  s.slash("rgba(12,13,15,0.98)", 1.99, 1.62, 2);
}

function helmetArt(
  ink: Ink,
  w: number,
  h: number,
  rect: Rect,
  { colors: [a, b, c], style }: Helmet,
  number: number,
): void {
  // Once around, 0..1: 0.5 is ahead; from the crown down.
  on2(ink, w, h, rect, 1, 1, () => {
    fill(ink, a, [0, 0], [1, 0], [1, 1], [0, 1]);
    const wave = (color: string, y: (x: number) => number, wide: number): void => {
      ink.fillStyle = color;
      ink.beginPath();
      for (let i = 0; i <= 60; i++) ink.lineTo(i / 60, y(i / 60));
      for (let i = 60; i >= 0; i--) ink.lineTo(i / 60, y(i / 60) + wide);
      ink.fill();
    };
    const turn = Math.PI * 2;
    if (style === 0) {
      wave(b, (x) => 0.3 + 0.1 * Math.cos(x * turn), 0.12);
      wave(c, (x) => 0.45 + 0.1 * Math.cos(x * turn), 0.05);
      wave(b, () => 0, 0.12);
    } else if (style === 1) {
      for (let i = 0; i < 8; i++)
        fill(
          ink,
          i % 2 ? b : c,
          [i / 8, 0],
          [i / 8 + 0.07, 0],
          [i / 8 + 0.03, 0.55],
          [i / 8, 0.55],
        );
      wave(b, () => 0.86, 0.14);
    } else if (style === 2) {
      fill(ink, b, [0.36, 0], [0.64, 0], [0.6, 1], [0.4, 1]);
      fill(ink, b, [0, 0], [0.12, 0], [0.09, 1], [0, 1]);
      fill(ink, b, [0.88, 0], [1, 0], [1, 1], [0.91, 1]);
      wave(c, () => 0.74, 0.06);
    } else if (style === 3) {
      for (let i = -1; i < 7; i++)
        fill(
          ink,
          i % 2 ? b : c,
          [i / 6, 1],
          [i / 6 + 0.07, 1],
          [i / 6 + 0.24, 0.1],
          [i / 6 + 0.17, 0.1],
        );
      wave(b, () => 0, 0.16);
    } else {
      wave(b, (x) => 0.2 + 0.06 * Math.sin(x * turn * 5), 0.1);
      wave(c, (x) => 0.38 + 0.06 * Math.sin(x * turn * 5), 0.06);
      wave(b, (x) => 0.78 + 0.03 * Math.sin(x * turn * 7), 0.3);
    }
    // Around the visor.
    fill(ink, DARK, [0.27, 0.46], [0.73, 0.46], [0.72, 0.72], [0.28, 0.72]);
    for (const x of [0.2, 0.8]) {
      ink.save();
      ink.translate(x, 0.44);
      ink.scale(1, 1.9);
      letters(ink, String(number), light(a) > 0.35 ? DARK : "#ffffff", 0.085, 0.1);
      ink.restore();
    }
  });
}

export function paintTeam(ink: Ink, w: number, h: number, team: Team): void {
  const { colors, sponsors, numbers, helmets } = team;
  const [first, second, third] = colors;
  ink.fillStyle = first;
  ink.fillRect(0, 0, w, h);
  const skin = new Skin(ink, w, h);
  paintPattern(skin, team);
  words(skin, team, ink);
  seams(skin);

  on2(ink, w, h, ISLAND.frontWing, 2, 1, () => {
    fill(ink, first, [0, 0], [2, 0], [2, 1], [0, 1]);
    fill(ink, DARK, [0, 0], [2, 0], [2, 0.42], [0, 0.42]);
    fill(ink, second, [0, 0], [0.5, 0], [0.34, 0.42], [0, 0.42]);
    fill(ink, second, [2, 0], [1.5, 0], [1.66, 0.42], [2, 0.42]);
    for (const m of [0, 1]) {
      const x = (v: number): number => (m ? 2 - v : v);
      fill(ink, second, [x(0), 0.42], [x(0.42), 0.42], [x(0.24), 1], [x(0), 1]);
      fill(ink, third, [x(0.42), 0.42], [x(0.47), 0.42], [x(0.29), 1], [x(0.24), 1]);
    }
    fill(ink, "rgba(0,0,0,0.5)", [0, 0.7], [2, 0.7], [2, 0.715], [0, 0.715]);
  });
  on2(ink, w, h, ISLAND.rearWing, 1, 0.24, () => {
    fill(ink, second, [0, 0], [1, 0], [1, 0.24], [0, 0.24]);
    fill(ink, first, [0, 0], [1, 0], [1, 0.12], [0, 0.12]);
    // Read from behind, where its rear edge is on top.
    const size = Math.min(0.085, 0.8 / textWidth(sponsors[0], 1));
    ink.save();
    ink.translate(0.5, 0.18);
    ink.scale(1, -1);
    letters(ink, sponsors[0], on(second, team), size, 0.1);
    ink.restore();
  });
  on2(ink, w, h, ISLAND.frontPlate, 0.52, 0.31, () => {
    fill(ink, second, [0, 0], [0.52, 0], [0.52, 0.31], [0, 0.31]);
    fill(ink, first, [0, 0.31], [0.52, 0.31], [0.52, 0.18]);
    ink.save();
    ink.translate(0.3, 0.13);
    letters(ink, sponsors[1], on(second, team), 0.045, 0.1);
    ink.restore();
  });
  on2(ink, w, h, ISLAND.rearPlate, 0.48, 0.595, () => {
    fill(ink, first, [0, 0], [0.48, 0], [0.48, 0.6], [0, 0.6]);
    fill(ink, second, [0, 0.36], [0.48, 0.2], [0.48, 0.6], [0, 0.6]);
    fill(ink, third, [0, 0.345], [0.48, 0.185], [0.48, 0.21], [0, 0.37]);
    ink.save();
    ink.translate(0.25, 0.13);
    letters(
      ink,
      sponsors[1],
      on(first, team),
      Math.min(0.06, 0.36 / textWidth(sponsors[1], 1)),
      0.1,
    );
    ink.restore();
  });
  on2(ink, w, h, ISLAND.fin, 1, 0.5, () => {
    fill(ink, first, [0, 0], [1, 0], [1, 0.5], [0, 0.5]);
    fill(ink, second, [0.55, 0], [1, 0], [1, 0.5], [0.4, 0.5]);
    fill(ink, third, [0.5, 0], [0.55, 0], [0.4, 0.5], [0.35, 0.5]);
  });
  ([ISLAND.numberA, ISLAND.numberB] as const).forEach((rect, seat) => {
    on2(ink, w, h, rect, 1, 0.8, () => {
      const [ground, text] = seat ? ["#f7ea48", "#111111"] : ["#ffffff", "#111111"];
      fill(ink, ground!, [0, 0], [1, 0], [1, 0.8], [0, 0.8]);
      fill(ink, text!, [0, 0.72], [1, 0.72], [1, 0.8], [0, 0.8]);
      ink.translate(0.5, 0.37);
      letters(ink, String(numbers[seat]), text!, 0.54, 0.12);
    });
  });
  helmetArt(ink, w, h, ISLAND.helmetA, helmets[0], numbers[0]);
  helmetArt(ink, w, h, ISLAND.helmetB, helmets[1], numbers[1]);
  for (const [name, color] of [
    ["first", first],
    ["second", second],
    ["third", third],
    ["carA", SEATS[0]],
    ["carB", SEATS[1]],
  ] as const) {
    const [u, v, a, b] = ISLAND[name];
    ink.fillStyle = color;
    ink.fillRect(u * w, v * h, a * w, b * h);
  }
}

/** The dirt of a whole race on a clear ground, to be laid over the paint with the share that has gathered. */
export function paintDirt(ink: Ink, w: number, h: number): void {
  // A fixed row of chance: the same dirt every time.
  let seed = 7;
  const dice = (): number => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const skin = new Skin(ink, w, h);
  for (let i = 0; i < 8; i++)
    skin.band(
      "rgba(58,50,40,0.09)",
      -0.35,
      TAIL,
      (z) => arcAtHeight(z, 0.24 + i * 0.035 + z * 0.05 + 0.02 * Math.sin(z * 17 + i * 5)),
      () => ARC,
    );
  for (let i = 0; i < 5; i++) skin.slash("rgba(40,36,32,0.09)", 1.1 + i * 0.16, 0.9 + i * 0.18, 2);
  // Rubber and stones: more of it in front of the wheels, on wings and plates, each drawn out by the wind.
  for (let i = 0; i < w * 2.2; i++) {
    const [x, y] = [dice() * w, dice() ** 0.7 * h];
    const size = (0.4 + 1.6 * dice() ** 4) * (w / 1024);
    ink.fillStyle =
      dice() < 0.6
        ? `rgba(22,20,19,${0.25 + 0.55 * dice()})`
        : `rgba(120,104,82,${0.2 + 0.4 * dice()})`;
    if (x > 0.65 * w && y > 0.765 * h) continue;
    ink.fillRect(x, y, size * (1 + 4 * dice()), size);
  }
}
