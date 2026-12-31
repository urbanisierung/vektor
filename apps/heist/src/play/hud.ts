/** The display in a match. The DOM is written only when a value changes. */
import type { Camera } from "@vektor/engine";
import {
  Match,
  Phase,
  Role,
  Seat,
  SEAT_STRIDE,
  SEATS,
  TERMINALS,
  terminals,
  Gun,
  GUN_STRIDE,
  TURRETS,
  GUNS_AT,
  doors,
  HATCH,
} from "@vektor/heist-wasm";
import { buzz, nameOf, type Session, type Sim } from "@vektor/shell";
import { NODES, nodeOperator } from "./controls";
import { createMap } from "./map";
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
  <div class="charge"><span>Laser</span><div class="bar"><i></i></div><em></em></div>
  <div class="charge emp"><span>EMP</span><div class="bar"><i></i></div><em></em></div>
  <div class="static" hidden></div>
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
  <p></p>
  <ul>${many(SEATS, () => `<li hidden><s></s><span></span><em></em></li>`)}</ul>
</section>
<section class="self panel" aria-label="Your drone" hidden>
  <div class="health"><span>Health</span><div class="bar"><i></i></div><b></b></div>
  <div class="cloak"><span>Cloak</span><div class="bar"><i></i></div><b></b></div>
  <div class="seen"><span><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M1 5Q8-2 15 5Q8 12 1 5Z"/><circle cx="8" cy="5" r="2"/></svg>Seen</span><div class="bar"><i></i></div><b></b></div>
</section>
<ol class="nodes" aria-label="Turrets and rovers" hidden>
  ${many(NODES, (i) => `<li><button type="button"><b>${i < TURRETS ? i + 1 : `R${i - TURRETS + 1}`}</b></button></li>`)}
</ol>
<ol class="feed" aria-live="polite">${many(FEED_LINES, () => "<li hidden></li>")}</ol>
<div class="banner" role="status" hidden><b></b><span></span></div>
<p class="hint" hidden></p>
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
  let shownSeat = -1;
  const label = (seat: number): string =>
    seat === sim.seat ? settings.name.trim() || "You" : names[seat] || `Player ${seat + 1}`;

  const role = field((v) => {
    el.dataset["role"] = v === Role.security ? "security" : "drone";
  });
  const clock = text(q(".clock b"), clockText);
  /** -1 calm, 0 alert, else seconds until the doors unlock. */
  const alarmText = text(q(".alarm"), (v) =>
    v < 0 ? "Normal" : v === 0 ? "Alert" : `Alert: doors locked ${v} s`,
  );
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
  const quota = q(".team p");
  /** Drones that must escape, times 16, plus drones in the round. */
  const escape = field((v) => {
    quota.textContent = v >= 16 ? `${v >> 4} of ${v & 15} must escape` : "";
  });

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
  const seenBar = fill(q(".seen .bar i"));
  const seenText = text(q(".seen b"), (v) => (v >= 100 ? "Spotted" : v > 0 ? `${v}%` : "Hidden"));
  const seenFull = flag(q(".seen"), "full");

  const cameraHidden = hide(q(".camera"));
  const cameraName = text(q(".tag strong"), (n) =>
    n < TURRETS ? `CAM ${n + 1}` : `ROVER ${n - TURRETS + 1}`,
  );
  const code = text(q(".tag .code"), timecode);
  /** Laser, then EMP. */
  const weapons = all(".charge").map((node) => {
    const bar = fill(node.querySelector<HTMLElement>(".bar i")!);
    const state = text(node.querySelector("em")!, (v) => (v ? "Ready" : "Charging"));
    const ready = flag(node, "ready");
    return (value: number): void => {
      bar(Math.round(value * 100));
      state(+(value >= 1));
      ready(+(value >= 1));
    };
  });
  const staticHidden = hide(q(".static"));

  const fpvHidden = hide(q(".fpv"));
  const horizon = q<HTMLElement>(".horizon");
  let horizonY = 1e9;
  let horizonRoll = 1e9;
  const altitude = text(q(".alt b"), (v) => (v / 10).toFixed(1));
  const speed = text(q(".speed b"), (v) => (v / 10).toFixed(1));

  const nodesHidden = hide(q(".nodes"));
  const nodeButtons = all(".nodes button").map((button, i) => {
    button.addEventListener("pointerup", () => (ui.node = 1 + i));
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
    map.ping(...terminals[i]!);
  };
  const watch = createWatcher((kind: EventKind, i: number) => {
    if (kind === "started") return pingTerminal(i);
    if (kind === "decrypted") {
      pingTerminal(i);
      post(`Terminal ${LETTERS[i]} decrypted`, false);
    } else if (kind === "down") {
      if (i === sim.seat) buzz([60, 40, 90]);
      post(`${label(i)} shot down`, false);
    } else if (kind === "escaped") {
      if (i === sim.seat) buzz([20, 40, 20]);
      post(`${label(i)} escaped`, false);
    } else if (kind === "alarm") post("Alarm: doors locked", true);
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
          `Click fires, ${key(special)} sends an EMP, right button zooms. Keys 1 to 0 or the wheel switch cameras, ${key(plan)} opens the floor plan.`,
          "RT fires. Bumpers switch cameras. View opens the floor plan.",
          "Drag to aim, hold Fire. Prev, Next or Map switch cameras.",
        ][device]!
      : [
          `Hover by a terminal for 8 s. ${key(up)} climbs, ${key(down)} sinks, ${key(special)} cloaks.`,
          "Hover by a terminal for 8 s. RT climbs, LT sinks, A cloaks.",
          "Hover by a terminal for 8 s. Left thumb flies, drag to look. Up, Down, Cloak.",
        ][device]!;
  });

  const results = q(".results");
  let shownResults = false;
  let lastHealth = 0;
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
  /** The roof vent above the atrium: the middle of the hatch. */
  const hatch = doors[HATCH]!;
  const vent = {
    x: (hatch.min[0] + hatch.max[0]) / 2,
    y: hatch.min[1],
    z: (hatch.min[2] + hatch.max[2]) / 2,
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
      // The own seat's label is the own name: going online moves the seat.
      if (sim.namesRevision !== shownNames || sim.seat !== shownSeat) {
        shownNames = sim.namesRevision;
        shownSeat = sim.seat;
        for (let i = 0; i < SEATS; i++) {
          names[i] = nameOf(sim, i);
          teamRows[i]!.name.textContent = label(i);
        }
      }
      clock(phase === Phase.countdown || phase === Phase.lobby ? ROUND_SECONDS : seconds);
      const alert = words[Match.alert]!;
      alarm(alert);
      const locked = Math.ceil(words[Match.lock]! / TICKS);
      alarmText(locked > 0 ? locked : alert ? 0 : -1);
      if (session.notice !== shownNotice) {
        shownNotice = session.notice;
        notice.textContent = shownNotice;
        notice.hidden = !shownNotice;
      }

      for (let i = 0; i < TERMINALS; i++) terminalRows[i]!(words[Match.terminals + i]!);
      const count = decrypted(words);
      goal(count);
      open(+(count >= NEEDED));
      let flyers = 0;
      for (let i = 0; i < SEATS; i++) {
        const row = teamRows[i]!;
        const drone = droneState(floats, words, i);
        row.hidden(+(drone === DroneState.absent));
        row.state(drone);
        row.own(+(i === sim.seat));
        if (drone !== DroneState.absent) flyers++;
      }
      escape(words[Match.needed]! * 16 + flyers);

      self(+(side !== Role.drone));
      if (side === Role.drone) {
        const health = flying ? Math.ceil(floats[own + Seat.health]! * 100) : 0;
        if (health < lastHealth && health > 0) buzz(30);
        lastHealth = health;
        healthBar(health);
        healthText(health);
        const active = floats[own + Seat.cloaked]! > 0;
        const ready = floats[own + Seat.cloak]!;
        const charge = active ? -1 : ready >= 1 ? 101 : Math.round(ready * 100);
        cloakBar(active || ready >= 1 ? 100 : Math.round(ready * 100));
        cloakText(charge);
        cloaked(+active);
        const seen = flying ? Math.round(floats[own + Seat.seen]! * 100) : 0;
        seenBar(seen);
        seenText(seen);
        seenFull(+(seen >= 100));
      }

      const node = Math.min(floats[own + Seat.node]!, NODES - 1);
      cameraHidden(+!security);
      nodesHidden(+!security);
      if (security) {
        cameraName(node);
        code(Math.max(0, ROUND_SECONDS - seconds));
        weapons[0]!(floats[GUNS_AT + node * GUN_STRIDE + Gun.ready]!);
        weapons[1]!(floats[GUNS_AT + node * GUN_STRIDE + Gun.emp]!);
        staticHidden(+(ui.cut <= 0));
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
      const narrow = width < 700 && height > width;
      const margin = narrow ? 26 : 44;
      // Upright phones have the team and the plan up there too.
      const low = height < 500;
      const top = narrow ? 340 : low ? (ui.touch ? 112 : 90) : 170;
      // A phone held sideways has no room for a wide band under the markers.
      const bottom = ui.touch ? (low && !narrow ? 140 : 260) : 175;
      for (let i = 0; i <= TERMINALS; i++) {
        const mark = marks[i]!;
        const isVent = i === TERMINALS;
        const show = !ui.map && playing && (!isVent || count >= NEEDED);
        mark.shown(+!show);
        if (!show) continue;
        const at = terminals[i];
        const x = at ? at[0] : vent.x;
        const y = at ? at[1] + 0.5 : vent.y;
        const z = at ? at[2] : vent.z;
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
      if (phase === Phase.lobby) message = ui.lesson ? 0 : 1;
      else if (phase === Phase.countdown) message = 100 + Math.max(1, seconds);
      else if (playing && side === Role.drone) {
        if (state === DroneState.down) message = 2;
        else if (state === DroneState.escaped) message = ui.lesson ? 0 : 3;
        else if (floats[own + Seat.stunned]) message = 4;
      }
      bannerShow(message);

      const hinting = playing && !ui.lesson && !ui.map && seconds > ROUND_SECONDS - HINT_SECONDS;
      hintHidden(+!hinting);
      if (hinting) {
        const pad = !ui.touch && navigator.getGamepads().some((p) => p !== null);
        hintText((security ? 3 : 0) + (ui.touch ? 2 : pad ? 1 : 0));
      }

      const over = phase === Phase.results;
      if (over !== shownResults) {
        shownResults = over;
        if (over) {
          fillResults();
          buzz(80);
        }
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
