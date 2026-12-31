import { createDevices, createEngine } from "@vektor/engine";
import {
  beginStart,
  createFrameCap,
  endStart,
  fail,
  followEngine,
  abilityFor,
  firstScale,
  graphicsInfo,
  guard,
  isStopped,
  stopButton,
  createParty,
  createResolution,
  displayInterval,
  hideMenu,
  isPhone,
  lostBefore,
  mostScale,
  onGpuLost,
  pixelRatio,
  type Overlay,
  qualityFrom,
  sizeCanvas,
  readyPhone,
  sayLess,
  socketAddress,
  whenReady,
} from "@vektor/shell";
import { loadSim, Match, TICK_HZ } from "@vektor/sim-wasm";
import wasmUrl from "@vektor/sim-wasm/sim.wasm?url";
import { createContent } from "./content";
import type { GameFrame } from "./frame";
import { createGame } from "./game";
import { readControls } from "./game/controls";
import { keepMatch } from "./game/resume";
import { loadSettings } from "./game/settings";
import { ui } from "./game/ui";
import { createOnline } from "./online";
import { shoot, shotFrom, VIEWS } from "./shot";

const TICK = 1 / TICK_HZ;
/** Longer gaps (a hidden tab) are dropped instead of simulated. */
const MAX_FRAME = 0.1;
/** Milliseconds of a frame on the reference card: `docs/plan/ability.md`. */
const COST = 55;

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`#${id} is missing`);
  return found;
}

async function start(): Promise<void> {
  const canvas = element("view", HTMLCanvasElement);
  const params = new URLSearchParams(location.search);
  const bench = params.has("bench");
  if (bench && typeof GPUDevice !== "undefined")
    (await import("@vektor/shell/memory")).countMemory();
  const still = params.has("shot");
  if (still) endStart();
  else beginStart(() => keepMatch(ui.playing));
  const ability = await abilityFor(params, canvas, COST);
  const quality = qualityFrom(params, { tier: () => loadSettings().tier }, ability);
  sizeCanvas(canvas);
  const [engine, sim] = await Promise.all([
    createEngine({
      canvas,
      quality,
      parts: [],
      onLost: onGpuLost(() => keepMatch(ui.playing)),
      still,
    }),
    loadSim(fetch(wasmUrl)),
  ]);
  const most = mostScale(engine.context.quality);
  const from = firstScale(quality, ability);
  if (from !== undefined) engine.setRenderScale(from);
  let loading = true;
  if (!still) {
    followEngine(engine);
    guard(engine, () => loading);
  }
  if (!still && !params.has("offline")) ui.party = createParty(sim);
  const parts = [
    await createContent(engine, sim),
    createGame(engine, sim, element("hud", HTMLElement)),
  ];
  const frame: GameFrame = { engine, sim, dt: 0, time: 0, events: 0 };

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
    frame.events = sim.takeEvents();
    frame.dt = dt;
    frame.time += dt;
    for (const part of parts) part.update(frame);
  };

  const shot = shotFrom(params);
  if (shot) {
    // `mode=m&opponents=n&skill=s` puts a match against AI cars into a still.
    sim.setMode(Number(params.get("mode") ?? 0));
    if (params.has("opponents")) {
      sim.setOpponents(Number(params.get("opponents")), Number(params.get("skill") ?? 1), 1);
    }
    return shoot(shot, engine, sim, advance);
  }

  addEventListener("resize", fit);
  // The flight stands at these views; the close-ups of the own car say little about speed.
  const tour = bench
    ? (await import("@vektor/shell/bench")).createTour(engine, document.title, {
        hall: pose(VIEWS["hall"]!),
        ramp: pose(VIEWS["ramp"]!),
        roof: pose(VIEWS["roof"]!),
      })
    : undefined;
  if (tour) hideMenu();
  const phone = isPhone();
  readyPhone();
  if (lostBefore()) sayLess();
  const solo = params.has("offline");
  const online = solo ? null : createOnline(sim, socketAddress(params, "/ws"));
  const devices = createDevices();
  const scaling =
    tour || params.has("scale") || params.has("fixed")
      ? undefined
      : createResolution(
          most,
          engine.setRenderScale,
          Math.max(await displayInterval(), phone ? 1 / 60 : 0),
          phone,
          engine.context.quality.renderScale,
        );
  await whenReady(engine, tour ? undefined : () => advance(0, 0, 1));
  loading = false;
  overlay = tour?.overlay;
  if (!tour && params.has("stats")) {
    const shown = (overlay = (await import("@vektor/shell/stats")).showStats());
    const receive = sim.receive.bind(sim);
    sim.receive = (packet) => {
      const before = performance.now();
      receive(packet);
      shown.packet(performance.now() - before);
    };
  }
  let last = performance.now();
  let owed = 0;
  const draws = createFrameCap(phone, last);
  /** The solo match that is running, as asked of the sim. */
  const running = { round: 0, opponents: -1, skill: -1, mode: -1 };
  const stop = stopButton(() => graphicsInfo(engine, canvas, ability));
  const loop = (now: number): void => {
    if (engine.busy || !draws(now)) return void requestAnimationFrame(loop);
    const begin = overlay ? performance.now() : 0;
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const { round, opponents, skill } = ui.solo;
    if (
      solo &&
      !ui.menuOpen &&
      (round !== running.round ||
        opponents !== running.opponents ||
        skill !== running.skill ||
        ui.mode !== running.mode)
    ) {
      running.round = round;
      running.opponents = opponents;
      running.skill = skill;
      running.mode = ui.mode;
      sim.setMode(ui.mode);
      sim.setOpponents(opponents, skill, ui.solo.seed);
      ui.restarts++;
    }
    // Offline, a menu pauses the world.
    if (sim.match[Match.online] || !ui.menuOpen || tour || online?.joining)
      owed += dt * sim.timeScale;
    const ticks = Math.floor(owed / TICK);
    owed -= ticks * TICK;
    sim.setInput(readControls(devices));
    advance(dt, ticks, owed / TICK);
    if (online) {
      online.pump();
      ui.notice = online.notice;
    }
    tour?.fly();
    engine.render(dt);
    stop.show(ui.menuOpen);
    scaling?.update(dt, engine.stats.gpu, engine.stats.gpuSpan);
    const { renderScale } = engine.context.quality;
    overlay?.frame(now, performance.now() - begin, engine.stats, renderScale);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** A view of the stills as the speed test takes it. */
function pose(view: readonly number[]) {
  const [x = 0, y = 0, z = 0, i = 0, j = 0, k = 0] = view;
  return { eye: [x, y, z] as const, at: [i, j, k] as const };
}

if (!isStopped()) start().catch(fail);
