//! What players without a person do. Owner: `brains`. `think` looks at the match every few ticks, a part of it at a time, and
//! remembers; `want` turns that into steps. Chance and mistakes come from `Level`, never from speed.

mod carry;
mod shape;
mod sight;

use crate::body::{Act, Make, Meet, Player, Stance, Want};
use crate::referee::react;
use crate::rules::Phase;
use crate::team::{Setup, plan, skill};
use crate::{PLAYERS, World, keeper, setpiece};
use carry::Choice;
use netplay::DT;
use netplay::glam::Vec3;
use sight::{STEP, STEPS, flat, goal_of};

const NOBODY: usize = 99;

/// Easy, normal, hard: how well the computer decides.
#[derive(Clone, Copy, Debug)]
pub struct Level {
    /// Ticks between two looks with the ball.
    pub looks: u32,
    /// How wrong the worth of a choice is seen.
    pub blur: f32,
    /// From which chance on a shot is taken.
    pub greedy: f32,
    /// Tackles per second in reach; how far marking is.
    pub bites: f32,
    pub loose: f32,
    /// Share of the pressing plan that is really done.
    pub press: f32,
    pub tricks: f32,
    /// How far shots go beside the aim.
    pub wild: f32,
    /// How far from the one with the ball they wait.
    pub room: f32,
    /// Ticks until they answer a pass, and between two looks at a ball that got away from the foot.
    pub late: u16,
    pub sharp: u32,
    /// Seconds by which the keeper answers later.
    pub dozes: f32,
    /// How many of a person's fouls against them the referee lets go.
    pub pardon: f32,
    /// How often the keeper guesses the side of a penalty.
    pub guesses: f32,
}
pub const LEVELS: [Level; 3] = [
    Level {
        looks: 36,
        blur: 0.035,
        greedy: 0.05,
        bites: 0.25,
        loose: 6.0,
        press: 0.4,
        tricks: 0.02,
        wild: 1.5,
        room: 2.2,
        late: 0,
        sharp: 6,
        dozes: 0.02,
        pardon: 0.0,
        guesses: 0.45,
    },
    Level {
        looks: 14,
        blur: 0.0021,
        greedy: 0.012,
        bites: 0.54,
        loose: 3.0,
        press: 0.85,
        tricks: 0.05,
        wild: 1.0,
        room: 2.2,
        late: 0,
        sharp: 6,
        dozes: 0.0,
        pardon: 0.0,
        guesses: 0.52,
    },
    Level {
        looks: 8,
        blur: 0.0009,
        greedy: 0.011,
        bites: 0.8,
        loose: 2.3,
        press: 1.0,
        tricks: 0.08,
        wild: 0.75,
        room: 2.2,
        late: 0,
        sharp: 6,
        dozes: -0.012,
        pardon: 0.0,
        guesses: 0.6,
    },
];

/// The same three against a person, who sees less and is slower than any of the computer's players.
/// Easy is for somebody who never played: `tests/balance.rs` holds how a simple person does.
pub const RIVALS: [Level; 3] = [
    Level {
        looks: 60,
        blur: 0.06,
        greedy: 0.2,
        bites: 0.08,
        loose: 10.0,
        press: 0.0,
        tricks: 0.02,
        wild: 3.5,
        room: 3.4,
        late: 40,
        sharp: 50,
        dozes: 0.2,
        pardon: 0.9,
        guesses: 0.35,
    },
    Level {
        looks: 42,
        blur: 0.045,
        greedy: 0.13,
        bites: 0.1,
        loose: 8.0,
        press: 0.1,
        tricks: 0.04,
        wild: 2.5,
        room: 3.0,
        late: 28,
        sharp: 35,
        dozes: 0.12,
        pardon: 0.8,
        guesses: 0.42,
    },
    Level {
        looks: 12,
        blur: 0.003,
        greedy: 0.015,
        bites: 0.45,
        loose: 3.0,
        press: 0.7,
        tricks: 0.08,
        wild: 1.0,
        room: 2.3,
        late: 8,
        sharp: 10,
        dozes: 0.0,
        pardon: 0.5,
        guesses: 0.55,
    },
];
/// Which of `LEVELS` the mates of a person play at: the weaker the rival, the better they help.
const MATES: [usize; 3] = [2, 2, 1];

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Task {
    /// Keeps a place.
    #[default]
    Hold,
    /// Behind their line, until `Mind::until`.
    Run,
    Mark,
}
/// What one player has in mind.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Mind {
    pub post: Vec3,
    pub task: Task,
    pub until: u32,
    /// With the ball, and when to think again.
    choice: Choice,
    next: u32,
    /// Ticks for which the ball is theirs already.
    pub had: u16,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TeamMind {
    /// The ball is theirs, or will be first.
    pub has: bool,
    /// Goes to the ball, and who secures behind; `NOBODY` as u8 if none.
    pub chaser: u8,
    pub second: u8,
    /// Seconds until the chaser has it, and where.
    pub when: f32,
    pub at: Vec3,
    /// Their or our own player on the ball.
    pub on_ball: usize,
    pub rival: usize,
    /// Who gave the last pass, for whom it is.
    pub from: u8,
    pub mate: u8,
    /// Tick in which the ball changed sides last.
    pub turned: u32,
}
impl Default for TeamMind {
    fn default() -> Self {
        let no = NOBODY as u8;
        Self {
            has: false,
            chaser: no,
            second: no,
            when: 9.0,
            at: Vec3::ZERO,
            on_ball: NOBODY,
            rival: NOBODY,
            from: no,
            mate: no,
            turned: 0,
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Minds {
    pub men: [Mind; PLAYERS],
    pub teams: [TeamMind; 2],
    /// Around what the teams move: the ball, or where a pass comes down.
    pub focus: Vec3,
    /// Of the ball, every `STEP` ticks.
    path: [Vec3; STEPS],
}
impl Default for Minds {
    fn default() -> Self {
        Self {
            men: [Mind::default(); PLAYERS],
            teams: [TeamMind::default(); 2],
            focus: Vec3::ZERO,
            path: [Vec3::ZERO; STEPS],
        }
    }
}

/// Once per tick of play, before anybody wants something.
pub fn think(world: &mut World, setup: &Setup) {
    let tick = world.tick;
    let fresh = world.since <= 1;
    if fresh {
        for mind in &mut world.minds.men {
            (mind.task, mind.next, mind.choice) = (Task::Hold, 0, Choice::default());
        }
        for team in &mut world.minds.teams {
            (team.mate, team.from) = (NOBODY as u8, NOBODY as u8);
        }
    }
    if fresh || world.kicked <= 1 || tick.is_multiple_of(3) {
        follow(world);
    }
    for team in 0..2 {
        let level = world.wits(team);
        if !world.minds.teams[team].has && (fresh || (tick + team as u32 * 6).is_multiple_of(12)) {
            shape::mark(world, team, &level);
        }
        with_ball(world, setup, team, &level);
    }
    for me in 0..PLAYERS {
        let had = &mut world.minds.men[me].had;
        *had = if world.owner == Some(me as u8) {
            had.saturating_add(1)
        } else {
            0
        };
        let mind = &world.minds.teams[me / 11];
        let mine = fresh || (tick + me as u32 * 5).is_multiple_of(11);
        if mine && mind.has && me != world.keeper(me / 11) && !world.players[me].gone {
            shape::offer(world, setup, me);
            if world.minds.men[me].task == Task::Run && world.minds.men[me].until == tick + 140 {
                call(world, me);
            }
        }
    }
}

/// An arm goes up: here.
fn call(world: &mut World, me: usize) {
    let p = &mut world.players[me];
    if p.act == Act::Move && p.meets_in().is_none() {
        p.begin(Act::React, Meet::default());
        p.variant = react::CALL;
    }
}

/// Where the ball goes, and who of each team is there first.
fn follow(world: &mut World) {
    let holder = world.players.iter().position(Player::holds);
    for (k, at) in world.minds.path.iter_mut().enumerate() {
        *at = world.flight.at(k * STEP as usize).0;
    }
    let path = world.minds.path;
    // A pass by hand: whom it is for, the pad knows.
    let last = usize::from(world.last);
    if world.kicked <= 3 && world.led(last) {
        let pad = world.pads.iter().find(|p| p.on && p.leads == world.last);
        let to = pad.map_or(NOBODY as u8, |p| p.target);
        let team = &mut world.minds.teams[last / 11];
        (team.mate, team.from) = (if to < 22 { to } else { NOBODY as u8 }, world.last);
    }
    let mut found = [(9.0_f32, NOBODY, Vec3::ZERO); 2];
    let mut real = [9.0_f32; 2];
    let mut second = [(99.0_f32, NOBODY); 2];
    for team in 0..2 {
        let keeper = world.keeper(team);
        let old = usize::from(world.minds.teams[team].chaser);
        let meant = usize::from(world.minds.teams[team].mate);
        // The one who has just passed it does not run after it: that is for the mate.
        let passes = meant < PLAYERS && world.owner.is_none() && world.kicked < 100;
        let passer = if passes {
            usize::from(world.minds.teams[team].from)
        } else {
            NOBODY
        };
        let men = world.mates(team * 11);
        let goal = goal_of(world, 1 - team);
        let ball = flat(world.ball.pos);
        let theirs = world.owner.is_some_and(|o| usize::from(o) / 11 != team);
        for (i, p) in men.filter(|(i, _)| *i != keeper && *i != passer) {
            // A person who is not in the way of the ball: a mate goes instead.
            let away = flat(p.pos - ball);
            if theirs && world.led(i) && (away.length() > 5.0 || away.dot(goal - ball) < 0.0) {
                continue;
            }
            let start = flat(p.pos + p.vel * 0.22);
            let down = f32::from(p.fooled) * DT;
            let get = |k: usize| {
                let time = (k as u32 * STEP) as f32 * DT;
                let far = (flat(path[k]) - start).length() - 0.7;
                (path[k].y < 1.9 && far < (time - down).max(0.0) * 7.2)
                    .then_some((time, flat(path[k])))
            };
            let last = flat(path[STEPS - 1]);
            let (time, at) = (0..STEPS).find_map(get).unwrap_or_else(|| {
                let time = (last - start).length() / 7.2;
                (time.max(STEPS as f32 * STEP as f32 * DT), last)
            });
            // Not a new one every moment; and for whom the pass is, goes.
            let bonus =
                if i == old { 0.12 } else { 0.0 } + if passes && i == meant { 0.7 } else { 0.0 };
            if time - bonus < found[team].0 {
                found[team] = (time - bonus, i, at);
                real[team] = time;
            }
        }
        // The next one behind.
        for (i, p) in world
            .mates(team * 11)
            .filter(|(i, _)| *i != keeper && *i != found[team].1)
        {
            let goal = goal_of(world, 1 - team);
            let ball = flat(world.ball.pos);
            let behind = ball + (goal - ball).normalize_or_zero() * 6.0;
            let far = flat(p.pos - behind).length();
            if far < second[team].0 {
                second[team] = (far, i);
            }
        }
    }
    let owner = world.owner.map(usize::from).or(holder);
    let has = match owner {
        Some(o) => o / 11,
        None => {
            // Who had it keeps thinking so for a moment.
            let lead = if world.minds.teams[0].has {
                0.15
            } else {
                -0.15
            };
            usize::from(real[1] < real[0] - lead)
        }
    };
    let tick = world.tick;
    for team in 0..2 {
        let (_, who, at) = found[team];
        let when = real[team];
        let other = found[1 - team].1;
        let mind = &mut world.minds.teams[team];
        if mind.has != (has == team) {
            mind.turned = tick;
            mind.mate = NOBODY as u8;
        }
        mind.has = has == team;
        (mind.chaser, mind.when, mind.at) = (who as u8, when, at);
        mind.second = second[team].1 as u8;
        if holder.is_some() {
            (mind.chaser, mind.second) = (NOBODY as u8, NOBODY as u8);
        }
        mind.on_ball = owner.filter(|o| o / 11 == team).unwrap_or(who);
        mind.rival = owner.filter(|o| o / 11 != team).unwrap_or(other);
    }
    // The teams follow a pass before it arrives.
    let ball = flat(world.ball.pos);
    let to = if owner.is_some() { ball } else { found[has].2 };
    world.minds.focus = ball.lerp(to, 0.7);
}

/// The one of a team who has the ball or gets it next makes up the mind.
fn with_ball(world: &mut World, setup: &Setup, team: usize, level: &Level) {
    let mind = world.minds.teams[team];
    if !mind.has || mind.on_ball >= PLAYERS || mind.on_ball == world.keeper(team) {
        return;
    }
    let me = mind.on_ball;
    let p = world.players[me];
    if p.holds() || matches!(p.act, Act::Fall | Act::Slide) {
        return;
    }
    let owns = world.owner == Some(me as u8);
    if !owns && mind.when > 0.45 {
        // It comes: look around once on the way.
        world.minds.men[me].choice = Choice::default();
        world.minds.men[me].next = 0;
        return;
    }
    // The kick is on its way: remember who it is for.
    if p.act != Act::Move && p.act != Act::Trap && p.act != Act::React {
        let choice = &mut world.minds.men[me].choice;
        let to = choice.mate.take();
        let team = &mut world.minds.teams[team];
        if choice.make != Make::Nothing {
            (team.mate, team.from) = (to.unwrap_or(NOBODY as u8), me as u8);
        }
        choice.make = Make::Nothing;
        world.minds.men[me].next = 0;
        return;
    }
    if world.tick < world.minds.men[me].next {
        return;
    }
    let k = ((mind.when.max(0.0) / DT) as u32 / STEP) as usize;
    let at = if owns {
        world.ball.pos
    } else {
        world.minds.path[k.min(STEPS - 1)]
    };
    let mut dice = world.dice;
    let choice = carry::decide(world, &mut dice, setup, me, at, !owns, level);
    world.dice = dice;
    let mind = &mut world.minds.men[me];
    mind.choice = choice;
    mind.next = world.tick + level.looks;
}

/// Sooner when a rival is near: everybody hurries then.
fn walk(p: &Player, to: Vec3, look: Vec3, hurry: f32) -> Want {
    let way = flat(to - p.pos);
    let far = way.length();
    Want {
        go: (way * 0.45).clamp_length_max(1.0) * if far < 0.6 { 0.0 } else { 1.0 },
        sprint: far > hurry && p.breath > 0.12,
        face: flat(look - p.pos),
        ..Want::default()
    }
}

pub fn want(world: &World, setup: &Setup, me: usize) -> Want {
    if world.phase != Phase::Play {
        return setpiece::want(world, me);
    }
    let p = &world.players[me];
    let team = me / 11;
    let ball = &world.ball;
    let mind = &world.minds.men[me];
    let ours = &world.minds.teams[team];
    if me == world.keeper(team) {
        let side = world.attacks(team);
        let go = |to: Vec3, sprint: bool| {
            let mut want = walk(p, to, ball.pos, 3.0);
            want.sprint &= sprint;
            want
        };
        return keeper::want(world, setup, me, side, go);
    }
    if world.owner == Some(me as u8) {
        let c = &mind.choice;
        return Want {
            go: c.go,
            sprint: c.sprint,
            stance: c.stance,
            make: c.make,
            ..Want::default()
        };
    }
    if usize::from(ours.chaser) == me {
        let theirs = world.owner.is_some_and(|o| usize::from(o) / 11 != team);
        if theirs {
            return press(world, setup, me);
        }
        // A pass of theirs: seen a moment later.
        if usize::from(world.last) / 11 != team && world.kicked < world.wits(team).late {
            return walk(p, mind.post, ball.pos, 9.0);
        }
        // To where the ball will be; there a little before it.
        let to = ours.at + ball.vel.with_y(0.0).normalize_or_zero() * 0.3;
        let mut want = walk(p, to, ball.pos, 2.0);
        want.go = (flat(to - p.pos) * 1.2).clamp_length_max(1.0);
        let loose = world.minds.teams[1 - team].when < ours.when + 0.5;
        want.sprint = flat(to - p.pos).length() > if loose { 1.0 } else { 4.0 };
        want.make = mind.choice.make;
        if want.go.length() < 0.35 {
            // The first touch goes where one wants to go.
            want.go = mind.choice.go * 0.5;
        }
        return want;
    }
    if usize::from(ours.second) == me && !ours.has {
        // Behind the first one, where the ball would come through.
        let goal = goal_of(world, 1 - team);
        let at = flat(ball.pos) + (goal - flat(ball.pos)).normalize_or_zero() * 5.5;
        return walk(p, at, ball.pos, 5.0);
    }
    match mind.task {
        Task::Run => {
            // On the shoulder of the line until the pass leaves.
            let side = world.attacks(team);
            let line = world.offside_line(team);
            let left = mind.until.saturating_sub(world.tick);
            let gone = world.kicked < 60 && world.owner.is_none();
            let mut want = walk(p, mind.post, mind.post, 1.0);
            if !gone && left > 60 && p.pos.x * side > line - 0.4 {
                want.go.x = 0.0;
                want.sprint = false;
            }
            want
        }
        Task::Mark => walk(p, mind.post, ball.pos, 3.0),
        Task::Hold => {
            // Quick back when it was just lost, quick ahead when it was just won.
            let quick = world.tick.saturating_sub(ours.turned) < 240;
            let deep = ours.has && world.minds.focus.x * world.attacks(team) > -3.0;
            walk(
                p,
                mind.post,
                ball.pos,
                if deep {
                    1.5
                } else if quick {
                    4.0
                } else {
                    9.0
                },
            )
        }
    }
}

/// Against the one with the ball: goes there, stays in front, bites when it is loose.
fn press(world: &World, setup: &Setup, me: usize) -> Want {
    let team = me / 11;
    let level = world.wits(team);
    let rival = world.minds.teams[team].rival.min(PLAYERS - 1);
    let p = &world.players[me];
    let skills = &setup.teams[team].squad[usize::from(p.shirt)];
    let side = world.attacks(team);
    let ball = flat(world.ball.pos);
    let q = &world.players[rival];
    let goal = goal_of(world, 1 - team);
    let to_goal = (goal - ball).normalize_or_zero();
    let far = flat(ball - p.pos).length();
    // How far up the team goes for the ball: before that they may have it.
    let high = world.plans[team][plan::PRESSING] * level.press;
    let hunts = world.tick.saturating_sub(world.minds.teams[team].turned) < 200 && high > 0.45;
    let engages = ball.x * side < -8.0 + 30.0 * high || hunts || world.minds.men[rival].had > 150;
    let gap = if engages { level.room } else { 6.0 };
    let ahead = ball + q.vel * 0.35;
    let to = ahead + to_goal * gap;
    let mut want = walk(p, to, world.ball.pos, 2.5);
    want.go = (flat(to - p.pos) * 0.9).clamp_length_max(1.0);
    if far < 3.2 && engages && flat(p.pos - ball).dot(to_goal) > 0.0 {
        want.stance = Stance::Jockey;
        want.sprint = q.vel.length() > 5.0;
        if want.sprint {
            want.stance = Stance::Free;
        }
    }
    let loose = flat(q.pos - ball).length() > 0.95;
    // One look at the clock instead of dice: `want` changes nothing.
    let beat = 60.0 / (level.bites * (0.6 + 0.7 * skills[skill::TACKLING]));
    let turn = (world.tick + me as u32 * 13).is_multiple_of(beat as u32);
    let near = far < 1.5 && world.ball.pos.y < 0.6;
    let calm = p.booked > 0 && !crate::pitch::in_box(ball.x, ball.z, -side);
    if near && (turn || loose && (world.tick + me as u32).is_multiple_of(level.sharp)) {
        want.make = Make::Tackle;
    }
    // Beaten, and the way to the goal is open: the last means.
    let beaten = flat(p.pos - ball).dot(to_goal) < -0.3;
    let danger = flat(goal - ball).length() < 38.0;
    let boxed = crate::pitch::in_box(ball.x, ball.z, -side);
    if beaten && danger && !calm && !boxed && (1.2..2.6).contains(&far) && turn {
        want.make = Make::Slide;
    }
    want
}

impl World {
    /// A person leads this one, and is awake.
    pub fn led(&self, i: usize) -> bool {
        let mut pads = self.pads.iter();
        pads.any(|p| p.on && !p.asleep() && usize::from(p.leads) == i)
    }
    /// The computer has just kicked it away, for nobody.
    pub fn cleared(&self, i: usize) -> bool {
        let long = matches!(self.players[i].act, Act::Loft | Act::Head | Act::Volley);
        self.phase == Phase::Play
            && !self.led(i)
            && long
            && usize::from(self.minds.teams[i / 11].mate) == NOBODY
    }
    /// How well the computer plays for a team, with or against a person or among itself.
    pub fn wits(&self, team: usize) -> &'static Level {
        let level = |team: usize| usize::from(self.levels[team]).min(2);
        match (self.has_person(team), self.has_person(1 - team)) {
            (true, true) => &LEVELS[1],
            (true, false) => &LEVELS[MATES[level(1 - team)]],
            (false, true) => &RIVALS[level(team)],
            (false, false) => &LEVELS[level(team)],
        }
    }
    fn has_person(&self, team: usize) -> bool {
        let mut pads = self.pads.iter();
        pads.any(|p| p.on && usize::from(p.team) == team)
    }
}
