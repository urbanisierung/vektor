/** Start and pause screen over the live scene, usable with keyboard or gamepad alone. */
import type { Tier } from "@vektor/engine";
import {
  createPartyPanel,
  isPhone,
  learned,
  type PartyPanel,
  type PadPrefs,
  padPrefs,
  setPadPrefs,
  wantsLesson,
} from "@vektor/shell";
import { deadzone, Pad } from "./controls";
import { MODES } from "./modes";
import { takeMatch } from "./resume";
import { type Action, ACTIONS, defaultSettings, saveSettings, type Settings } from "./settings";
import { dressPad } from "./touch";
import { ui } from "./ui";

const LABELS: Record<Action, string> = {
  throttle: "Accelerate",
  brake: "Brake / reverse",
  left: "Steer left",
  right: "Steer right",
  handbrake: "Handbrake",
  boost: "Boost",
  horn: "Horn",
  reset: "Reset car",
  lookBack: "Look back",
  pause: "Pause",
};

/** Delay before a held direction repeats, then the interval. */
const REPEAT = 0.4;
const REPEAT_NEXT = 0.12;

function keyName(code: string): string {
  return code
    .replace(/^Key|^Digit/, "")
    .replace(/^Arrow(.*)/, "$1 arrow")
    .replace(/^(Shift|Control|Alt)(Left|Right)$/, "$2 $1")
    .replace("Escape", "Esc");
}

const TEMPLATE = `
<div class="card">
  <section>
    <h1>Deck <b>9</b></h1>
    <p class="lead">Night shift. Level nine.</p>
    <p class="touch"></p>
    <button type="button" class="play">Play</button>
    <button type="button" class="learn">Learn to play</button>
    <button type="button" class="friends" hidden>Play with friends</button>
    <button type="button" class="quit" hidden>Back to title</button>
    <div class="room" hidden></div>
    <label class="own">Name <input class="name" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Driver"></label>
    <label>Volume <input class="volume" type="range" min="0" max="100" step="5"></label>
    <label>Quality <select class="tier">
      <option value="">Auto</option><option value="low">Low</option><option value="medium">Medium</option>
      <option value="high">High</option><option value="ultra">Ultra</option>
    </select></label>
    <label class="padset">Controls size <select class="size">
      <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
    </select></label>
    <label class="padset">Buttons on <select class="hand">
      <option value="right">Right</option><option value="left">Left</option>
    </select></label>
    <label class="own">Mode <select class="mode"></select></label>
    <p class="rule own"></p>
    <label class="solo" hidden>Opponents <select class="opponents">
      <option value="0">None</option><option value="1">1</option><option value="2">2</option>
      <option value="3">3</option><option value="4">4</option><option value="5">5</option>
      <option value="6">6</option><option value="7">7</option>
    </select></label>
    <label class="solo" hidden>Skill <select class="skill">
      <option value="0">Easy</option><option value="1">Normal</option><option value="2">Hard</option>
    </select></label>
    <button type="button" class="apply" hidden>Apply and reload</button>
  </section>
  <section>
    <h2>Controls</h2>
    <ul></ul>
    <p class="hint">Press ? at any time for this list.</p>
    <button type="button" class="defaults">Restore default keys</button>
    <p class="hint">Gamepad: RT and LT drive, A handbrake, X boost, Y reset, L3 horn, R3 look back, Start pause.</p>
  </section>
</div>`;

export function createMenu(
  root: HTMLElement,
  settings: Settings,
  onVolume: (volume: number) => void,
  solo: boolean,
  /** The lesson begins, or it is over. */
  onLesson: (on: boolean) => void,
) {
  const doc = root.ownerDocument;
  const el = doc.createElement("div");
  el.className = "menu";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Deck 9 menu");
  el.innerHTML = TEMPLATE;
  root.append(el);
  const q = <T extends HTMLElement = HTMLElement>(s: string): T => el.querySelector<T>(s)!;
  const play = q<HTMLButtonElement>(".play");
  const learn = q<HTMLButtonElement>(".learn");
  const quit = q<HTMLButtonElement>(".quit");
  const name = q<HTMLInputElement>(".name");
  const volume = q<HTMLInputElement>(".volume");
  const tier = q<HTMLSelectElement>(".tier");
  const apply = q<HTMLButtonElement>(".apply");
  const opponents = q<HTMLSelectElement>(".opponents");
  const skill = q<HTMLSelectElement>(".skill");
  const mode = q<HTMLSelectElement>(".mode");
  const abort = new AbortController();
  const { signal } = abort;

  let paused = false;
  /** The room's panel is in place of what the title offers. */
  let friends = false;
  const { party } = ui;
  let panel: PartyPanel | null = null;
  let capturing: Action | null = null;
  const applied = settings.tier ?? "";

  const keys = new Map<Action, HTMLButtonElement>();
  for (const action of ACTIONS) {
    const li = q("ul").appendChild(doc.createElement("li"));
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
  }

  const layOut = (): void => {
    const inside = party?.code != null;
    friends ||= inside;
    play.hidden = friends && !paused;
    q(".friends").hidden = !party || paused || inside;
    q(".friends").textContent = friends ? "Back" : "Play with friends";
    q(".room").hidden = !friends || (paused && !inside);
    learn.hidden = friends || (paused && ui.lesson);
    quit.hidden = !paused;
    quit.textContent = inside ? "Leave the room" : "Back to title";
    for (const row of el.querySelectorAll<HTMLElement>(".own")) row.hidden = friends;
    panel?.update();
  };
  const open = (pause: boolean): void => {
    if (!pause && ui.lesson) onLesson((ui.lesson = false));
    paused = pause;
    ui.menuOpen = true;
    ui.playing = pause;
    play.textContent = pause ? "Resume" : "Play";
    layOut();
    el.classList.toggle("paused", pause);
    root.classList.add("in-menu");
    el.hidden = false;
    if (!play.hidden) play.focus();
  };
  const close = (): void => {
    capturing = null;
    showKeys();
    ui.name = settings.name;
    // The lesson sets its own match.
    if (!ui.lesson) {
      // Closing the title screen is Play: a new match.
      if (!paused) ui.solo.round++;
      ui.mode = settings.mode;
      ui.solo.opponents = settings.opponents;
      ui.solo.skill = settings.skill;
      delete ui.solo.seed;
    }
    ui.menuOpen = false;
    ui.playing = true;
    el.hidden = true;
    root.classList.remove("in-menu");
    (doc.activeElement as HTMLElement | null)?.blur();
  };

  const lesson = (): void => {
    if (!solo) {
      // Learning is done alone.
      const url = new URL(location.href);
      url.searchParams.delete("room");
      url.searchParams.set("offline", "");
      url.searchParams.set("learn", "");
      location.assign(url);
      return;
    }
    ui.lesson = true;
    onLesson(true);
    close();
  };
  play.addEventListener("click", close);
  learn.addEventListener("click", lesson);
  // Offered first until it was done once.
  learn.classList.toggle("first", !learned("deck9"));
  quit.addEventListener("click", () => {
    // The panel then opens the title itself.
    if (party?.code) party.leave();
    else open(false);
  });
  q(".friends").addEventListener("click", () => {
    friends = !friends;
    layOut();
  });
  panel =
    party &&
    createPartyPanel(doc, party, {
      modes: MODES.map((m) => m.title),
      nobody: "Driver",
      name: settings.name,
      rename(text) {
        settings.name = ui.name = name.value = text;
        saveSettings(settings);
      },
      connect(wanted) {
        ui.inRoom = wanted;
        layOut();
      },
      play: close,
      wait: () => open(false),
      notice: () => ui.notice,
    });
  if (panel) q(".room").append(panel.element);
  name.value = settings.name;
  name.addEventListener("input", () => {
    settings.name = name.value;
    saveSettings(settings);
  });
  volume.value = String(Math.round(settings.volume * 100));
  volume.addEventListener("input", () => {
    settings.volume = Number(volume.value) / 100;
    saveSettings(settings);
    onVolume(settings.volume);
  });
  for (const label of el.querySelectorAll<HTMLElement>(".solo")) label.hidden = !solo;
  opponents.value = String(settings.opponents);
  opponents.addEventListener("change", () => {
    settings.opponents = Number(opponents.value);
    saveSettings(settings);
  });
  mode.append(
    ...MODES.map(({ title }, i) => {
      const option = doc.createElement("option");
      option.value = String(i);
      option.textContent = title;
      return option;
    }),
  );
  const showMode = (): void => {
    q(".rule").textContent = MODES[settings.mode]!.rule;
  };
  mode.value = String(settings.mode);
  showMode();
  mode.addEventListener("change", () => {
    settings.mode = Number(mode.value);
    saveSettings(settings);
    showMode();
  });
  skill.value = String(settings.skill);
  skill.addEventListener("change", () => {
    settings.skill = Number(skill.value);
    saveSettings(settings);
  });
  tier.addEventListener("change", () => {
    apply.hidden = tier.value === applied;
  });
  apply.addEventListener("click", () => {
    settings.tier = (tier.value || null) as Tier | null;
    saveSettings(settings);
    location.reload();
  });
  q(".defaults").addEventListener("click", () => {
    settings.bindings = defaultSettings().bindings;
    ui.bindings = settings.bindings;
    saveSettings(settings);
    showKeys();
  });

  const bind = (code: string): void => {
    const action = capturing!;
    capturing = null;
    if (code !== "Escape") {
      // One key, one action.
      for (const other of ACTIONS) {
        settings.bindings[other] = settings.bindings[other].filter((c) => c !== code);
      }
      settings.bindings[action] = [code];
      saveSettings(settings);
    }
    showKeys();
  };

  /** Moves focus by `step` through what can be operated. */
  const move = (step: number): void => {
    const all = [...el.querySelectorAll<HTMLElement>("button, input, select")].filter(
      (e) => e.offsetParent !== null,
    );
    const at = all.indexOf(doc.activeElement as HTMLElement);
    all[at < 0 ? 0 : (at + step + all.length) % all.length]?.focus();
  };
  /** Left and right on the slider or a list. */
  const adjust = (step: number): boolean => {
    const at = doc.activeElement;
    if (at === volume) {
      volume.value = String(Number(volume.value) + step * 5);
      volume.dispatchEvent(new Event("input"));
    } else if (at?.tagName === "SELECT") {
      const list = at as HTMLSelectElement;
      list.selectedIndex = Math.max(0, Math.min(list.length - 1, list.selectedIndex + step));
      list.dispatchEvent(new Event("change"));
    } else return false;
    return true;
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
      const pause = e.code === "Escape" || (!typing && settings.bindings.pause.includes(e.code));
      if (pause) {
        e.preventDefault();
        if (e.repeat) return;
        if (!ui.menuOpen) open(true);
        else if (paused) close();
      } else if (!ui.menuOpen) return;
      else if (e.code === "ArrowUp" || e.code === "ArrowDown") {
        e.preventDefault();
        move(e.code === "ArrowUp" ? -1 : 1);
      } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        if (adjust(e.code === "ArrowLeft" ? -1 : 1)) e.preventDefault();
      }
    },
    { signal, capture: true },
  );

  const size = q<HTMLSelectElement>(".size");
  const hand = q<HTMLSelectElement>(".hand");
  const showPad = (): void => {
    const prefs = padPrefs();
    size.value = prefs.size;
    hand.value = prefs.hand;
    const [steer, pedals] = prefs.hand === "right" ? ["left", "right"] : ["right", "left"];
    q(".touch").textContent =
      `Drag on the ${steer} to steer. Pedals are on the ${pedals}. Pause is at the top.`;
    const controls = root.querySelector<HTMLElement>(".touchpad");
    if (controls) dressPad(controls);
  };
  for (const [select, key] of [
    [size, "size"],
    [hand, "hand"],
  ] as const) {
    select.addEventListener("change", () => {
      setPadPrefs({ [key]: select.value } as Partial<PadPrefs>);
      showPad();
    });
  }
  showPad();
  // A phone has its own rows from the start; elsewhere they show once a finger has been used.
  el.classList.toggle("on-phone", isPhone());
  if (isPhone()) tier.add(new Option("Phone", "phone"), 1);
  tier.value = applied;

  // Leaving the tab pauses; the phone may drop the page, so what is chosen is kept.
  doc.addEventListener(
    "visibilitychange",
    () => {
      if (doc.visibilityState !== "hidden") return;
      saveSettings(settings);
      if (!ui.menuOpen) open(true);
    },
    { signal },
  );
  showKeys();
  open(false);
  // Loaded again after the GPU was lost: on with the match.
  if (takeMatch()) close();
  else if (wantsLesson()) lesson();

  /** Gamepad buttons and stick directions that were down last frame. */
  let before = 0;
  let wait = 0;
  let looked = 0;
  return {
    /** For the on-screen pause button. */
    pause: (): void => open(true),
    /** Back to the title, out of the lesson. */
    title: (): void => open(false),
    /** A new match with what is set on the title. */
    play(): void {
      open(false);
      close();
    },
    learn: lesson,
    /** Polled once per frame. */
    poll(pad: Gamepad | null, dt: number): void {
      if (ui.menuOpen && friends && (looked += dt) > 0.5) {
        looked = 0;
        panel?.update();
      }
      if (!pad) {
        before = 0;
        return;
      }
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
      const hit = (button: number): boolean => (pressed & (1 << button)) !== 0;

      if (!ui.menuOpen) {
        if (hit(Pad.start)) open(true);
      } else if (capturing) {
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
    destroy(): void {
      abort.abort();
      el.remove();
    },
  };
}
