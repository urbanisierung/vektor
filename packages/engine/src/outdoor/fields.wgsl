// What people do to a field: `Terrain.fields`. After land.wgsl and terrain_shade.wgsl's helpers. How far apart two
// rows lie decides from where on they are only a tone.
struct Worked {
  tone: vec3f,
  tilt: vec3f,
}
// `v`: towards the eye. `footprint`: metres on the ground that a pixel covers.
fn worked(cover: u32, p: vec2f, v: vec3f, footprint: f32) -> Worked {
  var out = Worked(vec3f(1.0), vec3f(0.0));
  if cover < 16u {
    return out;
  }
  let own = land.fields[(cover - 16u) * 2u + 1u];
  let width = own.z;
  let strength = fract(own.w);
  let seen = strength * (1.0 - smoothstep(0.22 * width, 0.55 * width, footprint));
  if width <= 0.0 || seen <= 0.0 {
    return out;
  }
  let side = vec2f(-own.y, own.x);
  // Nobody drives quite straight.
  let across = (dot(p, side) + 0.9 * noise(p / 43.0) + 0.15 * noise(p / 5.0)) / width;
  let soft = max(footprint, 0.12) / width;
  switch u32(own.w) {
    case 0u: {
      // Swaths: the blades lie away from one and towards the next, so light and dark change places as one turns round.
      let wave = abs(fract(across * 0.5) * 2.0 - 1.0) * 2.0 - 1.0;
      let way = clamp(wave / (2.0 * soft), -1.0, 1.0);
      out.tone = vec3f(1.0 + seen * way * (0.35 + 0.65 * dot(v.xz, own.xy)));
      out.tilt = vec3f(own.x, 0.0, own.y) * way * 0.12 * seen;
    }
    case 1u: {
      // Two wheels every few metres through the corn.
      let off = abs(abs(fract(across) - 0.5) * width - 0.95);
      let edge = max(footprint, 0.1);
      let rut = 1.0 - smoothstep(0.24 - 0.5 * edge, 0.24 + 0.5 * edge, off);
      out.tone = mix(vec3f(1.0), vec3f(0.42, 0.5, 0.42), rut * min(1.0, 0.48 / edge) * seen);
    }
    case 2u: {
      // Hay raked into rows, green stubble between.
      let x = (fract(across + 0.12 * noise(p / 1.7)) - 0.5) * width;
      let ridge = exp(-x * x / 0.42);
      out.tone = mix(vec3f(0.92, 1.0, 0.9), vec3f(1.75, 1.45, 1.25), ridge * seen);
      out.tilt = vec3f(side.x, 0.0, side.y) * ridge * x * 1.1 * seen;
    }
    default: {
      // Furrows, or plants in rows with soil between.
      let x = across * 6.2832;
      out.tone = vec3f(1.0 + 0.6 * seen * cos(x));
      out.tilt = vec3f(side.x, 0.0, side.y) * sin(x) * 0.55 * seen;
    }
  }
  return out;
}
