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

## Result

D1 to D3 are done: `sun.ts` (cascades, tinted glass), `sky.ts` (sky, clouds, filtered cube), `volume.ts` (bounce light),
`daylight.wgsl` (what every shader may ask), day values in `meter.wgsl` and `grade.wgsl`.

For the game:

- `environment.exposure = 1` and `fogColor` black: the meter knows daylight, and the haze takes its light from the sun,
  the sky and the bounce light. `fogDensity` 0.0015 is a clear day; sunlight under a roof is lifted into shafts.
- `setLightVolume({ min, max })` once, after the static batches are added. It captures them on the first frame and is
  only lit again when the sun or the sky changes. Moving things receive its light but give none back.
- The eye adapts over a second or so. A camera that moves more than 3 m in one frame adapts at once.
- Judge pictures on `high`: `low` has neither occlusion nor haze.

Extra cost over the engine as it was, for the courtyard (48 x 14 x 48 m) at an output of 1440p:

|                               | low       | medium    | high      | ultra     |
| ----------------------------- | --------- | --------- | --------- | --------- |
| shadow maps                   | 2 x 1024² | 3 x 1536² | 3 x 2048² | 3 x 4096² |
| texels redrawn, frame average | 1.6 M     | 5.9 M     | 10.5 M    | 42 M      |
| shadow and glass maps, MB     | 8         | 28        | 50        | 201       |
| sun reads, lit or shaded      | 5         | 6         | 9         | 13        |
| sun reads, penumbra           | 5         | 12        | 19        | 29        |
| bounce light reads            | 16        | 16        | 16        | 16        |
| sky pixel reads               | 7         | 7         | 7         | 7         |
| sky, MB                       | 6         | 19        | 19        | 70        |
| bounce light, MB              | 15        | 42        | 42        | 55        |

Reads are per pixel; surfaces facing away from the sun skip its reads. Haze (`high` and `ultra`) adds about 34 reads per
froxel. Baking the sky and the light volume is work for the first frame only.

On `high` this is estimated at 1.5 to 2.5 ms of the 8.3 ms. It was never measured on a real GPU. If it is too much, the
bounce light reads are the first to cut: at half resolution they cost a quarter.

Not done: the floor mirror (`mirror.wgsl`) shows no sunlight, because no game uses both.
