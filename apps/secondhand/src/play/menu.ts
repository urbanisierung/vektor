/** The beginning, the cards between two loops, a break, and what became of the night. */
import { isPhone } from "@vektor/shell";
import {
  GOALS,
  type Goal,
  type Kept,
  keepersOf,
  nextGoal,
  type Outcome,
  today,
} from "../core/keep";
import { type Challenge, cleanName, NAME } from "../core/link";
import { describe } from "../core/parties";
import { ARMS, FOES, type Gear, GEARS, HARDER, HOURS, KEEPERS, type KeeperName, LOOPS, type Weapon } from "../core/tuning"; // prettier-ignore
import type { World } from "../core/world";
import { COLOURS } from "../look/shapes";
import { el } from "./dom";

export interface Menu {
  readonly open: boolean;
  /** A choice of cards is on screen: Escape does not close it. */
  readonly choosing: boolean;
  home(): void;
  pause(): void;
  arm(world: World): void;
  gear(world: World): void;
  results(world: World, outcome: Outcome, day: string | null, beat: Challenge | null): void;
  close(): void;
}
interface Acts {
  /** The night that is the same for all today, or one's own, or a friend's. */
  begin(what: "day" | "own" | "friend"): void;
  resume(): void;
  leave(): void;
  again(): void;
  arm(weapon: Weapon): void;
  gear(gear: Gear): void;
  changed(): void;
  pressed(card?: boolean): void;
  /** What there is to pass on. */
  link(): string;
}
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;
const row = (...nodes: Node[]): HTMLElement => el("div", { cls: "row" }, ...nodes);
const points = (n: number): string => n.toLocaleString("en");
export const nameOf = (id: string): string =>
  id in ARMS ? ARMS[id as Weapon].name : KEEPERS[id as KeeperName].name;
const line = (key: string, text: string): HTMLElement =>
  el("li", {}, el("b", {}, key), el("span", {}, text));
/** "14 moths, 2 beetles" */
function guests(world: World): string {
  // The last loop may open two gates.
  const parties = world.loop === LOOPS - 1 ? world.parties.slice(world.loop) : [world.parties[world.loop]!]; // prettier-ignore
  return parties
    .map((p) => {
      const list = describe(p).map(({ kind, count }) => (count === 1 && FOES[kind].price === 0 ? FOES[kind].name : `${count} ${count === 1 ? FOES[kind].name : FOES[kind].many}`)); // prettier-ignore
      const last = list.pop()!;
      return `${list.length ? `${list.join(", ")} and ` : ""}${last} from ${p.hour} o'clock`;
    })
    .join("; ");
}

export function createMenu(
  root: HTMLElement,
  kept: Kept,
  friend: Challenge | null,
  acts: Acts,
): Menu {
  // prettier-ignore
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let from = (): void => menu.home();
  let choosing = false;
  /** Cards and what they do, for the keys 1 to 3. */
  let cards: HTMLButtonElement[] = [];
  addEventListener("keydown", (e) => {
    const card = choosing && !e.repeat ? cards[Number(e.key) - 1] : undefined;
    card?.click();
  });
  const button = (text: string, run: () => void, cls = ""): HTMLButtonElement =>
    el(
      "button",
      {
        type: "button",
        cls: `btn ${cls}`.trim(),
        onclick() {
          acts.pressed();
          run();
        },
      },
      text,
    );
  const show = (kind: string, ...nodes: (Node | false | null)[]): void => {
    choosing = kind.includes("choice");
    if (!choosing) cards = [];
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    plate.scrollTop = 0;
    if (!isPhone()) plate.querySelector<HTMLElement>(".play")?.focus({ preventScroll: true });
  };
  const goal = (g: Goal | null): HTMLElement | null => {
    if (!g) return null;
    const have = Math.min(g.have(kept), g.need);
    const bar = el("i");
    bar.style.width = `${(have / g.need) * 100}%`;
    return el(
      "div",
      { cls: "goal" },
      el("span", {}, `${g.says} `, el("em", {}, g.need > 1 ? `${have} of ${g.need}` : "")),
      el("b", {}, `opens ${nameOf(g.id)}`),
      el("div", { cls: "bar" }, bar),
    );
  };
  const how = (): void => {
    const phone = isPhone();
    show(
      "",
      el("h2", {}, "How to play"),
      el("p", {}, "Keep the flame on the clock alight for half a minute. Then time runs back, one more gate opens, and you play the same half minute again, together with everybody you have been before."), // prettier-ignore
      el(
        "ul",
        { cls: "keys" },
        line(phone ? "Left thumb" : "W A S D", "Walk. Weapons aim and work by themselves."),
        line(phone ? "Round button" : "Space", "Dash. Nothing bites you while it lasts."),
        line("Short hand", "Points to the gate that opens next."),
        line("Long hand", "Whoever it passes over works twice as fast for a while."),
        line("The sun", "Within it one is dazzled and hits much less. Go out to meet them."),
        line("Springs", "If you fall or the flame goes out, a spring turns time back. The self that failed stays and helps."), // prettier-ignore
      ),
      !phone && el("p", {}, "Gamepad: stick, A to dash, Start for a break."),
      row(button("Back", () => from(), "play")),
    );
  };
  const slider = (name: "sound" | "music", text: string): HTMLElement =>
    el(
      "label",
      { cls: "slider" },
      text,
      el("input", {
        type: "range",
        min: "0",
        max: "1",
        step: "0.05",
        value: String(kept[name]),
        oninput(e) {
          kept[name] = Number((e.target as HTMLInputElement).value);
          acts.changed();
        },
      }),
    );
  const settings = (): void =>
    show("", el("h2", {}, "Settings"), slider("sound", "Sound"), slider("music", "Music"), row(button("Back", () => from(), "play"))); // prettier-ignore
  const records = (): void => {
    const days = Object.entries(kept.days).toSorted().toReversed().slice(0, 7);
    show(
      "wide",
      el("h2", {}, "Records"),
      el("p", {}, `${points(kept.nights)} nights, ${kept.wins} held to the end. ${points(kept.fallen)} foes brought down, ${kept.rescues} selves helped up.`), // prettier-ignore
      days.length > 0 &&
        el(
          "table",
          {},
          ...days.map(
            ([day, d]) =>
            el("tr", {}, el("th", {}, day), el("td", {}, d.won ? "whole night" : `${d.loops} of ${LOOPS} loops`), el("td", {}, points(d.score))), // prettier-ignore
          ),
        ),
      el(
        "ul",
        { cls: "goals" },
        ...GOALS.map((g) => {
          const done = g.have(kept) >= g.need;
          return el("li", { cls: done ? "done" : "" }, el("b", {}, nameOf(g.id)), ` ${g.says}`);
        }),
      ),
      row(button("Back", () => from(), "play")),
    );
  };
  const more = (): HTMLElement =>
    row(button("How to play", how, "quiet"), button("Records", records, "quiet"), button("Settings", settings, "quiet")); // prettier-ignore
  const own = (): void => {
    from = own;
    const open = keepersOf(kept);
    show(
      "wide",
      el("h2", {}, "A night of your own"),
      el("h3", {}, "Hour"),
      el(
        "div",
        { cls: "hours" },
        ...ROMAN.slice(0, HOURS).map((n, i) =>
          el(
            "button",
            {
              type: "button",
              cls: `hour ${kept.hour === i + 1 ? "on" : ""}`,
              disabled: i + 1 > kept.open,
              aria: { pressed: String(kept.hour === i + 1), label: `Hour ${i + 1}` },
              onclick() {
                acts.pressed();
                kept.hour = i + 1;
                acts.changed();
                own();
              },
            },
            n,
          ),
        ),
      ),
      el(
        "p",
        { cls: "says" },
        // Every hour keeps what those before it brought.
        kept.hour === 1 ? HARDER[0]! : HARDER.slice(1, kept.hour).join(" "),
        kept.best[kept.hour] ? ` Your best: ${points(kept.best[kept.hour]!)}.` : "",
      ),
      el("h3", {}, "Keeper"),
      el(
        "div",
        { cls: "keepers" },
        ...(Object.keys(KEEPERS) as KeeperName[]).map((k) => {
          const has = open.includes(k);
          return el(
            "button",
            {
              type: "button",
              cls: `keeper ${kept.keeper === k ? "on" : ""}`,
              disabled: !has,
              aria: { pressed: String(kept.keeper === k) },
              onclick() {
                acts.pressed();
                kept.keeper = k;
                acts.changed();
                own();
              },
            },
            el("b", {}, KEEPERS[k].name),
            el("span", {}, has ? KEEPERS[k].says : `${GOALS.find((g) => g.id === k)!.says}.`),
          );
        }),
      ),
      row(
        button("Begin", () => acts.begin("own"), "play"),
        button("Back", menu.home, "quiet"),
      ),
    );
  };
  /** Three cards to choose from. */
  const choice = (
    head: Node[],
    list: { name: string; says: string; colour: string; run(): void }[],
  ): void => {
    cards = list.map(({ name, says, colour, run }, i) => {
      const card = el(
        "button",
        {
          type: "button",
          cls: "card",
          onclick() {
            if (!choosing) return;
            choosing = false;
            acts.pressed(true);
            run();
          },
        },
        el("i", {}),
        el("b", {}, name),
        el("span", {}, says),
        isPhone() ? null : el("kbd", {}, String(i + 1)),
      );
      card.style.setProperty("--own", colour);
      return card;
    });
    show("choice", ...head, el("div", { cls: "cards" }, ...cards));
    // Not at once: whoever still holds the dash must not choose by accident.
    for (const c of cards) c.disabled = true;
    const now = cards;
    setTimeout(() => {
      for (const c of now) c.disabled = false;
      if (!isPhone() && cards === now) now[0]?.focus({ preventScroll: true });
    }, 350);
  };

  const share = (text: string): HTMLElement => {
    const said = el("p", { cls: "said", aria: { live: "polite" } });
    const name = el("input", {
      type: "text",
      maxLength: NAME,
      value: kept.name,
      placeholder: "Your name",
      autocomplete: "off",
      oninput() {
        kept.name = cleanName(name.value);
        acts.changed();
      },
    });
    name.setAttribute("aria-label", "Your name, for the link");
    name.addEventListener("keydown", (e) => e.stopPropagation());
    const send = async (): Promise<void> => {
      const url = acts.link();
      try {
        if (isPhone() && navigator.share) await navigator.share({ text, url });
        else {
          await navigator.clipboard.writeText(`${text}\n${url}`);
          said.textContent = "Copied. Your best self goes along with the link and helps whoever opens it."; // prettier-ignore
        }
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        // No clipboard here: then by hand.
        const field = el("input", { type: "text", value: url, readOnly: true });
        said.replaceChildren(field);
        field.select();
      }
    };
    return el(
      "div",
      { cls: "share" },
      name,
      button("Challenge a friend", () => void send()),
      said,
    );
  };

  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    get choosing() {
      return choosing;
    },
    home() {
      from = menu.home;
      const day = kept.days[today()];
      show(
        "home",
        el("h1", {}, "Second Hand"),
        el("p", {}, "Half a minute, over and over. Each time you are one more."),
        friend &&
          el(
            "div",
            { cls: "friend" },
            el("p", {}, el("b", {}, friend.name), ` made ${points(friend.score)} points in this night, and sends a self with ${ARMS[friend.weapon].name.toLowerCase()} along to help you.`), // prettier-ignore
            button("Take it on", () => acts.begin("friend"), "play"),
          ),
        row(
          button(day ? "Tonight, once more" : "Tonight", () => acts.begin("day"), friend ? "" : "play"), // prettier-ignore
          button("Your own night", own),
        ),
        el(
          "p",
          { cls: "says" },
          day
            ? `Tonight's best: ${points(day.score)}. Tomorrow another one comes.`
            : "Tonight's clock is the same for everybody, until midnight.",
        ),
        goal(nextGoal(kept)),
        more(),
      );
    },
    pause() {
      from = menu.pause;
      show("", el("h2", {}, "Time stands still"), row(button("Go on", acts.resume, "play"), button("Give up this night", acts.leave)), more()); // prettier-ignore
    },
    arm(world) {
      const kind = describe(world.parties[world.loop]!)[0]!.kind;
      choice(
        [
          el("h2", {}, world.loop === LOOPS - 1 ? "The last loop" : `Loop ${world.loop + 1} of ${LOOPS}`), // prettier-ignore
          el("p", {}, `New: ${guests(world)}. `, el("em", {}, FOES[kind].says)),
          el("p", { cls: "who" }, "What does this self carry?", ...world.selves.map(dot)),
        ],
        world.arms.map((w) => ({ name: ARMS[w].name, says: ARMS[w].says, colour: css(COLOURS[w]), run: () => acts.arm(w) })), // prettier-ignore
      );
    },
    gear(world) {
      choice(
        [
          el("h2", {}, world.flame === world.mostFlame ? "Held" : "Held, just"),
          el("p", {}, "One gear for all of you, for the rest of the night."),
        ],
        world.offers.map((g) => ({ name: GEARS[g].name, says: GEARS[g].says, colour: "#e0ab45", run: () => acts.gear(g) })), // prettier-ignore
      );
    },
    results(world, outcome, day, beat) {
      from = () => menu.results(world, outcome, day, beat);
      const won = world.phase === "won";
      const loops = won ? LOOPS : world.loop;
      const pips = "●".repeat(loops) + "○".repeat(LOOPS - loops);
      const most = Math.max(1, ...world.selves.map((s) => s.done));
      const hour = ROMAN[world.night.hour - 1]!;
      const text = `Second Hand, ${day ? `night of ${day}` : `hour ${hour}`}: ${won ? "held the whole night" : `${loops} of ${LOOPS} loops`}, ${points(world.score)} points ${pips}`; // prettier-ignore
      const against = beat !== null && (world.score > beat.score ? `You beat ${beat.name} by ${points(world.score - beat.score)}.` : `${beat.name} is ${points(beat.score - world.score + 1)} points ahead.`); // prettier-ignore
      show(
        "wide end",
        el("h2", {}, won ? "The night is over, and the flame burns" : "The clock stands still"),
        el("p", { cls: "pips", aria: { label: `${loops} of ${LOOPS} loops` } }, pips),
        el(
          "p",
          { cls: "total" },
          points(world.score),
          outcome.record && el("em", {}, " your best"),
        ),
        against !== false && el("p", {}, against),
        (outcome.opened.length > 0 || outcome.hour > 0) &&
          el(
            "p",
            { cls: "opened" },
            `New: ${[...outcome.opened.map(nameOf), ...(outcome.hour ? [`hour ${ROMAN[outcome.hour - 1]}`] : [])].join(", ")}`, // prettier-ignore
          ),
        el(
          "ol",
          { cls: "selves" },
          ...world.selves.map((s) => {
            const bar = el("i");
            bar.style.width = `${(s.done / most) * 100}%`;
            bar.style.background = css(COLOURS[s.weapon]);
            return el("li", {}, el("span", {}, s.name || ARMS[s.weapon].name, s.fell && " †"), el("div", { cls: "bar" }, bar)); // prettier-ignore
          }),
        ),
        goal(nextGoal(kept)),
        row(button("Once more", acts.again, "play"), button("Menu", acts.leave)),
        world.selves.some((s) => !s.name && s.length > 0) && share(text),
      );
    },
    close() {
      all.hidden = true;
      choosing = false;
    },
  };
  return menu;
}
/** An earlier self as a dot in the colour of its weapon. */
function dot({ weapon, name }: { weapon: Weapon; name: string }): HTMLElement {
  const i = el("i", { cls: "dot", title: name || ARMS[weapon].name });
  i.style.background = css(COLOURS[weapon]);
  return i;
}
