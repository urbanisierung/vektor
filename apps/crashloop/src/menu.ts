/**
 * The start and pause menu: title, settings, controls, help. The landing page waits for `.menu .play`.
 */
import "./ui.css";
import "./menu.css";
import type { Tier } from "@vektor/engine";
import { isPhone, learned } from "@vektor/shell";
import { el } from "./dom";
import { backoff, HELP, LABELS, parts, TIPS, TOUCH_CONTROLS, TOUCH_HELP } from "./menu-text";
import { type Action, ACTIONS, defaultSettings, keyName, rebind, type Settings } from "./settings";

export interface Menu {
  readonly open: boolean;
  show(): void;
  hide(): void;
  /** 0..1 of what is still being fetched. */
  loading(progress: number): void;
  /** There is a problem that can be started again. */
  stuck(value: boolean): void;
}

export interface MenuOptions {
  play(): void;
  learn(): void;
  /** All keys on one page. */
  keys(): void;
  /** Changed in place, then handed to `changed`. */
  settings: Settings;
  changed(settings: Settings): void;
  /** Makes the cluster new and breaks the present problem again. */
  again(): void;
  /** Delete the saved progress. */
  reset(): void;
}

/** Stroked letters on a grid of 4 by 6: the sign on the building, not a font. */
const GLYPHS: Readonly<Record<string, string>> = {
  A: "M0 6V2L2 0l2 2v4M0 4h4",
  B: "M0 0h3l1 1v1L3 3l1 1v1L3 6H0ZM0 3h3",
  C: "M4 1L3 0H1L0 1v4l1 1h2l1-1",
  F: "M4 0H0v6M0 3h3",
  H: "M0 0v6M4 0v6M0 3h4",
  K: "M0 0v6M4 0L0 3.6M1.5 2.5L4 6",
  L: "M0 0v6h4",
  O: "M1 0h2l1 1v4L3 6H1L0 5V1Z",
  P: "M0 6V0h3l1 1v1L3 3H0",
  R: "M0 6V0h3l1 1v1L3 3H0M2 3l2 3",
  S: "M4 1L3 0H1L0 1v1l1 1h2l1 1v1L3 6H1L0 5",
};

function svg(
  tag: string,
  attributes: Readonly<Record<string, string | number>>,
  ...children: SVGElement[]
): SVGElement {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

function word(text: string, className: string): SVGElement {
  const letters = [...text].map((letter, i) =>
    svg(
      "g",
      { transform: `translate(${i * 6} 0)` },
      svg("path", { d: GLYPHS[letter]!, class: "menu-glyph" }),
    ),
  );
  // Nine letters wide, so that both words have letters of one size.
  return svg("svg", { viewBox: "-1 -1 54 8", class: className, "aria-hidden": "true" }, ...letters);
}

/** Text with `code` as nodes. */
const rich = (text: string): (Node | string)[] =>
  parts(text).map((part, i) => (i % 2 ? el("code", "", part) : part));

function button(className: string, label: string, click: () => void): HTMLButtonElement {
  const node = el("button", className, label);
  node.type = "button";
  node.addEventListener("click", click);
  return node;
}

/** A labelled control, with what it is set to. */
const field = (label: string, control: HTMLElement, output?: HTMLElement): HTMLElement => {
  const node = el("label", "menu-field", el("span", "", label), control);
  if (output) node.append(output);
  return node;
};

/** A toaster whose slice comes up burnt, again and again, and waits longer each time. */
function createToaster() {
  const slice = svg(
    "g",
    { class: "menu-slice" },
    svg("path", {
      d: "M62 92V50c-12-4-9-22 6-24 14-8 50-8 64 0 15 2 18 20 6 24v42z",
      class: "menu-crumb",
    }),
    svg("path", {
      d: "M80 46l8 8M88 46l-8 8M112 46l8 8M120 46l-8 8M88 68q12-9 24 0",
      class: "menu-face",
    }),
  );
  const smoke = svg(
    "g",
    { class: "menu-smoke" },
    svg("path", { d: "M70 30q-8-9 0-17t0-13" }),
    svg("path", { d: "M128 30q8-9 0-17t0-13" }),
  );
  const picture = svg(
    "svg",
    { viewBox: "0 -20 200 184", class: "menu-toaster", "aria-hidden": "true" },
    smoke,
    slice,
    svg("path", {
      d: "M24 76q0-14 14-14h124q14 0 14 14v66q0 8-8 8H32q-8 0-8-8z",
      class: "menu-body",
    }),
    svg("path", { d: "M52 68h96", class: "menu-slot" }),
    svg("path", { d: "M36 86v42", class: "menu-shine" }),
    svg("rect", { x: 172, y: 92, width: 18, height: 10, rx: 4, class: "menu-lever" }),
    svg("circle", { cx: 100, cy: 116, r: 11, class: "menu-knob" }),
    svg("path", { d: "M100 116l6-7", class: "menu-face" }),
    svg("path", { d: "M42 150v8M158 150v8", class: "menu-slot" }),
  );
  const restarts = el("td", "", "0");
  const note = el("p", "menu-backoff");
  const head = el("tr", "", ...["NAME", "READY", "STATUS", "RESTARTS"].map((t) => el("th", "", t)));
  const row = el(
    "tr",
    "",
    el("td", "", "toaster-7d9f4"),
    el("td", "", "0/1"),
    el("td", "menu-status", "CrashLoopBackOff"),
    restarts,
  );
  const node = el("div", "menu-scene");
  node.append(picture, el("table", "menu-pods", head, row), note);

  let count = 0;
  let timer = 0;
  const tell = (seconds: number): void => {
    restarts.textContent = String(count);
    note.textContent = `Back-off ${seconds}s restarting failed container “toast”`;
  };
  const wait = (): void => {
    node.classList.remove("menu-up");
    let left = backoff(count);
    const tick = (): void => {
      if (left > 0) {
        tell(left--);
        timer = window.setTimeout(tick, 1000);
        return;
      }
      count++;
      node.classList.add("menu-up");
      restarts.textContent = String(count);
      note.textContent = "Error: bread is already toast";
      timer = window.setTimeout(wait, 1800);
    };
    tick();
  };
  return {
    node,
    start(calm: boolean): void {
      window.clearTimeout(timer);
      if (calm) {
        node.classList.add("menu-up");
        tell(backoff(count));
      } else wait();
    },
    stop: (): void => window.clearTimeout(timer),
  };
}

export function createMenu(root: HTMLElement, options: MenuOptions): Menu {
  const { settings } = options;
  const changed = (): void => options.changed(settings);
  const toaster = createToaster();

  // The title.
  const title = el("h1", "menu-title");
  title.setAttribute("aria-label", "CrashLoopBackOff");
  title.append(word("CRASHLOOP", "menu-word"), word("BACKOFF", "menu-word menu-second"));

  // The panels on the right.
  const panels = {} as Record<"settings" | "controls" | "help", HTMLElement>;
  const openers = {} as Record<keyof typeof panels, HTMLButtonElement>;
  let current: keyof typeof panels | null = null;
  let capturing: Action | null = null;

  const select = (next: keyof typeof panels | null): void => {
    current = next;
    capturing = null;
    showKeys();
    refused.textContent = "";
    for (const name of ["settings", "controls", "help"] as const) {
      panels[name].hidden = name !== next;
      openers[name].setAttribute("aria-expanded", String(name === next));
    }
    toaster.node.hidden = next !== null;
    box.classList.toggle("menu-reading", next !== null);
  };

  const panel = (name: keyof typeof panels, heading: string, ...children: Node[]): HTMLElement => {
    const node = el("section", "menu-panel", el("h2", "", heading), ...children);
    node.id = `menu-${name}`;
    node.setAttribute("aria-label", heading);
    node.append(button("menu-close", "Close", () => close()));
    node.hidden = true;
    openers[name] = button("menu-item", heading, () => (current === name ? close() : select(name)));
    openers[name].setAttribute("aria-controls", node.id);
    openers[name].setAttribute("aria-expanded", "false");
    return (panels[name] = node);
  };
  const close = (): void => {
    const from = current;
    select(null);
    if (from) openers[from].focus();
  };

  const syncs: (() => void)[] = [];
  const slider = (
    label: string,
    [min, max, step]: readonly [number, number, number],
    read: () => number,
    write: (value: number) => void,
    print: (value: number) => string,
  ): HTMLElement => {
    const input = el("input");
    input.type = "range";
    Object.assign(input, { min: String(min), max: String(max), step: String(step) });
    const output = el("span", "menu-value");
    const sync = (): void => {
      input.value = String(read());
      output.textContent = print(Number(input.value));
      input.setAttribute("aria-valuetext", output.textContent);
    };
    input.addEventListener("input", () => {
      write(Number(input.value));
      sync();
      changed();
    });
    syncs.push(sync);
    return field(label, input, output);
  };
  const toggle = (
    label: string,
    read: () => boolean,
    write: (on: boolean) => void,
  ): HTMLElement => {
    const input = el("input", "menu-switch");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    syncs.push(() => (input.checked = read()));
    input.addEventListener("change", () => {
      write(input.checked);
      changed();
    });
    return field(label, input);
  };

  const quality = el("select");
  for (const [value, label] of [
    ["", "Automatic"],
    ...(isPhone() ? [["phone", "Phone"] as const] : []),
    ["low", "Low (laptop on battery)"],
    ["medium", "Medium"],
    ["high", "High"],
    ["ultra", "Ultra (hear the fans)"],
  ] as const) {
    const option = el("option", "", label);
    option.value = value;
    quality.append(option);
  }
  quality.addEventListener("change", () => {
    settings.tier = (quality.value || null) as Tier | null;
    changed();
  });
  syncs.push(() => {
    const listed = [...quality.options].some((o) => o.value === settings.tier);
    quality.value = listed ? settings.tier! : "";
  });
  const sync = (): void => {
    for (const each of syncs) each();
    box.classList.toggle("menu-calm", settings.calm);
  };

  panel(
    "settings",
    "Settings",
    slider(
      "Volume",
      [0, 100, 5],
      () => Math.round(settings.volume * 100),
      (v) => (settings.volume = v / 100),
      (v) => (v === 0 ? "Muted" : `${v} %`),
    ),
    slider(
      "Look speed",
      [20, 300, 10],
      () => Math.round(settings.sensitivity * 100),
      (v) => (settings.sensitivity = v / 100),
      (v) => `${v} %`,
    ),
    toggle(
      "Invert Y",
      () => settings.invertY,
      (on) => (settings.invertY = on),
    ),
    slider(
      "Text size",
      [12, 22, 1],
      () => settings.textSize,
      (v) => (settings.textSize = v),
      (v) => `${v} px`,
    ),
    slider(
      "Terminal text",
      [9, 26, 1],
      () => settings.terminalSize || 9,
      (v) => (settings.terminalSize = v < 10 ? 0 : v),
      (v) => (v < 10 ? "Fit window" : `${v} px`),
    ),
    toggle(
      "Calm (less motion)",
      () => settings.calm,
      (on) => {
        settings.calm = on;
        box.classList.toggle("menu-calm", on);
        toaster.start(on);
      },
    ),
    field("Graphics", quality),
    el("p", "menu-note", "Graphics changes apply after reloading the page."),
  );

  // Rebinding.
  const keys = {} as Record<Action, HTMLButtonElement>;
  const refused = el("p", "menu-refused");
  refused.setAttribute("aria-live", "polite");
  const list = el("ul", "menu-keys");
  for (const action of ACTIONS) {
    keys[action] = button("menu-key", "", () => {
      showKeys();
      capturing = action;
      refused.textContent = "";
      keys[action].textContent = "Press a key… (Esc cancels)";
    });
    keys[action].addEventListener("blur", () => {
      if (capturing !== action) return;
      capturing = null;
      showKeys();
    });
    list.append(el("li", "", el("span", "", LABELS[action]), keys[action]));
  }
  function showKeys(): void {
    for (const action of ACTIONS) {
      const listed = settings.bindings[action].map(keyName).join(" · ") || "Not set";
      const names = listed === "Left Shift · Right Shift" ? "Shift" : listed;
      if (keys[action].textContent !== names) keys[action].textContent = names;
      keys[action].setAttribute("aria-label", `${LABELS[action]}: ${names}. Change`);
    }
  }
  panel(
    "controls",
    "Controls",
    list,
    el(
      "dl",
      "menu-fingers",
      ...TOUCH_CONTROLS.flatMap(([term, text]) => [
        el("dt", "", term),
        el("dd", "", ...rich(text)),
      ]),
    ),
    refused,
    button("menu-item", "Everything on one page", () => options.keys()),
    button("menu-quiet menu-restore", "Restore default keys", () => {
      settings.bindings = defaultSettings(settings.calm).bindings;
      showKeys();
      changed();
    }),
    el(
      "p",
      "menu-note menu-gamepad",
      "Mouse looks. Gamepad: sticks walk and look, A use, B back, X phone, Y handbook, LB hint, RB map, LT crouch, RT run, Start pause.",
    ),
  );

  const licences = el("a", "", "kubectl's licences");
  licences.href = "./LICENSES.txt";
  licences.target = "_blank";
  panel(
    "help",
    "Help",
    el(
      "dl",
      "",
      ...HELP.flatMap(([term, text]) => {
        const fingers = TOUCH_HELP[term];
        const said = el("dd", fingers ? "menu-keyed" : "", ...rich(text));
        const touched = fingers ? [el("dd", "menu-fingers", ...rich(fingers))] : [];
        return [el("dt", "", term), said, ...touched];
      }),
    ),
    el("p", "menu-note", "Not affiliated with Kubernetes or The Linux Foundation. ", licences),
  );

  // The column on the left.
  let started = false;
  const play = button("play", "Start your shift", () => options.play());
  const learn = button("menu-item", "Learn to play", () => options.learn());
  const bar = el("progress", "menu-bar");
  bar.max = 1;
  const barText = el("span");
  const load = el("p", "menu-load", barText, bar);
  load.hidden = true;

  const again = button("menu-item", "I made it worse. Start this problem again", () =>
    options.again(),
  );
  again.hidden = true;

  let confirm = 0;
  const calmDown = (): void => {
    window.clearTimeout(confirm);
    confirm = 0;
    erase.textContent = "Delete my progress";
    erase.classList.remove("menu-sure");
  };
  const erase = button("menu-quiet menu-erase", "Delete my progress", () => {
    if (!confirm) {
      const verb = root.classList.contains("touching") ? "Tap" : "Click";
      erase.textContent = `Really? ${verb} again. No backups.`;
      erase.classList.add("menu-sure");
      confirm = window.setTimeout(calmDown, 4000);
      return;
    }
    calmDown();
    options.reset();
    started = false;
    play.textContent = "Start your shift";
    erase.textContent = "Gone. Like the staging database.";
    confirm = 0;
  });
  erase.addEventListener("blur", calmDown);

  const tip = el("p", "menu-tip");
  let tipAt = Math.floor(Math.random() * TIPS.length);
  let tipTimer = 0;
  const nextTip = (): void => {
    tipAt = (tipAt + 1) % TIPS.length;
    tip.replaceChildren(el("strong", "", "Tip"), el("span", "", ...rich(TIPS[tipAt]!)));
  };

  const nav = el(
    "nav",
    "menu-nav",
    play,
    learn,
    load,
    again,
    openers.settings,
    openers.controls,
    openers.help,
    erase,
  );
  nav.setAttribute("aria-label", "Game menu");
  const page = el(
    "div",
    "menu-page",
    el(
      "div",
      "menu-column",
      title,
      el("p", "menu-tagline", "The building is the cluster. The cluster is on fire. This is fine."),
      nav,
    ),
    el("div", "menu-side", toaster.node, panels.settings, panels.controls, panels.help),
  );

  const box = el(
    "div",
    "menu",
    page,
    el(
      "footer",
      "",
      tip,
      el(
        "p",
        "menu-print",
        "Hyperloaf GmbH and everybody in it are made up. Not affiliated with Kubernetes, sadly.",
      ),
    ),
  );
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "CrashLoopBackOff menu");
  root.append(box);

  /** A captured key must not also click its button when it is released. */
  let swallow = "";
  box.addEventListener("keydown", (e) => {
    if (capturing) {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      const action = capturing;
      capturing = null;
      swallow = e.code;
      if (e.code !== "Escape") {
        const result = rebind(settings.bindings, action, e.code);
        refused.textContent = result.refused ?? "";
        if (!result.refused) {
          settings.bindings = result.bindings;
          changed();
        }
      }
      showKeys();
      return;
    }
    if (e.code === "Escape" && current) {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    // Up and down walk through the left column.
    if (!nav.contains(e.target as Node) || (e.code !== "ArrowUp" && e.code !== "ArrowDown")) return;
    e.preventDefault();
    const items = [...nav.querySelectorAll<HTMLButtonElement>("button:not([hidden])")];
    const at = items.indexOf(e.target as HTMLButtonElement);
    items[(at + (e.code === "ArrowUp" ? -1 : 1) + items.length) % items.length]?.focus();
  });
  box.addEventListener("keyup", (e) => {
    if (e.code === swallow) e.preventDefault();
    swallow = "";
  });

  const enter = (): void => {
    learn.classList.toggle("menu-first", !learned("crashloop"));
    sync();
    select(null);
    nextTip();
    window.clearInterval(tipTimer);
    tipTimer = window.setInterval(() => {
      if (!settings.calm) nextTip();
    }, 9000);
    toaster.start(settings.calm);
    play.focus({ preventScroll: true });
  };
  enter();

  let percent = -1;
  return {
    get open() {
      return !box.hidden;
    },
    show() {
      if (!box.hidden) return;
      play.textContent = started ? "Back to work" : "Start your shift";
      box.hidden = false;
      enter();
    },
    hide() {
      if (box.hidden) return;
      started = true;
      box.hidden = true;
      capturing = null;
      calmDown();
      window.clearInterval(tipTimer);
      toaster.stop();
    },
    stuck(value) {
      if (again.hidden === value) again.hidden = !value;
    },
    loading(progress) {
      const now = Math.floor(Math.max(0, Math.min(1, progress)) * 100);
      if (now === percent) return;
      percent = now;
      load.hidden = now === 100;
      bar.value = now / 100;
      barText.textContent = `Pulling image “kubectl:latest” … ${now} %`;
    },
  };
}
