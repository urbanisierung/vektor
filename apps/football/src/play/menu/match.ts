/** During a match: pause, line-up and tactics, half time and full time. */
import {
  About,
  Body,
  Count,
  FORMATIONS,
  Match,
  Now,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  type TeamPlan,
} from "@vektor/football-wasm";
import { clubOf } from "../../clubs/list";
import { squadOf } from "../../clubs/squads";
import { createRecord, type Scored } from "../record";
import { controls, learn, lessons } from "../school/screens";
import { scoredOf } from "../hud/logic";
import { settingsScreen } from "./front";
import { order, see } from "./logic";
import { button, chips, crest, h, type Menu, type Screen, slider } from "./ui";

export const pause: Screen = (m) => ({
  name: "pause",
  title: "Paused",
  body: [
    m.school ? "" : scoreLine(m),
    h(
      "nav",
      "list",
      button("resume", () => m.resume(), "primary", "Resume"),
      m.school ? button("lessons", () => m.open(lessons), "tile", "All lessons") : "",
      // On a screen the buttons carry their names.
      m.input.device === "touch"
        ? ""
        : button("controls", () => m.open(controls), "tile", "Controls"),
      m.stage.fixture.drill
        ? ""
        : button("lineup", () => m.open(lineup), "tile", "Line-up and tactics"),
      button("settings", () => m.open(settingsScreen), "tile", "Settings"),
      button("photo", () => m.photo(), "tile", "Photo mode"),
      button(
        "restart",
        () => (m.school ? learn(m, m.school.lesson) : m.restart()),
        "tile",
        m.school ? "Lesson again" : "Restart",
      ),
      button("quit", () => m.quit(), "tile", "Quit to menu"),
    ),
  ],
});

/** The squad chosen by a tap or a drag, waiting for its partner. */
let chosen: { bench: boolean; i: number } | null = null;

const lineup: Screen = (m) => {
  const { sim, board, fixture } = m.stage;
  const team = m.team;
  const club = team === 0 ? fixture.home : fixture.away;
  const squad = squadOf(club);
  const l = m.lineups[team];
  see(
    l,
    l.on.map((_, i) => sim.words[Now.players + (team * 11 + i) * PLAYER_WORDS + About.shirt]!),
  );
  const swap = (a: { bench: boolean; i: number }, b: { bench: boolean; i: number }): void => {
    const [bench, place] = a.bench ? [a.i, b.i] : [b.i, a.i];
    if (order(l, place, bench)) board.substitute(team, place, bench);
  };
  const tap = (bench: boolean, i: number): void => {
    const next = { bench, i };
    if (chosen && chosen.bench !== bench) {
      swap(chosen, next);
      chosen = null;
    } else chosen = chosen?.i === i ? null : next;
    m.refresh();
  };
  const row = (bench: boolean, i: number, shirt: number) => {
    const p = squad[shirt]!;
    const coming = bench ? undefined : l.ordered.get(i);
    const breath = bench
      ? 1
      : sim.floats[Match.players + (team * 11 + i) * PLAYER_FLOATS + Body.breath]!;
    const el = button(
      `${bench ? "bench" : "place"}:${i}`,
      () => tap(bench, i),
      "player",
      h("b", {}, String(p.number)),
      h("span", {}, p.name, coming === undefined ? "" : ` → ${squad[coming]!.name}`),
      h("small", {}, p.position),
      bench ? "" : h("meter", { min: 0, max: 1, low: 0.4, high: 0.7, optimum: 1, value: breath }),
    );
    el.dataset["row"] = `${bench ? 1 : 0}:${i}`;
    el.setAttribute("aria-pressed", String(chosen?.bench === bench && chosen.i === i));
    el.addEventListener("pointerup", (e) => {
      // A drag ends on another row; a tap is the click.
      el.releasePointerCapture(e.pointerId);
      const to = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-row]");
      if (!to || to === el) return;
      const [side, j] = to.dataset["row"]!.split(":").map(Number);
      if (!!side === bench) return;
      swap({ bench, i }, { bench: !!side, i: j! });
      chosen = null;
      m.refresh();
    });
    return el;
  };
  const bench = squad.map((_, i) => i).filter((i) => !l.used.has(i));
  const plan = m.plans[team];
  const set = (what: keyof TeamPlan) => (value: number) => {
    plan[what] = value;
    board.plan(team, what, value);
  };
  return {
    name: "lineup",
    title: "Line-up and tactics",
    body: [
      fixture.pads[1] !== "none" && fixture.pads[0] !== fixture.pads[1]
        ? chips(
            m,
            "team",
            "Team",
            [
              [0, fixture.home.name],
              [1, fixture.away.name],
            ],
            m.team,
            (v) => {
              m.team = v as 0 | 1;
              chosen = null;
            },
          )
        : "",
      h(
        "p",
        "note",
        `${5 - l.made} changes left. Tap or drag a substitute onto a player; he comes on at the next stop.`,
      ),
      h(
        "div",
        "squad",
        h(
          "section",
          {},
          h("h2", {}, "On the pitch"),
          ...l.on.map((shirt, i) => row(false, i, shirt)),
        ),
        h("section", {}, h("h2", {}, "Bench"), ...bench.map((shirt) => row(true, shirt, shirt))),
      ),
      chips(
        m,
        "formation",
        "Formation",
        FORMATIONS.map((f, i) => [i, f] as const),
        plan.formation,
        set("formation"),
      ),
      slider("pressing", "Pressing", plan.pressing, set("pressing")),
      slider("width", "Width", plan.width, set("width")),
      slider("direct", "Direct play", plan.direct, set("direct")),
      slider("line", "Defensive line", plan.line, set("line")),
    ],
  };
};

/** A shootout without a match shows the penalties as its score. */
function scoreLine(m: Menu): HTMLElement {
  const { sim, fixture } = m.stage;
  const w = sim.words;
  const score = (side: number): number =>
    fixture.ends === 3 ? scoredOf(w[Now.kicks + side]!) : w[Now.score + side]!;
  return h(
    "div",
    "scoreline",
    crest(fixture.home, 44),
    h("b", {}, fixture.home.code),
    h("strong", {}, `${score(0)} : ${score(1)}`),
    h("b", {}, fixture.away.code),
    crest(fixture.away, 44),
  );
}

const STATS = [
  ["Possession %", Count.possession],
  ["Shots", Count.shots],
  ["On target", Count.onTarget],
  ["Passes", Count.passes],
  ["Completed", Count.completed],
  ["Tackles", Count.tackles],
  ["Corners", Count.corners],
  ["Fouls", Count.fouls],
  ["Offsides", Count.offsides],
  ["Yellow cards", Count.yellows],
  ["Red cards", Count.reds],
  ["Saves", Count.saves],
] as const;

function numbers(m: Menu, goals: readonly Scored[]): Node[] {
  const { sim, fixture } = m.stage;
  const w = sim.words;
  const of = (team: number, c: number): number => w[Now.counts + team * Count.all + c]!;
  const ball = of(0, 0) + of(1, 0) || 1;
  const names = [fixture.home, fixture.away].map((c) => squadOf(clubOf(c.id)));
  return [
    h(
      "ul",
      "scorers",
      ...goals.map((g) => {
        const p = names[g.own ? 1 - g.side : g.side]![g.player]!;
        return h(
          "li",
          g.side ? "away" : "home",
          `${p.name} ${g.minute}'${g.own ? " (own goal)" : ""}`,
        );
      }),
    ),
    h(
      "table",
      "stats",
      ...STATS.map(([label, c]) => {
        const v = (team: number) =>
          c === Count.possession ? Math.round((100 * of(team, c)) / ball) : of(team, c);
        return h(
          "tr",
          {},
          h("td", {}, String(v(0))),
          h("th", {}, label),
          h("td", {}, String(v(1))),
        );
      }),
    ),
  ];
}

export const halfTime =
  (record: ReturnType<typeof createRecord>, goOn: () => void): Screen =>
  (m) => ({
    name: "halftime",
    title: "Half time",
    body: [
      scoreLine(m),
      button("continue", goOn, "primary", "Continue"),
      ...numbers(m, record.goals),
    ],
  });

export const fullTime =
  (record: ReturnType<typeof createRecord>, next: Screen | null): Screen =>
  (m) => {
    const { sim, fixture } = m.stage;
    const w = sim.words;
    const drill = fixture.drill;
    const kicks = [w[Now.kicks]!, w[Now.kicks + 1]!];
    // Nothing was played but the penalties: no statistics, and no second score.
    const only = fixture.ends === 3;
    const [mine, theirs] = kicks.map(scoredOf);
    return {
      name: "result",
      title: drill ? "Drill done" : only ? "Shootout over" : "Full time",
      body: [
        drill ? h("h2", {}, `${w[Now.score]} of 10`) : scoreLine(m),
        kicks[0]! & 255 && !only ? h("p", "note", `Penalties ${mine} : ${theirs}`) : "",
        h(
          "div",
          "list",
          next
            ? button("continue", () => m.front(next), "primary", "Continue")
            : button("rematch", () => m.restart(), "primary", drill ? "Again" : "Rematch"),
          button("menu", () => m.front(), "tile", "Menu"),
        ),
        ...(drill || only ? [] : numbers(m, record.goals)),
      ],
    };
  };
