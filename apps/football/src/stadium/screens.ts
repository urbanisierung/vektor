/** The big screens: frame, back and what holds them, and the picture all of them show. */
import { isLean, type MeshData } from "@vektor/engine";
import { About, Match, Now, Phase, PLAYER_WORDS } from "@vektor/football-wasm";
import { Shape, type V3 } from "@vektor/shell/shape";
import { squadOf } from "../clubs/squads";
import type { Part, Stage } from "../part";
import { addPiece } from "./boards";
import { BRANDS, type Ctx, fit, font } from "./brands";
import type { Ground, Screen } from "./ground";
import { line, paint, type Piece, type Stuff } from "./kit";

const FRAME = paint([0.018, 0.019, 0.022], 0.4, 0.3);
const CASE = paint([0.05, 0.054, 0.06], 0.6, 0.4);
const DOOR = paint([0.085, 0.09, 0.098], 0.55, 0.5);
const METAL = paint([0.33, 0.34, 0.36], 0.45, 0.8);
const CABLE = line([0.012, 0.012, 0.012]);
const BORDER = 0.32;

/** Models face -z; the viewer's right is -x. */
export function screenMeshes({ screens, roofAt }: Pick<Ground, "screens" | "roofAt">): {
  pieces: Piece[];
  face: MeshData;
} {
  const shapes = new Map<Stuff, Shape>();
  const face = new Shape();
  const of = (stuff: Stuff, { at, yaw }: Screen): Shape => {
    let shape = shapes.get(stuff);
    if (!shape) shapes.set(stuff, (shape = new Shape(undefined, null, stuff.lines)));
    return shape.place(at, yaw);
  };
  for (const screen of screens) {
    const [x, y, z] = screen.at;
    const [w, h] = [screen.width, (screen.width * 9) / 16];
    const [a, b] = [w / 2, h / 2];
    face.place(screen.at, screen.yaw).face(
      [
        [a, -b, -0.02],
        [-a, -b, -0.02],
        [-a, b, -0.02],
        [a, b, -0.02],
      ],
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
    );
    const frame = of(FRAME, screen);
    for (const up of [-1, 1])
      frame.box([0, up * (b + BORDER / 2), 0.02], [w + BORDER * 2, BORDER, 0.34]);
    for (const side of [-1, 1]) frame.box([side * (a + BORDER / 2), 0, 0.02], [BORDER, h, 0.34]);
    // A hood against the low sun.
    frame.box([0, b + BORDER + 0.04, -0.2], [w + BORDER * 2, 0.07, 0.55]);
    of(CASE, screen).box([0, 0, 0.34], [w + 0.3, h + 0.3, 0.62]);
    // Service doors on the back, with their handles.
    const columns = Math.round(w / 1.5);
    const rows = Math.round(h / 1.5);
    for (let i = 0; i < columns; i++)
      for (let k = 0; k < rows; k++) {
        const [cx, cy] = [-a + ((i + 0.5) * w) / columns, -b + ((k + 0.5) * h) / rows];
        const [dx, dy] = [w / columns / 2 - 0.05, h / rows / 2 - 0.05];
        of(DOOR, screen).face([
          [cx - dx, cy - dy, 0.66],
          [cx + dx, cy - dy, 0.66],
          [cx + dx, cy + dy, 0.66],
          [cx - dx, cy + dy, 0.66],
        ]);
        of(METAL, screen).bar(
          [cx + dx - 0.15, cy - 0.12, 0.68],
          [cx + dx - 0.15, cy + 0.12, 0.68],
          0.05,
        );
      }
    // The service walk below, with its rail.
    const walk = -b - BORDER - 0.25;
    const metal = of(METAL, screen);
    metal.box([0, walk, 0.9], [w + 0.6, 0.08, 1.2]);
    const posts = Math.ceil(w / 1.8);
    for (let i = 0; i <= posts; i++) {
      const u = -a - 0.25 + ((w + 0.5) * i) / posts;
      metal.bar([u, walk, 1.46], [u, walk + 1.1, 1.46], 0.05);
      metal.bar([u, walk, 1.46], [u, walk + 0.35, 0.6], 0.06);
    }
    for (const rail of [0.6, 1.1])
      metal.bar([-a - 0.25, walk + rail, 1.46], [a + 0.25, walk + rail, 1.46], 0.05, 0.05, true);

    const top = b + BORDER;
    const roof = roofAt(x, z);
    const cable = of(CABLE, screen);
    for (const side of [-1, 1]) {
      const u = side * (a - 1.2);
      cable.line(
        [
          [u * 0.8, top, 0.5],
          [u * 0.7, walk + 0.2, 0.8],
          [u * 0.55, walk, 1.3],
        ],
        0.03,
      );
      if (roof !== null && roof - y > top) {
        // Hung from the roof by two lattice hangers.
        const up = roof - y + 0.1;
        for (const d of [0.15, 0.55]) metal.bar([u, top - 0.2, d], [u, up, d], 0.12);
        const steps = Math.max(1, Math.round((up - top) / 0.6));
        for (let i = 0; i < steps; i++) {
          const [p, q] = [top + ((up - top) * i) / steps, top + ((up - top) * (i + 1)) / steps];
          metal.bar([u, p, i % 2 ? 0.55 : 0.15], [u, q, i % 2 ? 0.15 : 0.55], 0.05);
        }
        cable.line(
          [
            [u, top, 0.4],
            [side * a * 0.35, up, 0.9],
          ],
          0.025,
        );
      } else {
        // On two lattice legs.
        const foot = -y;
        const leg = side * a * 0.6;
        const chords: V3[] = [
          [leg - 0.35, 0, 0.35],
          [leg + 0.35, 0, 0.35],
          [leg, 0, 1.15],
        ];
        for (const [cx, , cz] of chords) metal.bar([cx, foot, cz], [cx, -b, cz], 0.14);
        const steps = Math.round((-b - foot) / 1.1);
        for (let i = 0; i < steps; i++) {
          const [p, q] = [foot + ((-b - foot) * i) / steps, foot + ((-b - foot) * (i + 1)) / steps];
          chords.forEach(([cx, , cz], k) => {
            const [nx, , nz] = chords[(k + 1) % 3]!;
            if (i % 2) metal.bar([cx, p, cz], [nx, q, nz], 0.05);
            else metal.bar([nx, p, nz], [cx, q, cz], 0.05);
          });
        }
        of(CASE, screen).box([leg, foot + 0.2, 0.62], [1.3, 0.4, 1.5]);
      }
    }
  }
  const pieces = [...shapes].map(([stuff, shape]): Piece => ({ stuff, ...shape.build() }));
  return { pieces, face: face.build() };
}

export type ScreenMode = "match" | "sponsor" | "goal" | "replay";
/** Seconds after a goal when the picture of it is taken, and when it is shown. */
const SNAP = 1.5;
const SHOW = 2.4;
export function screenMode(goal: boolean, since: number, time: number): ScreenMode {
  if (goal) return since < SHOW ? "goal" : "replay";
  return time % 40 >= 33 ? "sponsor" : "match";
}

export const minutes = (clock: number): string => {
  const s = Math.floor(clock);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export interface Board {
  codes: readonly [string, string];
  colours: readonly [readonly [string, string], readonly [string, string]];
  score: [number, number];
  /** Who scored, per team, the latest last. */
  scorers: [string[], string[]];
  clock: number;
  label: string;
  stadium: string;
  attendance: number;
}

const W = 512;
const H = 288;

function ground(ctx: Ctx, top: string, bottom: string): void {
  const fill = ctx.createLinearGradient(0, 0, 0, H);
  fill.addColorStop(0, top);
  fill.addColorStop(1, bottom);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, W, H);
}

export function drawMatch(ctx: Ctx, board: Board): void {
  ground(ctx, "#101a30", "#05070d");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#8fa3c8";
  ctx.font = font(20, 700);
  fit(ctx, board.stadium.toUpperCase(), W / 2, 22, W - 40);
  for (const t of [0, 1] as const) {
    const x = t ? W - 172 : 12;
    const [shirt, second] = board.colours[t];
    ctx.fillStyle = shirt;
    ctx.fillRect(x, 48, 160, 100);
    ctx.fillStyle = second;
    ctx.fillRect(x, 136, 160, 12);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#000000b0";
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.font = font(64, 900);
    ctx.strokeText(board.codes[t], x + 80, 94);
    ctx.fillText(board.codes[t], x + 80, 94);
    ctx.fillStyle = "#dfe6f5";
    ctx.font = font(19, 600);
    board.scorers[t].slice(-3).forEach((name, i) => fit(ctx, name, x + 80, 170 + i * 23, 160));
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = font(92, 900);
  fit(ctx, `${board.score[0]}-${board.score[1]}`, W / 2, 100, 160);
  ctx.fillStyle = "#ffd23f";
  ctx.font = font(52, 800);
  ctx.fillText(minutes(board.clock), W / 2, 178);
  ctx.fillStyle = "#8fa3c8";
  ctx.font = font(21, 700);
  ctx.fillText(board.label, W / 2, 214);
  ctx.fillStyle = "#1d2942";
  ctx.fillRect(0, 248, W, 40);
  ctx.fillStyle = "#c4d0ea";
  ctx.font = font(20, 700);
  ctx.fillText(`ATTENDANCE  ${board.attendance.toLocaleString("en-GB")}`, W / 2, 269);
}

export function drawScreenGoal(
  ctx: Ctx,
  board: Board,
  team: number,
  since: number,
  calm: boolean,
): void {
  const [shirt, second] = board.colours[team]!;
  ground(ctx, shirt, shirt);
  const run = calm ? 1 : since;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.fillStyle = second;
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + run * 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * W, Math.sin(a) * W);
    ctx.lineTo(Math.cos(a + 0.24) * W, Math.sin(a + 0.24) * W);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const grow = Math.min(1, run * 2.5);
  ctx.scale(0.3 + 0.7 * grow, 0.3 + 0.7 * grow);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font(170, 900, "italic");
  ctx.lineWidth = 18;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#101216";
  ctx.fillStyle = "#ffffff";
  ctx.strokeText("GOAL", 0, -8);
  ctx.fillText("GOAL", 0, -8);
  ctx.font = font(34, 800);
  const who = board.scorers[team]!.at(-1) ?? board.codes[team]!;
  ctx.lineWidth = 7;
  ctx.strokeText(who, 0, 105);
  ctx.fillText(who, 0, 105);
  ctx.restore();
}

function drawReplay(ctx: Ctx, board: Board, still: OffscreenCanvas): void {
  ctx.drawImage(still, 0, 0, W, H);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.fillStyle = "#c3123f";
  ctx.fillRect(22, 22, 130, 34);
  ctx.fillStyle = "#101a30e0";
  ctx.fillRect(22, H - 56, W - 44, 36);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(24, 900, "italic");
  ctx.fillText("REPLAY", 87, 40);
  ctx.font = font(24, 800);
  fit(
    ctx,
    `${board.codes[0]}  ${board.score[0]}-${board.score[1]}  ${board.codes[1]}    ${minutes(board.clock)}`,
    W / 2,
    H - 38,
    W - 60,
  );
}

const LABELS: Readonly<Record<number, string>> = {
  [Phase.halfTime]: "HALF TIME",
  [Phase.fullTime]: "FULL TIME",
  [Phase.shootout]: "PENALTIES",
};

export function createScreens({ engine, fixture, seen, view }: Stage, place: Ground): Part {
  const lean = isLean(engine.context.quality.tier);
  const [width, height] = lean ? [320, 180] : [W, H];
  const picture = engine.createPicture(width, height);
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(width / W, 0, 0, height / H, 0, 0);
  const still = new OffscreenCanvas(width, height);
  const stillCtx = still.getContext("2d")!;
  const page = document.getElementById("view") as HTMLCanvasElement;

  const { pieces, face } = screenMeshes(place);
  for (const piece of pieces) addPiece(engine, piece);
  const glow = fixture.hour >= 19.5 ? 0.85 : 1.15;
  addPiece(
    engine,
    {
      stuff: { baseColor: [0.012, 0.012, 0.015], roughness: 0.25, emissive: [glow, glow, glow] },
      castsShadow: false,
      ...face,
    },
    picture,
  );

  const squads = [squadOf(fixture.home), squadOf(fixture.away)] as const;
  const board: Board = {
    codes: [fixture.home.code, fixture.away.code],
    colours: [
      [fixture.kits[0].shirt, fixture.kits[0].second],
      [fixture.kits[1].shirt, fixture.kits[1].second],
    ],
    score: [0, 0],
    scorers: [[], []],
    clock: 0,
    label: "1ST HALF",
    stadium: fixture.home.stadium.name,
    attendance: Math.round(fixture.home.stadium.seats * 0.968),
  };

  let snapped = false;
  /** The picture of the goal is on `still`. */
  let taken = false;
  const snap = (): void => {
    taken = true;
    // The WebGPU canvas is readable only in the task that drew it.
    const wide = Math.min(page.width, (page.height * 16) / 9);
    const high = (wide * 9) / 16;
    stillCtx.drawImage(
      page,
      (page.width - wide) / 2,
      (page.height - high) / 2,
      wide,
      high,
      0,
      0,
      width,
      height,
    );
  };
  // What the picture shows now: mode, step of an animation, score, second, phase.
  const last = [-1, -1, -1, -1, -1];
  const now = [0, 0, 0, 0, 0];
  const MODES = { match: 0, sponsor: 1, goal: 2, replay: 3 } as const;
  let drawn = -1;
  return {
    update(_, time) {
      const { words, floats } = seen;
      const phase = words[Now.phase]!;
      const goal = phase === Phase.goal;
      const since = goal ? words[Now.since]! / 60 : 0;
      const team = 1 - words[Now.taking]!;
      if (!seen.replay) {
        for (let t = 0 as 0 | 1; t < 2; t++) {
          const goals = words[Now.score + t]!;
          if (goals > board.score[t]) {
            const scorer = words[Now.scorer]!;
            const shirt = words[Now.players + scorer * PLAYER_WORDS + About.shirt]!;
            const own = scorer < 11 ? t !== 0 : t !== 1;
            const name = squads[scorer < 11 ? 0 : 1][shirt]?.name;
            const minute = Math.floor(floats[Match.clock]! / 60) + 1;
            if (name) board.scorers[t].push(`${name} ${minute}'${own ? " (OG)" : ""}`);
            board.score[t] = goals;
          }
        }
      }
      if (!goal) snapped = taken = false;
      else if (!snapped && since >= SNAP && !seen.replay) {
        snapped = true;
        queueMicrotask(snap);
      }
      let mode = screenMode(goal, since, time);
      if (mode === "replay" && !taken) mode = "goal";
      now[0] = MODES[mode];
      now[1] =
        mode === "goal" ? Math.floor(since * 10) : mode === "sponsor" ? Math.floor(time / 40) : 0;
      now[2] = board.score[0] * 100 + board.score[1];
      now[3] = mode === "match" ? Math.floor(floats[Match.clock]!) : 0;
      now[4] = phase;
      let same = true;
      for (let i = 0; i < now.length; i++) same &&= now[i] === last[i];
      // At most ten times a second.
      if (same || Math.abs(time - drawn) < 0.1) return;
      drawn = time;
      for (let i = 0; i < now.length; i++) last[i] = now[i]!;
      board.clock = floats[Match.clock]!;
      board.label = LABELS[phase] ?? (words[Now.half] ? "2ND HALF" : "1ST HALF");
      if (mode === "goal") drawScreenGoal(ctx, board, team, since, view.calm);
      else if (mode === "replay") drawReplay(ctx, board, still);
      else if (mode === "sponsor") {
        const brand = BRANDS[Math.floor(time / 40) % BRANDS.length]!;
        ctx.fillStyle = brand.back;
        ctx.fillRect(0, 0, W, H);
        brand.draw(ctx, 0, H / 2 - 48, W, 96, time);
      } else drawMatch(ctx, board);
      picture.update(canvas);
    },
  };
}
