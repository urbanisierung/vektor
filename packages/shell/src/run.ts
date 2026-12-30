/** Starts a game and runs its frames: loading, sizing, ticks, online play, stills, errors. */
import {
  connect,
  createEngine,
  type Engine,
  type EngineOptions,
  type Part,
  type Quality,
  type Tier,
} from "@vektor/engine";
import {
  askForLess,
  lighter,
  loadsLess,
  lostBefore,
  onGpuLost,
  pixelRatio,
  sayLess,
  timesTooHeavy,
} from "./comeback";
import { graphicsInfo } from "./graphics";
import { guard } from "./guard";
import { type Ability, abilityFor } from "./ability";
import { createParty, type Party, socketAddress } from "./party";
import { createVoice, type Voice } from "./voice";
import { isPhone, readyPhone } from "./phone";
import { whenReady } from "./ready";
import { createFrameCap, createResolution, displayInterval } from "./resolution";
import {
  type Controls,
  type Layout,
  loadSim,
  memoryFromWorker,
  type Sim,
  Status,
  TICK_HZ,
} from "./sim";
import type { Overlay } from "./stats";
import { beginStart, endStart, followEngine, isStopped, stopButton } from "./start";
import { createTrouble } from "./trouble";

const TICK = 1 / TICK_HZ;
/** Longer gaps (a hidden tab) are dropped instead of simulated. */
const MAX_FRAME = 0.1;

/** What a game sees each frame, after `sim.view()`. Reused: do not keep it. */
export interface GameFrame {
  readonly engine: Engine;
  readonly sim: Sim;
  /** Seconds, already clamped. */
  dt: number;
  time: number;
  /** Valid entries in `sim.cues`. */
  cues: number;
  /** Whether a picture is on screen: the loading picture can go. False while the graphics are being compiled. */
  drawn: boolean;
}

/** What the game's menu tells the shell. The game writes, the shell reads it each frame. */
export interface Session {
  /** Offline, the world stands still. The controls are neutral either way. */
  paused: boolean;
  /** Offline, the world stands still, but the controls are asked: replays and scenes. Default false. */
  hold?: boolean;
  /** How fast the picture's own things go, smoke for example: below 1 in slow motion. Default 1. */
  pace?: number;
  /** Stay connected to the server. Set it when the player picks online play. */
  online: boolean;
  /** The local player's name. */
  name: string;
  /** Written by the shell for the HUD: what is wrong with the connection, "" for nothing. */
  notice: string;
  /** Private rooms; missing where there is no online play. Set `online` to go into one. */
  party?: Party;
  /** Talking to each other in a private room; there wherever `party` is. */
  voice?: Voice;
  /**
   * Set it to leave this world for another: after the frame the engine is destroyed with all it holds, a new one is
   * made on the same canvas, and frames go on once `arrive` has filled it. Two worlds never need memory at once.
   */
  move?: Move;
}

export interface Move {
  arrive(engine: Engine): Promise<void>;
  /** Its first picture comes now. */
  arrived?(): void;
  /** Default: the setup's. */
  picturePages?: EngineOptions["picturePages"];
}

export interface Pose {
  eye: readonly [number, number, number];
  at: readonly [number, number, number];
}

export interface GameParts {
  /** Once per rendered frame. Must not allocate. */
  update(frame: GameFrame): void;
  /** Fills in the player's controls. Not called while paused. */
  controls(out: Controls): void;
  /** For stills after the first: loads what the camera sees from where it is now. */
  settle?(): Promise<void>;
  /** The GPU is gone and the page is about to be loaded again: keep the player's progress. Must not draw. */
  save?(): void;
  /** Takes the place of `?stats`, for a speed test: the resolution then stays as it is. */
  bench?: Overlay;
}

/** Where the simulation comes from. */
export type SimSource =
  | {
      /** URL of the sim module. */
      wasm: string;
      /** Starts a worker running `serveMemory`: the sim is then prepared off the main thread. */
      prepareWorker?(): Worker;
      layout: Layout;
      /** The game's socket on this host, such as "/ws/tag". */
      socket: string;
    }
  /** A simulation written in TypeScript. Such a game has no online play. */
  | { sim: () => Promise<Sim>; socket?: undefined };

export type GameSetup = SimSource & GameOptions;

export interface GameOptions {
  /** Named cameras for stills. */
  views: Readonly<Record<string, Pose>>;
  /** The player's choice of quality, null for the default. */
  tier(): Tier | null;
  /**
   * Milliseconds of a frame at 1920 x 1080 on "high" on the reference card (`docs/plan/ability.md`): the graphics check
   * picks the first settings by it.
   */
  cost?: number;
  /**
   * What a phone gets instead of its tier's: small shadow maps for a world without lamps, for example. `lean` for a game
   * that takes more than 300 MB in Safari otherwise: `docs/plan/phones/engine.md`.
   */
  phone?: Partial<Quality>;
  /**
   * The large parts of the engine that the game uses; the others are not downloaded. `scripts/engine-parts.mjs` says which
   * and checks it in CI.
   */
  parts: readonly Part[];
  picturePages?: EngineOptions["picturePages"];
  /** `still`: no menu, no sound. */
  create(engine: Engine, sim: Sim, session: Session, still: boolean): Promise<GameParts>;
  /** For stills: the match to show, from the page's query. Default: no bots. */
  stage?(sim: Sim, params: URLSearchParams): void;
  /** For stills: the camera stands at a view now, for levels of detail chosen by the game. */
  arrived?(engine: Engine): void;
  /** For stills: what a view's name says after an @, such as the hour in `shot=valley@1,valley@4`. */
  mark?(sim: Sim, mark: string): void;
}

/** `?tier=high&scale=0.7&off=ao,reflections,volumetrics,taa` */
export function qualityFrom(
  params: URLSearchParams,
  setup: Pick<GameOptions, "tier" | "phone">,
  ability?: Ability,
): Partial<Quality> {
  const tier = (params.get("tier") as Tier | null) ?? setup.tier();
  const small = isPhone() && (tier ?? "phone") === "phone";
  const quality: Partial<Quality> = small ? { ...setup.phone } : {};
  if (small && setup.phone?.lean) askForLess();
  delete quality.lean;
  const wanted = tier ?? ability?.tier;
  if (wanted) quality.tier = wanted;
  // The address knows what it wants; a saved choice may be what was too heavy.
  const times = params.has("tier") ? 0 : timesTooHeavy();
  if (times > 0) quality.tier = lighter(wanted ?? "high", times);
  const scale = Number(params.get("scale"));
  if (scale > 0) quality.renderScale = scale;
  for (const name of params.get("off")?.split(",") ?? []) {
    if (name === "ao" || name === "reflections" || name === "volumetrics" || name === "taa")
      quality[name] = false;
  }
  // Shadow maps are the largest that the engine makes by itself.
  if (loadsLess()) {
    quality.shadowSize = Math.min(quality.shadowSize ?? 512, 512);
    quality.lean = true;
  }
  return quality;
}

/**
 * The highest scale while one plays. The tiers of a computer only say where to begin: a simple picture need not be a
 * coarse one. A phone keeps to its tier's, for its memory.
 */
export const mostScale = (quality: Readonly<Quality>, phone = isPhone()): number =>
  phone ? quality.renderScale : 1;

/** Where the resolution begins: as the check says, if its tier is the one that is used. */
export const firstScale = (
  quality: Partial<Quality>,
  ability: Ability | undefined,
): number | undefined =>
  quality.renderScale === undefined && quality.tier === ability?.tier
    ? ability?.renderScale
    : undefined;

/** Moves packets between the sim and the server. Exported for tests. */
export function createOnline(
  sim: Pick<Sim, "status" | "setName" | "receive" | "transmit" | "disconnect">,
  session: Session,
  url: string,
  open: typeof connect = connect,
) {
  const { party } = session;
  let net: ReturnType<typeof connect> | undefined;
  /** Where `net` leads. */
  let where = "";
  let name: string | undefined;
  let wasOnline = false;
  let outdated = false;
  const close = (): void => {
    net?.close();
    net = undefined;
    wasOnline = false;
    session.notice = "";
  };
  return {
    /** A server is waiting for us: tick even while paused, the ticks time the retries. */
    get joining(): boolean {
      // The places of a private room are given to people who may still go, so keep asking.
      const over = party?.code ? Status.online | Status.outdated : ~0;
      return net?.state === "open" && (sim.status & over) === 0;
    },
    /** Call once per frame, after its ticks. */
    pump(): void {
      if (outdated) return;
      if (!session.online) {
        close();
        return;
      }
      const to = party?.address(url) ?? url;
      if (to !== where) {
        // Into a private room, or out of it.
        close();
        where = to;
      }
      if (!net) {
        const made = open(to, (p) => (party ?? sim).receive(p), {
          onOpen: () => party?.opened(made),
          onClose() {
            sim.disconnect();
            party?.closed();
          },
        });
        net = made;
      }
      if (sim.status & Status.outdated) {
        outdated = true;
        session.notice = "New version available. Reload the page.";
        net.close();
        return;
      }
      if (session.name !== name) sim.setName((name = session.name));
      if (net.state === "open") for (let p; (p = sim.transmit());) net.send(p);
      const online = (sim.status & Status.online) !== 0;
      wasOnline ||= online;
      session.notice =
        sim.status & Status.full
          ? party?.code
            ? "No place is free. Trying again."
            : "Server full. Playing offline until a place is free."
          : online
            ? ""
            : wasOnline
              ? "Connection lost. Reconnecting."
              : party?.state
                ? ""
                : "Connecting.";
    },
  };
}

/** Exported for tests. */
export const simOf = (source: SimSource): Promise<Sim> =>
  "sim" in source
    ? source.sim()
    : loadSim(
        fetch(source.wasm),
        source.layout,
        source.prepareWorker && memoryFromWorker(source.prepareWorker),
      );

/** The game's own menu and display stay out of a speed test. */
export function hideMenu(): void {
  const style = document.createElement("style");
  style.textContent = "#hud { display: none !important }";
  document.head.append(style);
}

/** Seconds between two frames. The first frame can carry a time from before the loop was started: never below 0. */
export const frameTime = (now: number, last: number): number =>
  Math.min(Math.max(now - last, 0) / 1000, MAX_FRAME);

/**
 * Pixels for the picture before anything is compiled: a canvas that changes its size while Safari's GPU process is
 * busy can lose its textures. After `qualityFrom`, which decides how much a phone gets.
 */
export function sizeCanvas(canvas: HTMLCanvasElement): void {
  const scale = pixelRatio();
  canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
  canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
}

async function start(setup: GameSetup): Promise<void> {
  const canvas = document.getElementById("view");
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error("#view is missing");
  const params = new URLSearchParams(location.search);
  const still = params.has("shot");
  let parts: GameParts | undefined;
  if (still) endStart();
  else beginStart(() => parts?.save?.());
  const trouble = createTrouble();
  addEventListener("error", (e) => {
    // Browsers report this one for layouts that are fine.
    if (!e.message.startsWith("ResizeObserver")) trouble.add(e.message);
  });
  if (params.has("bench") && typeof GPUDevice !== "undefined")
    (await import("./memory")).countMemory();
  const ability = await abilityFor(params, canvas, setup.cost);
  const quality = qualityFrom(params, setup, ability);
  const from = firstScale(quality, ability);
  const onLost = onGpuLost(() => parts?.save?.());
  sizeCanvas(canvas);
  let most = 1;
  const open = async (picturePages: EngineOptions["picturePages"]): Promise<Engine> => {
    const made = await createEngine({
      canvas,
      quality,
      parts: setup.parts,
      onLost,
      onError: trouble.add,
      still,
      ...(picturePages && { picturePages }),
    });
    most = mostScale(made.context.quality);
    if (from !== undefined) made.setRenderScale(from);
    return made;
  };
  const [first, sim] = await Promise.all([open(setup.picturePages), simOf(setup)]);
  let engine = first;
  let loading = true;
  const watch = (): void => {
    followEngine(engine);
    guard(engine, () => loading);
  };
  if (!still) watch();
  const session: Session = { paused: !still, online: false, name: "", notice: "" };
  const { socket } = setup;
  if (!still && socket !== undefined && !params.has("offline")) {
    session.party = createParty(sim);
    session.voice = createVoice(session.party, socketAddress(params, socket));
  }
  const made = (parts = await setup.create(engine, sim, session, still));
  const frame: { -readonly [K in keyof GameFrame]: GameFrame[K] } = {
    engine,
    sim,
    dt: 0,
    time: 0,
    cues: 0,
    drawn: still,
  };
  const fit = (): void => {
    const scale = pixelRatio();
    engine.resize(Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale));
  };
  fit();

  let overlay: Overlay | undefined;
  const advance = (dt: number, ticks: number, alpha: number): void => {
    const before = overlay ? performance.now() : 0;
    for (let i = 0; i < ticks; i++) sim.step();
    overlay?.ticks(performance.now() - before);
    sim.view(alpha);
    frame.cues = sim.takeCues();
    frame.dt = dt;
    frame.time += dt;
    made.update(frame);
  };
  const controls: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  if (still) {
    setup.stage?.(sim, params);
    return shoot(setup, made, engine, sim, params, controls, advance);
  }

  addEventListener("resize", fit);
  // Games without a flight of their own are measured at their views.
  const tour =
    params.has("bench") && !made.bench
      ? (await import("./bench")).createTour(engine, document.title, setup.views)
      : undefined;
  if (tour) hideMenu();
  const phone = isPhone();
  readyPhone();
  if (lostBefore()) sayLess();
  const online =
    params.has("offline") || socket === undefined
      ? null
      : createOnline(sim, session, socketAddress(params, socket));
  const makeScaling = async () =>
    made.bench || tour || params.has("scale") || params.has("fixed")
      ? undefined
      : createResolution(
          most,
          engine.setRenderScale,
          Math.max(await displayInterval(), phone ? 1 / 60 : 0),
          phone,
          engine.context.quality.renderScale,
        );
  await whenReady(engine, made.bench || tour ? undefined : () => advance(0, 0, 1));
  loading = false;
  let scaling = await makeScaling();
  overlay = made.bench ?? tour?.overlay;
  if (!overlay && params.has("stats")) overlay = (await import("./stats")).showStats();
  let last = performance.now();
  let owed = 0;
  const draws = createFrameCap(phone, last);
  const stop = stopButton(() => graphicsInfo(engine, canvas, ability));
  const loop = (now: number): void => {
    if (engine.busy || !draws(now)) return void requestAnimationFrame(loop);
    const begin = overlay ? performance.now() : 0;
    const dt = frameTime(now, last);
    last = now;
    const halted = session.paused || session.hold;
    if (sim.status & Status.online || !halted || tour || online?.joining)
      owed += dt * sim.timeScale;
    const ticks = Math.floor(owed / TICK);
    owed -= ticks * TICK;
    if (session.paused) controls.x = controls.y = controls.buttons = 0;
    else made.controls(controls);
    sim.setControls(controls);
    advance(dt, ticks, owed / TICK);
    online?.pump();
    tour?.fly();
    engine.render(dt * (session.pace ?? 1));
    frame.drawn = true;
    stop.show(session.paused);
    scaling?.update(dt, engine.stats.gpu, engine.stats.gpuSpan);
    const { renderScale } = engine.context.quality;
    overlay?.frame(now, performance.now() - begin, engine.stats, renderScale);
    if (!session.move) return void requestAnimationFrame(loop);
    move(session.move).catch(fail);
    delete session.move;
  };
  const move = async ({
    arrive,
    arrived,
    picturePages = setup.picturePages,
  }: Move): Promise<void> => {
    engine.destroy();
    loading = true;
    beginStart();
    stop.show(false);
    engine = frame.engine = await open(picturePages);
    watch();
    fit();
    await arrive(engine);
    frame.drawn = false;
    await whenReady(engine, () => advance(0, 0, 1));
    loading = false;
    scaling = await makeScaling();
    arrived?.();
    last = performance.now();
    owed = 0;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/**
 * Deterministic stills for shot.mjs: `?shot=<view>[,<view>]&ticks=<n>&x=&y=&yaw=&pitch=&buttons=&settle=`,
 * angles in degrees. `eye=x,y,z&at=x,y,z` looks from anywhere; an unknown view keeps the game's own
 * camera. Runs `ticks` ticks with constant controls, one frame each, and draws the last `settle`.
 */
async function shoot(
  setup: GameSetup,
  parts: GameParts,
  engine: Engine,
  sim: Sim,
  params: URLSearchParams,
  controls: Controls,
  advance: (dt: number, ticks: number, alpha: number) => void,
): Promise<void> {
  const n = (key: string, fallback: number): number => Number(params.get(key) ?? fallback);
  const views = (params.get("shot") ?? "").split(",");
  const free = `${params.get("eye")},${params.get("at")}`.split(",").map(Number);
  const mark = (view: string): void => {
    const [, says] = view.split("@");
    if (says) setup.mark?.(sim, says);
  };
  const place = (view: string): void => {
    const pose = setup.views[view.split("@")[0]!];
    advance(0, 0, 1); // back to the game's own camera
    if (free.length === 6 && free.every(Number.isFinite)) {
      engine.camera.position.set(free.slice(0, 3));
      engine.camera.target.set(free.slice(3));
    } else if (pose) {
      engine.camera.position.set(pose.eye);
      engine.camera.target.set(pose.at);
      engine.camera.roll = 0;
    }
    setup.arrived?.(engine);
  };
  controls.x = n("x", 0);
  controls.y = n("y", 0);
  controls.buttons = n("buttons", 0);
  controls.yaw = (n("yaw", 0) * Math.PI) / 180;
  controls.pitch = (n("pitch", 0) * Math.PI) / 180;
  const settle = n("settle", 8);
  await engine.ready();
  const ticks = Math.max(n("ticks", 30), settle);
  sim.setControls(controls);
  mark(views[0]!);
  // Software rendering is slow: draw only the frames that can still influence the last one.
  for (let i = 0; i < ticks; i++) {
    advance(TICK, 1, 1);
    if (i >= ticks - settle) place(views[0]!);
    if (i < ticks - settle) {
      // What the parts write to buffers piles up until something is submitted, and thousands of ticks crash the page.
      if (i % 256 === 255) {
        engine.context.device.queue.submit([]);
        await engine.context.device.queue.onSubmittedWorkDone();
      }
      continue;
    }
    // Only now it is known where the ticks have led.
    if (i === ticks - settle) await parts.settle?.();
    engine.render(TICK);
    await engine.context.device.queue.onSubmittedWorkDone();
  }
  const { dataset } = document.documentElement;
  /** shot.mjs prints the counts. */
  const ready = (): void => {
    const { drawCalls, triangles, culled } = engine.stats;
    dataset["stats"] = `${drawCalls} draws, ${triangles} triangles, ${culled} pieces hidden`;
    dataset["shot"] = "ready";
  };
  ready();
  for (const view of views.slice(1)) {
    // The script asks for the next view by clearing the mark.
    while (dataset["shot"]) await new Promise((done) => setTimeout(done, 50));
    mark(view);
    place(view);
    await parts.settle?.();
    for (let i = 0; i < settle; i++) {
      engine.render(0);
      await engine.context.device.queue.onSubmittedWorkDone();
    }
    ready();
  }
}

/** Needs `<canvas id="view">` and `<div id="fatal" hidden>` in the page. */
export function runGame(setup: GameSetup): void {
  if (isStopped()) return;
  start(setup).catch(fail);
}

export function fail(error: unknown): void {
  console.error(error);
  endStart();
  // What fails after the graphics are gone fails because of that.
  if (document.getElementById("lost")) return;
  const fatal = document.getElementById("fatal");
  if (!fatal) return;
  fatal.textContent = error instanceof Error ? error.message : String(error);
  fatal.hidden = false;
}
