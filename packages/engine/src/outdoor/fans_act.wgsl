// What everybody in the stadium does this moment, from the mood of the crowd, the time and a seed of their own: nothing is
// remembered from frame to frame. Whoever can be seen goes to the list of their level of detail.
struct Frame {
  planes: array<vec4f, 6>,
  eye: vec3f,
  time: f32,
  pixel: f32, // metres that a pixel covers a metre away
  near: f32, // metres a pixel, below which bodies have their full detail,
  middle: f32, // and below which they are bodies at all
  speck: f32, // above which one triangle does for a picture
  state: array<vec4f, 16>, // FanState in api.ts
}
struct Arguments {
  vertex_count: u32,
  instance_count: atomic<u32>,
  a: u32,
  b: u32,
  c: u32,
}
struct Instance {
  at: vec4u,
  look: vec4u,
}
@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var<storage, read> seats: array<vec4u>;
@group(0) @binding(2) var<storage, read> ranges: array<vec2u>; // first, capacity
@group(0) @binding(3) var<storage, read_write> arguments: array<Arguments>;
@group(0) @binding(4) var<storage, read_write> instances: array<Instance>;

// Lists: four near bodies, four middle ones, then
const CARDS = 8u;
const SPECKS = 9u;
const SHEETS = 10u;
const FLAGS = 11u;
const GLOWS = 12u;
// poses.ts of the game
const SIT = 0u;
const LEAN = 1u;
const STAND = 2u;
const OPEN = 3u;
const SHUT = 4u;
const UP = 5u;
const FIST = 6u;
const HANDS_ON_HEAD = 7u;
const SCARF = 8u;
const PHONE = 9u;
const SIT_OPEN = 10u;
const SIT_SHUT = 11u;
const TAU = 6.2831853;

fn state(i: u32) -> f32 {
  return frame.state[i / 4u][i % 4u];
}
fn hash(a: u32, b: u32) -> f32 {
  var h = a * 374761393u + b * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return f32((h ^ (h >> 16u)) >> 8u) / 16777216.0;
}
// Wanders between 0 and 1, about `rate` times a second.
fn drift(who: u32, salt: u32, rate: f32) -> f32 {
  let t = frame.time * rate + hash(who, salt) * 64.0;
  let i = u32(floor(t));
  let f = fract(t);
  return mix(hash(who, salt + i * 97u), hash(who, salt + (i + 1u) * 97u), f * f * (3.0 - 2.0 * f));
}
fn emit(list: u32, it: Instance) {
  let n = atomicAdd(&arguments[list].instance_count, 1u);
  if n < ranges[list].y {
    instances[ranges[list].x + n] = it;
  }
}

struct Doing {
  a: u32,
  b: u32,
  share: f32, // of b
  lift: f32,
  sway: f32,
  turn: f32, // of the whole body, to the left
}
fn doing(a: u32) -> Doing {
  return Doing(a, a, 0.0, 0.0, 0.0, 0.0);
}
// Between two poses; the quick ones look as if they had weight.
fn going(a: u32, b: u32, share: f32) -> Doing {
  let t = saturate(share);
  return Doing(a, b, t * t * (3.0 - 2.0 * t), 0.0, 0.0, 0.0);
}
fn clapping(open: u32, beats: f32) -> Doing {
  // The hands stay together for a moment and swing wide between.
  let f = abs(fract(beats) - 0.5) * 2.0;
  return Doing(open, open + 1u, smoothstep(0.35, 0.95, f), 0.0, 0.0, 0.0);
}

struct Fan {
  who: u32,
  at: vec3f,
  camp: u32, // 0 home, 1 away; those of the mixed stands lean to one, too
  zeal: f32, // 0..1
  stand: u32,
  terrace: bool,
}

// What happens after a goal, a miss, a save. False: this one goes on as before.
fn stirred(fan: Fan, out: ptr<function, Doing>) -> bool {
  let kind = u32(state(20u));
  if kind == 0u {
    return false;
  }
  let glad_camp = u32(state(21u));
  let glad = glad_camp == 2u || glad_camp == fan.camp;
  let own = hash(fan.who, 41u);
  let style = hash(fan.who, 43u);
  // Who saw it best is first; it runs round the ground from there.
  let far = distance(fan.at.xz, vec2f(state(24u), state(25u)));
  let since = state(22u) - 0.1 - 0.35 * own * own - 0.0075 * far;
  if since < 0.0 {
    return false;
  }
  let strength = state(23u);
  if kind == 1u || (kind == 6u && glad_camp < 2u) {
    if glad {
      let long = (7.0 + 16.0 * own) * mix(0.55, 1.2, fan.zeal);
      if since > long + 6.0 {
        return false;
      }
      if since > long {
        *out = clapping(OPEN, frame.time * mix(1.7, 2.3, own) + own * 9.0);
        return true;
      }
      let rise = saturate(since / mix(0.28, 0.5, style));
      let pace = mix(1.75, 2.35, own);
      let hop = abs(sin((since * pace + own) * 3.14159));
      if style < 0.62 {
        // Arms up, jumping; now and then a fist.
        *out = going(select(SIT, STAND, fan.terrace || rise > 0.55), select(UP, FIST, style < 0.17), select(rise * 1.8, (rise - 0.55) / 0.45, rise > 0.55));
        if rise >= 1.0 {
          *out = going(UP, FIST, smoothstep(0.35, 0.75, drift(fan.who, 51u, 0.9)) * step(style, 0.4));
        }
        (*out).lift = 0.3 * hop * rise * (1.0 - 0.75 * since / long);
      } else if style < 0.68 {
        *out = going(STAND, PHONE, saturate(since - 2.0));
      } else {
        // Hugs the one beside, or claps over the head.
        *out = going(STAND, select(UP, SCARF, own > 0.6), rise);
        (*out).turn = select(-0.75, 0.75, style < 0.84);
        (*out).lift = 0.12 * hop * (1.0 - since / long);
        if style > 0.93 {
          *out = clapping(OPEN, since * 2.6);
        }
      }
      (*out).sway = 0.12 * sin(since * 5.0 + own * 9.0);
      return true;
    }
    let long = 2.5 + 7.0 * own;
    if since > long {
      return false;
    }
    let on = saturate(since / 0.45) * saturate((long - since) / 0.6);
    if style < 0.42 {
      *out = going(select(SIT, STAND, fan.terrace || style < 0.3), HANDS_ON_HEAD, on);
    } else {
      *out = going(select(SIT, STAND, fan.terrace), select(LEAN, STAND, fan.terrace), on);
      (*out).sway = 0.05 * (own - 0.5);
    }
    return true;
  }
  if kind == 2u || kind == 3u {
    if !glad {
      let long = 1.4 + 2.6 * own;
      if since > long || style > (0.35 + 0.4 * strength) * mix(0.7, 1.25, fan.zeal) {
        return false;
      }
      *out = going(STAND, HANDS_ON_HEAD, min(since / 0.35, (long - since) / 0.5));
      return true;
    }
    if since > 2.0 + 2.5 * own || style > 0.5 {
      return false;
    }
    *out = clapping(select(SIT_OPEN, OPEN, fan.terrace || style < 0.12), frame.time * mix(1.9, 2.6, own) + own * 7.0);
    return true;
  }
  if kind == 4u && glad && since < 1.2 + 2.0 * own && style < 0.2 + 0.4 * fan.zeal {
    *out = going(STAND, FIST, min(since / 0.3, 1.0) * (0.75 + 0.25 * sin(since * 9.0)));
    return true;
  }
  if kind == 5u || kind == 6u {
    if since > 4.0 + 7.0 * own || style > 0.85 {
      return false;
    }
    *out = clapping(OPEN, frame.time * mix(1.6, 2.5, own) + own * 7.0);
    return true;
  }
  return false;
}

// Sings, claps and jumps with the others.
fn sings(fan: Fan, out: ptr<function, Doing>) -> bool {
  let c = 4u + fan.camp * 8u;
  let song = u32(state(c));
  if song == 0u {
    return false;
  }
  let own = hash(fan.who, 61u);
  let at_heart = f32(fan.stand == u32(state(c + 4u)));
  if own > state(c + 2u) * mix(fan.zeal * 0.55, 1.05, at_heart) {
    return false;
  }
  // Not quite together, and the sound takes its time across the ground.
  let late = (hash(fan.who, 63u) - 0.5) * 0.14 + select(0.0, 0.2, at_heart < 0.5);
  let beat = max(state(c + 1u) - late, 0.0);
  if song == 1u {
    let half_beat = beat * 2.0;
    let i = u32(floor(half_beat));
    let bits = u32(state(c + 3u));
    let f = fract(half_beat);
    var near = 1.0;
    if ((bits >> (i % 16u)) & 1u) != 0u {
      near = f;
    }
    if ((bits >> ((i + 1u) % 16u)) & 1u) != 0u {
      near = min(near, 1.0 - f);
    }
    *out = going(OPEN, SHUT, 1.0 - near * 1.7);
    if !fan.terrace && own > 0.3 {
      *out = going(SIT_OPEN, SIT_SHUT, 1.0 - near * 1.7);
    }
  } else if song == 2u {
    let hop = abs(sin(beat * 3.14159));
    *out = going(UP, FIST, step(0.6, hash(fan.who, 65u)));
    (*out).lift = 0.24 * hop * mix(0.6, 1.1, hash(fan.who, 67u));
    (*out).sway = 0.06 * sin(beat * 3.14159 + own * 3.0);
  } else if song == 3u {
    *out = going(STAND, SCARF, 1.0);
    if hash(fan.who, 71u) > 0.72 {
      *out = going(STAND, UP, 1.0);
    }
    (*out).sway = 0.26 * sin(beat * 1.5708);
  } else {
    // Arms reach out to the pitch on every beat.
    *out = going(STAND, UP, 0.55 + 0.45 * cos(beat * TAU * 0.5));
  }
  return true;
}

fn wave_at(at: vec3f, who: u32) -> f32 {
  let turn = atan2(at.z, at.x) / TAU;
  let d = fract(turn - state(28u) + 0.5) - 0.5 + (hash(who, 81u) - 0.5) * 0.012;
  return state(29u) * step(hash(who, 83u), state(29u) * 1.02) * smoothstep(0.045, 0.012, abs(d));
}

fn acts(fan: Fan) -> Doing {
  var out: Doing;
  let own = hash(fan.who, 21u);
  if stirred(fan, &out) {
    return out;
  }
  let crest = wave_at(fan.at, fan.who);
  if crest > 0.0 {
    if fan.terrace {
      return going(STAND, UP, crest);
    }
    // Up from the seat first, then the arms.
    if crest < 0.45 {
      return going(SIT, STAND, crest / 0.45);
    }
    return going(STAND, UP, (crest - 0.45) / 0.55);
  }
  if state(30u) > 0.02 && fan.stand == 2u {
    return going(STAND, UP, state(30u) * 3.0 - own);
  }
  if sings(fan, &out) {
    return out;
  }
  let tension = state(fan.camp);
  let joy = state(2u + fan.camp);
  if state(33u) > hash(fan.who, 91u) {
    out = going(STAND, PHONE, 1.0);
    out.sway = 0.1 * sin(frame.time * 1.1 + fan.at.x * 0.06);
    return out;
  }
  // Each has a point at which there is no sitting any more.
  let point = mix(0.6, 1.3, own) - 0.4 * fan.zeal;
  let up = smoothstep(point - 0.07, point + 0.07, tension);
  if up > 0.0 || fan.terrace {
    out = going(select(LEAN, STAND, fan.terrace), select(STAND, UP, fan.terrace), select(up, 0.35 * up * step(0.7, own), fan.terrace));
    let shifts = drift(fan.who, 23u, 0.21);
    if up >= 1.0 || fan.terrace {
      // Points, shouts, holds the head.
      if tension > 0.55 && shifts > 0.74 {
        out = going(STAND, FIST, (shifts - 0.74) * 9.0);
      } else if fan.terrace && shifts < 0.16 {
        out = clapping(OPEN, frame.time * mix(1.7, 2.4, own));
      } else if fan.terrace && shifts > 0.9 {
        out = going(STAND, HANDS_ON_HEAD, (shifts - 0.9) * 8.0);
      }
    }
    out.sway = 0.05 * (drift(fan.who, 25u, 0.35) - 0.5);
    return out;
  }
  let mood = drift(fan.who, 27u, 0.09);
  let forward = smoothstep(0.5, 0.62, mood + 0.55 * tension - 0.12 * own);
  if joy > 0.1 && drift(fan.who, 29u, 0.12) > 0.9 - 0.12 * joy {
    return clapping(SIT_OPEN, frame.time * mix(1.6, 2.2, own));
  }
  out = going(SIT, LEAN, forward);
  // A few stand for no reason at all.
  if own > 0.985 {
    out = doing(STAND);
  }
  out.sway = 0.07 * (drift(fan.who, 31u, 0.2) - 0.5);
  out.turn = 0.35 * (drift(fan.who, 33u, 0.13) - 0.5) * (1.0 - tension);
  return out;
}

fn pack565(c: vec3f) -> u32 {
  let q = vec3u(saturate(c) * vec3f(31.0, 63.0, 31.0) + 0.5);
  return (q.x << 11u) | (q.y << 5u) | q.z;
}
fn club(i: u32) -> vec3f {
  return vec3f(state(37u + i * 3u), state(38u + i * 3u), state(39u + i * 3u));
}
const CASUAL = array<vec3f, 20>(
  vec3f(0.13, 0.14, 0.17), vec3f(0.17, 0.2, 0.28), vec3f(0.1, 0.1, 0.11), vec3f(0.86, 0.86, 0.84),
  vec3f(0.44, 0.45, 0.47), vec3f(0.24, 0.31, 0.42), vec3f(0.62, 0.62, 0.61), vec3f(0.36, 0.42, 0.5),
  vec3f(0.3, 0.32, 0.25), vec3f(0.52, 0.45, 0.36), vec3f(0.78, 0.75, 0.68), vec3f(0.42, 0.17, 0.17),
  vec3f(0.2, 0.34, 0.3), vec3f(0.55, 0.66, 0.76), vec3f(0.7, 0.55, 0.32), vec3f(0.6, 0.38, 0.35),
  vec3f(0.35, 0.28, 0.4), vec3f(0.75, 0.62, 0.66), vec3f(0.66, 0.64, 0.42), vec3f(0.5, 0.2, 0.18),
);
const COATS = array<vec3f, 10>(
  vec3f(0.09, 0.095, 0.11), vec3f(0.12, 0.15, 0.22), vec3f(0.08, 0.08, 0.085), vec3f(0.24, 0.25, 0.21),
  vec3f(0.3, 0.31, 0.33), vec3f(0.36, 0.28, 0.2), vec3f(0.15, 0.17, 0.19), vec3f(0.48, 0.43, 0.35),
  vec3f(0.3, 0.12, 0.13), vec3f(0.18, 0.27, 0.36),
);
const TROUSERS = array<vec3f, 8>(
  vec3f(0.17, 0.21, 0.3), vec3f(0.12, 0.14, 0.19), vec3f(0.09, 0.09, 0.1), vec3f(0.28, 0.35, 0.46),
  vec3f(0.36, 0.33, 0.28), vec3f(0.22, 0.22, 0.23), vec3f(0.14, 0.17, 0.26), vec3f(0.5, 0.46, 0.38),
);
const PONCHOS = array<vec3f, 4>(vec3f(0.85, 0.88, 0.9), vec3f(0.35, 0.55, 0.75), vec3f(0.85, 0.82, 0.35), vec3f(0.6, 0.65, 0.68));
const OUTFITS = array<vec3f, 5>(vec3f(0.86, 0.95, 0.12), vec3f(0.5), vec3f(0.08, 0.09, 0.11), vec3f(0.98, 0.42, 0.08), vec3f(0.45, 0.47, 0.5));

@compute @workgroup_size(64)
fn cs_act(@builtin(global_invocation_id) id: vec3u) {
  let who = id.x;
  if who >= arrayLength(&seats) {
    return;
  }
  let seat = seats[who];
  let info = seat.w;
  let flags = (info >> 16u) & 0xffu;
  let extra = info >> 24u;
  let staff = (flags & 16u) != 0u;
  if (flags & 8u) != 0u || (!staff && hash(who, 1u) > state(34u)) {
    return;
  }
  var at = bitcast<vec3f>(seat.xyz);
  let middle = at + vec3f(0.0, 1.0, 0.0);
  for (var i = 0u; i < 6u; i++) {
    if dot(frame.planes[i].xyz, middle) + frame.planes[i].w < -1.9 {
      return;
    }
  }
  let mixed = ((info >> 14u) & 3u) == 2u;
  let terrace = (flags & 1u) != 0u;
  var camp = (info >> 14u) & 1u;
  if mixed {
    camp = select(0u, 1u, hash(who, 2u) > 0.93);
  }
  let own = hash(who, 3u);
  var zeal = select(mix(0.55, 1.0, own), mix(0.05, 0.6, own), mixed);
  if terrace {
    zeal = mix(0.8, 1.0, own);
  }
  // Going home: to the side, towards the gangway, then away.
  let leaving = (state(35u + camp) - hash(who, 5u)) / 0.02;
  if !staff && leaving > 1.0 {
    return;
  }
  let away = frame.eye - middle;
  let far = length(away);
  let metre = far * frame.pixel;
  var yaw = f32(info & 1023u) * TAU / 1024.0;

  var act: Doing;
  if staff {
    act = doing(extra & 31u);
    act.sway = 0.03 * (drift(who, 25u, 0.3) - 0.5);
    if (extra >> 5u) == 1u || (extra >> 5u) == 2u {
      // The benches live with the match.
      var moved: Doing;
      if stirred(Fan(who, at, camp, 1.0, 15u, act.a > LEAN), &moved) {
        act = moved;
      }
    }
  } else if leaving > 0.0 {
    act = doing(STAND);
    let side = select(-1.0, 1.0, hash(who, 7u) > 0.5);
    yaw += side * 1.45;
    at += vec3f(-sin(yaw), 0.0, -cos(yaw)) * leaving * 5.0;
    act.lift = 0.03 * abs(sin(leaving * 22.0));
    act.sway = 0.05 * sin(leaving * 22.0);
  } else {
    act = acts(Fan(who, at, camp, zeal, (info >> 10u) & 15u, terrace));
  }

  // The eyes follow the ball, the shoulders a little.
  let to_ball = vec2f(state(26u), state(27u)) - at.xz;
  let ahead = vec2f(-sin(yaw), -cos(yaw));
  let left = vec2f(-cos(yaw), sin(yaw));
  var gaze_at = clamp(atan2(dot(to_ball, left), dot(to_ball, ahead)), -1.25, 1.25);
  if (staff && (extra >> 5u) == 0u) || leaving > 0.0 {
    gaze_at = 0.5 * (drift(who, 35u, 0.2) - 0.5);
  } else {
    // Some look at their neighbours or a phone instead.
    let bored = smoothstep(0.86, 0.92, drift(who, 37u, 0.11)) * (1.0 - state(camp));
    gaze_at = mix(gaze_at, (hash(who, 39u) - 0.5) * 2.4, bored);
    yaw += 0.3 * gaze_at + act.turn;
    gaze_at = 0.7 * gaze_at - act.turn;
  }

  // Who it is.
  let cold = state(31u);
  let wet = state(32u) * f32((flags & 4u) != 0u);
  let pick = hash(who, 101u);
  var kind = select(0u, 1u, pick > 0.52);
  if pick > 0.86 {
    kind = 2u;
  }
  let coat = hash(who, 103u) < cold * 0.95;
  if coat && hash(who, 105u) < 0.62 {
    kind = 3u;
  }
  let fan_colours = hash(who, 107u);
  let loyal = select(mix(0.4, 0.68, zeal), 0.26 + 0.2 * zeal, mixed);
  let shirt = club(camp * 2u);
  let second = club(camp * 2u + 1u);
  var top = CASUAL[min(u32(pow(hash(who, 109u), 1.35) * 20.0), 19u)] * mix(0.8, 1.15, hash(who, 111u));
  var other = top;
  var pattern = 0u;
  if fan_colours < loyal {
    let kit = hash(who, 113u);
    top = shirt;
    other = second;
    pattern = u32(state(61u + camp));
    if kit > 0.6 {
      // A plain shirt or jersey in one of the colours.
      top = select(shirt, second, kit > 0.76);
      other = shirt;
      pattern = 0u;
    }
    top *= mix(0.7, 1.04, hash(who, 115u)); // washed more or less often
  }
  if coat {
    let club_coat = hash(who, 117u) < 0.3 * loyal;
    top = select(COATS[u32(hash(who, 119u) * 10.0)] * mix(0.8, 1.3, hash(who, 121u)), shirt * 0.8, club_coat);
    other = top;
    pattern = 0u;
  }
  if hash(who, 123u) < wet * 0.4 {
    top = PONCHOS[u32(hash(who, 125u) * 4.0)];
    other = top;
    pattern = 0u;
  }
  var legs = TROUSERS[u32(hash(who, 127u) * 8.0)] * mix(0.8, 1.2, hash(who, 129u));
  var accent = select(shirt, second, hash(who, 131u) > 0.6);
  if hash(who, 133u) > 0.35 + loyal && kind >= 2u {
    accent = COATS[u32(hash(who, 135u) * 10.0)] * 1.2;
  }
  let scarf = hash(who, 137u) < loyal * mix(0.35, 0.8, max(cold, zeal * 0.7)) || act.b == SCARF;
  var tall = mix(0.91, 1.08, 0.5 * (hash(who, 139u) + hash(who, 141u))) - 0.05 * f32(kind == 1u);
  let child = !staff && !terrace && hash(who, 143u) < 0.07;
  if child {
    tall = mix(0.62, 0.84, hash(who, 145u));
  }
  if staff {
    top = OUTFITS[min(extra >> 5u, 4u)];
    if (extra >> 5u) == 1u {
      top = shirt * 0.9;
    }
    other = second;
    pattern = 0u;
    legs = vec3f(0.08, 0.085, 0.1);
    kind = select(3u, select(0u, 1u, own > 0.6), hash(who, 147u) > cold * 0.6);
    accent = vec3f(0.07);
    tall = select(tall, 0.8 + 0.06 * own, (extra & 31u) == 16u);
  }
  let skin = u32(pow(hash(who, 149u), 1.25) * 8.0) & 7u;
  var hair = u32(hash(who, 151u) * 16.0) & 15u;
  if skin >= 4u {
    hair = select(0u, 4u, hair > 7u);
  }
  if child && (hair == 10u || hair == 11u || hair == 14u) {
    hair = 3u;
  }

  at.y += act.lift * tall;
  let share = u32(saturate(act.share) * 255.0 + 0.5);
  let word = act.a | (act.b << 5u) | (share << 10u) | (kind << 25u);
  let facing = u32(fract(yaw / TAU) * 4096.0) & 0xfffu;
  let girth = select(hash(who, 153u) * 0.75 + 0.1, 0.35, child);
  let look = vec4u(
    facing | (u32(saturate((tall - 0.5) / 0.7) * 255.0) << 12u) | (u32(girth * 63.0) << 20u) | (pattern << 26u)
      | (select(0u, min(extra >> 5u, 4u) + 1u, staff) << 29u),
    pack565(top) | (pack565(other) << 16u),
    pack565(legs) | (pack565(accent) << 16u),
    skin | (hair << 3u) | (u32(scarf && !staff) << 7u) | (u32(saturate(gaze_at / 2.6 + 0.5) * 255.0) << 8u)
      | (u32(saturate(act.sway + 0.5) * 255.0) << 16u) | (u32(own * 255.0) << 24u),
  );
  let place = bitcast<vec3u>(at);
  var it = Instance(vec4u(place, word), look);

  // Around each border both levels are drawn, and share the pixels between them.
  const BAND = 0.1;
  let pictured = act.a < 12u && act.b < 12u;
  var middle_to = frame.middle;
  if !pictured {
    middle_to = 1e9;
  }
  let to_near = (metre / frame.near - 1.0) / BAND;
  let to_middle = (metre / middle_to - 1.0) / BAND;
  if to_near < 1.0 {
    if to_near > -1.0 {
      it.at.w = word | (u32(clamp((to_near * 0.5 + 0.5) * 64.0, 1.0, 63.0)) << 18u) | (1u << 24u);
    }
    emit(kind, it);
  }
  if to_near > -1.0 && to_middle < 1.0 {
    it.at.w = word;
    if to_near < 1.0 {
      it.at.w = word | (u32(clamp((to_near * 0.5 + 0.5) * 64.0, 1.0, 63.0)) << 18u);
    } else if to_middle > -1.0 {
      it.at.w = word | (u32(clamp((to_middle * 0.5 + 0.5) * 64.0, 1.0, 63.0)) << 18u) | (1u << 24u);
    }
    emit(4u + kind, it);
  }
  if to_middle > -1.0 {
    it.at.w = word;
    if to_middle < 1.0 {
      it.at.w = word | (u32(clamp((to_middle * 0.5 + 0.5) * 64.0, 1.0, 63.0)) << 18u);
    }
    if metre > frame.speck {
      it.at.w |= 1u << 30u;
      emit(SPECKS, it);
    } else {
      emit(CARDS, it);
    }
  }
  if staff {
    return;
  }
  // A child on the shoulders of somebody who stands.
  if (act.b == STAND || act.b == UP) && act.a >= STAND && !child && terrace && hash(who, 155u) > 0.994 && metre < frame.middle * 2.0 {
    var small = it;
    small.at.y = bitcast<u32>(at.y + 1.02 * tall);
    small.at.w = SIT_OPEN | (UP << 5u) | (u32(255.0 * smoothstep(0.3, 0.7, drift(who, 157u, 0.7))) << 10u) | (1u << 25u);
    small.look.x = (look.x & 0xfff00fffu) | (45u << 12u);
    emit(select(5u, 1u, to_near < 0.0), small);
  }
  if extra > 0u && state(30u) > own * 0.9 + 0.02 {
    let card = club(3u + min(extra, 4u));
    emit(SHEETS, Instance(vec4u(place, word), vec4u(look.x, pack565(card), 0u, look.w)));
  }
  if (flags & 32u) != 0u && state(30u) < 0.5 {
    var flag = look;
    flag.y = pack565(shirt) | (pack565(second) << 16u);
    flag.x = (look.x & 0xe3ffffffu) | ((u32(state(61u + camp)) & 7u) << 26u);
    if own > 0.55 {
      // Not all of one kind.
      flag.x = (look.x & 0xe3ffffffu) | ((1u + (who % 4u)) << 26u);
    }
    emit(FLAGS, Instance(vec4u(place, 0u), flag));
  }
  if act.b == PHONE && act.share > 0.5 {
    emit(GLOWS, it);
  }
}

// A list that had more to draw than room draws what it has room for.
@compute @workgroup_size(1)
fn cs_clamp() {
  for (var i = 0u; i < arrayLength(&ranges); i++) {
    let count = atomicLoad(&arguments[i].instance_count);
    atomicStore(&arguments[i].instance_count, min(count, ranges[i].y));
  }
}
