import { createDevices, type Engine } from "@vektor/engine";
import { buzz, type Coach, createKeysCard } from "@vektor/shell";
import {
  Button,
  Ev,
  EVENT_STRIDE,
  EventKind,
  Match,
  PARTS,
  Phase,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import type { Part } from "../frame";
import { createAudio } from "./audio";
import { createChaseCamera } from "./camera";
import { held, Pad } from "./controls";
import { createDrift } from "./drift";
import { createEffects } from "./effects";
import { createHaptics } from "./haptics";
import { createHud } from "./hud";
import { createLesson, keyGroups } from "./learn";
import { createMenu } from "./menu";
import { loadSettings } from "./settings";
import { createTouchControls, touch } from "./touch";
import { ui } from "./ui";

/** A jump this far in one frame is a reset, not driving. */
const TELEPORT = 8;

/** Camera, HUD, audio, menus, and turning telemetry and events into effects. Owner: ws/game. */
export function createGame(engine: Engine, sim: Sim, hud: HTMLElement): Part {
  const settings = loadSettings();
  ui.bindings = settings.bindings;
  ui.name = settings.name;
  const devices = createDevices();
  const camera = createChaseCamera();
  const effects = createEffects();
  const audio = createAudio(settings.volume);
  const overlay = createHud(
    hud,
    () => sim.localSlot,
    () => settings.name,
  );
  // Stills have no menu.
  const params = new URLSearchParams(location.search);
  const still = params.has("shot");
  // Before the menu, which listens for Escape, too.
  let before = false;
  const card = still
    ? null
    : createKeysCard(hud, {
        groups: () => keyGroups(ui.bindings),
        changed(open) {
          if (open) before = ui.menuOpen;
          ui.menuOpen = open || before;
        },
        learn: () => menu!.learn(),
      });
  let coach: Coach | null = null;
  const menu = still
    ? null
    : createMenu(
        hud,
        settings,
        (volume) => audio.setVolume(volume),
        params.has("offline"),
        (on) => {
          coach?.destroy();
          coach = on
            ? createLesson(hud, sim, devices, {
                play: () => menu!.play(),
                leave: () => menu!.title(),
              })
            : null;
        },
      );
  const fingers = menu && createTouchControls(hud, menu.pause);
  const drift = createDrift();
  const haptics = createHaptics(buzz);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const options = { lookBack: false, reducedMotion: motion.matches, events: 0 };
  motion.addEventListener("change", () => (options.reducedMotion = motion.matches));
  let lastX = 0;
  let lastZ = 0;

  return {
    update({ dt, events }) {
      const pad = devices.gamepad();
      if (!card?.open) menu?.poll(pad, dt);
      fingers?.sync(pad);
      const driving = !ui.menuOpen;
      const { keys } = devices;

      options.events = events;
      options.lookBack =
        driving &&
        (touch.lookBack ||
          held(keys, ui.bindings.lookBack) ||
          pad?.buttons[Pad.rs]?.pressed === true);
      camera.update(engine.camera, sim, dt, options);

      const own = sim.localSlot;
      const offline = !sim.match[Match.online];
      const inMatch = !offline || sim.opponents > 0;
      // A held sim leaves the car mid-slide: nothing may score then.
      if ((!offline || driving) && (!inMatch || sim.match[Match.phase] === Phase.lobby)) {
        const t = own * TELEMETRY_STRIDE;
        const angle = sim.telemetry[t + Tel.drift]!;
        const x = sim.transforms[own * PARTS * 16 + 12]!;
        const z = sim.transforms[own * PARTS * 16 + 14]!;
        if (Math.hypot(x - lastX, z - lastZ) > TELEPORT) drift.drop();
        lastX = x;
        lastZ = z;
        let crashed = false;
        for (let i = 0; i < events; i++) {
          const at = i * EVENT_STRIDE;
          if (sim.events[at + Ev.car] === own && sim.events[at + Ev.kind] === EventKind.crash) {
            crashed = true;
          }
        }
        // Telemetry has forward speed only; over the ground it is faster by the slide.
        const speed = Math.abs(sim.telemetry[t + Tel.speed]!) / Math.max(0.1, Math.cos(angle));
        const grounded = sim.telemetry[t + Tel.grounded]!;
        drift.update(dt, grounded ? angle : 0, speed, crashed);
      } else if (inMatch && sim.match[Match.phase] !== Phase.lobby) drift.reset();

      haptics.update(
        dt,
        sim.events,
        events,
        own,
        inMatch ? sim.match[Match.phase]! : Phase.lobby,
        inMatch ? sim.match[Match.marked]! : 0,
      );
      effects.update(engine.effects, sim, dt, events, engine.environment.wetness);
      audio.horn(
        driving &&
          ((touch.buttons & Button.horn) !== 0 ||
            held(keys, ui.bindings.horn) ||
            pad?.buttons[Pad.ls]?.pressed === true),
      );
      audio.update(sim, engine.camera, dt, events, engine.environment.rain, offline && ui.menuOpen);
      overlay.update(sim, engine.camera, dt, drift);
      if (coach) {
        coach.element.hidden = ui.menuOpen;
        if (!ui.menuOpen) coach.update(dt);
      }
    },
  };
}
