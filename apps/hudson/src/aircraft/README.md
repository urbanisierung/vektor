# Aircraft: how this folder works

Kite (light aircraft), Heron (seaplane), Wasp (helicopter): own designs, no maker's model. The brief is `docs/plan/hudson/aircraft.md`.

| File                             | What it does                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `index.ts`                       | puts it together; `Making` is what a machine is made with                                            |
| `craft.ts`                       | `Craft`: all that models and cameras know of the flight; the only reader of the sim                  |
| `camera/`                        | the views; `craft.view.inside` and `.eye` tell the rig that one sits in the cockpit                  |
| `rig.ts`                         | joints, their matrices, batches (`always`, `inside`, `outside`), panes                               |
| `shape.ts`                       | `Skin.patch`: a surface sampled into a mesh, cut along smooth lines by `Cut` functions; `airfoil`    |
| `surfaces.*`                     | texture layers of the outside, painted in WGSL (`packages/engine/src/surfaces.wgsl` has the helpers) |
| `cockpit/`                       | shared by all cockpits: `surfaces.*`, instruments                                                    |
| `kite/shape.ts`                  | the Kite's lines and windows, for outside and cabin alike                                            |
| `kite/index.ts`, `kite/cabin.ts` | its outside; its inside                                                                              |
| `heron/`, `wasp/`                | the same for the two others: `shape.ts`, `outside.ts` or `index.ts`, `cabin*.ts`                     |
| `effects/`                       | wake, spray, mist, dust, tyre smoke                                                                  |

- Axes of the aircraft: x right, y up, z back; metres; 0 at the centre of gravity. The sim's wheels, tips and tail fix the sizes.
- Meshes are made once while loading. `update` runs every frame and must not allocate.
- Materials: `SURFACES["name"]` for `layer`, `roughness: 1` then takes the texture's own, `baseColor` is multiplied. With `tiling` 0 the mesh's UV counts in
  repeats (`Skin.patch`'s default UV is metres: divide by the layer's size), with `tiling` 1/size it is triplanar. `clearcoat` for paint. `lit`
  for screens and dials lit from behind: the material's `emissive` is fixed, so make a day and a night one and show one of them.
  Indoors the sky still lights everything: only a texture's `occ` (0.2 to 0.4) keeps it dark.
- Glass is `rig.pane({ kind: "glass" })`, spinning blades `kind: "blades"`; see `PaneDesc` and `PaneLook` in `packages/engine/src/api.ts`. At most 16 in the whole game.
- Lamps: push into `engine.lights` with `addLight`-like writes every frame; `game.ts` empties the list before `aircraft.update`. Indoors small ranges, `castsShadow` for one at most.
- `Mesher` (`packages/engine/src/meshes.ts`): boxes, pipes, prisms, lathes, with `Skin.add`. `glyphs(text, size)` in the shell gives letters as polygons.

Stills, 40 seconds without the city: build, then in `apps/hudson`

```bash
pnpm shot /tmp/a.png "shot=own&hangar&ticks=4&settle=4&tier=high&cam=-5,1.2,-5&look=0,0,0.6" 960x540
```

`cam` and `look` are in the aircraft's axes, `fov=` in degrees, `inside=1` makes it the cockpit. `x=` roll and `y=` pitch -1..1, `yaw=` rudder and `pitch=`
throttle up to 90, `buttons=2` flaps (with `ticks=150`), `hour=`, `sky=rain` and the rest of `weather.ts`, `sun=` degrees up, `from=` its bearing.
One still at a time per session: they use every core. `tier=low` is quicker, `tier=high` is what counts.

## Cockpits

`cockpit/` is the kit. A cockpit lays out its panel in a `frame`, lists its dials (`DIALS.airspeed([a, b], radius)`, ...),
cuts holes of `radius + HOLE` into its panel face, and calls `createInstruments({ build, rig, materials }, frame, dials)`;
`createCompass` and `createMap` (moving map, `World.cover`) stand alone. `createBuild(rig)` collects meshes by material and
joint; `panel.ts` has knobs, switches, screws, engraved letters. `materials` is an `InstrumentMaterials`, see
`kite/cabin-materials.ts`. The sheet of faces is full (12 dials and the compass strip): another face takes a second layer.
