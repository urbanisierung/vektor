/** The play HUD: DOM and CSS (game.css). The DOM is written only when a value changes. */
import type { Camera } from "@vektor/engine";
import {
  Cue,
  CUE_STRIDE,
  type Session,
  type Sim,
  Solid,
  SOLID_STRIDE,
  Status,
  TICK_HZ,
} from "@vektor/shell";
import { Kind, Match, Mode, Phase, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { seatCss, ui } from "../ui";
import {
  clearOfThumbs,
  clock,
  createProjector,
  duration,
  feedLine,
  ordinal,
  phaseLine,
  rank,
  seatName,
  standings,
  urgent,
  winnersLine,
} from "./hud-text";

const FEED_LINES = 4;
const FEED_SECONDS = 4;

const TEMPLATE = `
<div class="burn" hidden></div>
<div class="round">
  <b class="time plate"></b>
  <p class="phase plate" aria-live="polite"></p>
</div>
<div class="mine plate" hidden><span></span><b></b><i></i></div>
<ol class="standings plate" aria-label="Standings" hidden></ol>
<ol class="feed" aria-live="polite"></ol>
<div class="count" hidden></div>
<div class="aim" hidden>
  <svg viewBox="-24 -24 48 48" aria-hidden="true">
    <circle class="track" r="17" pathLength="100"/><circle class="charge" r="17" pathLength="100"/>
    <path class="reach" d="M-13-6V-13H-6M6-13H13V-6M13 6V13H6M-6 13H-13V6"/>
    <circle class="dot" r="2.5"/>
  </svg>
  <span class="hint plate" hidden>Tag</span>
</div>
<div class="grace plate" role="meter" aria-label="Time left on the ground" hidden>
  <span>Get off the ground</span><i><b></b></i>
</div>
<div class="marks"></div>
<section class="results plate" aria-labelledby="results-title" hidden>
  <h2 id="results-title"></h2>
  <table><thead><tr><th>#</th><th>Runner</th><th></th></tr></thead><tbody></tbody></table>
  <p></p>
</section>
<p class="notice plate" aria-live="polite" hidden></p>`;

/** Whether no solid stands between two points. Glass is seen through, but not reached through. */
export function visible(
  solids: Float32Array,
  count: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  glass = true,
): boolean {
  for (let n = 0; n < count; n++) {
    const at = n * SOLID_STRIDE;
    if (glass && solids[at + Solid.kind] === Kind.glass) continue;
    // Into the box's frame: rotate by the inverse of its quaternion.
    const qx = -solids[at + Solid.rot]!;
    const qy = -solids[at + Solid.rot + 1]!;
    const qz = -solids[at + Solid.rot + 2]!;
    const qw = solids[at + Solid.rot + 3]!;
    let near = 0;
    let far = 1;
    const cx = solids[at]!;
    const cy = solids[at + 1]!;
    const cz = solids[at + 2]!;
    let tx = 2 * (qy * (az - cz) - qz * (ay - cy));
    let ty = 2 * (qz * (ax - cx) - qx * (az - cz));
    let tz = 2 * (qx * (ay - cy) - qy * (ax - cx));
    const ox = ax - cx + qw * tx + qy * tz - qz * ty;
    const oy = ay - cy + qw * ty + qz * tx - qx * tz;
    const oz = az - cz + qw * tz + qx * ty - qy * tx;
    tx = 2 * (qy * (bz - az) - qz * (by - ay));
    ty = 2 * (qz * (bx - ax) - qx * (bz - az));
    tz = 2 * (qx * (by - ay) - qy * (bx - ax));
    const dx = bx - ax + qw * tx + qy * tz - qz * ty;
    const dy = by - ay + qw * ty + qz * tx - qx * tz;
    const dz = bz - az + qw * tz + qx * ty - qy * tx;
    for (let k = 0; k < 3; k++) {
      const o = k === 0 ? ox : k === 1 ? oy : oz;
      const d = k === 0 ? dx : k === 1 ? dy : dz;
      const half = solids[at + Solid.half + k]!;
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(o) > half) far = -1;
        continue;
      }
      const a = (-half - o) / d;
      const b = (half - o) / d;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near <= far) return false;
  }
  return true;
}

/** A node whose text and visibility are written only on change. */
const cached = (node: HTMLElement) => {
  let text = node.textContent ?? "";
  let shown = !node.hidden;
  return {
    node,
    text(next: string): void {
      if (next !== text) node.textContent = text = next;
    },
    show(next: boolean): void {
      if (next !== shown) node.hidden = !(shown = next);
    },
  };
};
const flag = (node: Element) => {
  const on = new Set<string>();
  return (name: string, value: boolean): void => {
    if (on.has(name) === value) return;
    if (value) on.add(name);
    else on.delete(name);
    node.classList.toggle(name, value);
  };
};

export function createHud(root: HTMLElement, sim: Sim, session: Session) {
  const doc = root.ownerDocument;
  const el = doc.createElement("div");
  el.className = "hud";
  el.innerHTML = TEMPLATE;
  root.append(el);
  const q = <T extends Element = HTMLElement>(s: string): T => el.querySelector(s) as unknown as T;
  const make = (tag: string, cls: string, parent: Element): HTMLElement => {
    const node = parent.appendChild(doc.createElement(tag));
    node.className = cls;
    return node;
  };

  const burn = cached(q(".burn"));
  const time = cached(q(".time"));
  const phaseText = cached(q(".phase"));
  const phaseFlag = flag(phaseText.node);
  const timeFlag = flag(time.node);
  const mine = cached(q(".mine"));
  const mineLabel = cached(q(".mine span"));
  const mineTime = cached(q(".mine b"));
  const minePlace = cached(q(".mine i"));
  const list = cached(q(".standings"));
  const count = cached(q(".count"));
  const aim = cached(q(".aim"));
  const aimFlag = flag(aim.node);
  const hint = cached(q(".hint"));
  const charge = q<SVGElement>(".charge");
  const grace = cached(q(".grace"));
  const graceBar = q(".grace b");
  const results = cached(q(".results"));
  const title = cached(q(".results h2"));
  const column = cached(q(".results th:last-child"));
  const next = cached(q(".results p"));
  const notice = cached(q(".notice"));

  const row = (parent: Element, tag: string, cell: string) => {
    const node = make(tag, "", parent);
    node.hidden = true;
    const place = cached(make(cell, "place", node));
    const who = make(cell, "who", node);
    const swatch = make("s", "", who);
    const name = cached(make("span", "", who));
    const it = cached(make("em", "", who));
    it.node.textContent = "It";
    const score = cached(make(cell, "score", node));
    return {
      node: cached(node),
      flag: flag(node),
      place,
      swatch,
      name,
      it,
      score,
      seat: -1,
      seconds: -1,
    };
  };
  const rows = Array.from({ length: SEATS }, () => row(list.node, "li", "span"));
  const table = Array.from({ length: SEATS }, () => row(q(".results tbody"), "tr", "td"));

  const marks = Array.from({ length: SEATS }, () => {
    const node = make("div", "mark", q(".marks"));
    node.hidden = true;
    const arrow = cached(make("i", "", node));
    const label = make("span", "plate", node);
    const name = cached(make("b", "", label));
    const far = cached(make("small", "", label));
    return {
      node: cached(node),
      flag: flag(node),
      arrow,
      name,
      far,
      x: -1,
      y: -1,
      angle: 0,
      m: -1,
    };
  });

  const feed = Array.from({ length: FEED_LINES }, () => {
    const li = make("li", "plate", q(".feed"));
    li.hidden = true;
    return { li, left: 0 };
  });
  let nextLine = 0;

  const names = Array.from({ length: SEATS }, () => "");
  let shownNames = -1;
  const nameAt = (seat: number): string => names[seat] ?? "";
  const projector = createProjector();
  /** A view: always current. */
  const scores = sim.words.subarray(Match.scores);
  const order: number[] = Array.from({ length: SEATS }, () => 0);
  /** Which runners no wall hides, refreshed ten times a second. */
  let seen = 0;
  let sight = 0;
  let shownLine = -1;
  let shownTime = -1;
  let shownMine = -1;
  let shownCount = -1;
  let shownCharge = -1;
  let shownGrace = -1;
  let shownNext = -1;
  let shownTitle = -1;

  const fill = (
    rowAt: ReturnType<typeof row>,
    seat: number,
    words: Uint32Array,
    present: number,
  ): void => {
    const own = sim.seat;
    const mode = words[Match.mode]!;
    if (seat !== rowAt.seat) {
      rowAt.seat = seat;
      rowAt.swatch.style.background = seatCss(seat);
      rowAt.seconds = -1;
    }
    rowAt.name.text(seat === own ? "You" : nameAt(seat));
    rowAt.it.show((words[Match.hunters]! & (1 << seat)) !== 0);
    rowAt.flag("me", seat === own);
    const place = rank(mode, scores, present, seat);
    rowAt.place.text(PLACES[place]!);
    const seconds = Math.floor(scores[seat]! / TICK_HZ);
    if (seconds !== rowAt.seconds) {
      rowAt.seconds = seconds;
      rowAt.score.text(duration(scores[seat]!));
    }
  };

  const hideFeed = (): void => {
    for (const line of feed) {
      line.li.hidden = true;
      line.left = 0;
    }
  };

  return {
    update(camera: Camera, cues: number, dt: number, range: number): void {
      const { words, floats } = sim;
      const own = sim.seat;
      const phase = words[Match.phase]!;
      const mode = words[Match.mode]!;
      const hunters = words[Match.hunters]!;
      const ticks = words[Match.ticksLeft]!;
      const playing = phase === Phase.playing;
      const hunting = (hunters & (1 << own)) !== 0;
      const at = own * RUNNER_STRIDE;

      if (sim.namesRevision !== shownNames) {
        shownNames = sim.namesRevision;
        for (let i = 0; i < SEATS; i++) names[i] = seatName(sim, i);
        shownLine = shownTitle = -1;
        for (const mark of marks) mark.m = -1;
      }
      let present = 0;
      for (let i = 0; i < SEATS; i++) {
        if (floats[i * RUNNER_STRIDE + Runner.active]) present |= 1 << i;
      }

      // Clock and phase line.
      const line = phase + mode * 4 + hunters * 8 + own * 2048;
      if (line !== shownLine) {
        shownLine = line;
        phaseText.text(phaseLine(phase, mode, hunters, own, nameAt));
        phaseFlag("hot", playing && hunting);
        el.classList.toggle("over", phase === Phase.results);
      }
      // In the lesson nobody else is meant to come.
      phaseText.show(phase !== Phase.countdown && !(ui.lesson && phase === Phase.lobby));
      const seconds = Math.ceil(ticks / TICK_HZ);
      time.show(playing);
      if (playing && seconds !== shownTime) time.text(clock((shownTime = seconds) * TICK_HZ));
      timeFlag("urgent", urgent(phase, ticks));
      count.show(phase === Phase.countdown);
      if (phase === Phase.countdown && seconds !== shownCount) {
        count.node.replaceChildren();
        make("b", "", count.node).textContent = String((shownCount = seconds));
        make("p", "plate", count.node).textContent = phaseLine(phase, mode, hunters, own, nameAt);
      } else if (phase !== Phase.countdown) shownCount = -1;

      // Own score and the standings.
      const scored = playing && (present & (1 << own)) !== 0;
      mine.show(scored);
      list.show(playing);
      if (playing) {
        const n = standings(mode, scores, present, order);
        for (let i = 0; i < SEATS; i++) {
          const r = rows[i]!;
          r.node.show(i < n);
          if (i < n) fill(r, order[i]!, words, present);
        }
        if (scored) {
          const place = rank(mode, scores, present, own);
          const key = (Math.floor(scores[own]! / TICK_HZ) * 256 + place * 16 + n) * 2 + mode;
          if (key !== shownMine) {
            shownMine = key;
            mineLabel.text(mode === Mode.lava ? "Survived" : "Time as It");
            mineTime.text(duration(scores[own]!));
            minePlace.text(`${ordinal(place)} of ${n}`);
          }
        }
      }

      // Results.
      results.show(phase === Phase.results);
      if (phase === Phase.results) {
        const winners = words[Match.winners]!;
        if (winners + own * 256 !== shownTitle) {
          shownTitle = winners + own * 256;
          title.text(winnersLine(winners, own, nameAt));
        }
        column.text(mode === Mode.lava ? "Survived" : "As It");
        const n = standings(mode, scores, present, order);
        for (let i = 0; i < SEATS; i++) {
          const r = table[i]!;
          r.node.show(i < n);
          if (i >= n) continue;
          fill(r, order[i]!, words, present);
          r.flag("winner", (winners & (1 << order[i]!)) !== 0);
        }
        if (seconds !== shownNext) next.text(`Next round in ${(shownNext = seconds)} s`);
      } else shownNext = -1;

      // Feed.
      for (let i = 0; i < cues; i++) {
        const c = i * CUE_STRIDE;
        const cue = sim.cues;
        const text = feedLine(
          cue[c + Cue.kind]!,
          cue[c + Cue.seat]!,
          cue[c + Cue.strength]!,
          own,
          nameAt,
        );
        if (text === null) continue;
        const entry = feed[nextLine]!;
        nextLine = (nextLine + 1) % FEED_LINES;
        entry.li.textContent = text;
        entry.li.hidden = false;
        entry.left = FEED_SECONDS;
        // Newest at the bottom.
        entry.li.parentElement!.append(entry.li);
      }
      if (phase === Phase.lobby) hideFeed();
      for (let i = 0; i < FEED_LINES; i++) {
        const entry = feed[i]!;
        if (entry.left > 0 && (entry.left -= dt) <= 0) entry.li.hidden = true;
      }

      // Runners: who to point at, name tags, and whether a victim is in reach.
      const w = window.innerWidth;
      const h = window.innerHeight;
      projector.view(camera, w, h);
      const eye = camera.position;
      const fx = camera.target[0]! - eye[0]!;
      const fy = camera.target[1]! - eye[1]!;
      const fz = camera.target[2]! - eye[2]!;
      const forward = Math.hypot(fx, fy, fz) || 1;
      let target = -1;
      let nearest = Infinity;
      let reach = false;
      for (let i = 0; i < SEATS; i++) {
        if (i === own || !(present & (1 << i))) continue;
        if (((hunters & (1 << i)) !== 0) === hunting) continue;
        const p = i * RUNNER_STRIDE + Runner.pos;
        const dx = floats[p]! - floats[at + Runner.pos]!;
        const dy = floats[p + 1]! - floats[at + Runner.pos + 1]!;
        const dz = floats[p + 2]! - floats[at + Runner.pos + 2]!;
        const far = Math.hypot(dx, dy, dz);
        if (far < nearest) {
          nearest = far;
          target = i;
        }
        if (!hunting || far > range) continue;
        const ex = floats[p]! - eye[0]!;
        const ey = floats[p + 1]! + 1 - eye[1]!;
        const ez = floats[p + 2]! - eye[2]!;
        if (ex * fx + ey * fy + ez * fz < 0.75 * forward * Math.hypot(ex, ey, ez)) continue;
        reach ||= visible(
          sim.solids,
          sim.solidCount,
          eye[0]!,
          eye[1]!,
          eye[2]!,
          eye[0]! + ex,
          eye[1]! + ey,
          eye[2]! + ez,
          false,
        );
      }
      if ((sight -= dt) <= 0) {
        sight = 0.1;
        seen = 0;
        for (let i = 0; i < SEATS; i++) {
          if (i === own || !(present & (1 << i))) continue;
          const p = i * RUNNER_STRIDE;
          const x = floats[p + Runner.pos]!;
          const y = floats[p + Runner.pos + 1]! + floats[p + Runner.height]! - 0.2;
          const z = floats[p + Runner.pos + 2]!;
          if (visible(sim.solids, sim.solidCount, eye[0]!, eye[1]!, eye[2]!, x, y, z))
            seen |= 1 << i;
        }
      }
      for (let i = 0; i < SEATS; i++) {
        const mark = marks[i]!;
        let show = playing && i !== own && (present & (1 << i)) !== 0;
        const p = i * RUNNER_STRIDE;
        const x = floats[p + Runner.pos]!;
        const y = floats[p + Runner.pos + 1]!;
        const z = floats[p + Runner.pos + 2]!;
        let off = false;
        if (show) {
          projector.point(x, y + floats[p + Runner.height]! + 0.3, z, 44);
          off = projector.off;
          // Off screen only the one to look for gets an arrow; on screen, what no wall hides.
          show = off ? i === target : (seen & (1 << i)) !== 0;
        }
        mark.node.show(show);
        if (!show) continue;
        mark.flag("off", off);
        const py = root.classList.contains("touching")
          ? clearOfThumbs(projector.x, projector.y, w, h)
          : projector.y;
        mark.flag("it", (hunters & (1 << i)) !== 0);
        mark.flag("target", i === target);
        mark.flag("left", off && projector.x < w * 0.2);
        mark.flag("right", off && projector.x > w * 0.8);
        mark.flag("low", off && py > h * 0.8);
        if (projector.x !== mark.x || py !== mark.y) {
          mark.x = projector.x;
          mark.y = py;
          mark.node.node.style.transform = `translate(${mark.x}px, ${mark.y}px)`;
        }
        if (off && projector.angle !== mark.angle) {
          mark.arrow.node.style.transform = `rotate(${(mark.angle = projector.angle)}deg)`;
        }
        const metres = Math.round(
          Math.hypot(x - floats[at + Runner.pos]!, z - floats[at + Runner.pos + 2]!),
        );
        if (metres !== mark.m) {
          mark.m = metres;
          mark.name.text(nameAt(i));
          mark.far.text(`${metres} m`);
        }
      }

      // Crosshair, lunge and grace.
      aim.show(playing || phase === Phase.lobby);
      const ready = floats[at + Runner.lunge]!;
      const charged = ready >= 1 ? 100 : Math.floor(ready * 100);
      if (charged !== shownCharge) {
        charge.style.strokeDashoffset = String(100 - (shownCharge = charged));
      }
      aimFlag("ready", charged >= 100);
      aimFlag("reach", playing && reach);
      hint.show(playing && reach);
      const left = floats[at + Runner.grace]!;
      const burning = playing && mode === Mode.lava && !hunting && left < 1;
      const step = burning ? Math.round(Math.max(0, left) * 100) : 100;
      grace.show(burning);
      burn.show(burning);
      if (step !== shownGrace) {
        shownGrace = step;
        graceBar.style.transform = `scaleX(${step / 100})`;
        burn.node.style.opacity = String((100 - step) / 100);
      }

      const offline = !(sim.status & Status.online);
      const message =
        session.notice || (offline && !session.online && !ui.menuOpen ? "Practice" : "");
      notice.show(message !== "");
      notice.text(message);
    },
  };
}

/** Kept ready, so that rows need no new strings. */
const PLACES = ["", "1", "2", "3", "4", "5", "6", "7", "8"];
