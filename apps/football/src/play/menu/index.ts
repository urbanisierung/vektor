/** Menus: in front of the match, in its pauses and after it. */
import { Now, Phase } from "@vektor/football-wasm";
import { sheetOf } from "../../clubs/squads";
import { openFixture } from "../../fixture";
import type { Part, Stage } from "../../part";
import { menuMusic, setVolumes } from "../../sound";
import type { Input } from "../api";
import type { School } from "../school";
import { graduated } from "../school/screens";
import { createRecord } from "../record";
import { saveSettings, type Settings, write } from "../settings";
import { CUP, cupScreen, LEAGUE, leagueScreen, loadCup, loadLeague } from "./contest";
import { main } from "./front";
import { differs, eleven, queryFor, recordCup, recordLeague, resultFrom } from "./logic";
import { fullTime, halfTime, pause } from "./match";
import { h, type Menu, move, type Screen } from "./ui";
import "./menu.css";

type Mode = "closed" | "front" | "pause" | "half" | "result" | "photo";

/** Gamepad buttons and stick as bits, to see what is newly pressed. */
const pads = (): number => {
  let bits = 0;
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad) continue;
    for (const i of [0, 1, 9, 12, 13, 14, 15]) if (pad.buttons[i]?.pressed) bits |= 1 << i;
    const [x = 0, y = 0] = pad.axes;
    if (y < -0.6) bits |= 1 << 12;
    if (y > 0.6) bits |= 1 << 13;
    if (x < -0.6) bits |= 1 << 14;
    if (x > 0.6) bits |= 1 << 15;
  }
  return bits;
};
export function createMenu(
  stage: Stage,
  settings: Settings,
  input: Input,
  school: School | null = null,
): Part {
  if (stage.still) return { update() {} };
  const { session, view, board, params, fixture } = stage;
  const root = h("div", { id: "menu", role: "dialog", "aria-label": "Menu", hidden: true });
  document.body.append(root);
  const record = createRecord();
  const quality = settings.quality;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let mode: Mode = "closed";
  let stack: Screen[] = [];
  /** The match in the page has not begun. */
  let fresh = true;
  let openedAt = 0;
  let capturing = false;
  /** Seconds of a quiet picture at half or full time. */
  let waited = 0;
  let recorded = false;

  const apply = (): void => {
    view.kind = settings.camera;
    view.zoom = settings.zoom;
    view.height = settings.height;
    view.replays = settings.replays;
    view.calm = settings.calm || reduced;
    root.classList.toggle("calm", view.calm);
    setVolumes(settings.volumes);
    board.help(0, settings.help);
    board.help(1, settings.help);
    if (school) {
      // The lessons say up and right, and mean what the television camera shows.
      view.kind = "tele";
      view.replays = "none";
      board.help(0, 0);
    }
  };

  const draw = (keep: boolean): void => {
    const screen = stack.at(-1);
    if (!screen) return;
    const was = keep ? (document.activeElement as HTMLElement | null)?.dataset["go"] : undefined;
    const top = keep ? root.scrollTop : 0;
    const { name, title, body } = screen(menu);
    root.dataset["screen"] = name;
    const header = h("header", {}, h("h1", {}, title));
    if (stack.length > 1)
      header.prepend(
        h(
          "button",
          { type: "button", "data-go": "back", class: "chip", onclick: () => menu.back() },
          "Back",
        ),
      );
    root.replaceChildren(header, h("main", {}, ...body));
    root.scrollTop = top;
    const at =
      (was && root.querySelector<HTMLElement>(`[data-go="${was}"]`)) ||
      root.querySelector<HTMLElement>("main button");
    at?.focus({ preventScroll: true });
  };

  const show = (next: Mode, ...screens: Screen[]): void => {
    mode = next;
    stack = screens;
    root.hidden = next === "closed" || next === "photo";
    root.dataset["mode"] = next;
    input.setActive(next === "closed");
    menuMusic(next === "front");
    openedAt = performance.now();
    held = pads();
    if (!root.hidden) draw(false);
  };

  const start = (): void => {
    fresh = false;
    apply();
    session.paused = false;
    show("closed");
  };

  const menu: Menu = {
    stage,
    settings,
    input,
    school,
    draft: { ...settings.last, pads: "home,none", side: "home" },
    team: fixture.pads[0] === "away" ? 1 : 0,
    lineups: [eleven(), eleven()],
    plans: [sheetOf(fixture.home).plan, sheetOf(fixture.away).plan],
    open(screen) {
      stack.push(screen);
      draw(false);
    },
    back() {
      if (stack.length > 1) {
        stack.pop();
        draw(false);
      } else if (mode === "pause") menu.resume();
    },
    capture(kind, got) {
      capturing = true;
      input.capture(kind, (value) => {
        // Not before this press has passed.
        setTimeout(() => {
          capturing = false;
          held = pads();
        }, 0);
        got(value);
      });
    },
    refresh: () => draw(true),
    save() {
      saveSettings(settings);
      apply();
    },
    play(choice) {
      if (!choice.contest && !choice.drill) {
        const { home, away, hour, sky, minutes, skill } = choice;
        settings.last = { home, away, hour, sky, minutes, skill };
        saveSettings(settings);
      }
      const q = queryFor(choice);
      // Help changes without a new page.
      const same = !differs(params, { ...q, help: params.get("help") ?? "0" });
      if (fresh && same && quality === settings.quality) start();
      else openFixture(q);
    },
    resume() {
      session.paused = false;
      show("closed");
    },
    restart: () => openFixture({ go: "1", intro: "0" }),
    quit: () => openFixture({ go: "", contest: "", drill: "0", ends: "0", final: "0" }),
    photo() {
      show("photo", pause);
      view.photo = true;
    },
    front(screen) {
      session.paused = true;
      show("front", main, ...(screen ? [screen] : []));
    },
  };

  let held = 0;
  const poll = (): void => {
    const now = pads();
    const pressed = now & ~held;
    held = now;
    if (!pressed || capturing) return;
    const hit = (i: number): boolean => (pressed & (1 << i)) !== 0;
    if (hit(12)) move(root, 0, -1);
    else if (hit(13)) move(root, 0, 1);
    else if (hit(14)) move(root, -1, 0);
    else if (hit(15)) move(root, 1, 0);
    else if (hit(0)) {
      const at = document.activeElement;
      if (at instanceof HTMLElement && root.contains(at)) at.click();
      else move(root, 0, 1);
    } else if (hit(1)) menu.back();
    else if (hit(9) && mode === "pause") menu.resume();
  };

  const ARROWS: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  window.addEventListener("keydown", (e) => {
    if (root.hidden || capturing || e.timeStamp <= openedAt) return;
    const way = ARROWS[e.code];
    if (way) {
      e.preventDefault();
      move(root, ...way);
    } else if (e.code === "Escape" || e.code === "Backspace") menu.back();
    else if (e.code === "KeyP" && mode === "pause") menu.resume();
  });

  if (school)
    school.onEnd = () => {
      session.paused = true;
      show("pause", pause, graduated);
    };
  input.onPause = () => {
    if (mode === "closed" || mode === "half") {
      session.paused = true;
      show("pause", pause);
    }
  };

  /** The match is over: a contest match goes into its table. Returns where to continue. */
  const keep = (): Screen | null => {
    const contest = params.get("contest");
    const round = Number(params.get("round"));
    if (contest !== "cup" && contest !== "league") return null;
    const played = resultFrom(stage.sim.words, fixture.home.id, fixture.away.id, record.goals);
    if (contest === "cup") {
      const saved = loadCup();
      if (saved) write(CUP, recordCup(saved, round, played));
      return cupScreen;
    }
    const saved = loadLeague();
    if (saved) write(LEAGUE, recordLeague(saved, round, played));
    return leagueScreen;
  };
  let next: Screen | null = null;

  apply();
  if (params.get("go") === "1") start();
  else show("front", main);

  return {
    update(dt) {
      record.update(stage.seen);
      if (!root.hidden) poll();
      if (mode === "photo" && !view.photo) show("pause", pause);
      if (mode === "front" || mode === "photo") return;
      const phase = stage.sim.words[Now.phase]!;
      const over = phase === Phase.fullTime;
      if (over && !recorded) {
        recorded = true;
        next = keep();
      }
      if (mode === "half" && phase !== Phase.halfTime) show("closed");
      // After the cameras have had their scenes.
      const quiet = (over || phase === Phase.halfTime) && !stage.seen.scene && !stage.seen.replay;
      waited = quiet && !session.paused ? waited + dt : 0;
      if (waited < 3 || mode !== "closed") return;
      if (over) show("result", fullTime(record, next));
      else {
        // Time stands: a late press for a pass must not take the numbers away.
        session.paused = true;
        show(
          "half",
          halfTime(record, () => {
            session.paused = false;
            board.goOn();
            waited = -60;
            show("closed");
          }),
        );
      }
    },
  };
}
