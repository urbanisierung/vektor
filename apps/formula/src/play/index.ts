/** Hands, cameras and a plain display: enough to drive. Menus, sound and the broadcast look come from their own sessions. */
import { createDevices } from "@vektor/engine";
import {
  Button,
  Car,
  CAR_STRIDE,
  Flag,
  gearOf,
  lapOf,
  Own,
  OWN_AT,
  Phase,
  placeOf,
  Word,
} from "@vektor/formula-wasm";
import { chaseCamera, cockpitCamera, createHands, type Followed, planOf } from "@vektor/racing";
import type { Controls } from "@vektor/shell";
import type { Part, Stage } from "../part";
import { clock } from "./clock";
import "./play.css";

export interface Play extends Part {
  controls(out: Controls): void;
}

export function createPlay(stage: Stage): Play {
  const { engine, sim, desk, view, road, session, still } = stage;
  const cameras = {
    chase: chaseCamera({ back: 5.4, up: 1.75, fov: 50, fovFast: 66, fast: 90 }),
    cockpit: cockpitCamera({ eye: [0, 0.42, 0.05], fov: 62 }),
  };
  const car: Followed = {
    pos: new Float32Array(3),
    rot: new Float32Array(4),
    vel: new Float32Array(3),
    steer: 0,
  };
  const hands = createHands();
  const devices = createDevices();
  const key = (...codes: string[]): number =>
    codes.some((code) => devices.keys.has(code)) ? 1 : 0;

  const root = document.getElementById("hud")!;
  const box = document.createElement("div");
  box.className = "drive";
  box.innerHTML = `<div class="lights">${"<i></i>".repeat(5)}</div>
<div class="corner"><b data-place></b><span data-laps></span><output data-lap></output><span data-last></span><span data-best></span><em data-note></em></div>
<div class="speed"><b data-speed></b><span>km/h</span><b data-gear></b><meter data-store min="0" max="1"></meter><span data-wings></span></div>
<svg viewBox="0 0 200 200"><path/><g></g></svg>`;
  if (!still || stage.params.has("hud")) root.append(box);
  const put = (name: string): ((text: string) => void) => {
    const node = box.querySelector(`[data-${name}]`)!;
    let shown = "";
    return (text) => {
      if (text !== shown) node.textContent = shown = text;
    };
  };
  const shows = {
    place: put("place"),
    laps: put("laps"),
    lap: put("lap"),
    last: put("last"),
    best: put("best"),
    note: put("note"),
    speed: put("speed"),
    gear: put("gear"),
    wings: put("wings"),
  };
  const lights = [...box.querySelectorAll("i")];
  const store = box.querySelector("meter")!;
  const plan = planOf(road.nodes, true, 200, 12);
  box.querySelector("path")!.setAttribute("d", plan.path);
  const dots = Array.from({ length: 20 }, () => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", "3.4");
    return dot;
  });
  box.querySelector("g")!.append(...dots.toReversed());
  const at: [number, number] = [0, 0];

  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.code === "KeyC") view.camera = view.camera === "chase" ? "cockpit" : "chase";
    if (e.code === "KeyR") desk.recover();
    if (e.code === "KeyP" || e.code === "Escape") session.paused = !session.paused;
    if (e.code === "KeyT") desk.trial();
    if (e.code === "Enter") desk.race(3, 9, 19, 0.6);
  });

  let beat = 0;
  return {
    controls(out) {
      const pad = devices.gamepad();
      const steer = key("ArrowRight", "KeyD") - key("ArrowLeft", "KeyA");
      const pedal = key("ArrowUp", "KeyW") - key("ArrowDown", "KeyS");
      const speed = sim.floats[view.car * CAR_STRIDE + Car.speed]!;
      const stick = pad?.axes[0] ?? 0;
      const pull = (pad?.buttons[7]?.value ?? 0) - (pad?.buttons[6]?.value ?? 0);
      const keys = !!(steer || pedal) || (Math.abs(stick) < 0.06 && Math.abs(pull) < 0.03);
      hands.update(keys ? steer : stick, keys ? pedal : pull, keys, speed, 1 / 60);
      out.x = hands.steer;
      out.y = hands.pedal;
      const on = (i: number): number => (pad?.buttons[i]?.pressed ? 1 : 0);
      out.buttons =
        (key("Space") || on(0)) * Button.push +
        (key("ShiftLeft") || on(3)) * Button.wings +
        (key("KeyE") || on(5)) * Button.up +
        (key("KeyQ") || on(4)) * Button.down;
      view.back = key("KeyB") > 0 || on(1) > 0;
    },
    update(dt) {
      const { floats, words } = sim;
      view.car = words[Word.own]!;
      const o = view.car * CAR_STRIDE;
      for (let k = 0; k < 3; k++) {
        car.pos[k] = floats[o + Car.pos + k]!;
        car.vel[k] = floats[o + Car.vel + k]!;
      }
      for (let k = 0; k < 4; k++) car.rot[k] = floats[o + Car.rot + k]!;
      car.steer = floats[OWN_AT + Own.steer]!;
      cameras[view.camera === "cockpit" ? "cockpit" : "chase"].update(
        engine.camera,
        car,
        dt,
        view.back,
        view.calm,
      );

      // The display changes ten times a second, the clock with every frame.
      const phase = words[Word.phase]!;
      shows.lap(clock(floats[OWN_AT + Own.lap]!));
      beat += dt;
      if (beat < 0.1 && !still) return;
      beat = 0;
      const word = words[Word.cars + view.car]!;
      const own = OWN_AT;
      shows.speed(String(Math.max(0, Math.round(floats[o + Car.speed]! * 3.6))));
      const gear = gearOf(word);
      shows.gear(gear < 0 ? "R" : String(gear));
      store.value = floats[o + Car.store]!;
      shows.wings(floats[o + Car.wings]! > 0.5 ? "Wings open" : "");
      const racing = phase !== Phase.trial;
      shows.place(racing ? `P${placeOf(word) + 1}` : "Time trial");
      const laps = words[Word.laps]!;
      shows.laps(racing ? `Lap ${Math.min(Math.max(1, lapOf(word)), laps)} of ${laps}` : "");
      shows.last(`Last ${clock(floats[own + Own.last]!)}`);
      shows.best(`Best ${clock(floats[own + Own.best]!)}`);
      const flags = words[Word.flags]!;
      shows.note(
        phase === Phase.finished
          ? `Finished in place ${placeOf(word) + 1}. Enter: again`
          : flags & Flag.wrong
            ? "Wrong way"
            : flags & Flag.cut
              ? "Track limits: this lap does not count"
              : "",
      );
      const lit = words[Word.lights]!;
      lights.forEach((light, i) => light.classList.toggle("on", i < lit));
      lights[0]!.parentElement!.hidden = phase !== Phase.lights;
      const count = words[Word.count]!;
      dots.forEach((dot, i) => {
        dot.style.display = i < count ? "" : "none";
        if (i >= count) return;
        plan.place(floats[i * CAR_STRIDE]!, floats[i * CAR_STRIDE + 2]!, at);
        dot.setAttribute("cx", at[0].toFixed(1));
        dot.setAttribute("cy", at[1].toFixed(1));
        dot.classList.toggle("own", i === view.car);
      });
    },
  };
}
