// Glass over the finished, fogged opaque picture, premultiplied: what it reflects and emits is added,
// what is behind it passes by (1 - opacity) less what is mirrored. No depth write, no velocity.
@group(2) @binding(0) var fog_volume: texture_3d<f32>;

const F0 = vec3f(0.04);

@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Varying {
  return vary(pull(vertex, instance));
}

@fragment
fn fs(in: Varying) -> @location(0) vec4f {
  material = materials[in.material];
  let n = normalize(in.normal);
  let v = normalize(g.camera - in.world);
  let r = reflect(-v, n);
  let nv = max(dot(n, v), 1e-3);
  let rough = min(material.roughness, 1.0);
  let terms = env_terms(rough, nv);
  let ambient = environment_irradiance(in.world, n);
  // Both faces of a pane mirror; at night the difference drowns, and the look was tuned without it.
  // A roughness above 1 is smoke, not a pane: nothing mirrors, or its many layers would add up to a mirror.
  let faces = select(select(1.0, 2.0 / (1.0 + fresnel(F0, nv).x), day.sky > 0.0), 0.0, material.roughness > 1.0);
  var color = faces * (F0 * terms.x + terms.y) * environment_radiance(in.world, r, rough);
  // The tinted body, lit by the surroundings only.
  color += material.opacity * material.base * ambient;
  color += material.emissive;

  if day.sun_on > 0.0 {
    let light = sun_light_on(in.world, n);
    let source = sun_disk(r);
    let h = normalize(v + source.to_light);
    // Dust and scratches catch a little of it, the rest is mirrored.
    color += light.radiance * (fresnel(F0, dot(v, h)) * ggx(n, v, source.to_light, max(rough, 0.03), source)
      + material.opacity * material.base * 0.25 * max(dot(n, light.to_light), 0.0) / PI);
  }

  for (var i = 0u; i < floods.count; i++) {
    let light = flood_light(i, in.world);
    let source = flood_lamp(i, in.world, r);
    // Panes and nets catch it on either side.
    let lit = fresnel(F0, dot(v, normalize(v + source.to_light))) * ggx(n, v, source.to_light, max(rough, 0.03), source)
      + material.opacity * material.base * (0.15 + 0.35 * abs(dot(n, light.to_light))) / PI;
    color += light.radiance * lit * flood_static(i, in.world, n);
  }

  let list = lights_near(in.world);
  for (var i = 0u; i < list.count; i++) {
    let index = light_index(list, i);
    if lamp_behind(index, in.world, n) {
      continue;
    }
    let light = unshadowed_light(index, in.world);
    let source = lamp(index, in.world, light, r);
    let h = normalize(v + source.to_light);
    let facing = max(dot(n, light.to_light), dot(n, source.to_light));
    let added = light.radiance * fresnel(F0, dot(v, h))
      * ggx(n, v, source.to_light, rough, source) * saturate(8.0 * facing);
    // Panes stand in rows, and a smooth one shows few lamps: shadows only for those.
    if unseen(added) {
      continue;
    }
    color += added * shadow_of(index, in.world, n, light.to_light);
  }

  let alpha = 1.0 - (1.0 - material.opacity) * (1.0 - faces * fresnel(F0, nv).x);
  let air = air_to(in.world);
  color = color * air.through + air.light * alpha;
  let fog = fog_at(fog_volume, in.clip.xy / g.resolution, view_distance(in.clip.z));
  return vec4f(color * (1.0 - fog.a) + fog.rgb * alpha, alpha);
}
