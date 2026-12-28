/**
 * The broadcast: which picture is on the screen when it is not the player's own. `direct` runs before all other parts and may put
 * another moment of the race into the sim's floats; `update` places the camera after play/ and before feel/.
 */
import { isLean } from "@vektor/engine";
import {
  Car,
  CAR_STRIDE,
  CARS,
  has,
  Phase,
  Pit,
  pitOf,
  placeOf,
  Status,
  Word,
} from "@vektor/formula-wasm";
import { dressed, TEAMS } from "../cars/teams";
import { DRIVERS, teamOf as teamFor } from "../names";
import type { Part, Show, Stage, View } from "../part";
import { music } from "../sound";
import { heightAt } from "../venue/ground";
import { behindWall, sign, spotAt, wrap } from "../venue/plan";
import { type Air, createAir } from "./air";
import { createDeck, type Deck } from "./deck";
import { createDirector, type Director, type Only } from "./director";
import { createMarks } from "./marks";
import { createPodium, type Podium } from "./podium";
import { CEREMONY, FLIGHT, flightShot, podiumShot } from "./scenes";
import { type Lineups, lineUpSteps } from "./spots";
import { createTape } from "./tape";
import { createShot, type Player, type Shot, type Winner } from "./types";
import "./show.css";

/** For stills, after an @: `tv:80` (seconds on the tape, as the director filmed them), `flight:4`, `podium:6`. */
export let poseStill = (_says: string): void => {};

/** Of the finish: how long the own camera goes on, then again from so long before to so long after, at that pace; then the lap back. */
const FLAG = { waits: 1.3, before: 2.4, after: 1.1, pace: 0.65 } as const;
const BACK = 6.5;
/** The computer's own race behind the menu. */
const WATCHED = { laps: 5, place: 9, rivals: 19, level: 0.75 } as const;
/** Ticks of the start lights: along the grid until shortly before they go out. */
const GRID_SHOT = 270;
/** Seconds that it goes on after the winner. */
const ROLLS = 9;
/** ms a frame for the search of camera places, while nobody needs them yet. */
const SLICE = 1.5;

type Mode = "none" | "flight" | "finale" | "deck" | "watch";

const name = (car: number): string => {
  const who = DRIVERS[car]!;
  return `${who.first} ${who.last}`;
};
const touch = (): boolean => matchMedia("(pointer: coarse)").matches;

export interface Broadcast extends Part, Show {
  /** Once all parts are made: what the podium needs, so that no memory has to grow in a race. */
  prepare(): Promise<void>;
  /** Before all parts, with what the sim did. Answers how much time goes by in the picture. */
  direct(dt: number, cues: number): number;
  /** Seconds that have gone by in the picture. */
  readonly clock: number;
}

export function createShow(stage: Stage): Broadcast {
  const { engine, sim, desk, road, view, session, still, params, mood } = stage;
  const { camera, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const root = document.getElementById("hud")!;
  const { venue } = stage.circuit;
  const tape = createTape();
  const marks = createMarks(road.length);
  const aspect = (): number => canvas.clientWidth / Math.max(1, canvas.clientHeight);

  // The land comes later than this part, and the search takes a second: in slices, or at once when it is needed.
  let air: Air | null = null;
  let steps: Generator<undefined, Lineups, undefined> | null = null;
  let director: Director | null = null;
  let podium: Podium | null = null;
  let deck: Deck | null = null;
  const airOf = (): Air =>
    (air ??= createAir(road, stage.ground!, venue, stage.growth, stage.circuit.crossing));
  const search = (ms: number): void => {
    if (director) return;
    steps ??= lineUpSteps(road, stage.ground!, stage.circuit, airOf());
    const until = performance.now() + ms;
    for (;;) {
      const { done, value } = steps.next();
      if (done) {
        director = createDirector({ length: road.length, air: airOf(), lineups: value, aspect });
        steps = null;
        return;
      }
      if (performance.now() > until) return;
    }
  };
  const directorOf = (): Director => {
    search(Infinity);
    return director!;
  };
  /** Made with the page: a material that comes later could need another pipeline in the middle of a race. */
  const prepare = (): Podium => {
    const { pits } = venue;
    const out = sign(pits.side);
    const line = behindWall(road, 9, pits.side === "left" ? "right" : "left", 0.5);
    line.y += 2.1;
    return createPodium(
      engine,
      { tower: spotAt(road, pits.first + 9.5 * pits.bay, out * pits.doors), line },
      lean,
    );
  };

  let mode: Mode = "none";
  /** Seconds into the scene, and in the picture since the page began. */
  let t = 0;
  let clock = 0;
  let done: (() => void) | null = null;
  /** The player's own: put back afterwards. */
  let kept: View["camera"] = view.camera;
  let set: View["camera"] | null = null;
  let watching = false;
  let rolled = 0;
  let order: readonly number[] = [];
  /** Of the finish on the tape, or -1 where nobody crossed the line. */
  let crossed = -1;
  let picture = -1;
  let cut = false;
  let wasPaused = false;
  let phase = -1;
  let since = 0;
  const shot = createShot();
  const own = createShot();
  const wish = { car: -1, only: "all" as Only, calm: view.calm };
  const player: Player = {
    time: 0,
    from: 0,
    to: 0,
    playing: true,
    rate: 1,
    car: 0,
    camera: "tv",
    marks: marks.list,
  };
  let shownTime = -1;
  let shownCamera = "";

  const caption = document.createElement("div");
  caption.className = "caption";
  caption.hidden = true;
  caption.innerHTML = "<i></i><b></b><span></span><small></small>";
  const hint = document.createElement("p");
  hint.className = "show-hint";
  hint.hidden = true;
  if (!still) root.append(caption, hint);
  let named = -2;
  let namedFor = 0;
  /** Who that is, for a few seconds after the picture has gone to somebody else. */
  const introduce = (car: number, other: number, dt: number): void => {
    namedFor += dt;
    if (car !== named) {
      named = car;
      namedFor = 0;
      if (car >= 0) {
        const [bar, who, place, more] = [...caption.children] as HTMLElement[];
        bar!.style.backgroundColor = TEAMS[teamOf(car)]!.colors[0];
        who!.textContent = car === sim.words[Word.own] && !watching ? "You" : name(car);
        place!.textContent = `P${placeOf(sim.words[Word.cars + car]!) + 1}`;
        more!.textContent = TEAMS[teamOf(car)]!.name;
        if (other >= 0) {
          const ahead =
            placeOf(sim.words[Word.cars + other]!) < placeOf(sim.words[Word.cars + car]!);
          more!.textContent = `${ahead ? "behind" : "ahead of"} ${DRIVERS[other]!.last}`;
        }
      }
    }
    const on = car >= 0 && namedFor > 0.4 && namedFor < 5;
    if (caption.hidden === on) caption.hidden = !on;
  };
  const say = (text: string): void => {
    hint.hidden = text === "";
    hint.textContent = text;
  };

  /** The picture as it is now, for the free camera. */
  const look = (): void => {
    own.eye.set(camera.position);
    own.at.set(camera.target);
    own.fov = camera.fov;
    own.roll = camera.roll;
  };
  const take = (next: View["camera"]): void => {
    if (set === null) kept = view.camera;
    set = view.camera = next;
  };
  const giveBack = (): void => {
    if (set === null) return;
    view.camera = kept;
    set = null;
    view.back = false;
    view.air = "own";
    lens.focus = lens.aperture = lens.shutter = 0;
    lens.speed = 1;
    lens.cut = true;
    introduce(-1, -1, 0);
    root.classList.remove("on-air");
    say("");
  };

  const end = (): void => {
    const was = mode;
    const then = done;
    done = null;
    mode = watching ? "watch" : "none";
    session.hold = false;
    if (was === "deck") session.paused = wasPaused;
    podium?.update(-1);
    podium?.wave(false, 0);
    if (was === "flight") desk.hold(false);
    if (was === "finale" && !watching) music("off");
    if (!watching) giveBack();
    else {
      view.air = "watch";
      cut = true;
      director?.reset();
    }
    then?.();
  };
  const begin = (next: Mode): void => {
    mode = next;
    boxed = -1;
    t = 0;
    picture = -1;
    cut = true;
    root.classList.add("on-air");
    lens.shutter = lean || view.calm ? 0 : 0.5;
  };

  const race = (): void => {
    rolled = 0;
    const seed = Math.floor(Math.random() * 1e6);
    if (!still) sim.solo(0, 1, Number(params.get("track") ?? 0), seed);
    desk.hold(false);
    desk.sky(Number(params.get("sky") ?? 0));
    const laps = Number(params.get("laps") ?? WATCHED.laps);
    desk.race(laps, WATCHED.place, WATCHED.rivals, Number(params.get("level") ?? WATCHED.level));
    desk.autopilot(true);
    director?.reset();
  };

  // Behind the menu the presses are the menu's.
  const canSkip = (): boolean => mode === "flight" || (mode === "finale" && !watching);
  if (!still) {
    const press = (e: Event): void => {
      if (!canSkip()) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      end();
    };
    addEventListener(
      "keydown",
      (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || !canSkip()) return;
        if (e.repeat) return e.stopImmediatePropagation();
        // Whoever already steers and brakes goes on doing so.
        if (mode === "flight" && /^(Arrow|Key[WASD]$|Shift)/.test(e.code)) return end();
        press(e);
      },
      { capture: true },
    );
    addEventListener("pointerdown", press, { capture: true });
  }
  let held = true;
  const pads = (): void => {
    let down = false;
    for (const pad of navigator.getGamepads())
      for (let i = 0; i < (pad?.buttons.length ?? 0) && i < 10; i++)
        down ||= pad!.buttons[i]!.pressed;
    if (down && !held && canSkip()) end();
    held = down;
  };

  const deckOf = (): Deck =>
    (deck ??= createDeck({
      canvas,
      root,
      air: {
        floor: (x, z) => heightAt(stage.ground!, x, z),
        reach: ((stage.ground!.side - 1) * stage.ground!.spacing) / 2 - 20,
        high: 500,
      },
      player,
      name,
      count: () => sim.words[Word.count]!,
      order(car, by) {
        const { words } = sim;
        const count = words[Word.count]!;
        const place = placeOf(words[Word.cars + car]!);
        for (let k = 1; k <= count; k++) {
          const next = words[Word.order + ((((place + by * k) % count) + count) % count)]!;
          if (!has(words[Word.status + next]!, Status.gone)) return next;
        }
        return car;
      },
      mood,
      touch,
      text: () => Number(root.style.getPropertyValue("--k")) || 1,
      done: () => {
        deck!.close();
        end();
      },
    }));

  const put = (from: Shot, sharp = false): void => {
    camera.position.set(from.eye);
    camera.target.set(from.at);
    camera.fov = from.fov;
    camera.roll = from.roll;
    lens.focus = sharp ? 0 : from.focus;
    lens.aperture = sharp || from.focus <= 0 ? 0 : from.aperture;
  };
  /** Who is at its box in the picture, or -1. */
  let boxed = -1;
  /** When the last stop had been seen. */
  let stopped = -99;
  const { pit } = road.facts;
  /** Over the pit wall at the crew, from when the car turns in until it has left. False: it is not there. */
  const boxShot = (car: number): boolean => {
    const { floats, words } = sim;
    const at = pitOf(words[Word.status + car]!);
    if (at < Pit.in) return false;
    const o = car * CAR_STRIDE;
    const box = wrap(pit.first + pit.step * (car % 10), road.length);
    let to = wrap(box - floats[o + Car.s]!, road.length);
    if (to > road.length / 2) to -= road.length;
    if (to > 45 || to < -14) return false;
    const eye = pit.wallD + 0.6 * Math.sign(pit.wallD);
    const found = road.at([wrap(box + 7.5, road.length), eye, box, pit.boxD]);
    // It comes closer while they work.
    const near = at === Pit.standing ? Math.min(1, floats[o + Car.stood]! / 3) : 0;
    for (let k = 0; k < 3; k++) {
      const middle = found[8 + k]! + (k === 1 ? 0.55 : 0);
      shot.eye[k] = found[k]! + (k === 1 ? 3 : 0);
      // Before and after it the eyes go with the car.
      shot.at[k] = middle + (floats[o + k]! - middle) * Math.min(1, Math.abs(to) / 12) * 0.8;
    }
    shot.fov = 0.72 - 0.14 * near;
    shot.roll = 0;
    shot.focus = Math.hypot(
      shot.eye[0]! - shot.at[0]!,
      shot.eye[1]! - shot.at[1]!,
      shot.eye[2]! - shot.at[2]!,
    );
    shot.aperture = 0.02;
    return true;
  };
  /** Pictures that are not the director's: the grid before the lights, and stops from the pit wall. Whose it is, CARS for the grid, or -1. */
  const another = (d: Director): number => {
    const { words } = sim;
    if (wish.only !== "all") return -1;
    if (words[Word.phase] === Phase.lights) {
      if (words[Word.since]! > GRID_SHOT) return -1;
      flight((words[Word.since]! / GRID_SHOT) * FLIGHT, words[Word.order + 5]!);
      return CARS;
    }
    if (boxed >= 0 && boxed < CARS) {
      if (boxShot(boxed)) return boxed;
      stopped = clock;
      return -1;
    }
    // Not away from something, not at once after the last cut, and not one stop after the other.
    const early = d.since > 0.05 && d.since < 2.6;
    if (d.busy || early || Math.abs(clock - stopped) < 15) return -1;
    for (let p = 0; p < words[Word.count]!; p++) {
      const car = words[Word.order + p]!;
      if (pitOf(words[Word.status + car]!) !== Pit.out && boxShot(car)) return car;
    }
    return -1;
  };
  /** The director's picture: in `shot`, or a camera on a car. */
  const film = (step: number): void => {
    const was = boxed;
    const d = directorOf();
    wish.calm = view.calm;
    d.update(step, sim.floats, sim.words, wish);
    cut ||= d.cut;
    view.car = d.car;
    const on = d.kind === "track" || d.kind === "heli";
    take(on ? "tv" : d.kind === "rear" ? "pod" : (d.kind as View["camera"]));
    view.back = d.kind === "rear";
    boxed = another(d);
    if (boxed >= 0) {
      if (boxed < CARS) view.car = boxed;
      view.back = false;
      take("tv");
      put(shot, lean);
    }
    cut ||= boxed !== was;
    if (boxed >= 0) return;
    // Phones have no lens to blur with.
    if (on) put(d.shot, lean);
    else lens.focus = lens.aperture = 0;
  };
  const tell = (car: number, strength: number): void => director?.tell(car, strength);

  /** For stills: what the director filmed, `LOG` numbers for every sixth tick. */
  const LOG = 14;
  const log: number[] = [];
  let pose = "";
  if (still) {
    poseStill = (says) => (pose = says);
    if (params.has("watch")) root.classList.add("watch");
  }
  const record = (): void => {
    const d = directorOf();
    wish.calm = view.calm;
    d.update(1 / 60, sim.floats, sim.words, wish);
    if (log.length / LOG > tape.to * 10) return;
    boxed = another(d);
    const box = boxed >= 0;
    const s = box ? shot : d.shot;
    log.push(
      ...s.eye,
      ...s.at,
      s.fov,
      s.roll,
      s.focus,
      s.aperture,
      boxed >= 0 && boxed < CARS ? boxed : d.car,
    );
    log.push(box ? 0 : ["track", "heli", "pod", "rear"].indexOf(d.kind), d.other, d.since);
  };
  const readStill = (): void => {
    const [what, n] = pose.split(":");
    const at = Number(n ?? 0);
    const time = what === "tv" ? at : what === "flag" ? crossed - FLAG.before + at : -1;
    if (time >= 0 && time <= tape.to) tape.read(time, sim.floats, sim.words);
  };
  const placeStill = (): void => {
    const [what, n] = pose.split(":");
    const at = Number(n ?? 0);
    if (what === "tv") {
      const o = Math.min(Math.floor(at * 10), log.length / LOG - 1) * LOG;
      if (o < 0 || at > tape.to) return;
      const kind = log[o + 11]!;
      view.car = log[o + 10]!;
      view.camera = kind < 2 ? "tv" : "pod";
      view.back = kind === 3;
      document.documentElement.dataset["film"] =
        `${["track", "heli", "pod", "rear"][kind]} car ${view.car}`;
      if (kind > 1) return;
      shot.eye.set(log.slice(o, o + 3));
      shot.at.set(log.slice(o + 3, o + 6));
      [shot.fov, shot.roll, shot.focus, shot.aperture] = log.slice(o + 6, o + 10) as [
        number,
        number,
        number,
        number,
      ];
      put(shot, lean);
    } else if (what === "flight") {
      view.camera = "tv";
      flight(at);
      put(shot);
    } else if (what === "podium") {
      view.camera = "tv";
      const { words } = sim;
      podium!.invite(winnersOf([0, 1, 2].map((k) => words[Word.order + k]!)));
      podium!.update(at);
      podiumShot(podium!.stand, at, shot);
      put(shot, lean);
    } else if (what === "flag") {
      view.camera = "tv";
      flagShot();
      podium!.wave(true, at);
      put(shot);
    }
  };

  const teamOf = (car: number): number => teamFor(car, sim.words[Word.own]!, view.team);
  const winnersOf = (cars: readonly number[]): Winner[] =>
    cars.slice(0, 3).map((car) => ({
      team: teamOf(car),
      seat: Math.floor(car / TEAMS.length),
      ...(car === sim.words[Word.own] && {
        look: dressed(view.team, view.number, view.helmet),
      }),
    }));
  const carAt = { s: 0, d: 0, at: new Float32Array(3), rot: new Float32Array(4) };
  const flight = (at: number, car = sim.words[Word.own]!): void => {
    const { floats } = sim;
    const o = car * CAR_STRIDE;
    carAt.s = floats[o + Car.s]!;
    carAt.d = floats[o + Car.d]!;
    for (let k = 0; k < 3; k++) carAt.at[k] = floats[o + k]!;
    for (let k = 0; k < 4; k++) carAt.rot[k] = floats[o + Car.rot + k]!;
    flightShot(road, at, carAt, shot);
  };
  /** From before the line back at the car, with the flag beside the picture's middle. */
  const flagShot = (): void => {
    const { floats, words } = sim;
    const o = words[Word.own]! * CAR_STRIDE;
    const side = venue.pits.side === "left" ? "right" : "left";
    const node = road.nodes[Math.round((20 / road.length) * road.nodes.length)]!;
    const found = road.at([21, sign(side) * (node[side].wall - 1.1), 0, 0]);
    shot.eye.set([found[0]!, found[1]! + 1.9, found[2]!]);
    // It turns with the car once it is past the line.
    const s = floats[o + Car.s]!;
    const gone = s < road.length / 2 ? Math.min(1, s / 16) : 0;
    const share = gone * gone * (3 - 2 * gone);
    const back = road.at([road.length - 30, sign(side) * 2.5]);
    for (let k = 0; k < 3; k++) {
      const line = back[k]! + (k === 1 ? 1.2 : 0);
      shot.at[k] = line + (floats[o + k]! + (k === 1 ? 0.4 : 0) - line) * Math.min(0.9, share);
    }
    shot.fov = 0.72;
    shot.roll = shot.focus = shot.aperture = 0;
  };

  const show: Broadcast = {
    async prepare() {
      podium = prepare();
      await podium.prepare([0, 1, 2].map((team) => ({ team, seat: 0 })));
    },
    get busy() {
      return canSkip() || mode === "deck";
    },
    get taped() {
      return tape.to > 1;
    },
    get watching() {
      return watching;
    },
    get clock() {
      return clock;
    },
    flight() {
      if (view.calm) return;
      desk.hold(true);
      begin("flight");
      view.air = "scene";
      say(touch() ? "Tap to skip" : "Any key: to your car");
    },
    finale(cars, then) {
      order = cars.slice(0, 3);
      done = then;
      const { floats, words } = sim;
      const o = words[Word.own]! * CAR_STRIDE;
      // Without a player there is no finish to see again: only the lap back and the podium.
      crossed = floats[o + Car.finish]! > 0 && !watching ? tape.to : -1;
      podium?.invite(winnersOf(order));
      begin("finale");
    },
    replay(kind, then) {
      done = then;
      wasPaused = session.paused;
      session.paused = false;
      session.hold = true;
      look();
      player.from = 0;
      player.to = tape.to;
      player.time = kind === "photo" ? tape.to : Math.max(0, tape.to - 30);
      player.playing = kind === "replay";
      player.rate = 1;
      player.car = view.car;
      player.camera = kind === "photo" ? "free" : "tv";
      shownTime = -1;
      directorOf();
      begin("deck");
      view.air = "replay";
      deckOf().open(kind, own);
    },
    watch(on) {
      if (on === watching) return;
      if (on && view.calm && !params.has("watch")) return;
      watching = on;
      if (on) {
        directorOf();
        race();
        session.paused = false;
        begin("watch");
        view.air = "watch";
      } else {
        if (mode !== "watch") end();
        mode = "none";
        desk.autopilot(params.has("auto"));
        giveBack();
      }
    },

    direct(dt, cues) {
      const { floats, words } = sim;
      const halted = session.paused || (session.hold ?? false);
      if (!halted) {
        // Another session: another tape.
        const next = words[Word.phase]!;
        const again = next === phase && words[Word.since]! < since;
        if (again || (next !== phase && next !== Phase.race && next !== Phase.finished)) {
          tape.clear();
          marks.clear();
          director?.reset();
        }
        phase = next;
        since = words[Word.since]!;
        tape.record(dt, floats, words);
        marks.update(tape.to, sim, cues, tell);
      }
      cut = false;
      if (still) {
        const o = words[Word.own]! * CAR_STRIDE;
        if (dt > 0 && crossed < 0 && floats[o + Car.finish]! > 0) crossed = tape.to;
        if (params.has("watch") && dt > 0) record();
        else if (dt === 0 && pose) readStill();
        clock += dt;
        return dt;
      }
      pads();
      let step = halted ? 0 : dt;
      if (mode === "flight") t += dt;
      if (mode === "finale") {
        t += dt;
        const again = crossed >= 0 && t > FLAG.waits;
        const long = (FLAG.before + FLAG.after) / FLAG.pace;
        if (again && t < FLAG.waits + long) {
          if (!session.hold) cut = true;
          session.hold = true;
          tape.read(crossed - FLAG.before + (t - FLAG.waits) * FLAG.pace, floats, words);
          step = dt * FLAG.pace;
        } else if (session.hold) {
          session.hold = false;
          cut = true;
        }
      }
      if (mode === "deck") {
        look();
        deck!.follow(own);
        deck!.update(dt);
        if (mode !== "deck") return 0;
        if (player.playing) {
          player.time += dt * player.rate;
          if (player.time >= player.to) {
            player.time = player.to;
            player.playing = false;
          }
        }
        player.time = Math.max(player.from, Math.min(player.to, player.time));
        const went = player.time - shownTime;
        if (shownTime < 0 || went < 0 || went > 0.4) {
          cut = true;
          director!.reset();
          step = 0;
        } else step = went;
        shownTime = player.time;
        tape.read(player.time, floats, words);
      }
      clock += step;
      return step;
    },

    update(dt) {
      if (still) {
        if (pose) placeStill();
        return;
      }
      // Somebody has chosen another camera meanwhile: that is the one to come back to.
      if (set !== null && view.camera !== set) kept = view.camera;
      if (mode === "none") {
        if (sim.words[Word.phase] === Phase.race && !session.paused) search(SLICE);
        return;
      }
      const { words } = sim;
      if (mode === "flight") {
        flight(t);
        // Into the car's own seat there is no way without a cut.
        take("tv");
        put(shot);
        if (t >= FLIGHT) end();
      } else if (mode === "finale") {
        const long = crossed >= 0 ? (FLAG.before + FLAG.after) / FLAG.pace : 0;
        const first = crossed >= 0 ? FLAG.waits : 0;
        const at = t - first - long - BACK;
        if (t >= first) view.air = "scene";
        if (t >= first && hint.hidden && !watching)
          say(touch() ? "Tap to skip" : "Any key: the result");
        if (t < first) return;
        lens.speed = t < first + long ? FLAG.pace : 1;
        if (t < first + long) {
          take("tv");
          flagShot();
          put(shot);
          podium!.wave(true, clock);
        } else if (at < 0) {
          if (picture === -1) {
            picture = 0;
            podium!.wave(false, 0);
            director!.reset();
          }
          const mine = words[Word.own]!;
          wish.car = crossed >= 0 && !has(words[Word.status + mine]!, Status.out) ? mine : -1;
          wish.only = "track";
          film(dt);
          wish.car = -1;
          wish.only = "all";
          introduce(view.car, -1, dt);
        } else if (at < CEREMONY) {
          if (picture < 1 && !watching) music("podium");
          const now = podiumShot(podium!.stand, at, shot) + 1;
          cut ||= now !== picture;
          picture = now;
          take("tv");
          put(shot, lean);
          podium!.update(at);
          introduce(at < 6 ? order[0]! : -1, -1, dt);
        } else end();
      } else if (mode === "deck") {
        view.car = player.car;
        const step = player.playing ? dt * player.rate : 0;
        const by = player.camera;
        if (by === "tv" || by === "track" || by === "heli") {
          wish.car = by === "tv" ? -1 : player.car;
          wish.only = by === "tv" ? "all" : by;
          film(step);
          wish.car = -1;
          wish.only = "all";
          if (by === "tv") player.car = view.car;
        } else if (by === "free") {
          take("tv");
          view.back = false;
          put(deck!.shot);
        } else {
          take(by);
          view.back = false;
        }
        if (deck!.photo) {
          lens.focus = deck!.shot.focus;
          lens.aperture = deck!.shot.aperture;
        } else if (by !== "tv" && by !== "track" && by !== "heli" && by !== "free")
          lens.focus = lens.aperture = 0;
        cut ||= by !== shownCamera;
        shownCamera = by;
        lens.speed = Math.max(0.1, player.rate);
      } else {
        wish.car = -1;
        wish.only = "all";
        film(dt);
        introduce(view.car, boxed < 0 ? directorOf().other : -1, dt);
        if (has(words[Word.status + words[Word.order]!]!, Status.done)) rolled += dt;
        if (rolled > ROLLS) {
          rolled = 0;
          show.finale(
            [0, 1, 2].map((k) => words[Word.order + k]!),
            race,
          );
        }
      }
      if (cut) lens.cut = true;
    },
  };
  stage.show = show;
  return show;
}
