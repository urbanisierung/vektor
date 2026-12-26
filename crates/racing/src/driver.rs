//! A computer driver: follows the ideal line at the speed the car can hold, looks for room beside
//! others, and does not drive into them.

use crate::car::{AIR, Car, Control, GRAVITY};
use crate::line::Line;
use crate::maths::{lerp, sqrt};
use crate::ribbon::Ribbon;
use crate::sheet::Sheet;
use netplay::glam::Vec2;

/// Who drives.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Skill {
    /// Share of the speed that the car could hold in a bend, about 0.8..1.
    pub pace: f32,
    /// How late they brake for a move and how little room they leave, 0..1.
    pub nerve: f32,
}

/// What a driver remembers between ticks.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Mind {
    /// Metres beside the ideal line where they want to be.
    pub beside: f32,
    /// Friction as a share of a dry road, as they feel it.
    pub trust: f32,
    /// The steering of a tick ago.
    pub steer: f32,
    /// Ticks that it has hardly moved though it wants to; negative: ticks left to go back.
    pub stuck: i16,
}

/// Another car, as much as a driver sees of it.
#[derive(Clone, Copy, Debug)]
pub struct Rival {
    /// Metres ahead along the road (negative: behind), metres to the right of the centre line, m/s.
    pub ahead: f32,
    pub d: f32,
    pub speed: f32,
}

/// The controls for one tick. `limit` is a speed not to exceed, such as in the pit lane.
#[allow(clippy::too_many_arguments)]
pub fn drive(
    car: &Car,
    sheet: &Sheet,
    road: &Ribbon,
    line: &Line,
    skill: &Skill,
    mind: &mut Mind,
    rivals: impl Iterator<Item = Rival>,
    friction: f32,
    limit: f32,
) -> Control {
    let v = car.speed().max(0.0);
    let (seg, t) = road.seek(car.s);
    let (own_line, ..) = line.at(seg, t);
    mind.trust = friction;

    // Against a wall or another car: back, away from it, and on.
    if mind.stuck < 0 {
        mind.stuck += 1;
        let ahead = road.heading(usize::from(car.seg), 0.5);
        let nose = car.forward();
        let askew = Vec2::new(nose.x, nose.z).perp_dot(ahead);
        return Control {
            steer: -(askew * 2.0).clamp(-1.0, 1.0),
            throttle: 0.35,
            reverse: true,
            ..Control::default()
        };
    }
    mind.stuck = if v < 1.5 && limit > 2.0 {
        mind.stuck + 1
    } else {
        0
    };
    if mind.stuck > 110 {
        mind.stuck = -80;
    }

    // Room: where others are, and where to go instead.
    let wide = 2.0 * sheet.half.x + lerp(1.1, 0.5, skill.nerve);
    let mut want = 0.0_f32;
    let mut hold = f32::MAX;
    let mut beside_left = f32::MIN;
    let mut beside_right = f32::MAX;
    let long = 2.0 * sheet.half.z;
    for r in rivals {
        if r.ahead > -long && r.ahead < long + 1.0 {
            // Side by side: stay on this side.
            if r.d < car.d {
                beside_left = beside_left.max(r.d + wide);
            } else {
                beside_right = beside_right.min(r.d - wide);
            }
            continue;
        }
        if r.ahead <= 0.0 || r.ahead > 90.0 {
            continue;
        }
        let closing = v - r.speed;
        let room = r.ahead - long;
        let soon = closing > 0.3 && room < closing * 3.0 + 6.0;
        let place = road.seek(car.s + r.ahead);
        let (there, ..) = line.at(place.0, place.1);
        let (left, right) = road.edges(place.0, place.1);
        let meet = (car.d - r.d).abs() < wide;
        if soon || room < 0.35 * v {
            // The side with more room, preferring the one it is on already.
            let to_left = r.d - wide + left.width - sheet.half.x;
            let to_right = right.width - sheet.half.x - r.d - wide;
            let lean = if car.d < r.d { 1.5 } else { -1.5 };
            let target = if to_left + lean > to_right {
                r.d - wide
            } else {
                r.d + wide
            };
            if to_left.max(to_right) > 0.0 {
                want = target - there;
            }
            if meet {
                // Not into the back of it: a speed from which it can still slow down to theirs.
                let calm = lerp(5.0, 14.0, skill.nerve);
                let safe = (room - 1.5 - 0.06 * v).max(0.0);
                hold = hold.min(r.speed + sqrt(2.0 * calm * safe) * 0.7);
            }
        }
    }
    // Slowly back to the line, faster away from trouble.
    let rate = if want == 0.0 { 0.9 } else { 4.0 } * netplay::DT * (0.3 + v / 60.0).min(1.3);
    mind.beside += (want - mind.beside).clamp(-rate, rate);

    // Where to look: further ahead when fast.
    let look = 5.0 + 0.24 * v;
    let place = road.seek(car.s + look);
    let (there, ..) = line.at(place.0, place.1);
    let (left, right) = road.edges(place.0, place.1);
    let edge = sheet.half.x + 0.15;
    let mut d = there + mind.beside;
    // Both would leave no room: the middle.
    if beside_left > beside_right {
        d = 0.5 * (beside_left + beside_right);
    } else {
        d = d.max(beside_left).min(beside_right);
    }
    let d = d.clamp(edge - left.width, right.width - edge);
    let (aim, _) = road.at(car.s + look, d);

    // Steer on the arc through that point.
    let to = Vec2::new(
        (aim - car.pos).dot(car.right()),
        (aim - car.pos).dot(car.forward()),
    );
    let bend = 2.0 * to.x / to.length_squared().max(1.0);
    let turning = -car.spin.dot(car.up());
    let hold_g = sheet.tyre.mu[0] * (GRAVITY + 0.5 * AIR * sheet.lift[0] * v * v / sheet.mass);
    let needed = sheet.wheelbase() * hold_g / (v * v).max(1.0);
    let full = (needed + 1.15 * sheet.tyre.peak[1]).min(sheet.max_steer);
    // The angle for the arc, and more while the car turns less than it should.
    let less = bend - turning / v.max(6.0);
    let angle = bend * sheet.wheelbase() + less * (0.5 + 0.045 * v) * 1.6;
    let mut steer = (angle / full).clamp(-1.0, 1.0);
    steer = mind.steer + (steer - mind.steer).clamp(-0.12, 0.12);
    mind.steer = steer;

    // Speed: what the line allows here and a moment ahead, and the pedal that gets there.
    let grip = sqrt(friction);
    let off = (car.d - own_line).abs();
    let (near_left, near_right) = road.edges(seg, t);
    // Carried out of the bend: slower with every metre, to have grip left for the way back.
    let out = (car.d - near_right.width).max(-near_left.width - car.d) + sheet.half.x;
    let careful = skill.pace
        * grip
        * (1.0 - 0.012 * (off - 0.5).clamp(0.0, 6.0))
        * (1.0 - 0.12 * out.clamp(0.0, 3.5));
    let may = |far: f32| {
        let (seg, t) = road.seek(car.s + far);
        line.at(seg, t).1 * careful
    };
    let reach = 2.0 + 0.18 * v;
    let soon = may(reach);
    let target = may(0.05 * v).min(hold).min(limit);
    let over = v - target;
    let slowing = (v * v - soon * soon) / (2.0 * reach);
    // m/s^2 at the full pedal.
    let pedal = 2.0 * (sheet.brake[0] + sheet.brake[1]) / sheet.wheel_radius / sheet.mass;
    let air = 0.5 * AIR * sheet.drag[0] * v * v / sheet.mass;
    let slide = car.slide().abs();
    let mut throttle = (0.6 - over * 0.45).clamp(0.0, 1.0);
    if slide > 0.12 {
        throttle *= 1.0 - ((slide - 0.12) * 5.0).min(0.9);
    }
    let needed = if slowing > air + 1.0 && over > -1.0 {
        (slowing - air) / pedal
    } else {
        0.0
    };
    let brake = (needed + (over - 0.5).max(0.0) * 0.12).clamp(0.0, 1.0);
    if brake > 0.02 {
        throttle = 0.0;
    }
    // The store is worth most out of slow bends; what is there beyond a reserve goes on the straights.
    let share = car.store / sheet.store.max(1.0);
    let worth = v < 45.0 + 60.0 * share;
    let straight = steer.abs() < 0.12 && line.at(seg, t).2.abs() < 0.0015;
    Control {
        steer,
        throttle,
        brake,
        open: straight && throttle > 0.9 && v > 40.0 && friction > 0.9,
        push: throttle > 0.95 && slide < 0.08 && v > 18.0 && worth,
        ..Control::default()
    }
}
