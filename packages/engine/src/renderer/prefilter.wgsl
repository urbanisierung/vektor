// Turns a captured cube into a probe: a mip chain of the capture, GGX-blurred mips for rougher
// surfaces, and irradiance in the last one. Faces are layers, in WebGPU's cube order.
@group(1) @binding(0) var faces: texture_2d_array<f32>;
@group(1) @binding(1) var target_faces: texture_storage_2d_array<rgba16float, write>;
@group(1) @binding(2) var cube: texture_cube<f32>;
@group(1) @binding(3) var trilinear: sampler;
@group(1) @binding(4) var<uniform> roughness: f32;

const SAMPLES = 64u;

// The direction through a point of a face, uv from its top left.
fn face_direction(face: u32, uv: vec2f) -> vec3f {
  let s = uv.x * 2.0 - 1.0;
  let t = uv.y * 2.0 - 1.0;
  switch face {
    case 0u: { return vec3f(1.0, -t, -s); }
    case 1u: { return vec3f(-1.0, -t, s); }
    case 2u: { return vec3f(s, 1.0, t); }
    case 3u: { return vec3f(s, -1.0, -t); }
    case 4u: { return vec3f(s, -t, 1.0); }
    default: { return vec3f(-s, -t, -1.0); }
  }
}

fn texel_direction(id: vec3u, size: u32) -> vec3f {
  return normalize(face_direction(id.z, (vec2f(id.xy) + 0.5) / f32(size)));
}

@compute @workgroup_size(8, 8)
fn downsample(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= textureDimensions(target_faces)) {
    return;
  }
  let at = id.xy * 2u;
  var sum = textureLoad(faces, at, id.z, 0);
  sum += textureLoad(faces, at + vec2u(1u, 0u), id.z, 0);
  sum += textureLoad(faces, at + vec2u(0u, 1u), id.z, 0);
  sum += textureLoad(faces, at + vec2u(1u, 1u), id.z, 0);
  textureStore(target_faces, id.xy, id.z, sum * 0.25);
}

// Filtered importance sampling (Krivanek and Colbert): each sample reads the mip whose texels match
// the solid angle it stands for, so few samples leave no fireflies.
@compute @workgroup_size(8, 8)
fn specular(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(target_faces).x;
  if any(id.xy >= vec2u(size)) {
    return;
  }
  let n = texel_direction(id, size);
  if roughness == 0.0 {
    // A hair towards the middle of the face, so that no texel beyond its edge has a part in it.
    let inwards = face_direction(id.z, mix(vec2f(0.5), (vec2f(id.xy) + 0.5) / f32(size), 0.9999));
    textureStore(target_faces, id.xy, id.z, textureSampleLevel(cube, trilinear, inwards, 0.0));
    return;
  }
  let up = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), abs(n.z) < 0.9);
  let tangent = normalize(cross(up, n));
  let bitangent = cross(n, tangent);
  let a2 = pow(roughness, 4.0);
  let source = f32(textureDimensions(cube).x);
  let texel = 4.0 * PI / (6.0 * source * source);
  var sum = vec3f(0.0);
  var total = 0.0;
  for (var i = 0u; i < SAMPLES; i++) {
    let x = (f32(i) + 0.5) / f32(SAMPLES);
    let phi = 2.0 * PI * f32(reverseBits(i)) * 2.3283064365386963e-10;
    let cos2 = (1.0 - x) / (1.0 + (a2 - 1.0) * x);
    let sin_h = sqrt(1.0 - cos2);
    let h = tangent * (sin_h * cos(phi)) + bitangent * (sin_h * sin(phi)) + n * sqrt(cos2);
    let l = 2.0 * dot(n, h) * h - n;
    let nl = dot(n, l);
    if nl <= 0.0 {
      continue;
    }
    let q = cos2 * (a2 - 1.0) + 1.0;
    let pdf = a2 / (4.0 * PI * q * q);
    let lod = max(0.5 * log2(1.0 / (f32(SAMPLES) * pdf * texel)) + 1.0, 0.0);
    let light = textureSampleLevel(cube, trilinear, l, lod).rgb;
    // SwiftShader sometimes reads numbers that are none across the edge of two faces.
    if any((bitcast<vec3u>(light) & vec3u(0x7f800000u)) == vec3u(0x7f800000u)) {
      continue;
    }
    sum += light * nl;
    total += nl;
  }
  textureStore(target_faces, id.xy, id.z, vec4f(sum / max(total, 1e-6), 1.0));
}

// Every texel of a small mip, weighted by cosine and solid angle: exact enough and free of noise.
@compute @workgroup_size(8, 8)
fn irradiance(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(target_faces).x;
  if any(id.xy >= vec2u(size)) {
    return;
  }
  let n = texel_direction(id, size);
  let source = textureDimensions(faces).x;
  var sum = vec3f(0.0);
  var total = 0.0;
  for (var face = 0u; face < 6u; face++) {
    for (var y = 0u; y < source; y++) {
      for (var x = 0u; x < source; x++) {
        let d = face_direction(face, (vec2f(f32(x), f32(y)) + 0.5) / f32(source));
        let length2 = dot(d, d);
        let solid = 1.0 / (length2 * sqrt(length2));
        let cosine = max(dot(n, d) / sqrt(length2), 0.0);
        sum += textureLoad(faces, vec2u(x, y), face, 0).rgb * (cosine * solid);
        total += cosine * solid;
      }
    }
  }
  // The weights integrate to PI over the hemisphere, so their mean is irradiance / PI.
  textureStore(target_faces, id.xy, id.z, vec4f(sum / total, 1.0));
}
