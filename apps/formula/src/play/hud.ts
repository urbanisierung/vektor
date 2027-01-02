/** The television picture's display: tower, clocks, sectors, the car's dials, the map and race control. */
import {
  ageOf,
  Car,
  CAR_STRIDE,
  compoundOf,
  Course,
  Flag,
  gearOf,
  has,
  lapOf,
  Own,
  OWN_AT,
  Phase,
  Pit,
  pitOf,
  placeOf,
  Session,
  Status,
  warningsOf,
  Word,
} from "@vektor/formula-wasm";
import { planOf } from "@vektor/racing";
import { COMPOUNDS as TYRES, TEAMS as LIVERIES } from "../cars/teams";
import { DRIVERS, TEAMS, teamOf } from "../names";
import { tap } from "./input";
import type { Stage } from "../part";
import { clock } from "./clock";
import "./hud.css";
import type { Settings } from "./types";

/** The liveries' main colours, and a set in the same order that tells apart without red and green. */
const BLIND = "#cc79a7 #0050a0 #d55e00 #00a087 #e69f00 #ffffff #4b4b4b #66ccff #f0e442 #000000";
const PLAIN = LIVERIES.map((team) => team.colors[0]);
const SAFE = BLIND.split(" ");

/** `lap`: seconds of a whole one. */
export const gapText = (seconds: number, lap: number): string =>
  seconds >= lap ? `+${Math.floor(seconds / lap)} LAP` : `+${Math.max(0, seconds).toFixed(1)}`;

/** Beside a car in the tower, out of `Word.status`. */
export function markerOf(status: number): "" | "PIT" | "OUT" {
  if (has(status, Status.out)) return "OUT";
  return pitOf(status) >= Pit.in ? "PIT" : "";
}

/** In the order of `Compound`. Our own scheme: letter, shape and colour all differ. */
export const COMPOUNDS = [
  { name: "Soft", letter: "S", shape: "triangle", colour: TYRES[0]!.color, ideal: 95 },
  { name: "Medium", letter: "M", shape: "circle", colour: TYRES[1]!.color, ideal: 100 },
  { name: "Hard", letter: "H", shape: "square", colour: TYRES[2]!.color, ideal: 105 },
  { name: "Inter", letter: "I", shape: "hexagon", colour: TYRES[3]!.color, ideal: 80 },
  { name: "Rain", letter: "W", shape: "diamond", colour: TYRES[4]!.color, ideal: 70 },
] as const;

/** Of a tyre at `heat` degrees; `ideal` is of crates/formula/src/tyres.rs. */
export function heatState(heat: number, compound: number): "cold" | "good" | "hot" {
  const off = heat - COMPOUNDS[compound]!.ideal;
  return off < -20 ? "cold" : off > 20 ? "hot" : "good";
}

/** The places (from 0) that the tower shows in `rows` lines: all, or the first three and those around `own`. */
export function towerRows(count: number, own: number, rows: number, out: number[]): number[] {
  const n = Math.min(count, rows);
  const from = Math.max(3, Math.min(own - Math.floor((n - 3) / 2), count - (n - 3)));
  out.length = n;
  for (let i = 0; i < n; i++) out[i] = i < 3 ? i : from + i - 3;
  return out;
}

export type Mark = "none" | "purple" | "green" | "yellow";
/** `best`: the player's own of this sector; `fastest`: of all cars, the player too. 0 where none. */
export function markOf(time: number, best: number, fastest: number): Mark {
  if (!(time > 0)) return "none";
  // A lap off the road does not move `best`: slower or faster than it, it does not count.
  if (!(best > 0) || Math.abs(time - best) > 0.001) return "yellow";
  return fastest > 0 && time > fastest + 0.001 ? "green" : "purple";
}

/** The difference to the ghost where there is one (0: none), else the estimate from the sectors. */
export const deltaOf = (ghost: number, estimate: number): number => ghost || estimate;

/** The marshal post whose flags hold at `s`. */
export function postAt(posts: readonly number[], s: number): number {
  let past = 0;
  while (past < posts.length && posts[past]! <= s) past++;
  return (past + posts.length - 1) % posts.length;
}

/** Yellow flags of `Word.yellow` at the car's post or the next one: 0 none, 1, 2 double. */
export function flagAt(yellow: number, posts: readonly number[], s: number): number {
  const here = postAt(posts, s);
  const bits = (1 << here) | (1 << ((here + 1) % posts.length));
  return (yellow >>> 16) & bits ? 2 : yellow & bits ? 1 : 0;
}

/** Against the best lap, at every sector's end and at the line. NaN until there is a lap to compare with. */
export function createDelta() {
  const reference = new Float64Array(3);
  const seen = new Float64Array(3);
  let ready = false;
  let known = 0;
  let delta = Number.NaN;
  return {
    update(sectors: ArrayLike<number>, best: number): number {
      const changed = seen[0] !== sectors[0] || seen[1] !== sectors[1] || seen[2] !== sectors[2];
      if (changed) {
        let sum = 0;
        let ref = 0;
        for (let k = 0; k < 3; k++) {
          seen[k] = sectors[k]!;
          if (!(sectors[k]! > 0)) continue;
          sum += sectors[k]!;
          ref += reference[k]!;
        }
        if (ready && sum > 0) delta = sum - ref;
      }
      if (best > 0 && best !== known && seen[2]! > 0) {
        known = best;
        ready = true;
        reference.set(seen);
      }
      return delta;
    },
    reset(): void {
      reference.fill(0);
      seen.fill(0);
      ready = false;
      known = 0;
      delta = Number.NaN;
    },
  };
}

export const REV_LIGHTS = 12;
/** Lights on, from just above the shift down to the shift up (`sheet.rs` in crates/racing). */
export const revs = (rpm: number): number =>
  Math.max(0, Math.min(REV_LIGHTS, Math.floor(((rpm - 9400) / 2400) * REV_LIGHTS)));

export interface Heard {
  /** Place from 1 after the flag, else 0. */
  finished: number;
  /** The player's race is over before the flag. */
  out: boolean;
  qualify: boolean;
  wrong: boolean;
  cut: boolean;
  /** See `flagAt`. */
  yellow: number;
  green: boolean;
  blue: boolean;
  /** Seconds. */
  penalty: number;
  warnings: number;
  /** A tyre has no air; where a bent arm pulls, -1..1. */
  flat: boolean;
  bent: number;
  /** What is left of the floor. */
  under: number;
  /** Laps that the fuel lacks to the flag; 0: it lasts. */
  dry: number;
  /** A piece of the front wing is missing. */
  broken: boolean;
  lastLap: boolean;
  chequered: boolean;
  /** `Pit`. */
  pit: number;
  wet: number;
  wear: number;
  aero: number;
}

const PIT_SAYS = [
  "",
  "Box at the end of this lap",
  "Pit lane: speed limit",
  "In the box",
  "Leaving the pits",
];

/** Race control: one line at a time, the urgent first. News go after a few seconds. */
export function createMessages() {
  let cut = false;
  let wet = false;
  let green = false;
  let lastLap = false;
  let cutUntil = 0;
  let wetUntil = 0;
  let greenUntil = 0;
  let lastUntil = 0;
  let pitUntil = 0;
  let penaltyUntil = 0;
  let warningUntil = 0;
  let pit: number = Pit.none;
  let penalty = 0;
  let warnings = 0;
  let penaltySays = "";
  let warningSays = "";
  let place = 0;
  let flag = "";
  return {
    next(heard: Heard, time: number): string {
      if (heard.cut && !cut) cutUntil = time + 5;
      if (heard.wet > 0.1 && !wet) wetUntil = time + 6;
      if (heard.green && !green) greenUntil = time + 4;
      if (heard.lastLap && !lastLap) lastUntil = time + 6;
      if (heard.pit !== pit) pitUntil = time + 5;
      if (heard.penalty > penalty) {
        penaltyUntil = time + 6;
        penaltySays = `Penalty: ${Math.round(heard.penalty)} s`;
      }
      if (heard.warnings > warnings) {
        warningUntil = time + 5;
        warningSays = `Warning ${heard.warnings}: track limits`;
      }
      cut = heard.cut;
      wet = heard.wet > 0.1;
      green = heard.green;
      lastLap = heard.lastLap;
      pit = heard.pit;
      penalty = heard.penalty;
      warnings = heard.warnings;

      if (heard.finished) {
        if (heard.finished !== place) {
          place = heard.finished;
          flag = heard.out
            ? "Out of the race"
            : `Chequered flag: you ${heard.qualify ? "qualify" : "finish"} P${place}`;
        }
        return flag;
      }
      if (heard.wrong) return "Wrong way";
      if (heard.yellow) {
        return heard.yellow > 1 ? "Double yellow flag: slow down" : "Yellow flag ahead";
      }
      if (time < penaltyUntil) return penaltySays;
      if (time < warningUntil) return warningSays;
      if (time < cutUntil) return "Track limits: this lap does not count";
      if (heard.blue) return "Blue flag: let the faster car by";
      if (heard.chequered) return "Chequered flag is out";
      if (time < lastUntil) return "Last lap";
      // In the lane and at the box it stays; the call and the way out are news.
      if (pit && (time < pitUntil || pit === Pit.in || pit === Pit.standing)) return PIT_SAYS[pit]!;
      if (time < greenUntil) return "Green flag";
      if (time < wetUntil) return "Rain: the track is wet";
      if (heard.flat) return "Puncture: box for new tyres";
      if (heard.bent)
        return `Suspension bent: it pulls to the ${heard.bent > 0 ? "right" : "left"}`;
      if (heard.dry) return `Fuel is ${heard.dry.toFixed(1)} laps short: lift early`;
      if (heard.broken) return "Front wing broken: box for a new one";
      if (heard.aero < 0.95) return "Front wing damaged";
      if (heard.under < 0.9) return "Floor damaged: less grip in fast bends";
      return heard.wear > 0.7 ? "Tyres are going off" : "";
    },
    reset(): void {
      cut = wet = green = lastLap = false;
      cutUntil = wetUntil = greenUntil = lastUntil = pitUntil = penaltyUntil = warningUntil = 0;
      pit = Pit.none;
      penalty = warnings = place = 0;
    },
  };
}

/** The nodes at which the bends of a closed road have their middle, in the order driven. */
export function bendsOf(nodes: readonly { pos: readonly [number, number, number] }[]): number[] {
  const n = nodes.length;
  const heading = new Float64Array(n);
  const step = new Float64Array(n);
  let length = 0;
  for (let i = 0; i < n; i++) {
    const a = nodes[i]!.pos;
    const b = nodes[(i + 1) % n]!.pos;
    heading[i] = Math.atan2(b[2] - a[2], b[0] - a[0]);
    step[i] = Math.hypot(b[0] - a[0], b[2] - a[2]);
    length += step[i]!;
  }
  // Nodes within 40 m to either side.
  const half = Math.max(1, Math.round((40 * n) / length));
  const turn = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = -half; k < half; k++) {
      const j = (i + k + n) % n;
      let d = heading[j]! - heading[(j + n - 1) % n]!;
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      turn[i] = turn[i]! + d;
    }
  }
  const sharp = (i: number): number => (Math.abs(turn[i]!) > 0.45 ? Math.sign(turn[i]!) : 0);
  let start = 0;
  while (start < n && sharp(start)) start++;
  const bends: number[] = [];
  let top = 0;
  let first = 0;
  let last = 0;
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    const size = Math.abs(turn[i]!);
    if (sharp(i)) {
      if (size > top + 1e-6) {
        top = size;
        first = last = k;
      } else if (size > top - 1e-6) last = k;
    }
    if (top && sharp(i) !== sharp((i + 1) % n)) {
      bends.push((start + Math.round((first + last) / 2)) % n);
      top = 0;
    }
  }
  return bends.toSorted((a, b) => a - b);
}

/** Writes a node's text only when it changes. */
const writer = (node: Element): ((text: string) => void) => {
  let shown = "";
  return (text) => {
    if (text !== shown) node.textContent = shown = text;
  };
};

function dressBadge(node: HTMLElement, compound: number): void {
  const kind = COMPOUNDS[compound]!;
  node.dataset["shape"] = kind.shape;
  node.style.backgroundColor = kind.colour;
  node.textContent = kind.letter;
}

const TEMPLATE = `
<div class="tower"><header><b data-place></b><span data-laps></span><small data-column></small></header><ol></ol></div>
<div class="timing">
<div class="now"><output data-lap></output></div>
<div class="delta"><i></i><span data-delta></span></div>
<div class="sectors">${[1, 2, 3].map((k) => `<div data-mark="none"><i></i><b>S${k}</b><span data-s${k}></span></div>`).join("")}</div>
<div class="laps"><span>Last <b data-last></b></span><span>Best <b data-best></b></span></div>
</div>
<div class="lights">${"<i></i>".repeat(5)}</div>
<div class="message" role="status"><span data-message></span></div>
<div class="map"><svg viewBox="0 0 200 200"><path class="road"/><path class="ends"/><g class="bends"></g><g class="dots"></g></svg></div>
<div class="dash">
<div class="revs">${"<i></i>".repeat(REV_LIGHTS)}</div>
<div class="main"><b data-speed></b><small>km/h</small><b data-gear></b></div>
<div class="battery"><small>Battery</small><i><b></b></i><span data-flow></span></div>
<div class="boost"><small>Extra</small><i><b></b></i><span data-boost></span></div>
<div class="rubber">
<div class="set"><u data-compound></u><span data-set></span><span data-age></span></div>
<div class="heat">${'<span data-state="good"></span>'.repeat(4)}</div>
</div>
<div class="car" hidden>
<div class="four">${["Front left", "Front right", "Rear left", "Rear right"].map((name) => `<div title="${name}"><b></b><span></span><i><b></b></i><em></em></div>`).join("")}</div>
<div class="balance"><button type="button" data-brakes="-1" aria-label="More brake at the rear">\u2212</button><span>Front brakes <b data-balance></b></span><button type="button" data-brakes="1" aria-label="More brake at the front">+</button></div>
<div class="fuel"><small>Fuel</small><span data-fuel></span></div>
</div>
<div class="tyres"><small>Tyres</small><i><b></b></i><span data-tyres></span></div>
<div class="sky"><span data-rain></span><div class="forecast">${[2, 4, 6, 8, 10, 12].map((m) => `<i><b></b><small>${m}</small></i>`).join("")}</div></div>
<div class="chips"><span class="wing" data-wing></span><span class="damage" data-damage></span></div>
</div>`;

/** Laps that the fuel lacks to the flag, in tenths; 0: enough, or nobody knows what a lap takes. */
export const shortBy = (fuel: number, lap: number, toGo: number): number =>
  lap > 0.05 ? Math.max(0, Math.ceil((toGo - fuel / lap) * 10) / 10) : 0;

/** The tread of one tyre beside its core: a glance that says which bend was too much for it. */
export const tyreSays = (air: number, flat: number, dirt: number): string =>
  air < 0.3 ? "No air" : flat > 0.1 ? "Flat spot" : dirt > 0.4 ? "Dirty" : "";

const svg = (tag: string): SVGElement =>
  document.createElementNS("http://www.w3.org/2000/svg", tag);

export function createHud(
  stage: Stage,
  root: HTMLElement,
  press: { page(): void; brakes(by: number): void } = { page() {}, brakes() {} },
): { update(dt: number, settings: Settings): void; show(on: boolean): void } {
  const { sim, road, still } = stage;
  const box = document.createElement("div");
  box.className = "tv";
  box.innerHTML = TEMPLATE;
  if (!still || stage.params.has("hud")) root.append(box);
  const find = <E extends Element = HTMLElement>(selector: string): E =>
    box.querySelector<E>(selector)!;

  const put = (name: string): ((text: string) => void) => writer(find(`[data-${name}]`));
  /** A number written only when it changes, so nothing is built for nothing. */
  const number = (name: string, format: (v: number) => string): ((v: number) => void) => {
    const write = put(name);
    let had = Number.NaN;
    return (v) => {
      if (v === had) return;
      had = v;
      write(format(v));
    };
  };

  const lapClock = number("lap", (ms) => clock(ms / 1000));
  const last = number("last", clock);
  const best = number("best", clock);
  const speed = number("speed", String);
  const gear = number("gear", (g) => (g < 0 ? "R" : g === 0 ? "N" : String(g)));
  const deltaText = number("delta", (cs) => `${cs > 0 ? "+" : ""}${(cs / 100).toFixed(2)}`);
  const tyres = number("tyres", (v) => `${v}%`);
  const rain = number("rain", (v) => `Rain ${v % 1000}% · road ${Math.floor(v / 1000)}% wet`);
  const age = number("age", (v) => `${v} ${v === 1 ? "lap" : "laps"} old`);
  const boostText = number("boost", (v) => `${v}%`);
  const times = [1, 2, 3].map((k) => number(`s${k}`, (v) => (v > 0 ? v.toFixed(3) : "--.---")));
  const column = put("column");
  const set = put("set");
  const badge = find("[data-compound]");
  const heats = [...box.querySelectorAll<HTMLElement>(".heat span")].map((node) => {
    const write = writer(node);
    let had = Number.NaN;
    return (degrees: number, compound: number): void => {
      const state = heatState(degrees, compound);
      if (node.dataset["state"] !== state) node.dataset["state"] = state;
      if (degrees === had) return;
      had = degrees;
      write(`${degrees}°`);
    };
  });
  const details = find(".car");
  const four = [...box.querySelectorAll<HTMLElement>(".four > div")].map((node) => {
    const [skin, core, wear, says] = [...node.children] as HTMLElement[];
    const [writeSkin, writeCore, say] = [writer(skin!), writer(core!), writer(says!)];
    const bar = wear!.firstElementChild as HTMLElement;
    let had = -1;
    return (o: number, w: number, compound: number): void => {
      const { floats } = sim;
      const degrees = Math.round(floats[o + Car.skin + w]!);
      const inside = Math.round(floats[o + Car.heat + w]!);
      const worn = Math.round(floats[o + Car.worn + w]! * 100);
      say(tyreSays(floats[o + Car.air + w]!, floats[o + Car.flat + w]!, floats[o + Car.dirt + w]!));
      const now = (degrees + 300) * 1e6 + (inside + 300) * 1e3 + worn;
      if (now === had) return;
      had = now;
      const state = heatState(degrees, compound);
      if (node.dataset["state"] !== state) node.dataset["state"] = state;
      writeSkin(`${degrees}°`);
      writeCore(`core ${inside}°`);
      bar.style.transform = `scaleX(${1 - worn / 100})`;
    };
  });
  const balance = number("balance", (v) => `${(v / 10).toFixed(1)} %`);
  const fuel = number("fuel", (v) => {
    const toGo = (v % 1000) / 10;
    return `${Math.floor(v / 1000) / 10} kg${toGo < 99 ? `, ${toGo.toFixed(1)} laps` : ""}`;
  });
  const dash = find(".dash");
  tap(dash, (e) => {
    const by = (e.target as HTMLElement).closest<HTMLElement>("[data-brakes]");
    if (by) press.brakes(Number(by.dataset["brakes"]));
    else press.page();
  });
  const boostRow = find(".boost");
  const boostBar = find(".boost b");
  const skyBox = find(".sky");
  const forecast = [...box.querySelectorAll<HTMLElement>(".forecast b")];
  const place = put("place");
  const laps = put("laps");
  const flow = put("flow");
  const wing = put("wing");
  const damage = put("damage");
  const message = put("message");

  const sectors = [...box.querySelectorAll<HTMLElement>(".sectors > div")];
  const lights = [...box.querySelectorAll<HTMLElement>(".lights i")];
  const revLights = [...box.querySelectorAll<HTMLElement>(".revs i")];
  const lightBox = find(".lights");
  const deltaBar = find<HTMLElement>(".delta i");
  const deltaBox = find(".delta");
  const store = find<HTMLElement>(".battery b");
  const tread = find<HTMLElement>(".tyres b");
  const messageBox = find(".message");
  const wingChip = find(".wing");
  const tower = find(".tower ol");

  const rows = Array.from({ length: DRIVERS.length }, () => {
    const li = document.createElement("li");
    li.innerHTML = "<b></b><i></i><span></span><u></u><s></s><em></em><output></output>";
    tower.append(li);
    const [at, bar, code, tyre, fastest, penalty, gap] = [...li.children] as HTMLElement[];
    const seconds = writer(penalty!);
    let had = 0;
    return {
      li,
      bar: bar!,
      tyre: tyre!,
      fastest: fastest!,
      at: writer(at!),
      code: writer(code!),
      gap: writer(gap!),
      penalty(v: number): void {
        if (v === had) return;
        had = v;
        seconds(v > 0 ? `+${v}s` : "");
      },
      team: -1,
      compound: -1,
      own: false,
    };
  });

  // The map, with numbers of our own at the bends.
  const plan = planOf(road.nodes, true, 200, 18);
  find<SVGPathElement>(".road").setAttribute("d", plan.path);
  const at: [number, number] = [0, 0];
  const inner: [number, number] = [0, 0];
  const n = road.nodes.length;
  bendsOf(road.nodes).forEach((node, k) => {
    const here = road.nodes[node]!.pos;
    const a = road.nodes[(node + n - 8) % n]!.pos;
    const b = road.nodes[(node + 8) % n]!.pos;
    plan.place(here[0], here[2], at);
    plan.place((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, inner);
    const [dx, dy] = [at[0] - inner[0], at[1] - inner[1]];
    const far = 13 / (Math.hypot(dx, dy) || 1);
    const label = svg("text");
    label.setAttribute("x", (at[0] + dx * far).toFixed(1));
    label.setAttribute("y", (at[1] + dy * far + 4).toFixed(1));
    label.textContent = String(k + 1);
    find(".bends").append(label);
  });
  const dots = rows.map(() => svg("circle"));
  // The leader on top.
  find(".dots").append(...dots.toReversed());

  // Where the sectors end, as strokes across the road.
  const { sectors: ends, posts, lap: lapSeconds } = road.facts;
  find<SVGPathElement>(".ends").setAttribute(
    "d",
    [0, ...ends]
      .map((s) => {
        const node = Math.round((s / road.length) * n) % n;
        const a = road.nodes[(node + n - 2) % n]!.pos;
        const b = road.nodes[(node + 2) % n]!.pos;
        plan.place(road.nodes[node]!.pos[0], road.nodes[node]!.pos[2], at);
        plan.place(a[0], a[2], inner);
        const [x, y] = [inner[0], inner[1]];
        plan.place(b[0], b[2], inner);
        const long = Math.hypot(inner[0] - x, inner[1] - y) || 1;
        const [dx, dy] = [(-(inner[1] - y) * 6) / long, ((inner[0] - x) * 6) / long];
        return `M${(at[0] - dx).toFixed(1)} ${(at[1] - dy).toFixed(1)}L${(at[0] + dx).toFixed(1)} ${(at[1] + dy).toFixed(1)}`;
      })
      .join(""),
  );

  const delta = createDelta();
  const messages = createMessages();
  const own: [number, number, number] = [0, 0, 0];
  const heard: Heard = {
    finished: 0,
    out: false,
    qualify: false,
    wrong: false,
    cut: false,
    yellow: 0,
    green: false,
    blue: false,
    penalty: 0,
    warnings: 0,
    broken: false,
    lastLap: false,
    chequered: false,
    flat: false,
    bent: 0,
    under: 1,
    dry: 0,
    pit: Pit.none,
    wet: 0,
    wear: 0,
    aero: 1,
  };
  const shown: number[] = [];
  let detailed: boolean | null = null;
  let beat = 1;
  let slow = 1;
  let before = 0;
  let revving = -1;
  let mounted = -1;
  let reduced: boolean | null = null;
  let blind: boolean | null = null;
  let size = 0;

  const dress = (settings: Settings): void => {
    if (settings.text !== size) {
      size = settings.text;
      box.style.setProperty("--k", String(size));
    }
    if (settings.details !== detailed) {
      detailed = settings.details;
      details.hidden = !detailed;
      box.classList.toggle("detailed", detailed);
    }
    if (settings.reduced === reduced && settings.colourBlind === blind) return;
    reduced = settings.reduced;
    blind = settings.colourBlind;
    box.classList.toggle("reduced", reduced);
    box.classList.toggle("blind", blind);
    for (const row of rows) row.team = -1;
    slow = beat = 1;
  };

  const towerAt = (settings: Settings, count: number, me: number, phase: number): void => {
    const { floats, words } = sim;
    const qualify = words[Word.session] === Session.qualify;
    const quickest = floats[OWN_AT + Own.fastest]! > 0 ? words[Word.fastest]! : -1;
    column(phase === Phase.trial ? "" : qualify ? "Best" : "Interval");
    // Short and narrow screens have room for a few lines only.
    const small = innerHeight < 620 || innerWidth < 700;
    towerRows(count, placeOf(words[Word.cars + me]!), small ? 7 : rows.length, shown);
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r]!;
      const p = shown[r];
      row.li.hidden = p === undefined || phase === Phase.trial;
      if (p === undefined || phase === Phase.trial) continue;
      const car = words[Word.order + p]!;
      const o = car * CAR_STRIDE;
      const team = teamOf(car, me, settings.team);
      if (team !== row.team) {
        row.team = team;
        row.bar.style.backgroundColor = (settings.colourBlind ? SAFE : PLAIN)[team]!;
        row.bar.classList.toggle("striped", settings.colourBlind && team % 2 === 1);
      }
      if ((car === me) !== row.own) {
        row.own = car === me;
        row.li.classList.toggle("own", row.own);
      }
      row.at(String(p + 1));
      const code = DRIVERS[car]!.code;
      // Without colours to go by, the team is written as well.
      row.code(settings.colourBlind ? `${code} ${TEAMS[team]!.short}` : code);
      const status = words[Word.status + car]!;
      const compound = compoundOf(status);
      if (compound !== row.compound) {
        row.compound = compound;
        dressBadge(row.tyre, compound);
      }
      row.fastest.classList.toggle("on", car === quickest);
      row.penalty(floats[o + Car.penalty]!);
      const marker = markerOf(status);
      const time = floats[o + Car.best]!;
      if (marker) row.gap(marker);
      else if (qualify) {
        if (!(time > 0)) row.gap("No time");
        else row.gap(p === 0 ? clock(time) : gapText(floats[o + Car.gap]!, Infinity));
      } else if (phase === Phase.lights) row.gap("");
      else if (p === 0) row.gap("Leader");
      else row.gap(gapText(floats[o + Car.interval]!, lapSeconds));
    }
  };

  return {
    show(on) {
      box.hidden = !on;
    },
    update(dt, settings) {
      const { floats, words } = sim;
      dress(settings);
      const phase = words[Word.phase]!;
      const time = floats[OWN_AT + Own.time]!;
      // Time went back: a new race.
      if (time < before) {
        delta.reset();
        messages.reset();
      }
      before = time;
      const me = words[Word.own]!;
      const count = words[Word.count]!;
      lapClock(Math.round(floats[OWN_AT + Own.lap]! * 1000));
      const o = me * CAR_STRIDE;
      const lit = revs(floats[o + Car.rpm]!);
      if (lit !== revving) {
        revving = lit;
        for (let i = 0; i < revLights.length; i++) revLights[i]!.classList.toggle("on", i < lit);
      }

      // Everything else changes ten times a second.
      beat += dt;
      slow += dt;
      if (beat < 0.1 && !still) return;
      beat = 0;
      const word = words[Word.cars + me]!;
      speed(Math.max(0, Math.round(floats[o + Car.speed]! * 3.6)));
      gear(gearOf(word));
      const trial = phase === Phase.trial;
      const qualify = words[Word.session] === Session.qualify;
      place(trial ? "Time trial" : qualify ? "Qualifying" : `P${placeOf(word) + 1}`);
      const total = words[Word.laps]!;
      laps(
        trial
          ? ""
          : qualify
            ? "One lap"
            : `Lap ${Math.min(Math.max(1, lapOf(word)), total)}/${total}`,
      );
      last(floats[OWN_AT + Own.last]!);
      best(floats[OWN_AT + Own.best]!);

      for (let k = 0; k < 3; k++) {
        own[k] = floats[OWN_AT + Own.sectors + k]!;
        times[k]!(own[k]!);
        const mark = markOf(
          own[k]!,
          floats[OWN_AT + Own.bestSectors + k]!,
          floats[OWN_AT + Own.fastestSectors + k]!,
        );
        if (sectors[k]!.dataset["mark"] !== mark) sectors[k]!.dataset["mark"] = mark;
      }
      const d = deltaOf(stage.view.delta, delta.update(own, floats[OWN_AT + Own.best]!));
      deltaBox.classList.toggle("empty", Number.isNaN(d));
      if (!Number.isNaN(d)) {
        deltaText(Math.round(d * 100));
        const share = Math.max(-1, Math.min(1, d / 1.5));
        deltaBox.classList.toggle("slower", d > 0);
        deltaBar.style.transform = `scaleX(${share})`;
      }

      const push = floats[o + Car.flow]!;
      store.style.transform = `scaleX(${floats[o + Car.store]!})`;
      flow(push > 0.05 ? "Deploy" : push < -0.05 ? "Charge" : "");
      const wear = floats[o + Car.wear]!;
      tread.style.transform = `scaleX(${1 - wear})`;
      tyres(Math.round((1 - wear) * 100));
      const open = floats[o + Car.wings]! > 0.5;
      wing(open ? "Wing open" : "Wing shut");
      wingChip.classList.toggle("open", open);
      const status = words[Word.status + me]!;
      const compound = compoundOf(status);
      if (compound !== mounted) {
        mounted = compound;
        dressBadge(badge, compound);
        set(COMPOUNDS[compound]!.name);
      }
      age(ageOf(status));
      for (let w = 0; w < 4; w++) heats[w]!(Math.round(floats[o + Car.heat + w]!), compound);
      const tank = floats[o + Car.fuel]!;
      const perLap = floats[OWN_AT + Own.fuelLap]!;
      if (settings.details) {
        for (let w = 0; w < 4; w++) four[w]!(o, w, compound);
        balance(Math.round(floats[OWN_AT + Own.frontBrakes]! * 1000));
        // Two numbers in one, as below.
        const lasts = perLap > 0.05 ? Math.min(999, Math.floor((tank / perLap) * 10)) : 999;
        fuel(Math.round(tank * 10) * 1000 + lasts);
      }
      const boost = floats[o + Car.boost]!;
      boostRow.hidden = !has(status, Status.boost);
      boostBar.style.transform = `scaleX(${boost})`;
      boostText(Math.round(boost * 100));

      const wet = floats[OWN_AT + Own.wet]!;
      const falling = floats[OWN_AT + Own.rain]!;
      let coming = Math.max(wet, falling);
      for (let k = 0; k < forecast.length; k++) {
        const share = floats[OWN_AT + Own.forecast + k]!;
        coming = Math.max(coming, share);
        forecast[k]!.style.transform = `scaleY(${share})`;
      }
      skyBox.hidden = coming < 0.02;
      // Two numbers in one, so that one comparison sees either change.
      rain(Math.round(wet * 100) * 1000 + Math.round(falling * 100));
      const aero = floats[o + Car.aero]!;
      const broken = has(status, Status.broken);
      const flat = has(status, Status.puncture);
      const bent = has(status, Status.bent) ? floats[o + Car.bent]! : 0;
      const under = floats[o + Car.under]!;
      damage(
        flat
          ? "Puncture"
          : bent
            ? "Bent"
            : broken
              ? "Wing broken"
              : aero < 0.95 || under < 0.9
                ? "Damage"
                : "",
      );

      const flags = words[Word.flags]!;
      const course = words[Word.course]!;
      const s = floats[o + Car.s]!;
      heard.finished = phase === Phase.finished ? placeOf(word) + 1 : 0;
      heard.out = has(status, Status.out);
      heard.qualify = qualify;
      heard.wrong = !!(flags & Flag.wrong);
      heard.cut = !!(flags & Flag.cut);
      heard.yellow = flagAt(words[Word.yellow]!, posts, s);
      heard.green = !!((words[Word.green]! >>> postAt(posts, s)) & 1);
      heard.blue = has(status, Status.blue);
      heard.penalty = floats[o + Car.penalty]!;
      heard.warnings = warningsOf(status);
      heard.broken = broken;
      heard.flat = flat;
      heard.bent = bent;
      heard.under = under;
      heard.dry =
        settings.strict && phase === Phase.race && lapOf(word) > 0
          ? shortBy(tank, perLap, total - lapOf(word) + 1 - floats[o + Car.s]! / road.length)
          : 0;
      heard.lastLap = !!(course & Course.lastLap);
      heard.chequered = !!(course & Course.chequered);
      heard.pit = pitOf(status);
      heard.wet = wet;
      heard.wear = wear;
      heard.aero = aero;
      const said = messages.next(heard, time);
      message(said);
      messageBox.classList.toggle("on", said !== "");

      const on = words[Word.lights]!;
      for (let i = 0; i < lights.length; i++) lights[i]!.classList.toggle("on", i < on);
      lightBox.hidden = phase !== Phase.lights;

      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i]!;
        const there = i < count && !has(words[Word.status + i]!, Status.gone);
        dot.style.display = there ? "" : "none";
        if (!there) continue;
        plan.place(floats[i * CAR_STRIDE]!, floats[i * CAR_STRIDE + 2]!, at);
        dot.setAttribute("cx", at[0].toFixed(1));
        dot.setAttribute("cy", at[1].toFixed(1));
        dot.setAttribute("r", i === me ? "6.5" : "4");
        dot.classList.toggle("own", i === me);
        dot.style.fill = (settings.colourBlind ? SAFE : PLAIN)[teamOf(i, me, settings.team)]!;
      }

      if (slow < 0.5 && !still) return;
      slow = 0;
      towerAt(settings, count, me, phase);
    },
  };
}
