//! What a warden senses and how it walks over real ground.

use super::{Foe, Kind, act};
use crate::{
    hero::{self, Act, Hero},
    land::WALKABLE,
    maths::{sin_cos, toward},
    now::Now,
    plants,
};
use core::f32::consts::{PI, TAU};
use netplay::{DT, glam::Vec3, solid::Capsule};

/// Deeper water than this stops them.
const WADES: f32 = 0.9;
/// And drops and steps higher than this.
const STEP: f32 = 0.6;
const DROP: f32 = 1.4;

pub fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}

/// Unit vector it looks along.
pub fn ahead(yaw: f32) -> Vec3 {
    let (sin, cos) = sin_cos(yaw);
    Vec3::new(-sin, 0.0, -cos)
}

/// From one yaw to another the short way, -PI..PI.
pub fn angle(from: f32, to: f32) -> f32 {
    let mut d = to - from;
    while d > PI {
        d -= TAU;
    }
    while d < -PI {
        d += TAU;
    }
    d
}

impl Foe {
    /// Whether Tam is in sight: near enough, in front, and nothing between.
    pub(super) fn looks_for(&self, now: &Now<'_>, hero: &Hero, bright: bool) -> bool {
        let spec = self.spec();
        let eye = self.pos + Vec3::Y * spec.height * 0.85;
        let to = hero.pos + Vec3::Y * 1.2 - eye;
        let d = to.length();
        // In shade she is hard to make out.
        let range = spec.see * if bright { 1.0 } else { 0.4 };
        let wide = if self.act == act::CHASE { -0.5 } else { 0.25 };
        let front = ahead(self.yaw).dot(flat(to).normalize_or_zero()) > wide;
        if hero.gone() || d > range || !(front || d < 2.5) {
            return false;
        }
        let dir = to / d.max(0.1);
        now.feel(eye, dir, d - 0.3).is_none()
    }

    /// Sees and hears, remembers and forgets.
    pub(super) fn notice(&mut self, _: &Now<'_>, hero: &Hero) {
        let d = self.pos.distance(hero.pos);
        let speed = flat(hero.vel).length();
        let steps = matches!(hero.act, Act::Ground | Act::Roll | Act::Slide);
        let loud = if hero.tools.blow.is_some() {
            18.0
        } else if steps && speed > 5.5 {
            11.0
        } else if steps && speed > 2.0 && !hero.tools.guards {
            4.0
        } else {
            0.0
        };
        let see = self.spec().see;
        let sure = if self.sees {
            1.6 - d / see
        } else if d < loud {
            0.9
        } else {
            0.0
        };
        if sure > 0.0 {
            self.alarm = (self.alarm + sure * 2.0 * DT).min(1.0);
            self.aim = if self.moving().is_some() {
                self.aim
            } else {
                hero.pos
            };
            self.lost = 0;
        } else {
            self.alarm = (self.alarm - 0.25 * DT).max(0.0);
            self.lost = self.lost.saturating_add(1);
        }
    }

    pub(super) fn face(&mut self, to: Vec3, rate: f32) {
        let way = flat(to - self.pos);
        if way.length_squared() > 0.01 {
            let off = angle(self.yaw, hero::facing(way));
            self.yaw = angle(0.0, self.yaw + off.clamp(-rate * DT, rate * DT));
        }
    }

    /// Heads for a point and gets round what is in the way. Returns how far it still is.
    pub(super) fn steer(&mut self, now: &Now<'_>, to: Vec3, speed: f32) -> f32 {
        let way = flat(to - self.pos);
        let d = way.length();
        if d < 0.3 {
            self.go(now, Vec3::ZERO);
            return d;
        }
        let mut dir = way / d;
        if self.veer != 0 {
            let (sin, cos) = sin_cos(if self.veer > 0 { 1.25 } else { -1.25 });
            dir = Vec3::new(dir.x * cos - dir.z * sin, 0.0, dir.x * sin + dir.z * cos);
            self.veer -= self.veer.signum();
        }
        self.face(self.pos + dir, self.spec().turn);
        // Something this heavy turns first and goes then.
        let along = ahead(self.yaw).dot(dir).max(0.0);
        let moved = self.go(now, dir * speed * along * along);
        if along > 0.8 && moved < speed * DT * 0.3 {
            self.stuck = self.stuck.saturating_add(1);
            if self.stuck > 25 {
                self.stuck = 0;
                self.veer = if self.leg.is_multiple_of(2) { 80 } else { -80 };
                self.leg = self.leg.wrapping_add(1);
            }
        } else {
            self.stuck = self.stuck.saturating_sub(1);
        }
        d
    }

    /// One tick at about this speed. Returns the metres it went.
    pub(super) fn go(&mut self, now: &Now<'_>, vel: Vec3) -> f32 {
        self.vel = toward(flat(self.vel), vel, self.spec().quick * DT);
        if self.kind == Kind::Bell && self.leaves_light(now) {
            self.vel = Vec3::ZERO;
        }
        self.travel(now)
    }

    /// A bell warden does not walk out of the light: held for good beside its bell, nobody could break it.
    fn leaves_light(&self, now: &Now<'_>) -> bool {
        let heart = self.heart();
        let next = heart + self.vel.normalize_or_zero() * 0.7;
        let open = |p| now.light.open(now.valley, p, now.lights);
        self.vel.length_squared() > 0.01 && !open(next) && open(heart)
    }

    /// The same at full speed at once; true when something stopped it.
    pub(super) fn go_hard(&mut self, now: &Now<'_>, vel: Vec3) -> bool {
        self.vel = vel;
        let want = vel.length() * DT;
        if self.kind == Kind::Bell && self.leaves_light(now) {
            self.vel = Vec3::ZERO;
        }
        self.travel(now) < want * 0.35
    }

    fn travel(&mut self, now: &Now<'_>) -> f32 {
        let from = self.pos;
        if self.vel.length_squared() < 1e-4 {
            return 0.0;
        }
        let spec = self.spec();
        let lift = STEP + spec.radius;
        let half = ((spec.height - lift) * 0.5 - spec.radius).max(0.0);
        let body = Capsule {
            pos: from + Vec3::Y * (lift + half),
            half,
            radius: spec.radius,
        };
        let slide = now
            .valley
            .field
            .shapes()
            .slide(&body, self.vel, DT, |_| false);
        let mut to = flat(slide.pos).with_y(from.y);
        for plant in now.valley.plants.near(to, 3.0) {
            let room = plants::size(plant.kind).0 * plant.scale + spec.radius;
            let away = flat(to - plant.pos);
            let d = away.length();
            if d < room && d > 1e-3 && (plant.pos.y - to.y).abs() < 4.0 {
                to += away * (room / d - 1.0);
            }
        }
        let land = now;
        let mut ground = land.height(to.x, to.z);
        // A floor that is built: a bridge, a yard.
        let over = to + Vec3::Y * STEP;
        if let Some(hit) = now
            .valley
            .field
            .shapes()
            .ray(over, Vec3::NEG_Y, STEP + DROP, |_| false)
            && hit.normal.y > WALKABLE
        {
            ground = ground.max(hit.point.y);
        }
        let deep = land.water(to.x, to.z).is_some_and(|w| w - ground > WADES);
        let steep = ground > from.y + 0.02 && now.slope(to.x, to.z).y < WALKABLE;
        if deep || steep || ground > from.y + STEP || ground < from.y - DROP {
            self.vel = Vec3::ZERO;
            return 0.0;
        }
        self.pos = to.with_y(from.y + (ground - from.y).clamp(-6.0 * DT, 6.0 * DT));
        let gone = flat(self.pos - from).length();
        self.walked += gone * ahead(self.yaw).dot(self.vel).signum();
        gone
    }
}
