// What the venue is built of; surface.wgsl of the shell is prepended. v points up. Tints multiply the material's colour.

fn to_line(x: f32, gap: f32) -> f32 {
  return abs(fract(x / gap + 0.5) - 0.5) * gap;
}

// Cast against boards of steel, 2 m by 1 m, with tie holes; rain has run down, lime has bloomed.
fn paint_cast(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 4000.0;
  let cloud = fbm(uv, vec2i(3), 6u, 11u);
  let patches = fbm(uv, vec2i(9), 4u, 23u);
  let streak = fbm(uv, vec2i(34, 1), 5u, 31u);
  let long_streak = smoothstep(0.08, 0.7, streak + 0.35 * cloud);
  let pores = worley(uv, vec2i(150), 5u);
  let pore = (1.0 - smoothstep(0.05, 0.16, pores.f1)) * step(pores.rand.z, 0.16);
  let seam = cover(min(to_line(mm.x, 2000.0), to_line(mm.y, 1000.0)) - 2.5, px);
  let hole = cover(length(vec2f(to_line(mm.x - 500.0, 1000.0), to_line(mm.y - 500.0, 1000.0))) - 14.0, px);
  let cracks = worley(uv + 0.012 * vec2f(cloud, patches), vec2i(4), 41u);
  let crack = cover((cracks.f2 - cracks.f1) * 1000.0 - 1.2, px) * step(0.55, cracks.rand.x);
  let grain = noise(uv, vec2i(400), 3u);
  var tone = 0.86 + 0.24 * cloud + 0.12 * patches + 0.05 * grain;
  tone *= 1.0 - 0.34 * long_streak;
  tone *= 1.0 - 0.3 * seam - 0.6 * hole - 0.35 * crack - 0.35 * pore;
  let lime = smoothstep(0.35, 0.75, patches - 0.4 * cloud) * 0.25;
  var s: Surf;
  s.tint = vec3f(tone) * mix(vec3f(1.0), vec3f(1.03, 0.98, 0.9), saturate(0.5 + cloud));
  s.tint = mix(s.tint, vec3f(0.98), lime);
  s.tint = mix(s.tint, vec3f(0.42, 0.44, 0.36), smoothstep(0.55, 0.95, streak + patches) * 0.35);
  s.height = 0.5 + 0.4 * cloud;
  s.relief = 1.4 * patches + 0.25 * grain - 3.0 * seam - 9.0 * hole - 1.6 * pore - 1.5 * crack;
  s.rough = 0.84 - 0.08 * lime + 0.05 * patches;
  s.occ = 1.0 - 0.4 * hole - 0.2 * seam;
  return s;
}

// Eight ribs of 250 mm; screws in rows, dirt in the valleys, a joint every metre.
fn paint_sheet(uv: vec2f, px: f32) -> Surf {
  let mm = uv * 2000.0;
  let x = to_line(mm.x, 250.0); // 0 in the middle of a rib
  let rib = 1.0 - smoothstep(45.0, 75.0, x);
  let lap = cover(to_line(mm.x - 62.0, 1000.0) - 1.6, px);
  let screw = cover(length(vec2f(x, to_line(mm.y - 100.0, 500.0))) - 8.0, px);
  let cloud = fbm(uv, vec2i(4), 5u, 4u);
  let run = fbm(uv, vec2i(40, 1), 4u, 9u);
  let dirt = smoothstep(0.0, 0.8, run + 0.3) * (1.0 - 0.7 * rib);
  let rust = screw * 0.5 + smoothstep(0.62, 0.9, run + 0.5 * cloud) * 0.6;
  var s: Surf;
  s.tint = vec3f(0.93) * (1.0 + 0.08 * cloud) * (1.0 - 0.3 * dirt) * (1.0 - 0.5 * lap);
  s.tint = mix(s.tint, vec3f(0.4, 0.25, 0.16), rust * 0.6);
  s.height = 0.4 + 0.3 * rib;
  s.relief = 34.0 * rib + 3.0 * screw;
  s.rough = 0.42 + 0.22 * dirt + 0.2 * rust;
  s.occ = 1.0 - 0.3 * (1.0 - rib);
  return s;
}

// Rows seen from more than a few metres: shells side by side, dark between them, bleached, some replaced lately.
fn paint_seat(uv: vec2f, px: f32) -> Surf {
  let q = vec2f(uv.x * 8.0, uv.y * 4.0);
  let id = vec2i(floor(q));
  let f = fract(q);
  let r = rand4(vec2i(id.x, id.y / 2), 5u);
  let back = f32(id.y % 2); // 1 the back, 0 the pan
  let p = vec2f((f.x - 0.5) * 500.0, (f.y - 0.5) * 420.0);
  let box = abs(p) - vec2f(222.0, 196.0) + 60.0;
  let d = length(max(box, vec2f(0.0))) + min(max(box.x, box.y), 0.0) - 60.0;
  let shell = cover(d, px);
  let lip = 1.0 - smoothstep(0.0, 26.0, abs(d + 16.0));
  // The slot in the back, and the number's plate.
  let slot = cover(max(abs(p.x) - 62.0, abs(p.y - 110.0) - 13.0), px) * back;
  let plate = cover(max(abs(p.x) - 28.0, abs(p.y - 60.0) - 16.0), px) * back;
  let wear = fbm(uv, vec2i(32, 16), 4u, 7u);
  let grime = smoothstep(0.1, 0.8, fbm(uv, vec2i(60, 12), 4u, 9u) + 0.45 * (1.0 - f.y));
  let hollow = exp(-dot(p, p) / 21000.0);
  let scratch = scratches(uv, 14, 0.6, px, 2.0, 17u);
  var s: Surf;
  s.tint = vec3f(0.86) * (0.8 + 0.3 * r.x) * (1.0 + 0.12 * wear) * (1.0 - 0.3 * grime);
  // Bleached by the sun, some far more than others; gulls and spilt drinks.
  let pale = 0.05 + 0.3 * r.y * r.y * smoothstep(-0.3, 0.5, wear + 0.4 * f.y);
  let blot = worley(uv, vec2i(18), 27u);
  let stain = cover(blot.f1 * 222.0 - 34.0 * blot.rand.w, px) * step(0.72, blot.rand.z);
  s.tint = mix(s.tint, vec3f(0.95), pale + scratch * 0.25);
  s.tint *= 1.0 - 0.35 * stain * step(0.4, blot.rand.x);
  s.tint = mix(s.tint, vec3f(0.85), 0.5 * stain * (1.0 - step(0.4, blot.rand.x)));
  s.tint = mix(s.tint, vec3f(0.9), plate * 0.75);
  s.tint = mix(vec3f(0.05), s.tint, shell * (1.0 - slot));
  s.height = 0.5;
  s.relief = shell * (14.0 + 9.0 * lip - 22.0 * hollow) - 12.0 * slot;
  s.rough = 0.72 + 0.15 * grime + 0.1 * wear; // dull, or whole rows glare against the sun
  s.occ = mix(0.35, 1.0 - 0.15 * hollow, shell);
  return s;
}

// A pane with what is seen of the room: a blind drawn to some height, a paler ceiling.
fn pane_look(f: vec2f, r: vec4f) -> vec3f {
  let blind = step(1.0 - r.x * r.x * 0.9, f.y) * step(0.3, r.y);
  let deep = mix(vec3f(0.035, 0.045, 0.055), vec3f(0.07, 0.075, 0.08), f.y);
  return mix(deep, vec3f(0.3, 0.29, 0.26) * (0.6 + 0.4 * r.z), blind * 0.8);
}

fn paint_glass(uv: vec2f, px: f32) -> Surf {
  let q = uv * vec2f(8.0, 4.0);
  let id = vec2i(floor(q));
  let f = fract(q);
  let cell = vec2f(1500.0, 4100.0);
  let r = rand4(id, 6u);
  let mull = cover(to_line(q.x * cell.x, cell.x) - 32.0, px);
  let bar = cover(to_line(q.y * cell.y, cell.y) - 28.0, px);
  let transom = cover(abs(f.y * cell.y - 900.0) - 20.0, px);
  let metal = max(max(mull, bar), transom);
  let sight = cover(900.0 - f.y * cell.y, px) * (1.0 - metal);
  var look = pane_look(vec2f(f.x, (f.y - 0.22) / 0.78), r) * vec3f(0.85, 1.0, 1.1);
  look = mix(vec3f(0.11, 0.13, 0.145) * (0.9 + 0.2 * r.z), look, sight);
  let lean = (r.xy - 0.5) * vec2f(4.5, 9.0);
  var s: Surf;
  s.tint = mix(look, vec3f(0.42, 0.44, 0.46), metal);
  s.height = sight;
  // Every pane lies a little uneven, so that the sky breaks up in them.
  s.relief = dot(lean, f - 0.5) * (1.0 - metal) + 26.0 * metal;
  s.rough = mix(0.07 + 0.05 * (1.0 - sight), 0.4, metal);
  s.occ = 1.0;
  return s;
}
