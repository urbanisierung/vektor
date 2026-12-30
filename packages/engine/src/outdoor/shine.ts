import brdfShader from "../renderer/brdf.wgsl?raw";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";

/** The scene's shading with `shine` for things that hide themselves: of a lamp in one leaf the others hide the most. */
export function litWithShine(): string {
  const energy = "return 1.0 + f0 * (1.0 / clamp(terms.x + terms.y, 0.05, 1.0) - 1.0);";
  if (!brdfShader.includes(energy)) throw new Error("brdf.wgsl: compensation has changed");
  return (
    brdfShader.replace(
      energy,
      "return shine * (1.0 + f0 * (1.0 / clamp(terms.x + terms.y, 0.05, 1.0) - 1.0));",
    ) +
    probeLookup +
    mirrorLookup +
    opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "")
  );
}
