//! One rover: a box on four suspension rays.

use crate::{Solids, World, level::Mount};
use netplay::{
    Reader, Writer,
    glam::{Quat, Vec3},
    solid::Capsule,
};

/// Half the box, without wheels: x right, y up, z back.
pub const HALF: Vec3 = Vec3::new(0.3, 0.14, 0.42);
/// The dome with camera and weapon, above the middle of the box.
pub const DOME: f32 = 0.34;

pub const WHEEL_RADIUS: f32 = 0.09;
/// Where the suspensions start, in the body: FL FR RL RR. A wheel's centre is `wheels` below.
pub const MOUNTS: [Vec3; 4] = [
    Vec3::new(-0.3, 0.0, -0.32),
    Vec3::new(0.3, 0.0, -0.32),
    Vec3::new(-0.3, 0.0, 0.32),
    Vec3::new(0.3, 0.0, 0.32),
];

const MASS: f32 = 18.0;
/// Of the box, about its own axes.
const INERTIA: Vec3 = Vec3::new(1.18, 1.6, 0.66);
const GRAVITY: f32 = 9.81;
const SUBSTEPS: u32 = 2;
/// Suspension length with no load; it rests 6 cm shorter, the box 0.2 m off the floor.
const DROOP: f32 = 0.31;
const SPRING: f32 = 735.0;
const DAMPER: f32 = 92.0;

/// The body collides as three balls along its length, a little above the floor when at rest.
const BALLS: [f32; 3] = [-0.13, 0.0, 0.13];
const RADIUS: f32 = 0.29;
/// Contacts are noticed this early, so that leaning on a wall is seen on every step.
const MARGIN: f32 = 0.01;
/// Against each other two rovers are rounder and shorter than against walls, to the outline of what
/// is drawn: 0.7 m wide over the wheels, 0.87 m long. A capsule lying along each.
const BUMPER: f32 = 0.35;
const SPINE: f32 = 0.085;
/// Further apart in height than this, one is upstairs.
const TALL: f32 = 0.6;
/// Most a rover gives way in one substep, should a late picture of the other put them deep into
/// each other.
const GIVE: f32 = 0.1;
/// Running into something faster than this is reported.
const IMPACT: f32 = 3.0;

const TOP: f32 = 7.0;
const REVERSE: f32 = 4.0;
const ACCEL: f32 = 6.3;
const BRAKE: f32 = 20.0;
const GRIP: f32 = 30.0;
const YAW_RATE: f32 = 2.6;
const YAW_ACCEL: f32 = 25.0;
const RIGHTING: f32 = 30.0;
const TILT_DAMPING: f32 = 5.0;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Rover {
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    pub ang_vel: Vec3,
    /// Length of each suspension in 1/500 m: FL FR RL RR.
    pub wheels: [u8; 4],
}

impl Rover {
    pub fn at(start: Mount) -> Self {
        let yaw = f32::from(start.yaw) * (core::f32::consts::TAU / 65536.0);
        Self {
            pos: start.pos,
            rot: Quat::from_rotation_y(yaw),
            wheels: [125; 4],
            ..Self::default()
        }
    }

    pub fn dome(&self) -> Vec3 {
        self.pos + self.rot * Vec3::Y * DOME
    }

    /// Which way is away from `other`, level with the floor, and how deep the two are in each
    /// other (negative: apart).
    fn against(&self, other: &Rover) -> Option<(Vec3, f32)> {
        let flat = |v: Vec3| Vec3::new(v.x, 0.0, v.z);
        let between = self.pos - other.pos;
        if between.y.abs() > TALL || flat(between).length_squared() > 1.0 {
            return None;
        }
        let spine = |r: &Rover| flat(r.rot * Vec3::Z).normalize_or_zero() * SPINE;
        let (u, v, w) = (spine(self), spine(other), flat(between));
        // closest points of the two spines, each from -1 to 1
        let (a, b, c) = (u.length_squared(), u.dot(v), v.length_squared());
        let (d, e) = (u.dot(w), v.dot(w));
        let det = a * c - b * b;
        let share = |top: f32, bottom: f32| {
            if bottom > 1e-9 {
                (top / bottom).clamp(-1.0, 1.0)
            } else {
                0.0
            }
        };
        let s = share(b * e - c * d, det);
        let t = share(e + b * s, c);
        let s = share(b * t - d, a);
        let way = w + u * s - v * t;
        let far = way.length();
        // right on top of each other: any way will do
        let normal = way.try_normalize().unwrap_or(Vec3::X);
        Some((normal, 2.0 * BUMPER - far))
    }

    /// Gives up the speed towards `other`. One that drives away can be followed; nobody is
    /// pushed.
    fn yield_to(&mut self, other: &Rover, normal: Vec3) {
        let floor = other.vel.dot(normal).min(0.0);
        self.vel -= normal * (self.vel.dot(normal) - floor).min(0.0);
    }

    /// One tick: `x` steers right, `y` drives forward, both -1..1. `other` is in the way: only this
    /// rover gives way, so the one that stands is never pushed into anything. Returns the solid and the
    /// direction of travel when the rover runs into something hard enough to break glass.
    pub fn step(
        &mut self,
        level: &Solids,
        world: &World,
        other: Option<&Rover>,
        x: f32,
        y: f32,
        dt: f32,
    ) -> Option<(usize, Vec3)> {
        let input = |v: f32| {
            if v.is_finite() {
                v.clamp(-1.0, 1.0)
            } else {
                0.0
            }
        };
        let (x, y) = (input(x), input(y));
        let h = dt / SUBSTEPS as f32;
        let mut impact = None;
        let mut hardest = IMPACT;
        for _ in 0..SUBSTEPS {
            let mut walls = [Vec3::ZERO; BALLS.len()];
            for (ball, wall) in BALLS.into_iter().zip(&mut walls) {
                let shape = Capsule {
                    pos: self.pos + self.rot * Vec3::new(0.0, 0.0, ball),
                    half: 0.0,
                    radius: RADIUS + MARGIN,
                };
                let Some(c) = level.overlap(&shape, |i| world.open(i)) else {
                    continue;
                };
                self.pos += c.normal * (c.depth - MARGIN).max(0.0);
                let into = -self.vel.dot(c.normal);
                if into > hardest {
                    hardest = into;
                    impact = Some((c.solid, self.vel.normalize_or_zero()));
                }
                self.vel += c.normal * into.max(0.0);
                if c.normal.y.abs() < 0.6 {
                    *wall = c.normal;
                }
            }
            let touch = other.and_then(|o| {
                let (normal, depth) = self.against(o)?;
                (depth > -MARGIN).then_some((o, normal))
            });
            let mut blocks = [Vec3::ZERO; BALLS.len() + 1];
            blocks[..BALLS.len()].copy_from_slice(&walls);
            if let Some((o, normal)) = touch {
                self.yield_to(o, normal);
                // the wheels drive along one that stands, like along a wall
                if o.vel.dot(normal) > -0.5 {
                    blocks[BALLS.len()] = normal;
                }
            }
            self.forces(level, world, x, y, h, &blocks);
            for n in walls {
                self.vel -= n * self.vel.dot(n).min(0.0);
            }
            if let Some((o, normal)) = touch {
                self.yield_to(o, normal);
            }
            self.vel = self.vel.clamp_length_max(20.0);
            self.ang_vel = self.ang_vel.clamp_length_max(12.0);
            self.pos += self.vel * h;
            self.rot = (Quat::from_scaled_axis(self.ang_vel * h) * self.rot).normalize();
            // after moving, so that no overlap is left for the other one to find
            if let Some(o) = other
                && let Some((normal, depth)) = self.against(o)
                && depth > 0.0
            {
                self.pos += normal * depth.min(GIVE);
                self.yield_to(o, normal);
            }
        }
        impact
    }

    /// Gravity, suspension, the upright torque and the drive.
    fn forces(&mut self, level: &Solids, world: &World, x: f32, y: f32, h: f32, walls: &[Vec3]) {
        let up = self.rot * Vec3::Y;
        let (vel, ang_vel) = (self.vel, self.ang_vel);
        self.vel.y -= GRAVITY * h;

        let mut ground = Vec3::ZERO;
        let mut grounded = 0;
        let mut torque = Vec3::ZERO;
        for (mount, wheel) in MOUNTS.into_iter().zip(&mut self.wheels) {
            let arm = self.rot * mount;
            let mut length = DROOP;
            let reach = DROOP + WHEEL_RADIUS;
            if let Some(hit) = level.ray(self.pos + arm, -up, reach, |i| world.open(i))
                && hit.normal.dot(up) > 0.5
            {
                length = (hit.t - WHEEL_RADIUS).max(0.0);
                let closing = (vel + ang_vel.cross(arm)).dot(hit.normal);
                let push = hit.normal * (SPRING * (DROOP - length) - DAMPER * closing).max(0.0);
                self.vel += push * (h / MASS);
                torque += arm.cross(push);
                ground += hit.normal;
                grounded += 1;
            }
            *wheel = (length * 500.0 + 0.5) as u8;
        }
        self.ang_vel += self.rot * ((self.rot.conjugate() * torque) / INERTIA) * h;

        let ground = ground.normalize_or_zero();
        // towards the slope it stands on, else towards the sky
        let level_up = if ground.y > 0.8 { ground } else { Vec3::Y };
        let mut tilt = up.cross(level_up);
        if up.dot(level_up) < 0.0 {
            tilt = tilt.try_normalize().unwrap_or(self.rot * Vec3::Z);
        }
        let spin = self.ang_vel.dot(up);
        let tumble = self.ang_vel - up * spin;
        self.ang_vel += (tilt * RIGHTING - tumble * TILT_DAMPING) * h;

        if grounded == 0 {
            return;
        }
        let traction = (grounded as f32 * 0.5).min(1.0);
        let turn = (-x * YAW_RATE - spin).clamp(-YAW_ACCEL * h, YAW_ACCEL * h);
        self.ang_vel += up * turn * traction;

        let ahead = self.rot * Vec3::NEG_Z;
        let mut ahead = (ahead - ground * ahead.dot(ground)).normalize_or_zero();
        let going = if y != 0.0 { y } else { self.vel.dot(ahead) };
        // pushing into a wall, the wheels drive along it
        for &n in walls {
            if ahead.dot(n) * going < 0.0 {
                ahead -= n * ahead.dot(n);
            }
        }
        let share = ahead.length();
        let Some(ahead) = ahead.try_normalize() else {
            return;
        };
        let right = ahead.cross(ground).normalize_or_zero();
        let speed = self.vel.dot(ahead);
        let target = y * if y > 0.0 { TOP } else { REVERSE } * share;
        let (goal, rate) = if speed * target < 0.0 {
            (0.0, BRAKE)
        } else if target.abs() < speed.abs() {
            (target, BRAKE)
        } else {
            (target, ACCEL)
        };
        let limit = rate * traction * h;
        self.vel += ahead * (goal - speed).clamp(-limit, limit);
        let limit = GRIP * traction * h;
        self.vel -= right * self.vel.dot(right).clamp(-limit, limit);
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.vec3(self.pos);
        w.quat(self.rot);
        w.vec3(self.vel);
        w.vec3(self.ang_vel);
        w.bytes(&self.wheels);
    }

    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        Some(Self {
            pos: r.vec3()?,
            rot: r.quat()?,
            vel: r.vec3()?,
            ang_vel: r.vec3()?,
            wheels: r.take()?,
        })
    }
}

#[cfg(test)]
mod tests {
    extern crate std;
    use super::*;
    use crate::level::{MEZZANINE, ROOMS, ROVERS, museum};
    use netplay::DT;
    use std::println;

    fn run(rover: &mut Rover, level: &Solids, x: f32, y: f32, ticks: u32) {
        for _ in 0..ticks {
            rover.step(level, &World::default(), None, x, y, DT);
        }
    }

    /// Standing at `pos`, facing `yaw` degrees (0 is north, 90 west).
    fn placed(level: &Solids, pos: Vec3, yaw: f32) -> Rover {
        let mut rover = Rover::at(ROVERS[0]);
        rover.pos = pos;
        rover.rot = Quat::from_rotation_y(yaw.to_radians());
        run(&mut rover, level, 0.0, 0.0, 60);
        rover
    }

    fn forward(r: &Rover) -> Vec3 {
        r.rot * Vec3::NEG_Z
    }

    #[test]
    fn rover_rests_level_and_still() {
        let level = museum();
        let mut r = Rover::at(ROVERS[0]);
        run(&mut r, &level, 0.0, 0.0, 60);
        let before = r;
        run(&mut r, &level, 0.0, 0.0, 60);
        println!("rest: height {} wheels {:?}", r.pos.y, r.wheels);
        assert!((r.pos - before.pos).length() < 0.01);
        assert!((r.rot * Vec3::Y).y > 0.999);
        assert!((r.pos.y - 0.34).abs() < 0.02);
    }

    #[test]
    fn rover_top_speed_and_stop() {
        let level = museum();
        // south along the atrium's east side
        let mut r = placed(&level, Vec3::new(2.0, 0.34, -10.0), 180.0);
        let mut to_five = 0;
        while r.vel.length() < 5.0 {
            run(&mut r, &level, 0.0, 1.0, 1);
            to_five += 1;
            assert!(to_five < 120);
        }
        run(&mut r, &level, 0.0, 1.0, 60);
        let top = r.vel.length();
        let from = r.pos;
        run(&mut r, &level, 0.0, 0.0, 60);
        let stop = (r.pos - from).length();
        println!(
            "top {top} m/s, 5 m/s after {} s, stop {stop} m",
            to_five as f32 * DT
        );
        assert!((top - 7.0).abs() < 0.1);
        assert!((0.7..0.9).contains(&(to_five as f32 * DT)));
        assert!((1.0..1.4).contains(&stop));
        assert!(r.vel.length() < 0.01);
        run(&mut r, &level, 0.0, -1.0, 45);
        let back = -r.vel.dot(forward(&r));
        println!("reverse {back} m/s");
        assert!((back - 4.0).abs() < 0.1);
    }

    #[test]
    fn rover_turns_on_the_spot() {
        let level = museum();
        let mut r = placed(&level, Vec3::new(2.0, 0.34, -6.0), 0.0);
        let from = r.pos;
        run(&mut r, &level, 1.0, 0.0, 20);
        // facing north, a right turn heads east
        assert!(forward(&r).x > 0.3);
        run(&mut r, &level, 1.0, 0.0, 40);
        println!("yaw rate {}", r.ang_vel.y);
        assert!((r.ang_vel.y + 2.6).abs() < 0.1);
        assert!((r.pos - from).length() < 0.05);
    }

    #[test]
    fn rover_climbs_the_ramp() {
        let level = museum();
        let mut r = placed(&level, Vec3::new(4.6, 0.34, 4.5), 0.0);
        let mut slowest = f32::MAX;
        for _ in 0..240 {
            run(&mut r, &level, 0.0, 1.0, 1);
            if (-10.0..0.0).contains(&r.pos.z) {
                slowest = slowest.min(r.vel.length());
            }
            if r.pos.z < -12.3 {
                break;
            }
        }
        run(&mut r, &level, 0.0, 0.0, 90);
        println!("ramp: slowest {slowest} m/s, ends at {}", r.pos);
        assert!(slowest > 4.0);
        assert!(ROOMS[MEZZANINE].contains(r.pos));
    }

    #[test]
    fn rover_parks_on_the_ramp() {
        let level = museum();
        for yaw in [0.0, 90.0, 180.0, 37.0] {
            let mut r = placed(&level, Vec3::new(4.6, 2.5, -4.5), yaw);
            let from = r.pos;
            run(&mut r, &level, 0.0, 0.0, 600);
            println!("parked at {yaw}: moved {} m", (r.pos - from).length());
            assert!((r.pos - from).length() < 0.01);
            assert!((r.rot * Vec3::Y).y > 0.9);
        }
    }

    #[test]
    fn rover_does_not_stick_to_walls() {
        let level = museum();
        // into the north wall of the corridor, head on and at angles
        for yaw in [0.0, 20.0, 45.0, -70.0] {
            let mut r = placed(&level, Vec3::new(0.0, 0.34, -13.3), yaw);
            let mut hit = false;
            for _ in 0..90 {
                hit |= r
                    .step(&level, &World::default(), None, 0.0, 1.0, DT)
                    .is_some();
                assert!(r.pos.z > -15.0 + 0.27, "through at {yaw}: {}", r.pos);
            }
            println!(
                "wall at {yaw}: along it {} m/s, reported {hit}",
                r.vel.x.abs()
            );
            if yaw == 45.0 {
                assert!(r.vel.x.abs() > 4.0);
            }
            run(&mut r, &level, 1.0, 0.0, 72);
            let from = r.pos;
            run(&mut r, &level, 0.0, 1.0, 40);
            assert!((r.pos - from).length() > 1.0, "stuck at {yaw}");
        }
    }

    #[test]
    fn rover_reports_hard_hits() {
        let level = museum();
        let mut r = placed(&level, Vec3::new(0.0, 0.34, -13.3), 90.0);
        r.rot = Quat::from_rotation_y(0.0);
        r.vel = Vec3::new(0.0, 0.0, -7.0);
        let mut found = None;
        for _ in 0..30 {
            found = found.or(r.step(&level, &World::default(), None, 0.0, 1.0, DT));
        }
        let (solid, dir) = found.unwrap();
        assert!(solid < level.solids().len() && dir.z < -0.9);
    }

    #[test]
    fn rover_fits_through_a_door() {
        let level = museum();
        // atrium to the corridor, a little off centre
        let mut r = placed(&level, Vec3::new(0.6, 0.34, -8.0), 0.0);
        run(&mut r, &level, 0.0, 1.0, 75);
        assert!(r.pos.z < -12.0, "{}", r.pos);
    }

    #[test]
    fn rover_rights_itself() {
        let level = museum();
        let starts = [
            (Quat::from_rotation_z(core::f32::consts::PI), Vec3::ZERO),
            (Quat::from_rotation_x(core::f32::consts::PI), Vec3::ZERO),
            (Quat::from_rotation_x(2.0), Vec3::new(9.0, 5.0, -7.0)),
        ];
        for (rot, spin) in starts {
            let mut r = Rover::at(ROVERS[0]);
            (r.pos, r.rot, r.ang_vel) = (Vec3::new(0.0, 6.0, -6.0), rot, spin);
            let mut last_tipped = 0;
            for t in 0..300 {
                run(&mut r, &level, 0.0, 0.0, 1);
                if (r.rot * Vec3::Y).y < 0.95 {
                    last_tipped = t;
                }
            }
            println!("upright after {} s", last_tipped as f32 * DT);
            assert!(last_tipped < 120);
            assert!(r.pos.y < 0.4 && r.vel.length() < 0.05);
        }
    }

    fn soak(level: &Solids) -> ([Rover; 2], f32) {
        let mut rovers = ROVERS.map(Rover::at);
        let mut seed = 1u32;
        let mut random = move || {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            (seed >> 8) as f32 / (1 << 23) as f32 - 1.0
        };
        let mut input = [(0.0, 0.0); 2];
        let mut upright = 0;
        for tick in 0..20_000 {
            for (r, input) in rovers.iter_mut().zip(&mut input) {
                if tick % 30 == 0 {
                    // mostly forward, so that they get around
                    *input = (random(), random() + 0.5);
                }
                r.step(level, &World::default(), None, input.0, input.1, DT);
                let p = r.pos;
                assert!(p.is_finite() && r.rot.is_finite() && r.vel.is_finite());
                assert!(p.x.abs() < 20.0 && p.z.abs() < 15.0, "{p} at {tick}");
                assert!((-0.1..8.0).contains(&p.y), "{p} at {tick}");
                upright += u32::from((r.rot * Vec3::Y).y > 0.7);
            }
        }
        (rovers, upright as f32 / 40_000.0)
    }

    #[test]
    fn rover_soak_is_repeatable() {
        let level = museum();
        let start = std::time::Instant::now();
        let (a, upright) = soak(&level);
        let each = start.elapsed().as_secs_f64() * 1e6 / 40_000.0;
        println!(
            "upright {upright}, {each} us per step, ends {} {}",
            a[0].pos, a[1].pos
        );
        assert!(upright >= 0.95);
        assert_eq!(soak(&level).0, a);
    }
}
