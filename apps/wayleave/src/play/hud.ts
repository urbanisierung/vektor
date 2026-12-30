/**
 * The display over the picture: reads the sim and the hands five times a second into signals. The components come with
 * the first picture already standing, in a chunk of their own.
 */
import { type Coach, wantsLesson } from "@vektor/shell";
import { type City, Stat, Tale } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import { createSound } from "../sound/sound";
import type { CityCamera } from "../view/camera";
import type { Photo } from "../view/photo";
import { apply } from "./apply";
import { council, pastSeries } from "./council";
import { newsFrom, numbers, type Numbers, simNews } from "./data";
import { escape } from "./escape";
import { createGameState, type GameState } from "./game-state";
import { createLesson, type Desk } from "./learn";
import { afterRender, thumbnail } from "./picture";
import type { Line, PanelHands } from "./ports";
import { downloadPicture, downloadSave } from "./saves/file";
import { loadSettings, saveSettings } from "./saves/settings";
import { later, openStore, type SlotId } from "./saves/store";
import { createFollower } from "./scenario/follow";
import { arrival, landKey, put } from "./scenario/handoff";
import { loadMedals, recordMedal } from "./scenario/medals";
import { isLocked, LOCKED, readTale, sentenceOf } from "./scenario/read";
import { heard, sceneOf } from "./scene";
import * as show from "./ui/store";
import { TALES } from "../story";
import { createVoices } from "./voices";

/** Lines on screen at once, and how long each stays. */
const LINES = 3;
const STAYS = 12;

function goTo(camera: CityCamera, target: ArrayLike<number>, x: number, z: number): void {
  camera.pan(x - target[0]!, z - target[2]!);
}

/** The scenario that the lesson is played in. */
const FIRST = { scenario: 1, name: TALES[1]!.title };
/** Metres from which the end of the highway and a first road fit the picture. */
const FROM = 500;

export function createHud(
  setup: Setup,
  hands: PanelHands,
  camera: CityCamera,
  photo: Photo,
  desk: Desk,
): Part {
  const { city, engine } = setup;
  const facts = city.facts();
  const voices = createVoices();
  let before: Numbers = numbers(city);
  let lines: (Line & { key: number } & { until: number })[] = [];
  let [time, wait, key] = [0, 0, 0];
  const follow = createFollower();
  let [since, refused] = [0, 0];
  const refuse = (says: string): void => {
    show.why.value = says;
    refused = 6;
  };
  /** The number of the last news that was heard. */
  let last = city.stats[Stat.news]!;
  /** The building that the card shows. */
  let chosen = -1;
  const deselect = (): void => {
    hands.selection = null;
    show.card.value = null;
    chosen = -1;
  };
  /** What the hands have chosen, told as the sim has it now. */
  const look = (): void => {
    const picked = hands.selection;
    const about = picked?.kind === "building" ? city.about(picked.id) : null;
    const id = about?.id ?? -1;
    if (id !== chosen && about) show.panel.value = "none";
    chosen = id;
    show.card.value = about;
  };
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const sound = createSound();
  show.settings.value = loadSettings();
  show.prices.value = facts.items;
  apply(show.settings.value, sound, voices, root, hands, camera);
  heard(city, sound.play);
  let picture: string | undefined;
  let month = -1;
  /** To do right after the next render, while the canvas still holds it. */
  let shots: (() => void)[] = [];
  const shoot = (then?: () => void): void =>
    void shots.push(() => {
      picture = thumbnail(canvas);
      then?.();
    });
  photo.save = () => shoot(() => void downloadPicture(canvas, game.name));
  let coach: Coach | null = null;
  const endLesson = (): void => {
    coach?.destroy();
    coach = null;
    show.learning.value = hands.lesson = false;
  };
  const fresh = (): void => {
    endLesson();
    hands.tool = { do: "look" };
    hands.selection = null;
    before = numbers(city);
    last = city.stats[Stat.news]!;
    [lines, month] = [[], -1];
    show.lines.value = lines;
    show.card.value = null;
    [show.council.value, show.disasters.value] = [null, null];
    show.past.value = [];
    follow.reset();
    show.tale.value = null;
    show.events.value = [];
    [show.opening.value, show.ending.value] = [0, 0];
    show.panel.value = "none";
  };
  const toPlay = (): void => {
    game.close();
    show.screen.value = "play";
    show.page.value = "main";
    show.note.value = "";
  };
  const listSlots = (): void => void game.slots().then((all) => (show.slots.value = all));
  const openMenu = (): void => {
    if (show.screen.value !== "play") return;
    shoot();
    game.open();
    show.page.value = "main";
    show.note.value = "";
    show.screen.value = "menu";
    listSlots();
  };
  show.medals.value = loadMedals();
  const carried = arrival();
  if (carried && !carried.learn) show.opening.value = carried.opening;
  const titled = !setup.params.has("play") && !carried;
  if (titled) show.screen.value = "title";
  /** The page may reload for the lesson's land. */
  let learns = false;
  const opening = openStore();
  const game: GameState = createGameState({
    city,
    session: setup.session,
    store: later(opening),
    fresh,
    titled: titled || carried?.learn === true,
    ...(carried ? { name: carried.name } : {}),
    picture: () => picture,
    land: () => landKey(city),
    carry: (handoff) => {
      if (!put(learns ? { ...handoff, learn: true } : handoff)) return false;
      location.reload();
      return true;
    },
  });
  void opening.then((store) => {
    if (!store.lasting) show.note.value = "This browser keeps no saves: use Save to file.";
    listSlots();
  });
  const done = (why: string): void => {
    if (why) show.note.value = why;
    else toPlay();
  };
  addEventListener(
    "keydown",
    (e) => {
      if (e.code !== "Escape" || e.repeat || show.screen.value !== "play") return;
      // The opening and the ending answer for themselves.
      if (show.opening.value || show.ending.value) return;
      const next = escape(
        hands.tool.do !== "look",
        show.card.value !== null || show.panel.value !== "none" || hands.selection !== null,
      );
      if (next === "tool") return;
      e.preventDefault();
      if (next === "menu") openMenu();
      else if (show.panel.value !== "none") show.panel.value = "none";
      else deselect();
    },
    // Before the hands put the tool down.
    { capture: true },
  );
  let [hearing, scene] = [0, sceneOf(city, 0, 0, camera.distance, 0)];
  /** What the City panel shows. */
  const readCity = (): void => {
    show.council.value = council(city, facts);
    show.past.value = pastSeries(city.past().floats);
  };
  const command = (what: Parameters<City["act"]>[0]): void => {
    const fault = city.act(what);
    if (fault) refuse(sentenceOf(fault, show.tale.value?.purse ?? 0));
    // Shown at once, though the game may be paused.
    readCity();
  };
  const toTitle = (): void => {
    fresh();
    game.hold();
    show.page.value = "main";
    show.screen.value = "title";
    listSlots();
  };
  const lesson = (): void => {
    game.hold();
    toPlay();
    show.learning.value = hands.lesson = true;
    const eye = {
      get target() {
        return engine.camera.target;
      },
      get yaw() {
        return camera.yaw;
      },
      get distance() {
        return camera.distance;
      },
    };
    const given = {
      camera: eye,
      hands,
      get stats() {
        return city.stats;
      },
      tale: () => show.tale.value,
      go: (x: number, z: number) => camera.fly(x, z, FROM),
    };
    coach = createLesson(desk.root, given, {
      // Now it is a city like any other, and its people say hello.
      play() {
        endLesson();
        game.play();
        show.opening.value = FIRST.scenario;
      },
      leave: toTitle,
    });
  };
  const learn = (): void => {
    const begin = (): void => {
      learns = true;
      const reloads = game.begin(FIRST);
      learns = false;
      if (!reloads) lesson();
    };
    // The city that was played stays as the autosave.
    if (game.titled) begin();
    else void game.save("auto", picture).then(begin, begin);
  };
  desk.learn = learn;
  desk.changed = (open) => {
    show.keys.value = open;
    if (show.screen.value !== "play") return;
    if (open) game.open();
    else game.close();
  };
  const act: show.Actions = {
    learn,
    keys: () => desk.card.show(true),
    panel(next) {
      if (next === "city") {
        readCity();
      }
      show.panel.value = next;
      if (next !== "none") deselect();
    },
    tax: (zone, percent) => command({ do: "tax", zone, percent }),
    policy: (number, on) => command({ do: "policy", number, on }),
    borrow: (size) => command({ do: "borrow", size }),
    repay: (loan) => command({ do: "repay", loan }),
    line: ({ id, kind, vehicles, fare }) =>
      command({ do: "line", line: id, kind, vehicles, fare, stops: [] }),
    budget: (of, percent) => command({ do: "budget", of, percent }),
    disasters(on) {
      command({ do: "trouble", on });
      show.disasters.value = on;
    },
    view(next) {
      hands.view = next;
      show.view.value = next;
    },
    openMenu,
    closeMenu: toPlay,
    page(next) {
      show.page.value = next;
      show.note.value = "";
    },
    resume() {
      void game.latest().then(async (save) => save && done(await game.load(save.slot)));
    },
    begin(what) {
      toPlay();
      // Another land reloads the page; the opening is told after it.
      if (!game.begin(what)) show.opening.value = what.scenario;
    },
    start() {
      show.opening.value = 0;
      game.close();
    },
    playOn() {
      show.ending.value = 0;
      game.close();
    },
    answer(question, answer) {
      const fault = city.act({ do: "answer", question, answer });
      if (fault) refuse(sentenceOf(fault, show.tale.value?.purse ?? 0));
    },
    help: () => (show.help.value = true),
    read: () => (show.events.value = show.events.value.slice(1)),
    save(slot) {
      void game.save(slot, picture).then(() => {
        show.note.value = `Saved to slot ${slot + 1}.`;
        listSlots();
      });
    },
    load(slot: SlotId) {
      void game.load(slot).then(done);
    },
    toFile() {
      downloadSave(game.data(picture));
    },
    fromFile(file) {
      void file.arrayBuffer().then((data) => done(game.loadFile(new Uint8Array(data))));
    },
    screenshot() {
      shoot(() => void downloadPicture(canvas, game.name));
      toPlay();
    },
    photo() {
      toPlay();
      hands.tool = { do: "look" };
      photo.open = true;
    },
    settings(next) {
      show.settings.value = next;
      saveSettings(next);
      apply(next, sound, voices, root, hands, camera);
    },
    pick(tool) {
      const locks = show.tale.value?.locks;
      if (locks && isLocked(locks, tool)) return refuse(LOCKED);
      sound.play("pick");
      deselect();
      hands.tool = tool;
      show.tool.value = tool;
    },
    ways(next) {
      Object.assign(hands, next);
      show.ways.value = { ...show.ways.value, ...next };
    },
    undo: () => hands.undo(),
    speed: (speed) => void city.act({ do: "speed", speed }),
    close: deselect,
    city(tab) {
      show.tab.value = tab;
      act.panel("city");
    },
    go: (x, z) => goTo(camera, engine.camera.target, x, z),
  };
  if (carried?.learn) lesson();
  else if (titled && wantsLesson()) learn();
  void import("./ui/mount").then(({ mount }) => mount(root, act));
  const hear = (item: Parameters<typeof voices.say>[0]): void => {
    const line = voices.say(item, time);
    if (!line) return;
    sound.play(line.code === "milestone" ? "milestone" : "news");
    lines = [...lines, { ...line, key: key++, until: time + STAYS }].slice(-LINES);
    show.lines.value = lines;
  };
  let welcomed = false;
  const tell = (): void => {
    const tale = readTale(city.tale());
    if (tale.number === 0) {
      show.tale.value = null;
      return;
    }
    show.tale.value = tale;
    const news = follow.step(tale, since);
    since = 0;
    // Asked for, it stays until the next step.
    show.help.value = news.help || (show.help.value && !news.moved);
    if (news.events.length > 0) {
      sound.play("news");
      const heardNow = news.events.map((e) => ({ key: key++, n: e.event }));
      show.events.value = [...show.events.value, ...heardNow].slice(-6);
    }
    if (news.ending) {
      show.ending.value = news.ending;
      show.panel.value = "none";
    }
    if (news.medal > (show.medals.value[tale.number] ?? 0))
      show.medals.value = recordMedal(tale.number, news.medal);
  };
  return {
    update(dt) {
      time += dt;
      if ((hearing -= dt) <= 0) {
        hearing = 1;
        const { target } = engine.camera;
        const rain = engine.environment.rain;
        scene = sceneOf(city, target[0]!, target[2]!, camera.distance, rain);
      }
      scene.height = camera.distance;
      sound.update(dt, scene);
      if (coach) {
        coach.element.hidden = show.screen.value !== "play" || show.keys.value;
        if (!coach.element.hidden) coach.update(dt);
      }
      if (shots.length > 0) {
        const due = shots;
        shots = [];
        afterRender(() => due.forEach((shot) => shot()));
      }
      if (refused > 0 && (refused -= dt) <= 0) show.why.value = "";
      // The clock stands while the opening or the ending is up.
      if (show.opening.value || show.ending.value) game.open();
      else if (show.screen.value === "play") since += dt;
      if ((wait -= dt) > 0) return;
      wait = 0.2;
      if (!welcomed && show.screen.value !== "title") {
        welcomed = true;
        // A scenario has its own people to say hello.
        if (city.tale().words[Tale.number] === 0) hear({ code: "welcome", n: 0 });
      }
      const now = numbers(city);
      newsFrom(before, now).forEach(hear);
      before = now;
      if (city.stats[Stat.news]! > last) {
        for (const line of city.news(last)) {
          const item = simNews(line);
          if (item) hear(item);
          last = line.number;
        }
      }
      show.numbers.value = now;
      // A new month: the picture first, so that the autosave has it.
      const at = Math.floor(now.day / 30);
      if (!game.titled && at !== month) {
        month = at;
        shoot(() => game.month());
      }
      tell();
      look();
      if (show.panel.value === "city") {
        readCity();
      }
      show.tool.value = hands.tool;
      const { roadWay, zoneWay, level } = hands;
      const [ways, brush] = [show.ways.value, Math.round(hands.brush)];
      if (
        ways.roadWay !== roadWay ||
        ways.zoneWay !== zoneWay ||
        ways.level !== level ||
        ways.brush !== brush
      )
        show.ways.value = { roadWay, zoneWay, brush, level };
      show.view.value = hands.view ?? -1;
      show.taxes.value = Array.from(city.stats.subarray(Stat.tax, Stat.tax + 5), Math.round);
      if (lines.length && lines[0]!.until < time) {
        lines = lines.filter((l) => l.until >= time);
        show.lines.value = lines;
      }
    },
  };
}
