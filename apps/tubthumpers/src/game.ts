/** Joins the rules, the picture, the hands, the sound and the menu. */
import type { Engine } from "@vektor/engine";
import { type Coach, createKeysCard, type GameParts, isPhone, type Session, type Sim, wantsLesson } from "@vektor/shell"; // prettier-ignore
import "./play/tubthumpers.css";
import { Mind, minds } from "./core/bot";
import { Drill, type DrillKind } from "./core/drills";
import { finish, finishDay, finishDrill, load, PAINTS, save } from "./core/keep";
import { clubOf, dayOf } from "./core/league";
import { Pilot } from "./core/pilot";
import type { TubSim } from "./core/sim";
import { TUBS } from "./core/tuning";
import { CHEER, type Crew, World } from "./core/world";
import type { Coat } from "./look/boats";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, lessonWorld, keyGroups } from "./play/learn";
import { type Ask, createMenu } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { goalWords, hint, WEATHER } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds of cheering before a goal is shown again, and after the last whistle. */
const CHEERS = 1.15;
const REST = 2.2;
/** Steps before and after a goal that are shown again, and how slow it gets. */
const [BEFORE, AFTER, SLOW] = [210, 45, 0.38];
const FRIENDS: readonly [Crew, Crew] = [
  { name: "Bo", boat: "duck" },
  { name: "Juno", boat: "zip" },
];
const SECOND: Coat = { hull: 0x1c93a8, trim: 0xffe9c2 };

export async function create(
  engine: Engine,
  sim_: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  const sim = sim_ as TubSim;
  if (still) return createStill(engine, sim);
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  const phone = isPhone();

  type Mode = "home" | "match" | "drill" | "lesson";
  let mode: Mode = "home";
  let ask: Ask | null = null;
  let drill: Drill | null = null;
  let coach: Coach | null = null;
  /** A scene is being put together. */
  let busy = false;
  let ended = false;
  let waited = 0;
  /** Of a goal shown again: which step now, and when the goal was. -1: none. */
  let shows = -1;
  let goalAt = -1;
  let cheer = 0;
  /** Seconds that the tub behind the menu still has to catch up. */
  let behind = 0;

  const go = (): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const halt = (): void => {
    session.paused = true;
    hud.show(false);
    hands.release();
  };
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  const mine = (): Coat => PAINTS[kept.paint];

  /** Puts tub and boats on the picture, then lets go. */
  const stage = async (
    text: string,
    coats: readonly [Coat, Coat],
    names: readonly [string, string],
  ): Promise<void> => {
    // prettier-ignore
    const { world } = sim;
    halt();
    busy = true;
    [ended, waited, shows, goalAt] = [false, 0, -1, -1];
    hud.replay(false);
    menu.wait(text);
    await scene.dress(world.setup.tub, world.boats.map((b) => ({ boat: b.crew.boat, team: b.team })), { coats, ball: kept.ball }); // prettier-ignore
    busy = false;
    hud.sides(names[0], names[1], [coats[0].hull, coats[1].hull]);
    eye.view = sim.second >= 0 ? "both" : "chase";
    eye.ball = kept.watch;
    eye.cutNow();
    go();
  };
  const begin = (next: Ask): void => {
    unlearn();
    [mode, ask, drill] = ["match", next, null];
    const { kind, fixture } = next;
    const { size, tub, twist, seconds, seed } = fixture;
    const club = clubOf(fixture.club);
    const boat = next.day ? dayOf(next.day.date).boat : kept.boat;
    const versus = kind === "versus";
    const pair = versus || kind === "together";
    const me: Crew = { name: pair ? "One" : "You", boat };
    const two: Crew = { name: "Two", boat: versus ? "duck" : "zip" };
    const ours = versus ? [me] : kind === "together" ? [me, two] : [me, ...FRIENDS.slice(0, size - 1)]; // prettier-ignore
    const theirs = versus ? [two] : club.crew.slice(0, size);
    sim.begin({ tub, twist, seconds, seed, teams: [ours, theirs] });
    const { world } = sim;
    sim.second = pair ? 1 : -1;
    sim.minds = minds(world, world.boats.map((b) => (b.team === 0 ? fixture.mate : fixture.skill)), seed).filter((m) => m.boat.index !== 0 && m.boat.index !== sim.second); // prettier-ignore
    let coat: Coat = versus ? SECOND : club;
    // Nobody plays against their own colours.
    if (near(coat.hull, mine().hull)) coat = { hull: coat.trim, trim: coat.hull };
    void stage(TUBS[tub].name, [mine(), coat], versus ? ["One", "Two"] : [kept.club, club.name]);
  };
  const practise = (kind: DrillKind): void => {
    unlearn();
    [mode, ask] = ["drill", null];
    const now = (drill = new Drill(kind));
    sim.enter(now.world);
    sim.after = () => now.step();
    void stage(kind.name, [mine(), SECOND], [kept.club, ""]).then(() =>
      hud.shout("", kind.says, 5),
    );
  };
  const learn = (): void => {
    unlearn();
    [mode, ask, drill] = ["lesson", null, null];
    sim.enter(lessonWorld());
    void stage("The Roll-Top", [mine(), SECOND], [kept.club, ""]).then(() => {
      if (mode !== "lesson") return;
      coach = createLesson(root, { sim }, {
        play() {
          kept.taught = true;
          save(kept);
          begin({ kind: "quick", fixture: { tub: "rolltop", twist: "none", size: 1, skill: 0, mate: 0, club: "lily", seed: 11, seconds: 120 } }); // prettier-ignore
        },
        leave,
      }); // prettier-ignore
    });
  };
  /** Behind the menu the computer plays on. */
  const leave = (): void => {
    unlearn();
    halt();
    [mode, ask, drill] = ["home", null, null];
    menu.home();
    hud.replay(false);
    [shows, goalAt] = [-1, -1];
    idle();
    void scene.dress(sim.world.setup.tub, sim.world.boats.map((b) => ({ boat: b.crew.boat, team: b.team })), { coats: [mine(), clubOf("backwash")], ball: kept.ball }); // prettier-ignore
  };
  const idle = (): void => {
    const club = clubOf("backwash");
    sim.enter(new World({ tub: scene?.place ?? "rolltop", twist: "none", seed: 5, seconds: 0, teams: [[{ name: "", boat: kept.boat }, FRIENDS[0]], club.crew.slice(0, 2)] })); // prettier-ignore
    sim.first = -1;
    sim.minds = minds(sim.world, [2, 2, 2, 2], 7);
    eye.view = "home";
    eye.cutNow();
  };
  const rest = (): void => {
    if (session.paused || busy || ended || mode === "home") return;
    halt();
    menu.pause(mode === "drill");
  };
  const again = (): void => {
    if (drill) practise(drill.kind);
    else if (ask) begin({ ...ask, fixture: { ...ask.fixture, seed: ask.fixture.seed + 1 } });
  };
  const view = (): void => {
    if (session.paused || sim.second >= 0) return;
    kept.watch = eye.ball = !eye.ball;
    save(kept);
    hud.shout("", eye.ball ? "The camera watches the ball" : "The camera looks ahead", 1.2);
  };
  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open) return;
      if (open) halt();
      else go();
    },
    learn,
  });
  const hud = createHud(root, engine, rest);
  const hands = createHands(root, sim, { pause: rest, view, yaw: () => eye.yaw });
  const menu = createMenu(root, kept, {
    begin,
    drill: practise,
    learn,
    keys: () => card.show(true),
    resume: go,
    again,
    leave,
    changed() {
      sound.volume(kept.sound, kept.music);
      eye.ball = kept.watch;
      save(kept);
    },
    pressed: () => sound.play("button"),
  });
  const scene = await createScene(engine, sim, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, sim);
  idle();
  await scene.dress("rolltop", sim.world.boats.map((b) => ({ boat: b.crew.boat, team: b.team })), { coats: [mine(), clubOf("backwash")], ball: kept.ball }); // prettier-ignore

  addEventListener("keydown", (e) => {
    if (e.repeat || busy || e.target instanceof HTMLInputElement) return;
    if (shows >= 0 && !session.paused && (e.code === "Space" || e.code === "Enter")) endShow();
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (!menu.open) rest();
    else if (mode !== "home" && !ended) go();
  });
  addEventListener("pointerdown", () => {
    if (shows >= 0 && !session.paused && phone) endShow();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  if (wantsLesson()) learn();
  else menu.home();
  if (params.has("tour")) Object.assign(globalThis, { tour: { sim, session, engine, menu, kept, Mind, Pilot, get drill() { return drill; } } }); // prettier-ignore

  const endShow = (): void => {
    [shows, goalAt] = [-1, -1];
    sim.halted = false;
    sim.world.since = CHEER;
    hud.replay(false);
    eye.view = sim.second >= 0 ? "both" : "chase";
    eye.cutNow();
  };
  /** What happens in the tub is seen, heard and called out. */
  const tell = (): void => {
    const { world } = sim;
    const me = world.boats[sim.first];
    for (let i = 0; i < world.eventCount; i++) {
      const e = world.events[i]!;
      scene.show(e);
      if (mode === "home") continue;
      const far = me ? Math.hypot(e.x - me.x, e.z - me.z) : 12;
      const own = e.who >= 0 && (e.who === sim.first || e.who === sim.second);
      const closeness = own ? 1 : Math.max(0.12, 0.75 - far / 45);
      sound.play(e.what, e.n, closeness);
      if (own && e.what === "touch" && e.n > 12) eye.shake(Math.min(0.7, e.n / 40));
      switch (e.what) {
        case "count":
          hud.shout(String(e.n), "", 0.9);
          break;
        case "go":
          hud.shout("Splash!", "", 0.8);
          break;
        case "slam":
          eye.shake(Math.max(0.2, 0.8 - far / 14));
          break;
        case "dunk":
          eye.shake(own ? 0.9 : 0.2);
          break;
        case "save":
          if (own && mode === "match") hud.shout("", "Saved!", 1.2);
          break;
        case "weather":
          if (e.n === 0 && mode === "match" && WEATHER[world.tub.weather]) hud.shout("", WEATHER[world.tub.weather], 1.6); // prettier-ignore
          break;
        case "plug":
          if (e.n === 0) hud.shout("", "Somebody pulls the plug", 1.8);
          break;
        case "golden":
          hud.shout("Golden time", "The next goal wins", 2.2);
          break;
        case "over":
          if (mode === "match") hud.shout("Time!", "", 2);
          break;
        case "goal":
          eye.shake(0.8);
          if (mode === "match") {
            hud.shout(...goalWords(world, 0), 2.6);
            goalAt = sim.tape.end - 1;
            cheer = 0;
            eye.side = Math.sign(e.x) || 1;
          } else hud.shout(mode === "drill" ? "" : "Goal!", "", 1);
          break;
        default:
      }
    }
    world.eventCount = 0;
  };
  const over = (): void => {
    ended = true;
    halt();
    if (drill) {
      const done = finishDrill(kept, drill.kind.id, drill.result);
      save(kept);
      sound.play(done.record ? "medal" : "count");
      menu.drilled(drill, done);
    } else if (ask) {
      const outcome = finish(kept, sim.world, ask.kind, ask.cup ?? null);
      const last = ask.day?.round === 2 ? finishDay(kept, ask.day.date, ask.day.points + outcome.points) : null; // prettier-ignore
      save(kept);
      sound.play(outcome.won || ask.kind === "versus" ? "won" : "lost");
      menu.results(sim.world, ask, outcome, last);
    }
  };
  const heard: Heard = { tub: "rolltop", playing: false, heat: 0, speed: 0, held: true, burning: false, replay: false }; // prettier-ignore
  return {
    controls: hands.read,
    update({ dt, time }) {
      const { world, tape } = sim;
      if (busy) return;
      // Behind the menu the shell stands still, so the tub is moved on here.
      if (mode === "home" && menu.open) {
        behind = Math.min(behind + dt, 0.1);
        while (behind >= 1 / 60) {
          sim.step();
          behind -= 1 / 60;
        }
        sim.alpha = behind * 60;
      }
      tell();
      const playing = mode !== "home" && !session.paused;
      if (playing && goalAt >= 0 && world.phase !== "over") {
        if (shows < 0) {
          cheer += dt;
          if (cheer > CHEERS) {
            shows = Math.max(tape.first + 2, goalAt - BEFORE);
            sim.halted = true;
            hud.replay(true);
            eye.view = "goal";
            eye.cutNow();
          }
        } else {
          const was = shows;
          const close = shows > goalAt - 45 ? SLOW : 1;
          shows += dt * 60 * close;
          if (was < goalAt && shows >= goalAt) scene.show({ what: "goal", x: eye.side * world.tub.shape.long, y: 1, z: 0, n: 0, who: -1 }); // prettier-ignore
          if (shows >= Math.min(goalAt + AFTER, tape.end - 2)) endShow();
        }
      }
      const shown = tape.read(shows >= 0 ? shows : tape.end - 2 + sim.alpha);
      if (playing) {
        if (drill?.over || world.phase === "over") {
          waited += dt;
          if (waited > (drill ? 0.8 : REST) && !ended) over();
        }
        eye.back = hands.back;
        hud.hint(mode === "match" && kept.matches < 3 && shows < 0 ? hint(sim, hands.with) : null);
      }
      hands.sync(mode !== "home" && !session.paused);
      hud.update(sim, shown, drill, dt);
      if (coach) {
        coach.element.hidden = session.paused;
        if (!session.paused) coach.update(dt);
      }
      const me = world.boats[sim.first];
      heard.tub = scene.place;
      heard.playing = playing;
      heard.replay = shows >= 0;
      const left = world.clock / 60;
      heard.heat = !playing || mode !== "match" ? 0.2 : world.golden ? 1 : Math.max(0.25, Math.min(1, 1.3 - left / 45)); // prettier-ignore
      heard.speed = me?.speed ?? 0;
      heard.held = shows < 0 && (me?.held ?? false);
      heard.burning = shows < 0 && (me?.boosting ?? false);
      sound.update(heard);
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight, shown);
      scene.clear = eye.view === "both";
      scene.update(dt, time, shown, drill?.marks ?? null);
    },
    save: () => save(kept),
  };
}
/** Whether two colours could be taken for each other. */
function near(a: number, b: number): boolean {
  let d = 0;
  for (const s of [16, 8, 0]) d += Math.abs(((a >> s) & 255) - ((b >> s) & 255));
  return d < 130;
}
