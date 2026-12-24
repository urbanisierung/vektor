/** The front menu, the match setup, training and settings. */
import { kitsFor } from "../../clubs/kits";
import { CLUBS, clubOf, type Kit } from "../../clubs/list";
import { ACTIONS, type Action, DEFAULTS } from "../settings";
import { cupScreen, leagueScreen } from "./contest";
import type { Choice } from "./logic";
import { drawMap, PLACES } from "./map";
import { button, chips, crest, h, type Menu, type Screen, slider } from "./ui";

/** A match of the draft. */
export const choiceOf = (m: Menu, more: Partial<Choice> = {}): Choice => ({
  home: m.draft.home,
  away: m.draft.away,
  hour: m.draft.hour,
  sky: m.draft.sky,
  minutes: m.draft.minutes,
  skill: m.draft.skill,
  pads: m.draft.pads,
  help: m.settings.help,
  ...more,
});

const tile = (go: string, run: () => void, title: string, note: string, cls = "") =>
  button(go, run, `tile ${cls}`, h("b", {}, title), h("small", {}, note));

export const main: Screen = (m) => {
  const [a, b] = [clubOf(m.draft.home), clubOf(m.draft.away)];
  return {
    name: "main",
    title: "Floodlight",
    body: [
      h(
        "nav",
        "tiles",
        tile(
          "kickoff",
          () => m.play(choiceOf(m, { pads: "home,none" })),
          "Kick off",
          `${a.name} v ${b.name}`,
          "hero",
        ),
        tile("setup", () => m.open(setup(0)), "Quick match", "Clubs, sky, players"),
        tile("cup", () => m.open(cupScreen), "Floodlight Cup", "Sixteen clubs, knockout"),
        tile("league", () => m.open(leagueScreen), "League", "Fifteen match days"),
        tile("shootout", () => m.open(setup(3)), "Penalties", "Shootout"),
        tile("training", () => m.open(training), "Training", "Six short drills"),
        tile("settings", () => m.open(settingsScreen), "Settings", "Camera, sound, controls"),
      ),
    ],
  };
};

const bars = (n: number, draw: (i: number) => string): string =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");

function shirt(kit: Kit, id: string): HTMLElement {
  const body = "M30 8L42 4Q50 12 58 4L70 8L92 26L82 40L72 33L72 78L28 78L28 33L18 40L8 26Z";
  const s = kit.second;
  const patterns: Record<Kit["pattern"], string> = {
    plain: "",
    stripes: bars(6, (i) => `<rect x="${12 + i * 14}" width="7" height="80" fill="${s}"/>`),
    hoops: bars(5, (i) => `<rect y="${12 + i * 14}" width="100" height="7" fill="${s}"/>`),
    pinstripes: bars(12, (i) => `<rect x="${11 + i * 7}" width="1.5" height="80" fill="${s}"/>`),
    halves: `<rect x="50" width="50" height="80" fill="${s}"/>`,
    sash: `<path d="M24 0L40 0L82 80L66 80Z" fill="${s}"/>`,
    sleeves: `<path d="M30 8L8 26L18 40L30 30ZM70 8L92 26L82 40L70 30Z" fill="${s}"/>`,
  };
  const el = h("span", { class: "kit", "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 132"><clipPath id="${id}"><path d="${body}"/></clipPath><g clip-path="url(#${id})"><rect width="100" height="80" fill="${kit.shirt}"/>${patterns[kit.pattern]}</g><path d="${body}" fill="none" stroke="#f4f1e8" stroke-width="1.5"/><path d="M30 80L70 80L74 104L54 104L50 94L46 104L26 104Z" fill="${kit.shorts}" stroke="#f4f1e8"/><path d="M31 108H43V130H31ZM57 108H69V130H57Z" fill="${kit.socks}" stroke="#f4f1e8"/></svg>`;
  return el;
}

function pick(m: Menu, id: string): void {
  const d = m.draft;
  const other = d.side === "home" ? "away" : "home";
  if (d[other] === id) d[other] = d[d.side];
  d[d.side] = id;
  d.side = other;
  m.refresh();
}

/** `ends` 3: a shootout only. */
const setup =
  (ends: 0 | 3): Screen =>
  (m) => {
    const d = m.draft;
    const kits = kitsFor(clubOf(d.home), clubOf(d.away));
    const map = h("div", "map", drawMap());
    for (const club of CLUBS) {
      const [x, y] = PLACES[club.id]!;
      const at = button(`club:${club.id}`, () => pick(m, club.id), "pin", crest(club, 36));
      at.style.left = `${x}%`;
      at.style.top = `${(y / 80) * 100}%`;
      at.title = at.ariaLabel = `${club.name}, ${club.city}`;
      at.dataset["picked"] = club.id === d.home ? "home" : club.id === d.away ? "away" : "";
      map.append(at);
    }
    const side = (which: "home" | "away", kit: Kit) => {
      const club = clubOf(d[which]);
      const el = button(
        `side:${which}`,
        () => {
          d.side = which;
          m.refresh();
        },
        "side",
        shirt(kit, `clip-${which}`),
        h(
          "span",
          {},
          h("small", {}, which === "home" ? "Home" : "Away"),
          h("b", {}, club.name),
          h("small", {}, which === "home" ? club.stadium.name : club.city),
        ),
      );
      el.setAttribute("aria-pressed", String(d.side === which));
      return el;
    };
    return {
      name: ends ? "shootout" : "setup",
      title: ends ? "Penalty shootout" : "Quick match",
      body: [
        h("div", "sides", side("home", kits.home), side("away", kits.away)),
        h("div", "mapbox", map),
        chips(
          m,
          "hour",
          "Kick-off",
          [
            [12, "Noon"],
            [18, "Golden hour"],
            [20, "Dusk"],
            [22, "Night"],
          ],
          d.hour,
          (v) => (d.hour = v),
        ),
        chips(
          m,
          "sky",
          "Weather",
          ["clear", "clouds", "rain", "snow", "fog"].map(
            (s) => [s, s[0]!.toUpperCase() + s.slice(1)] as const,
          ),
          d.sky,
          (v) => (d.sky = v),
        ),
        ends
          ? ""
          : chips(
              m,
              "minutes",
              "Minutes a half",
              [2, 4, 6, 10].map((n) => [n, String(n)] as const),
              d.minutes,
              (v) => (d.minutes = v),
            ),
        chips(
          m,
          "skill",
          "Difficulty",
          [
            [0, "Easy"],
            [1, "Normal"],
            [2, "Hard"],
          ],
          d.skill,
          (v) => (d.skill = v),
        ),
        chips(
          m,
          "pads",
          "Players",
          [
            ["home,none", "One"],
            ["home,home", "Two together"],
            ["home,away", "Two against"],
          ],
          d.pads,
          (v) => (d.pads = v),
        ),
        button("play", () => m.play(choiceOf(m, { ends })), "primary", "Play"),
      ],
    };
  };

const KEY_NAMES: Record<string, string> = {
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  ShiftLeft: "Left Shift",
  ShiftRight: "Right Shift",
};
const keyName = (code: string): string => KEY_NAMES[code] ?? code.replace(/^(Key|Digit)/, "");
const PAD_NAMES = "A,B,X,Y,LB,RB,LT,RT,Back,Start,L stick,R stick,D up,D down,D left,D right".split(
  ",",
);
const padName = (i: number): string => PAD_NAMES[i] ?? (i < 0 ? "none" : `Button ${i}`);

const training: Screen = (m) => {
  const { keys } = m.settings;
  const device = m.input.device;
  const say = (action: Action & ("pass" | "through" | "loft" | "shoot" | "switch")): string => {
    if (device === "keys") return `press ${keyName(keys[action])}`;
    if (device === "pad") return `press ${padName(m.settings.pad[action])}`;
    const touch = {
      pass: "Pass",
      through: "Through",
      loft: "Slide",
      shoot: "Shoot",
      switch: "Switch",
    };
    return `tap ${action === "loft" ? "Through" : touch[action]}`;
  };
  const aim = device === "keys" ? "Aim with the arrows" : "Aim with the stick";
  const shoot =
    device === "touch"
      ? "Swipe towards the goal, or hold Shoot; a curved swipe bends the ball."
      : `Hold to load power: ${say("shoot")}, then let go. ${aim}.`;
  const drills = [
    [
      "Passing",
      `${aim} at a free mate and ${say("pass")}. To send him into space, ${say("through")}.`,
    ],
    ["Shooting", shoot],
    [
      "Crossing",
      device === "touch"
        ? "From the wing, tap Through twice to loft it into the box."
        : `From the wing, ${say("loft")} to put it in the box.`,
    ],
    [
      "Defending",
      `Stay between him and your goal. ${say("pass")} to press, ${say("shoot")} to tackle, ${say("switch")} to change player.`,
    ],
    ["Free kicks", `${shoot} Go over or round the wall.`],
    ["Penalties", `${aim} at a corner. ${shoot}`],
  ] as const;
  return {
    name: "training",
    title: "Training",
    body: [
      h(
        "nav",
        "tiles",
        ...drills.map(([name, how], i) =>
          tile(
            `drill:${i + 1}`,
            () => m.play(choiceOf(m, { pads: "home,none", drill: i + 1 })),
            name,
            how,
          ),
        ),
      ),
    ],
  };
};

function remap(m: Menu, action: Action, kind: "key" | "pad"): HTMLElement {
  const map = (kind === "key" ? m.settings.keys : m.settings.pad) as Record<
    Action,
    string | number
  >;
  const value = map[action];
  const el = button(
    `map:${kind}:${action}`,
    () => {
      el.textContent = kind === "key" ? "Press a key" : "Press a button";
      m.capture(kind, (got) => {
        if (got !== null) {
          // Whoever had it takes the old one.
          for (const other of ACTIONS) if (map[other] === got) map[other] = value;
          map[action] = got;
          m.save();
        }
        m.refresh();
      });
    },
    "chip",
    kind === "key" ? keyName(String(value)) : padName(Number(value)),
  );
  el.setAttribute("aria-label", `${action}: change ${kind === "key" ? "key" : "pad button"}`);
  return el;
}

export const settingsScreen: Screen = (m) => {
  const s = m.settings;
  const set =
    <K extends keyof typeof s>(key: K) =>
    (value: (typeof s)[K]) => {
      s[key] = value;
      m.save();
    };
  const toggle = (
    key: "autoSwitch" | "autoSprint" | "vibration" | "radar" | "colourBlind" | "calm",
    label: string,
  ) =>
    chips(
      m,
      key,
      label,
      [
        [true, "On"],
        [false, "Off"],
      ],
      s[key],
      set(key),
    );
  return {
    name: "settings",
    title: "Settings",
    body: [
      chips(
        m,
        "quality",
        "Picture quality",
        [
          ["auto", "Auto"],
          ["low", "Low"],
          ["medium", "Medium"],
          ["high", "High"],
        ],
        s.quality,
        set("quality"),
      ),
      h("p", "note", "A new quality applies at the next kick-off."),
      chips(
        m,
        "camera",
        "Camera",
        [
          ["tele", "Television"],
          ["wide", "Wide"],
          ["end", "End to end"],
          ["behind", "Behind player"],
        ],
        s.camera,
        set("camera"),
      ),
      slider("zoom", "Zoom", s.zoom, set("zoom")),
      slider("height", "Camera height", s.height, set("height")),
      chips(
        m,
        "replays",
        "Replays",
        [
          ["all", "All"],
          ["goals", "Goals"],
          ["none", "None"],
        ],
        s.replays,
        set("replays"),
      ),
      chips(
        m,
        "help",
        "Passing and shooting help",
        [
          [0, "Full"],
          [1, "Some"],
          [2, "None"],
        ],
        s.help,
        set("help"),
      ),
      toggle("autoSwitch", "Auto switch player"),
      toggle("autoSprint", "Auto sprint"),
      toggle("vibration", "Vibration"),
      toggle("radar", "Radar"),
      toggle("colourBlind", "Colour-blind markers"),
      toggle("calm", "Reduced motion"),
      h("h2", {}, "Sound"),
      ...(["master", "crowd", "effects", "music"] as const).map((v) =>
        slider(`volume:${v}`, v[0]!.toUpperCase() + v.slice(1), s.volumes[v], (value) => {
          s.volumes[v] = value;
          m.save();
        }),
      ),
      h("h2", {}, "Controls (key, gamepad)"),
      ...ACTIONS.map((a) =>
        h(
          "div",
          "row",
          h("span", "label", a[0]!.toUpperCase() + a.slice(1)),
          h("div", "chips", remap(m, a, "key"), remap(m, a, "pad")),
        ),
      ),
      button(
        "defaults",
        () => {
          const { taught, last } = s;
          Object.assign(s, structuredClone(DEFAULTS), { taught, last });
          m.save();
          m.refresh();
        },
        "chip",
        "Back to defaults",
      ),
    ],
  };
};
