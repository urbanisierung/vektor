//! What a person at a pad means: which player they lead, and buttons turned into a `Want`. Owner: `match`.

use crate::World;
use crate::body::{Make, Want};
use crate::maths::along;
use crate::pitch::{GOAL_HALF, HALF_LENGTH};
use netplay::Input;
use netplay::glam::Vec3;

/// Bits of `Input::buttons`, `Button` in packages/football-wasm. Without the ball PASS presses a rival, SHOOT tackles, LOFT slides.
pub mod button {
    pub const PASS: u16 = 1;
    /// Into the way of a runner.
    pub const THROUGH: u16 = 2;
    pub const LOFT: u16 = 4;
    pub const SHOOT: u16 = 8;
    pub const SPRINT: u16 = 16;
    /// To the next player.
    pub const SWITCH: u16 = 32;
    /// Placed instead of hard with the ball, side steps without it.
    pub const FINESSE: u16 = 64;
    pub const TRICK: u16 = 128;
    /// The keeper comes out.
    pub const KEEPER: u16 = 256;
    /// With the ball a mate runs ahead; without it a second one presses.
    pub const CALL: u16 = 512;
}
/// Ticks without any control after which the computer leads the player too.
const IDLE: u16 = 150;
/// Ticks of holding a button for full power.
const FULL: f32 = 45.0;

/// How much a pad helps to find the mate and the corner. `Help` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Help {
    #[default]
    Full = 0,
    Some = 1,
    /// The ball goes where stick and power say.
    Bare = 2,
}
impl Help {
    pub const fn of(n: u32) -> Self {
        match n {
            0 => Self::Full,
            1 => Self::Some,
            _ => Self::Bare,
        }
    }
}

/// One person. `World::pads` has two, for two at one screen.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Pad {
    pub on: bool,
    pub team: u8,
    /// Index of their player, 0..22.
    pub leads: u8,
    pub input: Input,
    pub old: u16,
    /// Ticks since the last control.
    pub idle: u16,
    /// Ticks for which a button for the ball is held, and which one.
    pub held: u16,
    /// The button that is held for power, one bit of `button`, or 0.
    pub charge: u16,
    /// Where the ball would go now, and to whom (0..22, or 255).
    pub aim: Vec3,
    pub target: u8,
    /// -1..1 to the left, for free kicks and corners.
    pub curl: f32,
    pub help: Help,
}
impl Pad {
    pub fn read(&mut self, input: Input) {
        self.old = self.input.buttons;
        self.input = input;
        let still = input.x == 0 && input.y == 0 && input.buttons == 0;
        self.idle = if still {
            self.idle.saturating_add(1)
        } else {
            0
        };
    }
    pub fn asleep(&self) -> bool {
        self.idle >= IDLE
    }
    /// x of the stick is x of the pitch, forward is -z: the page turns the stick by its camera.
    fn stick(&self) -> Vec3 {
        let v = Vec3::new(f32::from(self.input.x), 0.0, -f32::from(self.input.y)) / 127.0;
        v.clamp_length_max(1.0)
    }
    pub fn power(&self) -> f32 {
        (f32::from(self.held) / FULL).min(1.0)
    }
}

/// Chooses whom each pad leads. The one with the ball, or the nearest to where it goes.
pub fn choose(world: &mut World) {
    for i in 0..2 {
        let pad = world.pads[i];
        if !pad.on {
            continue;
        }
        let team = usize::from(pad.team);
        let other = world.pads[1 - i];
        let taken = |p: usize| other.on && other.team == pad.team && usize::from(other.leads) == p;
        let has = world.owner.map(usize::from);
        let next = match has {
            Some(p) if p / 11 == team && !taken(p) => Some(p),
            _ => {
                let pressed = pad.input.buttons & !pad.old & button::SWITCH != 0;
                let lost = world.players[usize::from(pad.leads)].gone
                    || usize::from(pad.leads) / 11 != team;
                let far = |p: usize| {
                    let at = world.ball.pos + world.ball.vel * 0.5;
                    (world.players[p].pos - at).with_y(0.0).length()
                };
                let best = (team * 11 + 1..team * 11 + 11)
                    .filter(|&p| !world.players[p].gone && !taken(p))
                    .filter(|&p| !pressed || p != usize::from(pad.leads))
                    .min_by(|a, b| far(*a).total_cmp(&far(*b)));
                // Not without being asked, unless another one is much nearer to a loose ball.
                best.filter(|&p| pressed || lost || far(p) + 6.0 < far(usize::from(pad.leads)))
            }
        };
        if let Some(p) = next {
            world.pads[i].leads = p as u8;
        }
    }
}

/// The wish of a pad for its player. None: let the computer do it.
pub fn want(world: &mut World, i: usize) -> Option<Want> {
    let pad = world.pads[i];
    if !pad.on || pad.asleep() {
        return None;
    }
    let me = usize::from(pad.leads);
    let go = pad.stick();
    let mut want = Want {
        go,
        sprint: pad.input.pressed(button::SPRINT),
        ..Want::default()
    };
    let near = (world.ball.pos - world.players[me].pos)
        .with_y(0.0)
        .length()
        < 2.0;
    let ours = world
        .owner
        .is_some_and(|p| usize::from(p) / 11 == usize::from(pad.team));
    let actions = button::PASS | button::THROUGH | button::LOFT | button::SHOOT;
    let down = pad.input.buttons & actions;
    if ours && near {
        let released = pad.old & actions & !pad.input.buttons;
        if released != 0 && pad.held > 0 {
            want.make = with_ball(world, me, go, released, &pad);
        }
        world.pads[i].held = if down != 0 { pad.held + 1 } else { 0 };
    } else {
        world.pads[i].held = 0;
        let pressed = down & !pad.old;
        if pressed & button::SHOOT != 0 {
            want.make = Make::Tackle;
        } else if pressed & button::LOFT != 0 {
            want.make = Make::Slide;
        }
        if down & button::PASS != 0 {
            let to = world.ball.pos + world.ball.vel * 0.25 - world.players[me].pos;
            want.go = to.with_y(0.0).clamp_length_max(1.0);
        }
        if pad.input.pressed(button::FINESSE) {
            want.face = (world.ball.pos - world.players[me].pos).with_y(0.0);
        }
    }
    Some(want)
}

fn with_ball(world: &World, me: usize, go: Vec3, released: u16, pad: &Pad) -> Make {
    let p = &world.players[me];
    let ahead = if go.length_squared() > 0.04 {
        go.normalize()
    } else {
        along(p.yaw)
    };
    if released & button::SHOOT != 0 {
        let side = world.attacks(me / 11);
        let fine = pad.input.pressed(button::FINESSE);
        let z = if go.z.abs() > 0.3 {
            go.z.signum() * (GOAL_HALF - 0.7)
        } else {
            -p.pos.z * 0.1
        };
        let power = pad.power();
        return Make::Shoot {
            at: Vec3::new(HALF_LENGTH * side, 0.4 + 1.9 * power, z),
            power: if fine { power * 0.6 } else { power },
            curl: if fine { z.signum() * side } else { 0.0 },
        };
    }
    let lofted = released & button::LOFT != 0;
    let lead = if released & button::THROUGH != 0 {
        1.1
    } else {
        0.35
    };
    let wish = 6.0 + 34.0 * pad.power();
    // The mate who lies best in the direction of the stick, at about the distance of the press.
    let mut best = (f32::MAX, p.pos + ahead * wish);
    for (q, mate) in world.mates(me) {
        if q == me {
            continue;
        }
        let to = (mate.pos + mate.vel * lead - p.pos).with_y(0.0);
        let far = to.length();
        let off = 1.0 - to.dot(ahead) / far.max(0.1);
        let cost = off * 60.0 + (far - wish).abs() * 0.35;
        if off < 0.35 && far > 3.0 && cost < best.0 {
            best = (cost, mate.pos + mate.vel * (lead + far * 0.03));
        }
    }
    let to = if released & button::THROUGH != 0 {
        best.1 + ahead * 4.0
    } else {
        best.1
    };
    Make::Pass { to, lofted }
}

/// A restart taken by hand: what the pad wants done, once a button is let go. A first version, as with the ball.
pub fn restart(world: &mut World, i: usize) -> Option<Make> {
    let pad = world.pads[i];
    let actions = button::PASS | button::THROUGH | button::LOFT | button::SHOOT;
    let released = pad.old & actions & !pad.input.buttons;
    let make = (released != 0 && pad.held > 0).then(|| {
        let me = usize::from(pad.leads);
        with_ball(world, me, pad.stick(), released, &pad)
    });
    world.pads[i].held = if pad.input.buttons & actions != 0 {
        pad.held + 1
    } else {
        0
    };
    make
}
