/** The television picture's display: tower, clocks, sectors, the car's dials, the map and race control. */
import {
  Car,
  CAR_STRIDE,
  Flag,
  gearOf,
  lapOf,
  Own,
  OWN_AT,
  Phase,
  placeOf,
  Word,
} from "@vektor/formula-wasm";
import { planOf } from "@vektor/racing";
import { DRIVERS, TEAMS, teamOf } from "../names";
import type { Stage } from "../part";
import { clock } from "./clock";
import "./hud.css";
import type { Settings } from "./types";

/** Metres from the start line where sectors 1 and 2 end: `FACTS` in crates/formula/src/track.rs, by folder. */
const SECTORS: Record<string, readonly [number, number]> = { spielberg: [1160, 2900] };

/** violet, navy, red, teal, orange, white, dark green, light blue, yellow, black. */
const COLOURS = "#8b5cf6 #27408f #e0362c #14b8a6 #ff8a1f #f2f4f7 #1f6b3a #7cc8ff #ffd21f #14161a";
/** Told apart by lightness and blue against yellow; every second one is striped as well. */
const BLIND = "#cc79a7 #0050a0 #d55e00 #00a087 #e69f00 #ffffff #4b4b4b #66ccff #f0e442 #000000";
const PLAIN = COLOURS.split(" ");
const SAFE = BLIND.split(" ");

/** Metres driven since the start line; `lap` from 1, 0 before the line. */
export const travelled = (s: number, lap: number, length: number): number => (lap - 1) * length + s;

export function gapText(metres: number, speed: number, length: number): string {
  if (metres >= length) return `+${Math.floor(metres / length)} LAP`;
  return `+${(Math.max(0, metres) / Math.max(speed, 15)).toFixed(1)}`;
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
/** `best`: the player's own of this sector; `others`: the fastest of anyone else, 0 where none. */
export function markOf(time: number, best: number, others: number): Mark {
  if (!(time > 0)) return "none";
  if (best > 0 && time > best + 0.001) return "yellow";
  // A lap off the road does not move `best`: faster than it, and still not one that counts.
  if (time < best - 0.001) return "yellow";
  return others > 0 && time > others + 0.02 ? "green" : "purple";
}

/** Times the sectors of the other cars from where they are: the sim tells only the player's. */
export function createSectorTimer(marks: readonly [number, number], length: number, cars = 20) {
  const best = new Float32Array(3);
  const was = new Float32Array(cars).fill(-1);
  const then = new Float64Array(cars);
  const since = new Float64Array(cars).fill(-1);
  return {
    best,
    see(car: number, s: number, now: number): void {
      const before = was[car]!;
      const last = then[car]!;
      was[car] = s;
      then[car] = now;
      if (before < 0) return;
      for (let k = 0; k < 3; k++) {
        const at = k < 2 ? marks[k]! : 0;
        const crossed =
          k < 2 ? before < at && s >= at && s - before < 100 : before > length - 100 && s < 100;
        if (!crossed) continue;
        const moved = k < 2 ? s - before : s + length - before;
        const t = now - (moved > 0 ? (s - at) / moved : 0) * (now - last);
        const time = t - since[car]!;
        if (since[car]! >= 0 && (best[k] === 0 || time < best[k]!)) best[k] = time;
        since[car] = t;
      }
    },
    reset(): void {
      best.fill(0);
      was.fill(-1);
      since.fill(-1);
    },
  };
}

/** Against the best lap, at every sector's end and at the line. NaN until there is a lap to compare with. */
export function createDelta() {
  const reference = new Float64Array(3);
  const seen = new Float64Array(3);
  let has = false;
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
        if (has && sum > 0) delta = sum - ref;
      }
      if (best > 0 && best !== known && seen[2]! > 0) {
        known = best;
        has = true;
        reference.set(seen);
      }
      return delta;
    },
    reset(): void {
      reference.fill(0);
      seen.fill(0);
      has = false;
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
  wrong: boolean;
  cut: boolean;
  wet: number;
  wear: number;
  aero: number;
}

/** Race control: one line at a time, the urgent first. News go after a few seconds. */
export function createMessages() {
  let cut = false;
  let wet = false;
  let cutUntil = 0;
  let wetUntil = 0;
  let place = 0;
  let flag = "";
  return {
    next(heard: Heard, time: number): string {
      if (heard.cut && !cut) cutUntil = time + 5;
      if (heard.wet > 0.1 && !wet) wetUntil = time + 6;
      cut = heard.cut;
      wet = heard.wet > 0.1;
      if (heard.finished) {
        if (heard.finished !== place) {
          place = heard.finished;
          flag = `Chequered flag: you finish P${place}`;
        }
        return flag;
      }
      if (heard.wrong) return "Wrong way";
      if (time < cutUntil) return "Track limits: this lap does not count";
      if (time < wetUntil) return "Rain: the track is wet";
      if (heard.aero < 0.95) return "Front wing damaged";
      return heard.wear > 0.7 ? "Tyres are going off" : "";
    },
    reset(): void {
      cut = wet = false;
      cutUntil = wetUntil = 0;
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

const TEMPLATE = `
<div class="tower"><header><b data-place></b><span data-laps></span></header><ol></ol></div>
<div class="timing">
<div class="now"><output data-lap></output></div>
<div class="delta"><i></i><span data-delta></span></div>
<div class="sectors">${[1, 2, 3].map((k) => `<div data-mark="none"><i></i><b>S${k}</b><span data-s${k}></span></div>`).join("")}</div>
<div class="laps"><span>Last <b data-last></b></span><span>Best <b data-best></b></span></div>
</div>
<div class="lights">${"<i></i>".repeat(5)}</div>
<div class="message" role="status"><span data-message></span></div>
<div class="map"><svg viewBox="0 0 200 200"><path class="road"/><g class="bends"></g><g class="dots"></g></svg></div>
<div class="dash">
<div class="revs">${"<i></i>".repeat(REV_LIGHTS)}</div>
<div class="main"><b data-speed></b><small>km/h</small><b data-gear></b></div>
<div class="battery"><small>Battery</small><i><b></b></i><span data-flow></span></div>
<div class="tyres"><small>Tyres</small><i><b></b></i><span data-tyres></span></div>
<div class="chips"><span class="wing" data-wing></span><span class="rain" data-rain></span><span class="damage" data-damage></span></div>
</div>`;

const svg = (tag: string): SVGElement =>
  document.createElementNS("http://www.w3.org/2000/svg", tag);

export function createHud(
  stage: Stage,
  root: HTMLElement,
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
  const rain = number("rain", (v) => (v > 0 ? `Wet ${v}%` : ""));
  const times = [1, 2, 3].map((k) => number(`s${k}`, (v) => (v > 0 ? v.toFixed(3) : "--.---")));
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
    li.innerHTML = "<b></b><i></i><span></span><output></output>";
    tower.append(li);
    const [at, , code, gap] = [...li.children];
    return {
      li,
      bar: li.children[1] as HTMLElement,
      at: writer(at!),
      code: writer(code!),
      gap: writer(gap!),
      team: -1,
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

  const marks = SECTORS[stage.track];
  const timer = marks && createSectorTimer(marks, road.length);
  const delta = createDelta();
  const messages = createMessages();
  const own: [number, number, number] = [0, 0, 0];
  const heard: Heard = { finished: 0, wrong: false, cut: false, wet: 0, wear: 0, aero: 1 };
  const shown: number[] = [];
  let beat = 1;
  let slow = 1;
  let before = 0;
  let revving = -1;
  let reduced: boolean | null = null;
  let blind: boolean | null = null;
  let size = 0;

  const dress = (settings: Settings): void => {
    if (settings.text !== size) {
      size = settings.text;
      box.style.setProperty("--k", String(size));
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
    const length = road.length;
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
      if (p === 0) {
        row.gap(phase === Phase.lights ? "" : "Leader");
        continue;
      }
      const front = words[Word.order + p - 1]! * CAR_STRIDE;
      const done = floats[o + Car.finish]!;
      if (done > 0 && floats[front + Car.finish]! > 0) {
        row.gap(`+${(done - floats[front + Car.finish]!).toFixed(1)}`);
        continue;
      }
      const ahead = words[Word.order + p - 1]!;
      const metres =
        travelled(floats[front + Car.s]!, lapOf(words[Word.cars + ahead]!), length) -
        travelled(floats[o + Car.s]!, lapOf(words[Word.cars + car]!), length);
      row.gap(phase === Phase.lights ? "" : gapText(metres, floats[o + Car.speed]!, length));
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
        timer?.reset();
        delta.reset();
        messages.reset();
      }
      before = time;
      const me = words[Word.own]!;
      const count = words[Word.count]!;
      if (timer && phase !== Phase.lights) {
        for (let i = 0; i < count; i++) {
          if (i !== me) timer.see(i, floats[i * CAR_STRIDE + Car.s]!, time);
        }
      }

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
      place(trial ? "Time trial" : `P${placeOf(word) + 1}`);
      const total = words[Word.laps]!;
      laps(trial ? "" : `Lap ${Math.min(Math.max(1, lapOf(word)), total)}/${total}`);
      last(floats[OWN_AT + Own.last]!);
      best(floats[OWN_AT + Own.best]!);

      for (let k = 0; k < 3; k++) {
        own[k] = floats[OWN_AT + Own.sectors + k]!;
        times[k]!(own[k]!);
        const mark = markOf(own[k]!, floats[OWN_AT + Own.bestSectors + k]!, timer?.best[k] ?? 0);
        if (sectors[k]!.dataset["mark"] !== mark) sectors[k]!.dataset["mark"] = mark;
      }
      const d = delta.update(own, floats[OWN_AT + Own.best]!);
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
      const wet = floats[OWN_AT + Own.wet]!;
      rain(Math.round(wet * 100));
      const aero = floats[o + Car.aero]!;
      damage(aero < 0.95 ? "Damage" : "");

      const flags = words[Word.flags]!;
      heard.finished = phase === Phase.finished ? placeOf(word) + 1 : 0;
      heard.wrong = !!(flags & Flag.wrong);
      heard.cut = !!(flags & Flag.cut);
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
        dot.style.display = i < count ? "" : "none";
        if (i >= count) continue;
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
