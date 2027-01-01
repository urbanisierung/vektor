/** Joins the rules, the picture, the hands, the sound and the pages. */
import type { Engine } from "@vektor/engine";
import { type Coach, createKeysCard, type GameParts, type Session, type Sim, wantsLesson } from "@vektor/shell"; // prettier-ignore
import "./play/hueandcry.css";
import { Bot } from "./core/bot";
import { speed } from "./core/car";
import { errandOf, scoreOf, seedOf, today } from "./core/day";
import { type Job, Run } from "./core/job";
import { fresh, load, note, save, settle } from "./core/keep";
import type { CitySim } from "./core/sim";
import { GIVERS, JOBS } from "./core/story";
import { STAGE_NAMES } from "./core/tuning";
import { type Happened, World } from "./core/world";
import { createScene } from "./look/scene";
import { drawChart } from "./play/chart";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, keyGroups, lessonWorld } from "./play/learn";
import type { Pin } from "./play/map";
import { createMenu } from "./play/menu";
import { createSound, type Heard, STATIONS } from "./play/sound";
import { cap } from "./play/words";
import { createStill } from "./still";

/** What is new once so many jobs are done. */
const NEWS: Readonly<Record<number, string>> = {
  7: "Word gets round. Bigger jobs are ringing.",
  15: "Inspector Vane has begun to read the slips himself. The last jobs are ringing.",
  24: "One telephone rings in the whole town.",
};
/** Seconds between the end of a job and its page. */
const [AFTER_DONE, AFTER_FAIL] = [1.7, 1.5];

export async function create(
  engine: Engine,
  sim_: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  const sim = sim_ as CitySim;
  if (still) return createStill(engine, sim);
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  sound.station = kept.station;
  session.paused = true;

  type Mode = "home" | "town" | "day" | "lesson";
  let mode: Mode = "home";
  let coach: Coach | null = null;
  let date = today();
  let mark: Pin | null = null;
  let seen = 0;
  let ended = -1;
  let behind = 0;
  let curtain = false;
  let since = 0;
  /** The town of the story; the lesson and the errand of the day have towns of their own. */
  const town = new World(((Date.now() / 1000) | 0) % 100000);
  town.open = true;
  settle(town, kept);
  /** The town behind the title: an evening on the square. */
  const poster = new World(4);
  poster.hour = 18.7;
  poster.pace = 0;
  poster.holdRain = true;
  poster.put(10, 40);
  for (let i = 0; i < 5; i++) poster.restored.add(i);

  const enter = (w: World): void => {
    sim.world = w;
    seen = w.events.at(-1)?.n ?? 0;
    ended = -1;
    hud.hush();
    hud.aim = null;
    eye.cut();
  };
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
  const store = (): void => {
    note(town, kept);
    save(kept);
  };
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  /** How often the errand of the day has begun again. */
  let repeats = 0;
  /** Lets go of a job, whatever its state. */
  const drop = (w: World, more = false): void => {
    if (!more) w.mercy = 0;
    if (w.run?.state === "on") w.run.end(w);
    w.run = null;
    ended = -1;
  };
  const start = (job: Job, w: World): void => {
    drop(w, w.run?.job.id === job.id);
    hud.hush();
    new Run(job, w).begin(w);
    mark = null;
    eye.cut();
    go();
    hud.shout(job.title, "", 2.4);
  };
  const play = (): void => {
    unlearn();
    mode = "town";
    if (sim.world !== town) enter(town);
    eye.roam = false;
    eye.cut();
    go();
  };
  const call = (job: Job): void => {
    halt();
    menu.call(job, () => start(job, sim.world), () => (mode === "day" ? leave() : go())); // prettier-ignore
  };
  const day = (): void => {
    unlearn();
    mode = "day";
    date = today();
    enter(new World(seedOf(date)));
    eye.roam = false;
    call(errandOf(date));
  };
  const learn = (): void => {
    unlearn();
    halt();
    mode = "lesson";
    const { world, van } = lessonWorld();
    enter(world);
    eye.roam = false;
    coach = createLesson(root, { sim, van, aim: (pin) => void (hud.aim = pin) }, {
      play() {
        kept.taught = true;
        save(kept);
        play();
      },
      leave,
    }); // prettier-ignore
    go();
  };
  const leave = (): void => {
    unlearn();
    halt();
    drop(town);
    store();
    mode = "home";
    enter(poster);
    eye.roam = true;
    menu.home();
  };
  const rest = (): void => {
    if (session.paused || mode === "home" || ended >= 0) return;
    halt();
    if (mode === "town") store();
    menu.pause();
  };
  const again = (): void => {
    const job = sim.world.run?.job;
    if (!job) return go();
    if (mode === "day") {
      const { mercy } = sim.world;
      enter(new World(seedOf(date)));
      // The same errand in the same town, but the passers-by are others: what went wrong need not go wrong again in just the same way.
      for (let i = ++repeats; i > 0; i--) sim.world.chance.next();
      start(job, sim.world);
      sim.world.mercy = mercy;
    } else start(job, sim.world);
  };
  const map = (): void => {
    if (menu.open) {
      if (menu.light && mode !== "home") go();
      return;
    }
    if (session.paused) return;
    halt();
    menu.map();
  };
  const radio = (): void => {
    if (session.paused || !sim.world.me.car) return;
    sound.station = kept.station = (kept.station + 1) % STATIONS.length;
    sound.play("tune");
    const s = STATIONS[sound.station]!;
    hud.shout("", `${s.name}: ${s.says}`, 2);
    save(kept);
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
  const scene = await createScene(engine, sim, Number(params.get("texels")) || undefined);
  const chart = drawChart(town.city);
  const hud = createHud(root, engine, sim, chart, rest);
  const hands = createHands(root, sim, { pause: rest, map, radio });
  hands.compass = kept.compass;
  const eye = createEye(engine, sim);
  eye.calm = kept.calm;
  const menu = createMenu(root, kept, {
    get world() {
      return mode === "home" ? town : sim.world;
    },
    chart,
    get mark() {
      return mark;
    },
    set mark(pin) {
      mark = pin;
    },
    get inDay() {
      return mode === "day";
    },
    play,
    resume() {
      if (sim.world.run && sim.world.run.state !== "on") drop(sim.world);
      if (curtain) {
        curtain = false;
        menu.finale();
      } else go();
    },
    again,
    giveUp() {
      if (mode === "day") return leave();
      drop(sim.world);
      go();
    },
    replay(job) {
      play();
      start(job, town);
    },
    day,
    learn,
    keys: () => card.show(true),
    leave,
    wipe() {
      const { sound: s, music, calm, compass, station } = kept;
      save({ ...fresh(), sound: s, music, calm, compass, station });
      location.reload();
    },
    changed() {
      sound.volume(kept.sound, kept.music);
      eye.calm = kept.calm;
      hands.compass = kept.compass;
      store();
    },
    pressed: () => sound.play("button"),
  });
  addEventListener("keydown", (e) => {
    if (e.repeat || e.target instanceof HTMLInputElement) return;
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (!menu.open) rest();
    else if (menu.light && mode !== "home") go();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  mode = "home";
  enter(poster);
  eye.roam = true;
  if (wantsLesson()) learn();
  else menu.home();
  if (params.has("tour"))
    Object.assign(globalThis, { tour: { sim, session, engine, menu, kept, town, hud, Bot, JOBS } });

  /** What has happened in the town is seen, heard and called out. */
  const tell = (): void => {
    const w = sim.world;
    for (const e of w.events) {
      if (e.n <= seen) continue;
      seen = e.n;
      scene.show(e);
      if (mode !== "home") hear(w, e);
      // A page has opened, or another town.
      if (sim.world !== w) return;
    }
  };
  const hear = (w: World, e: Happened): void => {
    const { me, run } = w;
    sound.play(e.kind, e.value, Math.hypot(e.x - me.x, e.z - me.z));
    switch (e.kind) {
      case "answer": {
        const job = w.rings().find((j) => j.id === e.text);
        if (job) call(job);
        break;
      }
      case "step":
        if (e.value >= 0 && run?.at.lines) hud.hear(run.at.lines);
        break;
      case "statement":
        sound.play("pencil");
        break;
      case "stage":
        if (e.value === 5)
          hud.shout("", "A helicopter. It sees every car, but nothing under a roof", 3);
        else if (e.value > 1) hud.shout(STAGE_NAMES[e.value] ?? "", "", 1.8);
        break;
      case "found":
        hud.shout("Found!", e.text ? `They saw: ${e.text}` : "", 3.2);
        break;
      case "lost":
        hud.shout("", "Out of sight. Now be somebody else", 2.4);
        break;
      case "clear":
        hud.shout("", "They have thrown the slip away", 2.4);
        break;
      case "wrong":
        hud.shout("", e.value ? "They have stopped the wrong one" : "They are searching an empty car", 2.4); // prettier-ignore
        break;
      case "caught":
        hud.shout("Caught", e.text ? `They had: ${e.text}` : "", 3);
        eye.cut();
        break;
      case "bump":
        if (e.value > 4) eye.shake(Math.min(0.75, e.value / 22));
        break;
      case "splash":
        eye.shake(0.6);
        break;
      case "land":
        eye.shake(0.5);
        hud.shout(`${e.value.toFixed(1)} metres`, e.text ? `“${e.text}”, jumped` : "", 2.4);
        break;
      case "mural":
        hud.shout(`“${e.text}”`, `As it was. ${w.restored.size} of ${w.city.murals.length}`, 3);
        store();
        break;
      case "wanted":
        hud.shout("Shipped", cap(e.text), 3);
        store();
        break;
      case "poor":
        hud.shout("", "Not enough money for that", 1.8);
        break;
      case "sprayed":
        hud.shout("", "Another colour, another plate. Nobody saw it", 2.2);
        break;
      case "ran":
        hud.shout("", "The rain has washed your colour off", 2.6);
        break;
      case "vane":
        hud.hear([["vane", `Our friend likes ${e.text}. Put somebody there, and look patient.`]]);
        break;
      case "done":
        if (run && !run.job.side) {
          ended = 0;
          hud.shout("Done", run.job.title, 2);
        } else hud.shout("", `${e.text}: paid`, 2);
        break;
      case "fail":
        if (run && !run.job.side) ended = 0;
        else hud.shout("", e.text, 2);
        break;
      default:
    }
  };
  /** The page after a job. */
  const close = (run: Run): void => {
    ended = -1;
    halt();
    hud.hush();
    if (run.state === "failed") {
      sim.world.mercy = Math.min(5, sim.world.mercy + 1);
      return menu.lost(run);
    }
    sim.world.mercy = 0;
    const opened: string[] = [];
    if (mode === "day") {
      const score = scoreOf(run);
      const best = score < (kept.days[date] ?? Infinity);
      if (best) kept.days[date] = score;
      save(kept);
      return menu.won(run, { opened, best, date });
    }
    const { job } = run;
    const first = !town.done.has(job.id);
    town.done.add(job.id);
    kept.jobs[job.id] = (kept.jobs[job.id] ?? 0) | 1 | (run.strokes[1] ? 2 : 0) | (run.strokes[2] ? 4 : 0); // prettier-ignore
    if (first) {
      const news = NEWS[town.done.size];
      if (news) opened.push(news);
      if (job.id === "tide") opened.push("The ferry takes you over to the Thumb from now on.");
      curtain = job.id === "finale";
    }
    store();
    menu.won(run, { opened, best: false });
  };
  /** Without a job the arrow shows the mark on the map, or the nearest telephone that rings. */
  const guide: Pin = { x: 0, z: 0, what: "" };
  const lead = (w: World): void => {
    if (mode !== "town") return;
    hud.aim = null;
    if (w.run) return;
    if (mark) {
      if (Math.hypot(mark.x - w.me.x, mark.z - w.me.z) < 9) mark = null;
      else hud.aim = mark;
      return;
    }
    let near = 1e9;
    for (const j of w.rings()) {
      const p = w.city.place(j.phone);
      const d = Math.hypot(p.x - w.me.x, p.z - w.me.z);
      if (d >= near) continue;
      near = d;
      guide.x = p.doorX;
      guide.z = p.doorZ;
      guide.what = SAYS[j.giver];
      hud.aim = guide;
    }
  };
  const heard: Heard = { playing: false, kind: -1, speed: 0, gas: 0, slip: 0, siren: 999, copter: 999, phone: 999, rain: 0, chase: 0, inside: false, spraying: false }; // prettier-ignore
  const listen = (w: World, playing: boolean): void => {
    const { me, air } = w;
    const v = me.car;
    heard.playing = playing;
    heard.kind = v ? v.kind : -1;
    heard.speed = v ? speed(v) : 0;
    heard.gas = v ? v.gas : 0;
    heard.slip = v && !v.flying ? Math.abs(v.vz * Math.cos(v.yaw) - v.vx * Math.sin(v.yaw)) : 0;
    heard.siren = me.car?.siren ? 0 : 999;
    for (const c of w.cops) if (c.car?.siren) heard.siren = Math.min(heard.siren, Math.hypot(c.car.x - me.x, c.car.z - me.z)); // prettier-ignore
    heard.copter = air.on ? Math.hypot(air.x - me.x, air.z - me.z) : 999;
    heard.phone = 999;
    for (const j of w.rings()) {
      const p = w.city.place(j.phone);
      heard.phone = Math.min(heard.phone, Math.hypot(p.x - me.x, p.z - me.z));
    }
    heard.rain = w.rain;
    heard.inside = w.city.coverAt(me.x, me.z) > 0;
    heard.chase = playing && w.chased ? Math.min(1, 0.35 + w.stage * 0.16) : 0;
    heard.spraying = sim.input.spray && v !== null && me.hold > 0.2 && me.tank >= 1;
  };
  return {
    controls: hands.read,
    update({ dt, time }) {
      // Behind the title the shell stands still, so the town is moved on here.
      if (mode === "home") {
        behind = Math.min(behind + dt, 0.1);
        while (behind >= 1 / 60) {
          sim.step();
          behind -= 1 / 60;
        }
        sim.alpha = behind * 60;
      }
      tell();
      const w = sim.world;
      const playing = mode !== "home" && !session.paused;
      if (playing) {
        if (ended >= 0 && w.run) {
          ended += dt;
          if (ended > (w.run.state === "done" ? AFTER_DONE : AFTER_FAIL)) close(w.run);
        }
        if (mode === "town" && (since += dt) > 20) {
          since = 0;
          store();
        }
        lead(w);
      }
      hands.sync(mode !== "home" && !session.paused);
      if (playing) hud.update(dt, hands.with);
      if (coach) {
        coach.element.hidden = session.paused;
        if (!session.paused) coach.update(dt);
      }
      listen(w, playing && !session.paused);
      sound.update(heard, dt);
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      scene.goal = playing ? (w.run?.goal ?? null) : null;
      scene.update(dt, time, eye.x, eye.z);
    },
    save: () => {
      if (mode === "town") store();
      else save(kept);
    },
  };
}
const SAYS = {
  ottilie: `The telephone rings: ${GIVERS.ottilie.name}`,
  bruno: `The telephone rings: ${GIVERS.bruno.name}`,
  quill: `The telephone rings: ${GIVERS.quill.name}`,
} as const;
