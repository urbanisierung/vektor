/** Words and pictures for signs, posters and dials: forty strips of 256 x 64 pixels, below them 24 squares of 128. */
import type { Shape, V3 } from "@vektor/shell/shape";

type Look = "stone" | "teal" | "white" | "red" | "blue" | "yellow" | "led" | "wine" | "brick";
const WORDS = {
  "primary-school": ["PRIMARY SCHOOL", "teal"],
  "high-school": ["HIGH SCHOOL", "teal"],
  university: ["UNIVERSITY", "stone"],
  library: ["LIBRARY", "stone"],
  quiet: ["QUIET, PLEASE", "white"],
  clinic: ["CLINIC", "white"],
  hospital: ["HOSPITAL", "white"],
  emergency: ["EMERGENCY", "red"],
  "fire-station": ["FIRE STATION", "red"],
  police: ["POLICE", "blue"],
  "town-hall": ["TOWN HALL", "stone"],
  court: ["COURT OF LAW", "stone"],
  museum: ["MUSEUM", "stone"],
  theatre: ["THEATRE", "wine"],
  tonight: ["TONIGHT: HAMLET, PROBABLY", "led"],
  "market-hall": ["MARKET HALL", "teal"],
  "bus-depot": ["BUS DEPOT", "teal"],
  "tram-depot": ["TRAM DEPOT", "teal"],
  station: ["CENTRAL STATION", "stone"],
  delayed: ["12:04  DELAYED  12:09  ALSO", "led"],
  pool: ["SWIMMING POOL", "blue"],
  score: ["HOME 2 : 1 AWAY", "led"],
  harbour: ["HARBOUR OFFICE", "white"],
  heat: ["HEAT & LIGHT Co.", "brick"],
  pumps: ["PUMPING STATION", "stone"],
  watts: ["WASTE TO WATTS", "teal"],
  recycling: ["RECYCLING", "teal"],
  "no-diving": ["NO DIVING. SERIOUSLY.", "yellow"],
  cat: ["LOST: ONE CAT. REWARD: CAT", "white"],
  ducks: ["MIND THE DUCKS", "yellow"],
  grass: ["KEEP OFF, THE GRASS IS TIRED", "white"],
  observatory: ["OBSERVATORY", "stone"],
  weather: ["TODAY: WEATHER", "white"],
  tomorrow: ["CLOUDY? TRY TOMORROW", "white"],
  "ski-lift": ["SKI LIFT", "red"],
  coffee: ["COFFEE", "wine"],
  exit: ["EXIT", "yellow"],
  sorry: ["HERE SINCE 1897. SORRY.", "brick"],
  turbine: ["DO NOT FEED THE TURBINE", "yellow"],
  volts: ["VOLTS: MANY", "yellow"],
} as const satisfies Record<string, readonly [string, Look]>;

type Context = OffscreenCanvasRenderingContext2D;
/** Draws into a square of 128 pixels. */
type Draw = (c: Context) => void;
const disc = (c: Context, x: number, y: number, r: number, colour: string): void => {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
};
const fill = (c: Context, colour: string): void => {
  c.fillStyle = colour;
  c.fillRect(0, 0, 128, 128);
};
const path = (c: Context, points: readonly number[], colour: string): void => {
  c.fillStyle = colour;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
  c.fill();
};
const word = (c: Context, text: string, y: number, size: number, colour: string): void => {
  c.fillStyle = colour;
  c.font = `bold ${size}px sans-serif`;
  c.fillText(text, 64, y, 118);
};
/** Panes of a solar panel, `n` panels across and two up. */
const solar = (c: Context, n: number): void => {
  fill(c, "#b9bec2");
  const w = 128 / n;
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 2; k++) {
      const g = c.createLinearGradient(i * w, k * 64, i * w + w, k * 64 + 64);
      g.addColorStop(0, "#13224a");
      g.addColorStop(1, "#0a1430");
      c.fillStyle = g;
      c.fillRect(i * w + 1.5, k * 64 + 1.5, w - 3, 61);
      c.fillStyle = "#5d6b8a66";
      for (let x = 1; x < 4; x++) c.fillRect(i * w + (x * w) / 4, k * 64 + 2, 0.8, 60);
      for (let y = 1; y < 6; y++) c.fillRect(i * w + 2, k * 64 + (y * 64) / 6, w - 4, 0.8);
    }
};
const poster =
  (back: string, ink: string, text: string, draw: Draw): Draw =>
  (c) => {
    fill(c, back);
    draw(c);
    word(c, text, 112, 20, ink);
  };

const PICTURES = {
  helipad(c) {
    fill(c, "#5b5f60");
    disc(c, 64, 64, 60, "#e8e6da");
    disc(c, 64, 64, 54, "#54585a");
    c.fillStyle = "#e8e6da";
    c.fillRect(40, 34, 12, 60);
    c.fillRect(76, 34, 12, 60);
    c.fillRect(40, 58, 48, 12);
  },
  /** Without hands: they move. */
  dial(c) {
    fill(c, "#1d3f40");
    disc(c, 64, 64, 62, "#d3a84c");
    disc(c, 64, 64, 57, "#f4efdf");
    c.fillStyle = "#20242a";
    for (let i = 0; i < 60; i++) {
      c.save();
      c.translate(64, 64);
      c.rotate((i / 60) * Math.PI * 2);
      const long = i % 15 === 0 ? 15 : i % 5 === 0 ? 11 : 4;
      const wide = i % 5 === 0 ? 5 : 1.6;
      c.fillRect(-wide / 2, -53, wide, long);
      c.restore();
    }
  },
  solar: (c) => solar(c, 2),
  solars: (c) => solar(c, 8),
  plus(c) {
    fill(c, "#f2f2ec");
    disc(c, 64, 64, 56, "#0e8a62");
    c.fillStyle = "#ffffff";
    c.fillRect(52, 28, 24, 72);
    c.fillRect(28, 52, 72, 24);
  },
  flame(c) {
    fill(c, "#b3160f");
    path(c, [64, 12, 92, 52, 98, 82, 84, 108, 44, 108, 30, 82, 36, 58, 50, 68], "#ffce3a");
    path(c, [64, 58, 78, 82, 74, 104, 54, 104, 50, 84], "#fff3c4");
  },
  star(c) {
    fill(c, "#0d2f6e");
    const points = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 30 : 56;
      return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r];
    }).flat();
    path(c, points, "#e4e8ee");
    disc(c, 64, 64, 18, "#0d2f6e");
  },
  book(c) {
    fill(c, "#0c4a4d");
    path(c, [64, 40, 18, 30, 18, 92, 64, 102], "#f3ead2");
    path(c, [64, 40, 110, 30, 110, 92, 64, 102], "#e4d8ba");
  },
  masks(c) {
    fill(c, "#4b0d1a");
    for (const [x, y, up] of [
      [44, 56, 1],
      [84, 72, -1],
    ] as const) {
      disc(c, x, y, 30, up > 0 ? "#f0c75e" : "#e9e2d0");
      disc(c, x - 11, y - 8, 5, "#2a0710");
      disc(c, x + 11, y - 8, 5, "#2a0710");
      c.strokeStyle = "#2a0710";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(x, y + (up > 0 ? 2 : 24), 14, up > 0 ? 0.4 : 3.6, up > 0 ? 2.7 : 5.8);
      c.stroke();
    }
  },
  bus(c) {
    fill(c, "#0a5c60");
    c.fillStyle = "#f2efe4";
    c.fillRect(28, 24, 72, 74);
    c.fillStyle = "#17383c";
    c.fillRect(36, 34, 56, 32);
    disc(c, 42, 82, 6, "#e8a52a");
    disc(c, 86, 82, 6, "#e8a52a");
    c.fillStyle = "#101414";
    c.fillRect(34, 98, 14, 10);
    c.fillRect(80, 98, 14, 10);
  },
  loop(c) {
    fill(c, "#e9efe4");
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(64, 68);
      c.rotate((i / 3) * Math.PI * 2);
      path(c, [-30, -44, 14, -44, 14, -56, 38, -34, 14, -12, 14, -26, -20, -26], "#138a4c");
      c.restore();
    }
  },
  bolt(c) {
    fill(c, "#f2c21b");
    path(c, [72, 10, 30, 70, 60, 70, 48, 118, 98, 52, 66, 52, 84, 10], "#15171a");
  },
  drop(c) {
    fill(c, "#dfe9ec");
    path(c, [64, 14, 96, 68, 32, 68], "#1c6f9c");
    disc(c, 64, 78, 33, "#1c6f9c");
  },
  piste(c) {
    fill(c, "#f4f5f2");
    path(c, [64, 10, 118, 64, 64, 118, 10, 64], "#131517");
    word(c, "1 in 2", 64, 26, "#ffffff");
  },
  parking(c) {
    fill(c, "#1550a8");
    word(c, "P", 68, 104, "#ffffff");
  },
  fish: poster("#0d3f5c", "#f3e7c8", "FRESH-ISH", (c) => {
    path(c, [16, 52, 44, 28, 84, 30, 100, 52, 84, 74, 44, 76], "#8fc3cf");
    path(c, [96, 52, 120, 30, 120, 74], "#8fc3cf");
    disc(c, 38, 46, 5, "#0c1a22");
  }),
  circus: poster("#e0b13a", "#5a0f16", "OPERA?", (c) => {
    for (let i = 0; i < 8; i++)
      path(c, [64, 8, 8 + i * 14, 92, 15 + i * 14, 92], i % 2 ? "#a81d24" : "#f4ead0");
  }),
  dinosaur: poster("#23452e", "#f1e6c4", "OLD BONES", (c) => {
    path(
      c,
      [
        12, 88, 30, 58, 52, 50, 66, 24, 84, 16, 90, 28, 78, 36, 74, 60, 88, 90, 78, 90, 62, 70, 50,
        90, 40, 90, 38, 72,
      ],
      "#e9dcb4",
    );
  }),
  art: (c) => {
    fill(c, "#efe8d8");
    disc(c, 44, 50, 34, "#d1482b");
    c.fillStyle = "#1c4e8a";
    c.fillRect(56, 40, 58, 30);
    path(c, [20, 118, 70, 66, 108, 118], "#e8b32c");
  },
  football: poster("#14532f", "#ffffff", "SUNDAY 15:00", (c) => {
    disc(c, 64, 50, 36, "#f5f5f0");
    path(c, [64, 34, 79, 46, 73, 64, 55, 64, 49, 46], "#15181a");
  }),
  map: (c) => {
    fill(c, "#e7e2cf");
    c.lineWidth = 6;
    c.lineJoin = "round";
    for (const [colour, ...p] of [
      ["#c62f2f", 8, 30, 50, 30, 90, 70, 122, 70],
      ["#1f6fb5", 8, 100, 40, 100, 70, 60, 70, 8],
      ["#2b9a57", 20, 8, 20, 60, 60, 112, 120, 112],
    ] as const) {
      c.strokeStyle = colour;
      c.beginPath();
      for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
      c.stroke();
    }
    disc(c, 64, 64, 6, "#111111");
  },
  chess(c) {
    fill(c, "#e9dfc6");
    c.fillStyle = "#2c2a28";
    for (let i = 0; i < 64; i++)
      if ((i + (i >> 3)) % 2) c.fillRect((i % 8) * 16, (i >> 3) * 16, 16, 16);
  },
  hopscotch(c) {
    fill(c, "#55565a");
    c.strokeStyle = "#f4e36a";
    c.lineWidth = 4;
    c.font = "bold 20px sans-serif";
    [
      [48, 98],
      [48, 68],
      [32, 38],
      [64, 38],
      [48, 8],
    ].forEach(([x, y], i) => {
      c.strokeRect(x!, y!, 30, 28);
      c.fillStyle = "#f4e36a";
      c.fillText(String(i + 1), x! + 15, y! + 15);
    });
  },
  stop: (c) => {
    fill(c, "#e8b013");
    c.fillStyle = "#15171a";
    for (let x = -128; x < 128; x += 42)
      path(c, [x, 128, x + 21, 128, x + 149, 0, x + 128, 0], "#15171a");
  },
} satisfies Record<string, Draw>;

export type SignName = keyof typeof WORDS | keyof typeof PICTURES;
const NAMES = Object.keys(WORDS);
const DRAWN = Object.entries(PICTURES) as [string, Draw][];

const LOOKS: Readonly<Record<Look, readonly [back: string, ink: string, font: string]>> = {
  stone: ["#c9c0ab", "#2f2a22", "bold 100px serif"],
  teal: ["#0d4e52", "#f3ead2", "bold 100px sans-serif"],
  white: ["#eeece4", "#1d2529", "bold 100px sans-serif"],
  red: ["#a5140e", "#fff6ea", "bold 100px sans-serif"],
  blue: ["#0f3474", "#f2f6fb", "bold 100px sans-serif"],
  yellow: ["#e9b416", "#17181a", "bold 100px sans-serif"],
  led: ["#0b0b0c", "#ffa51f", "bold 100px monospace"],
  wine: ["#4a0c18", "#f3c969", "bold 100px serif"],
  brick: ["#4a241a", "#e6dcc6", "bold 100px serif"],
};

/** x, y, wide, high in a layer of 1024 pixels, top left first. */
export function cellOf(name: SignName): readonly [number, number, number, number] {
  const i = NAMES.indexOf(name);
  if (i >= 0) return [(i % 4) * 256, Math.floor(i / 4) * 64, 256, 64];
  const k = DRAWN.findIndex(([own]) => own === name);
  return [(k % 8) * 128, 640 + Math.floor(k / 8) * 128, 128, 128];
}

export function drawSigns(c: Context): void {
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const [name, [text, look]] of Object.entries(WORDS)) {
    const [x, y, w, h] = cellOf(name as SignName);
    const [back, ink, font] = LOOKS[look];
    c.fillStyle = back;
    c.fillRect(x, y, w, h);
    c.font = font;
    const size = Math.min((100 * w * 0.9) / c.measureText(text).width, h * 0.72);
    c.font = font.replace("100px", `${size}px`);
    c.fillStyle = ink;
    c.fillText(text, x + w / 2, y + h * 0.53);
  }
  for (const [name, draw] of DRAWN) {
    const [x, y, w, h] = cellOf(name as SignName);
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    draw(c);
    c.restore();
  }
}

/** Corners of a cell: left, top, right, bottom in repeats, a little inside. */
function edges(name: SignName): readonly [number, number, number, number] {
  const [x, y, w, h] = cellOf(name);
  return [(x + 2) / 1024, (y + 2) / 1024, (x + w - 2) / 1024, (y + h - 2) / 1024];
}
/**
 * A sign with its middle at `at`, read from in front of -z; `yaw` turns it to the left as `Shape.place` does. For the stuffs `sign` and
 * `picture`. Strips are four times as wide as high, squares square.
 */
export function sign(shape: Shape, name: SignName, at: V3, w: number, h: number, yaw = 0): void {
  const [l, t, r, b] = edges(name);
  const [c, s] = [(Math.cos(yaw) * w) / 2, (Math.sin(yaw) * w) / 2];
  const corner = (side: number, up: number): V3 => [
    at[0] + side * c,
    at[1] + (up * h) / 2,
    at[2] - side * s,
  ];
  shape.face(
    [corner(1, 1), corner(1, -1), corner(-1, -1), corner(-1, 1)],
    [
      [l, t],
      [l, b],
      [r, b],
      [r, t],
    ],
  );
}
/** The same on any four corners: top left, bottom left, bottom right, top right as one reads it. */
export function picture(shape: Shape, name: SignName, corners: readonly [V3, V3, V3, V3]): void {
  const [l, t, r, b] = edges(name);
  shape.face(corners, [
    [l, t],
    [l, b],
    [r, b],
    [r, t],
  ]);
}
