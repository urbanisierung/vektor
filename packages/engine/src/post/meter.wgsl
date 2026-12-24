// Eye adaptation: a centre-weighted log average of the smallest bloom level moves one factor that
// the grade multiplies with the exposure. Zero means not metered yet: snap.
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var<storage, read_write> adapted: f32;
struct LensLook {
  shade: vec3f,
  contrast: f32,
  lit: vec3f,
  saturation: f32,
  cut: f32, // 1: the picture shows another place or time
}
@group(1) @binding(2) var<uniform> look: LensLook;

// The exposed log-average that needs no correction: the night garage as lit.
const KEY = 0.034;
// Only part of the difference is made up, so dark places stay dark.
const STRENGTH = 0.6;
const RANGE = vec2f(0.6, 1.8);
// By day: sunlit concrete lands in the upper middle, and the eye follows further into the shade.
const DAY_KEY = 0.75;
const DAY_STRENGTH = 0.6;
const FLIGHT_KEY = 0.88;
const FLIGHT_STRENGTH = 0.45;
const NIGHT_KEY = 0.5;
const NIGHT_RANGE = vec2f(0.8, 10.0);
const DAY_RANGE = vec2f(0.3, 4.5);
// A camera that moved further than this in one frame, in metres, was placed anew: no slow change.
const DAY_JUMP = 3.0;
const FLIGHT_JUMP = 60.0;
// Samples over the picture; that level is blurred far wider than their spacing.
const SAMPLES = vec2u(16u, 9u);
// Per second: the eye takes longer to open than to close.
const BRIGHTEN = 0.8;
const DARKEN = 2.5;
// A stadium: one rule for day and night, as a broadcast camera is set.
const STADIUM_KEY = 0.42;
const STADIUM_STRENGTH = 0.55;
const STADIUM_RANGE = vec2f(0.35, 5.0);
const STADIUM_BRIGHTEN = 1.6;
const STADIUM_DARKEN = 3.0;
// Exposed luminance above which a sample counts no more: lamps.
const STADIUM_MOST = 2.0;

@compute @workgroup_size(1)
fn main() {
  var sum = 0.0;
  var total = 0.0;
  let stadium = floods.on != 0u;
  for (var i = 0u; i < SAMPLES.x * SAMPLES.y; i++) {
    let uv = (vec2f(vec2u(i % SAMPLES.x, i / SAMPLES.x)) + 0.5) / vec2f(SAMPLES);
    let color = textureSampleLevel(picture, linear_clamp, uv, 0.0).rgb;
    var luminance = min(max(dot(color, vec3f(0.2126, 0.7152, 0.0722)), 1e-4), 64000.0);
    let d = uv - 0.5;
    var weight = 1.0 - 1.5 * dot(d, d);
    if stadium {
      luminance = min(luminance, STADIUM_MOST / max(g.exposure, 1e-5));
      // The pitch and the play: sky and stands above count a quarter.
      weight = select(0.25, 1.0, uv.y > 1.0 / 3.0) * (1.0 - d.x * d.x);
    }
    sum += log2(luminance) * weight;
    total += weight;
  }
  let average = exp2(sum / total) * g.exposure;
  var goal = clamp(pow(KEY / max(average, 1e-5), STRENGTH), RANGE.x, RANGE.y);
  var snap = adapted == 0.0 || look.cut > 0.0;
  if stadium || day.sun_on > 0.0 || day.sky > 0.0 {
    goal = select(clamp(pow(DAY_KEY / max(average, 1e-5), DAY_STRENGTH), DAY_RANGE.x, DAY_RANGE.y), goal, day.night > 0.0);
    if day.air_on > 0.0 {
      // Looking from a dark street up into the sky must not pump, and night falls slowly.
      // Snow is meant to look white.
      let by_day = clamp(pow(FLIGHT_KEY * (1.0 + 2.0 * day.lying) / max(average, 1e-5), FLIGHT_STRENGTH), DAY_RANGE.x, DAY_RANGE.y);
      let by_night = clamp(pow(NIGHT_KEY / max(average, 1e-5), FLIGHT_STRENGTH), NIGHT_RANGE.x, NIGHT_RANGE.y);
      goal = mix(by_day, by_night, day.night);
    }
    if stadium {
      goal = clamp(pow(STADIUM_KEY / max(average, 1e-5), STADIUM_STRENGTH), STADIUM_RANGE.x, STADIUM_RANGE.y);
    }
    let moved = g.prev_view_proj * vec4f(g.camera, 1.0);
    snap = snap || length(vec3f(moved.x / g.proj[0].x, moved.y / g.proj[1].y, moved.w)) > select(DAY_JUMP, FLIGHT_JUMP, day.air_on > 0.0);
  }
  if snap {
    adapted = goal;
  } else {
    var speed = select(DARKEN, BRIGHTEN, goal > adapted) * select(1.0, 0.5, day.air_on > 0.0);
    if stadium {
      speed = select(STADIUM_DARKEN, STADIUM_BRIGHTEN, goal > adapted);
    }
    adapted = mix(goal, adapted, exp(-g.dt * speed));
  }
}
