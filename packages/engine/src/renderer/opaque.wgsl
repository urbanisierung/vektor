// Shades with the lights of the grid, the probes and the screen-space maps.
// Set for probe faces: nothing there may sparkle, and lamps are dimmed.
override capture: bool = false;
// Analytic highlights already draw the lamps, so in probes their glow is only a hint.
const CAPTURE_GLOW = 1.5;
const CAPTURE_LIMIT = 8.0;
const CAPTURE_ROUGHNESS = 0.3;

@group(2) @binding(0) var occlusion_map: texture_2d<f32>;
@group(2) @binding(1) var reflection_map: texture_2d<f32>;

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  return vary(pull(vertex, instance));
}

// How much of the environment a lobe still sees where `open` of the hemisphere is free (Lagarde).
fn specular_open(open: f32, nv: f32, rough: f32) -> f32 {
  return saturate(pow(nv + open, exp2(-16.0 * rough - 1.0)) - 1.0 + open);
}

fn limit(color: vec3f, top: f32) -> vec3f {
  return color * min(1.0, top / max(max(color.r, max(color.g, color.b)), 1e-4));
}

// Light that comes through a leaf from behind, yellower than what it reflects: most where its back is
// towards the light, and against the light.
fn through_leaf(base: vec3f, n: vec3f, v: vec3f, l: vec3f) -> vec3f {
  let back = saturate(-dot(n, l)) * 0.6 + 0.4 * pow(saturate(dot(-v, l)), 4.0);
  return base * vec3f(1.1, 1.15, 0.5) * (material.translucency * back / PI);
}

// The sun as the lamps below, without flakes.
fn sunlight(
  s: Surface, glint: vec3f, geo: vec3f, v: vec3f, r: vec3f, coat_r: vec3f, p: vec3f, diffuse: vec3f,
  energy: vec3f,
) -> vec3f {
  let l = day.sun_direction;
  let nl = dot(s.normal, l);
  let facing = dot(geo, l);
  let leaf = material.translucency > 0.0;
  if facing <= 0.0 && !leaf {
    return vec3f(0.0);
  }
  let source = sun_disk(r);
  let f = mix(fresnel(s.f0, dot(v, normalize(v + source.to_light))), vec3f(0.01), plants);
  var shaded = diffuse * (1.0 - f) * max(nl, 0.0) / PI
    + f * energy * ggx(glint, v, source.to_light, s.roughness, source);
  if plants > 0.0 {
    let towards = saturate(-dot(v, l));
    shaded += diffuse * vec3f(1.1, 1.0, 0.5) * (0.35 * plants * towards * towards * towards / PI);
  }
  let coat = material.clearcoat;
  if coat > 0.0 {
    let top = sun_disk(coat_r);
    let top_f = coat * fresnel(vec3f(0.04), dot(v, normalize(v + top.to_light))).x;
    shaded *= 1.0 - top_f;
    shaded += top_f * ggx(geo, v, top.to_light, s.coat_roughness, top);
  }
  if leaf {
    var front = vec3f(0.0);
    if facing > 0.0 {
      front = shaded * saturate(8.0 * facing);
    }
    // The shadow is looked up on the side the light is on.
    let side = select(-geo, geo, facing > 0.0);
    return (front + through_leaf(s.base, s.normal, v, l)) * crown_light * sun_light_on(p, side).radiance;
  }
  return shaded * saturate(8.0 * facing) * sun_light_on(p, geo).radiance;
}

// One bank of floodlights, likewise.
fn floodlight(
  i: u32, s: Surface, glint: vec3f, geo: vec3f, v: vec3f, r: vec3f, coat_r: vec3f, p: vec3f, diffuse: vec3f,
  energy: vec3f,
) -> vec3f {
  let light = flood_light(i, p);
  let l = light.to_light;
  let facing = dot(geo, l);
  let leaf = material.translucency > 0.0;
  if (facing <= 0.0 && !leaf) || all(light.radiance <= vec3f(1e-4)) {
    return vec3f(0.0);
  }
  let source = flood_lamp(i, p, r);
  let f = fresnel(s.f0, dot(v, normalize(v + source.to_light)));
  var shaded = diffuse * (1.0 - f) * max(dot(s.normal, l), 0.0) / PI
    + f * energy * ggx(glint, v, source.to_light, s.roughness, source);
  let coat = material.clearcoat;
  if coat > 0.0 {
    let top = flood_lamp(i, p, coat_r);
    let top_f = coat * fresnel(vec3f(0.04), dot(v, normalize(v + top.to_light))).x;
    shaded *= 1.0 - top_f;
    shaded += top_f * ggx(geo, v, top.to_light, s.coat_roughness, top);
  }
  shaded *= saturate(8.0 * facing);
  var side = geo;
  if leaf {
    shaded += through_leaf(s.base, s.normal, v, l);
    side = select(-geo, geo, facing > 0.0);
  }
  return shaded * light.radiance * flood_shadow(i, p, side, l);
}

@fragment
fn fs(input: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  // Probe faces have no prepass to cut for them.
  if !kept_uncut(input) {
    discard;
  }
  material = materials[input.material & MATERIAL];
  let in = two_sided(input, front, material.translucency);
  let footprint = length(fwidth(in.object));
  var s = surface(in);
  if capture {
    s.roughness = max(s.roughness, CAPTURE_ROUGHNESS);
  }
  // after_dark.wgsl
  let n = s.normal;
  let geo = normalize(in.normal);
  let v = normalize(g.camera - in.world);
  // A leaf's normal points out of the crown, often away from the eye: what it mirrors is taken from a
  // normal turned towards us, or every such card would shine like one seen edge on.
  var glint = n;
  if material.translucency > 0.0 {
    glint = normalize(n + v * max(0.6 - dot(n, v), 0.0));
  }
  let r = reflect(-v, glint);
  let nv = max(dot(glint, v), 1e-3);
  let coat = material.clearcoat;
  let coated = coat > 0.0;
  var open = (1.0 - textureLoad(occlusion_map, vec2u(in.clip.xy), 0).r) * s.occlusion;
  var touched = 1.0;
  if floods.on != 0u {
    touched = contact(in.world, geo);
    open *= touched;
  }
  let diffuse = s.base * (1.0 - s.metallic);
  let terms = env_terms(s.roughness, nv);
  let energy = compensation(s.f0, terms);

  // The reflection map was traced for the outermost layer: under a coat only the environment is left.
  var reflected = textureSampleLevel(reflection_map, linear_clamp, in.clip.xy / g.resolution, 0.0);
  if !capture && on_mirror(in.world, geo) {
    let gloss = select(s.roughness, s.coat_roughness, coated);
    let tilted = select(n, geo, coated);
    reflected = vec4f(mirror_radiance(in.clip.xy, in.world, tilted, v, gloss), 1.0);
  }
  let ambient = environment_irradiance(in.world, n);
  var around = environment_radiance(in.world, r, s.roughness);
  if floods.on != 0u && in.world.y < 0.3 && geo.y > 0.9 {
    // Low over the pitch one sees stands, not the bright rim of the sky.
    around *= mix(0.12, 1.0, smoothstep(0.1, 0.5, r.y));
  }
  if !coated {
    around = reflected.rgb + around * (1.0 - reflected.a);
  }
  let mirrored = (s.f0 * terms.x + terms.y) * energy * (1.0 - 0.85 * plants);
  // Without probes the environment is flat, and none of the directional dimming applies.
  let probed = probe_set.count > 0u;
  var shut = open;
  var horizon = 1.0;
  if probed {
    shut = specular_open(open, nv, s.roughness);
    // A detail normal can mirror the ray into the surface itself.
    let above = saturate(1.0 + 1.2 * dot(r, geo));
    horizon = above * above;
  }
  var color = diffuse * (1.0 - mirrored) * ambient * open
    + mirrored * around * (shut * horizon);

  let coat_r = reflect(-v, geo);
  let coat_nv = max(dot(geo, v), 1e-3);
  if coated {
    let coat_around = reflected.rgb
      + environment_radiance(in.world, coat_r, s.coat_roughness) * (1.0 - reflected.a);
    let coat_terms = env_terms(s.coat_roughness, coat_nv);
    color *= 1.0 - coat * fresnel(vec3f(0.04), coat_nv).x;
    var coat_shut = open;
    if probed {
      coat_shut = specular_open(open, coat_nv, s.coat_roughness);
    }
    color += coat * (0.04 * coat_terms.x + coat_terms.y) * coat_around * coat_shut;
  }
  if capture {
    color += limit(material.emissive, CAPTURE_GLOW);
  } else if material.opacity > 1.0 {
    color += material.emissive * s.base; // `Material.lit`
  } else {
    color += material.emissive;
  }

  let sparkle = coated && s.metallic > 0.0;
  var flake: Flakes;
  if sparkle {
    flake = flakes(n, in.object, footprint);
  }

  if day.sun_on > 0.0 {
    color += sunlight(s, glint, geo, v, r, coat_r, in.world, diffuse, energy) * mix(1.0, touched, 0.6);
  }

  for (var i = 0u; i < floods.count; i++) {
    color += floodlight(i, s, glint, geo, v, r, coat_r, in.world, diffuse, energy) * mix(1.0, touched, 0.6);
  }

  let list = lights_near(in.world);
  for (var i = 0u; i < list.count; i++) {
    let index = light_index(list, i);
    // The shadow comes last, so that it is looked up only for light that would be seen.
    let leaf = material.translucency > 0.0;
    if !leaf && lamp_behind(index, in.world, geo) {
      continue;
    }
    let light = unshadowed_light(index, in.world);
    if unseen(light.radiance) {
      continue;
    }
    let source = lamp(index, in.world, light, r);
    let l = source.to_light;
    let h = normalize(v + l);
    let f = fresnel(s.f0, dot(v, h));
    var lobe = ggx(glint, v, l, s.roughness, source);
    if sparkle && flake.strength > 0.0 {
      let glints = mix(
        ggx(flake.a, v, l, FLAKE_ROUGHNESS, source),
        ggx(flake.b, v, l, FLAKE_ROUGHNESS, source),
        flake.mix,
      );
      lobe = mix(lobe, glints, 0.38 * flake.strength);
    }
    let lambert = diffuse * (1.0 - f) * max(dot(n, light.to_light), 0.0) / PI;
    var shaded = lambert + f * energy * lobe;
    if coated {
      let through = coat * fresnel(vec3f(0.04), dot(v, h)).x;
      let top = lamp(index, in.world, light, coat_r);
      let top_h = normalize(v + top.to_light);
      shaded *= 1.0 - through;
      shaded += coat * fresnel(vec3f(0.04), dot(v, top_h))
        * ggx(geo, v, top.to_light, s.coat_roughness, top);
    }
    // A tilted detail normal must not catch a lamp that is behind the surface itself.
    let facing = max(dot(geo, light.to_light), dot(geo, source.to_light));
    var added = light.radiance * shaded * saturate(8.0 * facing);
    var side = geo;
    if leaf {
      if facing <= 0.0 {
        added = vec3f(0.0); // not what a light behind the surface does to its front
      }
      added += light.radiance * through_leaf(s.base, n, v, light.to_light);
      side = select(-geo, geo, dot(geo, light.to_light) >= 0.0);
    }
    if unseen(added) {
      continue;
    }
    color += added * shadow_of(index, in.world, side, light.to_light);
  }
  if capture {
    color = limit(color, CAPTURE_LIMIT);
  } else {
    let air = air_to(in.world);
    color = color * air.through + air.light;
  }
  return vec4f(color, 1.0);
}
