//! The course of a match: clock, restarts, goals, halves. Owner: `brains`. Still missing: offside, fouls and cards, added time,
//! extra time, penalties, substitutions, walls and real run-ups at free kicks.

use crate::World;
use crate::ball::{Ball, RADIUS};
use crate::body::{Act, Make, Meet, Part, Player, timing};
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, HALF_WIDTH, SMALL_DEPTH};
use crate::team::Setup;
use crate::touch;
use netplay::glam::Vec3;

/// `Phase` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    /// The teams stand for it; the kick follows.
    #[default]
    KickOff = 0,
    Play = 1,
    ThrowIn = 2,
    GoalKick = 3,
    Corner = 4,
    FreeKick = 5,
    Penalty = 6,
    /// Celebration.
    Goal = 7,
    /// Between any two halves, also of extra time.
    HalfTime = 8,
    FullTime = 9,
    Shootout = 10,
}

/// What follows when the scores are level after two halves. `Ends` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Ends {
    #[default]
    Draw = 0,
    /// Extra time, then a shootout.
    Extra = 1,
    Shootout = 2,
    /// Nothing is played but a shootout.
    OnlyShootout = 3,
}
impl Ends {
    pub fn of(n: u32) -> Self {
        [Self::Draw, Self::Extra, Self::Shootout, Self::OnlyShootout][n as usize & 3]
    }
}

/// Ticks that a phase lasts before the ball is played.
const fn pause(phase: Phase) -> u16 {
    match phase {
        Phase::KickOff => 150,
        Phase::Goal => 420,
        Phase::HalfTime => 300,
        Phase::Play | Phase::FullTime => 0,
        _ => 130,
    }
}

impl World {
    pub fn enter(&mut self, phase: Phase) {
        self.phase = phase;
        self.since = 0;
        self.owner = None;
    }

    /// A restart by `team` from `at`.
    fn restart(&mut self, phase: Phase, team: usize, at: Vec3) {
        self.enter(phase);
        self.taking = team as u8;
        self.spot = at;
    }

    pub fn rules(&mut self, setup: &Setup) {
        self.since = self.since.saturating_add(1);
        match self.phase {
            Phase::Play => self.play(),
            Phase::FullTime => {}
            Phase::Goal => {
                if self.since >= pause(self.phase) {
                    // Who let it in kicks off.
                    self.kick_off(setup, usize::from(self.taking));
                }
            }
            Phase::HalfTime => {
                if self.since >= pause(self.phase) {
                    self.half = 1;
                    self.clock = 0;
                    self.kick_off(setup, 1);
                }
            }
            _ => {
                if self.since > 40 {
                    self.ball = Ball::at(self.spot.with_y(RADIUS));
                    let taker = self.taker();
                    let p = &mut self.players[taker];
                    let to = self.spot - p.pos;
                    // Nobody waits for the taker.
                    if self.since == pause(self.phase) - 30 && to.length() > 4.0 {
                        p.pos = self.spot - to.normalize_or_zero() * 2.0;
                    }
                }
                if self.since >= pause(self.phase) {
                    self.release(setup);
                }
            }
        }
    }

    /// The taker plays the ball to a mate who stands well. Now without the pad.
    fn release(&mut self, setup: &Setup) {
        let taker = self.taker();
        let team = taker / 11;
        let (phase, side) = (self.phase, self.attacks(team));
        let toward = match phase {
            Phase::Corner => Vec3::new((HALF_LENGTH - 9.0) * side, 0.0, 0.0),
            Phase::GoalKick => Vec3::new(-10.0 * side, 0.0, self.spot.z * 3.0),
            _ => self.spot * 0.8 + Vec3::X * (6.0 * side),
        };
        let mate = self
            .mates(taker)
            .filter(|(i, _)| *i != taker && !i.is_multiple_of(11))
            .map(|(_, p)| p.pos)
            .min_by(|a, b| (*a - toward).length().total_cmp(&(*b - toward).length()))
            .unwrap_or(toward);
        let to = (mate - self.spot).with_y(0.0).normalize_or_zero();
        let lofted = matches!(phase, Phase::Corner | Phase::GoalKick);
        let p = &mut self.players[taker];
        p.begin(Act::Move, Meet::default());
        p.pos = self.spot - to * 0.45;
        p.vel = Vec3::ZERO;
        p.yaw = crate::maths::yaw_of(to);
        let skills = &setup.teams[team].squad[usize::from(p.shirt)];
        touch::begin(
            p,
            Make::Pass { to: mate, lofted },
            &self.ball,
            skills,
            &mut self.dice,
        );
        if phase == Phase::ThrowIn {
            p.act = Act::ThrowIn;
            p.meet.part = Part::BothHands;
            p.meet.tick = timing(Act::ThrowIn).0;
            p.meet.at = p.pos + Vec3::Y * 2.1;
            p.meet.vel = to * (mate - self.spot).length().clamp(5.0, 13.0) + Vec3::Y * 2.0;
        }
        (self.phase, self.owner, self.last) = (Phase::Play, None, taker as u8);
    }

    pub fn taker(&self) -> usize {
        let team = usize::from(self.taking);
        match self.phase {
            Phase::GoalKick => team * 11,
            _ => self.nearest(team, self.spot),
        }
    }

    pub fn kick_off(&mut self, setup: &Setup, team: usize) {
        self.restart(Phase::KickOff, team, Vec3::ZERO);
        self.ball = Ball::at(Vec3::Y * RADIUS);
        for i in 0..22 {
            let at = crate::brain::home(self, setup, i);
            let p = &mut self.players[i];
            *p = Player {
                pos: at,
                yaw: crate::maths::yaw_of(-at),
                breath: p.breath,
                shirt: p.shirt,
                booked: p.booked,
                gone: p.gone,
                ..Player::default()
            };
        }
    }

    fn play(&mut self) {
        self.clock += 1;
        if self.players[usize::from(self.last)].act == Act::ThrowIn {
            return; // still in the hands, behind the line
        }
        let ball = self.ball.pos;
        let side = if ball.x < 0.0 { -1.0 } else { 1.0 };
        let deep = ball.x * side - HALF_LENGTH;
        if deep > RADIUS {
            let attackers = usize::from(self.attacks(0) != side);
            if ball.z.abs() < GOAL_HALF && ball.y < GOAL_HEIGHT {
                self.score[attackers] += 1;
                self.scorer = self.last;
                self.enter(Phase::Goal);
                self.taking = 1 - attackers as u8;
                let hero = usize::from(self.last);
                if hero / 11 == attackers {
                    self.players[hero].begin(Act::Celebrate, Meet::default());
                }
                return;
            }
            let z = if ball.z < 0.0 { -1.0 } else { 1.0 };
            if usize::from(self.last) / 11 == attackers {
                let at = Vec3::new((HALF_LENGTH - SMALL_DEPTH) * side, 0.0, 5.0 * z);
                self.restart(Phase::GoalKick, 1 - attackers, at);
            } else {
                let at = Vec3::new((HALF_LENGTH - 0.3) * side, 0.0, (HALF_WIDTH - 0.3) * z);
                self.restart(Phase::Corner, attackers, at);
            }
        } else if ball.z.abs() > HALF_WIDTH + RADIUS {
            let at = Vec3::new(ball.x, 0.0, ball.z.clamp(-HALF_WIDTH, HALF_WIDTH));
            self.restart(Phase::ThrowIn, 1 - usize::from(self.last) / 11, at);
        } else if self.clock >= self.half_ticks {
            self.enter(if self.half == 0 {
                Phase::HalfTime
            } else {
                Phase::FullTime
            });
        }
    }
}
