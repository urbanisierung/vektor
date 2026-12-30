//! The school: one lesson for each thing that the buttons do. Unlike a drill a scene waits for the person, tells whether the right button did it, and says
//! what was wrong. The page (`apps/football/src/play/school`) has the words. A success counts as a goal of the home team, the tries are its shots.

use crate::ball::{Ball, RADIUS};
use crate::body::{Act, Player, Stance, Trick, Want};
use crate::pad::{NOBODY, button};
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, HALF_WIDTH, SPOT};
use crate::rules::Phase;
use crate::setpiece::{self, Set};
use crate::team::Setup;
use crate::{PLAYERS, World, count, referee};
use netplay::glam::Vec3;

/// Besides the numbers of `drill.rs`.
pub const SCHOOL: u8 = 7;

/// `Lesson` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Lesson {
    #[default]
    Run = 0,
    Sprint = 1,
    Pass = 2,
    LongPass = 3,
    Through = 4,
    Lob = 5,
    Shoot = 6,
    Placed = 7,
    Tricks = 8,
    SendAhead = 9,
    Switch = 10,
    Jockey = 11,
    Tackle = 12,
    Slide = 13,
    Help = 14,
    FreeKick = 15,
    Penalty = 16,
}
use Lesson::*;
pub const LESSONS: [Lesson; 17] = [
    Run, Sprint, Pass, LongPass, Through, Lob, Shoot, Placed, Tricks, SendAhead, Switch, Jockey,
    Tackle, Slide, Help, FreeKick, Penalty,
];
impl Lesson {
    /// How often it has to go well.
    pub const fn need(self) -> u8 {
        match self {
            Run | Pass | Tricks | Switch => 3,
            Jockey | SendAhead | Penalty => 1,
            _ => 2,
        }
    }
}

/// How the last try went. `Verdict` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Verdict {
    #[default]
    None = 0,
    Right = 1,
    /// It worked, but with another button.
    OtherButton = 2,
    /// Did not get there.
    Missed = 3,
    /// Lost the ball, or ran away from the scene.
    Away = 4,
    /// Went to the near one: hold longer.
    Short = 5,
    NoSprint = 6,
    NoFinesse = 7,
    /// The rival got through.
    Late = 8,
    /// Nobody was sent ahead first.
    NoCall = 9,
    NoBend = 10,
    /// Another trick than the one asked for.
    OtherTrick = 11,
}

/// Ticks between the end of a try and the next one.
const BETWEEN: u16 = 80;
/// Ticks after a kick in which something has to come of it.
const PATIENCE: u16 = 260;
/// Ticks of standing in the way.
const JOCKEYS: u16 = 100;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct School {
    pub lesson: Lesson,
    pub verdict: Verdict,
    /// Where to go, or whom to find; radius 0: nothing to show.
    pub ring: Vec3,
    pub radius: f32,
    /// 0..1 of something that takes a while.
    pub share: f32,
    /// The lesson has been changed: put it up.
    fresh: bool,
    /// Ticks since this try ended, 0 while it runs.
    over: u16,
    /// Ticks since the first press in this try.
    woke: u16,
    /// The kick's button and what was held with it, and whom it was for.
    used: u16,
    with: u16,
    target: u8,
    curl: f32,
    kicked: bool,
    called: bool,
    /// Ticks of what the lesson counts, and since the kick.
    ticks: u16,
    since: u16,
    /// Acts of the led player in this try, as bits.
    acts: u32,
    /// Who the ring is on.
    who: Option<u8>,
}

impl World {
    /// Command 18: another lesson from its beginning.
    pub fn learn(&mut self, lesson: usize) {
        if let Some(&lesson) = LESSONS.get(lesson) {
            self.school = School {
                lesson,
                fresh: true,
                ..School::default()
            };
            (self.score, self.counts[0][count::SHOTS]) = ([0; 2], 0);
        }
    }
}

/// The scene for the next try.
pub fn begin(world: &mut World, setup: &Setup) {
    let old = world.school;
    let step = world.score[0];
    let lesson = old.lesson;
    world.school = School {
        lesson,
        verdict: old.verdict,
        ..School::default()
    };
    if lesson == Run && step > 0 && old.verdict == Verdict::Right {
        // On from here.
        let ring = [Vec3::new(9.0, 0.0, -8.0), Vec3::new(0.0, 0.0, 8.0)][usize::from(step - 1) & 1];
        (world.school.ring, world.school.radius) = (ring, 1.8);
        return;
    }
    referee::dead_ball(world);
    let mut cast = [None; PLAYERS];
    cast[0] = Some((-HALF_LENGTH + 1.0, 0.0));
    cast[11] = Some((HALF_LENGTH - 1.0, 0.0));
    let mut put = |who: usize, x: f32, z: f32| cast[who] = Some((x, z));
    let turn = if step.is_multiple_of(2) { 1.0 } else { -1.0 };
    // Who has the ball, whom the person leads, who has the ring.
    let (mut actor, mut leads, mut who) = (9, 9, None);
    let mut phase = Phase::Play;
    let mut spot = Vec3::ZERO;
    match lesson {
        Run | Sprint => {
            let far = if lesson == Run { 9.0 } else { 26.0 };
            put(9, -10.0, 0.0);
            world.school.ring = Vec3::new(far - 10.0, 0.0, 0.0);
            world.school.radius = if lesson == Run { 1.8 } else { 2.6 };
        }
        Pass => {
            put(9, -6.0, 0.0);
            let z = [0.0, -11.0, 11.0][usize::from(step.min(2))];
            put(10, 6.0, z);
            who = Some(10);
        }
        LongPass => {
            put(9, -14.0, 0.0);
            put(7, -3.0, -3.5 * turn);
            put(10, 16.0, 1.0 * turn);
            who = Some(10);
        }
        Through => {
            put(9, -4.0, 0.0);
            put(10, 7.0, -7.0 * turn);
            put(13, 5.0, -8.6 * turn);
            who = Some(10);
        }
        Lob => {
            put(9, -14.0, 0.0);
            put(13, -4.0, -1.2);
            put(14, -4.0, 1.2);
            put(10, 14.0, 0.0);
            who = Some(10);
        }
        Shoot | Placed => {
            put(9, HALF_LENGTH - 17.0, 5.0 * turn);
            // Stands where one sees which side is open.
            cast[11] = Some((HALF_LENGTH - 0.8, 1.3 * turn));
        }
        Tricks => {
            put(9, 0.0, 0.0);
            put(13, 3.4, 0.0);
        }
        SendAhead => {
            put(9, 0.0, 0.0);
            put(10, 9.0, -7.0);
            put(13, 7.0, 3.0);
            who = Some(10);
        }
        Switch => {
            (actor, leads) = (20, 3);
            put(20, 0.0, 0.0);
            put(3, -7.0, 0.0);
            put(5, -12.0, 2.0);
            put(2, -10.0, -14.0);
            put(4, -10.0, 13.0);
            who = Some([5, 2, 4][usize::from(step.min(2))]);
        }
        Jockey | Tackle | Slide => {
            (actor, leads) = (20, 3);
            put(20, 6.0, 4.0 * turn);
            put(3, -4.0, 0.0);
        }
        Help if step == 0 => {
            (actor, leads) = (20, 3);
            put(20, 4.0, 0.0);
            put(3, -5.0, -5.0);
            put(4, -8.0, 6.0);
        }
        Help => {
            (actor, leads) = (20, 3);
            put(20, -28.0, 3.0);
            put(3, -19.0, -4.0);
        }
        FreeKick => {
            phase = Phase::FreeKick;
            spot = Vec3::new(HALF_LENGTH - 21.0, 0.0, 5.0 * turn);
            put(9, spot.x - 3.0, spot.z);
            for i in 12..15 {
                put(i, HALF_LENGTH - 11.0, (i as f32 - 13.0) * 2.0);
            }
        }
        Penalty => {
            phase = Phase::Penalty;
            spot = Vec3::new(HALF_LENGTH - SPOT, 0.0, 0.0);
            put(9, spot.x - 3.0, 1.0);
        }
    }
    let play = phase == Phase::Play;
    if play {
        let (x, z) = cast[actor].unwrap_or_default();
        spot = Vec3::new(x + if actor < 11 { 0.6 } else { -0.6 }, 0.0, z);
    }
    for (i, at) in cast.iter().enumerate() {
        let p = &mut world.players[i];
        p.gone = at.is_none();
        (p.leaves, p.breath, p.rest, p.fooled) = (false, 1.0, 0, 0);
        (p.stance, p.sprints) = (Stance::Free, false);
        let (x, z) = at.unwrap_or((i as f32 - 11.0, -HALF_WIDTH - 4.0));
        let to = Vec3::new(x, 0.0, z);
        // Who has the ball looks where they attack.
        let face = if i == actor && play {
            Vec3::X * world.attacks(i / 11)
        } else {
            spot - to
        };
        setpiece::place(&mut world.players[i], to, face);
    }
    world.set = Set::default();
    (world.taking, world.spot) = (0, spot);
    world.enter(phase);
    world.ball = Ball::at(spot.with_y(RADIUS));
    (world.last, world.kicked) = (actor as u8, 99);
    let pad = &mut world.pads[0];
    pad.leads = leads as u8;
    pad.target = NOBODY;
    world.school.target = NOBODY;
    world.school.who = who;
    if play {
        world.owner = Some(actor as u8);
    } else {
        setpiece::arrange(world, setup);
        if lesson == FreeKick {
            // Behind the wall: the other corner is open.
            world.set.post[11] = Vec3::new(HALF_LENGTH - 0.8, 0.0, 2.4 * turn);
        }
    }
}

/// Before the tick: the computer never takes over from somebody who reads.
pub fn listen(world: &mut World) {
    let pad = &mut world.pads[0];
    if pad.input.buttons != 0 || pad.input.x != 0 || pad.input.y != 0 || world.school.woke > 0 {
        world.school.woke = world.school.woke.saturating_add(1);
    }
    pad.idle = 0;
}

/// This keeper does not reach for the ball: the lesson is about the kick.
pub fn keeper_rests(world: &World, team: usize) -> bool {
    world.drill == SCHOOL && team == 1 && matches!(world.school.lesson, Shoot | Placed | FreeKick)
}

fn in_goal(ball: &Ball, side: f32) -> bool {
    ball.pos.x * side > HALF_LENGTH + RADIUS
        && ball.pos.z.abs() < GOAL_HALF
        && ball.pos.y < GOAL_HEIGHT
}

/// Keeps what was pressed and done; the outcome is judged by it.
fn watch(world: &mut World) {
    let pad = world.pads[0];
    let me = usize::from(pad.leads);
    let play = world.phase == Phase::Play;
    let s = &mut world.school;
    let fresh = !s.kicked;
    if fresh && pad.charge != 0 {
        (s.used, s.with, s.target) = (pad.charge, pad.input.buttons, pad.target);
        if !play {
            s.curl = pad.curl;
        }
    }
    s.called |= pad.input.pressed(button::CALL);
    if me / 11 == 0 {
        s.acts |= 1 << world.players[me].act as u32;
    }
    if s.kicked {
        s.since += 1;
    } else if play && s.used != 0 && world.kicked == 0 && world.last == 9 {
        s.kicked = true;
    }
    if let Some(who) = s.who {
        s.ring = world.players[usize::from(who)].pos.with_y(0.0);
        s.radius = 1.1;
    } else if matches!(s.lesson, FreeKick | Penalty) {
        // Where it is aimed, on the goal line.
        (s.ring, s.radius) = (pad.aim, if play { 0.0 } else { 0.6 });
    }
}

/// Whether the try has ended, and how.
fn outcome(world: &mut World) -> Option<Verdict> {
    let (ball, owner, last) = (world.ball, world.owner, world.last);
    let pad = world.pads[0];
    let me = world.players[usize::from(pad.leads)];
    let step = world.score[0];
    let out = ball.pos.x.abs() > HALF_LENGTH + RADIUS || ball.pos.z.abs() > HALF_WIDTH + RADIUS;
    let lost = last >= 11;
    let s = &mut world.school;
    let did = |act: Act| s.acts & 1 << act as u32 != 0;
    let button = |right: u16| {
        if s.used == right {
            Verdict::Right
        } else {
            Verdict::OtherButton
        }
    };
    // A pass has come to a mate.
    let mate = owner.filter(|&o| (1..11).contains(&o) && o != 9 && s.kicked);
    let gone = out || lost || s.since > PATIENCE;
    let missed = |s: &School| {
        if s.kicked {
            Verdict::Missed
        } else {
            Verdict::Away
        }
    };
    match s.lesson {
        Run | Sprint => {
            if me.vel.length() > 1.0 {
                s.ticks += 1;
                s.since += u16::from(pad.input.pressed(button::SPRINT));
            }
            if (me.pos - s.ring).with_y(0.0).length() < s.radius {
                let slow = s.lesson == Sprint && s.since * 2 < s.ticks;
                return Some(if slow {
                    Verdict::NoSprint
                } else {
                    Verdict::Right
                });
            }
            out.then_some(Verdict::Away)
        }
        Pass | Lob | Through | LongPass => {
            let right = match s.lesson {
                Through => button::THROUGH,
                Lob => button::LOFT,
                _ => button::PASS,
            };
            match mate {
                Some(o) if Some(o) != s.who => Some(Verdict::Short),
                Some(_) => Some(button(right)),
                None if gone => Some(missed(s)),
                None => None,
            }
        }
        SendAhead => match mate {
            Some(_) if s.called => Some(Verdict::Right),
            Some(_) => Some(Verdict::NoCall),
            None if gone => Some(missed(s)),
            None => None,
        },
        Shoot | Placed | FreeKick | Penalty => {
            if world.phase != Phase::Play {
                return None;
            }
            if in_goal(&ball, 1.0) {
                let fine = s.with & button::FINESSE != 0 || s.curl != 0.0;
                return Some(match s.lesson {
                    Placed if !fine => Verdict::NoFinesse,
                    FreeKick if step > 0 && s.curl.abs() < 0.2 => Verdict::NoBend,
                    _ => Verdict::Right,
                });
            }
            let dead = s.since > 40 && (ball.vel.length() < 0.5 || ball.vel.x < -0.5);
            let held = owner == Some(11);
            (out || held || dead || s.since > PATIENCE).then_some(missed(s))
        }
        Tricks => {
            if me.act == Act::Trick && me.since >= 14 {
                let asked = [Trick::StepOver, Trick::Roll, Trick::DragBack];
                let right = me.variant == asked[usize::from(step.min(2))] as u8;
                return Some(if right {
                    Verdict::Right
                } else {
                    Verdict::OtherTrick
                });
            }
            (out || lost || s.kicked).then_some(Verdict::Away)
        }
        Switch => (Some(pad.leads) == s.who).then_some(Verdict::Right),
        Jockey => {
            let near = (ball.pos - me.pos).with_y(0.0).length() < 5.0;
            if near && pad.input.pressed(button::FINESSE) && me.stance == Stance::Jockey {
                s.ticks += 1;
                s.share = f32::from(s.ticks) / f32::from(JOCKEYS);
            }
            match s.ticks >= JOCKEYS {
                true => Some(Verdict::Right),
                _ if !lost => Some(Verdict::OtherButton),
                _ => (out || ball.pos.x < -32.0).then_some(Verdict::Late),
            }
        }
        Tackle | Slide => {
            if !lost {
                let act = if s.lesson == Slide {
                    did(Act::Slide)
                } else {
                    did(Act::Tackle) || did(Act::Slide)
                };
                return Some(if act {
                    Verdict::Right
                } else {
                    Verdict::OtherButton
                });
            }
            (out || ball.pos.x < -32.0).then_some(Verdict::Late)
        }
        Help if step == 0 => {
            let near = (world.players[4].pos - ball.pos).with_y(0.0).length() < 2.2;
            if pad.input.pressed(button::CALL) && near || s.called && last == 4 {
                return Some(Verdict::Right);
            }
            match lost {
                false => Some(Verdict::OtherButton),
                true => (out || ball.pos.x < -32.0).then_some(Verdict::Late),
            }
        }
        Help => {
            let near = (world.players[0].pos - ball.pos).with_y(0.0).length() < 2.6;
            let asks = button::KEEPER | button::THROUGH;
            s.called = pad.input.buttons & asks != 0 || s.ticks > 0;
            s.ticks = u16::from(s.called);
            if s.called && (near || last == 0) {
                return Some(Verdict::Right);
            }
            (out || !lost).then_some(if lost {
                Verdict::Late
            } else {
                Verdict::OtherButton
            })
        }
    }
}

pub fn run(world: &mut World, setup: &Setup) {
    world.go_on = false;
    if world.school.fresh {
        return begin(world, setup);
    }
    if world.score[0] >= world.school.lesson.need() {
        // Done: the page goes on. Free to play about until then.
        return;
    }
    if world.school.over > 0 {
        world.school.over += 1;
        // The next ring at once.
        let quick = world.school.lesson == Run && world.school.verdict == Verdict::Right;
        if world.school.over >= if quick { 20 } else { BETWEEN } {
            begin(world, setup);
        }
        return;
    }
    watch(world);
    if world.phase != Phase::Play {
        // However long somebody reads, nobody else takes the kick.
        world.set.waited = world.set.waited.min(60);
        return setpiece::run(world, setup);
    }
    if let Some(verdict) = outcome(world) {
        world.counts[0][count::SHOTS] += 1;
        world.score[0] += u8::from(verdict == Verdict::Right);
        (world.school.verdict, world.school.over) = (verdict, 1);
    }
}

/// To the first place where they meet the ball.
fn meets(world: &World, p: &Player) -> Want {
    let mut ball = world.ball;
    let mut to = Vec3::ZERO;
    let mut need = 0.0;
    for n in 1..=16 {
        ball = ball.ahead(8);
        let time = n as f32 * 8.0 / 60.0;
        to = (ball.pos - p.pos).with_y(0.0);
        need = to.length() / time;
        if ball.pos.y < 1.4 && need < 6.5 {
            break;
        }
    }
    Want {
        go: to.normalize_or_zero() * (need / 5.6).min(1.0),
        sprint: need > 5.6,
        ..Want::default()
    }
}

/// What everybody but the person does.
pub fn want(world: &World, me: usize) -> Want {
    let p = &world.players[me];
    let s = &world.school;
    let to = (world.ball.pos - p.pos).with_y(0.0);
    let stand = Want {
        face: to,
        ..Want::default()
    };
    if s.over > 0 || keeper_rests(world, me / 11) && me == 11 {
        return stand;
    }
    if me == 20 && world.last == 20 {
        // Comes with the ball at a walk, and only once the person moves.
        let pace = match s.lesson {
            _ if s.woke == 0 => 0.0,
            Switch => 0.0,
            Jockey => 0.35,
            Slide => 0.6,
            Help => 0.3,
            _ => 0.4,
        };
        if pace == 0.0 {
            return Want::default();
        }
        let goal = Vec3::new(-HALF_LENGTH, 0.0, 0.0);
        let mut go = (goal - p.pos).normalize_or_zero();
        if to.length() > 1.0 {
            go = (go + to.normalize_or_zero() * 2.0).normalize_or_zero();
        }
        return Want {
            go: go * pace,
            ..Want::default()
        };
    }
    let team = me / 11;
    if team == 0 && me != 0 && s.kicked && usize::from(s.target) == me {
        return meets(world, p);
    }
    // Off as soon as the pass into the run is meant.
    if s.lesson == Through && me == 10 && (s.kicked || world.pads[0].charge == button::THROUGH) {
        return Want {
            go: Vec3::X,
            sprint: true,
            ..Want::default()
        };
    }
    stand
}
