import { type Light, LIGHT_FLOATS, LightKind, type Lights, MAX_LIGHTS } from "./api";

export function createLights(): Lights {
  return { data: new Float32Array(MAX_LIGHTS * LIGHT_FLOATS), count: 0 };
}

/** Writes `light` at `index` in the layout of `Light` in common.wgsl. */
export function setLight(lights: Lights, index: number, light: Light): void {
  if (index >= MAX_LIGHTS) throw new RangeError(`light ${index} is over MAX_LIGHTS`);
  const outer = light.outer ?? Math.PI / 4;
  lights.data.set(
    [
      ...light.position,
      light.range,
      ...light.color,
      light.kind,
      ...light.direction,
      light.kind === LightKind.tube ? (light.halfLength ?? 0.6) : Math.cos(outer),
      Math.cos(light.inner ?? outer * 0.6),
      light.castsShadow ? 1 : 0,
      0,
      light.noAir ? 1 : 0,
    ],
    index * LIGHT_FLOATS,
  );
  lights.count = Math.max(lights.count, index + 1);
}

/** Appends and returns the index. */
export function addLight(lights: Lights, light: Light): number {
  const index = lights.count;
  setLight(lights, index, light);
  return index;
}
