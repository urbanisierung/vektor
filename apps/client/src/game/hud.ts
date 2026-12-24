/** The HUD: DOM and CSS only (styles in index.html). The DOM is written only when a value changes. */
import type { Camera } from "@vektor/engine";
import {
  Match,
  MAX_CARS,
  Mode,
  NAME_BYTES,
  PARTS,
  Phase,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
  TICK_HZ,
} from "@vektor/sim-wasm";
import { createMatchLog, type Note } from "./match";
import { goalText, MODES } from "./modes";
import { clearOfThumbs, createProjector } from "./project";
import { ui } from "./ui";

/** A player without a name is their car's paint, by slot. */
const NAMES = ["Red", "Blue", "Amber", "Green", "Silver", "Violet", "Teal", "Black"];
const SWATCHES = [
  "#e0303a",
  "#3d6dff",
  "#f2a11c",
  "#1f9e5c",
  "#c9ced6",
  "#9a4ad8",
  "#1cabc4",
  "#2b2d33",
];
const NEARBY = 80;
/** Where the last ramp reaches the roof. */
const ROOF = [16, 10.2, 12] as const;
const REDLINE_RPM = 7000;
const FEED_LINES = 4;
const FEED_SECONDS = 4;

const TEMPLATE = `
<div class="edge" hidden></div>
<header class="clock panel">
  <b class="time"></b><span class="status"></span>
  <div class="arrest" role="meter" aria-label="Arrest" hidden><i></i></div>
</header>
<div class="drift panel" hidden><b class="points"></b><i class="multi"></i><span class="banked"></span></div>
<ul class="players panel" hidden></ul>
<ol class="feed" aria-live="polite"></ol>
<div class="count" hidden></div>
<section class="results panel" hidden><h2></h2><ol></ol><p></p></section>
<div class="marks"></div>
<p class="notice panel" aria-live="polite"></p>
<div class="gauge">
  <svg viewBox="0 0 120 120" aria-hidden="true">
    <circle class="track" cx="60" cy="60" r="52" pathLength="100"/>
    <circle class="red" cx="60" cy="60" r="52" pathLength="100"/>
    <circle class="rpm" cx="60" cy="60" r="52" pathLength="100"/>
  </svg>
  <output class="speed">0</output><span class="unit">km/h</span><span class="gear">1</span>
  <div class="boost" role="meter" aria-label="Boost"><i></i></div><span class="boostlabel">Boost</span>
</div>`;

export function createHud(root: HTMLElement, me: () => number, myName: () => string) {
  const el = root.ownerDocument.createElement("div");
  el.className = "hud";
  el.innerHTML = TEMPLATE;
  root.append(el);
  const q = <T extends Element = HTMLElement>(s: string): T => el.querySelector(s) as unknown as T;
  const make = (tag: string, cls: string, parent: Element): HTMLElement => {
    const node = parent.appendChild(el.ownerDocument.createElement(tag));
    node.className = cls;
    return node;
  };

  const edge = q(".edge");
  const time = q(".time");
  const status = q(".status");
  const arrest = q(".arrest");
  const arrestBar = q(".arrest > i");
  const driftBox = q(".drift");
  const points = q(".points");
  const multi = q(".multi");
  const banked = q(".banked");
  const players = q(".players");
  const count = q(".count");
  const results = q(".results");
  const speed = q(".speed");
  const gear = q(".gear");
  const rpm = q<SVGCircleElement>(".rpm");
  const boost = q(".boost > i");
  const notice = q(".notice");

  const rows = Array.from({ length: MAX_CARS }, (_, i) => {
    const li = make("li", "", players);
    li.hidden = true;
    make("s", "", li).style.background = SWATCHES[i]!;
    const name = make("span", "name", li);
    const tag = make("em", "", li);
    return { li, name, tag, score: make("b", "", li), seen: -1 };
  });
  const marks = Array.from({ length: MAX_CARS }, (_, i) => {
    const node = make("div", "mark", q(".marks"));
    node.hidden = true;
    const tip = make("i", "", node);
    tip.style.borderBottomColor = SWATCHES[i]!;
    const label = make("span", "", node);
    return { node, tip, label, x: -1, y: -1, angle: -999, state: -1 };
  });
  /** Points at the roof or the open exit. */
  const goal = make("div", "mark goal", q(".marks"));
  goal.hidden = true;
  const goalTip = make("i", "", goal);
  const goalLabel = make("span", "", goal);
  const feed = Array.from({ length: FEED_LINES }, () => {
    const li = make("li", "panel", q(".feed"));
    li.hidden = true;
    return { li, left: 0 };
  });
  let nextLine = 0;

  /** Decoded names by slot, "" for none, and what each was before its last change. */
  const names = Array.from({ length: MAX_CARS }, () => "");
  const before = [...names];
  let shownNames = 0;
  const decoder = new TextDecoder();
  const label = (slot: number): string => names[slot] || NAMES[slot]!;
  const nameOf = (slot: number, own: number): string =>
    slot === own ? myName().trim() || "You" : label(slot);

  const log = createMatchLog((kind: Note, slot: number) => {
    const line = feed[nextLine]!;
    nextLine = (nextLine + 1) % FEED_LINES;
    const self = slot === me();
    // A newcomer does not inherit the name of whoever had the seat.
    if (kind === "join") before[slot] = "";
    // Who left has lost their name by now.
    const other = names[slot] || (kind === "left" && before[slot]) || NAMES[slot]!;
    line.li.textContent =
      kind === "join" || kind === "left"
        ? `${other} ${kind === "join" ? "joined" : "left"}`
        : `${self ? myName().trim() || "You" : other} ${
            kind === "out" ? "got away" : MODES[shownMode]!.caught[+(self && !myName().trim())]
          }`;
    line.li.classList.toggle("sick", kind === "caught");
    line.li.hidden = false;
    line.left = FEED_SECONDS;
    // Newest at the bottom.
    line.li.parentElement!.append(line.li);
  });

  const projector = createProjector();
  const pointer = (w: number, h: number): number =>
    projector.off
      ? Math.round((Math.atan2(projector.x - w / 2, h / 2 - projector.y) * 180) / Math.PI / 3) * 3
      : 180;
  /** Last written values, as numbers. */
  let shownMode = 0;
  let shownArrest = -1;
  let shownGoal = -1;
  const goalAt = { x: -1, y: -1, angle: -999 };
  let shownPhase = -1;
  let shownClock = -1;
  let shownCount = -1;
  let shownSpeed = -1;
  let shownGear = -9;
  let shownRpm = -1;
  let shownBoost = -1;
  let shownPoints = -1;
  let shownMulti = -1;
  let shownBanked = -1;
  let shownResults = -1;
  let shownNotice = "";
  let shownRestarts = ui.restarts;

  const fillResults = (present: number, match: Uint32Array, slot: number): void => {
    const order = NAMES.map((_, i) => i)
      .filter((i) => present & (1 << i))
      .toSorted((a, b) => match[Match.scores + b]! - match[Match.scores + a]!);
    const away = match[Match.away]!;
    q(".results h2").textContent =
      shownMode === Mode.escape
        ? away
          ? `${away} got away`
          : "The cops win"
        : log.winner < 0
          ? "Match over"
          : `${nameOf(log.winner, slot)} ${log.winner === slot && !myName().trim() ? "win" : "wins"}`;
    q(".results ol").replaceChildren(
      ...order.map((i) => {
        const li = el.ownerDocument.createElement("li");
        li.classList.toggle("winner", i === log.winner || (match[Match.out]! & (1 << i)) !== 0);
        make("s", "", li).style.background = SWATCHES[i]!;
        make("span", "", li).textContent = nameOf(i, slot);
        make("b", "", li).textContent = String(match[Match.scores + i]);
        return li;
      }),
    );
  };

  return {
    update(
      sim: Sim,
      camera: Camera,
      dt: number,
      drift: { total: number; pending: number; multiplier: number },
    ): void {
      const { match, telemetry, transforms } = sim;
      const own = sim.localSlot;
      const t = own * TELEMETRY_STRIDE;
      const online = match[Match.online]!;
      // A match: online, or solo against AI cars.
      const inMatch = online !== 0 || sim.opponents > 0;
      const phase = inMatch ? match[Match.phase]! : Phase.lobby;
      const sick = inMatch ? match[Match.marked]! : 0;
      // Before the names: a match started over has no past to announce.
      if (ui.restarts !== shownRestarts) {
        shownRestarts = ui.restarts;
        log.reset();
        before.fill("");
        for (const line of feed) {
          line.li.hidden = true;
          line.left = 0;
        }
      }
      const mode = match[Match.mode]!;
      const out = inMatch ? match[Match.out]! : 0;
      const exit = inMatch ? match[Match.exit]! : 0;
      if (mode !== shownMode || !el.dataset["mode"]) {
        shownMode = mode;
        el.dataset["mode"] = MODES[mode]!.key;
        for (const row of rows) row.tag.textContent = MODES[mode]!.tag;
        shownPhase = -1;
      }
      let present = 0;
      for (let i = 0; i < MAX_CARS; i++) {
        if (telemetry[i * TELEMETRY_STRIDE + Tel.active]) present |= 1 << i;
      }
      // Before the log, so that the feed has the names. Rows, marks and results follow.
      if (sim.namesRevision !== shownNames) {
        shownNames = sim.namesRevision;
        for (let i = 0; i < MAX_CARS; i++) {
          const bytes = sim.names.subarray(i * NAME_BYTES, (i + 1) * NAME_BYTES);
          const end = bytes.indexOf(0);
          const name = decoder.decode(end < 0 ? bytes : bytes.subarray(0, end));
          if (name !== names[i]) before[i] = names[i]!;
          names[i] = name;
          rows[i]!.seen = -1;
          marks[i]!.state = -1;
        }
        shownResults = -1;
      }
      if (inMatch) log.update(phase, present, sick, match, own, Match.scores, mode, out);
      else {
        log.reset();
        // Names of an old session are never announced.
        before.fill("");
      }
      const infected = (sick & (1 << own)) !== 0;
      const seconds = Math.ceil(match[Match.ticksLeft]! / TICK_HZ);

      // Header.
      const fled = (out & (1 << own)) !== 0;
      const head =
        phase * 64 +
        exit * 16 +
        (sick ? 8 : 0) +
        (fled ? 4 : 0) +
        (inMatch ? 2 : 0) +
        (infected ? 1 : 0);
      if (head !== shownPhase) {
        shownPhase = head;
        shownClock = -1;
        status.textContent =
          phase === Phase.playing
            ? goalText(mode, 1 << own, sick, out, exit)
            : phase === Phase.countdown
              ? "Get ready"
              : phase === Phase.results
                ? "Next match soon"
                : online
                  ? "Waiting for players"
                  : inMatch
                    ? "Get ready"
                    : "Free drive";
        status.classList.toggle("sick", phase === Phase.playing && infected);
        edge.hidden = !(phase === Phase.playing && infected);
        time.hidden = phase === Phase.lobby;
        results.hidden = phase !== Phase.results;
        count.hidden = phase !== Phase.countdown;
        players.hidden = !inMatch || phase === Phase.results;
        shownResults = -1;
      }
      if (phase !== Phase.lobby && seconds !== shownClock) {
        shownClock = seconds;
        time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        if (phase === Phase.results) q(".results p").textContent = `Next match in ${seconds}`;
      }
      const held = inMatch && phase === Phase.playing ? match[Match.arrest + own]! : 0;
      if (held !== shownArrest) {
        arrest.hidden = held === 0;
        arrestBar.style.transform = `scaleX(${(shownArrest = held) / 100})`;
      }
      if (phase === Phase.countdown && seconds !== shownCount) {
        count.textContent = String((shownCount = seconds));
      }

      // Player list, results.
      if (inMatch) {
        let sum = present + sick * 256 + (log.winner + 1) * 65536 + out * 2 ** 20;
        for (let i = 0; i < MAX_CARS; i++) {
          const row = rows[i]!;
          const score = match[Match.scores + i]!;
          sum = (sum * 31 + score) % 1e12;
          const state =
            present & (1 << i)
              ? score * 8 + (out & (1 << i) ? 4 : 0) + (sick & (1 << i) ? 2 : 0) + +(i === own)
              : -2;
          if (state === row.seen) continue;
          row.seen = state;
          row.li.hidden = state === -2;
          row.name.textContent = nameOf(i, own);
          row.tag.hidden = !((sick | out) & (1 << i));
          row.tag.textContent = out & (1 << i) ? "Away" : MODES[mode]!.tag;
          row.score.textContent = String(score);
        }
        if (phase === Phase.results && sum !== shownResults) {
          shownResults = sum;
          fillResults(present, match, own);
        }
      }

      if (ui.notice !== shownNotice) notice.textContent = shownNotice = ui.notice;

      // Feed.
      for (let i = 0; i < FEED_LINES; i++) {
        const line = feed[i]!;
        if (line.left > 0 && (line.left -= dt) <= 0) line.li.hidden = true;
      }

      // Gauge.
      const kmh = Math.round(Math.abs(telemetry[t + Tel.speed]!) * 3.6);
      if (kmh !== shownSpeed) speed.textContent = String((shownSpeed = kmh));
      const g = telemetry[t + Tel.gear]!;
      if (g !== shownGear) {
        shownGear = g;
        gear.textContent = g < 0 ? "R" : g === 0 ? "N" : String(g);
      }
      // 75 of 100 is the three-quarter arc.
      const revs = Math.round(Math.min(1, telemetry[t + Tel.rpm]! / REDLINE_RPM) * 75);
      if (revs !== shownRpm) rpm.style.strokeDasharray = `${(shownRpm = revs)} 100`;
      const charge = Math.round(Math.max(0, Math.min(1, telemetry[t + Tel.boost]!)) * 100);
      if (charge !== shownBoost) boost.style.transform = `scaleX(${(shownBoost = charge) / 100})`;

      // Drift score.
      const pending = Math.round(drift.pending);
      if (
        pending !== shownPoints ||
        drift.total !== shownBanked ||
        drift.multiplier !== shownMulti
      ) {
        shownPoints = pending;
        shownBanked = drift.total;
        shownMulti = drift.multiplier;
        driftBox.hidden = pending === 0 && drift.total === 0;
        points.textContent = pending ? String(pending) : "";
        multi.textContent = pending ? `×${drift.multiplier}` : "";
        banked.textContent = `Score ${drift.total}`;
      }

      // Arrows to nearby players.
      const w = window.innerWidth;
      const h = window.innerHeight;
      projector.view(camera, w, h);
      const mine = own * PARTS * 16 + 12;
      // The way to the roof while nobody has the crown, or to the open exit.
      const up = mode === Mode.king && !sick && transforms[mine + 1]! < ROOF[1];
      const wanted = phase === Phase.playing && !fled && (up || exit > 0);
      if (goal.hidden === wanted) goal.hidden = !wanted;
      if (wanted) {
        const at = up ? ROOF : sim.exits;
        const o = up ? 0 : (exit - 1) * 3;
        projector.point(at[o]!, at[o + 1]! + 2, at[o + 2]!, 48);
        if (projector.x !== goalAt.x || projector.y !== goalAt.y) {
          goalAt.x = projector.x;
          goalAt.y = projector.y;
          goal.style.transform = `translate(${goalAt.x}px, ${goalAt.y}px)`;
        }
        const angle = pointer(w, h);
        if (angle !== goalAt.angle) {
          goalTip.style.transform = `rotate(${(goalAt.angle = angle)}deg)`;
        }
        const far = Math.hypot(
          at[o]! - transforms[mine]!,
          at[o + 1]! - transforms[mine + 1]!,
          at[o + 2]! - transforms[mine + 2]!,
        );
        const metres = Math.round(far / 5) * 5;
        const state = exit * 1000 + metres;
        if (state !== shownGoal) {
          shownGoal = state;
          goalLabel.textContent = `${up ? "Roof" : `Exit ${exit}`} ${metres} m`;
        }
      }
      for (let i = 0; i < MAX_CARS; i++) {
        const mark = marks[i]!;
        const at = i * PARTS * 16 + 12;
        const x = transforms[at]!;
        const y = transforms[at + 1]!;
        const z = transforms[at + 2]!;
        const far = Math.hypot(x - transforms[mine]!, z - transforms[mine + 2]!);
        const show = i !== own && (present & (1 << i)) !== 0 && far < NEARBY;
        if (mark.node.hidden === show) mark.node.hidden = !show;
        if (!show) continue;
        projector.point(x, y + 1.4, z, 48);
        const py = root.classList.contains("touching")
          ? clearOfThumbs(projector.x, projector.y, w, h)
          : projector.y;
        if (projector.x !== mark.x || py !== mark.y) {
          mark.x = projector.x;
          mark.y = py;
          mark.node.style.transform = `translate(${mark.x}px, ${mark.y}px)`;
        }
        // Off screen the arrow points outwards, on screen down at the car.
        const angle = pointer(w, h);
        if (angle !== mark.angle) mark.tip.style.transform = `rotate(${(mark.angle = angle)}deg)`;
        const metres = Math.round(far / 5) * 5;
        const state = metres * 2 + (sick & (1 << i) ? 1 : 0);
        if (state !== mark.state) {
          mark.state = state;
          mark.label.textContent = `${label(i)} ${metres} m`;
          mark.node.classList.toggle("sick", (sick & (1 << i)) !== 0);
        }
      }
    },
    destroy(): void {
      el.remove();
    },
  };
}
