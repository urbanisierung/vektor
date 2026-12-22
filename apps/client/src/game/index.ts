import type { Engine } from "@vektor/engine";
import { PARTS, type Sim, Tel, TELEMETRY_STRIDE } from "@vektor/sim-wasm";
import type { Part } from "../frame";

/**
 * Camera, HUD, audio, menus, and turning telemetry and events into effects.
 * Foundation: chase camera and a speed readout. Owner: ws/game. Entry point and signature stay.
 */
export function createGame(engine: Engine, _sim: Sim, hud: HTMLElement): Part {
  const speed = document.createElement("output");
  speed.style.cssText = "position:absolute;right:2rem;bottom:1.5rem;font-size:2.5rem";
  hud.append(speed);
  let shown = -1;
  const { camera } = engine;
  let placed = false;
  return {
    update({ sim, dt }) {
      const m = sim.transforms.subarray(sim.localSlot * PARTS * 16);
      const follow = placed ? 1 - Math.exp(-6 * dt) : 1;
      placed = true;
      for (let i = 0; i < 3; i++) {
        const at = m[12 + i] ?? 0;
        const back = m[8 + i] ?? 0;
        const up = i === 1 ? 1 : 0;
        const eye = at + back * 6.5 + up * 1.7;
        camera.position[i] = (camera.position[i] ?? 0) + (eye - (camera.position[i] ?? 0)) * follow;
        camera.target[i] = at - back * 3 + up * 0.5;
      }
      const v = sim.telemetry[sim.localSlot * TELEMETRY_STRIDE + Tel.speed] ?? 0;
      const kmh = Math.round(Math.abs(v) * 3.6);
      if (kmh !== shown) speed.value = String((shown = kmh));
    },
  };
}
