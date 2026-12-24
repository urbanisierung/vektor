//! How one player moves, and what they are doing. Owner: `match`. What everybody wants comes as a `Want`, from the pad or from `brain`.

use crate::ball::Grass;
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

/// Which kind of `Act::Pass`, `Loft`, `Shoot`, `Head` and `Trap` it is: `variant`, `Kind` in packages/football-wasm.
pub mod kind {
    /// Pass: the inside of the foot, the laces, the heel.
    pub const INSIDE: u8 = 0;
    pub const DRIVEN: u8 = 1;
    pub const BACK: u8 = 2;
    /// Shot: the laces, the inside with a bend, a dig under the ball.
    pub const LACES: u8 = 0;
    pub const PLACED: u8 = 1;
    pub const CHIP: u8 = 2;
    /// Header: standing, leaping, flat through the air.
    pub const STANDING: u8 = 0;
    pub const LEAP: u8 = 1;
    pub const DIVING: u8 = 2;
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
    /// The sole pulls it back.
    DragBack = 1,
    /// A full turn over the ball.
    Roulette = 2,
    /// The sole takes it sideways: to which side, the ball's speed after it says.
    Roll = 3,
    /// Swings as if to shoot or pass, or leans one way, and does not.
    Feint = 4,
    /// Up over a leg that comes in.
    Flick = 5,
    /// Past the rival with the heel, flat out.
    Heel = 6,
    /// Turns on the spot with the ball behind the standing leg.
    Turn = 7,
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
    /// How near the next rival is: 1 body to body, 0 further than three metres. Kicks get worse by it.
    pub pressed: f32,
    /// From here to that rival; zero: nobody within three metres.
    pub rival: Vec3,
    /// Ticks in which the legs do not follow: they fell for a trick or were charged.
    pub fooled: u8,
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
    /// Through the air with a bend, `curl` -1..1, positive to the left: corners, free kicks, crosses.
    Cross {
        to: Vec3,
        curl: f32,
    },
    /// Over the keeper into the goal at `at`.
    Chip {
        at: Vec3,
    },
    /// `to`: where the ball shall go, for those that need a side.
    Trick {
        which: Trick,
        to: Vec3,
    },
    Tackle,
    Slide,
}

/// Ticks until the ball is met at the earliest, and until one can do something else when it is met then.
pub const fn timing(act: Act) -> (u16, u16) {
    match act {
        Act::Pass => (11, 22),
        Act::Shoot => (16, 35),
        Act::Loft => (14, 30),
        Act::Head | Act::Volley => (12, 28),
        Act::Tackle => (10, 28),
        Act::Slide => (9, 58),
        Act::Dive => (14, 80),
        Act::Catch => (6, 20),
        Act::Trap => (2, 9),
        Act::Punch => (8, 30),
        Act::Throw | Act::ThrowIn => (22, 40),
        Act::Trick => (4, 20),
        Act::Fall => (0, 110),
        Act::Stumble => (0, 26),
        Act::React => (0, 80),
        Act::Signal => (0, 90),
        _ => (0, 0),
    }
}

/// How the legs answer. Real players: 9 m/s^2 off the mark, up to 12 in a hard cut, 30 km/h and more flat out.
mod legs {
    /// Flat out and at a run, m/s; both skills add to the first.
    pub const SLOWEST: f32 = 7.6;
    pub const PACE: f32 = 1.9;
    pub const RUN: f32 = 5.6;
    /// Side steps of a defender, and with a rival in the back.
    pub const JOCKEY: f32 = 4.4;
    pub const SHIELD: f32 = 2.6;
    /// Pushing off, m/s^2, and what the skill adds; braking and cutting.
    pub const START: f32 = 6.5;
    pub const ACCELERATION: f32 = 3.5;
    pub const CUT: f32 = 12.5;
    /// Braking straight ahead: a runner at full speed needs some steps.
    pub const BRAKE: f32 = 9.5;
    /// How quickly the push itself changes, m/s^3: a step has to be made first.
    pub const JERK: f32 = 260.0;
    /// Turning the body, rad/s: standing, and less per m/s.
    pub const SPIN: f32 = 13.0;
    pub const SPIN_LOSS: f32 = 0.9;
}

impl Player {
    pub fn begin(&mut self, act: Act, meet: Meet) {
        (self.act, self.since, self.meet, self.variant) = (act, 0, meet, 0);
    }
    pub fn free(&self) -> bool {
        matches!(self.act, Act::Move | Act::Hold | Act::React)
    }
    /// Has the ball in the hands.
    pub fn holds(&self) -> bool {
        self.act == Act::Hold
            || matches!(self.act, Act::Throw | Act::ThrowIn) && self.since <= self.meet.tick
    }
    /// Will meet the ball in `n` ticks; none: nothing is planned, or it is over.
    pub fn meets_in(&self) -> Option<u16> {
        let planned = self.meet.part != Part::None && self.since <= self.meet.tick;
        planned.then(|| self.meet.tick - self.since)
    }
    /// The tick in which the ball is met.
    pub fn meets(&self) -> bool {
        self.meet.part != Part::None && self.since == self.meet.tick + 1
    }
    /// Metres per second flat out, and at a run.
    pub fn top_speed(&self, skills: &[f32; SKILLS]) -> (f32, f32) {
        let fresh = 0.86 + 0.14 * self.breath;
        let top = (legs::SLOWEST + legs::PACE * skills[skill::PACE]) * fresh;
        (top, legs::RUN * fresh)
    }

    /// Where the body has to be to meet the ball with the foot in front of it.
    fn stand(&self) -> Vec3 {
        let way = if self.meet.vel.with_y(0.0).length_squared() > 1.0 {
            self.meet.vel.with_y(0.0).normalize()
        } else {
            along(self.yaw)
        };
        let far = match (self.act, self.variant) {
            (Act::Head, _) => 0.2,
            // The heel: the ball is behind.
            (Act::Pass, kind::BACK) => -0.4,
            _ => 0.45,
        };
        (self.meet.at - way * far).with_y(0.0)
    }

    /// One tick of running, turning and breathing.
    pub fn step(&mut self, want: &Want, skills: &[f32; SKILLS], has_ball: bool, grass: Grass) {
        self.since = self.since.saturating_add(1);
        self.rest = self.rest.saturating_sub(1);
        self.fooled = self.fooled.saturating_sub(1);
        let (first, mut end) = timing(self.act);
        let dives = self.act == Act::Head && self.variant == kind::DIVING;
        if dives {
            end += 60; // falls, lies, gets up
        }
        let late = if self.meet.part == Part::None {
            0
        } else {
            self.meet.tick.saturating_sub(first)
        };
        // An act is over, or the counter of somebody who only runs is full.
        let over = end > 0 && self.since >= end + late;
        if over || self.act == Act::Move && self.since > 60_000 {
            self.begin(Act::Move, Meet::default());
        }
        let moves = self.free();
        self.stance = if moves { want.stance } else { Stance::Free };
        let (top, run) = self.top_speed(skills);
        let now = self.vel.length();
        let mut speed = match self.stance {
            Stance::Jockey => legs::JOCKEY + 0.8 * skills[skill::ACCELERATION],
            Stance::Shield => legs::SHIELD,
            Stance::Free if want.sprint => top,
            Stance::Free => run,
        };
        if has_ball {
            speed *= 0.87 + 0.09 * skills[skill::DRIBBLING];
        }
        let mut goal = want.go.clamp_length_max(1.0) * speed;
        // Nobody runs backwards as fast as ahead.
        if moves && want.face != Vec3::ZERO && now < 5.0 {
            let back = 1.0 - goal.normalize_or_zero().dot(along(self.yaw));
            goal *= 1.0 - 0.2 * back;
        }
        let mut grip = match self.act {
            Act::Slide | Act::Fall | Act::Dive => {
                goal = Vec3::ZERO;
                0.35
            }
            Act::Stumble => {
                goal *= 0.4;
                0.5
            }
            Act::Trick => {
                goal *= 0.85;
                0.9
            }
            _ => 1.0,
        };
        // The steps before a kick bring the foot to the ball.
        let wait = self.meets_in().map(|n| f32::from(n.max(1)) * DT);
        if let Some(wait) = wait {
            let need = (self.stand() - self.pos) / wait;
            match self.act {
                Act::Move | Act::React => goal += (need - goal).clamp_length_max(1.6),
                Act::Pass | Act::Shoot | Act::Loft | Act::Volley | Act::Head => {
                    goal = need.clamp_length_max(top.min(now + 2.5));
                    grip = 1.4;
                }
                Act::Trap => goal = need.clamp_length_max(run.max(now)),
                Act::Tackle => goal = need.clamp_length_max(6.5),
                _ => {}
            }
        } else if matches!(
            self.act,
            Act::Pass | Act::Shoot | Act::Loft | Act::Volley | Act::Head
        ) {
            // The leg swings through; after a diving header one lies there.
            goal *= if dives { 0.0 } else { 0.6 };
            grip = if dives { 0.35 } else { 0.6 };
        } else if matches!(
            self.act,
            Act::Tackle | Act::Catch | Act::Throw | Act::ThrowIn | Act::Punch
        ) {
            goal *= 0.45;
            grip = 0.6;
        }
        if self.fooled > 0 {
            grip *= 0.25;
        }
        grip *= match grass {
            Grass::Dry => 1.0,
            Grass::Wet => 0.9,
            Grass::Snow => 0.72,
        };
        // Pushing off is hard when already fast; braking and turning are quicker. What goes the wrong way is braked at once.
        let change = goal - self.vel;
        let dir = goal.normalize_or(self.vel.normalize_or_zero());
        let along = self.vel.dot(dir);
        let aside = self.vel - dir * along;
        let cut = (legs::CUT + 2.0 * skills[skill::ACCELERATION]) * grip;
        let start = (legs::START + legs::ACCELERATION * skills[skill::ACCELERATION])
            * (1.2 - now / (top + 1.0)).clamp(0.12, 1.0)
            * grip;
        let brake = (legs::BRAKE + skills[skill::ACCELERATION]) * grip;
        let more = goal.length() - along;
        let ahead = (more / DT).clamp(-brake, if along < 0.0 { brake } else { start });
        let wish = (dir * ahead - (aside / DT).clamp_length_max(cut)).clamp_length_max(cut);
        self.push += (wish - self.push).clamp_length_max(legs::JERK * DT);
        // Never past what was wanted.
        self.push = self.push.clamp_length_max(change.length() / DT);
        self.vel += self.push * DT;
        self.pos += self.vel * DT;
        self.sprints = want.sprint && now > run;
        let cost = if self.sprints { 0.010 } else { 0.0009 * now };
        let back = 0.004 * (1.0 - now / top).max(0.0);
        self.breath = (self.breath + (back - cost * (1.3 - 0.6 * skills[skill::STAMINA])) * DT)
            .clamp(0.0, 1.0);
        // They face where they run, or what they look at while they are slow; before a kick where it goes.
        let ahead = if wait.is_some() && !moves {
            if self.act == Act::Trap || self.act == Act::Tackle {
                self.meet.at - self.pos
            } else if (self.act, self.variant) == (Act::Pass, kind::BACK) {
                -self.meet.vel
            } else {
                self.meet.vel
            }
        } else if want.face != Vec3::ZERO && now < 5.0 {
            want.face
        } else if want.go.length_squared() > 0.04 && now < 3.0 {
            want.go
        } else if now > 0.4 {
            self.vel
        } else {
            want.go
        }
        .with_y(0.0);
        let turns = moves || wait.is_some() || self.act == Act::Trap || self.act == Act::Trick;
        if ahead.length_squared() > 1e-4 && turns {
            let off = wrap(yaw_of(ahead) - self.yaw);
            let quick = (legs::SPIN - legs::SPIN_LOSS * now).max(4.0);
            self.yaw = wrap(self.yaw + off.clamp(-quick * DT, quick * DT));
        }
    }

    /// Angle from where they look to a direction, positive to the left.
    pub fn aside(&self, d: Vec3) -> f32 {
        let f = along(self.yaw);
        atan2(f.z * d.x - f.x * d.z, f.dot(d))
    }
}

/// Two bodies whose middles are nearer than this touch.
pub const BODY: f32 = 0.62;

/// Shoulder to shoulder: the stronger one gives way less, and a hard charge costs the other one the balance.
/// The speed with which they met, and whether `b` came into `a`; none if they are apart.
pub fn bump(a: &mut Player, b: &mut Player, strong: (f32, f32)) -> Option<(f32, bool)> {
    let away = (a.pos - b.pos).with_y(0.0);
    let far = away.length();
    if !(1e-3..BODY).contains(&far) {
        return None;
    }
    let n = away / far;
    let heavy = |p: &Player, s: f32| {
        let low = if p.stance == Stance::Shield {
            0.35
        } else {
            0.0
        };
        (0.6 + 0.8 * s + low) * if p.fooled > 0 { 0.6 } else { 1.0 }
    };
    let (ma, mb) = (heavy(a, strong.0), heavy(b, strong.1));
    let share = mb / (ma + mb);
    a.pos += n * ((BODY - far) * share);
    b.pos -= n * ((BODY - far) * (1.0 - share));
    let into = (b.vel - a.vel).dot(n);
    if into <= 0.0 {
        return Some((0.0, false));
    }
    let by_b = b.vel.dot(n) > -a.vel.dot(n);
    // Bodies give way over some ticks, or one sees them jump.
    let give = (into * 1.1).min(0.9);
    a.vel += n * (give * share);
    b.vel -= n * (give * (1.0 - share));
    let (hit, felt) = if by_b {
        (a, into * share)
    } else {
        (b, into * (1.0 - share))
    };
    if felt > 2.2 && hit.fooled == 0 {
        hit.fooled = (felt * 5.0).min(30.0) as u8;
        if felt > 3.4 && matches!(hit.act, Act::Move | Act::Trap | Act::Trick) {
            let side = hit.aside(if by_b { -n } else { n });
            hit.begin(Act::Stumble, Meet::default());
            // Charged from the left, from the right.
            hit.variant = if side > 0.0 { 1 } else { 2 };
        }
    }
    Some((into, by_b))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(p: &mut Player, want: &Want, ticks: u32) {
        for _ in 0..ticks {
            p.step(want, &[0.6; SKILLS], false, Grass::Dry);
        }
    }
    fn runner(speed: f32) -> Player {
        Player {
            vel: Vec3::X * speed,
            yaw: yaw_of(Vec3::X),
            breath: 1.0,
            ..Player::default()
        }
    }
    const EAST: Want = Want {
        go: Vec3::X,
        sprint: true,
        face: Vec3::ZERO,
        stance: Stance::Free,
        make: Make::Nothing,
    };

    #[test]
    fn the_first_step_comes_at_once_and_ten_metres_take_two_seconds() {
        let mut p = runner(0.0);
        run(&mut p, &EAST, 3);
        assert!(p.vel.x > 0.12, "after 50 ms {}", p.vel.x);
        let mut ticks = 3;
        while p.pos.x < 10.0 {
            run(&mut p, &EAST, 1);
            ticks += 1;
        }
        let time = ticks as f32 * DT;
        assert!((1.7..2.3).contains(&time), "{time}");
        run(&mut p, &EAST, 300);
        assert!((8.0..9.5).contains(&p.vel.x), "{}", p.vel.x);
    }

    #[test]
    fn a_turn_at_full_speed_costs_ground_and_pace() {
        let mut p = runner(8.5);
        let north = Want {
            go: Vec3::NEG_Z,
            ..EAST
        };
        let mut slowest = f32::MAX;
        let mut ticks = 0;
        while p.vel.x > 0.3 {
            run(&mut p, &north, 1);
            slowest = slowest.min(p.vel.length());
            ticks += 1;
        }
        assert!((2.0..6.0).contains(&p.pos.x), "goes on for {}", p.pos.x);
        assert!(
            (2.5..6.5).contains(&slowest) && (30..80).contains(&ticks),
            "{slowest} {ticks}"
        );
        // Standing, one is round in a third of a second.
        let mut p = runner(0.0);
        run(
            &mut p,
            &Want {
                go: Vec3::NEG_X,
                ..EAST
            },
            20,
        );
        assert!(p.aside(Vec3::NEG_X).abs() < 0.1);
    }

    #[test]
    fn snow_gives_less_hold() {
        let stop = |grass| {
            let mut p = runner(8.0);
            while p.vel.length() > 0.2 {
                p.step(&Want::default(), &[0.6; SKILLS], false, grass);
            }
            p.pos.x
        };
        let (dry, wet, snow) = (stop(Grass::Dry), stop(Grass::Wet), stop(Grass::Snow));
        assert!(
            (2.0..4.5).contains(&dry) && wet > dry && snow > wet * 1.1,
            "{dry} {wet} {snow}"
        );
    }

    #[test]
    fn who_jockeys_goes_sideways_and_looks_at_the_ball() {
        let mut p = runner(0.0);
        p.yaw = 0.0;
        let want = Want {
            face: Vec3::NEG_Z,
            stance: Stance::Jockey,
            ..EAST
        };
        run(&mut p, &want, 60);
        assert!(
            p.yaw.abs() < 0.05 && (3.0..5.5).contains(&p.vel.x),
            "{} {}",
            p.yaw,
            p.vel.x
        );
    }

    #[test]
    fn the_stronger_one_wins_shoulder_to_shoulder() {
        let (mut a, mut b) = (runner(6.0), runner(6.0));
        b.pos.z = 0.6;
        for _ in 0..30 {
            a.vel.z += 0.15;
            b.vel.z -= 0.15;
            a.pos += a.vel * DT;
            b.pos += b.vel * DT;
            bump(&mut a, &mut b, (0.9, 0.2));
        }
        assert!((a.pos.z + b.pos.z) * 0.5 > 0.33, "{} {}", a.pos.z, b.pos.z);
        // And a charge at full speed costs the balance.
        let (mut a, mut b) = (runner(0.0), runner(8.0));
        b.pos.x = -0.6;
        assert_eq!(bump(&mut a, &mut b, (0.4, 0.8)).map(|v| v.1), Some(true));
        assert_eq!(a.act, Act::Stumble);
    }
}
