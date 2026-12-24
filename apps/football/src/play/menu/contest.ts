/** The Floodlight Cup and the league, kept in the browser. */
import {
  calendar,
  champion,
  form,
  newCup,
  newLeague,
  playDay,
  playRound,
  table,
  topScorers,
  type MatchResult,
} from "../../clubs/contests";
import { toSvg } from "../../clubs/drawing";
import { CLUBS, clubOf } from "../../clubs/list";
import { TROPHY } from "../../clubs/trophy";
import { read, write } from "../settings";
import { choiceOf } from "./front";
import type { SavedCup, SavedLeague } from "./logic";
import { button, crest, h, type Menu, type Screen } from "./ui";

export const CUP = "floodlight.cup";
export const LEAGUE = "floodlight.league";

const ROUNDS = ["Round of 16", "Quarter-finals", "Semi-finals", "Final"];

/** Saved by an older page, or by hand: better gone than broken. */
export const loadCup = (): SavedCup | null => {
  const saved = read(CUP) as SavedCup | null;
  return saved?.cup?.rounds && saved.cup.results && saved.club ? saved : null;
};
export const loadLeague = (): SavedLeague | null => {
  const saved = read(LEAGUE) as SavedLeague | null;
  return saved?.league?.results && saved.club ? saved : null;
};

const clubs = (name: string, title: string, start: (club: string) => void) => ({
  name,
  title,
  body: [
    h("p", "note", "Choose your club."),
    h(
      "div",
      "clubs",
      ...CLUBS.map((c) =>
        button(`club:${c.id}`, () => start(c.id), "tile", crest(c, 44), h("small", {}, c.name)),
      ),
    ),
  ],
});

/** My match of the contest: mine leads, whichever side. */
function playContest(
  m: Menu,
  mine: string,
  home: string,
  away: string,
  contest: "cup" | "league",
  round: number,
): void {
  m.play(
    choiceOf(m, {
      home,
      away,
      pads: home === mine ? "home,none" : "away,none",
      contest,
      round,
      ends: contest === "cup" ? 1 : 0,
      final: contest === "cup" && round === 3,
    }),
  );
}

const score = (r: MatchResult | undefined, side: 0 | 1): string =>
  r ? `${r.goals[side]}${r.penalties ? ` (${r.penalties[side]})` : ""}` : "";

const again = (m: Menu, key: string) =>
  button(
    "restart-contest",
    () => {
      write(key, null);
      m.refresh();
    },
    "chip",
    "Start again",
  );

export const cupScreen: Screen = (m) => {
  const saved = loadCup();
  if (!saved)
    return clubs("cup", "Floodlight Cup", (club) => {
      write(CUP, { club, cup: newCup(Date.now() % 1_000_000) });
      m.refresh();
    });
  const { cup, club } = saved;
  const winner = champion(cup);
  const mine = cup.rounds[cup.round]?.find((f) => f.home === club || f.away === club);
  const columns = ROUNDS.map((title, r) =>
    h(
      "section",
      "round",
      h("h2", {}, title),
      ...Array.from({ length: 8 >> r }, (_, i) => {
        const f = cup.rounds[r]?.[i];
        const res = cup.results[r]?.[i];
        const line = (id: string | undefined, side: 0 | 1) =>
          h(
            "div",
            id === club ? "team mine" : "team",
            id ? crest(clubOf(id), 20) : "",
            h("span", {}, id ? clubOf(id).name : "to be drawn"),
            h("b", {}, score(res, side)),
          );
        return h("div", "tie", line(f?.home, 0), line(f?.away, 1));
      }),
    ),
  );
  const trophy = h("div", "trophy");
  trophy.innerHTML = toSvg(TROPHY, 96);
  return {
    name: "cup",
    title: "Floodlight Cup",
    body: [
      winner ? h("div", "champion", trophy, h("h2", {}, `${clubOf(winner).name} win the cup`)) : "",
      mine
        ? button(
            "play",
            () => playContest(m, club, mine.home, mine.away, "cup", cup.round),
            "primary",
            `Play: ${clubOf(mine.home).name} v ${clubOf(mine.away).name}`,
          )
        : "",
      !mine && !winner
        ? button(
            "simulate",
            () => {
              write(CUP, { club, cup: playRound(cup) });
              m.refresh();
            },
            "primary",
            `You are out. Play the ${ROUNDS[cup.round]!.toLowerCase()} without you`,
          )
        : "",
      h("div", "bracket", ...columns),
      again(m, CUP),
    ],
  };
};

export const leagueScreen: Screen = (m) => {
  const saved = loadLeague();
  if (!saved)
    return clubs("league", "League", (club) => {
      write(LEAGUE, { club, league: newLeague(Date.now() % 1_000_000) });
      m.refresh();
    });
  const { league, club } = saved;
  const days = calendar(league.seed);
  const mine = days[league.day]?.find((f) => f.home === club || f.away === club);
  const rows = table(league.results);
  const head = ["#", "Club", "P", "W", "D", "L", "GF", "GA", "Pts", "Form"];
  const scorers = topScorers(league.results, 8);
  return {
    name: "league",
    title: "League",
    body: [
      mine
        ? button(
            "play",
            () => playContest(m, club, mine.home, mine.away, "league", league.day),
            "primary",
            `Match day ${league.day + 1}: ${clubOf(mine.home).name} v ${clubOf(mine.away).name}`,
          )
        : h("h2", { class: "champion" }, `${clubOf(rows[0]!.club).name} are champions`),
      mine
        ? button(
            "simulate",
            () => {
              write(LEAGUE, { club, league: playDay(league) });
              m.refresh();
            },
            "chip",
            "Skip: let the computer play it",
          )
        : "",
      h(
        "div",
        "scroll",
        h(
          "table",
          {},
          h("tr", {}, ...head.map((t) => h("th", {}, t))),
          ...rows.map((r, i) =>
            h(
              "tr",
              r.club === club ? "mine" : "",
              h("td", {}, String(i + 1)),
              h("td", "name", crest(clubOf(r.club), 18), clubOf(r.club).name),
              ...[r.played, r.won, r.drawn, r.lost, r.for, r.against, r.points].map((v) =>
                h("td", {}, String(v)),
              ),
              h("td", {}, form(league.results, r.club).join(" ")),
            ),
          ),
        ),
      ),
      scorers.length ? h("h2", {}, "Top scorers") : "",
      h(
        "ol",
        {},
        ...scorers.map((s) => h("li", {}, `${s.name}, ${clubOf(s.club).name}: ${s.goals}`)),
      ),
      again(m, LEAGUE),
    ],
  };
};
