//! The referee and the assistants: offside, fouls, cards, advantage, back passes, the counts, and where they run.

use crate::ball::Ball;
use crate::body::{Act, Make, Meet, Player, Want};
use crate::maths::{along, yaw_of};
use crate::pitch::{BOX_DEPTH, GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, HALF_WIDTH, SPOT, in_box};
use crate::rules::Phase;
use crate::team::{SKILLS, Setup, skill};
use crate::touch::{self, Touch};
use crate::{OFFICIALS, PLAYERS, World, count, cue};
use netplay::glam::Vec3;

// How strict. Chance of a foul when a tackle brings two together: a base, and what adds to it.
const FOUL: f32 = 0.14;
const FROM_BEHIND: f32 = 0.45;
const SLIDING: f32 = 0.16;
const IN_HASTE: f32 = 0.2;
/// What a good tackler takes off.
const CLEAN: f32 = 0.5;
/// Badness above which a card comes out, and which foul of one player is one too many.
const YELLOW_AT: f32 = 0.62;
const RED_AT: f32 = 0.95;
const PERSISTENT: u8 = 4;
/// Ticks for which the referee waits whether playing on pays.
const ADVANTAGE: u16 = 90;
/// Ticks a keeper may hold the ball.
const HOLD: u16 = 360;
/// What an attacker may be beyond the line and still be level.
const LEVEL: f32 = 0.3;
/// Nobody is left with fewer.
const FEWEST: usize = 7;

/// Why the ball is dead. `Why` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Why {
    /// Out of play, a goal, the end of a half.
    #[default]
    Nothing = 0,
    Foul = 1,
    Offside = 2,
    /// The keeper took a mate's pass with the hands.
    BackPass = 3,
}

/// `variant` of `Act::Signal`, `Sign` in packages/football-wasm. `yaw` says where to.
pub mod sign {
    pub const WHISTLE: u8 = 0;
    /// Points for a free kick, a corner, or to the centre.
    pub const POINT: u8 = 1;
    pub const YELLOW: u8 = 2;
    pub const RED: u8 = 3;
    pub const PENALTY: u8 = 4;
    /// Both arms ahead.
    pub const ADVANTAGE: u8 = 5;
    /// Arm straight up.
    pub const INDIRECT: u8 = 6;
    /// Assistants with the flag: up for offside, along the line, across for a substitution.
    pub const FLAG_UP: u8 = 7;
    pub const FLAG_ALONG: u8 = 8;
    pub const FLAG_ACROSS: u8 = 9;
}
/// `variant` of `Act::React`: only the arms move, the legs run on. `React` in packages/football-wasm.
pub mod react {
    pub const HEAD_IN_HANDS: u8 = 0;
    pub const HANDS_ON_HIPS: u8 = 1;
    pub const APPEAL: u8 = 2;
    pub const APPLAUSE: u8 = 3;
    /// Calls for the ball.
    pub const CALL: u8 = 4;
    pub const POINT: u8 = 5;
    pub const PROTEST: u8 = 6;
    pub const KNEEL: u8 = 7;
    pub const CONSOLE: u8 = 8;
    pub const THUMB: u8 = 9;
}

/// What the referee remembers.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Referee {
    pub why: Why,
    /// Minutes added to this half on the display, once they are shown.
    pub added: u8,
    /// Shootout, per team: kicks taken, and bit k set when kick k went in.
    pub kicks: [u8; 2],
    pub scored: [u16; 2],
    /// Stoppages of this half, quarters of a display minute.
    pub lost: u16,
    /// The next kick cannot be offside: throw-in, corner, goal kick.
    pub clean: bool,
    /// Mates of the last one to play the ball who were offside then, a bit each.
    pub offside: u32,
    /// The team whose keeper may not pick the ball up.
    pub back: Option<u8>,
    /// The tick, plus one, in which each one had the ball last.
    pub had: [u32; PLAYERS],
    /// Tacklers already judged, and those who got the ball, a bit each.
    judged: u32,
    won: u32,
    fouls: [u8; PLAYERS],
    /// Sent off and on the way, a bit each.
    pub off: u32,
    pub advantage: Option<Advantage>,
    /// Booking for the next dead ball: who, and `sign`.
    due: Option<(u8, u8)>,
    /// Card the referee is about to show, and for how long he has been about it.
    show: Option<(u8, u8, u16)>,
    /// Found by a touch, blown in the same tick.
    call: Option<Call>,
    /// No goal straight from this free kick.
    pub indirect: bool,
    /// Who passed, and who shot and whether it was going in.
    passer: Option<u8>,
    shot: Option<(u8, bool)>,
}

/// A foul that waits.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Advantage {
    pub at: Vec3,
    /// Who fouled.
    pub culprit: u8,
    pub since: u16,
}

#[derive(Clone, Copy, Debug, PartialEq)]
struct Call {
    why: Why,
    /// Who did wrong, and where.
    who: u8,
    at: Vec3,
}

pub fn officials() -> [Player; OFFICIALS] {
    let at = [
        Vec3::new(-8.0, 0.0, 6.0),
        Vec3::new(15.0, 0.0, -HALF_WIDTH - 0.6),
        Vec3::new(-15.0, 0.0, HALF_WIDTH + 0.6),
    ];
    at.map(|pos| Player {
        pos,
        yaw: yaw_of(-pos),
        breath: 1.0,
        ..Player::default()
    })
}

/// A fresh one has no history.
pub fn newcomer(world: &mut World, i: usize) {
    world.referee.fouls[i] = 0;
}

/// A card is being shown: the game waits.
pub fn showing(world: &World) -> bool {
    world.referee.show.is_some()
}

fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}

/// Whether the ball as it flies now ends in a goal, and which end.
fn going_in(ball: &Ball) -> Option<f32> {
    let mut b = *ball;
    for _ in 0..150 {
        b.step();
        if b.pos.x.abs() > HALF_LENGTH {
            let inside = b.pos.z.abs() < GOAL_HALF && b.pos.y < GOAL_HEIGHT;
            return inside.then(|| b.pos.x.signum());
        }
    }
    None
}

impl World {
    /// Where `x * attacks(team)` must stay below for that team: the ball, the second last opponent, the halfway line.
    pub fn offside_line(&self, team: usize) -> f32 {
        let side = self.attacks(team);
        let (mut first, mut second) = (-HALF_LENGTH, -HALF_LENGTH);
        for (_, p) in self.mates((1 - team) * 11) {
            let x = p.pos.x * side;
            if x > first {
                (first, second) = (x, first);
            } else if x > second {
                second = x;
            }
        }
        second.max(self.ball.pos.x * side).max(0.0)
    }

    /// Whether a keeper may take the ball into the hands: not after a mate's pass.
    pub fn hands_allowed(&self, keeper: usize) -> bool {
        self.referee.back != Some((keeper / 11) as u8)
    }

    fn on_pitch(&self, team: usize) -> usize {
        let off = self.referee.off;
        self.mates(team * 11)
            .filter(|(i, _)| off & 1 << i == 0)
            .count()
    }
}

impl Referee {
    /// A shot is on its way.
    pub fn shoots(&self) -> bool {
        self.shot.is_some()
    }
}

/// Somebody has just met the ball.
pub fn touched(world: &mut World, i: usize, touch: Touch) {
    let team = i / 11;
    let p = world.players[i];
    let keeper = i == world.keeper(team);
    let save = matches!(p.act, Act::Dive | Act::Catch | Act::Punch);
    if matches!(touch, Touch::Won | Touch::Poked) {
        world.counts[team][count::TACKLES] += 1;
    }
    // Training and shootouts are not in the statistics.
    if world.drill != 0 || world.phase == Phase::Shootout {
        return;
    }
    if let Some(passer) = world.referee.passer.map(usize::from)
        && passer != i
    {
        if passer / 11 == team {
            world.counts[team][count::COMPLETED] += 1;
        }
        world.referee.passer = None;
    }
    if let Some((shooter, going)) = world.referee.shot
        && usize::from(shooter) != i
    {
        if going && keeper && usize::from(shooter) / 11 != team {
            world.counts[usize::from(shooter) / 11][count::ON_TARGET] += 1;
            world.counts[team][count::SAVES] += 1;
        }
        world.referee.shot = None;
    }
    if let Touch::Kicked(_) = touch
        && !save
    {
        let going = going_in(&world.ball) == Some(world.attacks(team));
        if matches!(p.act, Act::Shoot | Act::Volley) || p.act == Act::Head && going {
            world.counts[team][count::SHOTS] += 1;
            world.referee.shot = Some((i as u8, going));
        } else if !world.cleared(i) {
            world.counts[team][count::PASSES] += 1;
            world.referee.passer = Some(i as u8);
        }
    }
    if world.phase != Phase::Play {
        return;
    }
    let r = &mut world.referee;
    r.indirect &= i == usize::from(world.set.taker);
    if matches!(touch, Touch::Won | Touch::Poked) {
        r.won |= 1 << i;
    }
    if matches!(touch, Touch::Carried | Touch::Caught) {
        r.had[i] = world.tick + 1;
    }
    if r.offside & 1 << i != 0 {
        r.offside = 0;
        r.call = Some(Call {
            why: Why::Offside,
            who: i as u8,
            at: p.pos,
        });
        return;
    }
    let caught = touch == Touch::Caught;
    if caught && keeper && r.back == Some(team as u8) {
        r.call = Some(Call {
            why: Why::BackPass,
            who: i as u8,
            at: p.pos,
        });
    }
    let kicked = matches!(touch, Touch::Kicked(_));
    if kicked && !keeper && matches!(p.act, Act::Pass | Act::Loft | Act::ThrowIn) {
        r.back = Some(team as u8);
    } else if !(keeper && touch == Touch::Carried) {
        r.back = None;
    }
    // A save or a deflection is not playing the ball: who was offside still is.
    let theirs = r.offside & 0x7ff << (team * 11) == 0;
    if save && kicked || theirs && matches!(touch, Touch::Blocked(_)) {
        return;
    }
    r.offside = 0;
    if core::mem::take(&mut r.clean) && kicked {
        return;
    }
    let side = world.attacks(team);
    let line = world.offside_line(team) + LEVEL;
    world.referee.offside = world
        .mates(i)
        .filter(|(j, q)| *j != i && q.pos.x * side > line)
        .fold(0, |all, (j, _)| all | 1 << j);
}

/// What the referee blows for in play. True: the ball is dead.
pub fn judge(world: &mut World, setup: &Setup) -> bool {
    challenges(world);
    if let Some(call) = world.referee.call.take() {
        // Nothing came of the advantage: back to the foul.
        if usize::from(call.who) / 11 != culprit_team(world) && cut_short(world, setup) {
            return true;
        }
        indirect(world, setup, call);
        return true;
    }
    tackles(world, setup);
    if world.phase != Phase::Play {
        return true;
    }
    if let Some(a) = world.referee.advantage {
        let fouled = 1 - usize::from(a.culprit) / 11;
        let lost = world.owner.is_some_and(|o| usize::from(o) / 11 != fouled);
        if lost {
            whistle_foul(world, setup, a.culprit, a.at);
            return true;
        }
        let since = a.since + 1;
        world.referee.advantage = (since < ADVANTAGE).then_some(Advantage { since, ..a });
    }
    for team in 0..2 {
        hurry_keeper(world, setup, world.keeper(team));
    }
    false
}

/// Who was offside and goes for the ball is judged without touching it.
fn challenges(world: &mut World) {
    let ball = world.ball.pos;
    if world.owner.is_some() || ball.y > 2.0 || world.referee.call.is_some() {
        return;
    }
    let near = (0..PLAYERS).find(|&i| {
        world.referee.offside & 1 << i != 0 && flat(world.players[i].pos - ball).length() < 1.0
    });
    if let Some(i) = near {
        world.referee.offside = 0;
        world.referee.call = Some(Call {
            why: Why::Offside,
            who: i as u8,
            at: world.players[i].pos,
        });
    }
}

/// An indirect free kick for the other side.
fn indirect(world: &mut World, setup: &Setup, call: Call) {
    let who = usize::from(call.who);
    let team = 1 - who / 11;
    let side = world.attacks(team);
    let mut at = flat(call.at);
    // Room for a wall before the goal line.
    at.x = (at.x * side).min(HALF_LENGTH - BOX_DEPTH + 6.9) * side;
    at.x = at.x.clamp(-HALF_LENGTH + 0.5, HALF_LENGTH - 0.5);
    at.z = at.z.clamp(-HALF_WIDTH + 0.5, HALF_WIDTH - 0.5);
    if call.why == Why::Offside {
        world.counts[who / 11][count::OFFSIDES] += 1;
        world.hear(cue::OFFSIDE, who, at, Vec3::ZERO, 1.0);
        let assistant = if call.at.x > 0.0 { 1 } else { 2 };
        signal(world, assistant, sign::FLAG_UP, Vec3::X * call.at.x);
    }
    world.whistle(team, 1.0);
    world.restart(setup, Phase::FreeKick, team, at);
    (world.referee.why, world.referee.indirect) = (call.why, true);
    signal(world, 0, sign::INDIRECT, at);
}

fn tackles(world: &mut World, setup: &Setup) {
    for t in 0..PLAYERS {
        let p = world.players[t];
        let bit = 1 << t;
        if !matches!(p.act, Act::Tackle | Act::Slide) || p.gone {
            world.referee.judged &= !bit;
            world.referee.won &= !bit;
            continue;
        }
        if (world.referee.judged | world.referee.won) & bit != 0 || !(3..=22).contains(&p.since) {
            continue;
        }
        let tick = world.tick + 1;
        let victim = world.mates((1 - t / 11) * 11).find(|(v, q)| {
            let way = flat(q.pos - p.pos);
            let had = world.referee.had[*v];
            let has = world.owner == Some(*v as u8) || had > 0 && tick.saturating_sub(had) < 30;
            let toward = p.vel.dot(way) > 0.0 || along(p.yaw).dot(way) > 0.0;
            way.length() < 0.75 && has && toward
        });
        let Some((v, q)) = victim.map(|(v, q)| (v, *q)) else {
            continue;
        };
        world.referee.judged |= bit;
        let behind = along(p.yaw).dot(along(q.yaw)).max(0.0);
        let slide = f32::from(u8::from(p.act == Act::Slide));
        let haste = ((p.vel - q.vel).length() / 8.0).min(1.0);
        let skills = &setup.teams[t / 11].squad[usize::from(p.shirt)];
        let chance = FOUL + FROM_BEHIND * behind + SLIDING * slide + IN_HASTE * haste
            - CLEAN * (skills[skill::TACKLING] - 0.6);
        let chance = chance * (1.0 - world.wits(v / 11).pardon);
        let roll = (world.dice.roll() + 1.0) * 0.5;
        if roll < chance {
            let hard = (world.dice.roll() + 1.0) * 0.5;
            let badness = 0.1 + 0.3 * behind + 0.12 * slide + 0.15 * haste + 0.45 * hard * hard;
            foul(world, setup, t, v, badness);
            if world.phase != Phase::Play {
                return;
            }
        } else if roll < chance + 0.2 {
            world.players[v].begin(Act::Stumble, Meet::default());
        }
    }
}

/// `culprit` has fouled `victim`: the fall, the card, and the whistle or the advantage.
pub fn foul(world: &mut World, setup: &Setup, culprit: usize, victim: usize, badness: f32) {
    let (team, fouled) = (culprit / 11, victim / 11);
    let (t, v) = (world.players[culprit], world.players[victim]);
    let side = world.attacks(fouled);
    let at = flat(v.pos);
    world.counts[team][count::FOULS] += 1;
    world.referee.fouls[culprit] += 1;
    world.hear(cue::FOUL, culprit, v.pos, t.vel, badness.min(1.0));

    // Down he goes, the way he was pushed.
    let had_it = world.owner == Some(victim as u8);
    let slid = t.act == Act::Slide;
    let push = flat(v.pos - t.pos).try_normalize().unwrap_or(along(t.yaw));
    let turn = v.aside(push);
    let p = &mut world.players[victim];
    if slid || badness > 0.45 {
        p.begin(Act::Fall, Meet::default());
        p.variant = match turn.abs() {
            a if a < 0.8 => 0,
            a if a > 2.35 => 3,
            _ if turn > 0.0 => 1,
            _ => 2,
        };
    } else {
        p.begin(Act::Stumble, Meet::default());
    }
    if had_it {
        world.owner = None;
    }

    // Nobody but the keeper between him and the goal.
    let deep = at.x * side;
    let denied = (had_it || flat(world.ball.pos - at).length() < 2.5)
        && deep > HALF_LENGTH - 32.0
        && at.z.abs() < 22.0
        && world
            .mates(team * 11)
            .all(|(i, p)| i == culprit || i == world.keeper(team) || p.pos.x * side <= deep);
    let penalty = in_box(at.x, at.z, side);
    let card = if denied && !penalty || badness > RED_AT {
        Some(sign::RED)
    } else if denied || badness > YELLOW_AT || world.referee.fouls[culprit] == PERSISTENT {
        Some(sign::YELLOW)
    } else {
        None
    };
    if let Some(card) = card {
        book_later(world, culprit, card);
    }

    let nearest = (0..PLAYERS)
        .filter(|&i| i != victim && i != culprit && !world.players[i].gone)
        .min_by(|a, b| {
            let far = |i: usize| flat(world.players[i].pos - world.ball.pos).length();
            far(*a).total_cmp(&far(*b))
        });
    let goes_on = match world.owner.map(usize::from) {
        Some(o) => o / 11 == fouled && o != victim,
        None => nearest.is_some_and(|n| {
            n / 11 == fouled && flat(world.players[n].pos - world.ball.pos).length() < 4.0
        }),
    };
    if goes_on && !penalty && world.phase == Phase::Play {
        world.referee.advantage = Some(Advantage {
            at,
            culprit: culprit as u8,
            since: 0,
        });
        world.hear(cue::ADVANTAGE, victim, at, Vec3::ZERO, 1.0);
        signal(world, 0, sign::ADVANTAGE, at + Vec3::X * side * 20.0);
    } else {
        whistle_foul(world, setup, culprit as u8, at);
    }
}

/// Whose foul the advantage goes back to; 2 if there is none.
fn culprit_team(world: &World) -> usize {
    let a = world.referee.advantage;
    a.map_or(2, |a| usize::from(a.culprit) / 11)
}

/// The advantage is over before it came to anything: the foul counts. False if there was none.
pub fn cut_short(world: &mut World, setup: &Setup) -> bool {
    let Some(a) = world.referee.advantage else {
        return false;
    };
    whistle_foul(world, setup, a.culprit, a.at);
    true
}

fn whistle_foul(world: &mut World, setup: &Setup, culprit: u8, at: Vec3) {
    let at = Vec3::new(
        at.x.clamp(-HALF_LENGTH + 0.5, HALF_LENGTH - 0.5),
        0.0,
        at.z.clamp(-HALF_WIDTH + 0.5, HALF_WIDTH - 0.5),
    );
    let team = 1 - usize::from(culprit) / 11;
    let side = world.attacks(team);
    let penalty = in_box(at.x, at.z, side);
    world.whistle(team, if penalty { 2.0 } else { 1.0 });
    if penalty {
        let spot = Vec3::new((HALF_LENGTH - SPOT) * side, 0.0, 0.0);
        world.restart(setup, Phase::Penalty, team, spot);
        signal(world, 0, sign::PENALTY, spot);
    } else {
        world.restart(setup, Phase::FreeKick, team, at);
        signal(world, 0, sign::POINT, at + Vec3::X * side * 20.0);
    }
    world.referee.why = Why::Foul;
}

fn book_later(world: &mut World, culprit: usize, card: u8) {
    // One is waiting already: it is shown first.
    book(world);
    world.referee.due = Some((culprit as u8, card));
}

/// Writes down the card that waits.
fn book(world: &mut World) {
    let Some((who, mut card)) = world.referee.due.take() else {
        return;
    };
    let who = usize::from(who);
    let team = who / 11;
    if world.players[who].gone || world.referee.off & 1 << who != 0 {
        return;
    }
    let mut strength = 2.0;
    if card == sign::YELLOW {
        world.players[who].booked += 1;
        world.counts[team][count::YELLOWS] += 1;
        strength = 1.0;
        if world.players[who].booked >= 2 {
            (card, strength) = (sign::RED, 3.0);
        }
    }
    if card == sign::RED {
        if world.on_pitch(team) <= FEWEST {
            if strength == 2.0 {
                return;
            }
            card = sign::YELLOW;
        } else {
            world.counts[team][count::REDS] += 1;
            world.referee.off |= 1 << who;
            world.players[who].leaves = true;
        }
    }
    world.referee.lost += 2;
    world.referee.show = Some((who as u8, card, 0));
    world.hear(cue::CARD, who, world.players[who].pos, Vec3::ZERO, strength);
}

/// The ball is dead: what was open is closed.
pub fn dead_ball(world: &mut World) {
    book(world);
    let r = &mut world.referee;
    (r.why, r.indirect, r.call, r.advantage) = (Why::Nothing, false, None, None);
    (r.offside, r.back, r.judged, r.won) = (0, None, 0, 0);
    (r.passer, r.shot) = (None, None);
}

/// A goal: the shot that made it was on target.
pub fn scored(world: &mut World, team: usize) {
    if let Some((shooter, _)) = world.referee.shot.take()
        && usize::from(shooter) / 11 == team
    {
        world.counts[team][count::ON_TARGET] += 1;
    }
    world.referee.passer = None;
}

fn hurry_keeper(world: &mut World, setup: &Setup, keeper: usize) {
    let p = &world.players[keeper];
    if p.act != Act::Hold || p.since < HOLD {
        return;
    }
    let ahead = p.pos + Vec3::X * world.attacks(keeper / 11) * 25.0;
    let to = world.players[world.nearest(keeper / 11, ahead)].pos;
    let skills = &setup.teams[keeper / 11].squad[usize::from(p.shirt)];
    let Some(p) = world.players.get_mut(keeper) else {
        return;
    };
    let make = Make::Pass { to, lofted: true };
    touch::begin(p, make, &world.ball, skills, &mut world.dice);
}

/// One of the officials shows something, turned `toward` there.
pub fn signal(world: &mut World, official: usize, what: u8, toward: Vec3) {
    let p = &mut world.officials[official];
    let way = flat(toward - p.pos);
    if way.length_squared() > 0.01 {
        p.yaw = yaw_of(way);
    }
    p.begin(Act::Signal, Meet::default());
    p.variant = what;
    p.vel = Vec3::ZERO;
}

/// The referee and the assistants run with the game.
pub fn move_officials(world: &mut World) {
    let ball = flat(world.ball.pos);
    let mut wants = [Want::default(); OFFICIALS];
    let at = world.officials[0].pos;
    let walk = |from: Vec3, to: Vec3| {
        let way = flat(to - from);
        Want {
            go: (way * 0.5).clamp_length_max(1.0),
            sprint: way.length() > 12.0,
            ..Want::default()
        }
    };
    let mut card = None;
    wants[0] = if let Some((who, what, since)) = world.referee.show {
        let culprit = flat(world.players[usize::from(who)].pos);
        if flat(culprit - at).length() < 3.0 || since > 240 {
            card = Some((what, culprit));
        }
        world.referee.show = card.is_none().then_some((who, what, since + 1));
        walk(at, culprit + flat(at - culprit).normalize_or_zero() * 2.0)
    } else {
        // Fifteen metres from the ball, on his diagonal.
        let off = flat(at - ball)
            .try_normalize()
            .unwrap_or(Vec3::new(-0.85, 0.0, 0.5));
        let mut to = ball + off * 15.0;
        to.z = (to.z + to.x * 0.6) * 0.5;
        to = ball + flat(to - ball).try_normalize().unwrap_or(off) * 15.0;
        if to.x.abs() > HALF_LENGTH - 4.0 || to.z.abs() > HALF_WIDTH - 3.0 {
            to = ball + flat(-ball).try_normalize().unwrap_or(off) * 15.0;
        }
        walk(at, to)
    };
    for (k, z) in [(1, -HALF_WIDTH - 0.6), (2, HALF_WIDTH + 0.6)] {
        // The first one has the half at +x, the other one the rest.
        let half = if k == 1 { 1.0 } else { -1.0 };
        let team = usize::from(world.attacks(0) != half);
        let x = world.offside_line(team).clamp(0.0, HALF_LENGTH) * half;
        let p = &world.officials[k];
        wants[k] = walk(p.pos, Vec3::new(x, 0.0, z));
        wants[k].face = Vec3::Z * -z.signum();
    }
    let grass = world.grass;
    for (p, want) in world.officials.iter_mut().zip(&mut wants) {
        if p.act == Act::Signal {
            *want = Want::default();
        }
        p.step(want, &[0.6; SKILLS], false, grass);
    }
    if let Some((what, culprit)) = card {
        signal(world, 0, what, culprit);
    }
}
