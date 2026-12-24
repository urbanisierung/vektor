//! How one player moves, and what they are doing. Owner: `match`. What everybody wants comes as a `Want`, from the pad or from `brain`.

use crate::maths::{along, atan2, wrap, yaw_of};
use crate::team::{SKILLS, skill};
use netplay::DT;
use netplay::glam::Vec3;

/// What somebody does. The numbers are `Act` in packages/football-wasm; animation is chosen by them.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Act {
    /// Stands, walks, runs, with or without the ball.
    #[default]
    Move = 0,
    /// Along the grass with the inside of the foot.
    Pass = 1,
    /// Laces, hard.
    Shoot = 2,
    /// Under the ball: crosses, long balls, chips.
    Loft = 3,
    Volley = 4,
    Head = 5,
    /// Takes a ball out of the air or off the grass.
    Trap = 6,
    /// A foot towards the ball, standing.
    Tackle = 7,
    Slide = 8,
    /// The keeper: `variant` in `Dive`.
    Dive = 9,
    Catch = 10,
    /// The keeper has it in the hands.
    Hold = 11,
    /// Keeper: rolls or throws it out.
    Throw = 12,
    ThrowIn = 13,
    Punch = 14,
    /// Was brought down; lies, then gets up.
    Fall = 15,
    Stumble = 16,
    /// `variant`: which trick.
    Trick = 17,
    /// `variant`: which celebration.
    Celebrate = 18,
    /// Head in hands, hands on hips, appeals; `variant`.
    React = 19,
    /// Officials: whistle, arm, card, flag; `variant`.
    Signal = 20,
}

/// What touches the ball. `Part` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Part {
    #[default]
    None = 0,
    LeftFoot = 1,
    RightFoot = 2,
    Head = 3,
    Chest = 4,
    LeftHand = 5,
    RightHand = 6,
    BothHands = 7,
}

/// The one moment of an act in which the ball is met. Known as soon as the act begins, so that the picture can lead the foot there.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Meet {
    pub part: Part,
    /// Ticks after the act's beginning.
    pub tick: u16,
    pub at: Vec3,
    /// What the ball gets then.
    pub vel: Vec3,
    pub spin: Vec3,
}

/// `variant` of `Act::Trick`. `Trick` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Trick {
    /// The foot circles over the ball, and one goes the other way.
    #[default]
    StepOver = 0,
    /// The sole takes it to one's left, to one's right.
    RollLeft = 1,
    RollRight = 2,
    /// The sole pulls it back.
    DragBack = 3,
    /// Swings as if to shoot or pass, and does not.
    Feint = 4,
    /// Turns on the spot with the ball behind the standing leg.
    Turn = 5,
    /// A full turn over the ball.
    Roulette = 6,
    /// Past the rival with the outside of the foot, flat out.
    Burst = 7,
}

/// How somebody carries the body while moving.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Stance {
    #[default]
    Free = 0,
    /// Low, side steps, chest to `Want::face`: the defender in front of a dribbler.
    Jockey = 1,
    /// Body between the ball and a rival.
    Shield = 2,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Player {
    /// Feet on the ground, or how high they are off it.
    pub pos: Vec3,
    pub vel: Vec3,
    pub yaw: f32,
    /// Of the last tick, for leaning.
    pub push: Vec3,
    pub act: Act,
    pub variant: u8,
    /// Ticks since the act began.
    pub since: u16,
    pub meet: Meet,
    /// Ticks before the ball can be touched again.
    pub rest: u8,
    /// 1 fresh, 0 worn out.
    pub breath: f32,
    /// Which of the squad.
    pub shirt: u8,
    /// Yellow cards; `gone`: sent off or never there.
    pub booked: u8,
    pub gone: bool,
    /// Walks off to be replaced; the shirt changes at the touch line.
    pub leaves: bool,
    /// Runs flat out.
    pub sprints: bool,
    pub stance: Stance,
    /// Where in a cycle of two steps the legs are, 0..1: the left foot lands at 0, the right one at 0.5.
    pub stride: f32,
    /// Left and right foot on the ground: where it stands while `down`, else where it will land.
    pub feet: [Vec3; 2],
    pub down: [bool; 2],
    /// How far a foot in the air has got, 0..1.
    pub swing: [f32; 2],
}

/// What a player is asked to do next, every tick anew.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Want {
    /// Where to, on the ground; length 0..1 is the share of the speed.
    pub go: Vec3,
    pub sprint: bool,
    /// Look there while moving; zero: where one goes.
    pub face: Vec3,
    pub stance: Stance,
    pub make: Make,
}
/// Something with the ball, or against it.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Make {
    #[default]
    Nothing,
    /// To a place, arriving gently; `lofted` through the air.
    Pass {
        to: Vec3,
        lofted: bool,
    },
    /// At a place in the goal, `power` 0..1, `curl` -1..1 (positive bends to the left).
    Shoot {
        at: Vec3,
        power: f32,
        curl: f32,
    },
    /// Hard and low past everybody, to a place; `high`: a long flat ball through the air.
    Drive {
        to: Vec3,
        high: bool,
    },
    /// Over the keeper into the goal at `at`.
    Chip {
        at: Vec3,
    },
    Trick(Trick),
    Tackle,
    Slide,
}

/// Ticks until the ball is met, and until one can do something else.
pub const fn timing(act: Act) -> (u16, u16) {
    match act {
        Act::Pass => (9, 22),
        Act::Shoot => (13, 34),
        Act::Loft => (12, 30),
        Act::Head | Act::Volley => (10, 28),
        Act::Tackle => (7, 24),
        Act::Slide => (10, 62),
        Act::Dive => (14, 80),
        Act::Catch => (6, 20),
        Act::Trap => (3, 12),
        Act::Throw | Act::ThrowIn => (22, 40),
        Act::Fall => (0, 110),
        Act::Stumble => (0, 30),
        Act::React => (0, 80),
        Act::Signal => (0, 90),
        _ => (0, 0),
    }
}

impl Player {
    pub fn begin(&mut self, act: Act, meet: Meet) {
        (self.act, self.since, self.meet, self.variant) = (act, 0, meet, 0);
    }
    pub fn free(&self) -> bool {
        matches!(self.act, Act::Move | Act::Hold | Act::React)
    }
    /// Metres per second flat out, and at a run.
    pub fn top_speed(&self, skills: &[f32; SKILLS]) -> (f32, f32) {
        let fresh = 0.86 + 0.14 * self.breath;
        let top = (7.4 + 2.0 * skills[skill::PACE]) * fresh;
        (top, 5.6 * fresh)
    }

    /// One tick of running, turning and breathing.
    pub fn step(&mut self, want: &Want, skills: &[f32; SKILLS], has_ball: bool) {
        self.since = self.since.saturating_add(1);
        self.rest = self.rest.saturating_sub(1);
        let (_, end) = timing(self.act);
        if end > 0 && self.since >= end {
            self.begin(Act::Move, Meet::default());
        }
        let (top, run) = self.top_speed(skills);
        let mut speed = if want.sprint { top } else { run };
        if has_ball {
            speed *= 0.86 + 0.08 * skills[skill::DRIBBLING];
        }
        let mut goal = want.go.clamp_length_max(1.0) * speed;
        let grip = match self.act {
            Act::Move | Act::React | Act::Signal => 1.0,
            Act::Slide | Act::Fall | Act::Dive => {
                goal = Vec3::ZERO;
                0.35
            }
            _ => {
                goal *= 0.55;
                0.6
            }
        };
        // Pushing off is hard when already fast; braking and turning are quicker.
        let now = self.vel.length();
        let change = goal - self.vel;
        let gains = goal.length() > now && change.dot(self.vel) >= 0.0;
        let push = if gains {
            (5.5 + 3.5 * skills[skill::ACCELERATION]) * (1.15 - now / (top + 2.0)).max(0.12)
        } else {
            9.5
        } * grip;
        let step = change.clamp_length_max(push * DT);
        self.push = step / DT;
        self.vel += step;
        self.pos += self.vel * DT;
        self.sprints = want.sprint && now > run;
        let cost = if self.sprints { 0.010 } else { 0.0009 * now };
        let back = 0.004 * (1.0 - now / top).max(0.0);
        self.breath = (self.breath + (back - cost * (1.3 - 0.6 * skills[skill::STAMINA])) * DT)
            .clamp(0.0, 1.0);
        // They face where they run, or what they look at while they are slow.
        let ahead = if want.face != Vec3::ZERO && now < 5.0 {
            want.face
        } else if now > 0.4 {
            self.vel
        } else {
            want.go
        };
        if ahead.length_squared() > 1e-4 && (self.free() || self.act == Act::Trap) {
            let off = wrap(yaw_of(ahead) - self.yaw);
            let quick = 11.0 - 0.7 * now;
            self.yaw = wrap(self.yaw + off.clamp(-quick * DT, quick * DT));
        }
    }

    /// Angle from where they look to a direction, positive to the left.
    pub fn aside(&self, d: Vec3) -> f32 {
        let f = along(self.yaw);
        atan2(f.z * d.x - f.x * d.z, f.dot(d))
    }
}
