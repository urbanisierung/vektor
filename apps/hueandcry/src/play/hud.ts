/** What lies over the picture: the police's slip, the errand, the small map, the flask, voices, and what people shout. */
import type { Engine } from "@vektor/engine";
import { isPhone } from "@vektor/shell";
import { colour, speed } from "../core/car";
import { clockText } from "../core/day";
import { ME } from "../core/police";
import type { CitySim } from "../core/sim";
import { COATS, HZ, KINDS, PAINTS, STAGE_NAMES } from "../core/tuning";
import type { World } from "../core/world";
import { CHART, SCALE } from "./chart";
import { el } from "./dom";
import { entries, inkOf } from "./entries";
import type { With } from "./hands";
import { write } from "./pen";
import { cap, carName, coatName, hexOf, offer, shelter, type Speaker, VOICES } from "./words";

export interface Hud {
  show(on: boolean): void;
  /** Big, for a moment. */
  shout(text: string, small?: string, seconds?: number): void;
  /** A line of somebody, one after the other. */
  hear(lines: readonly (readonly [Speaker, string])[]): void;
  hush(): void;
  /** Where the arrow points when no errand says so; null nowhere. */
  aim: { x: number; z: number; what: string } | null;
  update(dt: number, by: With): void;
}
const NS = "http://www.w3.org/2000/svg";
const svg = (cls: string, box: string, inside: string): SVGSVGElement => {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("class", cls);
  s.setAttribute("viewBox", box);
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = inside;
  return s;
};
const PHONE = `<path d="M5 9q7-6 14 0l-1.5 3.4-3.6-1V9.6q-1.9-.7-3.8 0v1.8l-3.6 1zM8 13h8l2 7H6z" fill="currentColor"/>`;
const COAT = `<path d="M9 3l3 2 3-2 5 3-1.6 5-2.1-.7V21H7.7V10.300L5.600 11 4 6z" fill="currentColor"/><path d="M12 5v16" stroke="#0004" fill="none"/>`;
const KEY: Readonly<Record<With, string>> = { keys: "E", pad: "X", touch: "Use" };

export function createHud(
  root: HTMLElement,
  engine: Engine,
  sim: CitySim,
  chart: HTMLCanvasElement,
  pause: () => void,
): Hud {
  // prettier-ignore
  const phone = isPhone();
  const box = el("div", { cls: "play", hidden: true });
  root.append(box);
  // ---- the errand
  const task = el("p", { cls: "task" });
  const clock = el("b", { cls: "clock" });
  const bar = el("i");
  const barText = el("span");
  const meter = el("div", { cls: "meter", hidden: true }, barText, el("div", {}, bar));
  const arrow = svg("arrow", "0 0 40 40", `<path d="M20 3 33 34 20 27 7 34z"/>`);
  const metres = el("span", { cls: "metres" });
  const errand = el("section", { cls: "errand" }, el("div", { cls: "way" }, arrow, metres), el("div", {}, task, meter), clock); // prettier-ignore
  // ---- the slip
  const paper = el("div", { cls: "lines" });
  const seal = el("div", { cls: "seal" });
  const verdict = el("p", { cls: "verdict", aria: { live: "polite" } });
  const patch = el("i", { cls: "patch" });
  const slip = el("section", { cls: "slip", hidden: true, aria: { label: "What the police look for" } }, el("header", {}, "Palmouth Constabulary", el("b", {}, "Description")), patch, paper, verdict, seal); // prettier-ignore
  // ---- what I have
  const dot = el("i", { cls: "dot" });
  const shots = el("div", { cls: "shots" });
  const colourName = el("span");
  const vehicle = el("span", { cls: "vehicle" });
  const coatIcon = svg("coat", "0 0 24 24", COAT);
  const purse = el("span", { cls: "purse" });
  const things = el("section", { cls: "things" }, el("div", { cls: "flask" }, dot, shots, colourName), el("div", { cls: "mine" }, coatIcon, vehicle), purse); // prettier-ignore
  // ---- the small map
  const size = phone ? 104 : 164;
  const ratio = Math.min(2, devicePixelRatio || 1);
  const map = el("canvas", { cls: "small-map", width: size * ratio, height: size * ratio, aria: { label: "Map of the streets around you" } }); // prettier-ignore
  map.style.width = map.style.height = `${size}px`;
  const g = map.getContext("2d")!;
  const hour = el("span", { cls: "hour" });
  const corner = el("div", { cls: "corner" }, map, hour);
  // ---- voices, prompts, shouts
  const who = el("b");
  const what = el("span");
  const voice = el("p", { cls: "voice", hidden: true, aria: { live: "polite" } }, who, what);
  const keyCap = el("kbd");
  const does = el("span");
  const prompt = el("p", { cls: "prompt", hidden: true }, keyCap, does);
  const big = el("b");
  const small = el("span");
  const cry = el("p", { cls: "cry", hidden: true, aria: { live: "polite" } }, big, small);
  const marks = el("div", { cls: "marks", aria: { hidden: "true" } });
  const stop = el("button", { type: "button", cls: "stop", aria: { label: "Pause" }, onclick: pause }, svg("", "0 0 24 24", `<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/>`)); // prettier-ignore
  box.append(marks, corner, errand, slip, things, el("div", { cls: "low" }, prompt, voice), cry, stop); // prettier-ignore

  const bubbles = Array.from({ length: 5 }, () => {
    const b = el("p", { cls: "bubble", hidden: true });
    marks.append(b);
    return { b, text: "" };
  });
  const calls = Array.from({ length: 5 }, () => {
    const s = svg("calling", "0 0 44 44", `<circle cx="22" cy="22" r="19" class="back"/><circle cx="22" cy="22" r="19" class="fill" pathLength="1"/><g transform="translate(10 9.500)">${PHONE}</g>`); // prettier-ignore
    s.style.display = "none";
    marks.append(s);
    return { s, ring: s.querySelector<SVGCircleElement>(".fill")! };
  });
  const rings = Array.from({ length: 3 }, () => {
    const s = svg("ringing", "0 0 44 44", `<circle cx="22" cy="22" r="20" class="back"/><g transform="translate(8 7) scale(1.150)">${PHONE}</g>`); // prettier-ignore
    s.style.display = "none";
    marks.append(s);
    return s;
  });

  // ---- a point of the city on the screen
  const seat = { x: 0, y: 0, ahead: false };
  const view = document.getElementById("view")!;
  let [wide, high] = [1, 1];
  const project = (x: number, y: number, z: number): typeof seat => {
    const { position: p, target: t, fov } = engine.camera;
    let [fx, fy, fz] = [t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!];
    const l = Math.hypot(fx, fy, fz) || 1;
    [fx, fy, fz] = [fx / l, fy / l, fz / l];
    // North is up, so right is always east.
    const h = Math.hypot(fx, fz) || 1e-6;
    const [rx, rz] = [-fz / h, fx / h];
    const [ux, uy, uz] = [-rz * fy, rz * fx - rx * fz, rx * fy];
    const [dx, dy, dz] = [x - p[0]!, y - p[1]!, z - p[2]!];
    const deep = dx * fx + dy * fy + dz * fz;
    const k = high / 2 / Math.tan(fov / 2) / Math.max(0.1, deep);
    seat.x = wide / 2 + (dx * rx + dz * rz) * k;
    seat.y = high / 2 - (dx * ux + dy * uy + dz * uz) * k;
    seat.ahead = deep > 1;
    return seat;
  };

  // ---- where the thumbs are: no mark may lie on a button
  /** Left, top, right, bottom of the small buttons and of the round ones. */
  const taken = new Float32Array(8);
  const measure = (): void => {
    taken.fill(0);
    const around = (o: number, css: string): void => {
      for (const b of box.parentElement?.querySelectorAll(css) ?? []) {
        const r = b.getBoundingClientRect();
        if (r.width === 0) continue;
        const first = taken[o + 2] === 0;
        taken[o] = first ? r.left : Math.min(taken[o]!, r.left);
        taken[o + 1] = first ? r.top : Math.min(taken[o + 1]!, r.top);
        taken[o + 2] = Math.max(taken[o + 2]!, r.right);
        taken[o + 3] = Math.max(taken[o + 3]!, r.bottom);
      }
    };
    around(0, ".sticks .pad-tap");
    around(4, ".sticks .pad-hold");
  };
  /** The point, or left of the buttons at the same height: `half` its width, `up` its height. */
  const beside = (x: number, y: number, half: number, up: number): number => {
    for (let o = 0; o < 8; o += 4) if (x + half > taken[o]! - 6 && x - half < taken[o + 2]! + 6 && y > taken[o + 1]! - 6 && y - up < taken[o + 3]! + 6) x = taken[o]! - half - 6; // prettier-ignore
    return x;
  };
  const queue: (readonly [Speaker, string])[] = [];
  let left = 0;
  let cryLeft = 0;
  let version = -1;
  let last = "";
  let shown = 0;
  let frame = 0;
  const said = { task: "", metres: "", clock: "", bar: "", things: "", prompt: "", hour: "", verdict: "", stage: -1, shots: "" }; // prettier-ignore
  const put = <K extends "task" | "metres" | "clock" | "bar" | "hour">(
    key: K,
    node: HTMLElement,
    text: string,
  ): void => {
    // prettier-ignore
    if (said[key] === text) return;
    said[key] = text;
    node.textContent = text;
  };

  const drawSlip = (w: World): void => {
    const empty = w.slip.empty;
    if (slip.hidden !== empty) slip.hidden = empty;
    if (empty) {
      [version, last, said.stage] = [-1, "", -1];
      return;
    }
    if (said.stage !== w.stage) {
      const up = w.stage > said.stage;
      said.stage = w.stage;
      seal.textContent = STAGE_NAMES[Math.max(1, w.stage)]!;
      if (up) {
        seal.classList.remove("press");
        void seal.offsetWidth;
        seal.classList.add("press");
      }
    }
    const list = entries(w);
    const key = list.map((e) => `${e.text}${e.vague}`).join("|");
    if (key !== last || version !== w.slip.version) {
      const old = new Set(last.split("|"));
      last = key;
      version = w.slip.version;
      const ink = inkOf(w);
      patch.style.background = ink < 0 ? "" : hexOf(ink);
      patch.hidden = ink < 0;
      paper.replaceChildren(
        ...list.map((e, i) => {
          // Where they saw one last is what one drives by: in print, and never smaller than the rest.
          if (e.what === "way") return el("p", { cls: "entry way" }, el("small", {}, "Last seen"), e.text); // prettier-ignore
          const { d, wide: long } = write(e.text, i + 1);
          const row = el("div", { cls: `entry ${e.what} ${e.vague ? "vague" : ""}`, aria: { label: e.text } }); // prettier-ignore
          const s = svg("ink", `-1 -2 ${Math.max(150, long + 4)} 17`, `<path d="${d}" pathLength="1"/>`); // prettier-ignore
          if (!old.has(`${e.text}${e.vague}`)) s.classList.add("writes");
          row.append(s);
          return row;
        }),
      );
    }
    let fits = 0;
    let differs = "";
    for (const [i, e] of list.entries()) {
      const node = paper.children[i];
      node?.classList.toggle("yes", e.me === 1);
      node?.classList.toggle("no", e.me === 0);
      if (e.me === 1) fits++;
      if (e.me === 0 && !differs) differs = e.what;
    }
    const text = differs ? "Not you, as you are now" : fits ? "This is you" : "It could be anybody";
    if (text !== said.verdict) {
      said.verdict = text;
      verdict.textContent = text;
      slip.dataset.fits = differs ? "no" : fits ? "yes" : "maybe";
    }
  };
  const drawMap = (w: World, time: number): void => {
    const { me, city } = w;
    const px = size * ratio;
    const metresAcross = me.car ? 210 : 140;
    const k = px / metresAcross;
    const [x0, z0] = [me.x - metresAcross / 2, me.z - metresAcross / 2];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#6fb0ae";
    g.fillRect(0, 0, px, px);
    g.drawImage(chart, (x0 - CHART.x) * SCALE, (z0 - CHART.z) * SCALE, metresAcross * SCALE, metresAcross * SCALE, 0, 0, px, px); // prettier-ignore
    const at = (x: number, z: number, edge = 0): [number, number] => {
      let [a, b] = [(x - x0) * k, (z - z0) * k];
      if (edge) {
        // What lies outside sticks to the rim.
        const m = px / 2 - edge;
        const [dx, dy] = [a - px / 2, b - px / 2];
        const far = Math.max(Math.abs(dx), Math.abs(dy)) / m;
        if (far > 1) [a, b] = [px / 2 + dx / far, px / 2 + dy / far];
      }
      return [a, b];
    };
    const spot = (x: number, z: number, r: number, hue: string, edge = 0): void => {
      const [a, b] = at(x, z, edge);
      g.beginPath();
      g.arc(a, b, r * ratio, 0, Math.PI * 2);
      g.fillStyle = hue;
      g.fill();
      g.lineWidth = 1.4 * ratio;
      g.strokeStyle = "#20263f";
      g.stroke();
    };
    for (const p of city.places.values()) {
      if (p.kind === "spray") spot(p.roadX, p.roadZ, 4, hexOf(PAINTS[me.brush]!.hex));
      else if (p.kind === "wash") spot(p.roadX, p.roadZ, 4, "#eaf6f8");
      else if (p.kind === "coat") spot(p.doorX, p.doorZ, 3.2, "#c9a0d8");
    }
    if (w.owned.band || w.heat > 0) for (const c of w.cops) {
      // Without the wireless one sees on the map whom one could see in the street.
      const o = c.car ?? c.walker!;
      if (!w.owned.band && Math.hypot(o.x - me.x, o.z - me.z) > 70 && c.target !== ME) continue;
      spot(o.x, o.z, c.car ? 3.8 : 2.8, c.target === ME ? (time % 0.4 < 0.2 ? "#ff3a2a" : "#3b62c8") : "#3b62c8", w.owned.band ? 6 * ratio : 0); // prettier-ignore
    } // prettier-ignore
    for (const j of w.rings()) {
      const p = city.place(j.phone);
      spot(p.x, p.z, 4.6 + Math.sin(time * 9) * 0.9, VOICES[j.giver].hex, 8 * ratio);
    }
    const goal = w.run?.goal;
    if (goal && (goal.x || goal.z)) spot(goal.x, goal.z, 5, "#ffc62e", 8 * ratio);
    else if (hud.aim) spot(hud.aim.x, hud.aim.z, 4.4, "#ffc62e", 8 * ratio);
    g.save();
    g.translate(px / 2, px / 2);
    g.rotate(me.yaw + Math.PI / 2);
    g.scale(ratio, ratio);
    g.beginPath();
    g.moveTo(0, -8);
    g.lineTo(5.5, 6);
    g.lineTo(0, 3);
    g.lineTo(-5.5, 6);
    g.closePath();
    g.fillStyle = "#d8412f";
    g.strokeStyle = "#fff";
    g.lineWidth = 1.6;
    g.fill();
    g.stroke();
    g.restore();
  };

  const hud: Hud = {
    aim: null,
    show(on) {
      box.hidden = !on;
    },
    shout(text, more = "", seconds = 2.2) {
      big.textContent = text;
      small.textContent = more;
      cry.hidden = false;
      cry.classList.remove("in");
      void cry.offsetWidth;
      cry.classList.add("in");
      cryLeft = seconds;
    },
    hear(lines) {
      queue.push(...lines);
    },
    hush() {
      queue.length = 0;
      left = 0;
      voice.hidden = true;
    },
    update(dt, by) {
      const { world: w } = sim;
      const { me, run } = w;
      frame++;
      shown += dt;
      wide = view.clientWidth;
      high = view.clientHeight;
      if (phone && frame % 60 === 1) measure();
      if (cryLeft > 0 && (cryLeft -= dt) <= 0) cry.hidden = true;
      if (left > 0) left -= dt;
      if (left <= 0) {
        const next = queue.shift();
        if (next) {
          const v = VOICES[next[0]];
          who.textContent = v.name;
          who.hidden = !v.name;
          what.textContent = next[1];
          voice.style.setProperty("--who", v.hex);
          voice.hidden = false;
          left = 1.4 + next[1].length * 0.052;
        } else if (!voice.hidden) voice.hidden = true;
      }

      // The errand.
      const goal = run?.goal ?? null;
      const to = goal && (goal.x || goal.z) && goal.how !== "look" ? goal : run ? null : hud.aim;
      put("task", task, run ? run.at.text : (hud.aim?.what ?? ""));
      errand.hidden = said.task === "";
      const far = to ? Math.hypot(to.x - me.x, to.z - me.z) : 0;
      put("metres", metres, to && far > 6 ? `${far < 100 ? Math.round(far / 5) * 5 : Math.round(far / 10) * 10} m` : ""); // prettier-ignore
      arrow.style.visibility = to && far > 6 ? "visible" : "hidden";
      if (to) arrow.style.rotate = `${Math.atan2(to.z - me.z, to.x - me.x) + Math.PI / 2}rad`;
      put("clock", clock, run && run.clock >= 0 ? clockText(Math.ceil(run.clock)) : "");
      clock.hidden = said.clock === "";
      clock.classList.toggle("soon", run !== null && run.clock >= 0 && run.clock < 15);
      const m = run?.at.meter?.(run, w) ?? null;
      meter.hidden = !m || m[0] === "";
      if (m) {
        put("bar", barText, m[0]);
        bar.style.scale = `${Math.max(0, Math.min(1, m[1])).toFixed(3)} 1`;
      }

      if (frame % 6 === 1) drawSlip(w);
      if (frame % (phone ? 4 : 2) === 0) drawMap(w, shown);

      // Flask, coat, car, purse.
      const v = me.car;
      const under = shelter(w);
      const has = `${me.brush}/${v ? `${v.kind}/${colour(v)}/${v.wear > 0.72}` : ""}/${me.coat}/${w.money}`;
      if (has !== said.things) {
        said.things = has;
        dot.style.background = hexOf(PAINTS[me.brush]!.hex);
        colourName.textContent = PAINTS[me.brush]!.id;
        coatIcon.style.color = hexOf(COATS[me.coat]!.hex);
        vehicle.textContent = v ? `${cap(carName(v.kind, colour(v)))}${v.wear > 0.72 ? ", rattling" : ""}` : cap(coatName(me.coat)); // prettier-ignore
        purse.textContent = `${w.money} florins`;
      }
      const drops = `${w.tankSize}/${me.tank.toFixed(1)}`;
      if (drops !== said.shots) {
        said.shots = drops;
        while (shots.children.length < w.tankSize) shots.append(el("i"));
        while (shots.children.length > w.tankSize) shots.lastChild!.remove();
        for (let i = 0; i < w.tankSize; i++) (shots.children[i] as HTMLElement).style.setProperty("--full", `${Math.max(0, Math.min(1, me.tank - i)) * 100}%`); // prettier-ignore
      }
      const oclock = `${String(Math.floor(w.hour)).padStart(2, "0")}:${String(Math.floor((w.hour % 1) * 6) * 10).padStart(2, "0")}`; // prettier-ignore
      put("hour", hour, oclock);

      const can = under || offer(w);
      const line = `${by}${can}`;
      if (line !== said.prompt) {
        said.prompt = line;
        prompt.hidden = can === "";
        keyCap.hidden = under !== "";
        keyCap.textContent = KEY[by];
        does.textContent = can;
      }

      // Over the city: what is said, who telephones, what rings.
      for (const [i, o] of bubbles.entries()) {
        const s = w.speech[i];
        const p = s ? project(s.x, w.city.high(s.x, s.z) + 3.4, s.z) : seat;
        const seen = s !== undefined && p.x > -40 && p.x < wide + 40 && p.y > 0 && p.y < high + 30;
        if (o.b.hidden === seen) o.b.hidden = !seen;
        if (!seen) continue;
        if (o.text !== s.text) {
          o.text = s.text;
          o.b.textContent = s.text;
        }
        o.b.style.transform = `translate(${Math.max(90, beside(Math.min(wide - 90, Math.max(90, p.x)), Math.max(64, p.y), 90, 40)).toFixed(0)}px,${Math.max(64, p.y).toFixed(0)}px) translate(-50%,-100%)`; // prettier-ignore
      }
      let n = 0;
      for (const t of w.telling) {
        if (n >= calls.length || !t.by || t.from === "police") continue;
        const p = project(t.by.x, w.city.high(t.by.x, t.by.z) + 3.2, t.by.z);
        if (p.x < 0 || p.x > wide || p.y < 0 || p.y > high) continue;
        const { s, ring } = calls[n++]!;
        s.style.display = "";
        s.style.transform = `translate(${(beside(p.x, p.y, 22, 44) - 22).toFixed(0)}px,${(p.y - 44).toFixed(0)}px)`;
        ring.style.strokeDashoffset = String(Math.min(1, Math.max(0, (t.due - w.tick) / HZ / 4.5)));
      }
      for (; n < calls.length; n++) calls[n]!.s.style.display = "none";
      const jobs = w.rings();
      for (const [i, s] of rings.entries()) {
        const j = jobs[i] ?? null;
        const q = j ? w.city.place(j.phone) : null;
        const p = q ? project(q.x, w.city.high(q.x, q.z) + 4.6, q.z) : seat;
        const seen = q !== null && p.x > 0 && p.x < wide && p.y > 0 && p.y < high;
        s.style.display = seen ? "" : "none";
        if (!seen) continue;
        s.style.color = VOICES[j!.giver].hex;
        s.style.transform = `translate(${(beside(p.x, p.y, 22, 44) - 22).toFixed(0)}px,${(p.y - 40).toFixed(0)}px) rotate(${(Math.sin(shown * 34) * (shown % 1.6 < 0.8 ? 11 : 0)).toFixed(1)}deg)`; // prettier-ignore
      }
      box.classList.toggle("quick", v !== null && speed(v) > 16 && KINDS[v.kind]!.top > 16);
    },
  };
  return hud;
}
