//! The ball in the air, on the grass, against the goal. Owner: `match`.

use crate::maths::{cos, sin, smooth, sqrt};
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, NET_DEPTH, POST};
use netplay::DT;
use netplay::glam::{Quat, Vec3};

pub const RADIUS: f32 = 0.11;
const GRAVITY: f32 = 9.81;
/// Per metre: half air density * area / mass. Times drag or lift coefficient and speed squared.
const AIR: f32 = 0.053;
/// Magnus: the lift coefficient is LIFT * s / (s + HALF_LIFT), s = surface speed of the spin / speed.
const LIFT: f32 = 0.33;
const HALF_LIFT: f32 = 0.22;
/// Share of the spin lost each second in the air.
const SPIN_DECAY: f32 = 0.2;
/// Moment of inertia / (mass * radius^2): a hollow ball.
const INERTIA: f32 = 2.0 / 3.0;
/// Sideways pull of a ball without spin, m/s^2, and the wave along its way, per metre.
const KNUCKLE: f32 = 2.8;
const KNUCKLE_WAVE: f32 = 0.6;
/// Posts and bar: share of the speed into them that comes back, and friction.
const FRAME_BOUNCE: f32 = 0.75;
const FRAME_GRIP: f32 = 0.2;
/// The net from inside: spring (1/s^2), damper (1/s), how far it gives at most, how fast it throws back.
const NET_SPRING: f32 = 1600.0;
const NET_DAMP: f32 = 90.0;
const NET_GIVE: f32 = 0.29;
const NET_BACK: f32 = 0.6;
/// Fastest ball a `lob` asks for, steepest `strike`.
const LOB_TOP: f32 = 34.0;
const STEEPEST: f32 = 0.8;

/// Bits of `Ball::net`: inside the net, and the net has been heard.
const CAGED: u8 = 1;
const TOLD: u8 = 2;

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

struct Ground {
    /// Restitution of a soft landing; it falls with the speed.
    bounce: f32,
    /// Friction of a bounce and of a skidding ball.
    grip: f32,
    skid: f32,
    /// Rolling resistance, m/s^2.
    roll: f32,
}

impl Grass {
    /// Rolling resistance, m/s^2.
    pub fn roll(self) -> f32 {
        self.ground().roll
    }
    fn ground(self) -> Ground {
        let (bounce, grip, skid, roll) = match self {
            Grass::Dry => (0.69, 0.5, 0.55, 1.3),
            Grass::Wet => (0.69, 0.22, 0.25, 1.05),
            Grass::Snow => (0.41, 0.4, 0.45, 2.6),
        };
        Ground {
            bounce,
            grip,
            skid,
            roll,
        }
    }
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
    net: u8,
}

/// What the ball met in a step, with the speed of it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Hit {
    Ground(f32),
    Frame(f32),
    /// Once, when it first meets a net; `pos` is where.
    Net(f32),
}

/// Drag coefficient: it falls when the air round the ball turns turbulent.
fn drag(speed: f32) -> f32 {
    0.45 - 0.27 * smooth(9.0, 14.0, speed)
}

/// The spin of a ball that rolls with that velocity.
pub fn rolling(vel: Vec3) -> Vec3 {
    Vec3::new(vel.z, 0.0, -vel.x) / RADIUS
}

/// Inside the goal's box, the middle of the ball.
fn in_net(deep: f32, p: Vec3) -> bool {
    deep > 0.0 && deep < NET_DEPTH && p.z.abs() < GOAL_HALF && p.y < GOAL_HEIGHT
}

impl Ball {
    pub fn at(pos: Vec3) -> Self {
        Self {
            pos,
            vel: Vec3::ZERO,
            spin: Vec3::ZERO,
            rot: Quat::IDENTITY,
            grass: Grass::Dry,
            net: 0,
        }
    }

    pub fn step(&mut self) -> Option<Hit> {
        let hit = self.fly();
        let turn = self.spin * DT;
        if turn.length_squared() > 1e-10 {
            self.rot = (Quat::from_scaled_axis(turn) * self.rot).normalize();
        }
        hit
    }

    /// A step without turning the ball, which changes nothing about its way.
    fn fly(&mut self) -> Option<Hit> {
        let speed = self.vel.length();
        let grounded = self.pos.y <= RADIUS + 0.005 && self.vel.y.abs() < 0.4;
        let mut pull = self.vel * (-AIR * drag(speed) * speed);
        if grounded {
            self.pos.y = RADIUS;
            self.vel.y = 0.0;
            self.vel += pull * DT;
            self.roll();
        } else {
            // Magnus: along spin x velocity.
            let across = self.spin.cross(self.vel);
            let square = speed * speed;
            if square > 1e-4 {
                let s = RADIUS * across.length() / square;
                pull += across * (AIR * LIFT * RADIUS / (s + HALF_LIFT));
            }
            pull += self.knuckle(speed);
            pull.y -= GRAVITY;
            self.vel += pull * DT;
            self.spin *= 1.0 - SPIN_DECAY * DT;
        }
        let mut hit = self.travel();
        if self.pos.y < RADIUS {
            self.pos.y = RADIUS;
            if self.vel.y < -0.4 {
                let vn = -self.vel.y;
                hit = hit.or(Some(Hit::Ground(vn)));
                let ground = self.grass.ground();
                let e = (ground.bounce - 0.008 * vn).max(0.3);
                self.vel.y = if e * vn < 0.4 { 0.0 } else { e * vn };
                self.rub(Vec3::Y, ground.grip * (1.0 + e) * vn);
            } else {
                self.vel.y = self.vel.y.max(0.0);
            }
        }
        hit
    }

    /// A ball that hardly turns wanders: a wave along its way, so that it needs no memory.
    fn knuckle(&self, speed: f32) -> Vec3 {
        let turning = self.spin.length_squared();
        if speed <= 17.0 || turning >= 36.0 {
            return Vec3::ZERO;
        }
        let flat = self.vel.with_y(0.0).normalize_or_zero();
        let along = self.pos.dot(flat);
        let phase = KNUCKLE_WAVE * along + self.spin.x + self.spin.y + self.spin.z;
        let much = KNUCKLE * smooth(17.0, 24.0, speed) * (1.0 - smooth(3.0, 6.0, sqrt(turning)));
        Vec3::Y.cross(flat) * (much * sin(phase))
    }

    /// Friction against a surface with normal `n`, at most `most` m/s: it couples speed and spin.
    fn rub(&mut self, n: Vec3, most: f32) {
        let arm = n * -RADIUS;
        let slip = self.vel - n * self.vel.dot(n) + self.spin.cross(arm);
        let slipping = slip.length();
        if slipping < 1e-5 {
            return;
        }
        // Enough to stop the slip, or all the friction there is.
        let stop = slipping / (1.0 + 1.0 / INERTIA);
        let change = slip * (-stop.min(most) / slipping);
        self.vel += change;
        self.spin += arm.cross(change) / (INERTIA * RADIUS * RADIUS);
    }

    /// On the grass: skidding turns into rolling, rolling slows down.
    fn roll(&mut self) {
        let ground = self.grass.ground();
        let slip = self.vel + self.spin.cross(Vec3::Y * -RADIUS);
        let skid = ground.skid * GRAVITY * DT;
        let rolls = slip.with_y(0.0).length() <= skid * (1.0 + 1.0 / INERTIA);
        if !rolls {
            self.rub(Vec3::Y, skid);
        }
        // The net lies on the grass in the goal and holds on.
        let caught = if self.net & CAGED != 0 { 3.0 } else { 0.0 };
        let speed = self.vel.length();
        let slower = (speed - (ground.roll + caught) * DT).max(0.0);
        if speed > 0.0 {
            self.vel *= slower / speed;
        }
        if rolls {
            self.spin = rolling(self.vel).with_y(self.spin.y);
        }
        self.spin.y *= 1.0 - 2.0 * DT;
    }

    /// Moves for one tick, in short pieces near a goal or it would fly through a post.
    fn travel(&mut self) -> Option<Hit> {
        let near = self.pos.x.abs() > HALF_LENGTH - 1.5
            && self.pos.x.abs() < HALF_LENGTH + NET_DEPTH + 1.5
            && self.pos.z.abs() < GOAL_HALF + 1.5
            && self.pos.y < GOAL_HEIGHT + 1.5;
        if !near {
            self.net = 0;
            self.pos += self.vel * DT;
            return None;
        }
        const PIECES: u8 = 16;
        let h = DT / f32::from(PIECES);
        let mut hit = None;
        for _ in 0..PIECES {
            let before = self.pos;
            self.pos += self.vel * h;
            let frame = self.frame();
            match self.net(before, h) {
                // It stays at the point of impact until the next tick.
                Some(net) => return Some(net),
                None => hit = hit.or(frame),
            }
        }
        hit
    }

    /// Posts and bar of the goal at this end.
    fn frame(&mut self) -> Option<Hit> {
        let line = HALF_LENGTH.copysign(self.pos.x);
        let y = self.pos.y.min(GOAL_HEIGHT + POST);
        let wide = GOAL_HALF + POST;
        let bar = Vec3::new(line, GOAL_HEIGHT + POST, self.pos.z.clamp(-wide, wide));
        let mut hit = None;
        for near in [Vec3::new(line, y, -wide), Vec3::new(line, y, wide), bar] {
            let away = self.pos - near;
            let square = away.length_squared();
            let touch = RADIUS + POST;
            if square < touch * touch && square > 1e-8 {
                let n = away / sqrt(square);
                let into = -self.vel.dot(n);
                self.pos = near + n * touch;
                if into > 0.0 {
                    self.vel += n * (into * (1.0 + FRAME_BOUNCE));
                    self.rub(n, FRAME_GRIP * (1.0 + FRAME_BOUNCE) * into);
                    hit = Some(Hit::Frame(into));
                }
            }
        }
        hit
    }

    /// The net holds from both sides: whoever is in stays in, whoever is out stays out.
    fn net(&mut self, before: Vec3, h: f32) -> Option<Hit> {
        let side = 1.0f32.copysign(self.pos.x);
        let deep = self.pos.x * side - HALF_LENGTH;
        if deep <= 0.0 {
            self.net = 0;
            return None;
        }
        if in_net(before.x * side - HALF_LENGTH, before) {
            self.net |= CAGED;
        }
        let speed = self.vel.length();
        let met = if self.net & CAGED != 0 {
            self.catch(side, h)
        } else {
            self.fend_off(side, before)
        };
        if met && speed > 1.0 && self.net & TOLD == 0 {
            self.net |= TOLD;
            return Some(Hit::Net(speed));
        }
        None
    }

    /// From inside: back, flanks and roof give like a damped spring.
    fn catch(&mut self, side: f32, h: f32) -> bool {
        let back = Vec3::X * side;
        let flank = Vec3::Z * 1.0f32.copysign(self.pos.z);
        let faces = [
            (back, HALF_LENGTH + NET_DEPTH - RADIUS),
            (flank, GOAL_HALF - RADIUS),
            (Vec3::Y, GOAL_HEIGHT - RADIUS),
        ];
        let mut met = false;
        for (n, limit) in faces {
            let beyond = self.pos.dot(n) - limit;
            if beyond <= 0.0 {
                continue;
            }
            met = true;
            let out = self.vel.dot(n);
            let push = (NET_SPRING * beyond + NET_DAMP * out).max(0.0);
            let mut left = (out - push * h).max(-NET_BACK);
            if beyond > NET_GIVE {
                self.pos -= n * (beyond - NET_GIVE);
                left = left.min(0.0);
            }
            // The mesh takes hold of it.
            let along = (self.vel - n * out) * (1.0 - 8.0 * h);
            self.vel = along + n * left;
            self.spin *= 1.0 - 8.0 * h;
        }
        met
    }

    /// From outside it is taut: the ball stops at it and drops off.
    fn fend_off(&mut self, side: f32, before: Vec3) -> bool {
        let p = self.pos;
        let deep = p.x * side - HALF_LENGTH;
        let (end, wide, high) = (NET_DEPTH + RADIUS, GOAL_HALF + RADIUS, GOAL_HEIGHT + RADIUS);
        if deep >= end || p.z.abs() >= wide || p.y >= high {
            return false;
        }
        // Through which face it came: the one it was furthest beyond.
        let flank = Vec3::Z * 1.0f32.copysign(before.z);
        let faces = [
            (
                before.x * side - HALF_LENGTH - end,
                Vec3::X * side,
                HALF_LENGTH + end,
            ),
            (before.z.abs() - wide, flank, wide),
            (before.y - high, Vec3::Y, high),
        ];
        let (beyond, n, face) = faces
            .into_iter()
            .fold(faces[0], |a, b| if b.0 > a.0 { b } else { a });
        if beyond < -0.5 * RADIUS {
            // Through the mouth.
            return false;
        }
        self.pos += n * (face - p.dot(n));
        let into = -self.vel.dot(n);
        if into > 0.0 {
            let along = self.vel + n * into;
            let back = if into > 0.5 { 0.15 * into } else { 0.0 };
            self.vel = along * (1.0 - (0.02 * into).min(0.5)) + n * back;
            self.spin *= 0.9;
        }
        true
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

/// Speed of a ball along dry grass that still runs at `last` m/s after `far` metres.
pub fn ground_speed(far: f32, last: f32) -> f32 {
    ground_speed_on(Grass::Dry, far, last)
}

/// The same on any grass, for a ball that is set rolling: `spin = rolling(vel)`, or it skids and arrives slower.
pub fn ground_speed_on(grass: Grass, far: f32, last: f32) -> f32 {
    let roll = grass.ground().roll;
    // v dv/ds = -(air v^2 + roll), followed backwards from the end.
    let slowing = |v: f32| (AIR * drag(v) * v * v + roll) / v.max(1.0);
    let back = |from: f32, far: f32| {
        let steps = (far.clamp(0.0, 200.0) as u32) + 1;
        let h = far.max(0.0) / steps as f32;
        (0..steps).fold(from, |v, _| {
            let half = v + 0.5 * h * slowing(v);
            v + h * slowing(half)
        })
    };
    let start = back(last, far);
    // Stepping in ticks covers this much less.
    back(last, far + 0.5 * DT * (start - last))
}

/// Velocity with a launch speed, a heading in the plane and an elevation.
fn aimed(flat: Vec3, turn: f32, angle: f32, speed: f32) -> Vec3 {
    let (s, c) = (sin(turn), cos(turn));
    let way = flat * c + Vec3::Y.cross(flat) * s;
    (way * cos(angle) + Vec3::Y * sin(angle)) * speed
}

/// Way on the ground and distance from one place to another.
fn toward(from: Vec3, to: Vec3) -> (Vec3, f32) {
    let d = (to - from).with_y(0.0);
    let far = d.length();
    if far > 1e-3 {
        (d / far, far)
    } else {
        (Vec3::X, 1e-3)
    }
}

/// Launch velocity at `speed` so that the ball passes `to` on the flat way, found by trying.
/// If that is out of reach: as near as it gets. The ball must have this `spin` and `grass`.
pub fn strike(from: Vec3, to: Vec3, speed: f32, spin: Vec3, grass: Grass) -> Vec3 {
    let (flat, far) = toward(from, to);
    let side = Vec3::Y.cross(flat);
    let rise = to.y - from.y;
    // Without air: tan = (v^2 - sqrt(v^4 - g (g d^2 + 2 h v^2))) / (g d).
    let v2 = speed * speed;
    let root = v2 * v2 - GRAVITY * (GRAVITY * far * far + 2.0 * rise * v2);
    let mut angle = if root > 0.0 {
        crate::maths::atan2(v2 - sqrt(root), GRAVITY * far).min(STEEPEST)
    } else {
        STEEPEST
    };
    let mut turn = 0.0;
    // Metres of height at the target per radian.
    let mut gain = far;
    let mut last: Option<(f32, f32)> = None;
    let mut best = (f32::MAX, aimed(flat, turn, angle, speed));
    for _ in 0..16 {
        let vel = aimed(flat, turn, angle, speed);
        let mut ball = Ball::at(from);
        (ball.vel, ball.spin, ball.grass) = (vel, spin, grass);
        // Where it passes the target's distance: metres beside, and height.
        let (mut beside, mut height) = (0.0, f32::MIN);
        for _ in 0..360 {
            let before = ball.pos;
            ball.fly();
            let (a, b) = ((before - from).dot(flat), (ball.pos - from).dot(flat));
            if b >= far {
                let at = before.lerp(ball.pos, (far - a) / (b - a).max(1e-6));
                (beside, height) = ((at - from).dot(side), at.y);
                break;
            }
            // Down short of a target it should reach in the air: the shortfall counts as too low.
            let down = ball.pos.y <= RADIUS + 0.001 && angle < STEEPEST;
            if (down && before.y > ball.pos.y && to.y < 0.3) || b < a - 0.01 {
                beside = (ball.pos - from).dot(side);
                height = to.y - 0.3 * (far - b);
                break;
            }
        }
        if height == f32::MIN {
            beside = (ball.pos - from).dot(side);
            height = to.y - 0.3 * (far - (ball.pos - from).dot(flat));
        }
        let off = height - to.y;
        let miss = sqrt(off * off + beside * beside);
        if miss < best.0 {
            best = (miss, vel);
        }
        if miss < 0.05 {
            break;
        }
        if let Some((a, h)) = last
            && (angle - a).abs() > 1e-4
        {
            gain = ((off - h) / (angle - a)).clamp(0.4 * far, 4.0 * far);
        }
        last = Some((angle, off));
        turn -= crate::maths::atan2(beside, far);
        angle = (angle - (off / gain).clamp(-0.25, 0.25)).clamp(-0.6, STEEPEST);
    }
    best.1
}

/// Launch velocity with elevation `angle` so that the ball first comes down to the height of `to` there.
/// At most 34 m/s. The ball must have this `spin` and `grass`.
pub fn lob(from: Vec3, to: Vec3, angle: f32, spin: Vec3, grass: Grass) -> Vec3 {
    let (flat, far) = toward(from, to);
    let height = to.y.max(RADIUS);
    let (s, c) = (sin(angle), cos(angle));
    let fall = 2.0 * c * c * (far * s / c.max(0.05) - (height - from.y));
    let mut speed = sqrt(GRAVITY * far * far / fall.max(0.05)).min(LOB_TOP);
    let mut turn = 0.0;
    // Speeds known to fall short and to go long.
    let (mut short, mut long) = (0.0, LOB_TOP);
    let mut best = (f32::MAX, aimed(flat, turn, angle, speed));
    for _ in 0..20 {
        let vel = aimed(flat, turn, angle, speed);
        let mut ball = Ball::at(from);
        (ball.vel, ball.spin, ball.grass) = (vel, spin, grass);
        let mut down = None;
        for _ in 0..480 {
            let before = ball.pos;
            ball.fly();
            if ball.pos.y <= height && ball.pos.y <= before.y {
                // Never high enough counts as short.
                if before.y >= height {
                    let t = (before.y - height) / (before.y - ball.pos.y).max(1e-6);
                    down = Some(before.lerp(ball.pos, t.min(1.0)) - from);
                }
                break;
            }
        }
        let reach = down.map(|d| d.with_y(0.0));
        let went = reach.map_or(0.0, |d| d.length());
        if let Some(d) = reach {
            let miss = (d - flat * far).length();
            if miss < best.0 {
                best = (miss, vel);
            }
            if miss < 0.1 {
                break;
            }
            turn -= crate::maths::atan2(d.dot(Vec3::Y.cross(flat)), d.dot(flat));
        }
        if went < far {
            short = speed;
        } else {
            long = speed;
        }
        let guess = speed * sqrt(far / went.max(0.25 * far));
        speed = if reach.is_some() && guess > short && guess < long {
            guess
        } else {
            0.5 * (short + long)
        };
        // The bounds came from another heading: open them again.
        if long - short < 0.01 {
            (short, long) = (0.8 * short, (1.2 * long).min(LOB_TOP));
        }
    }
    if best.0 == f32::MAX {
        aimed(flat, turn, angle, LOB_TOP)
    } else {
        best.1
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::maths::{cos, sin};

    const GRASSES: [Grass; 3] = [Grass::Dry, Grass::Wet, Grass::Snow];

    fn kicked(pos: Vec3, vel: Vec3, spin: Vec3, grass: Grass) -> Ball {
        let mut ball = Ball::at(pos);
        (ball.vel, ball.spin, ball.grass) = (vel, spin, grass);
        ball
    }
    fn spot(x: f32, z: f32) -> Vec3 {
        Vec3::new(x, RADIUS, z)
    }
    fn up(speed: f32, angle: f32) -> Vec3 {
        Vec3::new(cos(angle), sin(angle), 0.0) * speed
    }
    /// Backspin of a ball that flies towards +x, rad/s.
    fn back(spin: f32) -> Vec3 {
        Vec3::Z * spin
    }

    #[test]
    fn drag_falls_in_the_crisis() {
        assert!((drag(5.0) - 0.45).abs() < 0.01 && (drag(20.0) - 0.2).abs() < 0.03);
        assert!(drag(12.0) < drag(10.0));
    }

    /// Furthest from the first direction on the way to 25 m.
    fn bend(mut ball: Ball) -> f32 {
        let mut most: f32 = 0.0;
        while ball.pos.x < 25.0 {
            ball.step();
            most = most.max(ball.pos.z.abs());
        }
        most
    }

    #[test]
    fn a_free_kick_bends() {
        let z = bend(kicked(
            spot(0.0, 0.0),
            up(27.0, 0.25),
            Vec3::Y * 50.0,
            Grass::Dry,
        ));
        println!("free kick bends {z} m");
        assert!((1.5..3.0).contains(&z), "{z}");
    }

    #[test]
    fn a_knuckle_ball_wobbles_a_little() {
        let mut most: f32 = 0.0;
        for k in 0..60 {
            let from = spot(k as f32 * 0.37 - 11.0, 0.0);
            for speed in [19.0, 23.0, 27.0, 34.0] {
                let mut ball = kicked(from, up(speed, 0.2), Vec3::ZERO, Grass::Dry);
                while ball.pos.x < from.x + 25.0 && ball.pos.x >= from.x && ball.vel.x > 1.0 {
                    ball.step();
                    most = most.max(ball.pos.z.abs());
                }
            }
        }
        println!("knuckle at most {most} m");
        assert!((0.1..0.45).contains(&most), "{most}");
    }

    #[test]
    fn topspin_dips_and_backspin_floats() {
        let height = |spin: f32| {
            let ball = kicked(spot(0.0, 0.0), up(22.0, 0.3), back(spin), Grass::Dry);
            ball.ahead(50).pos.y
        };
        assert!(height(-40.0) + 0.5 < height(0.0) && height(0.0) + 0.5 < height(40.0));
    }

    fn carry(mut ball: Ball) -> f32 {
        let from = ball.pos.x;
        for _ in 0..600 {
            if matches!(ball.step(), Some(Hit::Ground(_))) {
                break;
            }
        }
        ball.pos.x - from
    }

    #[test]
    fn a_goal_kick_carries() {
        let far = carry(kicked(
            spot(-45.0, 0.0),
            up(28.0, 0.698),
            back(30.0),
            Grass::Dry,
        ));
        println!("goal kick {far} m");
        assert!((55.0..65.0).contains(&far), "{far}");
    }

    #[test]
    fn a_drop_bounces_less_on_snow() {
        let high = |grass| {
            let mut ball = kicked(Vec3::Y * 2.0, Vec3::ZERO, Vec3::ZERO, grass);
            while !matches!(ball.step(), Some(Hit::Ground(_))) {}
            let mut top: f32 = 0.0;
            for _ in 0..60 {
                ball.step();
                top = top.max(ball.pos.y - RADIUS);
            }
            top
        };
        let [dry, wet, snow] = GRASSES.map(high);
        println!("bounce {dry} {wet} {snow} m");
        assert!((0.7..1.0).contains(&dry) && (wet - dry).abs() < 0.05 && snow < 0.5 * dry);
    }

    #[test]
    fn backspin_holds_up_and_topspin_kicks_on() {
        for grass in GRASSES {
            let after = |spin: f32| {
                let vel = Vec3::new(12.0, -7.0, 0.0);
                let mut ball = kicked(spot(0.0, 0.0), vel, back(spin), grass);
                assert!(matches!(ball.step(), Some(Hit::Ground(_))));
                ball.vel.x
            };
            assert!(after(60.0) + 1.5 < after(-150.0), "{grass:?}");
            assert!(after(60.0) < after(0.0) + 0.2 && after(0.0) < after(-150.0));
        }
    }

    #[test]
    fn a_ball_without_spin_skids_and_then_rolls() {
        let mut ball = kicked(spot(0.0, 0.0), Vec3::X * 10.0, Vec3::ZERO, Grass::Dry);
        ball.step();
        assert!(ball.spin.z < 0.0 && ball.spin.z > rolling(ball.vel).z);
        let ball = ball.ahead(60);
        assert!((ball.spin - rolling(ball.vel)).length() < 1e-3);
        assert!(ball.vel.x < 6.0);
    }

    #[test]
    fn a_rolling_pass_goes_farther_on_wet_and_less_far_on_snow() {
        let [dry, wet, snow] = GRASSES.map(|grass| {
            let vel = Vec3::X * 10.0;
            let ball = kicked(spot(-40.0, 0.0), vel, rolling(vel), grass).ahead(1200);
            assert!(ball.vel.length() < 1e-3);
            ball.pos.x + 40.0
        });
        println!("rolls {dry} {wet} {snow} m");
        assert!(wet > dry && dry > snow && (18.0..40.0).contains(&dry));
    }

    #[test]
    fn a_pass_arrives_with_the_speed_it_was_made_for() {
        let mut worst: f32 = 0.0;
        for grass in GRASSES {
            for far in [10.0, 25.0, 40.0] {
                for last in [2.0, 5.0, 9.0] {
                    let vel = Vec3::X * ground_speed_on(grass, far, last);
                    let mut ball = kicked(spot(-45.0, 0.0), vel, rolling(vel), grass);
                    while ball.pos.x < far - 45.0 && ball.vel.x > 0.0 {
                        ball.step();
                    }
                    let off = (ball.vel.x - last).abs();
                    worst = worst.max(off);
                }
            }
        }
        println!("ground speed off by {worst}");
        assert!(worst < 0.3, "{worst}");
        assert_eq!(
            ground_speed(25.0, 5.0),
            ground_speed_on(Grass::Dry, 25.0, 5.0)
        );
    }

    /// Inside the net, or as far beyond as it gives.
    fn held(p: Vec3) -> bool {
        let deep = p.x.abs() - HALF_LENGTH;
        deep < NET_DEPTH + 0.3 && p.z.abs() < GOAL_HALF + 0.3 && p.y < GOAL_HEIGHT + 0.3
    }
    fn in_goal(p: Vec3) -> bool {
        let deep = p.x.abs() - HALF_LENGTH;
        deep > 0.0 && deep < NET_DEPTH && p.z.abs() < GOAL_HALF && p.y < GOAL_HEIGHT
    }
    /// Many directions, the same every time.
    fn ways() -> impl Iterator<Item = Vec3> {
        (0..400).map(|i| {
            let y = 1.0 - (i as f32 + 0.5) / 200.0;
            let a = i as f32 * 2.399_963;
            let r = sqrt(1.0 - y * y);
            Vec3::new(r * cos(a), y, r * sin(a))
        })
    }

    #[test]
    fn nets_hold_from_inside() {
        for side in [-1.0, 1.0] {
            let start = Vec3::new((HALF_LENGTH + 1.0) * side, 1.2, 0.3);
            for (i, way) in ways().enumerate() {
                // Out through the mouth is allowed.
                if way.x * side < -0.3 {
                    continue;
                }
                let speed = [45.0, 30.0, 12.0][i % 3];
                let mut ball = kicked(start, way * speed, Vec3::ZERO, Grass::Dry);
                for _ in 0..240 {
                    ball.step();
                    let deep = ball.pos.x * side - HALF_LENGTH;
                    assert!(deep < 0.0 || held(ball.pos), "{way} {speed} {}", ball.pos);
                }
            }
        }
    }

    #[test]
    fn nets_keep_out_from_outside() {
        for side in [-1.0, 1.0] {
            let middle = Vec3::new((HALF_LENGTH + 1.0) * side, 1.2, 0.0);
            for (i, way) in ways().enumerate() {
                for off in [
                    Vec3::ZERO,
                    Vec3::new(0.8, 1.1, 3.4),
                    Vec3::new(-0.9, -1.0, -2.5),
                ] {
                    let mut from = middle + off + way * 7.0;
                    // Behind the goal line, above the grass: flanks, roof and back.
                    let deep = from.x * side - HALF_LENGTH;
                    from.y = from.y.max(RADIUS);
                    let overlaps = deep < NET_DEPTH + RADIUS && from.z.abs() < GOAL_HALF + RADIUS;
                    if deep < 0.3 || (overlaps && from.y < GOAL_HEIGHT + RADIUS) {
                        continue;
                    }
                    let speed = [45.0, 30.0, 12.0][i % 3];
                    let mut ball = kicked(from, -way * speed, Vec3::ZERO, Grass::Dry);
                    for _ in 0..180 {
                        ball.step();
                        // Round by the mouth is another matter.
                        if ball.pos.x * side < HALF_LENGTH + 0.05 {
                            break;
                        }
                        assert!(!in_goal(ball.pos), "{from} {way} {speed} {}", ball.pos);
                    }
                }
            }
        }
    }

    #[test]
    fn the_net_catches_softly_says_so_once_and_the_ball_lies_still() {
        for speed in [8.0, 20.0, 32.0, 45.0] {
            let mut ball = kicked(
                Vec3::new(46.0, 0.8, 1.0),
                up(speed, 0.15),
                Vec3::ZERO,
                Grass::Dry,
            );
            let (mut told, mut slowing, mut deepest) = (0, 0, 0.0f32);
            for _ in 0..240 {
                let before = ball.vel.x;
                if let Some(Hit::Net(v)) = ball.step() {
                    told += 1;
                    let deep = ball.pos.x - HALF_LENGTH;
                    assert!(
                        v > 1.0 && (deep - (NET_DEPTH - RADIUS)).abs() < 0.1,
                        "{deep}"
                    );
                }
                slowing += u32::from(told > 0 && ball.vel.x < before - 0.5);
                deepest = deepest.max(ball.pos.x - HALF_LENGTH);
            }
            println!(
                "net {speed}: gives {} m, {slowing} ticks",
                deepest - NET_DEPTH
            );
            assert_eq!(told, 1);
            assert!(slowing >= 2 && deepest < NET_DEPTH + 0.3);
            assert!(in_goal(ball.pos) && ball.pos.y < RADIUS + 0.01 && ball.vel.length() < 0.05);
        }
    }

    #[test]
    fn a_shot_at_the_post_or_bar_comes_back() {
        for at in [
            Vec3::new(45.0, 0.5, GOAL_HALF + POST),
            Vec3::new(45.0, GOAL_HEIGHT + POST, 0.0),
        ] {
            let mut ball = kicked(at, Vec3::new(25.0, 3.5, 0.0), Vec3::ZERO, Grass::Dry);
            if at.z == 0.0 {
                ball.vel.y = 1.4;
            }
            let post = (0..60).find_map(|_| match ball.step() {
                Some(Hit::Frame(v)) => Some(v),
                _ => None,
            });
            assert!(post.is_some() && ball.vel.x < 0.0, "{at} {}", ball.vel);
        }
        // And from behind.
        let from = Vec3::new(HALF_LENGTH + 2.0, 0.5, GOAL_HALF + POST);
        let mut ball = kicked(from, Vec3::new(-25.0, 2.0, 0.0), Vec3::ZERO, Grass::Dry);
        assert!(
            (0..60)
                .filter_map(|_| ball.step())
                .any(|h| matches!(h, Hit::Frame(_)))
        );
    }

    /// How near the ball comes to a place.
    fn miss(mut ball: Ball, to: Vec3) -> f32 {
        let mut best = f32::MAX;
        for _ in 0..600 {
            let a = ball.pos;
            ball.step();
            let d = ball.pos - a;
            let t = ((to - a).dot(d) / d.length_squared().max(1e-9)).clamp(0.0, 1.0);
            best = best.min((a + d * t - to).length());
        }
        best
    }

    #[test]
    fn a_strike_passes_where_it_was_aimed() {
        let from = spot(20.0, -4.0);
        let mut worst: f32 = 0.0;
        for grass in GRASSES {
            for (dx, z, y) in [
                (10.0, 0.0, 0.11),
                (18.0, 8.0, 1.0),
                (25.0, -12.0, 2.2),
                (30.0, 3.0, 0.5),
            ] {
                for spin in [Vec3::ZERO, Vec3::Y * 50.0, Vec3::Y * -50.0, back(-30.0)] {
                    for speed in [24.0, 32.0] {
                        let to = Vec3::new(20.0 + dx, y, -4.0 + z);
                        let vel = strike(from, to, speed, spin, grass);
                        assert!((vel.length() - speed).abs() < 0.1);
                        let off = miss(kicked(from, vel, spin, grass), to);
                        worst = worst.max(off);
                        assert!(off < 0.15, "{to} {speed} {spin} {off}");
                    }
                }
            }
        }
        println!("strike off by {worst}");
        let far = strike(from, spot(-50.0, 0.0), 15.0, Vec3::ZERO, Grass::Dry);
        assert!(far.x < 0.0 && far.y > 0.5 * far.x.abs() && far.y < 1.1 * far.x.abs());
    }

    #[test]
    fn a_lob_comes_down_where_it_was_aimed() {
        let from = spot(-30.0, 5.0);
        let mut worst: f32 = 0.0;
        for grass in [Grass::Dry, Grass::Snow] {
            for (dx, z, y) in [
                (12.0, 0.0, 0.11),
                (25.0, 10.0, 0.11),
                (40.0, -20.0, 1.8),
                (50.0, 0.0, 0.11),
            ] {
                for spin in [Vec3::ZERO, Vec3::Y * 40.0, back(30.0)] {
                    for angle in [0.45, 0.65, 0.9] {
                        let to = Vec3::new(-30.0 + dx, y, 5.0 + z);
                        let vel = lob(from, to, angle, spin, grass);
                        assert!(vel.length() <= 34.01);
                        assert!((vel.y - vel.length() * sin(angle)).abs() < 0.01);
                        let mut ball = kicked(from, vel, spin, grass);
                        for _ in 0..600 {
                            let a = ball.pos;
                            ball.step();
                            if ball.pos.y <= y.max(RADIUS) && ball.pos.y <= a.y {
                                let t = (a.y - y) / (a.y - ball.pos.y).max(1e-6);
                                ball.pos = a.lerp(ball.pos, t.clamp(0.0, 1.0));
                                break;
                            }
                        }
                        let off = (ball.pos - to).with_y(0.0).length();
                        // Out of reach at full power is no fault.
                        if vel.length() < 33.9 {
                            worst = worst.max(off);
                            assert!(off < 0.3, "{to} {angle} {spin} {off}");
                        }
                    }
                }
            }
        }
        println!("lob off by {worst}");
    }

    #[test]
    fn the_same_every_time_and_finite() {
        for (i, way) in ways().enumerate() {
            let grass = GRASSES[i % 3];
            let ball = kicked(
                spot(40.0, 2.0),
                way * 40.0,
                Vec3::new(way.z, way.x, way.y) * 80.0,
                grass,
            );
            let (a, b) = (ball.ahead(300), ball.ahead(150).ahead(150));
            assert_eq!(a, b);
            assert!(
                a.pos.is_finite() && a.vel.is_finite() && a.spin.is_finite() && a.rot.is_finite()
            );
        }
        let still = Ball::at(spot(0.0, 0.0)).ahead(100);
        assert_eq!((still.pos, still.vel), (spot(0.0, 0.0), Vec3::ZERO));
        let nowhere = strike(spot(0.0, 0.0), spot(0.0, 0.0), 10.0, Vec3::ZERO, Grass::Dry);
        assert!(nowhere.is_finite());
        assert!(lob(spot(0.0, 0.0), spot(0.0, 0.0), 0.7, Vec3::ZERO, Grass::Dry).is_finite());
    }

    #[test]
    #[ignore = "a measurement: run with --ignored in release"]
    fn a_step_is_cheap() {
        for (name, from) in [
            ("open", spot(-40.0, 0.0)),
            ("goal", Vec3::new(53.0, 1.0, 0.0)),
        ] {
            let ball = kicked(from, up(25.0, 0.4), Vec3::Y * 40.0, Grass::Dry);
            let start = std::time::Instant::now();
            for _ in 0..20_000 {
                std::hint::black_box(std::hint::black_box(ball).ahead(100));
            }
            println!("{name}: {} us a step", start.elapsed().as_secs_f64() / 2.0);
        }
        let (a, b) = (spot(0.0, 0.0), spot(30.0, 5.0));
        let start = std::time::Instant::now();
        for _ in 0..1000 {
            std::hint::black_box(strike(
                std::hint::black_box(a),
                b,
                28.0,
                Vec3::Y * 40.0,
                Grass::Dry,
            ));
            std::hint::black_box(lob(
                std::hint::black_box(a),
                b,
                0.6,
                Vec3::Y * 40.0,
                Grass::Dry,
            ));
        }
        println!("strike and lob: {} us", start.elapsed().as_secs_f64() * 1e3);
    }
}
