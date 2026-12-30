// The scene as the polished floor mirrors it: lamps, one shadow tap each, probes and glow. No detail
// normals and no screen-space effects, which the floor's own roughness would hide anyway.
@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  return vary(pull(vertex, instance));
}

// Brighter texels would sparkle through the blur.
const LIMIT = 40.0;

// The texture along the axis the surface faces most.
fn flat_texel(in: Varying) -> Texel {
  let uv_dx = dpdx(in.uv);
  let uv_dy = dpdy(in.uv);
  let dx = dpdx(in.object) * material.tiling;
  let dy = dpdy(in.object) * material.tiling;
  if material.layer < 0.0 {
    return Texel(vec4f(1.0), vec4f(0.5, 0.5, 1.0, 1.0));
  }
  if material.tiling <= 0.0 {
    return texel(in.uv, uv_dx, uv_dy);
  }
  // The same projections as in surface.wgsl.
  let p = in.object * material.tiling;
  let on = in.object_normal;
  let a = abs(on);
  var t = vec3f(1.0, 0.0, 0.0);
  var b = vec3f(0.0, -1.0, 0.0);
  if a.y >= max(a.x, a.z) {
    b = vec3f(0.0, 0.0, select(-1.0, 1.0, on.y >= 0.0));
  } else if a.x >= a.z {
    t = vec3f(0.0, 0.0, select(1.0, -1.0, on.x >= 0.0));
  } else {
    t = vec3f(select(-1.0, 1.0, on.z >= 0.0), 0.0, 0.0);
  }
  return texel_varied(
    vec2f(dot(p, t), dot(p, b)),
    vec2f(dot(dx, t), dot(dx, b)),
    vec2f(dot(dy, t), dot(dy, b)),
  );
}

@fragment
fn fs(input: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  material = materials[input.material & MATERIAL];
  let in = two_sided(input, front, material.translucency);
  let uv_dx = dpdx(in.uv);
  let uv_dy = dpdy(in.uv);
  let look = flat_texel(in);
  if material.tiling < 0.0 {
    material.emissive *= glow_at(in.uv, uv_dx, uv_dy);
  }
  let n = normalize(in.normal);
  // g.camera is the camera's mirror image below the floor.
  let v = normalize(g.camera - in.world);
  let r = reflect(-v, n);
  let nv = max(dot(n, v), 1e-3);
  let base = material.base * look.albedo.rgb;
  // Small highlights alias at this resolution.
  let rough = max(material.roughness * look.data.b, 0.2);
  let metallic = metal_at(look.albedo.a);
  let f0 = mix(vec3f(0.04), base, metallic);
  let diffuse = base * (1.0 - metallic);
  let terms = env_terms(rough, nv);
  var color = material.emissive + look.data.a * (diffuse * environment_irradiance(in.world, n)
    + (f0 * terms.x + terms.y) * environment_radiance(in.world, r, rough));
  // Off the surface instead of a normal offset per map.
  let lifted = in.world + n * 0.04;
  let list = lights_near(in.world);
  for (var i = 0u; i < list.count; i++) {
    let index = light_index(list, i);
    if lamp_behind(index, in.world, n) {
      continue;
    }
    let light = unshadowed_light(index, in.world);
    if unseen(light.radiance) {
      continue;
    }
    let source = lamp(index, in.world, light, r);
    let f = fresnel(f0, dot(v, normalize(v + source.to_light)));
    let added = light.radiance * (diffuse * max(dot(n, light.to_light), 0.0) / PI
      + f * ggx(n, v, source.to_light, rough, source));
    if unseen(added) {
      continue;
    }
    color += added * shadow_of(index, lifted, vec3f(0.0), light.to_light);
  }
  color *= min(1.0, LIMIT / max(max(color.r, max(color.g, color.b)), 1e-4));
  // From the floor to here along the ray: how far the floor's roughness has spread it.
  let above = max(in.world.y - g.mirror_height, 0.0);
  let below = max(g.mirror_height - g.camera.y, 1e-3);
  return vec4f(color, distance(g.camera, in.world) * above / (above + below));
}

@fragment
fn fs_none() -> @location(0) vec4f {
  return vec4f(0.0);
}

// The same for the cut list: its depth has holes, and the shading after it only draws where it is.
@fragment
fn fs_none_cut(in: Varying) -> @location(0) vec4f {
  if !cut_kept(albedo_map, material_sampler, in.uv, in.material, in.clip.xy, 0.0) {
    discard;
  }
  return vec4f(0.0);
}
