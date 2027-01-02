/** All pages: the title, a cradle, a break, the choice at the end, and what became of it. */
import { isPhone, learned, padPrefs, type PadPrefs, setPadPrefs } from "@vektor/shell";
import { clockOf, type Kept, today } from "../core/keep";
import { CRADLES, NAMES } from "../core/map";
import { cast, type Ending, hang, mostBreath, mostDraughts, mostLife, mostNotes, pour, type Progress, raise, recast, recastPrice, steps } from "../core/progress"; // prettier-ignore
import { armed, dayOf } from "../core/rounds";
import { BOSSES, FOES, type Head, HEAD_NAMES, HEADS, KINDS, MOST, price, RECAST, type Stat, STAT_NAMES, STATS, type Tone, TONE_NAMES, TONES, type Voice, VOICES } from "../core/tuning"; // prettier-ignore
import type { World } from "../core/world";
import { el } from "./dom";
import { GAME } from "./learn";
import { cradleName, whereTo } from "./words";

export interface Acts {
  descend(voice: Voice, again: boolean): void;
  proceed(): void;
  day(): void;
  rush(): void;
  learn(): void;
  keys(): void;
  resume(): void;
  leave(): void;
  again(): void;
  /** Gets up from a cradle, here or at another one. */
  rise(to?: string): void;
  choose(ending: Ending | null): void;
  changed(): void;
  pressed(what: "button" | "cast" | "no"): void;
}
export interface Menu {
  readonly open: boolean;
  /** What stands there cannot be left with Esc. */
  readonly firm: boolean;
  home(): void;
  pause(w: World): void;
  cradle(w: World): void;
  choice(w: World): void;
  ended(ending: Ending, p: Progress): void;
  results(what: "day" | "rush", w: World, best: boolean): void;
  close(): void;
  /** One page back. False when this is the first. */
  back(): boolean;
}
type Nodes = (Node | string | false | null | undefined)[];
export const ENDINGS: Readonly<
  Record<Ending, { name: string; says: string; pages: readonly string[] }>
> = {
  still: {
    name: "Still it",
    says: "The sea comes down over Tolmere, and everybody sleeps.",
    pages: [
      "You put your hand flat on the bronze, and it stopped.",
      "For the length of one breath the water stayed where it was, out of habit. Then it remembered.",
      "It came down slowly, like snow. Pell put out the lamps, one after the other, and did it properly.",
      "On still days the boats above hear nothing at all. They say it is the best place to sleep on the whole coast.",
    ],
  },
  ring: {
    name: "Ring it",
    says: "You take the rope from Ashlar. Tolmere stays, and stays awake.",
    pages: [
      "You took the rope. It was still warm.",
      "Down in the market a verger lifted its crook, listened, and lowered it again. The stroke was even now. One could think beside it.",
      "Pell brings you soup on Thursdays, and news of the lamps.",
      "You have not decided. You are ringing. For now that is an answer, and now is very long.",
    ],
  },
  peal: {
    name: "Call the peal",
    says: "Seven small bells that nobody remembers, by their names, in the right order. You have all the plates.",
    pages: [
      "You read the names aloud. Wren. Little Ede. Hob, who came in late. Sister May. The Widow, a little high. Corbel. And Anselm, who had never been rung, and found his note at the first try.",
      "Seven small bells can hold up a sea, if they take turns. Nobody had ever asked them.",
      "So now there is always one that rings and six that rest. The great ones sleep. Osmund snores.",
      "Under his own mark on the plate of the last bell you cut a second one beside yours. It says: Ashlar. It says: we tried.",
    ],
  },
};
const TICKS = 60;
const lasted = (ticks: number): string => {
  const m = Math.floor(ticks / TICKS / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
const NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
export const nth = (n: number): string => NTH[n] ?? `${n}th`;

const row = (...nodes: Nodes): HTMLElement => el("div", { cls: "row" }, ...nodes);
const marks = (n: number, of: number): string => "●".repeat(n) + "○".repeat(of - n);
const thing = (
  name: string,
  says: string,
  state: Node | string | null,
  ...act: Nodes
): HTMLElement =>
  el(
    "li",
    {},
    el("div", {}, el("b", {}, name), state && el("em", {}, state), el("span", {}, says)),
    ...act,
  );

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  /** Where "Back" goes. */
  let from: (() => void) | null = null;
  let firm = false;
  let world: World | null = null;

  const button = (
    text: string,
    run: () => void,
    cls = "",
    more: { disabled?: boolean; back?: boolean } = {},
  ): HTMLButtonElement =>
    // prettier-ignore
    el(
      "button",
      {
        type: "button",
        cls: `btn ${cls}`,
        disabled: more.disabled ?? false,
        ...(more.back ? { data: { back: "" } } : {}),
        onclick() {
          acts.pressed("button");
          run();
        },
      },
      text,
    );
  const show = (kind: string, ...nodes: Nodes): void => {
    // A page that is only drawn anew keeps its place, and what one stood on.
    const same = !all.hidden && all.className === `menu ${kind}`;
    const top = same ? plate.scrollTop : 0;
    const at = same ? [...plate.querySelectorAll("button, input")].indexOf(document.activeElement as HTMLElement) : -1; // prettier-ignore
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    firm = false;
    plate.scrollTop = top;
    const back = at >= 0 ? plate.querySelectorAll<HTMLElement>("button, input")[at] : null;
    if (back) back.focus({ preventScroll: true });
    else if (!isPhone()) plate.querySelector<HTMLElement>(".play")?.focus({ preventScroll: true });
  };
  const goBack = (text = "Back"): HTMLElement => button(text, () => from?.(), "", { back: true });

  // ---------------------------------------------------------------- settings, notebook

  const slider = (
    text: string,
    name: "sound" | "music" | "turn",
    least: number,
    most: number,
  ): HTMLElement =>
    el(
      "label",
      { cls: "slider" },
      el("span", {}, text),
      el("input", {
        type: "range",
        min: String(least),
        max: String(most),
        step: "0.05",
        value: String(kept[name]),
        oninput(e) {
          kept[name] = Number((e.target as HTMLInputElement).value);
          acts.changed();
        },
      }),
    );
  const tick = (text: string, name: "turned" | "still"): HTMLElement =>
    el(
      "label",
      { cls: "tick" },
      el("input", {
        type: "checkbox",
        checked: kept[name],
        onchange(e) {
          kept[name] = (e.target as HTMLInputElement).checked;
          acts.changed();
        },
      }),
      el("span", {}, text),
    );
  const pick = <T extends string>(
    text: string,
    of: Readonly<Record<T, string>>,
    now: () => T,
    set: (v: T) => void,
    again: () => void,
  ): HTMLElement =>
    // prettier-ignore
    el(
      "div",
      { cls: "pick" },
      el("span", {}, text),
      row(
        ...(Object.keys(of) as T[]).map((k) =>
          el(
            "button",
            {
              type: "button",
              cls: `chip ${now() === k ? "on" : ""}`,
              aria: { pressed: String(now() === k) },
              onclick() {
                acts.pressed("button");
                set(k);
                again();
              },
            },
            of[k],
          ),
        ),
      ),
    );
  const settings = (back: () => void) => (): void => {
    from = back;
    const again = settings(back);
    const founder = world?.mode === "story" ? world.p : kept.founder;
    show(
      "",
      el("h2", {}, "Settings"),
      slider("Sound", "sound", 0, 1),
      slider("Music", "music", 0, 1),
      slider("Turning", "turn", 0.3, 2.5),
      tick("Up looks down", "turned"),
      tick("Little shaking, calm camera", "still"),
      founder &&
        pick(
          "Bells",
          { true: VOICES.true.name, soft: VOICES.soft.name },
          () => founder.voice,
          (v: Voice) => {
            founder.voice = kept.voice = v;
            acts.changed();
          },
          again,
        ),
      founder && el("p", { cls: "dim" }, VOICES[founder.voice].says),
      isPhone() &&
        pick("Buttons", { small: "Small", medium: "Medium", large: "Large" }, () => padPrefs().size, (size: PadPrefs["size"]) => setPadPrefs({ size }), again), // prettier-ignore
      isPhone() &&
        pick("Under the", { right: "Right thumb", left: "Left thumb" }, () => padPrefs().hand, (hand: PadPrefs["hand"]) => setPadPrefs({ hand }), again), // prettier-ignore
      row(goBack()),
    );
  };
  const notebook = (back: () => void) => (): void => {
    from = back;
    const names = world?.mode === "story" ? world.p.names : (kept.founder?.names ?? []);
    show(
      "wide",
      el("h2", {}, "The notebook"),
      el("p", { cls: "dim" }, kept.heard.length === KINDS.length ? "You have stilled every kind of bell down there." : "A bell writes itself in here once you have stilled it, or it has fallen."), // prettier-ignore
      kept.heard.length > 0 && el("dl", {}, ...kept.heard.flatMap((k) => [el("dt", {}, FOES[k].name), el("dd", {}, FOES[k].says)])), // prettier-ignore
      names.length > 0 && el("h3", {}, `Name plates, ${names.length} of ${NAMES.length}`),
      names.length > 0 && el("dl", {}, ...NAMES.filter((n) => names.includes(n.id)).flatMap((n) => [el("dt", {}, n.name), el("dd", {}, n.says)])), // prettier-ignore
      kept.endings.length > 0 && el("p", { cls: "dim" }, `Endings seen: ${kept.endings.map((e) => ENDINGS[e].name).join(", ")}.`), // prettier-ignore
      row(goBack()),
    );
  };

  // ---------------------------------------------------------------- the title

  const voices = (again: boolean) => (): void => {
    from = home;
    const { founder } = kept;
    const go = (v: Voice): HTMLElement =>
      el(
        "button",
        { type: "button", cls: `card ${v === "true" ? "play" : ""}`, onclick: () => { acts.pressed("cast"); acts.descend(v, again); } }, // prettier-ignore
        el("b", {}, VOICES[v].name),
        el("span", {}, VOICES[v].says),
      );
    show(
      "wide",
      el(
        "h2",
        {},
        again ? `The ${nth((founder?.descent ?? 1) + 1)} descent` : "How shall they ring?",
      ),
      again && el("p", {}, "The city is as it was, and louder: faster tolls, thicker bronze, more of it to take. Your hammer, your tones and what you have become go down with you."), // prettier-ignore
      !again && founder !== null && !founder.ended && el("p", { cls: "warn" }, "The founder who is down there now will be forgotten."), // prettier-ignore
      el("div", { cls: "cards" }, go("true"), go("soft")),
      el("p", { cls: "dim" }, "You can change it at any time, in the settings."),
      row(goBack()),
    );
  };
  const home = (): void => {
    world = null;
    from = null;
    const { founder } = kept;
    const day = dayOf(today());
    const best = kept.days[day.date];
    const ends = founder?.ended;
    const nBosses = founder?.stilled.length ?? 0;
    show(
      "home",
      el("h1", {}, "Knell"),
      el("p", { cls: "lead" }, "The bells of a drowned city hold up the sea, and have rung themselves mad. You cast bells. Go down, and still them."), // prettier-ignore
      el(
        "nav",
        {},
        founder && !ends && button("Go on", acts.proceed, "play"),
        founder && !ends && el("p", { cls: "dim" }, `${cradleName(founder.cradle)}, ${lasted(founder.time)}. ${nBosses === 0 ? "No great bell is still yet." : `${nBosses} of ${BOSSES.length} great bells are still.`}${founder.descent > 1 ? ` The ${nth(founder.descent)} descent.` : ""}`), // prettier-ignore
        ends && button("Go down again, deeper", voices(true), "play"),
        button(founder ? "A new founder" : "Go down", voices(false), founder ? "" : "play"),
        button("Learn to play", acts.learn, learned(GAME) ? "" : "stand"),
        button("Toll of the day", dayPage),
        (nBosses > 0 || kept.rushFar > 0 || kept.endings.length > 0) &&
          button("Full peal", rushPage),
      ),
      best && el("p", { cls: "dim" }, best.won ? `Today's toll: stood, in ${clockOf(best.seconds)}.` : `Today's toll: ${best.rounds} of ${day.rounds.length} rounds.`), // prettier-ignore
      row(button("Notebook", notebook(home), "quiet"), button("Keys", acts.keys, "quiet"), button("Settings", settings(home), "quiet")), // prettier-ignore
    );
  };
  const dayPage = (): void => {
    from = home;
    const day = dayOf(today());
    const old = Object.entries(kept.days).toSorted().toReversed().filter(([d]) => d !== day.date).slice(0, 6); // prettier-ignore
    const best = kept.days[day.date];
    show(
      "",
      el("h2", {}, "Toll of the day"),
      el("p", {}, "Four rounds, the same today for everybody, with the same founder."),
      el("ol", { cls: "rounds" }, ...day.rounds.map((r) => el("li", {}, r.title))),
      el(
        "p",
        {},
        el("b", {}, "You carry: "),
        `${armed(day)}, ${day.draughts} draughts. ${day.twist}`,
      ),
      best && el("p", { cls: "gold" }, best.won ? `Stood today, in ${clockOf(best.seconds)}.` : `Your best today: ${best.rounds} of ${day.rounds.length} rounds.`), // prettier-ignore
      old.length > 0 && el("table", {}, ...old.map(([d, k]) => el("tr", {}, el("th", {}, d), el("td", {}, k.won ? clockOf(k.seconds) : `${k.rounds} rounds`)))), // prettier-ignore
      row(button("Ring in", acts.day, "play"), goBack()),
    );
  };
  const rushPage = (): void => {
    from = home;
    const time = kept.rush[kept.voice];
    show(
      "",
      el("h2", {}, "Full peal"),
      el(
        "p",
        {},
        "All great bells, one after the other, with a founder who is cast for it and draughts that have to last.",
      ),
      el("ol", { cls: "rounds" }, ...BOSSES.map((b, i) => el("li", {}, i <= kept.rushFar || kept.heard.includes(b) ? b === "prime" ? "Prime and Compline" : FOES[b].boss!.title : "Not met yet"))), // prettier-ignore
      kept.rushFar > 0 && el("p", { cls: "gold" }, time > 0 ? `Your fastest, with ${VOICES[kept.voice].name.toLowerCase()}: ${clockOf(time)}.` : `Your farthest: ${kept.rushFar} of ${BOSSES.length}.`), // prettier-ignore
      pick("Bells", { true: VOICES.true.name, soft: VOICES.soft.name }, () => kept.voice, (v: Voice) => { kept.voice = v; acts.changed(); }, rushPage), // prettier-ignore
      row(button("Ring in", acts.rush, "play"), goBack()),
    );
  };

  // ---------------------------------------------------------------- at a cradle

  let shelf: "body" | "hammer" | "tones" | "ways" = "body";
  const cradle = (): void => {
    const w = world!;
    const { p } = w;
    from = null;
    const buy = (run: () => boolean): void => {
      acts.pressed(run() ? "cast" : "no");
      acts.changed();
      cradle();
    };
    const tab = (id: typeof shelf, text: string): HTMLElement =>
      el("button", { type: "button", cls: `chip ${shelf === id ? "on" : ""}`, aria: { pressed: String(shelf === id) }, onclick: () => { acts.pressed("button"); shelf = id; cradle(); } }, text); // prettier-ignore
    const forIt = (text: string, cost: number, run: () => boolean): HTMLElement =>
      el("button", { type: "button", cls: "buy", disabled: p.bronze < cost, onclick: () => buy(run) }, text, el("b", {}, String(cost))); // prettier-ignore
    const gains: Readonly<Record<Stat, string>> = {
      body: `Life ${mostLife(p)}`,
      lungs: `Breath ${mostBreath(p)}`,
      arm: `Blows ${Math.round((1 + p.stats.arm * 0.075) * 100)} %`,
      ear: `${mostNotes(p)} notes`,
    };
    const page = (): Node[] => {
      if (shelf === "body") {
        const cost = price(steps(p));
        return [
          el(
            "p",
            { cls: "dim" },
            `Bronze poured into yourself. Each step makes the next one dearer, whichever it is.`,
          ),
          el("ul", { cls: "shelf" }, ...STAT_NAMES.map((s) => thing(STATS[s].name, STATS[s].says, `${p.stats[s]} · ${gains[s]}`, p.stats[s] < MOST ? forIt("Cast", cost, () => raise(p, s)) : el("i", {}, "Full")))), // prettier-ignore
        ];
      }
      if (shelf === "hammer")
        return [
          el(
            "ul",
            { cls: "shelf" },
            ...HEAD_NAMES.map((h: Head) => {
              const has = p.heads[h];
              const { name, says, price: cost } = HEADS[h];
              if (has === undefined) {
                if (!p.taken.includes(`head-${h}`)) return thing("A mould that is still missing", "Somewhere in Tolmere, in a founder's chest.", null); // prettier-ignore
                return thing(
                  name,
                  says,
                  null,
                  forIt("Pour", cost, () => pour(p, h)),
                );
              }
              return thing(
                name,
                says,
                marks(has, RECAST.most),
                has < RECAST.most ? forIt("Recast", recastPrice(p, h), () => recast(p, h)) : null,
                p.head === h ? el("i", {}, "On the shaft") : el("button", { type: "button", cls: "buy", onclick: () => buy(() => { p.head = h; return true; }) }, "Take"), // prettier-ignore
              );
            }),
          ),
        ];
      if (shelf === "tones")
        return [
          el(
            "p",
            { cls: "dim" },
            "Your own bell holds two tones. A stilled toll gives a note, and notes pay for tones.",
          ),
          el(
            "ul",
            { cls: "shelf" },
            ...TONE_NAMES.map((t: Tone) => {
              const { name, says, notes, price: cost } = TONES[t];
              if (!p.moulds.includes(t)) return thing("A mould that is still missing", "Somewhere in Tolmere, in a founder's chest.", null); // prettier-ignore
              const state = `${notes} notes`;
              if (!p.tones.includes(t))
                return thing(
                  name,
                  says,
                  state,
                  forIt("Cast", cost, () => cast(p, t)),
                );
              return thing(name, says, state, ...([0, 1] as const).map((i) => (p.hung[i] === t ? el("i", {}, i ? "Second" : "First") : el("button", { type: "button", cls: "buy", onclick: () => buy(() => hang(p, t, i)) }, i ? "As second" : "As first")))); // prettier-ignore
            }),
          ),
        ];
      const others = CRADLES.filter((c) => p.lit.includes(c.id));
      return [
        el(
          "p",
          { cls: "dim" },
          "Between fires that you have lit it is only a few steps, if one closes one's eyes.",
        ),
        el("ul", { cls: "shelf" }, ...others.map((c) => thing(c.name, "", c.id === p.cradle ? "Here" : null, c.id !== p.cradle && el("button", { type: "button", cls: "buy", onclick: () => { acts.pressed("cast"); acts.rise(c.id); } }, "Go")))), // prettier-ignore
      ];
    };
    show(
      "cradle",
      el("div", { cls: "head" }, el("h2", {}, cradleName(p.cradle)), el("span", { cls: "bronze" }, el("b", {}, String(p.bronze)), " bronze")), // prettier-ignore
      row(tab("body", "Yourself"), tab("hammer", "Hammer"), tab("tones", "Tones"), p.lit.length > 1 && tab("ways", "Other fires")), // prettier-ignore
      ...page(),
      row(button("Get up", () => acts.rise(), "play", { back: true }), button("Notebook", notebook(cradle), "quiet"), el("span", { cls: "dim" }, `${mostDraughts(p)} draughts, filled`)), // prettier-ignore
    );
  };

  // ---------------------------------------------------------------- a break, the end, results

  const pause = (): void => {
    from = null;
    const w = world;
    const story = w?.mode === "story";
    show(
      "",
      el("h2", {}, "A rest between strokes"),
      story && el("p", {}, whereTo(w.p.stilled)),
      story && el("p", { cls: "dim" }, `${w.p.stilled.length} of ${BOSSES.length} great bells still, ${w.p.stills} tolls stilled, ${w.p.falls} falls, ${lasted(w.p.time)}.`), // prettier-ignore
      el(
        "nav",
        {},
        button("Go on", acts.resume, "play", { back: true }),
        button("Keys", acts.keys),
        button("Notebook", notebook(pause)),
        button("Settings", settings(pause)),
        story && button("Learn to play", acts.learn),
        button(story ? "Leave it for today" : "Give up", acts.leave),
      ),
      story && el("p", { cls: "dim" }, "Everything is kept. You will wake at the last cradle."),
    );
  };
  return {
    get open() {
      return !all.hidden;
    },
    get firm() {
      return firm;
    },
    home,
    pause(w) {
      world = w;
      pause();
    },
    cradle(w) {
      world = w;
      shelf = "body";
      cradle();
    },
    choice(w) {
      world = w;
      const n = w.p.names.length;
      const card = (e: Ending): HTMLElement => {
        const missing = e === "peal" && n < NAMES.length;
        return el("button", { type: "button", cls: "card", disabled: missing, onclick: () => { acts.pressed("cast"); acts.choose(e); } }, el("b", {}, missing ? "Seven small bells" : ENDINGS[e].name), el("span", {}, missing ? `There were others once. You have ${n} of ${NAMES.length} name plates.` : ENDINGS[e].says)); // prettier-ignore
      };
      show(
        "wide",
        el("h2", {}, "The First Bell hangs still under your hand"),
        el("p", {}, "It has a little sound left in it. Enough for as long as this takes."),
        el("div", { cls: "cards" }, card("still"), card("ring"), card("peal")),
        row(button("Not yet", () => acts.choose(null), "", { back: true })),
      );
      firm = true;
    },
    ended(ending, p) {
      world = null;
      show(
        "",
        el("h2", {}, ENDINGS[ending].name),
        el("table", {}, ...([["Time", lasted(p.time)], ["Tolls stilled", String(p.stills)], ["Falls", String(p.falls)], ["Name plates", `${p.names.length} of ${NAMES.length}`], ["Bells", VOICES[p.voice].name]] as const).map(([a, b]) => el("tr", {}, el("th", {}, a), el("td", {}, b)))), // prettier-ignore
        el(
          "p",
          {},
          "Whoever goes down again takes everything along that was cast, and finds the city deeper, and louder.",
        ),
        row(button("To the title", acts.leave, "play")),
      );
      firm = true;
    },
    results(what, w, best) {
      world = w;
      const rounds = w.won ? w.rounds.length : w.round;
      show(
        "",
        el("h2", {}, w.won ? (what === "rush" ? "All of them are still" : "Today's toll is stood") : what === "rush" ? "The peal breaks off" : "Not today, or not yet"), // prettier-ignore
        el(
          "p",
          { cls: "total" },
          w.won ? clockOf(w.clock / TICKS) : `${rounds} of ${w.rounds.length}`,
        ),
        best && el("p", { cls: "gold" }, what === "day" ? "Your best today." : "Your best so far."),
        !w.won && el("p", { cls: "dim" }, `It was ${w.rounds[w.round]?.title ?? "the last one"}.`),
        row(
          button("Once more", acts.again, "play"),
          button("To the title", acts.leave, "", { back: true }),
        ),
      );
      firm = true;
    },
    close() {
      all.hidden = true;
      firm = false;
    },
    back() {
      if (!from) return false;
      const to = from;
      to();
      return true;
    },
  };
}
