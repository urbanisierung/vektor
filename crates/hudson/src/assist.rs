//! Easy flight: the stick says what one would like, and this moves the rudders. It holds bank and climb, keeps turns clean,
//! never stalls, sets down softly and turns away from buildings.

use crate::body::{Body, GRAVITY, Stick, frame};
use crate::city::{City, Floor};
use crate::maths::{asin, cos, sin, smooth, sqrt};
use crate::{HERON, WASP, wasp, wing};
use netplay::glam::Vec3;

/// Metres to look ahead at most.
const SIGHT: f32 = 700.0;
/// Seconds.
const LOOK: f32 = 8.0;
/// Seconds in which a pilot can end a turn.
const SOON: f32 = 1.5;

/// What the helper sees ahead.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Ahead {
    /// Seconds until something solid on this course.
    pub seconds: f32,
    /// It steers by itself.
    pub easing: bool,
}

/// Metres that are free in a direction, for something as wide as an aircraft. Coming down to the ground is no obstacle.
fn free(city: &City, pos: Vec3, way: Vec3, wide: f32) -> f32 {
    let side = Vec3::new(-way.z, 0.0, way.x).normalize_or_zero() * wide;
    [Vec3::ZERO, side, -side]
        .into_iter()
        .map(|off| {
            let from = pos + off;
            let far = city.ray(from, way, SIGHT);
            let end = from + way * far;
            if end.y < city.ground(end.x, end.z) + 2.0 {
                SIGHT
            } else {
                far
            }
        })
        .fold(SIGHT, f32::min)
}

/// Seconds until something solid, for the display.
pub fn ahead(city: &City, body: &Body) -> f32 {
    let speed = body.vel.length();
    if speed < 3.0 {
        return f32::MAX;
    }
    let far = city.ray(body.pos, body.vel / speed, SIGHT);
    if far < SIGHT { far / speed } else { f32::MAX }
}

/// Seconds that it can fly on, at most `LOOK`, if it now goes to this bank and rise and levels off after `hold` seconds. Walks the curve with a ball around the
/// aircraft; the ground does not count.
fn lasts(city: &City, body: &Body, bank: f32, rise: f32, hold: f32) -> f32 {
    const STEP: f32 = 0.2;
    let speed = body.vel.length().max(20.0);
    let mut lean = body.attitude().1;
    let mut climb = asin(body.vel.y / speed);
    let mut heading = crate::maths::atan2(body.vel.x, -body.vel.z);
    let mut pos = body.pos;
    let mut seconds = 0.0;
    while seconds < LOOK {
        let bank = if seconds < hold { bank } else { 0.0 };
        lean += (bank - lean).clamp(-0.9 * STEP, 0.9 * STEP);
        climb += (rise - climb).clamp(-0.12 * STEP, 0.12 * STEP);
        let lean = lean.clamp(-1.1, 1.1);
        heading += GRAVITY * sin(lean) / cos(lean) / speed * STEP;
        pos += Vec3::new(sin(heading), climb, -cos(heading)) * (speed * STEP);
        // Closer things may be near, those further off must leave room.
        if city.hit(pos, 8.0 + seconds.min(3.0) * 2.0).is_some() {
            return seconds;
        }
        seconds += STEP;
    }
    LOOK
}

/// Bank and rise (radians) that lead past what is ahead; None: what the pilot wants is free.
fn around(city: &City, body: &Body, bank: f32, rise: f32) -> Option<(f32, f32)> {
    // A turn ends some time: it is fine as long as it can end well.
    if [LOOK, SOON]
        .into_iter()
        .any(|hold| lasts(city, body, bank, rise, hold) >= LOOK)
    {
        return None;
    }
    let mut best = (f32::MIN, (bank, rise));
    // Gentle ones first: among equals the first wins.
    for up in [0.0, 0.1] {
        for lean in [0.0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05] {
            let seconds = [LOOK, SOON]
                .map(|hold| lasts(city, body, lean, rise.max(up), hold))
                .into_iter()
                .fold(0.0, f32::max);
            // Circling on the spot is always safe, but not what anybody wants.
            let score = seconds - 0.8 * ((lean - bank).abs() + lean.abs()) - 4.0 * up;
            if score > best.0 {
                best = (score, (lean, rise.max(up)));
            }
        }
    }
    Some(best.1)
}

/// Metres above (or below) the height that it keeps, while `keeps`; far off or asked for another it takes a new one.
fn off_level(body: &mut Body, keeps: bool) -> f32 {
    let off = body.level - body.pos.y;
    if !keeps {
        body.level = -1.0;
        return 0.0;
    }
    if body.level < 0.0 || off.abs() > 12.0 {
        // Where the climb it is in would end.
        body.level = body.pos.y + body.vel.y.clamp(-8.0, 8.0) * 0.8;
        return 0.0;
    }
    off
}

/// For the Kite and the Heron.
fn wings(city: &City, body: &mut Body, aircraft: u8, wish: Stick) -> (Stick, bool) {
    let kind = if aircraft == HERON {
        &wing::HERON
    } else {
        &wing::KITE
    };
    body.trim = 0.0;
    let (speed, _, beta) = body.air();
    let (alpha, bank) = (body.air().1, body.attitude().1);
    let slow = speed / wing::stall_speed(body, kind);
    let (under, floor) = city.floor(body.pos, 0.5);
    let height = body.pos.y - under - 1.35;
    let mut easing = false;

    let mut bank_wish = wish.roll * (0.25 + 0.85 * smooth(1.25, 1.7, slow));
    let mut rise = wish.pitch * if wish.pitch > 0.0 { 0.17 } else { 0.24 };
    if !body.feel.carried
        && height > 12.0
        && let Some((bank, up)) = around(city, body, bank_wish, rise)
    {
        (bank_wish, rise, easing) = (bank, rise.max(up), true);
    }
    rise += off_level(body, wish.pitch.abs() < 0.03 && !easing) * 0.012;
    // Slower than this it has to go down.
    let least = 1.3 - 0.12 * (1.0 - smooth(2.0, 10.0, height));
    rise = rise.min(((slow - least) * 1.2).max(-0.16));
    // Soft hands above ground that one can roll on.
    let soft = floor != Floor::Water || aircraft == HERON;
    if soft && height < 40.0 {
        rise = rise.max(-(0.5 + 0.22 * height.max(0.0)) / speed.max(15.0));
    }

    let v = speed.max(15.0);
    let climbs = asin(body.vel.y / body.vel.length().max(1.0));
    let steep = cos(bank).max(0.35);
    let load = (1.0 + v * 1.4 * (rise - climbs) / GRAVITY).clamp(0.3, 2.2) / steep;
    let (angle, elevator) = wing::hold(body, kind, load * frame(aircraft).mass * GRAVITY);
    let (p, q, r) = (-body.spin.z, body.spin.x, -body.spin.y);
    let rate = GRAVITY / v * (load - cos(bank));
    let rolling = body.feel.carried && !(wish.pitch > 0.1 && slow > 1.02);
    let firm = (55.0 / v).min(2.5);
    let pitch = if rolling {
        // On the step the nose stays a little up; on wheels nothing needs holding.
        if body.feel.on_water { 0.25 } else { 0.0 }
    } else {
        elevator + (angle - alpha) * 2.2 * firm - (q - rate * steep) * 0.35 * firm
    };
    let bank_wish = if body.feel.carried { 0.0 } else { bank_wish };
    // Standing with the engine idle, the rudders follow the hand, so that one can try them.
    let tries = if body.feel.carried {
        (1.0 - smooth(3.0, 10.0, speed)) * (1.0 - 2.0 * body.power).max(0.0)
    } else {
        0.0
    };
    let clean = GRAVITY / v * sin(bank);
    let steer = if body.feel.carried {
        wish.roll * (1.0 - 0.75 * smooth(6.0, 30.0, speed)) + r * -0.8
    } else {
        2.2 * beta + (clean - r) * 0.9 * firm
    };
    let stick = Stick {
        roll: ((bank_wish - bank) * 1.6 * firm - p * 0.55 * firm + wish.roll * tries)
            .clamp(-1.0, 1.0),
        pitch: (pitch + wish.pitch * tries).clamp(-1.0, 1.0),
        rudder: (steer + wish.rudder * 0.7).clamp(-1.0, 1.0),
        ..wish
    };
    (stick, easing)
}

/// For the Wasp: stick for speed, lever for climb; everything let go, it stands in the air.
fn rotor(city: &City, body: &mut Body, wish: Stick) -> (Stick, bool) {
    let (pitch, bank, heading) = body.attitude();
    let ahead = Vec3::new(sin(heading), 0.0, -cos(heading));
    let right = Vec3::new(-ahead.z, 0.0, ahead.x);
    let (goes, slides) = (body.vel.dot(ahead), body.vel.dot(right));
    let (under, _) = city.floor(body.pos, 0.5);
    let height = body.pos.y - under - 1.35;
    let mut easing = false;

    let mut fast = -wish.pitch * if wish.pitch < 0.0 { 54.0 } else { 14.0 };
    let turns = smooth(8.0, 18.0, goes);
    let mut aside = wish.roll * 11.0 * (1.0 - turns);
    let speed = body.vel.length();
    if height > 3.0 && speed > 2.0 {
        // No faster than it can stop.
        let way = Vec3::new(body.vel.x, 0.0, body.vel.z).normalize_or_zero();
        let room = (free(city, body.pos, way, 6.0) - 14.0).max(0.0);
        let most = if room > SIGHT - 20.0 {
            f32::MAX
        } else {
            sqrt(2.0 * 2.2 * room)
        };
        if speed + 2.0 > most {
            easing = true;
            fast = fast.clamp(-most, most);
            aside = aside.clamp(-most, most);
        }
    }
    let (brake, push) = wasp::brakes(body);
    let gain = 0.7;
    let hurry = |wanted: f32, now: f32| ((wanted - now) * gain).clamp(-3.6, 3.6);
    let nose = -((hurry(fast, goes) - brake) / GRAVITY).clamp(-0.45, 0.45);
    let lean = ((hurry(aside, slides) - push) / GRAVITY).clamp(-0.4, 0.4);
    let lean = lean * (1.0 - turns) + wish.roll * 0.62 * turns;
    let (p, q, r) = (-body.spin.z, body.spin.x, -body.spin.y);
    let round = wish.rudder * 1.1 + turns * GRAVITY / goes.max(8.0) * sin(bank);

    let mut climb = (wish.throttle - 0.5) * 2.0;
    climb *= if climb > 0.0 { 7.0 } else { 6.0 };
    climb += off_level(body, climb.abs() < 0.3) * 0.5;
    if height < 25.0 {
        climb = climb.max(-(0.5 + 0.25 * height.max(0.0)));
    }
    let mut lift = GRAVITY + (climb - body.vel.y) * 1.8;
    if body.feel.carried && wish.throttle < 0.55 {
        // Standing: the skids carry it.
        lift = GRAVITY * 0.25;
    }
    let up = (body.rot * Vec3::Y).y.max(0.5);
    let carried = body.feel.carried && wish.throttle < 0.55;
    // Standing, the stick moves with the hand and does nothing.
    let (free, tries) = if carried { (0.0, 0.4) } else { (1.0, 0.0) };
    let stick = Stick {
        pitch: (((nose - pitch) * 3.2 - q * 0.6) * free + wish.pitch * tries).clamp(-1.0, 1.0),
        roll: (((lean - bank) * 3.2 - p * 0.5) * free + wish.roll * tries).clamp(-1.0, 1.0),
        rudder: ((round * 0.9 + (round - r) * 1.2) * free + wish.rudder * tries).clamp(-1.0, 1.0),
        throttle: wasp::lever(body, frame(WASP).mass * lift / up),
        ..wish
    };
    (stick, easing)
}

pub fn easy(city: &City, body: &mut Body, aircraft: u8, wish: Stick) -> (Stick, bool) {
    if aircraft == WASP {
        rotor(city, body, wish)
    } else {
        wings(city, body, aircraft, wish)
    }
}
