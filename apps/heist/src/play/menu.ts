/** Title, pause, how to play and settings. Works with the mouse, the keyboard or a gamepad alone. */
import type { Tier } from "@vektor/engine";
import {
  createPartyPanel,
  isPhone,
  learned,
  type PadPrefs,
  padPrefs,
  type Session,
  setPadPrefs,
  type Sim,
  Status,
} from "@vektor/shell";
import { deadzone, Pad } from "./controls";
import {
  type Action,
  ACTIONS,
  defaultSettings,
  keyName,
  saveSettings,
  sideOption,
  type Settings,
  type Side,
} from "./settings";
import type { Kind } from "./learn";
import { ui } from "./ui";
import "./menu.css";

const LABELS: Record<Action, string> = {
  forward: "Forward",
  back: "Back",
  left: "Left",
  right: "Right",
  up: "Climb",
  down: "Sink",
  special: "Cloak / EMP",
  fire: "Fire (also left mouse)",
  view: "Onboard view",
  map: "Floor plan",
  next: "Next camera",
  previous: "Previous camera",
  pause: "Pause",
};

/** Delay before a held direction repeats, then the interval. */
const REPEAT = 0.4;
const REPEAT_NEXT = 0.11;

export interface MenuCallbacks {
  /** The menu closed into the game: from a click or key press, so the mouse may be taken. */
  resume(): void;
  volume?(volume: number): void;
  /** A lesson begins, or it is over. */
  lesson(kind: Kind | null): void;
  /** Shows the page of keys. */
  keys(): void;
}

export type Screen = "title" | "room" | "pause" | "how" | "learn" | "settings";

const firstKey = (bindings: Settings["bindings"], a: Action): string =>
  keyName(bindings[a][0] ?? "") || "unset";

const choice = (name: string, label: string, options: readonly (readonly [string, string])[]) =>
  `<div class="field"><span id="m-${name}">${label}</span>
  <div class="choice" role="group" aria-labelledby="m-${name}" data-choice="${name}">${options
    .map(([value, text]) => `<button type="button" value="${value}">${text}</button>`)
    .join("")}</div></div>`;

const template = (phone: boolean): string => `
<div class="card">
  <section data-screen="title">
    <p class="kicker">The museum, after midnight</p>
    <h1>Drone Heist</h1>
    <p class="lead">Four drones steal the data. Security shoots them down.</p>
    <button type="button" class="play primary">Play solo</button>
    <button type="button" class="learn" data-go="learn">Learn to play</button>
    ${choice("side", "Side", [
      ["drone", "Drone"],
      ["security", "Security"],
      ["any", "Take turns"],
    ])}
    ${choice("skill", "Bots", [
      ["0", "Easy"],
      ["1", "Normal"],
      ["2", "Hard"],
    ])}
    <div class="pair net">
      <button type="button" class="online">Play online</button>
      <button type="button" class="friends" data-go="room">Play with friends</button>
    </div>
    <div class="pair">
      <button type="button" data-go="how">How to play</button>
      <button type="button" data-go="settings">Settings</button>
    </div>
    <p class="notice" aria-live="polite"></p>
  </section>
  <section data-screen="room">
    <h2>Private room</h2>
    <p class="lead">Computer players take the empty places.</p>
    <div class="friendly"></div>
    <button type="button" class="leave primary">Back</button>
  </section>
  <section data-screen="pause">
    <h2>Paused</h2>
    <p class="lead live">The round goes on without you.</p>
    <button type="button" class="resume primary">Resume</button>
    <button type="button" class="learn" data-go="learn">Learn to play</button>
    <button type="button" class="friends" data-go="room">Private room</button>
    <button type="button" data-go="how">How to play</button>
    <button type="button" data-go="settings">Settings</button>
    <button type="button" class="quit">Back to title</button>
    <p class="notice" aria-live="polite"></p>
  </section>
  <section data-screen="learn">
    <h2>Learn to play</h2>
    <p class="lead">Alone in the museum, one thing at a time. Each side takes about three minutes.</p>
    <button type="button" class="primary" data-learn="drone">Fly a drone</button>
    <button type="button" data-learn="security">Guard the museum</button>
    <button type="button" class="leave">Back</button>
  </section>
  <section data-screen="how">
    <h2>How to play</h2>
    <p>A round lasts 4 minutes. Drones win when at least half of them escape, otherwise security wins.</p>
    <div class="sides">
      <div class="drones">
        <h3>Drones</h3>
        <ul>
          <li>Hover within 2 m of a terminal for 8 seconds to decrypt it.</li>
          <li>Decrypt 3 of 5 and the roof vent opens. Fly out through it.</li>
          <li>Cloak hides you for 3 seconds, then recharges for 12.</li>
          <li>Air vents are too small for rovers.</li>
        </ul>
        <p class="keys kb" data-keys="drone"></p>
        <p class="keys tc">Left thumb flies, drag to look. Up, Down and Cloak under the right thumb; View, Map and Pause at the top.</p>
      </div>
      <div class="guards">
        <h3>Security</h3>
        <ul>
          <li>Switch between 8 ceiling turrets and 2 rovers: <span class="kb">keys 1 to 0, the wheel</span><span class="tc">Prev, Next</span> or the floor plan.</li>
          <li>Shoot the drones down with the laser. The EMP stuns them.<span class="kb"> The right mouse button zooms.</span></li>
          <li>Terminals ping the floor plan when a drone starts or finishes.</li>
          <li>An alarm locks the doors.</li>
        </ul>
        <p class="keys kb" data-keys="security"></p>
        <p class="keys tc">Drag to aim, hold Fire, EMP when charged. Prev, Next and Map switch cameras; a rover drives with the left thumb.</p>
      </div>
    </div>
    <button type="button" class="keys-all">All controls</button>
    <button type="button" class="leave primary">Back</button>
  </section>
  <section data-screen="settings">
    <h2>Settings</h2>
    <label class="field"><span>Name</span><input class="name" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Player"></label>
    <label class="field"><span>Volume</span><input class="volume" type="range" min="0" max="100" step="5"></label>
    <label class="field"><span>Look speed</span><input class="sensitivity" type="range" min="20" max="300" step="10"></label>
    ${choice("invert", "Invert Y", [
      ["0", "Off"],
      ["1", "On"],
    ])}
    ${choice("tier", "Quality", [
      ["", "Auto"],
      ...(phone ? [["phone", "Phone"] as const] : []),
      ["low", "Low"],
      ["medium", "Medium"],
      ["high", "High"],
      ["ultra", "Ultra"],
    ])}
    <button type="button" class="apply" hidden>Apply quality and reload</button>
    <div class="padrows" hidden>
      ${choice("padsize", "Controls size", [
        ["small", "Small"],
        ["medium", "Medium"],
        ["large", "Large"],
      ])}
      ${choice("padhand", "Buttons on", [
        ["right", "Right"],
        ["left", "Left"],
      ])}
    </div>
    <div class="kb">
    <h3>Keys</h3>
    <ul class="bindings"></ul>
    <button type="button" class="defaults">Restore default keys</button>
    <p class="hint">Gamepad: left stick moves, right stick looks, RT and LT climb and sink (RT fires for security), A cloak or EMP, bumpers switch cameras, Y onboard view, View floor plan, Start pause.</p>
    </div>
    <button type="button" class="leave primary">Back</button>
  </section>
</div>`;

export function createMenu(
  root: HTMLElement,
  settings: Settings,
  session: Session,
  sim: Pick<Sim, "solo" | "status">,
  callbacks: MenuCallbacks,
  offline = false,
) {
  const doc = root.ownerDocument;
  const el = doc.createElement("div");
  el.className = "menu";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Drone Heist menu");
  const phone = isPhone();
  el.innerHTML = template(phone);
  root.append(el);
  const q = <T extends HTMLElement = HTMLElement>(s: string): T => el.querySelector<T>(s)!;
  const all = <T extends HTMLElement = HTMLElement>(s: string): T[] => [
    ...el.querySelectorAll<T>(s),
  ];
  const name = q<HTMLInputElement>(".name");
  const volume = q<HTMLInputElement>(".volume");
  const sensitivity = q<HTMLInputElement>(".sensitivity");
  const apply = q<HTMLButtonElement>(".apply");
  const abort = new AbortController();
  const { signal } = abort;

  const { party } = session;
  let screen: Screen = "title";
  /** Where "Back" leads from the sub screens. */
  let home: Screen = "title";
  let capturing: Action | null = null;
  let openedAt = 0;
  let chosenTier: string = settings.tier ?? "";
  let shownNotice = "";

  const keys = new Map<Action, HTMLButtonElement>();
  for (const action of ACTIONS) {
    const li = q(".bindings").appendChild(doc.createElement("li"));
    li.appendChild(doc.createElement("span")).textContent = LABELS[action];
    const button = li.appendChild(doc.createElement("button"));
    button.type = "button";
    button.addEventListener("click", () => {
      showKeys();
      capturing = action;
      button.textContent = "Press a key…";
    });
    keys.set(action, button);
  }
  function showKeys(): void {
    for (const [action, button] of keys) {
      button.textContent = settings.bindings[action].map(keyName).join(", ") || "Not set";
      button.setAttribute("aria-label", `${LABELS[action]}: ${button.textContent}`);
    }
    const keyed = settings.bindings;
    const move = `${firstKey(keyed, "forward")} ${firstKey(keyed, "left")} ${firstKey(keyed, "back")} ${firstKey(keyed, "right")}`;
    q('[data-keys="drone"]').textContent =
      `${move} fly, mouse aims, ${firstKey(keyed, "up")} climbs, ${firstKey(keyed, "down")} sinks, ${firstKey(keyed, "special")} cloaks, ${firstKey(keyed, "view")} onboard view.`;
    q('[data-keys="security"]').textContent =
      `Mouse aims, click fires, ${firstKey(keyed, "special")} EMP, ${firstKey(keyed, "map")} floor plan, ${move} drive a rover.`;
  }

  const show = (next: Screen): void => {
    screen = next;
    capturing = null;
    showKeys();
    el.classList.toggle("touch", ui.touch);
    q(".padrows").hidden = !(ui.touch || phone);
    for (const s of all("section")) s.hidden = s.dataset["screen"] !== next;
    el.dataset["screen"] = next;
    if (next === "room") panel?.update();
    q(".card").scrollTop = 0;
    q(`[data-screen="${next}"] .primary:not([hidden] *, [hidden])`)?.focus({ preventScroll: true });
  };
  const open = (pause: boolean): void => {
    if (!pause && ui.lesson) {
      ui.lesson = false;
      callbacks.lesson(null);
    }
    // Offered first until one side was learned.
    const first = !learned("heist-drone") && !learned("heist-security");
    for (const b of all(".learn")) b.classList.toggle("first", first);
    ui.menuOpen = true;
    ui.title = !pause;
    ui.map = false;
    ui.wantMenu = false;
    session.paused = true;
    openedAt = performance.now();
    home = pause ? "pause" : party?.code ? "room" : "title";
    q('[data-screen="room"] > .leave').hidden = home === "room";
    q('[data-screen="pause"] .friends').hidden = !party?.code;
    q(".quit").textContent = party?.code ? "Leave the room" : "Back to title";
    q(".live").hidden = !(sim.status & Status.online);
    el.hidden = false;
    show(home);
  };
  const close = (): void => {
    ui.menuOpen = ui.title = false;
    session.paused = false;
    el.hidden = true;
    (doc.activeElement as HTMLElement | null)?.blur();
    callbacks.resume();
  };
  const back = (): void => {
    if (screen !== home) show(home);
    else if (home === "pause") close();
  };

  /** A row of buttons of which one is pressed. */
  const bindChoice = (key: string, value: string, set: (value: string) => void): void => {
    const buttons = all<HTMLButtonElement>(`[data-choice="${key}"] button`);
    const mark = (v: string): void => {
      for (const b of buttons) b.setAttribute("aria-pressed", String(b.value === v));
    };
    for (const b of buttons)
      b.addEventListener("click", () => {
        mark(b.value);
        set(b.value);
      });
    mark(value);
  };
  const save = (): void => saveSettings(settings);
  bindChoice("side", settings.side, (v) => {
    settings.side = v as Side;
    save();
  });
  bindChoice("skill", String(settings.skill), (v) => {
    settings.skill = Number(v);
    save();
  });
  bindChoice("invert", String(+settings.invertY), (v) => {
    settings.invertY = v === "1";
    save();
  });
  bindChoice("tier", chosenTier, (v) => {
    chosenTier = v;
    apply.hidden = v === (settings.tier ?? "");
  });
  const controls = padPrefs();
  bindChoice("padsize", controls.size, (v) => setPadPrefs({ size: v as PadPrefs["size"] }));
  bindChoice("padhand", controls.hand, (v) => setPadPrefs({ hand: v as PadPrefs["hand"] }));
  apply.addEventListener("click", () => {
    settings.tier = (chosenTier || null) as Tier | null;
    save();
    location.reload();
  });
  name.value = session.name = settings.name;
  name.addEventListener("input", () => {
    settings.name = session.name = name.value;
    save();
  });
  volume.value = String(Math.round(settings.volume * 100));
  volume.addEventListener("input", () => {
    settings.volume = ui.volume = Number(volume.value) / 100;
    save();
    callbacks.volume?.(settings.volume);
  });
  ui.volume = settings.volume;
  sensitivity.value = String(Math.round(settings.sensitivity * 100));
  sensitivity.addEventListener("input", () => {
    settings.sensitivity = Number(sensitivity.value) / 100;
    save();
  });
  q(".defaults").addEventListener("click", () => {
    settings.bindings = defaultSettings().bindings;
    save();
    showKeys();
  });
  const solo = (side: Side): void => {
    session.online = false;
    // Ignored while still connected; "Back to title" has dropped the connection by now.
    // Six players: four drones and two guards.
    sim.solo(5, settings.skill, sideOption(side));
    close();
  };
  q(".play").addEventListener("click", () => solo(settings.side));
  const learn = (kind: Kind): void => {
    if (party?.code || session.online) {
      // Learning is done alone.
      const url = new URL(location.href);
      url.searchParams.delete("room");
      url.searchParams.set("offline", "");
      url.searchParams.set("learn", "");
      url.searchParams.set("side", kind);
      location.assign(url);
      return;
    }
    ui.lesson = true;
    callbacks.lesson(kind);
    close();
  };
  for (const b of all("[data-learn]"))
    b.addEventListener("click", () => learn(b.dataset["learn"] as Kind));
  q(".keys-all").addEventListener("click", callbacks.keys);
  q(".net").hidden = offline || !party;
  q(".online").addEventListener("click", () => {
    session.online = true;
    close();
  });
  q(".resume").addEventListener("click", close);
  q(".quit").addEventListener("click", () => {
    // The panel then opens the title itself.
    if (party?.code) return party.leave();
    session.online = false;
    open(false);
  });
  for (const b of all("[data-go]"))
    b.addEventListener("click", () => show(b.dataset["go"] as Screen));
  for (const b of all(".leave")) b.addEventListener("click", () => show(home));

  const bind = (code: string): void => {
    const action = capturing!;
    capturing = null;
    if (code !== "Escape") {
      // One key, one action.
      for (const other of ACTIONS)
        settings.bindings[other] = settings.bindings[other].filter((c) => c !== code);
      settings.bindings[action] = [code];
      save();
    }
    showKeys();
  };

  /** Moves the focus by `step` through what can be operated. */
  const move = (step: number): void => {
    const list = all("button, input").filter((e) => e.offsetParent !== null);
    const at = list.indexOf(doc.activeElement as HTMLElement);
    list[at < 0 ? 0 : (at + step + list.length) % list.length]?.focus();
  };
  /** Left and right: the slider under the focus, or the neighbour. */
  const sideways = (step: number): void => {
    const at = doc.activeElement;
    if (at instanceof HTMLInputElement && at.type === "range") {
      at.stepUp(step);
      at.dispatchEvent(new Event("input"));
    } else move(step);
  };
  const toggle = (): void => {
    if (performance.now() - openedAt < 250) return;
    if (!ui.menuOpen) open(true);
    else back();
  };

  addEventListener(
    "keydown",
    (e) => {
      if (capturing) {
        e.preventDefault();
        if (!e.repeat) bind(e.code);
        return;
      }
      const typing = doc.activeElement?.matches("input[autocomplete]") === true;
      if (e.code === "Escape" || (!typing && settings.bindings.pause.includes(e.code))) {
        e.preventDefault();
        if (!e.repeat) toggle();
      } else if (!ui.menuOpen) return;
      else if (e.code === "ArrowUp" || e.code === "ArrowDown") {
        e.preventDefault();
        move(e.code === "ArrowUp" ? -1 : 1);
      } else if (!typing && (e.code === "ArrowLeft" || e.code === "ArrowRight")) {
        e.preventDefault();
        sideways(e.code === "ArrowLeft" ? -1 : 1);
      }
    },
    { signal, capture: true },
  );
  const panel =
    party &&
    createPartyPanel(doc, party, {
      modes: [],
      nobody: "Player",
      name: settings.name,
      rename(text) {
        settings.name = session.name = name.value = text;
        save();
      },
      connect(wanted) {
        session.online = wanted;
        // In a room, "Back" would lead out of it without leaving.
        home = wanted ? "room" : "title";
        q('[data-screen="room"] > .leave').hidden = wanted;
      },
      play: close,
      wait() {
        open(false);
        // Only the room's screen says it.
        if (party.removed) show("room");
      },
      notice: () => session.notice,
    });
  if (panel) q(".friendly").append(panel.element);
  // The pause button for fingers lives in the HUD and only sets `ui.wantMenu`.
  open(false);

  /** Gamepad buttons and stick directions that were down last frame. */
  let before = 0;
  let wait = 0;
  let looked = 0;
  const poll = (pad: Gamepad, dt: number): void => {
    let now = 0;
    for (let i = 0; i < pad.buttons.length && i < 16; i++)
      if (pad.buttons[i]!.pressed) now |= 1 << i;
    const x = deadzone(pad.axes[0] ?? 0);
    const y = deadzone(pad.axes[1] ?? 0);
    if (ui.menuOpen) {
      if (y < -0.5) now |= 1 << Pad.up;
      if (y > 0.5) now |= 1 << Pad.down;
      if (x < -0.5) now |= 1 << Pad.left;
      if (x > 0.5) now |= 1 << Pad.right;
    }
    let pressed = now & ~before;
    const directions = now & (0b1111 << Pad.up);
    if (directions && !(pressed & directions)) {
      if ((wait -= dt) <= 0) {
        pressed |= directions;
        wait = REPEAT_NEXT;
      }
    } else wait = REPEAT;
    before = now;
    if (!pressed) return;
    const hit = (button: number): boolean => (pressed & (1 << button)) !== 0;

    if (!ui.menuOpen) {
      if (hit(Pad.start)) open(true);
    } else if (capturing) {
      if (hit(Pad.b) || hit(Pad.start)) bind("Escape");
    } else if (hit(Pad.start) || hit(Pad.b)) back();
    else if (hit(Pad.a)) (doc.activeElement as HTMLElement | null)?.click();
    else if (hit(Pad.up)) move(-1);
    else if (hit(Pad.down)) move(1);
    else if (hit(Pad.left)) sideways(-1);
    else if (hit(Pad.right)) sideways(1);
  };

  return {
    open,
    show,
    learn,
    /** Out of the lesson into a match. */
    play(side: Side): void {
      open(false);
      solo(side);
    },
    /** Once per frame: gamepad, pause requests and connection notices. */
    update(dt: number): void {
      if (ui.wantMenu) {
        ui.wantMenu = false;
        if (!ui.menuOpen) open(true);
      }
      if (ui.menuOpen && screen === "room" && (looked += dt) > 0.5) {
        looked = 0;
        panel?.update();
      }
      const pad = navigator.getGamepads().find((p) => p !== null);
      if (pad) poll(pad, dt);
      else before = 0;
      if (session.notice !== shownNotice) {
        shownNotice = session.notice;
        for (const p of all(".notice")) p.textContent = shownNotice;
      }
    },
    destroy(): void {
      abort.abort();
      el.remove();
    },
  };
}
