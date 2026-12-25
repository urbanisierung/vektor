//! The course of a match: clock, added time, goals, dead balls, halves and what follows them.

use crate::ball::{Ball, RADIUS};
use crate::body::{Act, Meet, Player};
use crate::maths::yaw_of;
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, HALF_WIDTH, SMALL_DEPTH};
use crate::referee::{self, react, sign};
use crate::team::Setup;
use crate::{World, count, drill, setpiece, shootout, subs};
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

/// Ticks of a celebration and of a break between halves.
const CELEBRATION: u16 = 360;
const BREAK: u16 = 300;
/// Added time, display minutes; stoppages are counted in quarters of one.
const ADDED_MOST: u16 = 6;
/// The half does not end while somebody has the ball this near the goal.
const DANGER: f32 = 25.0;

impl World {
    pub fn enter(&mut self, phase: Phase) {
        self.phase = phase;
        self.since = 0;
        self.owner = None;
    }

    /// A dead ball: `team` plays it from `at`.
    pub fn restart(&mut self, setup: &Setup, phase: Phase, team: usize, at: Vec3) {
        self.enter(phase);
        self.taking = team as u8;
        self.spot = at;
        for p in &mut self.players {
            if matches!(p.act, Act::Hold | Act::Celebrate) {
                p.begin(Act::Move, Meet::default());
            }
        }
        referee::dead_ball(self);
        subs::dead_ball(self);
        setpiece::arrange(self, setup);
    }

    pub fn rules(&mut self, setup: &Setup) {
        self.since = self.since.saturating_add(1);
        subs::run(self);
        referee::move_officials(self);
        if self.drill != 0 {
            return drill::run(self, setup);
        }
        match self.phase {
            Phase::Play => {
                self.go_on = false;
                self.play(setup);
            }
            Phase::FullTime => self.go_on = false,
            Phase::Goal => {
                self.celebrate();
                if self.since >= CELEBRATION || self.go_on {
                    self.go_on = false;
                    // Who let it in kicks off.
                    self.restart(setup, Phase::KickOff, usize::from(self.taking), Vec3::ZERO);
                }
            }
            Phase::HalfTime => {
                if self.since >= BREAK || self.go_on {
                    self.go_on = false;
                    self.half += 1;
                    if self.half == 2 {
                        self.half_ticks /= 3;
                    }
                    self.clock = 0;
                    (self.referee.added, self.referee.lost) = (0, 0);
                    self.kick_off(setup, usize::from(self.half & 1));
                }
            }
            Phase::Shootout => shootout::run(self, setup),
            _ => setpiece::run(self, setup),
        }
    }

    /// Both teams stand in their halves already.
    pub fn kick_off(&mut self, setup: &Setup, team: usize) {
        // A card that waits is shown first: whoever is sent off does not come back.
        referee::dead_ball(self);
        subs::at_the_break(self);
        self.restart(setup, Phase::KickOff, team, Vec3::ZERO);
        self.ball = Ball::at(Vec3::Y * RADIUS);
        for i in 0..22 {
            let at = self.set.post[i];
            let p = &mut self.players[i];
            *p = Player {
                pos: if p.gone { p.pos } else { at },
                yaw: yaw_of(-at),
                breath: p.breath,
                shirt: p.shirt,
                booked: p.booked,
                gone: p.gone,
                ..Player::default()
            };
        }
    }

    /// Ticks of one minute on the display.
    pub fn minute(&self) -> u32 {
        (self.half_ticks / if self.half < 2 { 45 } else { 15 }).max(1)
    }

    fn time_up(&mut self) -> bool {
        if self.clock < self.half_ticks {
            return false;
        }
        if self.referee.added == 0 {
            self.referee.added = (1 + self.referee.lost / 4).min(ADDED_MOST) as u8;
        }
        let limit = self.half_ticks + u32::from(self.referee.added) * self.minute();
        let team = usize::from(self.owner.unwrap_or(self.last)) / 11;
        let attack = self.ball.pos.x * self.attacks(team) > HALF_LENGTH - DANGER;
        // A penalty or a shot on its way is waited for.
        let shot = self.referee.shoots() || self.players[usize::from(self.last)].act == Act::Shoot;
        let most = limit + self.minute() * if shot { 2 } else { 1 };
        self.clock >= most || (self.clock >= limit && !attack && !shot)
    }

    fn end_half(&mut self, setup: &Setup) {
        self.whistle(0, 3.0);
        let level = self.score[0] == self.score[1];
        match self.half {
            0 | 2 => self.enter(Phase::HalfTime),
            1 if level && self.ends == Ends::Extra => self.enter(Phase::HalfTime),
            _ if level && self.ends != Ends::Draw => shootout::begin(self, setup),
            _ => self.enter(Phase::FullTime),
        }
    }

    fn play(&mut self, setup: &Setup) {
        self.clock += 1;
        if self.players[usize::from(self.last)].act == Act::ThrowIn {
            return; // still in the hands, behind the line
        }
        if referee::judge(self, setup) {
            return;
        }
        let ball = self.ball.pos;
        let side = if ball.x < 0.0 { -1.0 } else { 1.0 };
        let deep = ball.x * side - HALF_LENGTH;
        let over = deep > RADIUS;
        let attackers = usize::from(self.attacks(0) != side);
        let inside = over && ball.z.abs() < GOAL_HALF && ball.y < GOAL_HEIGHT;
        // Straight from an indirect free kick it does not count.
        if inside && !self.referee.indirect {
            self.goal(attackers);
        } else if (over || ball.z.abs() > HALF_WIDTH + RADIUS) && referee::cut_short(self, setup) {
            // The foul is given after all.
        } else if self.time_up() {
            self.end_half(setup);
        } else if over {
            let z = if ball.z < 0.0 { -1.0 } else { 1.0 };
            if usize::from(self.last) / 11 == attackers {
                let at = Vec3::new((HALF_LENGTH - SMALL_DEPTH) * side, 0.0, 5.0 * z);
                self.restart(setup, Phase::GoalKick, 1 - attackers, at);
                referee::signal(self, 0, sign::POINT, at);
            } else {
                let at = Vec3::new((HALF_LENGTH - 0.3) * side, 0.0, (HALF_WIDTH - 0.3) * z);
                self.counts[attackers][count::CORNERS] += 1;
                self.restart(setup, Phase::Corner, attackers, at);
                referee::signal(self, 0, sign::POINT, at);
            }
        } else if ball.z.abs() > HALF_WIDTH + RADIUS {
            let at = Vec3::new(ball.x, 0.0, ball.z.clamp(-HALF_WIDTH, HALF_WIDTH));
            let team = 1 - usize::from(self.last) / 11;
            self.restart(setup, Phase::ThrowIn, team, at);
            let assistant = if at.x > 0.0 { 1 } else { 2 };
            let toward =
                at.with_z(self.officials[assistant].pos.z) + Vec3::X * self.attacks(team) * 9.0;
            referee::signal(self, assistant, sign::FLAG_ALONG, toward);
        }
    }

    fn goal(&mut self, team: usize) {
        referee::scored(self, team);
        self.score[team] += 1;
        self.scorer = self.last;
        self.referee.lost += 4;
        self.whistle(1 - team, 2.0);
        self.enter(Phase::Goal);
        self.taking = 1 - team as u8;
        self.set = setpiece::Set::default();
        let hero = usize::from(self.last);
        // Nobody celebrates an own goal of their own.
        if hero / 11 == team {
            self.set.hero = Some(self.last);
            self.players[hero].begin(Act::Celebrate, Meet::default());
            self.players[hero].variant = ((self.dice.roll() + 1.0) * 2.99) as u8;
        }
    }

    fn celebrate(&mut self) {
        if let Some(hero) = self.set.hero.map(usize::from) {
            let p = &mut self.players[hero];
            if p.vel.length() > 0.5 {
                p.yaw = yaw_of(p.vel);
            }
        }
        if self.since != 30 {
            return;
        }
        let beaten = usize::from(self.taking);
        for i in 0..22 {
            let roll = self.dice.roll();
            let own_goal = self.set.hero.is_none();
            let variant = if i / 11 == beaten {
                if roll > 0.0 {
                    react::HEAD_IN_HANDS
                } else {
                    react::HANDS_ON_HIPS
                }
            } else if own_goal {
                react::APPLAUSE
            } else {
                continue;
            };
            let p = &mut self.players[i];
            if p.free() && !p.gone && roll.abs() > 0.3 {
                p.begin(Act::React, Meet::default());
                p.variant = variant;
            }
        }
    }
}
