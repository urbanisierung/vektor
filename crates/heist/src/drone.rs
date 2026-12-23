//! One drone: an arcade quadcopter. A velocity controller picks a tilt, a PD controller flies the
//! body there, and the tilt is what moves it sideways.

use crate::{Solids, World, button, level::Mount};
use netplay::{
    Input, Reader, Writer,
    glam::{Quat, Vec3},
    solid::Capsule,
};

pub const RADIUS: f32 = 0.28;
/// Ticks in sight until the alarm goes off.
pub const SEEN: u8 = 15;
/// Ticks of cloak, and until the next one.
pub const CLOAK: u8 = 180;
pub const RECHARGE: u16 = 720;
const SPEED: f32 = 9.0;
const CLIMB: f32 = 5.0;
/// Wished acceleration per m/s of velocity error.
const GAIN: f32 = 16.0;
const ACCEL: f32 = 16.0;
const BRAKE: f32 = 36.0;
const LIFT_GAIN: f32 = 9.0;
const LIFT: f32 = 20.0;
/// Horizontal m/s^2 per unit of the up axis' horizontal part: 34 at 35 degrees.
const PULL: f32 = 34.0 / 0.573_576_4;
/// Sine of the largest tilt, 38 degrees.
const MAX_TILT: f32 = 0.615_661_5;
/// Natural frequency of the attitude controller, rad/s.
const STIFF: f32 = 45.0;
const MAX_SPIN: f32 = 30.0;
/// How far the body lags behind a wished tilt, in seconds. Looking this far ahead keeps the
/// velocity controller from overshooting.
const LAG: f32 = 0.045;
const MAX_SPEED: f32 = 19.0;
const BOUNCE: f32 = 0.3;
/// Slower impacts neither bounce nor count.
const SOFT: f32 = 1.0;
const GRAVITY: f32 = 9.8;

/// The hardest impact of a tick.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bump {
    pub solid: usize,
    /// Speed into the surface, m/s.
    pub speed: f32,
    pub normal: Vec3,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Drone {
    /// Flying. A drone that was shot down keeps its place but not this.
    pub alive: bool,
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    /// Angular velocity, rad/s.
    pub spin: Vec3,
    pub yaw: u16,
    pub pitch: i16,
    pub health: u8,
    /// Ticks of cloak left, then ticks until the next one.
    pub cloak: u8,
    pub recharge: u16,
    /// Ticks without control after an EMP.
    pub stunned: u8,
    /// Ticks in a guard's sight; raises the alarm at SEEN.
    pub seen: u8,
}

impl Drone {
    pub fn at(start: Mount) -> Self {
        Self {
            alive: true,
            pos: start.pos,
            yaw: start.yaw,
            health: 100,
            ..Self::default()
        }
    }

    /// One tick. Returns the hardest impact above 1 m/s; damage and glass are the caller's.
    pub fn step(&mut self, level: &Solids, world: &World, input: Input, dt: f32) -> Option<Bump> {
        if !self.alive {
            return None;
        }
        (self.yaw, self.pitch) = (input.yaw, input.pitch);
        if self.cloak > 0 {
            self.cloak -= 1;
        } else {
            self.recharge = self.recharge.saturating_sub(1);
        }
        let ready = self.cloak == 0 && self.recharge == 0 && self.stunned == 0;
        if ready && input.pressed(button::SPECIAL) {
            (self.cloak, self.recharge) = (CLOAK, RECHARGE);
        }
        if self.stunned > 0 {
            self.stunned -= 1;
            self.fall(dt);
        } else {
            self.fly(input, dt);
        }
        self.collide(level, world, dt)
    }

    fn fly(&mut self, input: Input, dt: f32) {
        let heading = Quat::from_rotation_y(input.yaw_f());
        let stick = Vec3::new(f32::from(input.x), 0.0, -f32::from(input.y)) / 127.0;
        let wish = heading * stick.clamp_length_max(1.0) * SPEED;
        let lift = f32::from(u8::from(input.pressed(button::UP)))
            - f32::from(u8::from(input.pressed(button::DOWN)));

        let up = self.rot * Vec3::Y;
        let flat = Vec3::new(self.vel.x, 0.0, self.vel.z);
        let error = wish - (flat + Vec3::new(up.x, 0.0, up.z) * PULL * LAG);
        let limit = if error.dot(flat) < 0.0 { BRAKE } else { ACCEL };
        let wanted = (error * GAIN).clamp_length_max(limit);
        let lean = (wanted / PULL).clamp_length_max(MAX_TILT);
        let goal = Vec3::new(
            lean.x,
            Vec3::splat(1.0 - lean.length_squared()).sqrt().x,
            lean.z,
        );

        // Tilt and yaw errors are separate, so that turning never moves the up axis.
        let cross = up.cross(goal);
        let tilt = if up.dot(goal) < 0.0 {
            cross.normalize_or(self.rot * Vec3::X)
        } else {
            cross
        };
        let level = Quat::from_rotation_arc(Vec3::Y, up) * heading;
        let turn = level * self.rot.conjugate();
        let turn = Vec3::new(turn.x, turn.y, turn.z) * if turn.w < 0.0 { -2.0 } else { 2.0 };
        let error = tilt + up * turn.dot(up);
        self.spin = ((self.spin + error * (STIFF * STIFF * dt)) / (1.0 + 2.0 * STIFF * dt))
            .clamp_length_max(MAX_SPIN);
        self.rot = (Quat::from_scaled_axis(self.spin * dt) * self.rot).normalize();

        let up = self.rot * Vec3::Y;
        self.vel.x += up.x * PULL * dt;
        self.vel.z += up.z * PULL * dt;
        let climb = (lift * CLIMB - self.vel.y) * LIFT_GAIN;
        self.vel.y += climb.clamp(-LIFT, LIFT) * dt;

        // Come to an exact rest.
        if lift == 0.0 && self.vel.y.abs() < 0.02 {
            self.vel.y = 0.0;
        }
        if wish == Vec3::ZERO {
            let slow = self.vel.x * self.vel.x + self.vel.z * self.vel.z < 0.08 * 0.08;
            if slow && up.x * up.x + up.z * up.z < 0.03 * 0.03 {
                (self.vel.x, self.vel.z) = (0.0, 0.0);
                if up.y > 0.0 && error.length_squared() < 4e-6 && self.spin.length_squared() < 4e-3
                {
                    (self.rot, self.spin) = (heading, Vec3::ZERO);
                }
            }
        }
    }

    /// No thrust after an EMP.
    fn fall(&mut self, dt: f32) {
        self.vel.y -= GRAVITY * dt;
        self.vel *= 1.0 - 0.4 * dt;
        self.spin = (self.spin + self.rot * Vec3::new(5.0, 1.0, 3.0) * dt).clamp_length_max(3.0);
        self.rot = (Quat::from_scaled_axis(self.spin * dt) * self.rot).normalize();
    }

    fn collide(&mut self, level: &Solids, world: &World, dt: f32) -> Option<Bump> {
        let shape = Capsule {
            pos: self.pos,
            half: 0.0,
            radius: RADIUS,
        };
        let vel = self.vel.clamp_length_max(MAX_SPEED);
        let moved = level.slide(&shape, vel, dt, |i| world.open(i));
        (self.pos, self.vel) = (moved.pos, moved.vel);
        let mut hardest: Option<Bump> = None;
        for hit in &moved.hits[..moved.len] {
            let speed = -vel.dot(hit.normal);
            if speed <= SOFT {
                continue;
            }
            self.vel += hit.normal * (speed * BOUNCE - self.vel.dot(hit.normal)).max(0.0);
            if hardest.is_none_or(|b| speed > b.speed) {
                hardest = Some(Bump {
                    solid: hit.solid,
                    speed,
                    normal: hit.normal,
                });
            }
        }
        hardest
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.u8(self.alive.into());
        w.vec3(self.pos);
        w.quat(self.rot);
        w.vec3(self.vel);
        w.vec3(self.spin);
        w.u16(self.yaw);
        w.u16(self.pitch as u16);
        w.u8(self.health);
        w.u8(self.cloak);
        w.u16(self.recharge);
        w.u8(self.stunned);
        w.u8(self.seen);
    }

    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        Some(Self {
            alive: r.u8()? != 0,
            pos: r.vec3()?,
            rot: r.quat()?,
            vel: r.vec3()?,
            spin: r.vec3()?,
            yaw: r.u16()?,
            pitch: r.u16()? as i16,
            health: r.u8()?,
            cloak: r.u8()?,
            recharge: r.u16()?,
            stunned: r.u8()?,
            seen: r.u8()?,
        })
    }
}

#[cfg(test)]
mod tests {
    extern crate std;
    use super::*;
    use crate::level;
    use netplay::DT;
    use std::println;

    const AHEAD: Input = input(0, 127, 0, 0);
    const IDLE: Input = input(0, 0, 0, 0);

    const fn input(x: i8, y: i8, buttons: u16, yaw: u16) -> Input {
        Input {
            x,
            y,
            buttons,
            yaw,
            pitch: 0,
        }
    }

    fn drone(x: f32, y: f32, z: f32) -> Drone {
        Drone::at(level::Mount {
            pos: Vec3::new(x, y, z),
            yaw: 0,
        })
    }

    /// In the free line of the atrium that runs from z = 14 to -10.
    fn atrium() -> (Solids, World, Drone) {
        (level::museum(), World::default(), drone(-3.0, 6.0, 14.0))
    }

    fn run(d: &mut Drone, l: &Solids, i: Input, ticks: u32) -> Option<Bump> {
        let w = World::default();
        let mut hardest: Option<Bump> = None;
        for _ in 0..ticks {
            if let Some(b) = d.step(l, &w, i, DT)
                && hardest.is_none_or(|h| b.speed > h.speed)
            {
                hardest = Some(b);
            }
        }
        hardest
    }

    fn flat(v: Vec3) -> f32 {
        Vec3::new(v.x, 0.0, v.z).length()
    }

    #[test]
    fn reaches_top_speed_quickly() {
        let (l, _, mut d) = atrium();
        let mut to_six = 0;
        while flat(d.vel) < 6.0 {
            run(&mut d, &l, AHEAD, 1);
            to_six += 1;
            assert!(to_six <= 36);
        }
        run(&mut d, &l, AHEAD, 90 - to_six);
        println!(
            "6 m/s after {} s, top {} m/s",
            to_six as f32 * DT,
            flat(d.vel)
        );
        assert!((8.5..9.5).contains(&flat(d.vel)));
        assert!((d.pos.x + 3.0).abs() < 0.01 && (d.pos.y - 6.0).abs() < 0.01);
    }

    #[test]
    fn stops_short_and_hovers_without_swinging_back() {
        let (l, w, mut d) = atrium();
        run(&mut d, &l, AHEAD, 90);
        assert!(d.vel.z < -8.5);
        let from = d.pos;
        let mut back = 0.0_f32;
        for _ in 0..90 {
            d.step(&l, &w, IDLE, DT);
            back = back.max(d.vel.z);
        }
        let stop = (d.pos - from).length();
        println!("stops in {stop} m, swings back at {back} m/s");
        assert!((0.9..1.6).contains(&stop), "{stop}");
        assert!(back < 0.4, "{back}");
        let rest = d;
        run(&mut d, &l, IDLE, 60);
        assert_eq!(d.pos, rest.pos);
        assert_eq!((d.vel, d.spin), (Vec3::ZERO, Vec3::ZERO));
    }

    #[test]
    fn short_taps_do_not_swing_back() {
        for ticks in [2, 6, 12, 24] {
            let (l, w, mut d) = atrium();
            run(&mut d, &l, AHEAD, ticks);
            for _ in 0..90 {
                d.step(&l, &w, IDLE, DT);
                assert!(d.vel.z < 0.4, "{ticks}: {}", d.vel);
            }
            assert_eq!(d.vel, Vec3::ZERO);
        }
    }

    #[test]
    fn tilts_to_accelerate_and_brake_then_levels() {
        let (l, _, mut d) = atrium();
        run(&mut d, &l, AHEAD, 10);
        assert!((d.rot * Vec3::Y).z < -0.2);
        run(&mut d, &l, AHEAD, 80);
        assert!((d.rot * Vec3::Y).y > 0.999);
        run(&mut d, &l, IDLE, 8);
        assert!((d.rot * Vec3::Y).z > 0.35);
        run(&mut d, &l, IDLE, 82);
        assert!((d.rot * Vec3::Y).y > 0.9999);
    }

    #[test]
    fn tilt_stays_limited() {
        let (l, _, mut d) = atrium();
        let mut least = 1.0_f32;
        for i in [AHEAD, input(0, -127, 0, 0), input(127, 0, 0, 0)] {
            for _ in 0..40 {
                run(&mut d, &l, i, 1);
                least = least.min((d.rot * Vec3::Y).y);
            }
        }
        assert!(least > 0.75, "{least}");
    }

    #[test]
    fn yaw_follows_quickly_and_does_not_drift() {
        let (l, _, mut d) = atrium();
        let start = d.pos;
        for yaw in [16384, 49152, 0, 32768] {
            run(&mut d, &l, input(0, 0, 0, yaw), 9);
            let nose = d.rot * Vec3::NEG_Z;
            let want = Quat::from_rotation_y(input(0, 0, 0, yaw).yaw_f()) * Vec3::NEG_Z;
            assert!(nose.dot(want) > 0.98, "{yaw}: {nose} {want}");
        }
        assert!((d.pos - start).length() < 0.01);
    }

    #[test]
    fn climbs_and_sinks() {
        let (l, _, mut d) = atrium();
        d.pos.y = 2.0;
        run(&mut d, &l, input(0, 0, button::UP, 0), 50);
        assert!((4.5..5.5).contains(&d.vel.y));
        run(&mut d, &l, input(0, 0, button::DOWN, 0), 40);
        assert!((-5.5..-4.5).contains(&d.vel.y));
    }

    #[test]
    fn bounces_softly_off_a_wall() {
        let l = level::museum();
        let mut d = drone(-3.0, 6.0, -5.0);
        let west = input(-127, 0, 0, 0);
        let w = World::default();
        let mut bump = None;
        for _ in 0..90 {
            bump = d.step(&l, &w, west, DT);
            if bump.is_some() {
                break;
            }
        }
        let bump = bump.expect("no wall");
        assert!(bump.speed > 3.0 && bump.normal.x > 0.99, "{bump:?}");
        assert!((d.vel.x - bump.speed * BOUNCE).abs() < 0.01, "{}", d.vel);
        assert_eq!(d.health, 100);
    }

    #[test]
    fn flies_through_a_vent_while_pushing_sideways() {
        let l = level::museum();
        for side in [-80, 80] {
            let mut d = drone(-7.0, 3.2, 10.4);
            run(&mut d, &l, input(side, 127, 0, 0), 70);
            assert!(d.pos.z < 6.0, "{}", d.pos);
            assert!((-7.5..-6.5).contains(&d.pos.x), "{}", d.pos);
        }
    }

    #[test]
    fn a_stunned_drone_falls_and_recovers() {
        let (l, _, mut d) = atrium();
        d.stunned = 45;
        run(
            &mut d,
            &l,
            input(127, 127, button::UP | button::SPECIAL, 0),
            45,
        );
        assert_eq!((d.stunned, d.cloak), (0, 0));
        assert!(d.pos.y < 4.0 && d.vel.x == 0.0 && d.vel.z == 0.0, "{d:?}");
        assert!((d.rot * Vec3::Y).y < 0.99);
        run(&mut d, &l, IDLE, 90);
        assert!(
            (d.rot * Vec3::Y).y > 0.999 && d.vel.length() < 0.05,
            "{d:?}"
        );
    }

    #[test]
    fn cloak_lasts_three_seconds_then_recharges() {
        let (l, _, mut d) = atrium();
        let special = input(0, 0, button::SPECIAL, 0);
        run(&mut d, &l, special, 1);
        assert_eq!((d.cloak, d.recharge), (CLOAK, RECHARGE));
        run(&mut d, &l, special, u32::from(CLOAK) - 1);
        assert_eq!((d.cloak, d.recharge), (1, RECHARGE));
        run(&mut d, &l, IDLE, 1);
        assert_eq!((d.cloak, d.recharge), (0, RECHARGE));
        run(&mut d, &l, special, u32::from(RECHARGE) - 1);
        assert_eq!((d.cloak, d.recharge), (0, 1));
        run(&mut d, &l, special, 1);
        assert_eq!(d.cloak, CLOAK);
    }

    #[test]
    fn the_dead_stay_put() {
        let (l, _, mut d) = atrium();
        d.alive = false;
        let before = d;
        assert_eq!(run(&mut d, &l, AHEAD, 10), None);
        assert_eq!(d, before);
    }

    fn soak(l: &Solids, mut seed: u32) -> Drone {
        let w = World::default();
        let mut next = move || {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            seed >> 8
        };
        let mut d = drone(-3.0, 6.0, 0.0);
        let mut i = IDLE;
        for tick in 0..20_000 {
            if next() % 20 == 0 {
                i = input(next() as i8, next() as i8, next() as u16 & 7, next() as u16);
            }
            if next() % 4 == 0 {
                i.yaw = next() as u16;
            }
            if next() % 600 == 0 {
                d.stunned = 90;
            }
            d.step(l, &w, i, DT);
            assert!(
                d.pos.is_finite() && d.vel.is_finite() && d.spin.is_finite(),
                "{tick}"
            );
            assert!(
                d.pos.x.abs() < 20.1 && d.pos.z.abs() < 15.1,
                "{tick}: {}",
                d.pos
            );
            assert!((0.0..10.0).contains(&d.pos.y), "{tick}: {}", d.pos);
            assert!(
                (d.rot.length() - 1.0).abs() < 1e-3 && d.vel.length() < 20.0,
                "{tick}"
            );
        }
        d
    }

    #[test]
    fn random_input_stays_inside_and_repeats() {
        let l = level::museum();
        for seed in 1..4 {
            assert_eq!(soak(&l, seed), soak(&l, seed));
        }
    }
}
