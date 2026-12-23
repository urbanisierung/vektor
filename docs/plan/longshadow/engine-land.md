# engine-land: ground and water

`packages/engine/src/outdoor/{terrain,water}*`. The simple versions work; replace them behind the same API.

## L1: terrain (first)

- Levels of detail on the GPU over the height texture: concentric rings or a quadtree with morphing, no cracks, no popping. Near the
  camera exactly the triangles of `Terrain.heights` (feet stand on them); about 100,000 triangles in view at most.
- Culled with frustum and depth pyramid, drawn in prepass, opaque, sun shadows and captures (probes, bounce light), each with its own
  small pipeline. One draw per pass.
- Up to 16 layers blend per pixel by height, not by plain mixing: at most two layers read per pixel where possible. Triplanar only where it is steep.
  A second, larger pattern and colour noise over tens of metres, so that nothing repeats from a hill. Far away the
  colours come from a small baked map.
- Fine relief up close: normals from the height texture plus the material's; stones that stick out by parallax or real bumps under 3 cm.
- Loading: at most 150 ms on the main thread.

## L2: mountains beyond

The valley ends after 1 km. Beyond it mountains and sea go on to the horizon (15 km): coarse, generated, matching at the seam, hazy.

## L3: water

- `still`, `river`, `sea`: waves from few summed waves in the vertex and the normal, flow by uv, depth colour with refraction of what
  lies below, foam at shores and stones, reflections from screen space, then sky; wet shore. Specular of the sun that glitters without flicker.
- `fall`: strands, foam, spray (particles), a pool that boils below.
- `held` 0..1: from running to standing like glass: the waves freeze where they are, frost grows in from the edges. This is the
  core picture of the game: it must be beautiful up close.
- Under water: the camera's picture turns blue-green, light patterns on the ground.

Cost: terrain 0.8 ms in all passes, water 0.5 ms with half the screen covered. End with a cost table.
