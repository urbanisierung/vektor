/** All pages: the beginning, what to play, the boathouse, settings, a break, and how it went. */
import { isPhone, learned } from "@vektor/shell";
import { type Drill, DRILLS, type DrillKind, type Medal, MEDALS } from "../core/drills";
import { BALL_NAMES, BALLS, type Goal, GOALS, type Kept, type Kind, medal, nextGoal, open, type Outcome, PAINT_NAMES, PAINTS, today } from "../core/keep"; // prettier-ignore
import { clubOf, type Cup, cupFixture, CUPS, dayOf, type Fixture, LEAGUES, newSeason, placeOf, ROUNDS, seasonFixture, seasonOver, STAGES, table } from "../core/league"; // prettier-ignore
import { type BoatName, BOAT_NAMES, BOATS, SKILLS, TUB_NAMES, TUBS, TWIST_NAMES, TWISTS } from "../core/tuning"; // prettier-ignore
import { pointsOf, type World } from "../core/world";
import { el } from "./dom";
import { css } from "./hud";
import { GAME } from "./learn";

/** A match that somebody wants to play. */
export interface Ask {
  kind: Kind;
  fixture: Fixture;
  cup?: { id: string; round: number };
  day?: { date: string; round: number; points: number };
}
export interface Menu {
  readonly open: boolean;
  home(): void;
  pause(drill: boolean): void;
  results(world: World, ask: Ask, outcome: Outcome, more: { record: boolean; opened: Goal[] } | null): void; // prettier-ignore
  drilled(drill: Drill, done: { record: boolean; opened: Goal[] }): void;
  wait(text: string): void;
  close(): void;
}
interface Acts {
  begin(ask: Ask): void;
  drill(kind: DrillKind): void;
  learn(): void;
  keys(): void;
  resume(): void;
  again(): void;
  leave(): void;
  changed(): void;
  pressed(): void;
}
const row = (...nodes: (Node | false)[]): HTMLElement => el("div", { cls: "row" }, ...nodes);
const points = (n: number): string => n.toLocaleString("en");
const swatch = (hull: number, trim: number): HTMLElement => {
  const i = el("i", { cls: "swatch" });
  i.style.background = `linear-gradient(${css(hull)} 0 62%, ${css(trim)} 62% 78%, ${css(hull)} 78%)`;
  return i;
};
const nameOf = ({ kind, id }: Goal): string =>
  kind === "boat" ? BOATS[id as BoatName].name : kind === "paint" ? `${PAINTS[id as keyof typeof PAINTS].name} paint` : `${BALLS[id as keyof typeof BALLS]} ball`; // prettier-ignore
const seed = (): number => Math.floor(Math.random() * 2 ** 31);

const result = (d: DrillKind, n: number): string => (d.timed ? `${n.toFixed(1)} s` : String(n));
const news = (list: readonly Goal[]): HTMLElement | false =>
  list.length > 0 && el("p", { cls: "opened" }, `New in the boathouse: ${list.map(nameOf).join(", ")}`); // prettier-ignore
const stat = (name: string, value: number): HTMLElement => {
  const i = el("i");
  i.style.width = `${Math.max(6, Math.min(100, (value - 0.8) * 200))}%`;
  return el("div", { cls: "stat" }, el("span", {}, name), el("div", { cls: "bar" }, i));
};
export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let from = (): void => menu.home();

  const button = (text: string, run: () => void, cls = "", disabled = false): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`.trim(), disabled, onclick: () => (acts.pressed(), run()) }, text); // prettier-ignore
  const show = (kind: string, ...nodes: (Node | false | null | undefined)[]): void => {
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    plate.scrollTop = 0;
    if (!isPhone()) plate.querySelector<HTMLElement>(".play")?.focus({ preventScroll: true });
  };
  const back = (): HTMLElement => button("Back", () => from(), "quiet");
  const goal = (g: Goal | null): HTMLElement | null => {
    if (!g) return null;
    const have = Math.min(g.have(kept), g.need);
    const bar = el("i");
    bar.style.width = `${(have / g.need) * 100}%`;
    return el("div", { cls: "goal" }, el("span", {}, `${g.says} `, el("em", {}, g.need > 1 ? `${have} of ${g.need}` : "")), el("b", {}, nameOf(g)), el("div", { cls: "bar" }, bar)); // prettier-ignore
  };
  /** One of several, side by side. */
  const pick = <T extends string | number>(
    title: string,
    options: readonly { id: T; name: string; off?: boolean }[],
    now: T,
    set: (id: T) => void,
  ): HTMLElement =>
    // prettier-ignore
    el(
      "fieldset",
      { cls: "pick" },
      el("legend", {}, title),
      ...options.map(({ id, name, off }) =>
        el("button", { type: "button", cls: `opt ${id === now ? "on" : ""}`, disabled: off, aria: { pressed: String(id === now) }, onclick: () => (acts.pressed(), set(id), acts.changed()) }, name), // prettier-ignore
      ),
    );
  const sizes = ([1, 2, 3] as const).map((id) => ({ id, name: `${id} against ${id}` }));

  // ---------------------------------------------------------------- what to play

  const quick = (): void => {
    from = menu.home;
    const others = (): string => {
      const at = TUB_NAMES.indexOf(kept.tub);
      return ["loofah", "backwash", "grout", "coldtap", "lily"][(at + kept.matches) % 5]!;
    };
    const set =
      <K extends "tub" | "twist" | "size" | "skill" | "minutes">(key: K) =>
      (id: Kept[K]): void => {
        // prettier-ignore
        kept[key] = id;
        quick();
      };
    const fixture = (): Fixture => ({ tub: kept.tub, twist: kept.twist, size: kept.size, skill: kept.skill, mate: Math.min(3, kept.skill + 1), club: others(), seed: seed(), seconds: kept.minutes * 60 }); // prettier-ignore
    show(
      "wide",
      el("h2", {}, "Quick match"),
      pick(
        "Tub",
        TUB_NAMES.map((id) => ({ id, name: TUBS[id].name })),
        kept.tub,
        set("tub"),
      ),
      el("p", { cls: "says" }, TUBS[kept.tub].says),
      pick("Boats", sizes, kept.size, set("size")),
      pick("They are", SKILLS.map((s, id) => ({ id, name: s.name })), kept.skill, set("skill")), // prettier-ignore
      el("p", { cls: "says" }, SKILLS[kept.skill]!.says),
      pick("Rules", TWIST_NAMES.map((id) => ({ id, name: TWISTS[id].name })), kept.twist, set("twist")), // prettier-ignore
      el("p", { cls: "says" }, TWISTS[kept.twist].says),
      pick("Minutes", [1, 2, 3, 4, 5].map((id) => ({ id, name: String(id) })), kept.minutes, set("minutes")), // prettier-ignore
      row(button("Set sail", () => acts.begin({ kind: "quick", fixture: fixture() }), "play"), back()), // prettier-ignore
    );
  };
  const pair = (): void => {
    from = menu.home;
    const set =
      <K extends "tub" | "twist" | "skill">(key: K) =>
      (id: Kept[K]): void => {
        kept[key] = id;
        pair();
      };
    const fixture = (size: 1 | 2): Fixture => ({ tub: kept.tub, twist: kept.twist, size, skill: kept.skill, mate: 0, club: "backwash", seed: seed(), seconds: kept.minutes * 60 }); // prettier-ignore
    show(
      "wide",
      el("h2", {}, "Two players, one screen"),
      el("p", {}, "One takes W A S D, Space, Shift and E. The other takes the arrows with /, right Shift and the full stop, or a gamepad. You sail where you point."), // prettier-ignore
      pick(
        "Tub",
        TUB_NAMES.map((id) => ({ id, name: TUBS[id].name })),
        kept.tub,
        set("tub"),
      ),
      pick("Rules", TWIST_NAMES.map((id) => ({ id, name: TWISTS[id].name })), kept.twist, set("twist")), // prettier-ignore
      pick("Side by side against", SKILLS.map((s, id) => ({ id, name: s.name })), kept.skill, set("skill")), // prettier-ignore
      row(
        button("Against each other", () => acts.begin({ kind: "versus", fixture: fixture(1) }), "play"), // prettier-ignore
        button("Side by side", () => acts.begin({ kind: "together", fixture: fixture(2) })),
        back(),
      ),
    );
  };
  const season = (): void => {
    from = menu.home;
    const { season: s } = kept;
    if (!s) {
      const start = (size: 1 | 2 | 3) => (): void => {
        kept.season = newSeason(seed(), kept.league, size);
        acts.changed();
        season();
      };
      show(
        "",
        el("h2", {}, LEAGUES[kept.league]!),
        el("p", {}, `Seven matches of three minutes, one against each club. The first two go up${kept.league ? ", the last goes down" : ""}.`), // prettier-ignore
        el("p", { cls: "says" }, `They are ${SKILLS[kept.league]!.name.toLowerCase()} here. How many boats does your club send?`), // prettier-ignore
        row(...sizes.map(({ id, name }) => button(name, start(id), id === 2 ? "play" : ""))),
        row(back()),
      );
      return;
    }
    const over = seasonOver(s);
    const place = placeOf(s);
    const fixture = over ? null : seasonFixture(s);
    const rival = fixture && clubOf(fixture.club);
    show(
      "wide",
      el(
        "h2",
        {},
        `${LEAGUES[s.league]}, ${over ? "the end" : `round ${s.round + 1} of ${ROUNDS}`}`,
      ),
      el(
        "table",
        { cls: "league" },
        el("tr", {}, ...["", "Club", "Won", "Lost", "Goals", "Points"].map((t) => el("th", {}, t))),
        ...table(s).map((r, i) => {
          const club = r.id === "you" ? null : clubOf(r.id);
          const paint = PAINTS[kept.paint];
          return el(
            "tr",
            { cls: club ? "" : "you" },
            el("td", {}, String(i + 1)),
            el("td", {}, swatch(club?.hull ?? paint.hull, club?.trim ?? paint.trim), club?.name ?? kept.club), // prettier-ignore
            ...[r.won, r.lost, `${r.scored}:${r.against}`, r.points].map((t) => el("td", {}, String(t))), // prettier-ignore
          );
        }),
      ),
      over
        ? el("p", {}, place === 1 ? "Champions. The bathroom is yours." : place <= 2 && s.league < 3 ? "Second place: up you go." : place === ROUNDS + 1 && s.league > 0 ? "Last. Down one tub, and up again next season." : `Place ${place}. There is always another bath.`) // prettier-ignore
        : el("p", {}, "Next: ", el("b", {}, rival!.name), ` in ${TUBS[fixture!.tub].name.replace(/^The/, "the")}${fixture!.twist === "none" ? "" : `, ${TWISTS[fixture!.twist].name.toLowerCase()}`}. ${rival!.says}`), // prettier-ignore
      row(
        over
          ? button("Next season", () => {
              kept.season = null;
              acts.changed();
              season();
            }, "play") // prettier-ignore
          : button("Set sail", () => acts.begin({ kind: "season", fixture: fixture! }), "play"),
        back(),
      ),
    );
  };
  const enter = (cup: Cup): void => {
    const won = kept.cups[cup.id] ?? 0;
    // One goes on where one was; a cup that is won begins anew.
    const round = won >= 3 ? 0 : won;
    acts.begin({ kind: "cup", fixture: cupFixture(cup, round, seed()), cup: { id: cup.id, round } }); // prettier-ignore
  };
  const cups = (): void => {
    from = menu.home;
    show(
      "wide",
      el("h2", {}, "Cups"),
      el(
        "div",
        { cls: "cards" },
        ...CUPS.map((cup) => {
          const won = kept.cups[cup.id] ?? 0;
          return el(
            "button",
            { type: "button", cls: `card ${won >= 3 ? "won" : ""}`, onclick: () => (acts.pressed(), enter(cup)) }, // prettier-ignore
            el("b", {}, cup.name),
            el("span", {}, cup.says),
            el("small", {}, `${SKILLS[cup.skill]!.name}, ${won >= 3 ? "won. Defend it?" : `next: ${STAGES[won]!.toLowerCase()}`}`), // prettier-ignore
          );
        }),
      ),
      row(back()),
    );
  };
  const drills = (): void => {
    from = menu.home;
    show(
      "wide",
      el("h2", {}, "Drills"),
      el("p", {}, "Each one teaches one thing. Nobody is watching."),
      el(
        "div",
        { cls: "cards three" },
        ...DRILLS.map((d) => {
          const m = medal(kept, d.id);
          return el(
            "button",
            { type: "button", cls: `card m${m}`, onclick: () => (acts.pressed(), acts.drill(d)) },
            el("b", {}, d.name),
            el("small", {}, `${d.skill}${m ? ` · ${MEDALS[m]}, ${result(d, kept.drills[d.id]!)}` : ""}`), // prettier-ignore
          );
        }),
      ),
      row(back()),
    );
  };
  const day = (): void => {
    from = menu.home;
    const date = today();
    const { boat, rounds } = dayOf(date);
    const best = kept.days[date];
    show(
      "",
      el("h2", {}, "Cup of the day"),
      el("p", {}, `Three short matches, the same for everybody until midnight. Today all sail the `, el("b", {}, BOATS[boat].name), "."), // prettier-ignore
      el(
        "ol",
        { cls: "rounds" },
        ...rounds.map((f) => el("li", {}, el("b", {}, clubOf(f.club).name), ` ${TUBS[f.tub].name}${f.twist === "none" ? "" : `, ${TWISTS[f.twist].name.toLowerCase()}`}`)), // prettier-ignore
      ),
      best !== undefined && el("p", {}, "Your best today: ", el("b", {}, points(best))),
      row(button("Set sail", () => acts.begin({ kind: "day", fixture: rounds[0]!, day: { date, round: 0, points: 0 } }), "play"), back()), // prettier-ignore
    );
  };

  // ---------------------------------------------------------------- the club

  const house = (): void => {
    from = menu.home;
    const items = <T extends string>(
      kind: Goal["kind"],
      ids: readonly T[],
      name: (id: T) => string,
    ) =>
      // prettier-ignore
      ids.map((id) => ({ id, name: name(id), off: !open(kept, kind, id) }));
    const field = el("input", {
      type: "text",
      maxLength: 22,
      value: kept.club,
      autocomplete: "off",
      oninput() {
        kept.club = field.value.trim().slice(0, 22) || "The Thumpers";
        acts.changed();
      },
    });
    field.addEventListener("keydown", (e) => e.stopPropagation());
    const kind = BOATS[kept.boat];
    show(
      "wide",
      el("h2", {}, "Boathouse"),
      el("label", { cls: "field" }, "Your club", field),
      pick("Boat", items("boat", BOAT_NAMES, (id) => BOATS[id].name), kept.boat, (id) => { kept.boat = id; house(); }), // prettier-ignore
      el("p", { cls: "says" }, kind.says),
      el("div", { cls: "stats" }, stat("Speed", kind.speed), stat("Turning", kind.turn), stat("Push", kind.push), stat("Hop", kind.hop), stat("Thump", kind.thump), stat("Foam", kind.foam)), // prettier-ignore
      pick("Paint", items("paint", PAINT_NAMES, (id) => PAINTS[id].name), kept.paint, (id) => { kept.paint = id; house(); }), // prettier-ignore
      pick("Ball", items("ball", BALL_NAMES, (id) => BALLS[id]), kept.ball, (id) => { kept.ball = id; house(); }), // prettier-ignore
      row(button("Done", () => from(), "play")),
      el("h3", {}, "Still to be won"),
      el("ul", { cls: "goals" }, ...GOALS.filter((g) => g.have(kept) < g.need).map((g) => el("li", {}, goal(g)!))), // prettier-ignore
    );
  };
  const slider = (name: "sound" | "music", text: string): HTMLElement =>
    el("label", { cls: "slider" }, text, el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(kept[name]), oninput(e) { kept[name] = Number((e.target as HTMLInputElement).value); acts.changed(); } })); // prettier-ignore
  const settings = (): void =>
    show(
      "",
      el("h2", {}, "Settings"),
      slider("sound", "Sound"),
      slider("music", "Music"),
      pick("The camera", [{ id: 1, name: "watches the ball" }, { id: 0, name: "looks ahead" }], kept.watch ? 1 : 0, (id) => { kept.watch = id === 1; settings(); }), // prettier-ignore
      el("p", { cls: "says" }, `${kept.matches} matches, ${kept.wins} won. ${kept.goals} goals, ${kept.saves} saves, ${kept.waves} waves that found the ball, ${kept.dunks} boats dunked.`), // prettier-ignore
      row(button("Done", () => from(), "play")),
    );
  const more = (): HTMLElement => row(button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet")); // prettier-ignore
  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    home() {
      from = menu.home;
      const { season: s } = kept;
      const fresh = kept.matches === 0;
      const first = (): void => acts.begin({ kind: "quick", fixture: { tub: "rolltop", twist: "none", size: 1, skill: 0, mate: 0, club: "lily", seed: seed(), seconds: 120 } }); // prettier-ignore
      show(
        "home",
        el("h1", {}, "Tub ", el("span", {}, "Thumpers")),
        el("p", {}, "Wind up a boat, make waves, and send the ball down their pipe."),
        fresh
          ? row(button("Set sail", first, "play"), button("Learn to play", acts.learn))
          : row(button(s && !seasonOver(s) ? `${LEAGUES[s.league]}, round ${s.round + 1}` : "Season", season, "play"), button("Quick match", quick)), // prettier-ignore
        el(
          "div",
          { cls: "row list" },
          fresh && button("Quick match", quick),
          fresh && button("Season", season),
          button("Cups", cups),
          button("Cup of the day", day),
          button("Drills", drills),
          !isPhone() && button("Two players", pair),
          button("Boathouse", house),
        ),
        goal(nextGoal(kept)),
        el("div", { cls: "row" }, !fresh && button("Learn to play", acts.learn, learned(GAME) ? "quiet" : ""), button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet")), // prettier-ignore
      );
    },
    pause(drill) {
      from = () => menu.pause(drill);
      show("", el("h2", {}, "Half-wound"), row(button("Go on", acts.resume, "play"), drill && button("From the start", acts.again), button(drill ? "Leave the drill" : "Leave the match", acts.leave)), more()); // prettier-ignore
    },
    results(world, ask, outcome, extra) {
      from = () => menu.results(world, ask, outcome, extra);
      const { kind, fixture, cup } = ask;
      const [a, b] = world.score;
      const rival = kind === "versus" ? "Second player" : clubOf(fixture.club).name;
      const best = world.boats.toSorted((p, q) => pointsOf(q.tally) - pointsOf(p.tally))[0]!;
      const total = (ask.day?.points ?? 0) + outcome.points;
      const lastDay = ask.day?.round === 2;
      const head =
        kind === "versus" ? (outcome.won ? "The first player wins" : "The second player wins")
        : cup && outcome.won && cup.round === 2 ? `The ${CUPS.find((c) => c.id === cup.id)!.name.replace(/^The /, "")} is yours`
        : outcome.won ? (a - b > 3 ? "A flood of a win" : world.golden ? "Won by a drop" : "Won") : a - b < -3 ? "Washed out" : "Lost, this time"; // prettier-ignore
      const on =
        kind === "season" ? button("The table", season, "play")
        : cup && outcome.won && cup.round < 2 ? button(`On to the ${STAGES[cup.round + 1]!.toLowerCase()}`, () => { const c = CUPS.find((o) => o.id === cup.id)!; acts.begin({ kind: "cup", fixture: cupFixture(c, cup.round + 1, seed()), cup: { id: c.id, round: cup.round + 1 } }); }, "play")
        : ask.day && !lastDay ? button(`Match ${ask.day.round + 2} of 3`, () => { const { date, round } = ask.day!; acts.begin({ kind: "day", fixture: dayOf(date).rounds[round + 1]!, day: { date, round: round + 1, points: total } }); }, "play")
        : button("Once more", ask.day ? day : acts.again, "play"); // prettier-ignore
      show(
        "wide end",
        el("h2", {}, head),
        el("p", { cls: "total" }, el("span", {}, kind === "versus" ? "First player" : kept.club), el("b", {}, `${a} : ${b}`), el("span", {}, rival)), // prettier-ignore
        ask.day && el("p", {}, lastDay ? "All three together: " : "So far: ", el("b", {}, `${points(total)} points`), extra?.record ? ", your best today" : ""), // prettier-ignore
        news([...outcome.opened, ...(extra?.opened ?? [])]),
        el(
          "table",
          { cls: "crews" },
          el("tr", {}, ...["", "Points", "Goals", "Saves", "Waves", "Dunks"].map((t) => el("th", {}, t))), // prettier-ignore
          ...world.boats.map((o) => {
            const t = o.tally;
            const mine = o.index === 0;
            return el("tr", { cls: mine ? "you" : "" }, el("td", {}, o.crew.name, o === best ? el("em", {}, " best of the match") : ""), ...[pointsOf(t), t.goals, t.saves, t.waves, t.dunks].map((n) => el("td", {}, String(n)))); // prettier-ignore
          }),
        ),
        goal(nextGoal(kept)),
        row(on, button("Menu", acts.leave)),
      );
    },
    drilled(drill, { record, opened }) {
      from = () => menu.drilled(drill, { record, opened });
      const { kind, result: r } = drill;
      const best = kept.drills[kind.id];
      const m: Medal = medal({ ...kept, drills: r === null ? {} : { [kind.id]: r } }, kind.id);
      const next = m < 3 ? kind.medals[2 - m]! : null;
      const following = DRILLS[(DRILLS.indexOf(kind) + 1) % DRILLS.length]!;
      show(
        "",
        el("h2", {}, m ? `${MEDALS[m]}` : r === null ? "Out of time" : "Not yet"),
        r !== null && el("p", { cls: "total" }, el("b", {}, result(kind, r)), record && el("em", {}, "your best")), // prettier-ignore
        !record && best !== undefined && el("p", {}, `Your best: ${result(kind, best)}`),
        next !== null && el("p", { cls: "says" }, `${MEDALS[m + 1]} is ${kind.timed ? "under " : ""}${result(kind, next)}. ${m === 0 ? kind.says : ""}`), // prettier-ignore
        news(opened),
        row(button("Once more", acts.again, m === 3 ? "" : "play"), button(following.name, () => acts.drill(following), m === 3 ? "play" : ""), button("All drills", () => { acts.leave(); drills(); }, "quiet")), // prettier-ignore
      );
    },
    wait(text) {
      show("curtain", el("p", { aria: { live: "polite" } }, text));
    },
    close() {
      all.hidden = true;
    },
  };
  return menu;
}
