/** Everything printed at the circuit, in one picture: sponsors, teams, numbers, signs. All names are invented. */

export interface Brand {
  name: string;
  /** Small words beside it. */
  line: string;
  back: string;
  ink: string;
  /** Third colour: a stripe, a mark. */
  mark: string;
}
/** Until `src/names` has its own. */
export const SPONSORS: readonly Brand[] = [
  { name: "KILOWITZ", line: "batteries", back: "#101418", ink: "#f6f4ee", mark: "#c8f03c" },
  { name: "Quellwerk", line: "mountain water", back: "#0d5fa8", ink: "#ffffff", mark: "#7fd4ff" },
  { name: "FERROLUX", line: "tools", back: "#e8a200", ink: "#15110a", mark: "#15110a" },
  { name: "nimbik", line: "cloud", back: "#f4f4f2", ink: "#5a2ad6", mark: "#ff5a7a" },
  { name: "BERGFUNK", line: "mobile", back: "#d4145a", ink: "#ffffff", mark: "#ffd23c" },
  { name: "Halmgold", line: "bakers", back: "#f3e6c8", ink: "#6b3510", mark: "#d98a1c" },
  { name: "TANDREL", line: "time", back: "#0b2a22", ink: "#e9e2cc", mark: "#c9a45a" },
  { name: "OSZILLA", line: "audio", back: "#1c1c20", ink: "#ff6a28", mark: "#ff6a28" },
];
/** Garages from the entry on. */
export const TEAMS: readonly Brand[] = [
  { name: "TEAM 1", line: "", back: "#5a0a78", ink: "#ffffff", mark: "#ffcc33" },
  { name: "TEAM 2", line: "", back: "#0a2a72", ink: "#ffffff", mark: "#ff4d4d" },
  { name: "TEAM 3", line: "", back: "#c22a10", ink: "#ffffff", mark: "#ffffff" },
  { name: "TEAM 4", line: "", back: "#0b7f78", ink: "#ffffff", mark: "#d8f3ef" },
  { name: "TEAM 5", line: "", back: "#e08a10", ink: "#15110a", mark: "#15110a" },
  { name: "TEAM 6", line: "", back: "#ecebe6", ink: "#15161a", mark: "#d21e2b" },
  { name: "TEAM 7", line: "", back: "#0c4a22", ink: "#ffffff", mark: "#d8c060" },
  { name: "TEAM 8", line: "", back: "#2a92d6", ink: "#ffffff", mark: "#0a2030" },
  { name: "TEAM 9", line: "", back: "#e2bd12", ink: "#15110a", mark: "#1a1a1a" },
  { name: "TEAM 10", line: "", back: "#2a2b30", ink: "#ffffff", mark: "#8dff5a" },
];

/** Pixels: x, y, width, height. The drawing is 1024 a side. */
type Cell = readonly [number, number, number, number];
const SIZE = 1024;
export const Print = {
  /** 4 : 1. */
  sponsor: (i: number): Cell => [(i % 2) * 512, Math.floor((i % 8) / 2) * 128, 512, 128],
  /** 8 : 1. */
  team: (i: number): Cell => [(i % 2) * 512, 512 + Math.floor((i % 10) / 2) * 64, 512, 64],
  /** 0 to 9 white on black, then P, an arrow to the right, a white cross on green, H. 1 : 1. */
  digit: (i: number): Cell => [(i % 16) * 64, 832, 64, 64],
  /** 2 : 1 each. */
  chequered: [0, 896, 256, 128] as Cell,
  limit: [256, 896, 256, 128] as Cell,
  medical: [512, 896, 256, 128] as Cell,
  marshal: [768, 896, 256, 128] as Cell,
} as const;

/** Corners for `Shape.face`, whose points go round from the lower left as one reads it: lower left, lower right, upper right, upper left. */
export function printed([x, y, w, h]: Cell): [number, number][] {
  // Half a pixel in, or the neighbours show.
  const [a, b, c, d] = [x + 0.5, y + 0.5, x + w - 0.5, y + h - 0.5].map((v) => v / SIZE) as [
    number,
    number,
    number,
    number,
  ];
  return [
    [a, d],
    [c, d],
    [c, b],
    [a, b],
  ];
}

const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

export function drawBoards(c: OffscreenCanvasRenderingContext2D): void {
  const board = ([x, y, w, h]: Cell, { name, line, back, ink, mark }: Brand, i: number): void => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.fillStyle = back;
    c.fillRect(x, y, w, h);
    c.fillStyle = mark;
    if (i % 3 === 0) c.fillRect(x, y + h * 0.9, w, h * 0.1);
    else if (i % 3 === 1) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + h * 0.55, y);
      c.lineTo(x + h * 0.15, y + h);
      c.lineTo(x, y + h);
      c.fill();
    } else {
      c.beginPath();
      c.arc(x + h * 0.55, y + h / 2, h * 0.24, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = ink;
    c.textBaseline = "middle";
    const left = i % 3 === 2 ? h * 0.95 : h * 0.5;
    c.font = `900 ${h * 0.56}px ${FONT}`;
    const room = w - left - h * 0.25;
    c.textAlign = "left";
    c.fillText(name, x + left, y + h * (line ? 0.43 : 0.52), room);
    if (line) {
      c.font = `600 ${h * 0.17}px ${FONT}`;
      c.fillText(line, x + left + 3, y + h * 0.78, room);
    }
    c.restore();
  };
  c.fillStyle = "#000";
  c.fillRect(0, 0, SIZE, SIZE);
  SPONSORS.forEach((brand, i) => board(Print.sponsor(i), brand, i));
  TEAMS.forEach((team, i) => board(Print.team(i), team, i));
  c.textAlign = "center";
  c.textBaseline = "middle";
  const signs = [..."0123456789P>+H"];
  signs.forEach((sign, i) => {
    const [x, y, w, h] = Print.digit(i);
    c.fillStyle = sign === "+" ? "#0a8a3c" : sign === "H" ? "#c8281e" : "#0c0d10";
    c.fillRect(x, y, w, h);
    c.fillStyle = "#fff";
    if (sign === "+") {
      c.fillRect(x + 25, y + 10, 14, 44);
      c.fillRect(x + 10, y + 25, 44, 14);
    } else {
      c.font = `900 50px ${FONT}`;
      c.fillText(sign, x + w / 2, y + h / 2 + 3);
    }
  });
  for (let i = 0; i < 8 * 4; i++) {
    c.fillStyle = (i + Math.floor(i / 8)) % 2 ? "#0c0d10" : "#f4f4f2";
    c.fillRect((i % 8) * 32, 896 + Math.floor(i / 8) * 32, 32, 32);
  }
  const words = (
    [x, y, w, h]: Cell,
    back: string,
    ink: string,
    text: string,
    small: string,
  ): void => {
    c.fillStyle = back;
    c.fillRect(x, y, w, h);
    c.fillStyle = ink;
    c.font = `900 62px ${FONT}`;
    c.fillText(text, x + w / 2, y + h * 0.42, w - 16);
    c.font = `700 24px ${FONT}`;
    c.fillText(small, x + w / 2, y + h * 0.8, w - 16);
  };
  words(Print.limit, "#f4f4f2", "#c8281e", "80", "PIT LANE");
  words(Print.medical, "#f4f4f2", "#c8281e", "MEDICAL", "CIRCUIT RESCUE");
  words(Print.marshal, "#ff6a13", "#ffffff", "MARSHALS", "CIRCUIT");
  // Roughness: printed foil, a little shiny.
  const picture = c.getImageData(0, 0, SIZE, SIZE);
  for (let i = 3; i < picture.data.length; i += 4) picture.data[i] = 115;
  c.putImageData(picture, 0, 0);
}
