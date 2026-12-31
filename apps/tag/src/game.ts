import { createDevices, type Engine } from "@vektor/engine";
import {
  buzz,
  createKeysCard,
  createVoiceChip,
  createLook,
  Cue,
  CUE_STRIDE,
  type GameParts,
  type Session,
  type Sim,
  Status,
  wantsLesson,
} from "@vektor/shell";
import { CueKind, Match, Mode, Phase, Runner, RUNNER_STRIDE } from "@vektor/tag-wasm";
import { createAudio } from "./feel/audio";
import { createView } from "./feel/camera";
import { createEffects } from "./feel/effects";
import { createControls, createTouchPad } from "./game/controls";
import { createHud } from "./game/hud";
import { createLesson, keyGroups, type Lesson } from "./game/learn";
import { createMenu } from "./game/menu";
import { loadSettings } from "./game/settings";
import { createCourtyard } from "./look/courtyard";
import { createMaterials } from "./look/materials";
import { createRunners } from "./runners";
import { ui } from "./ui";
import { VIEWS } from "./views";

/** Metres to a victim: how far a hand gets, and how far with a lunge. `TAG` in crates/tag. */
const REACH = 2.1;
const LUNGE_REACH = 2.9;
/** Radians a phone held upright still sees from left to right. */
const MIN_ACROSS = 1.05;

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  createCourtyard(engine, sim.solids, createMaterials(engine));
  const { camera } = engine;
  const runners = createRunners(engine);
  const view = createView();
  const effects = createEffects();
  const settings = loadSettings();
  const params = new URLSearchParams(location.search);
  const canvas = document.getElementById("view")!;
  const root = document.getElementById("hud")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const options = { fov: 1, bob: true };
  /** Stills from outside show the local runner too. */
  const outside =
    still && (params.has("eye") || VIEWS[params.get("shot")!.split(",")[0]!] !== undefined);

  const audio = still ? null : createAudio(settings.volume);
  const look = createLook(canvas);
  const match = (bots: number, skill: number, mode: number, seed: number): void => {
    sim.solo(bots, skill, mode, seed);
    seat = -1;
  };
  const solo = (): void =>
    match(settings.bots, settings.skill, settings.mode, (Math.random() * 2 ** 32) >>> 0);
  let seat = -1;
  let phase = -1;
  // Before all that listens for Escape, too.
  const card = still
    ? null
    : createKeysCard(root, {
        groups: () => keyGroups(settings.bindings),
        changed: (open) => menu!.hold(open),
        learn: () => menu!.learn(),
      });
  let lesson: Lesson | null = null;
  const teach = (on: boolean): void => {
    lesson?.destroy();
    lesson = on
      ? createLesson(root, sim, look, devices, settings.bindings, {
          match: (bots, seed) => match(bots, 0, Mode.hotPotato, seed),
          play: () => menu!.play(),
          leave: () => menu!.title(),
        })
      : null;
  };
  const touch = createTouchPad(root, () => menu?.pause());
  const devices = createDevices();
  const controls = createControls(settings, look, devices, touch);
  const menu = still
    ? null
    : createMenu(
        root,
        settings,
        session,
        look,
        touch,
        {
          volume: (v) => audio!.setVolume(v),
          solo,
          lesson: teach,
          keys: () => card!.show(true),
        },
        params.has("offline"),
      );
  if (session.party && session.voice)
    createVoiceChip(root, session.party, session.voice, { nobody: "Runner", key: "KeyM" });
  const hud = params.get("hud") === "0" ? null : createHud(root, sim, session);
  if (!still) solo();
  if (wantsLesson() && !session.party?.code) menu?.learn();

  return {
    controls: (out) => controls.read(out, 0),
    update({ dt, time, cues }) {
      menu?.poll(controls.poll(dt), dt);
      const { floats, words } = sim;
      const own = sim.seat * RUNNER_STRIDE;
      const lobby = words[Match.phase]! < Phase.playing;
      if (seat !== sim.seat || (phase !== words[Match.phase] && lobby)) {
        // A new place: look at the middle. The runner's own yaw is still on its way there.
        look.yaw = Math.atan2(floats[own + Runner.pos]!, floats[own + Runner.pos + 2]!);
        look.pitch = 0;
        view.reset();
      }
      seat = sim.seat;
      if (words[Match.phase] === Phase.results && phase !== Phase.results) buzz(120);
      phase = words[Match.phase]!;
      const title = !still && !ui.playing;
      const tall = canvas.clientHeight / Math.max(1, canvas.clientWidth);
      const least = 2 * Math.atan(Math.tan(MIN_ACROSS / 2) * tall);
      options.fov = Math.min(1.9, Math.max((settings.fov * Math.PI) / 180, least));
      options.bob = settings.headBob && !motion.matches;
      for (let i = 0; i < cues; i++) {
        const at = i * CUE_STRIDE;
        if (sim.cues[at + Cue.kind] === CueKind.land && sim.cues[at + Cue.seat] === seat)
          view.land(sim.cues[at + Cue.strength]!);
        // A tag either way, or burned.
        const kind = sim.cues[at + Cue.kind];
        const mine = sim.cues[at + Cue.seat] === seat;
        if (kind === CueKind.tag && (mine || Math.round(sim.cues[at + Cue.strength]!) === seat))
          buzz(40);
        else if (kind === CueKind.caught && mine) buzz([60, 40, 60]);
      }
      if (title) {
        // Behind the menu the camera drifts along the sunny side.
        const a = motion.matches ? 0 : Math.sin(time * 0.05);
        camera.position[0] = -13 + 3 * a;
        camera.position[1] = 5.2;
        camera.position[2] = 14.5;
        camera.target[0] = -4 + 2 * a;
        camera.target[1] = 4.6;
        camera.target[2] = -4;
        camera.roll = 0;
        camera.fov = 1;
      } else {
        const yaw = still ? floats[own + Runner.yaw]! : look.yaw;
        const pitch = still ? floats[own + Runner.pitch]! : look.pitch;
        view.update(camera, floats, own, yaw, pitch, dt, options);
      }
      runners.update(floats, words[Match.hunters]!, seat, camera, dt, time, title || outside);
      const held = session.paused && !(sim.status & Status.online);
      effects.update(engine.effects, sim, cues, held ? 0 : dt);
      const quiet = title || held;
      audio?.update(sim, camera, cues, runners.strikes, dt, quiet);
      hud?.update(camera, cues, dt, floats[own + Runner.lunge] === 1 ? LUNGE_REACH : REACH);
      if (lesson) {
        lesson.hide(ui.menuOpen);
        if (!ui.menuOpen) lesson.update(dt, camera);
      }
    },
  };
}
