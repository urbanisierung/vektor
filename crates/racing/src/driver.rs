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
    /// On which side it is going past the car ahead: -1 left, 1 right, 0 behind it.
    pub side: i8,
    /// Ticks for which it does not change its mind about that.
    pub firm: u8,
    /// The side it has taken against an attack, once before every bend.
    pub guard: i8,
    /// The rules of a game set it: lets faster ones by, off the ideal line.
    pub yields: bool,
}

/// Of the speed, beside another car: no lane is as round as the ideal line, and a slide would hit somebody.
const SHARED: f32 = 0.92;
/// At most so many others are looked at.
const NEAR: usize = 24;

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

    // Where to look: further ahead when fast.
    let look = 5.0 + 0.24 * v;
    let place = road.seek(car.s + look);
    let (there, ..) = line.at(place.0, place.1);
    let (left, right) = road.edges(place.0, place.1);
    let edge = sheet.half.x + 0.15;
    let (mut low, mut high) = (edge - left.width, right.width - edge);

    let mut near = [Rival {
        ahead: 0.0,
        d: 0.0,
        speed: 0.0,
    }; NEAR];
    let mut count = 0;
    for r in rivals
        .filter(|r| r.ahead > -140.0 && r.ahead < 110.0)
        .take(NEAR)
    {
        near[count] = r;
        count += 1;
    }
    let near = &near[..count];
    let long = 2.0 * sheet.half.z;
    let air = lerp(0.95, 0.5, skill.nerve);
    let wide = 2.0 * sheet.half.x + air;

    // Beside the road, slow, and others come: wait.
    let (l, r) = road.edges(seg, t);
    let beyond = car.d > r.width || car.d < -l.width;
    let comes = |r: &Rival| r.ahead < 5.0 && r.speed > 15.0 && -r.ahead < 2.5 * (r.speed - v);
    if beyond && v < 12.0 && limit > 2.0 && near.iter().any(comes) {
        mind.stuck = 0;
        return Control {
            brake: 1.0,
            ..Control::default()
        };
    }

    // The next bend that has to be braked for: how far, and which way it goes.
    let (mut bend_in, mut inside) = (f32::MAX, 0.0);
    let mut far = 0.0;
    while far < 300.0 {
        let at = road.seek(car.s + far);
        let (_, may, curve) = line.at(at.0, at.1);
        if bend_in == f32::MAX && may * skill.pace < 0.93 * v {
            bend_in = far;
        }
        if bend_in < f32::MAX && curve.abs() > 0.005 {
            inside = curve.signum();
            break;
        }
        far += 15.0;
    }
    let turning_in = bend_in < 0.25 * v;

    // Side by side: the road is shared in the middle between the two, and nobody crosses it.
    let abreast = |r: &Rival| {
        let closing = v - r.speed;
        r.ahead.abs() < long + 0.4 + (closing * r.ahead.signum() * 0.25).clamp(0.0, 4.0)
            && (r.d - car.d).abs() > 1.2 * sheet.half.x
    };
    let mut squeezed = false;
    for r in near.iter().filter(|r| abreast(r)) {
        let need = edge + sheet.half.x + 0.5 * air;
        let middle = (0.5 * (car.d + r.d))
            .max(need - left.width)
            .min(right.width - need);
        let keep = sheet.half.x + 0.5 * air;
        if r.d < car.d {
            low = low.max(middle + keep);
        } else {
            high = high.min(middle - keep);
        }
        squeezed = true;
    }

    // Past the next one ahead: is there a lane, and on which side?
    let mut want = 0.0_f32;
    let ahead = near
        .iter()
        .filter(|r| r.ahead > 0.5 * long && !abreast(r))
        .fold(None, |best: Option<&Rival>, r| match best {
            Some(b) if b.ahead < r.ahead => best,
            _ => Some(r),
        });
    mind.firm = mind.firm.saturating_sub(1);
    let mut passing = 0.0;
    if let Some(f) = ahead {
        let closing = v - f.speed;
        let room = f.ahead - long;
        let at = road.seek(car.s + f.ahead);
        let (l, r) = road.edges(at.0, at.1);
        let lane = |side: f32| {
            let d = f.d + side * (wide + 0.25);
            let fits = d > edge - l.width && d < r.width - edge;
            let free = |o: &Rival| {
                (o.ahead - f.ahead).abs() > 2.4 * long
                    || (o.d - d).abs() > wide - 0.1
                    || o.ahead == f.ahead
            };
            (fits && near.iter().filter(|o| o.ahead > 0.0).all(free)).then_some(d)
        };
        let slow = f.speed < 0.7 * v;
        // From the slipstream, or with more speed; not into a bend that comes too soon.
        let chance = slow
            || v > 38.0
                && (closing > lerp(2.5, 0.8, skill.nerve) && room < closing * 3.2 + 4.0
                    || car.draft > 0.25 && room < 0.16 * v && closing > -0.5)
                && !turning_in;
        if mind.side == 0 && chance && mind.firm == 0 && !mind.yields {
            let first = if bend_in < 260.0 && inside != 0.0 {
                inside
            } else if car.d < f.d {
                -1.0
            } else {
                1.0
            };
            // Round the outside only with clearly more speed.
            let second = if closing > 4.0 || slow || bend_in > 260.0 {
                lane(-first).map(|_| -first)
            } else {
                None
            };
            if let Some(side) = lane(first).map(|_| first).or(second) {
                (mind.side, mind.firm) = (side as i8, 40);
            }
        }
        if mind.side != 0 {
            passing = f32::from(mind.side);
            match lane(passing) {
                // Not beside it when the bend begins: back behind it.
                Some(d) if !(turning_in && room > 0.0 && !slow) => want = d - there,
                _ => (mind.side, mind.firm, passing) = (0, 30, 0.0),
            }
        }
    } else if mind.firm == 0 && !squeezed {
        mind.side = 0;
    }

    // Against an attack: the inside, once, and early enough.
    if bend_in < 60.0 || bend_in > 290.0 {
        if !squeezed {
            mind.guard = 0;
        }
    } else if mind.guard == 0 && want == 0.0 && !squeezed && inside != 0.0 {
        let attacks = |r: &Rival| {
            r.ahead < -long
                && r.ahead > -long - 14.0
                && r.speed > v + 1.0
                && inside * (r.d - car.d) > -1.0
        };
        if skill.nerve > 0.4 && bend_in > 110.0 && near.iter().any(attacks) {
            mind.guard = inside as i8;
        }
    }
    if mind.guard != 0 && want == 0.0 {
        let side = f32::from(mind.guard);
        let open = if side < 0.0 { left.width } else { right.width };
        want = side * (open - edge - 2.2) - there;
    }
    if mind.yields {
        let side = if there > 0.0 { -1.0 } else { 1.0 };
        want = side * (if side < 0.0 { left.width } else { right.width } - edge) - there;
    }

    // Slowly back to the line, faster away from trouble.
    let rate = if want == 0.0 {
        1.1
    } else if passing != 0.0 {
        5.0
    } else {
        3.0
    };
    let rate = rate * netplay::DT * (0.3 + v / 60.0).min(1.3);
    mind.beside += (want - mind.beside).clamp(-rate, rate);

    let mut d = there + mind.beside;
    // Both would leave no room: the middle.
    d = if low > high {
        0.5 * (low + high)
    } else {
        d.clamp(low, high)
    };
    if squeezed {
        mind.beside = d - there;
    }
    let mut d = d.clamp(edge - left.width, right.width - edge);
    // Slow after a mistake, and others come: stay on this side until they are by.
    let (_, may_here, _) = line.at(seg, t);
    let faster = |r: &Rival| r.ahead < 0.0 && -r.ahead < 3.0 * (r.speed - v);
    if v < 0.62 * may_here.min(75.0) && near.iter().any(faster) {
        d = if beyond {
            car.d
        } else {
            car.d.clamp(edge - left.width, right.width - edge)
        };
        mind.beside = d - there;
    }

    // Not into the back of anybody: a speed from which it can still slow down to theirs.
    let mut hold = f32::MAX;
    for r in near.iter().filter(|r| r.ahead > 0.5 * long && !abreast(r)) {
        let room = r.ahead - long;
        // Where the two will be when it gets there: in between, both still move across.
        let when = (r.ahead / look).clamp(0.0, 1.0);
        let mine = lerp(car.d, d, when);
        if (mine - r.d).abs() > wide - 0.25 && (car.d - r.d).abs() > wide - 0.25 {
            continue;
        }
        let calm = lerp(7.0, 15.0, skill.nerve);
        let safe = room - 0.6 - lerp(0.07, 0.035, skill.nerve) * v;
        hold = hold.min(if safe > 0.0 {
            sqrt(r.speed.max(0.0) * r.speed.max(0.0) + 2.0 * calm * safe)
        } else {
            (r.speed + 1.5 * safe).max(0.0)
        });
    }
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
        * (1.0 - 0.013 * (off - 0.5).clamp(0.0, 7.0))
        * (1.0 - 0.12 * out.clamp(0.0, 3.5))
        * if squeezed { SHARED } else { 1.0 };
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
