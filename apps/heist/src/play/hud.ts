/** The display in a match. The DOM is written only when a value changes. */
import type { Camera } from "@vektor/engine";
import {
  Match,
  Phase,
  Role,
  Rover,
  ROVER_STRIDE,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  SEATS,
  TERMINALS,
  TERMINALS_AT,
  Turret,
  TURRET_STRIDE,
  TURRETS,
  TURRETS_AT,
} from "@vektor/heist-wasm";
import { nameOf, type Session, type Sim } from "@vektor/shell";
import { NODES, nodeOperator } from "./controls";
import { boundsOf, createMap } from "./map";
import { createProjector } from "./project";
import { keyName, type Settings } from "./settings";
import {
  clockText,
  createWatcher,
  decrypted,
  DroneState,
  droneState,
  type EventKind,
  LETTERS,
  NEEDED,
  tally,
  TICKS,
  timecode,
} from "./state";
import { ui } from "./ui";
import "./hud.css";

const FEED_LINES = 4;
const FEED_SECONDS = 5;
const HINT_SECONDS = 20;
const ROUND_SECONDS = 240;
/** Metres beyond which a marker is dimmed. */
const FAR = 16;
const STATE_TEXT = ["", "Alive", "Down", "Escaped"] as const;

const key = (codes: string[]): string => keyName(codes[0] ?? "");

const many = (n: number, html: (i: number) => string): string =>
  Array.from({ length: n }, (_, i) => html(i)).join("");

const TEMPLATE = `
<div class="camera" hidden>
  <div class="scan"></div>
  <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
  <div class="cross"><i></i><i></i><i></i><i></i></div>
  <div class="charge"><div class="bar"><i></i></div><span></span></div>
  <div class="tag"><b><s></s>REC</b><strong></strong><span class="code"></span></div>
</div>
<div class="fpv" hidden>
  <div class="horizon"><i></i><i></i></div>
  <div class="reticle"></div>
  <div class="gauge alt"><span>ALT</span><b></b></div>
  <div class="gauge speed"><span>M/S</span><b></b></div>
</div>
<div class="marks">
  ${many(TERMINALS, (i) => `<div class="mark" hidden><i>${LETTERS[i]}</i><span></span></div>`)}
  <div class="mark vent" hidden><i><em></em></i><span></span></div>
</div>
<header class="top">
  <div class="clock"><b></b><span class="alarm">Normal</span></div>
  <p class="notice" aria-live="polite" hidden></p>
</header>
<section class="terminals panel" aria-label="Terminals">
  <ul>${many(TERMINALS, (i) => `<li><b>${LETTERS[i]}</b><div class="bar"><i></i></div><span></span></li>`)}</ul>
  <p></p>
</section>
<section class="team panel" aria-label="Drones">
  <h2>Drones</h2>
  <ul>${many(SEATS, () => `<li hidden><s></s><span></span><em></em></li>`)}</ul>
</section>
<section class="self panel" aria-label="Your drone" hidden>
  <div class="health"><span>Health</span><div class="bar"><i></i></div><b></b></div>
  <div class="cloak"><span>Cloak</span><div class="bar"><i></i></div><b></b></div>
</section>
<ol class="nodes" aria-label="Turrets and rovers" hidden>
  ${many(NODES, (i) => `<li><button type="button"><b>${i < TURRETS ? i + 1 : `R${i - TURRETS + 1}`}</b></button></li>`)}
</ol>
<ol class="feed" aria-live="polite">${many(FEED_LINES, () => "<li hidden></li>")}</ol>
<div class="banner" role="status" hidden><b></b><span></span></div>
<p class="hint" hidden></p>
<button type="button" class="pausebutton" aria-label="Pause">II</button>
<section class="results panel" role="dialog" aria-label="Results" hidden>
  <p class="kicker">Round over</p><h2></h2><p class="summary"></p>
  <table><thead><tr><th>Name</th><th>Side</th><th>Result</th></tr></thead><tbody></tbody></table>
  <p class="next">The next round starts shortly.</p>
</section>`;

/** Writes only when the number changes. */
function field(write: (v: number) => void): (v: number) => void {
  let last = Number.NaN;
  return (v) => {
    if (v === last) return;
    last = v;
    write(v);
  };
}

export function createHud(root: HTMLElement, sim: Sim, session: Session, settings: Settings) {
  const doc = root.ownerDocument;
  const el = doc.createElement("div");
  el.className = "hud";
  el.hidden = true;
  el.innerHTML = TEMPLATE;
  root.append(el);
  const q = <T extends Element = HTMLElement>(s: string): T => el.querySelector(s) as unknown as T;
  const all = (s: string): HTMLElement[] => [...el.querySelectorAll<HTMLElement>(s)];
  const map = createMap(el, sim);

  const hide = (node: HTMLElement) => field((v) => (node.hidden = v !== 0));
  const text = (node: Element, format: (v: number) => string) =>
    field((v) => (node.textContent = format(v)));
  const flag = (node: Element, name: string) => field((v) => node.classList.toggle(name, v !== 0));
  const fill = (node: HTMLElement) => field((v) => (node.style.scale = `${v / 100} 1`));

  const names = Array.from({ length: SEATS }, () => "");
  let shownNames = -1;
  const label = (seat: number): string =>
    seat === sim.seat ? settings.name.trim() || "You" : names[seat] || `Player ${seat + 1}`;

  const role = field((v) => {
    el.dataset["role"] = v === Role.security ? "security" : "drone";
  });
  const clock = text(q(".clock b"), clockText);
  const alarmText = text(q(".alarm"), (v) => (v ? "Alert: doors locked" : "Normal"));
  const alarm = flag(el, "alert");
  const notice = q(".notice");
  let shownNotice = "";

  const terminalRows = all(".terminals li").map((li) => {
    const bar = fill(li.querySelector<HTMLElement>(".bar i")!);
    const state = text(li.querySelector("span")!, (v) =>
      v >= 100 ? "Done" : v > 0 ? `${v}%` : "Locked",
    );
    const done = flag(li, "done");
    const busy = flag(li, "busy");
    return (percent: number): void => {
      bar(percent);
      state(percent);
      done(+(percent >= 100));
      busy(+(percent > 0 && percent < 100));
    };
  });
  const goal = text(q(".terminals p"), (n) =>
    n >= NEEDED ? "Roof vent open" : `${n} of ${NEEDED} decrypted`,
  );
  const open = flag(q(".terminals"), "open");

  const teamRows = all(".team li").map((li) => {
    const name = li.querySelector("span")!;
    const state = li.querySelector("em")!;
    return {
      name,
      hidden: hide(li),
      state: field((v) => {
        li.dataset["state"] = String(v);
        state.textContent = STATE_TEXT[v]!;
      }),
      own: flag(li, "own"),
    };
  });

  const self = hide(q(".self"));
  const healthBar = fill(q(".health .bar i"));
  const healthText = text(q(".health b"), String);
  const cloakBar = fill(q(".cloak .bar i"));
  /** 0..100 recharged, 101 ready, -1 cloaked. */
  const cloakText = text(q(".cloak b"), (v) =>
    v < 0 ? "Active" : v > 100 ? "Ready" : v > 0 ? `${v}%` : "Charging",
  );
  const cloaked = flag(q(".cloak"), "active");

  const cameraHidden = hide(q(".camera"));
  const cameraName = text(q(".tag strong"), (n) =>
    n < TURRETS ? `CAM ${n + 1}` : `ROVER ${n - TURRETS + 1}`,
  );
  const code = text(q(".tag .code"), timecode);
  const chargeBar = fill(q(".charge .bar i"));
  const chargeText = text(q(".charge span"), (v) => (v ? "Ready" : "Charging"));
  const charged = flag(q(".charge"), "ready");

  const fpvHidden = hide(q(".fpv"));
  const horizon = q<HTMLElement>(".horizon");
  let horizonY = 1e9;
  let horizonRoll = 1e9;
  const altitude = text(q(".alt b"), (v) => (v / 10).toFixed(1));
  const speed = text(q(".speed b"), (v) => (v / 10).toFixed(1));

  const nodesHidden = hide(q(".nodes"));
  const nodeButtons = all(".nodes button").map((button, i) => {
    button.addEventListener("click", () => (ui.node = 1 + i));
    return field((v) => {
      button.classList.toggle("own", v === 1);
      button.classList.toggle("taken", v === 2);
      button.setAttribute("aria-pressed", String(v === 1));
      button.setAttribute(
        "aria-label",
        `${i < TURRETS ? `Camera ${i + 1}` : `Rover ${i - TURRETS + 1}`}${v === 2 ? ", taken" : ""}`,
      );
    });
  });

  const feed = all(".feed li").map((li) => ({ li, left: 0 }));
  let nextLine = 0;
  const post = (message: string, alert: boolean): void => {
    const line = feed[nextLine]!;
    nextLine = (nextLine + 1) % FEED_LINES;
    line.li.textContent = message;
    line.li.classList.toggle("alert", alert);
    line.li.hidden = false;
    line.left = FEED_SECONDS;
    line.li.parentElement!.append(line.li); // newest at the bottom
  };
  const pingTerminal = (i: number): void => {
    const at = TERMINALS_AT + i * 3;
    map.ping(sim.floats[at]!, sim.floats[at + 1]!, sim.floats[at + 2]!);
  };
  const watch = createWatcher((kind: EventKind, i: number) => {
    if (kind === "started") return pingTerminal(i);
    if (kind === "decrypted") {
      pingTerminal(i);
      post(`Terminal ${LETTERS[i]} decrypted`, false);
    } else if (kind === "down") post(`${label(i)} shot down`, false);
    else if (kind === "escaped") post(`${label(i)} escaped`, false);
    else if (kind === "alarm") post("Alarm: doors locked", true);
    else post("Roof vent open", false);
  });

  const banner = q(".banner");
  const bannerTitle = banner.querySelector("b")!;
  const bannerText = banner.querySelector("span")!;
  /** See `bannerKind`: 0 none, 1 lobby, 2 down, 3 escaped, 4 stunned, 100 + seconds countdown. */
  const bannerShow = field((v) => {
    banner.hidden = v === 0;
    banner.classList.toggle("count", v >= 100);
    const [title, line] =
      v >= 100
        ? [String(v - 100), "Get ready"]
        : ([
            ["", ""],
            ["Waiting", "The round starts when players are ready."],
            ["Drone down", "Watching until the round ends."],
            ["Escaped", "You are out. Watch the others."],
            ["Stunned", "Controls are offline."],
          ][v] as [string, string]);
    bannerTitle.textContent = title;
    bannerText.textContent = line;
  });

  const hint = q(".hint");
  const hintHidden = hide(hint);
  const hintText = field((v) => {
    const { map: plan, up, down, special } = settings.bindings;
    const security = v >= 3;
    const device = v % 3; // 0 keys, 1 gamepad, 2 touch
    hint.textContent = security
      ? [
          `Click to fire. Keys 1 to 0 or the wheel switch cameras. ${key(plan)} opens the floor plan.`,
          "RT fires. Bumpers switch cameras. View opens the floor plan.",
          "Drag to aim. Tap Fire. Map lets you pick a camera.",
        ][device]!
      : [
          `Hover by a terminal for 8 s. ${key(up)} climbs, ${key(down)} sinks, ${key(special)} cloaks.`,
          "Hover by a terminal for 8 s. RT climbs, LT sinks, A cloaks.",
          "Hover by a terminal for 8 s. Stick flies, drag to turn.",
        ][device]!;
  });
  q(".pausebutton").addEventListener("click", () => (ui.wantMenu = true));

  const results = q(".results");
  let shownResults = false;
  const fillResults = (): void => {
    const { floats, words } = sim;
    const winner = words[Match.winner]!;
    const { escaped, drones, needed } = tally(floats, words);
    q(".results h2").textContent = winner === Role.drone ? "Drones win" : "Security wins";
    q(".results .summary").textContent =
      `${escaped} of ${drones} drones escaped, ${needed} needed. ` +
      `${decrypted(words)} of ${TERMINALS} terminals decrypted.`;
    results.dataset["winner"] = winner === Role.drone ? "drone" : "security";
    const rows: HTMLElement[] = [];
    for (let i = 0; i < SEATS; i++) {
      const side = floats[i * SEAT_STRIDE + Seat.role]!;
      if (side === Role.none) continue;
      const tr = doc.createElement("tr");
      const state = droneState(floats, words, i);
      tr.classList.toggle("won", side === winner);
      tr.classList.toggle("own", i === sim.seat);
      for (const value of [
        label(i),
        side === Role.drone ? "Drone" : "Security",
        side === Role.security
          ? "On watch"
          : state === DroneState.alive
            ? "Inside"
            : STATE_TEXT[state]!,
      ])
        tr.appendChild(doc.createElement("td")).textContent = value;
      rows.push(tr);
    }
    q(".results tbody").replaceChildren(...rows);
  };

  const projector = createProjector();
  const marks = all(".mark").map((node) => {
    const tip = node.querySelector("i")!;
    const arrow = node.querySelector<HTMLElement>("em");
    let x = -1;
    let y = -1;
    let angle = -999;
    const shown = hide(node);
    const distance = text(node.querySelector("span")!, (m) => `${m} m`);
    const off = flag(node, "off");
    const dim = flag(node, "dim");
    const done = flag(node, "done");
    const busy = flag(node, "busy");
    return {
      shown,
      set(metres: number, isDone: boolean, isBusy: boolean, width: number, height: number): void {
        if (projector.x !== x || projector.y !== y) {
          x = projector.x;
          y = projector.y;
          node.style.translate = `${x}px ${y}px`;
        }
        distance(Math.round(metres));
        off(+projector.off);
        dim(+(isDone || (metres > FAR && !isBusy)));
        done(+isDone);
        busy(+isBusy);
        if (!arrow) return;
        const next = projector.off
          ? Math.round((Math.atan2(x - width / 2, height / 2 - y) * 36) / (2 * Math.PI)) * 10
          : 180;
        if (next !== angle) {
          angle = next;
          tip.style.rotate = `${angle}deg`;
        }
      },
    };
  });
  const bounds = boundsOf(sim.solids, sim.solidCount);
  /** The roof vent above the atrium. The sim does not export it: the middle of the roof. */
  const vent = {
    x: (bounds.minX + bounds.maxX) / 2,
    y: bounds.top,
    z: (bounds.minZ + bounds.maxZ) / 2,
  };

  let shown = false;
  let width = 0;
  let height = 0;
  const resize = (): void => {
    width = root.clientWidth;
    height = root.clientHeight;
  };
  addEventListener("resize", resize);

  return {
    map,
    vent,
    ping: map.ping,
    /** Once per frame, after the camera is in place. */
    update(camera: Pick<Camera, "position" | "target" | "fov">, dt: number): void {
      const on = !ui.menuOpen;
      if (on !== shown) {
        shown = on;
        el.hidden = !on;
        resize();
      }
      const { floats, words } = sim;
      watch(floats, words);
      map.update(on);
      if (!on) return;
      const phase = words[Match.phase]!;
      const own = sim.seat * SEAT_STRIDE;
      const side = floats[own + Seat.role]!;
      const state = droneState(floats, words, sim.seat);
      const security = side === Role.security;
      const flying = state === DroneState.alive;
      const playing = phase === Phase.playing;
      const seconds = Math.ceil(words[Match.ticksLeft]! / TICKS);
      role(side);
      if (sim.namesRevision !== shownNames) {
        shownNames = sim.namesRevision;
        for (let i = 0; i < SEATS; i++) {
          names[i] = nameOf(sim, i);
          teamRows[i]!.name.textContent = label(i);
        }
      }
      clock(phase === Phase.countdown || phase === Phase.lobby ? ROUND_SECONDS : seconds);
      const alert = words[Match.alert]!;
      alarm(alert);
      alarmText(alert);
      if (session.notice !== shownNotice) {
        shownNotice = session.notice;
        notice.textContent = shownNotice;
        notice.hidden = !shownNotice;
      }

      for (let i = 0; i < TERMINALS; i++) terminalRows[i]!(words[Match.terminals + i]!);
      const count = decrypted(words);
      goal(count);
      open(+(count >= NEEDED));
      for (let i = 0; i < SEATS; i++) {
        const row = teamRows[i]!;
        const drone = droneState(floats, words, i);
        row.hidden(+(drone === DroneState.absent));
        row.state(drone);
        row.own(+(i === sim.seat));
      }

      self(+(side !== Role.drone));
      if (side === Role.drone) {
        const health = flying ? Math.ceil(floats[own + Seat.health]! * 100) : 0;
        healthBar(health);
        healthText(health);
        const active = floats[own + Seat.cloaked]! > 0;
        const ready = floats[own + Seat.cloak]!;
        const charge = active ? -1 : ready >= 1 ? 101 : Math.round(ready * 100);
        cloakBar(active || ready >= 1 ? 100 : Math.round(ready * 100));
        cloakText(charge);
        cloaked(+active);
      }

      const node = Math.min(floats[own + Seat.node]!, NODES - 1);
      cameraHidden(+!security);
      nodesHidden(+!security);
      if (security) {
        cameraName(node);
        code(Math.max(0, ROUND_SECONDS - seconds));
        const ready =
          node < TURRETS
            ? floats[TURRETS_AT + node * TURRET_STRIDE + Turret.ready]!
            : floats[ROVERS_AT + (node - TURRETS) * ROVER_STRIDE + Rover.ready]!;
        chargeBar(Math.round(ready * 100));
        chargeText(+(ready >= 1));
        charged(+(ready >= 1));
        for (let i = 0; i < NODES; i++) {
          const operator = nodeOperator(floats, i);
          nodeButtons[i]!(i === node ? 1 : operator && operator !== sim.seat + 1 ? 2 : 0);
        }
      }

      const onboard = !security && ui.onboard && flying;
      fpvHidden(+!onboard);
      if (onboard) {
        const at = own + Seat.rot;
        const x = floats[at]!;
        const y = floats[at + 1]!;
        const z = floats[at + 2]!;
        const w = floats[at + 3]!;
        const roll = ui.calm
          ? 0
          : Math.round((Math.atan2(2 * (x * y + z * w), 1 - 2 * (x * x + z * z)) * 180) / Math.PI);
        const offset = Math.round((Math.tan(ui.pitch) * height) / 2 / Math.tan(camera.fov / 2));
        if (roll !== horizonRoll || offset !== horizonY) {
          horizonRoll = roll;
          horizonY = offset;
          horizon.style.transform = `translateY(${offset}px) rotate(${-roll}deg)`;
        }
        altitude(Math.round(floats[own + Seat.pos + 1]! * 10));
        speed(
          Math.round(
            Math.hypot(
              floats[own + Seat.vel]!,
              floats[own + Seat.vel + 1]!,
              floats[own + Seat.vel + 2]!,
            ) * 10,
          ),
        );
      }

      // Markers, seen from the drone or the camera.
      const fromDrone = side === Role.drone && flying;
      const ex = fromDrone ? floats[own + Seat.pos]! : camera.position[0]!;
      const ey = fromDrone ? floats[own + Seat.pos + 1]! : camera.position[1]!;
      const ez = fromDrone ? floats[own + Seat.pos + 2]! : camera.position[2]!;
      projector.view(camera, width, height);
      const narrow = width < 700;
      const margin = narrow ? 26 : 44;
      // Upright phones have the team and the plan up there too.
      const top = narrow ? 340 : height < 500 ? 90 : 170;
      const bottom = ui.touch ? 260 : 150;
      for (let i = 0; i <= TERMINALS; i++) {
        const mark = marks[i]!;
        const isVent = i === TERMINALS;
        const show = !ui.map && playing && (!isVent || count >= NEEDED);
        mark.shown(+!show);
        if (!show) continue;
        const at = TERMINALS_AT + i * 3;
        const x = isVent ? vent.x : floats[at]!;
        const y = isVent ? vent.y : floats[at + 1]! + 0.5;
        const z = isVent ? vent.z : floats[at + 2]!;
        projector.point(x, y, z, margin, top, bottom);
        const percent = isVent ? 0 : words[Match.terminals + i]!;
        // Done terminals off the picture only clutter the edges.
        if (percent >= 100 && projector.off) {
          mark.shown(1);
          continue;
        }
        mark.set(
          Math.hypot(x - ex, y - ey, z - ez),
          percent >= 100,
          isVent || (percent > 0 && percent < 100),
          width,
          height,
        );
      }

      for (let i = 0; i < FEED_LINES; i++) {
        const line = feed[i]!;
        if (line.left > 0 && (line.left -= dt) <= 0) line.li.hidden = true;
      }

      let message = 0;
      if (phase === Phase.lobby) message = 1;
      else if (phase === Phase.countdown) message = 100 + Math.max(1, seconds);
      else if (playing && side === Role.drone) {
        if (state === DroneState.down) message = 2;
        else if (state === DroneState.escaped) message = 3;
        else if (floats[own + Seat.stunned]) message = 4;
      }
      bannerShow(message);

      const hinting = playing && !ui.map && seconds > ROUND_SECONDS - HINT_SECONDS;
      hintHidden(+!hinting);
      if (hinting) {
        const pad = !ui.touch && navigator.getGamepads().some((p) => p !== null);
        hintText((security ? 3 : 0) + (ui.touch ? 2 : pad ? 1 : 0));
      }

      const over = phase === Phase.results;
      if (over !== shownResults) {
        shownResults = over;
        if (over) fillResults();
        results.hidden = !over;
        el.classList.toggle("over", over);
      }
    },
    destroy(): void {
      removeEventListener("resize", resize);
      map.destroy();
      el.remove();
    },
  };
}
