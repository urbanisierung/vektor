/** What only the player's own car has: a display that works, lamps for shifting, mirrors that show who is behind, drops on the visor. */
import { type Engine, isLean, PaneLook } from "@vektor/engine";
import {
  ANSWER,
  Car,
  CAR_STRIDE,
  gearOf,
  has,
  Own,
  OWN_AT,
  placeOf,
  lapOf,
  Status,
  Word,
} from "@vektor/formula-wasm";
import type { V3 } from "@vektor/shell";
import { Shape } from "@vektor/shell/shape";
import type { Stage } from "../part";
import { mirrorGlass } from "./body";
import { DISPLAY, ledAt, LEDS } from "./driver";
import { frame, type Frame, hide, move, put } from "./matrix";
import { GROUND } from "./skin";
import { teamOf } from "../names";
import { TEAMS } from "./teams";

const [W, H] = [384, 228];
/** Both mirrors side by side in one picture. */
const [MW, MH] = [192, 64];
const BACK = 14;
const REACH = 170;

export interface Cockpit {
  /** `body` and `wheel`: where the car and its steering wheel are; `inside`: seen by the driver. */
  update(car: number, body: Frame, wheel: Frame, inside: boolean, dt: number): void;
}

export function createCockpit({ engine, sim, road, view }: Stage): Cockpit {
  const lean = isLean(engine.context.quality.tier);
  const one = Uint32Array.of(0);
  const canvas = new OffscreenCanvas(W, H);
  const ink = canvas.getContext("2d")!;
  const show = engine.createPicture(W, H);
  const wheelAt = engine.createTransforms(1);
  const bodyAt = engine.createTransforms(1);
  const screen = new Shape([1, 1]);
  const [w, h] = DISPLAY.half;
  const [x, y, z] = DISPLAY.at;
  screen.face(
    [
      [x - w, y - h, z + 0.0006],
      [x + w, y - h, z + 0.0006],
      [x + w, y + h, z + 0.0006],
      [x - w, y + h, z + 0.0006],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
  );
  engine.addBatch({
    mesh: engine.addMesh(screen.build()),
    material: engine.addMaterial({
      baseColor: [0.004, 0.004, 0.005],
      roughness: 0.25,
      emissive: [1.5, 1.5, 1.5],
      picture: show,
    }),
    transforms: wheelAt,
    instances: one,
    castsShadow: false,
  });

  // Fifteen lamps: from the outside in, or as here from left to right.
  const lamp = new Shape([1, 1]);
  lamp.lathe(
    [0, 0, 0],
    [
      [-0.0032, 0.0001],
      [-0.0022, 0.0024],
      [0, 0.0032],
      [0.0022, 0.0024],
      [0.0032, 0.0001],
    ],
    10,
  );
  const lampMesh = engine.addMesh(lamp.build());
  const lamps = engine.createTransforms(LEDS);
  const lit = new Float32Array(LEDS * 16);
  (
    [
      [0.5, 9, 1.2],
      [10, 0.7, 0.3],
      [2.2, 2.4, 14],
    ] as const
  ).forEach((emissive, k) =>
    engine.addBatch({
      mesh: lampMesh,
      material: engine.addMaterial({ baseColor: [0.02, 0.02, 0.02], emissive }),
      transforms: lamps,
      instances: Uint32Array.from({ length: 5 }, (_, i) => k * 5 + i),
      castsShadow: false,
    }),
  );

  const mirrorCanvas = new OffscreenCanvas(MW * 2, MH);
  const glass = mirrorCanvas.getContext("2d")!;
  const seen = engine.createPicture(MW * 2, MH);
  const mirror = engine.addMaterial({
    baseColor: [0.01, 0.01, 0.012],
    roughness: 0.12,
    emissive: [1, 1, 1],
    picture: seen,
  });
  for (const side of [-1, 1]) {
    const data = mirrorGlass(side).build();
    for (let i = 0; i < data.vertices.length; i += 8) {
      data.vertices[i + 2]! += 0.0015;
      data.vertices[i + 6] = (data.vertices[i + 6]! + (side > 0 ? 1 : 0)) / 2;
    }
    engine.addBatch({
      mesh: engine.addMesh(data),
      material: mirror,
      transforms: bodyAt,
      instances: one,
      castsShadow: false,
    });
  }

  const visor = createVisor(engine);
  const matrix = new Float32Array(16);
  const spot = frame();
  const places = new Float64Array(BACK * 4);
  let beat = 0;
  let turn = 0;
  let drawn = false;

  const dial = (car: number): void => {
    const { floats, words } = sim;
    const o = car * CAR_STRIDE;
    const word = words[Word.cars + car]!;
    const text = (
      s: string,
      px: number,
      tx: number,
      ty: number,
      color = "#ffffff",
      align: CanvasTextAlign = "center",
    ): void => {
      ink.font = `700 ${px}px "DIN Alternate", "Roboto Condensed", "Arial Narrow", Arial, sans-serif`;
      ink.textAlign = align;
      ink.fillStyle = color;
      ink.fillText(s, tx, ty);
    };
    ink.textBaseline = "alphabetic";
    ink.fillStyle = "#020304";
    ink.fillRect(0, 0, W, H);
    const store = floats[o + Car.store]!;
    const flow = floats[o + Car.flow]!;
    // The battery along the top: cyan gives, green takes.
    ink.fillStyle = "#1b2026";
    ink.fillRect(10, 8, W - 20, 20);
    ink.fillStyle = flow > 0.05 ? "#22d3ee" : flow < -0.05 ? "#4ade80" : "#94a3b8";
    ink.fillRect(10, 8, (W - 20) * store, 20);
    const gear = gearOf(word);
    text(gear < 0 ? "R" : gear === 0 ? "N" : String(gear), 128, W / 2, 158, "#ffffff");
    text(
      String(Math.max(0, Math.round(floats[o + Car.speed]! * 3.6))),
      44,
      12,
      80,
      "#ffffff",
      "left",
    );
    text("km/h", 17, 12, 100, "#8b98a8", "left");
    const best = floats[OWN_AT + Own.best]!;
    const lap = floats[OWN_AT + Own.lap]!;
    const last = floats[OWN_AT + Own.last]!;
    const delta = best && last ? last - best : 0;
    text(
      best ? `${delta >= 0 ? "+" : "-"}${Math.abs(delta).toFixed(2)}` : "-.--",
      40,
      W - 12,
      78,
      delta < 0 ? "#c084fc" : delta > 0 ? "#facc15" : "#ffffff",
      "right",
    );
    text("DELTA", 17, W - 12, 100, "#8b98a8", "right");
    text(`P${placeOf(word) + 1}`, 34, 12, 148, "#ffffff", "left");
    text(`L${lapOf(word)}`, 34, W - 12, 148, "#ffffff", "right");
    text(`${Math.floor(lap / 60)}:${(lap % 60).toFixed(1).padStart(4, "0")}`, 38, W / 2, 210);
    const open = floats[o + Car.wings]! > 0.5;
    ink.fillStyle = open ? "#4ade80" : "#1b2026";
    ink.fillRect(10, 176, 84, 40);
    text("WING", 25, 52, 205, open ? "#04130a" : "#64748b");
    const push = flow > 0.05;
    ink.fillStyle = push ? "#22d3ee" : "#1b2026";
    ink.fillRect(W - 94, 176, 84, 40);
    text("PUSH", 25, W - 52, 205, push ? "#031316" : "#64748b");
    show.update(canvas);
  };

  /** What a mirror shows, drawn by hand: a second picture of the world would cost as much as the first one. */
  const reflect = (car: number, body: Frame): void => {
    const { floats, words } = sim;
    const o = car * CAR_STRIDE;
    const s = floats[o + Car.s]!;
    const long = road.length;
    for (let i = 0; i < BACK; i++) {
      const back = 2 + REACH * (i / (BACK - 1)) ** 2;
      const node =
        road.nodes[
          Math.floor(((((s - back) % long) + long) % long) / (long / road.nodes.length)) %
            road.nodes.length
        ]!;
      places[i * 4] = places[i * 4 + 2] = (((s - back) % long) + long) % long;
      places[i * 4 + 1] = -node.left.width;
      places[i * 4 + 3] = node.right.width;
    }
    const found = road.at(places);
    const sun = engine.environment.sun;
    // Clouds take the blue and a part of the light.
    const { clouds, sky: light } = engine.environment;
    const grey = Math.min(1, Math.max(0, (clouds - 0.45) / 0.45));
    const day =
      Math.min(1, Math.max(0.12, sun.direction[1] * 2.5 + 0.35)) *
      (1 - grey * (1 - Math.min(1, Math.sqrt(light / 3.7))));
    const pale = (r: number, g: number, b: number, to: number, share = grey): string =>
      tone(r + (to - r) * share, g + (to + 2 - g) * share, b + (to + 6 - b) * share, day);
    const wet = floats[OWN_AT + Own.wet]!;
    for (const side of [-1, 1]) {
      const left = side < 0 ? 0 : MW;
      glass.save();
      glass.beginPath();
      glass.rect(left, 0, MW, MH);
      glass.clip();
      glass.translate(left, 0);
      const sky = glass.createLinearGradient(0, 0, 0, MH * 0.45);
      sky.addColorStop(0, pale(95, 135, 185, 138));
      sky.addColorStop(1, pale(205, 205, 200, 172));
      glass.fillStyle = sky;
      glass.fillRect(0, 0, MW, MH);
      // Turned out a little, so that the own rear wheel fills only its edge.
      const aim = side * 0.2;
      const focus = MW * 1.15;
      const eye: V3 = [side * 0.56, 0.77 + GROUND, -0.5];
      const [ex, ey, ez] = [0, 1, 2].map(
        (k) => body[9 + k]! + body[k]! * eye[0] + body[3 + k]! * eye[1] + body[6 + k]! * eye[2],
      ) as [number, number, number];
      let [px, py, depth] = [0, 0, 0];
      const look = (wx: number, wy: number, wz: number): boolean => {
        const [dx, dy, dz] = [wx - ex, wy - ey, wz - ez];
        const r = dx * body[0]! + dy * body[1]! + dz * body[2]!;
        const u = dx * body[3]! + dy * body[4]! + dz * body[5]!;
        const b = dx * body[6]! + dy * body[7]! + dz * body[8]!;
        depth = b * Math.cos(aim) + r * Math.sin(aim);
        const at = Math.max(depth, 0.4);
        px = MW / 2 + (focus * (r * Math.cos(aim) - b * Math.sin(aim))) / at;
        py = MH * 0.42 - (focus * u) / at;
        return depth > 0.4;
      };
      // The land up to where the road ends.
      const end = (BACK - 1) * 2 * ANSWER;
      look(found[end]!, found[end + 1]!, found[end + 2]!);
      const horizon = Math.min(MH * 0.6, Math.max(MH * 0.2, py));
      const land = glass.createLinearGradient(0, horizon, 0, MH);
      land.addColorStop(0, pale(110, 130, 95, 135, grey * 0.8));
      land.addColorStop(1, pale(62, 88, 38, 70, grey * 0.35));
      glass.fillStyle = land;
      glass.fillRect(0, horizon - 3, MW, MH);
      const strip = (from: number, grow: number, color: string): void => {
        glass.fillStyle = color;
        glass.beginPath();
        for (const edge of [0, 1])
          for (let k = 0; k < BACK; k++) {
            const i = (edge ? BACK - 1 - k : k) * 2 + edge;
            const j = (edge ? BACK - 1 - k : k) * 2 + (1 - edge);
            const [a, b] = [i * ANSWER, j * ANSWER];
            const wide = Math.hypot(found[a]! - found[b]!, found[a + 2]! - found[b + 2]!) || 1;
            const t = from + grow / wide;
            look(
              found[a]! + (found[a]! - found[b]!) * t,
              found[a + 1]!,
              found[a + 2]! + (found[a + 2]! - found[b + 2]!) * t,
            );
            glass.lineTo(px, py);
          }
        glass.fill();
      };
      strip(0, 0.15, tone(235, 235, 230, day));
      strip(0, -0.05, tone(74 - 30 * wet, 74 - 26 * wet, 79 - 20 * wet, day));
      // Whoever is behind, the farthest first.
      const count = words[Word.count]!;
      for (let far = REACH; far > 0; far -= 10)
        for (let other = 0; other < count; other++) {
          if (other === car || has(words[Word.status + other]!, Status.gone)) continue;
          const q = other * CAR_STRIDE;
          const [cx, cy, cz] = [floats[q]!, floats[q + 1]!, floats[q + 2]!];
          if (!look(cx, cy + GROUND, cz) || depth > far || depth <= far - 10) continue;
          const k = focus / depth;
          rival(glass, px, py, k, teamOf(other, words[Word.own]!, view.team), day);
          if (wet > 0.3) {
            glass.fillStyle = `rgba(205,210,216,${0.55 * wet})`;
            glass.beginPath();
            glass.ellipse(px, py - 0.7 * k, 1.9 * k, 1.1 * k, 0, 0, 7);
            glass.fill();
          }
        }
      // The own rear wheel and the corner of the rear wing at the inner edge.
      const inner = side < 0 ? MW : 0;
      glass.fillStyle = "#08090a";
      glass.beginPath();
      glass.roundRect(inner - 30, MH * 0.56, 60, 60, 9);
      glass.fill();
      glass.fillStyle = TEAMS[teamOf(car, words[Word.own]!, view.team)]!.colors[1];
      glass.fillRect(inner - 11, MH * 0.3, 22, MH * 0.3);
      glass.restore();
    }
    seen.update(mirrorCanvas);
  };

  return {
    update(car, body, wheel, inside, dt) {
      const { floats, words } = sim;
      put(matrix, 0, wheel);
      wheelAt.write(matrix);
      put(matrix, 0, body);
      if (!inside) matrix.fill(0);
      bodyAt.write(matrix);
      // The last fifth of the revolutions.
      const rpm = floats[car * CAR_STRIDE + Car.rpm]!;
      const on = words[Word.phase] === 0 ? 0 : Math.ceil(((rpm - 9600) / 2100) * LEDS);
      const flash = rpm > 11850 && words[Word.tick]! % 8 < 4;
      for (let i = 0; i < LEDS; i++) {
        if (i >= on || flash) {
          hide(lit, i);
          continue;
        }
        spot.set(wheel);
        const [a, b, c] = ledAt(i);
        move(spot, a, b, c);
        put(lit, i, spot);
      }
      lamps.write(lit);
      visor(inside, floats[OWN_AT + Own.wet]!, floats[car * CAR_STRIDE + Car.speed]!, dt);
      beat += dt;
      // Nobody reads the wheel's display from behind the car.
      if (beat < (inside ? (lean ? 0.1 : 0.05) : 0.5) && drawn) return;
      beat = 0;
      drawn = true;
      // One after the other: never two uploads in a frame, except for the first.
      if (turn++ % 2 === 0 || !inside) dial(car);
      if (inside) reflect(car, body);
    },
  };
}
const tone = (r: number, g: number, b: number, day: number): string =>
  `rgb(${Math.round(r * day)},${Math.round(g * day)},${Math.round(b * day)})`;

/** A car from the front, its wheels on (x, y), `k` pixels to a metre. */
function rival(
  ink: OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
  team: number,
  day: number,
): void {
  const { colors } = TEAMS[team]!;
  const box = (color: string, cx: number, low: number, wide: number, high: number): void => {
    ink.fillStyle = color;
    ink.fillRect(x + (cx - wide / 2) * k, y - (low + high) * k, wide * k, high * k);
  };
  ink.fillStyle = "rgba(0,0,0,0.45)";
  ink.beginPath();
  ink.ellipse(x, y, 1.15 * k, 0.12 * k, 0, 0, 7);
  ink.fill();
  box(colors[1], 0, 0.72, 1, 0.18);
  for (const s of [-1, 1]) box("#0b0b0c", s * 0.8, 0, 0.32, 0.71);
  box(colors[0], 0, 0.15, 1.2, 0.42);
  box(colors[0], 0, 0.5, 0.3, 0.45);
  box("#0b0b0c", 0, 0.6, 0.34, 0.2);
  box(colors[1], 0, 0.2, 0.26, 0.26);
  box(colors[1], 0, 0.06, 1.8, 0.1);
  if (day < 0.5) box("#ffffff", 0, 0.3, 0.08, 0.05);
}

/** Drops on the visor: a curved pane before the eyes, only in the wet. */
function createVisor(
  engine: Engine,
): (inside: boolean, wet: number, speed: number, dt: number) => void {
  const shape = new Shape([1, 1]);
  const [n, far] = [12, 0.16];
  const rows = Array.from({ length: n + 1 }, (_row, r) =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = (i / n - 0.5) * 2.6;
      return [Math.sin(a) * far, (0.5 - r / n) * 0.3, -Math.cos(a) * far];
    }).toReversed(),
  );
  shape.grid(rows, (r, i) => [(0.5 - i / n) * 2.6 * far, (r / n) * 0.3]);
  const pane = engine.addPane({ kind: "glass", mesh: shape.build() });
  pane.look.set([0.02, 0.022, 0.025], PaneLook.color);
  pane.look[PaneLook.opacity] = 0.04;
  pane.look[PaneLook.inside] = 1;
  pane.look[PaneLook.crept + 1] = 1;
  let crept = 0;
  const m = frame();
  return (inside, wet, speed, dt) => {
    pane.visible = inside && wet > 0.05;
    if (!pane.visible) return;
    const { position: p, target: t } = engine.camera;
    let [z0, z1, z2] = [p[0]! - t[0]!, p[1]! - t[1]!, p[2]! - t[2]!];
    const l = Math.hypot(z0, z1, z2) || 1;
    z0 /= l;
    z1 /= l;
    z2 /= l;
    const r = Math.hypot(z0, z2) || 1;
    m.set([z2 / r, 0, -z0 / r]);
    m[3] = z1 * m[2]!;
    m[4] = z2 * m[0]! - z0 * m[2]!;
    m[5] = -z1 * m[0]!;
    m[6] = z0;
    m[7] = z1;
    m[8] = z2;
    for (let k = 0; k < 3; k++) m[9 + k] = p[k]!;
    put(pane.matrix, 0, m);
    crept += speed * dt * 0.02;
    pane.look[PaneLook.wet] = Math.min(1, wet);
    pane.look[PaneLook.speed] = speed;
    pane.look[PaneLook.crept] = crept;
  };
}
