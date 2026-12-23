//! One runner: a kinematic capsule and what it can do. `Runner::step` is all of it, so that the
//! browser foresees what the server computes.

use crate::{Solids, button};
use netplay::{
    DT, Input, Reader, Writer,
    glam::{Quat, Vec2, Vec3},
    solid::{Capsule, SKIN},
};

pub const RADIUS: f32 = 0.35;
pub const HEIGHT: f32 = 1.8;
/// Of the capsule in a slide.
pub const LOW: f32 = 1.0;

// Tuning. Metres, seconds; `*_TICKS` in ticks of 1/60 s.
pub const SPEED: f32 = 7.0;
const CROUCH_SPEED: f32 = 3.0;
/// Who is It runs this much faster.
const FAST: f32 = 1.08;
const ACCEL: f32 = 70.0;
/// What is above the own speed (after a slide or a lunge) fades this fast on the ground.
const EXCESS: f32 = 9.0;
const AIR_ACCEL: f32 = 32.0;
const GRAVITY: f32 = 20.0;
const JUMP: f32 = 7.0;
const MAX_FALL: f32 = 25.0;
const COYOTE_TICKS: u8 = 7;
const BUFFER_TICKS: u8 = 6;
pub const STEP: f32 = 0.35;
/// The steepest floor, cosine.
const FLOOR: f32 = 0.7;

const SLIDE_FROM: f32 = 5.0;
const SLIDE_UNTIL: f32 = 3.0;
const SLIDE_BOOST: f32 = 2.0;
/// The boost alone does not lead above this.
const SLIDE_BOOST_MAX: f32 = 9.5;
const SLIDE_MAX: f32 = 14.0;
const SLIDE_FRICTION: f32 = 3.5;
const SLIDE_STEER: f32 = 9.0;

/// From the side of the capsule.
const WALL_REACH: f32 = 0.6;
/// Along the wall.
const WALL_FROM: f32 = 3.5;
const WALL_SPEED: f32 = 8.0;
const WALL_TICKS: u8 = 110;
/// So long nothing pulls down; then gravity comes back until `WALL_TICKS`.
const WALL_FREE_TICKS: u8 = 45;
const WALL_RISE: f32 = 3.0;
/// Pulls to the wall.
const WALL_PULL: f32 = 2.5;
const KICK_OUT: f32 = 6.0;
const KICK_UP: f32 = 6.8;
/// Steering is this weak for a moment, or holding forward would undo the kick.
const KICK_ACCEL: f32 = 2.0;
const KICK_TICKS: u8 = 36;
/// Nobody starts a wall-run closer to the floor.
const WALL_CLEAR: f32 = 0.6;

const MANTLE_TICKS: u8 = 12;
/// The first ticks lead up, the others over the edge.
const MANTLE_UP_TICKS: u8 = 8;
/// Ledges between these heights above the feet.
const LEDGE: [f32; 2] = [0.3, 1.3];
const MANTLE_SPEED: f32 = 4.5;

pub const LUNGE_COOLDOWN: u8 = 240;
pub const LUNGE_TICKS: u8 = 10;
const LUNGE_SPEED: f32 = 13.0;
/// What is left of the speed after a lunge.
const LUNGE_END: f32 = 8.5;

/// On the burning plaza.
pub const GRACE_TICKS: u8 = 120;

/// Metres in one stride, a step with each foot.
const STRIDE: f32 = 2.6;

/// ABI (`Move`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Move {
    #[default]
    Ground = 0,
    Air = 1,
    Slide = 2,
    /// The wall is on the left.
    WallLeft = 3,
    WallRight = 4,
    Mantle = 5,
}

impl Move {
    pub fn on_wall(self) -> bool {
        matches!(self, Self::WallLeft | Self::WallRight)
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Runner {
    pub active: bool,
    /// Between the feet.
    pub pos: Vec3,
    pub vel: Vec3,
    pub yaw: u16,
    pub pitch: i16,
    pub state: Move,
    /// Ticks in `state`, saturating.
    pub since: u8,
    /// Ticks until the next lunge.
    pub lunge: u8,
    /// Ticks of grace left on the burning plaza.
    pub grace: u8,
    /// The capsule is `LOW`.
    pub low: bool,
    /// In the air after a wall kick.
    pub kicked: bool,
    /// Buttons of the last tick.
    held: u8,
    /// Ticks in which a jump off a floor that is gone still counts.
    coyote: u8,
    /// Ticks in which a jump pressed too early still counts.
    buffer: u8,
    /// The last wall it ran on since it touched the ground, its index plus one.
    wall: u16,
    /// Of the steps, 65536 is one stride.
    pub stride: u16,
    /// Where a mantle ends. Only set during one.
    goal: Vec3,
}

/// The level around one runner.
#[derive(Clone, Copy)]
struct Body<'a> {
    level: &'a Solids,
    height: f32,
}

impl Body<'_> {
    /// With the distance that `Level::slide` keeps, if `skin`.
    fn capsule(&self, feet: Vec3, skin: bool) -> Capsule {
        Capsule {
            pos: feet + Vec3::Y * (self.height * 0.5),
            half: self.height * 0.5 - RADIUS,
            radius: RADIUS + if skin { SKIN } else { 0.0 },
        }
    }

    fn free(&self, feet: Vec3) -> bool {
        let hit = self.level.overlap(&self.capsule(feet, false), |_| false);
        hit.is_none()
    }

    fn sweep(&self, feet: Vec3, motion: Vec3) -> Option<netplay::solid::Hit> {
        self.level
            .sweep(&self.capsule(feet, true), motion, |_| false)
    }

    fn ray(&self, from: Vec3, dir: Vec3, max: f32) -> Option<netplay::solid::Hit> {
        self.level.ray(from, dir, max, |_| false)
    }

    /// The floor at most `reach` below: where the feet stand on it, and its normal. On the edge of
    /// a stair the round end of the capsule touches at an angle; what is below its middle decides.
    fn floor(&self, feet: Vec3, reach: f32) -> Option<(Vec3, Vec3)> {
        let hit = self.sweep(feet, Vec3::NEG_Y * reach)?;
        let at = feet - Vec3::Y * (reach * hit.t);
        if hit.normal.y > FLOOR {
            return Some((at, hit.normal));
        }
        if hit.normal.y < 0.1 {
            return None;
        }
        let below = self.ray(at + Vec3::Y * RADIUS, Vec3::NEG_Y, RADIUS + STEP)?;
        (below.normal.y > FLOOR).then_some((at, below.normal))
    }

    /// Moves along everything in the way. Returns the new feet, velocity, and the normal of a
    /// steep solid it ran into.
    fn slide(&self, feet: Vec3, vel: Vec3) -> (Vec3, Vec3, Option<Vec3>) {
        let moved = self
            .level
            .slide(&self.capsule(feet, false), vel, DT, |_| false);
        let steep = moved.hits[..moved.len]
            .iter()
            .map(|h| h.normal)
            .find(|n| n.y.abs() < FLOOR && n.dot(vel) < 0.0);
        (moved.pos - Vec3::Y * (self.height * 0.5), moved.vel, steep)
    }

    /// As `slide`, and up a step in the way.
    fn walk(&self, feet: Vec3, vel: Vec3) -> (Vec3, Vec3) {
        let (pos, clipped, steep) = self.slide(feet, vel);
        if steep.is_none() {
            return (pos, clipped);
        }
        let up = STEP * self.sweep(feet, Vec3::Y * STEP).map_or(1.0, |h| h.t);
        let (over, over_vel, _) = self.slide(feet + Vec3::Y * up, flat(vel));
        let further = flat(over - feet).length_squared() > flat(pos - feet).length_squared() + 1e-6;
        match self.floor(over, up + 0.02) {
            Some((at, _)) if further => (at, over_vel),
            _ => (pos, clipped),
        }
    }
}

fn flat(v: Vec3) -> Vec3 {
    Vec3::new(v.x, 0.0, v.z)
}

fn approach(v: Vec3, to: Vec3, by: f32) -> Vec3 {
    let d = to - v;
    let len = d.length();
    if len <= by { to } else { v + d * (by / len) }
}

/// The horizontal velocity `v` on a floor.
fn along(v: Vec3, floor: Vec3) -> Vec3 {
    Vec3::new(v.x, -(floor.x * v.x + floor.z * v.z) / floor.y, v.z)
}

impl Runner {
    pub fn at(pos: Vec3) -> Self {
        // Look at the middle of the courtyard.
        let turn = Vec2::new(pos.z, pos.x).to_angle();
        Self {
            active: true,
            pos,
            yaw: (turn * (65536.0 / core::f32::consts::TAU)) as i32 as u16,
            grace: GRACE_TICKS,
            ..Self::default()
        }
    }

    pub fn height(&self) -> f32 {
        if self.low { LOW } else { HEIGHT }
    }

    /// The jump button was down in the last tick.
    pub fn holds_jump(&self) -> bool {
        self.held & button::JUMP as u8 != 0
    }

    /// A tag reaches further now.
    pub fn lunging(&self) -> bool {
        self.lunge > LUNGE_COOLDOWN - LUNGE_TICKS
    }

    fn body<'a>(&self, level: &'a Solids) -> Body<'a> {
        Body {
            level,
            height: self.height(),
        }
    }

    fn enter(&mut self, state: Move) {
        if self.state != state {
            (self.state, self.since, self.kicked) = (state, 0, false);
        }
    }

    /// One tick. `fast`: is It.
    pub fn step(&mut self, level: &Solids, input: Input, fast: bool) {
        (self.yaw, self.pitch) = (input.yaw, input.pitch);
        let buttons = input.buttons as u8;
        let pressed = buttons & !self.held;
        self.held = buttons;
        self.since = self.since.saturating_add(1);
        self.lunge = self.lunge.saturating_sub(1);
        self.coyote = self.coyote.saturating_sub(1);
        self.buffer = self.buffer.saturating_sub(1);
        if pressed & button::JUMP as u8 != 0 {
            self.buffer = BUFFER_TICKS;
        }
        if self.state == Move::Mantle {
            self.mantle();
            return;
        }

        let turn = Quat::from_rotation_y(input.yaw_f());
        let (x, y) = (f32::from(input.x) / 127.0, f32::from(input.y) / 127.0);
        let wish = (turn * Vec3::new(x, 0.0, -y)).clamp_length_max(1.0);
        let crouch = input.pressed(button::CROUCH);
        let speed = if fast { SPEED * FAST } else { SPEED };

        if pressed & button::LUNGE as u8 != 0 && self.lunge == 0 {
            self.lunge = LUNGE_COOLDOWN;
            let up = Vec2::from_angle(input.pitch_f()).y.clamp(0.0, 0.3);
            self.vel = (turn * Vec3::NEG_Z + Vec3::Y * up) * LUNGE_SPEED;
            self.enter(Move::Air);
        }
        if self.lunging() {
            let (pos, vel) = self.body(level).walk(self.pos, self.vel);
            (self.pos, self.vel) = (pos, vel);
            if self.lunge == LUNGE_COOLDOWN - LUNGE_TICKS + 1 {
                let h = flat(self.vel).clamp_length_max(LUNGE_END);
                self.vel = Vec3::new(h.x, self.vel.y.min(2.0), h.z);
            }
            self.settle(level);
            return;
        }

        self.stand(level, crouch);
        if self.state.on_wall() {
            self.wall_run(level, wish, crouch);
        }
        match self.state {
            Move::Ground | Move::Slide => self.run(level, wish, crouch, speed),
            Move::Air => self.fly(level, turn, wish, crouch, speed),
            _ => {}
        }
        if matches!(self.state, Move::Ground | Move::WallLeft | Move::WallRight) {
            let way = flat(self.vel).length() * DT / STRIDE;
            self.stride = self.stride.wrapping_add((way * 65536.0) as u16);
        }
    }

    /// Low or tall, as wanted and as there is room.
    fn stand(&mut self, level: &Solids, crouch: bool) {
        let low = match self.state {
            Move::Ground => crouch,
            Move::Slide => true,
            _ => false,
        };
        let tall = Body {
            level,
            height: HEIGHT,
        };
        self.low = low || (self.low && !tall.free(self.pos));
    }

    fn jump(&mut self, vel: Vec3) {
        self.vel = vel;
        (self.buffer, self.coyote) = (0, 0);
        self.enter(Move::Air);
    }

    fn run(&mut self, level: &Solids, wish: Vec3, crouch: bool, speed: f32) {
        let body = self.body(level);
        let Some((_, floor)) = body.floor(self.pos, 0.05) else {
            self.enter(Move::Air);
            return self.settle(level);
        };
        let mut v = flat(self.vel);
        let now = v.length();
        if self.state == Move::Ground && crouch && now > SLIDE_FROM {
            self.enter(Move::Slide);
            self.low = true;
            v *= (now + SLIDE_BOOST).min(SLIDE_BOOST_MAX).max(now) / now;
        } else if self.state == Move::Slide && (!crouch || now < SLIDE_UNTIL) {
            self.enter(Move::Ground);
        }
        if self.state == Move::Slide {
            let len = v.length();
            let down = flat(floor) * (GRAVITY * floor.y);
            v = (v + down * DT).clamp_length_max(SLIDE_MAX.max(len));
            let fast = v.length();
            if wish != Vec3::ZERO {
                v = approach(v, wish * fast, SLIDE_STEER * DT);
            }
            v = v.clamp_length_max((v.length().min(fast) - SLIDE_FRICTION * DT).max(0.0));
        } else {
            let own = if self.low { CROUCH_SPEED } else { speed };
            let most = own.max(now - EXCESS * DT);
            // Letting go stops; steering keeps what is above the own speed.
            let to = if wish.dot(v) > 0.0 {
                wish * most
            } else {
                wish * own
            };
            v = approach(v, to, ACCEL * DT);
        }
        if self.buffer > 0 {
            self.jump(v + Vec3::Y * JUMP);
            let (pos, vel, _) = body.slide(self.pos, self.vel);
            (self.pos, self.vel) = (pos, vel);
            return;
        }
        let (pos, vel) = body.walk(self.pos, along(v, floor));
        (self.pos, self.vel) = (pos, vel);
        match body.floor(self.pos, STEP) {
            Some((at, _)) => {
                self.pos = at;
                self.vel.y = 0.0;
                self.wall = 0;
            }
            None => {
                self.coyote = COYOTE_TICKS;
                // A ramp ends: fly on, but not up from a stair.
                self.vel.y = self.vel.y.min(3.0);
                self.enter(Move::Air);
            }
        }
    }

    fn fly(&mut self, level: &Solids, turn: Quat, wish: Vec3, crouch: bool, speed: f32) {
        let body = self.body(level);
        if self.buffer > 0 && self.coyote > 0 {
            self.jump(flat(self.vel) + Vec3::Y * JUMP);
        }
        let v = flat(self.vel);
        let now = v.length();
        if wish != Vec3::ZERO {
            let to = wish * now.max(speed);
            let accel = if self.kicked && self.since < KICK_TICKS {
                KICK_ACCEL
            } else {
                AIR_ACCEL
            };
            let v = approach(v, to, accel * DT).clamp_length_max(now.max(speed));
            self.vel = Vec3::new(v.x, self.vel.y, v.z);
        }
        self.vel.y = (self.vel.y - GRAVITY * DT).max(-MAX_FALL);
        if self.grab(&body, wish) || (!crouch && self.start_wall(&body, turn, wish)) {
            return;
        }
        let (pos, vel, _) = body.slide(self.pos, self.vel);
        (self.pos, self.vel) = (pos, vel);
        self.settle(level);
    }

    /// Lands, if there is a floor right below and it is not on its way up.
    fn settle(&mut self, level: &Solids) {
        let floor = (self.vel.y <= 0.01).then(|| self.body(level).floor(self.pos, 0.05));
        if let Some((at, _)) = floor.flatten() {
            self.pos = at;
            self.vel.y = 0.0;
            self.wall = 0;
            self.enter(Move::Ground);
        } else {
            self.enter(Move::Air);
        }
    }

    fn start_wall(&mut self, body: &Body<'_>, turn: Quat, wish: Vec3) -> bool {
        let ahead = turn * Vec3::NEG_Z;
        if wish.dot(ahead) < 0.3 || self.vel.y < -9.0 {
            return false;
        }
        let right = turn * Vec3::X;
        for (side, state) in [(-right, Move::WallLeft), (right, Move::WallRight)] {
            for dir in [side, (side + ahead).normalize()] {
                let Some(hit) = self.wall_at(body, dir) else {
                    continue;
                };
                let n = hit.normal;
                // The slanted ray finds a wall before it is beside us, where `wall_run` looks.
                if self.wall_at(body, -n).is_none() {
                    continue;
                }
                let v = flat(self.vel) - n * flat(self.vel).dot(n);
                // Not a post.
                let on = body.ray(self.pos + ahead * 0.6 + Vec3::Y * 1.3, -n, 1.4);
                let post = on.is_none_or(|h| h.normal.dot(n) < 0.99);
                let near = body.ray(self.pos, Vec3::NEG_Y, WALL_CLEAR).is_some();
                if hit.solid + 1 == usize::from(self.wall)
                    || v.dot(ahead) < WALL_FROM
                    || flat(self.vel).dot(n) > 1.0
                    || near
                    || post
                {
                    continue;
                }
                self.enter(state);
                self.wall = hit.solid as u16 + 1;
                self.vel = v.normalize() * flat(self.vel).length().max(WALL_SPEED)
                    + Vec3::Y * self.vel.y.clamp(-1.0, WALL_RISE);
                (self.coyote, self.low) = (0, false);
                return true;
            }
        }
        false
    }

    /// A wall beside, tall enough for the whole body.
    fn wall_at(&self, body: &Body<'_>, dir: Vec3) -> Option<netplay::solid::Hit> {
        let reach = RADIUS + WALL_REACH;
        let hit = body.ray(self.pos + Vec3::Y * 1.3, dir, reach)?;
        let foot = body.ray(self.pos + Vec3::Y * 0.3, dir, reach)?;
        (hit.normal.y.abs() < 0.05 && foot.normal.dot(hit.normal) > 0.99).then_some(hit)
    }

    fn wall_run(&mut self, level: &Solids, wish: Vec3, crouch: bool) {
        let body = self.body(level);
        let v = flat(self.vel);
        // The wall is square to the way we run.
        let side = v.cross(Vec3::Y).normalize_or_zero()
            * if self.state == Move::WallLeft {
                -1.0
            } else {
                1.0
            };
        let wall = self.wall_at(&body, side);
        if let Some(hit) = wall
            && self.buffer > 0
        {
            self.jump(v * 0.9 + hit.normal * KICK_OUT + Vec3::Y * KICK_UP);
            self.kicked = true;
            let (pos, vel, _) = body.slide(self.pos, self.vel);
            (self.pos, self.vel) = (pos, vel);
            return;
        }
        let hit = wall.filter(|h| {
            !crouch
                && self.since < WALL_TICKS
                && wish.dot(v) > 0.0
                && wish.dot(h.normal) < 0.7
                && v.length() > WALL_FROM
        });
        let Some(hit) = hit else {
            // `fly` goes on in this tick.
            self.coyote = COYOTE_TICKS;
            return self.enter(Move::Air);
        };
        let n = hit.normal;
        let tired = self.since.saturating_sub(WALL_FREE_TICKS);
        let pull = f32::from(tired) / f32::from(WALL_TICKS - WALL_FREE_TICKS);
        let tangent = (v - n * v.dot(n)).normalize();
        let rise = if tired == 0 {
            self.vel.y * 0.96
        } else {
            self.vel.y - GRAVITY * pull * DT
        };
        let run = tangent * v.length().max(WALL_SPEED);
        let (pos, vel, _) = body.slide(self.pos, run - n * WALL_PULL + Vec3::Y * rise);
        let way = flat(pos - self.pos).length();
        self.pos = pos;
        self.vel = flat(vel) - n * flat(vel).dot(n) + Vec3::Y * vel.y;
        // Something across the way, or the ground.
        let blocked = way < WALL_FROM * DT;
        if blocked || (vel.y <= 0.0 && body.floor(pos, 0.05).is_some()) {
            self.settle(level);
        }
    }

    /// Starts a mantle, if there is a ledge ahead.
    fn grab(&mut self, body: &Body<'_>, wish: Vec3) -> bool {
        if wish.length_squared() < 0.25 || self.vel.y > 3.5 || self.vel.y < -12.0 {
            return false;
        }
        let dir = wish.normalize();
        let reach = RADIUS + 0.35;
        let at = |y: f32| self.pos + Vec3::Y * y;
        let face = body
            .ray(at(0.9), dir, reach)
            .or_else(|| body.ray(at(LEDGE[0]), dir, reach));
        let Some(face) = face.filter(|h| h.normal.y.abs() < 0.3 && h.normal.dot(dir) < -0.5) else {
            return false;
        };
        let over = face.t + 0.3;
        if body.ray(at(LEDGE[1] + 0.1), dir, over).is_some() {
            return false;
        }
        let from = at(LEDGE[1] + 0.05) + dir * over;
        let top = body.ray(from, Vec3::NEG_Y, LEDGE[1] - LEDGE[0]);
        let Some(top) = top.filter(|h| h.normal.y > 0.95) else {
            return false;
        };
        let goal = top.point + Vec3::Y * (SKIN + 0.01);
        let up = Vec3::Y * (goal.y - self.pos.y);
        let clear = body.sweep(self.pos, up).is_none()
            && body.sweep(self.pos + up, flat(goal - self.pos)).is_none()
            && body.free(goal);
        if clear {
            self.goal = goal;
            self.vel = dir * flat(self.vel).length().clamp(MANTLE_SPEED, SPEED);
            (self.buffer, self.coyote, self.wall) = (0, 0, 0);
            self.enter(Move::Mantle);
        }
        clear
    }

    fn mantle(&mut self) {
        let left = |until: u8| 1.0 / f32::from(until.saturating_sub(self.since) + 1);
        if self.since <= MANTLE_UP_TICKS {
            self.pos.y += (self.goal.y - self.pos.y) * left(MANTLE_UP_TICKS);
        } else {
            self.pos += (self.goal - self.pos) * left(MANTLE_TICKS);
        }
        if self.since >= MANTLE_TICKS {
            self.goal = Vec3::ZERO;
            self.enter(Move::Ground);
        }
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.vec3(self.pos);
        w.vec3(self.vel);
        w.u16(self.yaw);
        w.u16(self.pitch as u16);
        w.u8(self.state as u8 | u8::from(self.low) << 7 | u8::from(self.kicked) << 6);
        for v in [
            self.since,
            self.lunge,
            self.grace,
            self.held,
            self.coyote << 4 | self.buffer,
        ] {
            w.u8(v);
        }
        w.u16(self.wall);
        w.u16(self.stride);
        if self.state == Move::Mantle {
            w.vec3(self.goal);
        }
    }

    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let mut runner = Self {
            active: true,
            pos: r.vec3()?,
            vel: r.vec3()?,
            yaw: r.u16()?,
            pitch: r.u16()? as i16,
            ..Self::default()
        };
        let state = r.u8()?;
        (runner.low, runner.kicked) = (state & 0x80 != 0, state & 0x40 != 0);
        runner.state = match state & 0x3f {
            0 => Move::Ground,
            1 => Move::Air,
            2 => Move::Slide,
            3 => Move::WallLeft,
            4 => Move::WallRight,
            5 => Move::Mantle,
            _ => return None,
        };
        runner.since = r.u8()?;
        runner.lunge = r.u8()?;
        runner.grace = r.u8()?;
        runner.held = r.u8()?;
        let ticks = r.u8()?;
        (runner.coyote, runner.buffer) = (ticks >> 4, ticks & 15);
        runner.wall = r.u16()?;
        runner.stride = r.u16()?;
        if runner.state == Move::Mantle {
            runner.goal = r.vec3()?;
        }
        Some(runner)
    }
}

#[cfg(test)]
#[path = "movement_tests.rs"]
mod tests;
