//! The ball in the air, on the grass, against the goal. Owner: `match`.

use crate::maths::sqrt;
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, NET_DEPTH, POST};
use netplay::DT;
use netplay::glam::{Quat, Vec3};

pub const RADIUS: f32 = 0.11;
const GRAVITY: f32 = 9.81;
/// Per metre: half air density * drag * area / mass.
const DRAG: f32 = 0.0125;
/// Sideways pull per spin (rad/s) and speed.
const LIFT: f32 = 0.0011;
/// Slowing on the grass, m/s^2, dry.
const ROLL: f32 = 1.4;

/// What it rolls on. `Grass` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Grass {
    #[default]
    Dry = 0,
    /// Quick and slippery: the ball skids on.
    Wet = 1,
    /// Slow, and bounces are dull.
    Snow = 2,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ball {
    pub pos: Vec3,
    pub vel: Vec3,
    /// Radians per second.
    pub spin: Vec3,
    pub rot: Quat,
    /// `World` sets it anew every tick.
    pub grass: Grass,
}

/// What the ball met in a step, with the speed of it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Hit {
    Ground(f32),
    Frame(f32),
    Net(f32),
}

impl Ball {
    pub fn at(pos: Vec3) -> Self {
        Self {
            pos,
            vel: Vec3::ZERO,
            spin: Vec3::ZERO,
            rot: Quat::IDENTITY,
            grass: Grass::Dry,
        }
    }

    pub fn step(&mut self) -> Option<Hit> {
        let mut hit = None;
        let speed = self.vel.length();
        let grounded = self.pos.y <= RADIUS + 0.005 && self.vel.y.abs() < 0.4;
        self.vel -= self.vel * (DRAG * speed * DT);
        if grounded {
            self.pos.y = RADIUS;
            self.vel.y = 0.0;
            let slower = (self.vel.length() - ROLL * DT).max(0.0);
            self.vel = self.vel.normalize_or_zero() * slower;
            // It rolls without sliding.
            self.spin = Vec3::new(self.vel.z, 0.0, -self.vel.x) / RADIUS;
        } else {
            self.vel += self.spin.cross(self.vel) * (LIFT * DT);
            self.vel.y -= GRAVITY * DT;
            self.spin *= 1.0 - 0.25 * DT;
        }
        // In short pieces, or it would fly through a post.
        let mut frame = None;
        for _ in 0..4 {
            self.pos += self.vel * (DT / 4.0);
            frame = frame.or(self.goals());
        }
        if self.pos.y < RADIUS {
            self.pos.y = RADIUS;
            if self.vel.y < -0.4 {
                hit = Some(Hit::Ground(-self.vel.y));
                self.vel = Vec3::new(self.vel.x * 0.86, -self.vel.y * 0.6, self.vel.z * 0.86);
            }
        }
        let turn = self.spin * DT;
        if turn.length_squared() > 1e-10 {
            self.rot = (Quat::from_scaled_axis(turn) * self.rot).normalize();
        }
        frame.or(hit)
    }

    /// Posts, bar and nets of both goals.
    fn goals(&mut self) -> Option<Hit> {
        let side = if self.pos.x < 0.0 { -1.0 } else { 1.0 };
        let line = HALF_LENGTH * side;
        let deep = (self.pos.x - line) * side;
        if !(-1.0..NET_DEPTH + 1.0).contains(&deep)
            || self.pos.z.abs() > GOAL_HALF + 1.0
            || self.pos.y > GOAL_HEIGHT + 1.0
        {
            return None;
        }
        let post = |z: f32| Vec3::new(line, self.pos.y.min(GOAL_HEIGHT + POST), z);
        let bar = Vec3::new(
            line,
            GOAL_HEIGHT + POST,
            self.pos.z.clamp(-GOAL_HALF - POST, GOAL_HALF + POST),
        );
        for near in [post(-GOAL_HALF - POST), post(GOAL_HALF + POST), bar] {
            let away = self.pos - near;
            let far = sqrt(away.length_squared());
            if far < RADIUS + POST && far > 1e-4 {
                let n = away / far;
                let into = self.vel.dot(n);
                self.pos = near + n * (RADIUS + POST);
                if into < 0.0 {
                    self.vel -= n * (into * 1.65);
                    return Some(Hit::Frame(-into));
                }
            }
        }
        // The net holds from both sides: whoever is in stays in, whoever is out stays out.
        let inside = deep > RADIUS && self.pos.z.abs() < GOAL_HALF && self.pos.y < GOAL_HEIGHT;
        if inside {
            let speed = self.vel.length();
            let back = deep > NET_DEPTH - RADIUS && self.vel.x * side > 0.0;
            let flank = self.pos.z.abs() > GOAL_HALF - RADIUS && self.vel.z * self.pos.z > 0.0;
            let top = self.pos.y > GOAL_HEIGHT - RADIUS && self.vel.y > 0.0;
            if back || flank || top {
                self.vel *= 0.12;
                self.spin *= 0.3;
                return (speed > 1.0).then_some(Hit::Net(speed));
            }
        }
        None
    }

    /// Where it will be after some ticks if nobody touches it.
    pub fn ahead(&self, ticks: u32) -> Self {
        let mut ball = *self;
        for _ in 0..ticks {
            ball.step();
        }
        ball
    }
}

/// Speed of a ball along the grass that still runs at `last` m/s after `far` metres.
pub fn ground_speed(far: f32, last: f32) -> f32 {
    // v dv/ds = -(drag v^2 + roll), solved for the start.
    let e = crate::maths::exp(2.0 * DRAG * far);
    sqrt((last * last + ROLL / DRAG) * e - ROLL / DRAG)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pass_arrives_with_the_speed_it_was_made_for() {
        let mut ball = Ball::at(Vec3::new(0.0, RADIUS, 0.0));
        ball.vel.x = ground_speed(25.0, 5.0);
        while ball.pos.x < 25.0 {
            ball.step();
        }
        assert!((ball.vel.x - 5.0).abs() < 0.3, "{}", ball.vel.x);
    }

    #[test]
    fn a_shot_ends_in_the_net_and_one_at_the_post_comes_back() {
        let mut ball = Ball::at(Vec3::new(40.0, 0.5, 0.0));
        ball.vel = Vec3::new(28.0, 3.0, 0.0);
        let net = (0..120)
            .filter_map(|_| ball.step())
            .any(|h| matches!(h, Hit::Net(_)));
        assert!(net && ball.pos.x > HALF_LENGTH && ball.pos.x < HALF_LENGTH + NET_DEPTH);
        let mut ball = Ball::at(Vec3::new(45.0, 0.5, GOAL_HALF + POST));
        ball.vel = Vec3::new(25.0, 2.0, 0.0);
        let post = (0..60)
            .filter_map(|_| ball.step())
            .any(|h| matches!(h, Hit::Frame(_)));
        assert!(post && ball.vel.x < 0.0);
    }
}
