import type { Effects, EngineContext, Feature } from "../api";

/** GPU particles, rain and skid marks. Foundation: no-op. Owner: ws/fx. */
export function createParticles(_ctx: EngineContext): { effects: Effects; feature: Feature } {
  return {
    effects: { emit() {}, skid() {} },
    feature: { name: "particles", passes: {} },
  };
}
