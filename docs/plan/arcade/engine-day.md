# engine-day: sun, sky, daylight

Works in `packages/engine`, on what Parkour Tag needs. The engine so far only knows night: clustered
lamps, a spot shadow atlas, probes, volumetric fog, reflections, TAA, bloom, an exposure meter tuned to the
dark garage. API: `environment.sun`, `environment.sky` in `api.ts`, both off by default. With both off,
Deck 9 must cost and look exactly the same (compare stills before and after, pixel by pixel).

## D1: sun with shadows (first, tag-game waits for it)

Three cascades, 2048² each on `high` (1024² and two cascades on `low`), fitted to the view and snapped to
texels so that edges do not crawl; the far one is redrawn every other frame at most. Casters through the
existing cull lists. Percentage-closer soft shadows with contact hardening on `high`; blend between
cascades. Normal offset bias, no leaks at the base of walls, no gaps. Specular of a sun disk of real
size. Glass throws a light tint, not a black shadow. The sun also lights fog, particles and glass
(`common.wgsl` helpers, so that every feature gets it).

## D2: sky and bounce light

Procedural sky after the sun's direction (analytic scattering, soft clouds), a disk, drawn where depth is
zero, with correct TAA velocity. Filtered cube and irradiance from it for diffuse and specular ambient
light, instead of `ambient`. Probes capture sky and sunlit surfaces, so alcoves receive warm bounce light
from a bright floor: this is what makes the shade look real. More than one bounce by capturing twice.

## D3: daylight picture

Exposure meter for bright scenes without changing the garage, a filmic curve that keeps sunlit concrete from
washing out, eye adaptation between alcove and plaza, light shafts where the sun enters fog, occlusion
tuned for daylight, glass with Fresnel reflection of the sky. Cost table: draws, texels, reads per pixel
for each tier; estimate against 8.3 ms.

engine-night works in the same package at the same time: you own `shadows*.ts` additions for the sun, a new
`sun.ts`, `sky.ts`, `meter.wgsl`, and fields added to `Globals` for them; keep edits to `scene.ts`,
`opaque.wgsl` and `common.wgsl` small, merge often. Test scene: `apps/tag`, stills `plaza` and `above`.
