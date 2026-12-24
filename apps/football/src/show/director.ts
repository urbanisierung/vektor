/**
 * Decides what is on the air: the match, somebody close, a replay, a scene. It never leaves the live camera while the ball
 * is in play. While it shows something else than the match, the world stands (`Session.hold`).
 */
import { Body, CueKind, Match, NONE, Now, Phase } from "@vektor/football-wasm";
import { Cue, CUE_STRIDE, type Session, type Sim } from "@vektor/shell";
import type { Places, Seen, View } from "../part";
import { type Angle, choose, createAngles, facing, type Moment, type Take } from "./angles";
import { createLive } from "./live";
import { createScene, type Scene, type SceneName, type SceneProps } from "./scenes";
import { createShot, look, people, person, project, sharpen, type Shot } from "./shot";
import { createTape } from "./tape";

export interface Director {
  /** Before all parts. `cues`: valid entries in `sim.cues`. */
  direct(dt: number, cues: number): void;
  readonly shot: Shot;
  /** How fast time runs in what is shown: 1, less in a replay. */
  readonly speed: number;
  /** Motion blur is for replays. */
  readonly mode: Mode;
  /** What stands on the pitch in a scene, and the seconds into it. */
  readonly props: SceneProps | null;
  readonly t: number;
  /** Somebody pressed something that may skip. */
  press(): void;
  /** For stills. */
  still(name: SceneName | Angle, seconds: number, frames: number): void;
}
export type Mode = "menu" | "scene" | "live" | "close" | "stand" | "replay" | "break";

export interface Desk {
  sim: Pick<Sim, "floats" | "words" | "cues">;
  seen: Seen;
  session: Session;
  view: View;
  places: Places;
  goOn(): void;
  wipe(cut: () => void): void;
  /** Width by height, and height in css pixels, of the picture. */
  aspect(): number;
  screen(): number;
  /** Walk-out before the kick-off; the cup after the end. */
  intro: boolean;
  final: boolean;
  still: boolean;
}

/** Seconds after a goal: the scorer, the stand, the replay. */
const [SCORER, STAND, AGAIN] = [1, 3.4, 5];
/** A chance or a foul is shown again no sooner than this after the last one, seconds of play. */
const PAUSE = 40;
const INTRO: readonly SceneName[] = ["arrival", "walkout", "lineup", "toss"];

export function createDirector(desk: Desk): Director {
  const { sim, seen, session, view, places } = desk;
  const tape = createTape(sim.floats.length, sim.words.length);
  const live = createLive();
  const angles = createAngles();
  const own = createShot();
  const count = people(sim.floats);
  let shot = live.shot;
  let mode: Mode = session.paused && !desk.still ? "menu" : "live";
  let begun = desk.still || !desk.intro;
  let scene: Scene | null = mode === "menu" ? stage("menu") : null;
  let queue: readonly SceneName[] = [];
  /** Seconds into the scene, the take or the close picture. */
  let t = 0;
  let speed = 1;
  /** Seconds of match that the tape has seen; events are kept in it. */
  let now = 0;
  let phase = -1;
  let clock = 0;
  /** Seconds since the phase began, while the world runs. */
  let since = 0;
  let resting = PAUSE;
  let cut = true;
  /** A wipe is on its way: what is shown goes on until it covers the picture. */
  let leaving = false;
  let pressed = false;
  let replays = 0;
  /** What is worth showing again, and when it was. */
  let moment: Moment | null = null;
  let when = 0;
  /** The one of the replay that runs. */
  let shown: Moment | null = null;
  let takes: readonly Take[] = [];
  let take = 0;
  /** Where the take has got to, seconds after the moment. */
  let head = 0;
  let subject: number = NONE;
  let closeFor = 0;
  const spot = new Float32Array(3);
  const toward = new Float32Array(2);
  /** Who is sharp in a scene, or `NONE` for what it looks at. */
  let sharp: number = NONE;
  let frozen: { name: SceneName | Angle; seconds: number; left: number } | null = null;

  function stage(name: SceneName): Scene {
    const w = sim.words;
    const [a, b] = [w[Now.score]!, w[Now.score + 1]!];
    const decided = w[Now.winner]!;
    return createScene(name, {
      places,
      winner:
        decided < 2 && w[Now.phase] === Phase.fullTime
          ? (decided as 0 | 1)
          : a > b
            ? 0
            : a < b
              ? 1
              : -1,
      captains: [6, 17],
      count,
      calm: view.calm,
    });
  }
  const leave = (next: () => void): void => {
    if (leaving) return;
    leaving = true;
    desk.wipe(() => {
      leaving = false;
      next();
    });
  };
  const goLive = (): void => {
    mode = "live";
    scene = null;
    session.hold = false;
    cut = true;
  };
  const goScene = (names: readonly SceneName[]): void => {
    scene = stage(names[0]!);
    queue = names.slice(1);
    mode = "scene";
    session.hold = true;
    t = 0;
    cut = true;
  };
  const goReplay = (what: Moment): void => {
    takes = choose(what, tape, now - when, replays++);
    if (takes.length === 0) return goLive();
    shown = what;
    mode = "replay";
    take = 0;
    beginTake();
  };
  const beginTake = (): void => {
    head = takes[take]!.from;
    t = 0;
    cut = true;
  };
  /** From high above, slowly round: between the halves and after the match, behind the numbers. */
  const goBreak = (): void => {
    mode = "break";
    scene = null;
    // The interval runs on, and after the match nothing does.
    session.hold = false;
    t = 0;
    cut = true;
  };
  const close = (who: number, seconds: number): void => {
    if (who >= count || mode !== "live" || leaving) return;
    mode = "close";
    subject = who;
    closeFor = seconds;
    t = 0;
    cut = true;
  };
  const remember = (kind: Moment["kind"], who: number, x: number, y: number, z: number): void => {
    // A goal is never put aside for something smaller.
    if (moment?.kind === "goal") return;
    moment = { kind, side: x < 0 ? -1 : 1, who, x, y, z };
    when = now;
  };

  /** Notes what happens. The tape has just been given this moment. */
  function watch(cues: number): void {
    const f = sim.floats;
    const w = sim.words;
    const next = w[Now.phase]!;
    if (f[Match.clock]! < clock - 60 && w[Now.half] === 0) {
      // Another match on the same pitch.
      tape.clear();
      now = 0;
      moment = null;
      cut = true;
    }
    clock = f[Match.clock]!;
    // By then it has left the tape.
    if (now - when > 6) moment = null;
    const x = f[Match.pos]!;
    const y = f[Match.pos + 1]!;
    const z = f[Match.pos + 2]!;
    for (let i = 0; i < cues; i++) {
      const c = i * CUE_STRIDE;
      const kind = sim.cues[c + Cue.kind]!;
      const seat = sim.cues[c + Cue.seat]!;
      const strength = sim.cues[c + Cue.strength]!;
      if (kind === CueKind.save) {
        if (Math.abs(x) > 40) remember("save", seat, x, y, z);
      } else if (kind === CueKind.frame) remember("miss", w[Now.last]!, x, y, z);
      else if (kind === CueKind.foul && strength > 0.55 && seat < count) {
        const p = person(seat);
        remember("foul", seat, f[p]!, 0.5, f[p + 2]!);
      } else if (kind === CueKind.card || kind === CueKind.substitute) close(seat, 2);
    }
    if (next === phase) return;
    const was = phase;
    phase = next;
    since = 0;
    if (next === Phase.goal) {
      moment = null;
      const scorer = w[Now.scorer]!;
      const team = 1 - w[Now.taking]!;
      remember("goal", Math.floor(scorer / 11) === team ? scorer : nearest(f, team, x, z), x, y, z);
      subject = moment!.who;
    } else if (was === Phase.play && (next === Phase.goalKick || next === Phase.corner)) {
      const last = w[Now.last]!;
      const pace = Math.hypot(f[Match.vel]!, f[Match.vel + 2]!);
      if (!moment && last < 22 && Math.abs(z) < 7.5 && y < 5 && pace > 9)
        remember("miss", last, x, y, z);
    } else if (next === Phase.play) {
      // What lies too far back is no longer on the tape when the ball is dead again.
      if (moment?.kind !== "save") moment = null;
    }
  }

  /** From the match to something else. */
  function choices(): void {
    if (leaving || desk.still) return;
    const w = sim.words;
    if (phase === Phase.goal) {
      if (since > AGAIN || (pressed && since > 1.5)) {
        pressed = false;
        const goal = moment;
        moment = null;
        if (goal && view.replays !== "none") {
          session.hold = true;
          leave(() => goReplay(goal));
        } else {
          desk.goOn();
          mode = "live";
          cut = true;
          // The phase ends with the next tick; until then nothing begins again.
          since = -1;
        }
      } else if (since > STAND) {
        if (mode !== "stand") cut = true;
        mode = "stand";
      } else if (since > SCORER && mode !== "close") close(subject, STAND - SCORER);
      return;
    }
    if (phase === Phase.halfTime && since > 1 && mode === "live") {
      session.hold = true;
      return leave(() => goScene(["halftime"]));
    }
    if (phase === Phase.fullTime && since > 1.5 && mode === "live") {
      session.hold = true;
      const cup = desk.final && w[Now.winner] !== NONE;
      return leave(() => goScene(cup ? ["fulltime", "cup"] : ["fulltime"]));
    }
    const dead = phase !== Phase.play && phase !== Phase.kickOff && phase !== Phase.shootout;
    if (!dead || since < 0.7 || !moment) return;
    const it = moment;
    moment = null;
    if (view.replays === "all" && resting >= PAUSE) {
      resting = 0;
      session.hold = true;
      leave(() => goReplay(it));
    } else {
      // Not over the shoulder of somebody who aims.
      const taking = w[Now.taking]!;
      const aims = (pad: number): boolean =>
        w[Now.leads + pad] !== NONE && Math.floor(w[Now.leads + pad]! / 11) === taking;
      if (!aims(0) && !aims(1)) close(it.who, 1.3);
    }
  }

  /** A long lens on one person, from where the face is seen. */
  function closeUp(dt: number): void {
    const f = seen.floats;
    const p = person(subject);
    const x = f[p]!;
    const y = f[p + 1]!;
    const z = f[p + 2]!;
    if (cut) {
      facing(f, subject, 13, places.free, toward);
      own.eye[0] = within(x + toward[0]! * 13, places.free.x - 1);
      own.eye[1] = 1.5;
      own.eye[2] = within(z + toward[1]! * 13, places.free.z - 1);
      own.at[0] = x;
      own.at[2] = z;
    }
    // Never quite still, never quite there.
    const k = 1 - Math.exp(-dt * 9);
    const ax = own.at[0]! + (x + f[p + Body.vel]! * 0.12 - own.at[0]!) * k;
    const az = own.at[2]! + (z + f[p + Body.vel + 2]! * 0.12 - own.at[2]!) * k;
    const far = Math.hypot(ax - own.eye[0]!, az - own.eye[2]!);
    const high = 2.5 - Math.min(0.5, t * 0.15);
    look(
      own,
      own.eye[0]!,
      own.eye[1]!,
      own.eye[2]!,
      ax,
      y + 1.25,
      az,
      2 * Math.atan(high / 2 / far),
    );
    sharpen(own, 0.8);
  }
  /** The stand behind the goal that was just scored in. */
  function stands(): void {
    const s = seen.floats[Match.pos]! < 0 ? -1 : 1;
    const { x, z } = places.free;
    const pan = view.calm ? 0 : (t - 1) * 3;
    look(own, s * (x - 16), 2.4, z * 0.35, s * (x + 14), 7.5, pan - 4, 0.42);
    sharpen(own, 0.25);
  }
  function round(): void {
    const a = t * (view.calm ? 0.01 : 0.03) + 0.6;
    const { x, z, roof } = places.free;
    look(own, Math.sin(a) * (x - 4), Math.min(roof - 2, 21), Math.cos(a) * (z - 3), 0, 0, 0, 0.75);
  }

  function match(dt: number, cues: number): void {
    const runs = !session.paused && !session.hold;
    const passed = runs ? dt : 0;
    seen.floats.set(sim.floats);
    seen.words.set(sim.words);
    seen.dt = passed;
    if (runs) {
      since += dt;
      resting += dt;
      now += dt;
      tape.record(dt, sim.floats, sim.words);
      watch(cues);
      choices();
    }
    t += dt;
    const playing = phase === Phase.play || phase === Phase.kickOff;
    // Under a wipe the next picture is already on its way.
    if (leaving) return;
    if (mode === "break" && phase !== Phase.halfTime && phase !== Phase.fullTime) goLive();
    if (mode === "stand" && phase !== Phase.goal) goLive();
    if (mode === "close" && (playing || t > closeFor)) goLive();
  }

  function again(dt: number): void {
    const it = takes[take]!;
    speed = it.slowFrom !== undefined && head >= it.slowFrom ? it.slow! : it.speed;
    if (cut) head = it.from;
    else head += dt * speed;
    tape.read(Math.max(0, now - when - Math.min(head, it.to)), seen.floats, seen.words);
    seen.dt = head < it.to ? dt * speed : 0;
    if (head < it.to && !pressed) return;
    if (!pressed && take + 1 < takes.length) {
      take++;
      beginTake();
      return again(0);
    }
    leave(() => {
      // Then it goes on at once.
      if (phase === Phase.goal) desk.goOn();
      since = -1;
      goLive();
    });
  }

  /** Sharp is the nearest person around the middle of the picture, for as long as the shot lasts. */
  function focus(): void {
    if (own.blur === 0) return;
    const f = seen.floats;
    if (cut) {
      sharp = NONE;
      let least = own.focus * 1.3;
      for (let i = 0; i < count; i++) {
        const p = person(i);
        project(own, 1, f[p]!, f[p + 1]! + 1.5, f[p + 2]!, spot);
        if (spot[2]! < 1 || spot[2]! > least) continue;
        if (Math.abs(spot[0]!) > 0.6 || Math.abs(spot[1]!) > 0.8) continue;
        least = spot[2]!;
        sharp = i;
      }
    }
    if (sharp === NONE) return;
    const p = person(sharp);
    project(own, 1, f[p]!, f[p + 1]! + 1.5, f[p + 2]!, spot);
    own.focus = Math.max(1, spot[2]!);
  }

  function staged(dt: number): void {
    t += dt;
    if (mode === "scene" && !leaving && (pressed || t >= scene!.seconds)) {
      // Nobody skips the cup with the walk to it.
      if (queue.length > 0 && (!pressed || queue[0] === "cup")) goScene(queue);
      else
        leave(() => {
          if (phase === Phase.halfTime || phase === Phase.fullTime) goBreak();
          else goLive();
        });
    }
    seen.floats.set(sim.floats);
    seen.words.set(sim.words);
    const jumped = scene!.play(
      Math.min(t, scene!.seconds - 1e-3),
      dt,
      seen.floats,
      seen.words,
      sim.floats,
      own,
    );
    cut ||= jumped;
    focus();
    seen.dt = dt;
  }

  /** What the page's query asked for, so that it stands there in the last frame. */
  function posed(dt: number, cues: number): void {
    const it = frozen!;
    if (dt > 0) it.left--;
    const back = Math.max(0, it.left) / 60;
    if (scene) {
      t = Math.max(0, it.seconds - back);
      mode = "scene";
      seen.floats.set(sim.floats);
      seen.words.set(sim.words);
      if (scene.play(t, dt, seen.floats, seen.words, sim.floats, own)) cut = true;
      focus();
      seen.dt = dt;
      return;
    }
    match(dt, cues);
    if (back > 0.5) return;
    const last =
      sim.words[Now.phase] === Phase.goal ? sim.words[Now.scorer]! : sim.words[Now.last]!;
    if (mode !== "replay" || shown!.who !== last) {
      mode = "replay";
      cut = true;
      const f = sim.floats;
      shown = { kind: "goal", side: f[0]! < 0 ? -1 : 1, who: last, x: f[0]!, y: f[1]!, z: f[2]! };
      takes = [{ angle: it.name as Angle, from: 0, to: 9, speed: 0.35 }];
      take = 0;
    }
    speed = 0.35;
    tape.read(Math.max(0, it.seconds - back * 0.65), seen.floats, seen.words);
    seen.dt = dt * speed;
  }

  function frame(dt: number): void {
    const { floats, words } = seen;
    const aspect = desk.aspect();
    if (mode === "live") {
      live.update(seen.dt, floats, words, view, places, aspect, desk.screen(), cut);
      shot = live.shot;
      view.yaw = live.yaw;
    } else if (mode === "replay") {
      if (cut) angles.begin(takes[take]!, shown!, floats, words, places, view.calm);
      else angles.update(dt, floats, words);
      shot = angles.shot;
    } else {
      if (mode === "close") closeUp(dt);
      else if (mode === "stand") stands();
      else if (mode === "break") round();
      shot = own;
    }
  }

  return {
    get shot() {
      return shot;
    },
    get speed() {
      return mode === "replay" ? speed : 1;
    },
    get mode() {
      return mode;
    },
    get props() {
      return scene && (mode === "scene" || mode === "menu") ? scene.props : null;
    },
    get t() {
      return t;
    },
    press() {
      if (view.skippable) pressed = true;
    },
    still(name, seconds, frames) {
      frozen = { name, seconds, left: frames };
      const scenes: readonly string[] = [...INTRO, "halftime", "fulltime", "cup", "menu"];
      scene = scenes.includes(name) ? stage(name as SceneName) : null;
      mode = "live";
      cut = true;
    },
    direct(dt, cues) {
      if (mode === "menu" && !session.paused) {
        mode = "live";
        scene = null;
        cut = true;
      }
      if (!begun && !session.paused) {
        begun = true;
        goScene(INTRO);
      }
      speed = 1;
      // The menu and the numbers have a moving picture behind them.
      const real = session.paused && mode !== "menu" && mode !== "break" ? 0 : dt;
      if (frozen) posed(dt, cues);
      else if (mode === "replay") again(real);
      else if (mode === "scene" || mode === "menu") staged(real);
      else match(real, cues);
      pressed = false;
      frame(real);
      seen.cut = cut;
      seen.scene = mode === "scene" || mode === "menu";
      seen.replay = seen.scene || mode === "replay";
      // The interval ends in the menu of `play`: the press that skipped the walk must not take the numbers away.
      view.skippable =
        !session.paused &&
        (mode === "scene" || mode === "replay" || (phase === Phase.goal && since > 1.5));
      cut = false;
    },
  };
}

function nearest(f: Float32Array, team: number, x: number, z: number): number {
  let best = team * 11 + 1;
  let least = Infinity;
  for (let i = team * 11 + 1; i < team * 11 + 11; i++) {
    const p = person(i);
    const far = Math.hypot(f[p]! - x, f[p + 2]! - z);
    if (far < least) {
      least = far;
      best = i;
    }
  }
  return best;
}

const within = (v: number, limit: number): number => Math.max(-limit, Math.min(limit, v));
