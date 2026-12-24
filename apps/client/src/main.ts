import { createDevices, createEngine, type Quality, type Tier } from "@vektor/engine";
import { createResolution, displayInterval, type Overlay, readyPhone } from "@vektor/shell";
import { loadSim, Match, TICK_HZ } from "@vektor/sim-wasm";
import wasmUrl from "@vektor/sim-wasm/sim.wasm?url";
import { createContent } from "./content";
import type { GameFrame } from "./frame";
import { createGame } from "./game";
import { readControls } from "./game/controls";
import { loadSettings } from "./game/settings";
import { ui } from "./game/ui";
import { createOnline } from "./online";
import { shoot, shotFrom } from "./shot";

const TICK = 1 / TICK_HZ;
/** Longer gaps (a hidden tab) are dropped instead of simulated. */
const MAX_FRAME = 0.1;

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`#${id} is missing`);
  return found;
}

/** `?tier=high&scale=0.7&off=ao,reflections,volumetrics,taa` */
function qualityFrom(params: URLSearchParams): Partial<Quality> {
  const quality: Partial<Quality> = {};
  const tier = (params.get("tier") as Tier | null) ?? loadSettings().tier;
  if (tier) quality.tier = tier;
  const scale = Number(params.get("scale"));
  if (scale > 0) quality.renderScale = scale;
  for (const name of params.get("off")?.split(",") ?? []) {
    if (name === "ao" || name === "reflections" || name === "volumetrics" || name === "taa")
      quality[name] = false;
  }
  return quality;
}

async function start(): Promise<void> {
  const canvas = element("view", HTMLCanvasElement);
  const params = new URLSearchParams(location.search);
  const [engine, sim] = await Promise.all([
    createEngine({ canvas, quality: qualityFrom(params) }),
    loadSim(fetch(wasmUrl)),
  ]);
  const parts = [
    await createContent(engine, sim),
    createGame(engine, sim, element("hud", HTMLElement)),
  ];
  const frame: GameFrame = { engine, sim, dt: 0, time: 0, events: 0 };

  const fit = (): void => {
    const scale = Math.min(devicePixelRatio, 2);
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
  readyPhone();
  const solo = params.has("offline");
  const online = solo ? null : createOnline(sim, params.get("server") || "/ws");
  const devices = createDevices();
  const scaling =
    params.has("scale") || params.has("fixed")
      ? undefined
      : createResolution(
          engine.context.quality.renderScale,
          engine.setRenderScale,
          await displayInterval(),
        );
  if (params.has("stats")) {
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
  /** The solo match that is running, as asked of the sim. */
  const running = { round: 0, opponents: -1, skill: -1, mode: -1 };
  const loop = (now: number): void => {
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
      sim.setOpponents(opponents, skill);
      ui.restarts++;
    }
    // Offline, a menu pauses the world.
    if (sim.match[Match.online] || !ui.menuOpen || online?.joining) owed += dt * sim.timeScale;
    const ticks = Math.floor(owed / TICK);
    owed -= ticks * TICK;
    sim.setInput(readControls(devices));
    advance(dt, ticks, owed / TICK);
    if (online) {
      online.pump();
      ui.notice = online.notice;
    }
    engine.render(dt);
    scaling?.update(dt, engine.stats.gpu);
    const { renderScale } = engine.context.quality;
    overlay?.frame(now, performance.now() - begin, engine.stats, renderScale);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

start().catch((error: unknown) => {
  console.error(error);
  const fatal = element("fatal", HTMLElement);
  fatal.textContent = error instanceof Error ? error.message : String(error);
  fatal.hidden = false;
});
