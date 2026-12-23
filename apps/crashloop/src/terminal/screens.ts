/** The machines' screens in the world: the last rows of what was typed there, as a glowing picture. */
import type { TerminalId } from "@vektor/incidents";
import type { Engine, Picture, Transforms } from "@vektor/engine";
import { roomOf, STATIONS } from "../building/plan";
import type { Overlay } from "./overlay";
import { themeOf } from "./themes";

/** Texels. The same machine at several places has one picture. */
const WIDTH = 512;
const HEIGHT = 316;
/** Half sizes in metres of the glass, and how far it is in front of the middle of the screen. */
const HALF = [0.39, 0.241] as const;
const FRONT = 0.012;
const ROWS = 16;
const LINE = 18.5;
const COLUMNS = 62;

/** What stands on a machine that nobody has used yet. */
export const IDLE: Readonly<Record<TerminalId, readonly string[]>> = {
  laptop: ["you@laptop:~$ ", "", "3 updates available. Restart now?", "[ Later ]  [ Later ]"],
  bastion: [
    "bastion login: you",
    "All sessions are recorded.",
    "Bob watches them. With popcorn.",
    "",
    "you@bastion:~$ ",
  ],
  noc: ["NOC wall 1   days since last incident: 0", "", "you@noc:~$ "],
  database: ["DB console. Production.", "Yes, the real one.", "", "you@database:~$ "],
  vault: ["Vault", "Sealed: ask Bob", "", "you@vault:~$ "],
  node: ["Ubuntu 26.04 LTS", "Uptime: please do not ask", "", "you@node:~$ "],
  legacy: ["READY.", "DO NOT TURN OFF. - KEVIN", "", "_"],
};

/** The rows that fit, cut at the right. */
export const visible = (rows: readonly string[]): string[] =>
  rows.slice(-ROWS).map((r) => [...r].slice(0, COLUMNS).join(""));

function draw(canvas: OffscreenCanvas, id: TerminalId, rows: readonly string[]): void {
  const g = canvas.getContext("2d")!;
  const { background, foreground, cursor } = themeOf(id);
  g.fillStyle = background;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.font = `13px ui-monospace, Menlo, Consolas, monospace`;
  g.textBaseline = "top";
  g.fillStyle = foreground;
  rows.forEach((row, i) => g.fillText(row, 10, 10 + i * LINE));
  const last = rows.at(-1) ?? "";
  g.fillStyle = cursor;
  g.fillRect(10 + g.measureText(last).width, 9 + Math.max(0, rows.length - 1) * LINE, 8, 15);
  if (id !== "legacy") return;
  // The lines of a tube.
  g.fillStyle = "rgb(0 0 0 / 35%)";
  for (let y = 0; y < HEIGHT; y += 3) g.fillRect(0, y, WIDTH, 1);
}

export interface Screens {
  /** Something was written on it. */
  written(id: TerminalId): void;
  /** Once per frame. */
  update(dt: number): void;
}

export function createScreens(engine: Engine, rows: Overlay["rows"] = () => null): Screens {
  const transforms: Transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  const pictures = new Map<TerminalId, Picture>();
  const stale = new Set<TerminalId>();
  let wait = 0;
  for (const id of new Set(STATIONS.map((s) => s.id))) {
    const picture = engine.createPicture(WIDTH, HEIGHT);
    draw(canvas, id, IDLE[id]);
    picture.update(canvas);
    pictures.set(id, picture);
    const material = engine.addMaterial({
      baseColor: [0.01, 0.01, 0.012],
      roughness: 0.15,
      emissive: [1.6, 1.6, 1.6],
      picture,
    });
    for (const { area, spot, screen } of STATIONS.filter((s) => s.id === id)) {
      const [sin, cos] = [Math.sin(spot.yaw), Math.cos(spot.yaw)];
      // Right is where the person in front has their right hand.
      const corner = (right: number, up: number): number[] => [
        screen[0] + sin * FRONT + cos * right * HALF[0],
        screen[1] + up * HALF[1],
        screen[2] + cos * FRONT - sin * right * HALF[0],
      ];
      const vertices = [
        [-1, -1, 0, 1],
        [1, -1, 1, 1],
        [1, 1, 1, 0],
        [-1, 1, 0, 0],
      ].flatMap(([right, up, u, v]) => [...corner(right!, up!), sin, 0, cos, u!, v!]);
      engine.addBatch({
        mesh: engine.addMesh({
          vertices: new Float32Array(vertices),
          indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
        }),
        material,
        transforms,
        instances: new Uint32Array([0]),
        castsShadow: false,
        room: roomOf(area),
      });
    }
  }
  return {
    written: (id) => void stale.add(id),
    update(dt) {
      wait -= dt;
      if (stale.size === 0 || wait > 0) return;
      wait = 0.25;
      for (const id of stale) {
        draw(canvas, id, visible(rows(id, ROWS) ?? IDLE[id]));
        pictures.get(id)?.update(canvas);
      }
      stale.clear();
    },
  };
}
