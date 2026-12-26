/** The one array of surface textures: ground, leaves and bark. */
import { type Engine, isLean } from "@vektor/engine";
import { GROUND, PLANTS } from "@vektor/plants";
import { paintSurfaces } from "@vektor/shell";

const SETS = [GROUND, PLANTS];
const NAMES = SETS.flatMap(({ layers }) => Object.keys(layers));

/** For `Material.layer`. */
export function layer(name: string): number {
  const at = NAMES.indexOf(name);
  if (at < 0) throw new Error(`no surface ${name}`);
  return at;
}

/** Two layers to a module: more compile together, but one after another. */
const jobs = (): { wgsl: string; sizes: number[]; data?: Float32Array<ArrayBuffer> }[] =>
  SETS.flatMap(({ layers, wgsl, data }) => {
    const all = Object.entries(layers);
    return Array.from({ length: Math.ceil(all.length / 2) }, (_, i) => {
      const pair = all.slice(i * 2, i * 2 + 2);
      return {
        wgsl: `${wgsl}
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  ${pair.map(([name], k) => `if layer == ${k}u { return paint_${name}(uv, px); }`).join("\n  ")}
  return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0);
}`,
        sizes: pair.map(([, size]) => size),
        ...(data && pair.some(([name]) => data.layers.includes(name)) && { data: data.make() }),
      };
    });
  });

export async function loadSurfaces(engine: Engine, texels?: number): Promise<void> {
  const size = texels ?? (isLean(engine.context.quality.tier) ? 256 : 512);
  engine.setMaterialTextures(await paintSurfaces(engine.context.device, jobs(), size));
}
