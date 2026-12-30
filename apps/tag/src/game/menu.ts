/** Title and pause menu over the live scene, usable with mouse, touch, keyboard or gamepad. */
import type { Tier } from "@vektor/engine";
import {
  createPartyPanel,
  isPhone,
  learned,
  type Look,
  type Pad as TouchPad,
  padPrefs,
  type PadPrefs,
  type Session,
  setPadPrefs,
} from "@vektor/shell";
import { ui } from "../ui";
import { deadzone, Pad } from "./controls";
import "./game.css";
import { MODES } from "./hud-text";
import { type Action, ACTIONS, defaultSettings, saveSettings, type Settings } from "./settings";

const LABELS: Record<Action, string> = {
  forward: "Forward",
  back: "Back",
  left: "Left",
  right: "Right",
  jump: "Jump",
  crouch: "Crouch / slide",
  lunge: "Lunge",
  pause: "Pause",
};

const MOUSE = ["Left mouse", "Middle mouse", "Right mouse", "Mouse back", "Mouse forward"];

export function keyName(code: string): string {
  if (code.startsWith("Mouse")) return MOUSE[Number(code.slice(5))] ?? code;
  return code
    .replace(/^Key|^Digit/, "")
    .replace(/^Arrow(.*)/, "$1 arrow")
    .replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, "$2 $1")
    .replace("Control", "Ctrl")
    .replace("Escape", "Esc");
}

/** Delay before a held pad direction repeats, then the interval. */
const REPEAT = 0.4;
const REPEAT_NEXT = 0.12;

const choice = (cls: string, label: string, options: readonly string[]): string =>
  `<div class="seg ${cls}" role="group" aria-label="${label}">${options
    .map((o, i) => `<button type="button" data-value="${i}">${o}</button>`)
    .join("")}</div>`;

const range = (cls: string, label: string, min: number, max: number, step: number): string =>
  `<label class="row"><span>${label}</span><output></output><input class="${cls}" type="range" min="${min}" max="${max}" step="${step}"></label>`;

const TEMPLATE = `
<div class="sheet">
  <header>
    <p class="kicker">Courtyard, 4 to 8 runners</p>
    <h1>Parkour Tag</h1>
  </header>
  <div class="go">
    <button type="button" class="play">Play</button>
    <button type="button" class="learn">Learn to play</button>
    <button type="button" class="quit" hidden>Back to title</button>
  </div>
  <div class="tabs" role="tablist">
    <button type="button" role="tab" data-tab="match">Match</button>
    <button type="button" role="tab" data-tab="settings">Settings</button>
    <button type="button" role="tab" data-tab="keys">Controls</button>
    <button type="button" role="tab" data-tab="help">How to play</button>
  </div>
  <section role="tabpanel" data-panel="match">
    ${choice("where", "Play", ["Solo with bots", "Online", "With friends"])}
    <div class="solo">
      ${choice(
        "mode",
        "Mode",
        MODES.map((m) => m.title),
      )}
      <p class="rule"></p>
      <label class="row"><span>Bots</span><select class="bots">${[1, 2, 3, 4, 5, 6, 7]
        .map((n) => `<option value="${n}">${n}</option>`)
        .join("")}</select></label>
      <label class="row"><span>Skill</span><select class="skill">
        <option value="0">Easy</option><option value="1">Normal</option><option value="2">Hard</option>
      </select></label>
    </div>
    <div class="online" hidden>
      <p>Online, the server's room decides the mode.</p>
      <dl>${MODES.map((m) => `<dt>${m.title}</dt><dd>${m.rule}</dd>`).join("")}</dl>
    </div>
    <div class="friends" hidden></div>
    <label class="row own"><span>Name</span><input class="name" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Runner"></label>
  </section>
  <section role="tabpanel" data-panel="settings" hidden>
    ${range("volume", "Volume", 0, 100, 5)}
    ${range("sensitivity", "Look sensitivity", 0.2, 3, 0.1)}
    ${range("fov", "Field of view", 55, 95, 1)}
    <label class="row"><span>Invert look up and down</span><input class="invert" type="checkbox"></label>
    <label class="row"><span>Head bob</span><input class="bob" type="checkbox"></label>
    <label class="row padrow"><span>Controls size</span><select class="padsize">
      <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
    </select></label>
    <label class="row padrow"><span>Buttons on</span><select class="padhand">
      <option value="right">Right</option><option value="left">Left</option>
    </select></label>
    <label class="row"><span>Quality</span><select class="tier">
      <option value="">Auto</option><option value="low">Low</option><option value="medium">Medium</option>
      <option value="high">High</option><option value="ultra">Ultra</option>
    </select></label>
    <button type="button" class="apply" hidden>Apply and reload</button>
  </section>
  <section role="tabpanel" data-panel="keys" hidden>
    <ul class="binds"></ul>
    <button type="button" class="defaults">Restore default keys</button>
    <p class="fine">Press ? at any time for all keys. Esc always pauses. Gamepad: sticks move and look, A jump, B or L3 crouch, X or RT lunge, Start pause.</p>
  </section>
  <section role="tabpanel" data-panel="help" hidden>
    <dl>
      <dt>Move</dt><dd><span class="by-key">WASD or the arrows, mouse to look.</span><span class="by-touch">Stick to run. Drag the other side, or a button, to look.</span> Keep running to keep your speed.</dd>
      <dt>Wall-run</dt><dd>Jump at a wall while running along it.</dd>
      <dt>Wall-kick</dt><dd>Jump again while on the wall.</dd>
      <dt>Mantle</dt><dd>Jump at a ledge and hold forward to pull yourself up.</dd>
      <dt>Slide</dt><dd>Crouch while running.</dd>
      <dt class="by-key">Talk</dt><dd class="by-key">In a private room, M mutes your microphone.</dd>
      <dt>Tag</dt><dd>Lunge at a runner. The lunge needs a moment to recharge.</dd>
    </dl>
    <button type="button" class="keys">All controls</button>
  </section>
</div>
<p class="lockhint plate" hidden>Click to look around</p>`;

export function createMenu(
  root: HTMLElement,
  settings: Settings,
  session: Session,
  look: Look,
  touch: TouchPad,
  on: {
    volume(v: number): void;
    solo(): void;
    /** The lesson begins, or it is over. */
    lesson(on: boolean): void;
    /** Shows the page of keys. */
    keys(): void;
  },
  offline: boolean,
) {
  const doc = root.ownerDocument;
  const el = doc.createElement("div");
  el.className = "menu";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Parkour Tag menu");
  el.innerHTML = TEMPLATE;
  if (isPhone()) {
    el.classList.add("phone");
    el.querySelector('.tier [value="low"]')!.before(new Option("Phone", "phone"));
  }
  root.append(el);
  const q = <T extends HTMLElement = HTMLElement>(s: string): T => el.querySelector<T>(s)!;
  const all = <T extends HTMLElement = HTMLElement>(s: string): T[] => [
    ...el.querySelectorAll<T>(s),
  ];
  const lockhint = q(".lockhint");
  root.append(lockhint);
  const sheet = q(".sheet");
  const play = q<HTMLButtonElement>(".play");
  const quit = q(".quit");
  const learn = q(".learn");
  const name = q<HTMLInputElement>(".name");
  const fine = matchMedia("(pointer: fine)").matches;
  const save = (): void => saveSettings(settings);

  let open = false;
  let paused = false;
  /** The page of keys lies over everything. */
  let held = false;
  /** What the title offers: solo, online or a private room. */
  let where = 0;
  const { party } = session;
  let capturing: Action | null = null;
  /** When losing the pointer lock opened the menu: a late Escape must not close it again. */
  let lostAt = 0;

  const show = (tab: string): void => {
    for (const button of all("[data-tab]")) {
      button.setAttribute("aria-selected", String(button.dataset["tab"] === tab));
    }
    for (const panel of all("[data-panel]")) panel.hidden = panel.dataset["panel"] !== tab;
  };
  for (const button of all("[data-tab]")) {
    button.addEventListener("click", () => show(button.dataset["tab"]!));
  }

  const segment = (selector: string, value: number, choose: (v: number) => void) => {
    const buttons = all(`${selector} button`);
    const set = (v: number): void => {
      for (const [i, button] of buttons.entries()) {
        button.setAttribute("aria-pressed", String(i === v));
      }
    };
    for (const [i, button] of buttons.entries()) {
      button.addEventListener("click", () => {
        set(i);
        choose(i);
      });
    }
    set(value);
    return set;
  };
  const showMode = (): void => {
    q(".rule").textContent = MODES[settings.mode]!.rule;
  };
  const showWhere = segment(".where", 0, (v) => {
    where = v;
    layOut();
  });
  /** In a room there is nothing to choose here but the room itself. */
  function layOut(): void {
    const room = where === 2;
    q(".where").hidden = offline || !party || party.code !== null;
    q(".solo").hidden = where !== 0;
    q(".online").hidden = where !== 1;
    q(".friends").hidden = !room;
    q(".own").hidden = room;
    play.hidden = room && !paused;
    learn.hidden = room || (paused && ui.lesson);
    // Offered first until it was done once.
    learn.classList.toggle("first", !learned("tag"));
    quit.hidden = !paused;
    quit.textContent = party?.code ? "Leave the room" : "Back to title";
    q('[data-tab="match"]').textContent = room ? "Room" : "Match";
    q('[data-tab="match"]').hidden = paused && !room;
  }
  segment(".mode", settings.mode, (v) => {
    settings.mode = v;
    showMode();
    save();
  });
  showMode();
  for (const key of ["bots", "skill"] as const) {
    const select = q<HTMLSelectElement>(`.${key}`);
    select.value = String(settings[key]);
    select.addEventListener("change", () => {
      settings[key] = Number(select.value);
      save();
    });
  }
  name.value = settings.name;
  name.addEventListener("input", () => {
    settings.name = name.value;
    if (paused) session.name = settings.name.trim();
    save();
  });

  const slider = (
    selector: string,
    value: number,
    text: (v: number) => string,
    set: (v: number) => void,
  ): void => {
    const input = q<HTMLInputElement>(selector);
    const output = input.parentElement!.querySelector("output")!;
    input.value = String(value);
    output.textContent = text(value);
    input.addEventListener("input", () => {
      const v = Number(input.value);
      output.textContent = text(v);
      set(v);
      save();
    });
  };
  slider(
    ".volume",
    Math.round(settings.volume * 100),
    (v) => `${v}%`,
    (v) => on.volume((settings.volume = v / 100)),
  );
  slider(
    ".sensitivity",
    settings.sensitivity,
    (v) => v.toFixed(1),
    (v) => (settings.sensitivity = v),
  );
  slider(
    ".fov",
    settings.fov,
    (v) => `${v}°`,
    (v) => (settings.fov = v),
  );
  for (const [selector, key] of [
    [".invert", "invertY"],
    [".bob", "headBob"],
  ] as const) {
    const box = q<HTMLInputElement>(selector);
    box.checked = settings[key];
    box.addEventListener("change", () => {
      settings[key] = box.checked;
      save();
    });
  }
  for (const [selector, key] of [
    [".padsize", "size"],
    [".padhand", "hand"],
  ] as const) {
    const select = q<HTMLSelectElement>(selector);
    select.value = padPrefs()[key];
    select.addEventListener("change", () =>
      setPadPrefs({ [key]: select.value } as Partial<PadPrefs>),
    );
  }
  const tier = q<HTMLSelectElement>(".tier");
  const applied = settings.tier ?? "";
  tier.value = applied;
  tier.addEventListener("change", () => (q(".apply").hidden = tier.value === applied));
  q(".apply").addEventListener("click", () => {
    settings.tier = (tier.value || null) as Tier | null;
    save();
    location.reload();
  });

  const binds = new Map<Action, HTMLButtonElement>();
  for (const action of ACTIONS) {
    const li = q(".binds").appendChild(doc.createElement("li"));
    li.appendChild(doc.createElement("span")).textContent = LABELS[action];
    const button = li.appendChild(doc.createElement("button"));
    button.type = "button";
    button.addEventListener("click", () => {
      showKeys();
      capturing = action;
      button.textContent = "Press a key or button";
    });
    binds.set(action, button);
  }
  function showKeys(): void {
    for (const [action, button] of binds) {
      button.textContent = settings.bindings[action].map(keyName).join(", ") || "Not set";
      button.setAttribute("aria-label", `${LABELS[action]}: ${button.textContent}`);
    }
  }
  /** Escape cancels. One key, one action. */
  const bind = (code: string): void => {
    const action = capturing!;
    capturing = null;
    if (code !== "Escape") {
      for (const other of ACTIONS) {
        settings.bindings[other] = settings.bindings[other].filter((c) => c !== code);
      }
      settings.bindings[action] = [code];
      save();
    }
    showKeys();
  };
  q(".defaults").addEventListener("click", () => {
    settings.bindings = defaultSettings().bindings;
    save();
    showKeys();
  });

  const openMenu = (pause: boolean): void => {
    if (!pause && ui.lesson) {
      on.lesson((ui.lesson = false));
      on.solo();
    }
    open = true;
    paused = pause;
    ui.menuOpen = true;
    session.paused = true;
    play.textContent = pause ? "Resume" : "Play";
    layOut();
    panel?.update();
    // The match is set up: nothing to choose until the title screen, but in a room.
    show(pause && where !== 2 ? "settings" : "match");
    el.classList.toggle("paused", pause);
    root.classList.add("in-menu");
    el.hidden = false;
    lockhint.hidden = true;
    sheet.scrollTop = 0;
    if (look.locked) look.unlock();
    play.focus({ preventScroll: true });
  };
  const close = (): void => {
    capturing = null;
    showKeys();
    session.name = settings.name.trim();
    if (ui.lesson) session.online = false;
    else if (!paused) {
      session.online = where !== 0 && !offline;
      if (!session.online) on.solo();
    }
    open = false;
    ui.playing = true;
    ui.menuOpen = false;
    session.paused = false;
    el.hidden = true;
    root.classList.remove("in-menu");
    (doc.activeElement as HTMLElement | null)?.blur();
    if (fine) look.lock();
  };
  const toTitle = (): void => {
    // The panel then opens the title itself.
    if (party?.code) return party.leave();
    ui.playing = false;
    session.online = false;
    openMenu(false);
  };
  const panel =
    party &&
    createPartyPanel(doc, party, {
      modes: MODES.map((m) => m.title),
      nobody: "Runner",
      name: settings.name,
      rename(text) {
        settings.name = name.value = text;
        session.name = text.trim();
        save();
      },
      connect(wanted) {
        where = 2;
        session.name = settings.name.trim();
        session.online = wanted;
        layOut();
      },
      play: close,
      wait() {
        ui.playing = false;
        openMenu(false);
      },
      notice: () => session.notice,
      voice: session.voice,
    });
  if (panel) {
    q(".friends").append(panel.element);
    if (party.code) showWhere(where);
  }
  const lesson = (): void => {
    if (party?.code || session.online) {
      // Learning is done alone.
      ui.playing = false;
      const url = new URL(location.href);
      url.searchParams.delete("room");
      url.searchParams.set("offline", "");
      url.searchParams.set("learn", "");
      location.assign(url);
      return;
    }
    ui.lesson = true;
    on.lesson(true);
    close();
  };
  play.addEventListener("click", close);
  learn.addEventListener("click", lesson);
  q(".keys").addEventListener("click", on.keys);
  quit.addEventListener("click", toTitle);
  const pause = (): void => {
    if (!open) openMenu(true);
  };
  // iOS may drop a hidden page without another word, and the round must not run on.
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden" && ui.playing) pause();
  });

  doc.addEventListener("pointerlockchange", () => {
    if (look.locked) {
      session.paused = open;
    } else if (ui.playing && !open && !held) {
      lostAt = performance.now();
      openMenu(true);
    }
  });
  // The lock was refused or a gamepad resumed: a click on the scene takes it.
  addEventListener("pointerdown", (e) => {
    const card = e.target instanceof Element && e.target.closest(".coach") !== null;
    if (!open && !held && !card && fine && e.pointerType === "mouse" && !look.locked) look.lock();
  });
  // Ctrl is crouch and W forward: ask before the browser closes the tab under a running player.
  addEventListener("beforeunload", (e) => {
    if (ui.playing && !open) e.preventDefault();
  });

  /** Moves focus by `step` through what can be operated. */
  const move = (step: number): void => {
    // Tabs and segmented choices are one stop each: left and right move inside them.
    const list = all("button, input, select").filter(
      (e) =>
        e.offsetParent !== null && !e.matches('[aria-selected="false"], [aria-pressed="false"]'),
    );
    const at = list.indexOf(doc.activeElement as HTMLElement);
    list[at < 0 ? 0 : (at + step + list.length) % list.length]?.focus();
  };
  /** Left and right on sliders, lists, switches, tabs and choices. */
  const adjust = (step: number): boolean => {
    const at = doc.activeElement as HTMLElement | null;
    if (at instanceof HTMLInputElement && at.type === "range") {
      if (step > 0) at.stepUp();
      else at.stepDown();
      at.dispatchEvent(new Event("input"));
    } else if (at instanceof HTMLInputElement && at.type === "checkbox") {
      if (at.checked !== step > 0) at.click();
    } else if (at instanceof HTMLSelectElement) {
      at.selectedIndex = Math.max(0, Math.min(at.length - 1, at.selectedIndex + step));
      at.dispatchEvent(new Event("change"));
    } else if (at?.matches(".seg button, .tabs button")) {
      const next = (step > 0 ? at.nextElementSibling : at.previousElementSibling) as HTMLElement;
      if (next && !next.hidden) {
        next.focus();
        next.click();
      }
    } else return false;
    return true;
  };

  addEventListener(
    "keydown",
    (e) => {
      el.classList.add("steered");
      if (capturing) {
        e.preventDefault();
        if (!e.repeat) bind(e.code);
        return;
      }
      const typing = doc.activeElement?.matches("input[autocomplete]") === true;
      if (e.code === "Escape" || (!typing && settings.bindings.pause.includes(e.code))) {
        e.preventDefault();
        if (e.repeat) return;
        if (!open) openMenu(true);
        else if (paused && performance.now() - lostAt > 300) close();
      } else if (!open) {
        // Ctrl+S and friends while crouching.
        if (e.ctrlKey || e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      } else if (e.code === "ArrowUp" || e.code === "ArrowDown") {
        e.preventDefault();
        move(e.code === "ArrowUp" ? -1 : 1);
      } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        if (!typing && adjust(e.code === "ArrowLeft" ? -1 : 1)) e.preventDefault();
      }
    },
    { capture: true },
  );

  /** Swallows the click that follows a mouse button taken as a binding. */
  let swallow = false;
  addEventListener(
    "mousedown",
    (e) => {
      el.classList.remove("steered");
      swallow = capturing !== null;
      // Side buttons would leave the page.
      if (capturing || e.button > 2 || look.locked) e.preventDefault();
      if (capturing) bind(`Mouse${e.button}`);
    },
    { capture: true },
  );
  addEventListener("mouseup", (e) => {
    if (e.button > 2) e.preventDefault();
  });
  addEventListener(
    "click",
    (e) => {
      if (!swallow) return;
      swallow = false;
      e.preventDefault();
      e.stopPropagation();
    },
    { capture: true },
  );
  addEventListener("contextmenu", (e) => {
    if (swallow || look.locked || !open) e.preventDefault();
  });

  showKeys();
  openMenu(false);

  /** Gamepad buttons and stick directions that were down last frame. */
  let before = 0;
  /** The gamepad was the last to be used. */
  let steered = false;
  addEventListener("mousemove", () => (steered = false));
  let wait = 0;
  let looked = 0;
  return {
    pause,
    learn: lesson,
    /** Back to the title, out of the lesson. */
    title: toTitle,
    /** A new match with what is set on the title. */
    play(): void {
      toTitle();
      close();
    },
    /** The page of keys opens or closes over the game or over this menu. */
    hold(shown: boolean): void {
      held = shown;
      if (!open) {
        ui.menuOpen = session.paused = shown;
        if (!shown && fine) look.lock();
      }
      if (shown && look.locked) look.unlock();
    },
    get open(): boolean {
      return open;
    },
    /** Once per frame. */
    poll(pad: Gamepad | null, dt: number): void {
      touch.sync(open || held, pad);
      if (open && where === 2 && (looked += dt) > 0.5) {
        looked = 0;
        panel?.update();
      }
      const hint = !open && !held && fine && !look.locked && !touch.shown && !steered;
      if (lockhint.hidden === hint) lockhint.hidden = !hint;
      if (!pad) {
        before = 0;
        return;
      }
      if (held) return;
      let now = 0;
      for (let i = 0; i < pad.buttons.length && i < 16; i++) {
        if (pad.buttons[i]!.pressed) now |= 1 << i;
      }
      const x = deadzone(pad.axes[0] ?? 0);
      const y = deadzone(pad.axes[1] ?? 0);
      if (y < -0.5) now |= 1 << Pad.up;
      if (y > 0.5) now |= 1 << Pad.down;
      if (x < -0.5) now |= 1 << Pad.left;
      if (x > 0.5) now |= 1 << Pad.right;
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
      steered = true;
      const hit = (button: number): boolean => (pressed & (1 << button)) !== 0;

      if (!open) {
        if (hit(Pad.start)) openMenu(true);
        return;
      }
      el.classList.add("steered");
      if (capturing) {
        if (hit(Pad.b) || hit(Pad.start)) bind("Escape");
      } else if (hit(Pad.start)) close();
      else if (hit(Pad.b)) {
        if (paused) close();
      } else if (hit(Pad.a)) (doc.activeElement as HTMLElement | null)?.click();
      else if (hit(Pad.up)) move(-1);
      else if (hit(Pad.down)) move(1);
      else if (hit(Pad.left)) adjust(-1);
      else if (hit(Pad.right)) adjust(1);
    },
  };
}
