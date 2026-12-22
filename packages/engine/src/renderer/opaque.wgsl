// Foundation lighting: every light, no shadows. Owner: ws/render.
@group(2) @binding(0) var occlusion_map: texture_2d<f32>;
@group(2) @binding(1) var reflection_map: texture_2d<f32>;

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  return vary(pull(vertex, instance));
}

// Radiance arriving from direction r where the screen has no reflection.
fn environment_radiance(p: vec3f, r: vec3f, rough: f32) -> vec3f {
  return g.ambient;
}

@fragment
fn fs(in: Varying) -> @location(0) vec4f {
  material = materials[in.material];
  let footprint = length(fwidth(in.object));
  let s = surface(in);
  let n = s.normal;
  let geo = normalize(in.normal);
  let v = normalize(g.camera - in.world);
  let r = reflect(-v, n);
  let nv = max(dot(n, v), 1e-3);
  let coat = material.clearcoat;
  let coated = coat > 0.0;
  let open = (1.0 - textureLoad(occlusion_map, vec2u(in.clip.xy), 0).r) * s.occlusion;
  let diffuse = s.base * (1.0 - s.metallic);
  let terms = env_terms(s.roughness, nv);
  let energy = compensation(s.f0, terms);

  // The reflection map was traced for the outermost layer: under a coat only the environment is left.
  let reflected = textureSampleLevel(reflection_map, linear_clamp, in.clip.xy / g.resolution, 0.0);
  var around = environment_radiance(in.world, r, s.roughness);
  if !coated {
    around = reflected.rgb + around * (1.0 - reflected.a);
  }
  let mirrored = (s.f0 * terms.x + terms.y) * energy;
  var color = (diffuse * (1.0 - mirrored) * g.ambient + mirrored * around) * open;

  let coat_r = reflect(-v, geo);
  let coat_nv = max(dot(geo, v), 1e-3);
  if coated {
    let coat_around = reflected.rgb
      + environment_radiance(in.world, coat_r, s.coat_roughness) * (1.0 - reflected.a);
    let coat_terms = env_terms(s.coat_roughness, coat_nv);
    color *= 1.0 - coat * fresnel(vec3f(0.04), coat_nv).x;
    color += coat * (0.04 * coat_terms.x + coat_terms.y) * coat_around * open;
  }
  color += material.emissive;

  let sparkle = coated && s.metallic > 0.0;
  var flake: Flakes;
  if sparkle {
    flake = flakes(n, in.object, footprint);
  }

  let list = lights_near(in.world);
  for (var i = 0u; i < list.count; i++) {
    let index = light_index(list, i);
    let light = sample_light_on(index, in.world, geo);
    let source = lamp(index, in.world, light, r);
    let l = source.to_light;
    let h = normalize(v + l);
    let f = fresnel(s.f0, dot(v, h));
    var lobe = ggx(n, v, l, s.roughness, source);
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
    color += light.radiance * shaded * saturate(8.0 * facing);
  }
  return vec4f(color, 1.0);
}
