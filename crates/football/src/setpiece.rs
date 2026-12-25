//! Dead balls: where all twenty-two go, the run-up, and who plays it where. Also what they do while nothing is played.

use crate::body::{Act, Make, Meet, Part, Player, Want, timing};
use crate::maths::{along, yaw_of};
use crate::pitch::{BOX_DEPTH, CIRCLE, GOAL_HALF, HALF_LENGTH, HALF_WIDTH, SPOT, in_box};
use crate::rules::Phase;
use crate::team::{FORMATIONS, Setup, plan, skill};
use crate::{PLAYERS, World, cue, pad, touch};
use netplay::glam::Vec3;

/// Ticks after which whoever is not in place is put there.
pub const PATIENCE: u16 = 480;
/// Ticks that a person may take for a restart, once it could be taken.
const HAND: u16 = 600;
/// Ticks for which the ball runs on before it is put on the spot.
pub const LOOSE: u16 = 40;

/// What the restart, or the scene, is up to.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Set {
    /// Where everybody belongs for it.
    pub post: [Vec3; PLAYERS],
    pub taker: u8,
    /// What they will do with the ball, once they run in.
    pub make: Option<Make>,
    pub running: bool,
    /// Taken without waiting for everybody.
    pub quick: bool,
    /// Who celebrates.
    pub hero: Option<u8>,
    /// Ticks since it could have been taken; in a shootout and a drill, since the stage began.
    pub waited: u16,
    /// Of a kick in a shootout, of a try in a drill.
    pub stage: u8,
}

/// The shortest and longest wait, ticks.
fn waits(phase: Phase, quick: bool) -> (u16, u16) {
    match phase {
        _ if quick => (75, 240),
        Phase::KickOff => (150, 540),
        Phase::ThrowIn => (120, 360),
        Phase::GoalKick => (150, 420),
        Phase::Penalty => (240, 540),
        _ => (180, 540),
    }
}

fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}

/// The place of a player in the shape of the team, with the ball at `spot`.
pub fn shape(world: &World, me: usize, spot: Vec3) -> Vec3 {
    let team = me / 11;
    let side = world.attacks(team);
    let formation = world.plans[team][plan::FORMATION] as usize % FORMATIONS.len();
    let (up, across) = FORMATIONS[formation][me % 11];
    let mut x = (up * 2.0 - 1.0) * HALF_LENGTH;
    let mut z = across * HALF_WIDTH;
    if me == world.keeper(team) {
        (x, z) = (-HALF_LENGTH + 2.0, 0.0);
    } else {
        let ours = usize::from(world.taking) == team;
        x += spot.x * side * 0.42 + if ours { 9.0 } else { -4.0 };
        z = z * 0.8 + spot.z * side * 0.3;
    }
    let limit = HALF_LENGTH - 3.0;
    Vec3::new(x.clamp(-limit, limit) * side, 0.0, z * side)
}

/// Where the teams stand before the kick-off by `world.taking`.
fn kick_off_post(world: &World, me: usize) -> Vec3 {
    let team = me / 11;
    let side = world.attacks(team);
    let formation = world.plans[team][plan::FORMATION] as usize % FORMATIONS.len();
    let (up, across) = FORMATIONS[formation][me % 11];
    let x = (up * 2.0 - 1.0) * HALF_LENGTH;
    let mut at = Vec3::new((x * 0.62 - 12.0).min(-1.0), 0.0, across * HALF_WIDTH);
    let ours = usize::from(world.taking) == team;
    if ours && me % 11 == 9 {
        at = Vec3::new(-0.6, 0.0, 0.4);
    } else if ours && me % 11 == 10 {
        at = Vec3::new(-2.5, 0.0, -4.0);
    }
    Vec3::new(at.x * side, 0.0, at.z * side)
}

/// Out of the circle around the ball, staying on the pitch.
fn away(at: Vec3, spot: Vec3) -> Vec3 {
    let off = flat(at - spot);
    if off.length() >= CIRCLE + 0.4 {
        return at;
    }
    let far = CIRCLE + 0.6;
    let out = spot + off.try_normalize().unwrap_or(Vec3::X) * far;
    if out.x.abs() < HALF_LENGTH - 0.2 && out.z.abs() < HALF_WIDTH - 0.2 {
        return out;
    }
    spot + flat(-spot).try_normalize().unwrap_or(Vec3::X) * far
}

/// Outfield players of a team on the pitch without the taker, in order of the formation, back to front.
fn free_men(world: &World, team: usize, taker: usize, out: &mut [usize; 11]) -> usize {
    let keeper = world.keeper(team);
    let mut n = 0;
    for (i, player) in world.players.iter().enumerate().skip(team * 11).take(11) {
        if i != keeper && i != taker && !player.gone && !player.leaves {
            out[n] = i;
            n += 1;
        }
    }
    n
}

fn best(setup: &Setup, world: &World, men: &mut [usize], by: usize) {
    let of = |i: usize| setup.teams[i / 11].squad[usize::from(world.players[i].shirt)][by];
    men.sort_unstable_by(|a, b| of(*b).total_cmp(&of(*a)).then(a.cmp(b)));
}

/// Where `x * side` must stay below, so that nobody of the attackers is offside among these places.
fn line(world: &World, post: &[Vec3; PLAYERS], defenders: usize, side: f32, ball: f32) -> f32 {
    let (mut first, mut second) = (-HALF_LENGTH, -HALF_LENGTH);
    for i in (defenders * 11..defenders * 11 + 11).filter(|&i| !world.players[i].gone) {
        let x = post[i].x * side;
        if x > first {
            (first, second) = (x, first);
        } else if x > second {
            second = x;
        }
    }
    second.max(ball * side).max(0.0)
}

/// Works out where everybody goes, when the ball has just gone dead.
pub fn arrange(world: &mut World, setup: &Setup) {
    let (phase, spot, team) = (world.phase, world.spot, usize::from(world.taking));
    let side = world.attacks(team);
    let other = 1 - team;
    let taker = match phase {
        Phase::GoalKick => world.keeper(team),
        Phase::KickOff
            if !world.players[team * 11 + 9].gone
                && world.referee.off & 1 << (team * 11 + 9) == 0 =>
        {
            team * 11 + 9
        }
        Phase::Penalty => {
            let mut men = [0; 11];
            let n = free_men(world, team, PLAYERS, &mut men);
            best(setup, world, &mut men[..n], skill::FINISHING);
            men[0]
        }
        _ => {
            let mut men = [0; 11];
            let n = free_men(world, team, PLAYERS, &mut men);
            let far = |i: usize| flat(world.players[i].pos - spot).length_squared();
            let near = men[..n].iter().copied();
            near.min_by(|a, b| far(*a).total_cmp(&far(*b)))
                .unwrap_or_else(|| world.nearest(team, spot))
        }
    };
    world.set = Set {
        taker: taker as u8,
        ..Set::default()
    };
    let mut post: [Vec3; PLAYERS] = core::array::from_fn(|i| match phase {
        Phase::KickOff => kick_off_post(world, i),
        _ => shape(world, i, spot),
    });
    // The goal that is attacked.
    let goal = Vec3::new(HALF_LENGTH * side, 0.0, 0.0);
    // A place this deep before that goal and this far across.
    let before = |deep: f32, z: f32| Vec3::new((HALF_LENGTH - deep) * side, 0.0, z);
    let near = if spot.z < 0.0 { -1.0 } else { 1.0 };
    let (mut attackers, mut defenders) = ([0; 11], [0; 11]);
    let an = free_men(world, team, taker, &mut attackers);
    let dn = free_men(world, other, PLAYERS, &mut defenders);
    let their_keeper = world.keeper(other);
    let far = flat(goal - spot).length();
    match phase {
        Phase::Corner => {
            best(setup, world, &mut attackers[..an], skill::HEADING);
            // Near post, far post, spot, edge, short, one more.
            let places = [
                before(4.0, near * 2.6),
                before(4.5, -near * 4.5),
                before(SPOT, 0.0),
                before(BOX_DEPTH + 2.0, near * 4.0),
                spot + flat(before(10.0, near * 16.0) - spot).normalize_or_zero() * 7.0,
                before(7.5, -near * 0.5),
            ];
            // The best headers go where headers are.
            let order = [0, 1, 2, 5, 3, 4];
            let mut marked = [PLAYERS; 6];
            for (k, &i) in attackers[..an].iter().enumerate() {
                if k < 6 {
                    post[i] = places[order[k]];
                    marked[order[k]] = i;
                } else {
                    post[i] = before(HALF_LENGTH - 3.0, (k as f32 - 7.5) * 14.0);
                }
            }
            post[their_keeper] = before(0.8, near * 0.6);
            best(setup, world, &mut defenders[..dn], skill::HEADING);
            let chasing = world.score[other] < world.score[team];
            let up = if chasing { 2 } else { 1 };
            let mut at = marked.iter().filter(|&&m| m != PLAYERS);
            for (k, &i) in defenders[..dn].iter().enumerate() {
                post[i] = if k + up >= dn {
                    before(HALF_LENGTH - 6.0, (k as f32 - 8.5) * 16.0)
                } else if k == 6 {
                    before(0.5, near * (GOAL_HALF - 0.4))
                } else if let Some(&m) = at.next() {
                    post[m] + flat(goal - post[m]).normalize_or_zero() * 1.1
                } else {
                    before(9.0, (k as f32 - 7.0) * 3.0)
                };
            }
        }
        Phase::FreeKick if far < 40.0 => {
            let wide = spot.z.abs() > 20.0;
            let wall = match far {
                _ if wide => 2,
                f if f < 22.0 => 5,
                f if f < 28.0 => 4,
                f if f < 33.0 => 2,
                _ => 1,
            };
            // Towards the near post.
            let to_post = flat(Vec3::new(goal.x, 0.0, near * GOAL_HALF) - spot).normalize_or_zero();
            let mid = spot + to_post * (CIRCLE + 0.2);
            let along = Vec3::new(-to_post.z, 0.0, to_post.x);
            let along = if along.z * near > 0.0 { -along } else { along };
            // The keeper covers the other side.
            post[their_keeper] = before(0.8, -near * 1.4);
            // Forwards and midfielders form it; the others mark.
            let wall = wall.min(dn);
            for k in 0..wall {
                let i = defenders[dn - 1 - k];
                post[i] = mid + along * (k as f32 * 0.65 - 0.3);
            }
            let places = [
                (7.0, 3.0),
                (8.0, -4.0),
                (SPOT + 1.0, 0.5),
                (BOX_DEPTH + 1.0, 7.0),
                (BOX_DEPTH + 3.0, -8.0),
            ];
            best(setup, world, &mut attackers[..an], skill::HEADING);
            for (k, &i) in attackers[..an].iter().enumerate().take(places.len()) {
                post[i] = before(places[k].0.max(far - 14.0), places[k].1);
                if let Some(&m) = defenders[..dn - wall].get(k) {
                    post[m] = post[i] + flat(goal - post[i]).normalize_or_zero() * 1.2;
                }
            }
        }
        Phase::Penalty => {
            post[their_keeper] = before(0.15, 0.0);
            // In two rows outside the box and its arc, mixed.
            let both = attackers[..an].iter().chain(&defenders[..dn]);
            for (k, &i) in both.filter(|&&i| i != their_keeper).enumerate() {
                let across = ((k / 2) % 10) as f32 * 2.6 - 11.7;
                let deep = if across.abs() < 8.0 { 20.8 } else { 18.0 };
                post[i] = before(deep + (k % 2) as f32 * 2.2, across);
            }
        }
        Phase::ThrowIn => {
            let inward = Vec3::Z * -near;
            let mut men = attackers;
            men[..an].sort_unstable_by(|a, b| {
                let d = |i: usize| flat(world.players[i].pos - spot).length_squared();
                d(*a).total_cmp(&d(*b))
            });
            let short = [
                inward * 5.0 + Vec3::X * side * 4.0,
                inward * 8.0 - Vec3::X * side * 5.0,
            ];
            for (&i, to) in men[..an].iter().zip(short) {
                post[i] = spot + to;
            }
        }
        _ => {}
    }
    // Attackers stay onside.
    if matches!(phase, Phase::FreeKick) {
        let most = line(world, &post, other, side, spot.x) - 0.3;
        for &i in &attackers[..an] {
            if post[i].x * side > most {
                post[i].x = most * side;
            }
        }
    }
    for (i, at) in post.iter_mut().enumerate() {
        at.x = at.x.clamp(-HALF_LENGTH + 0.3, HALF_LENGTH - 0.3);
        at.z = at.z.clamp(-HALF_WIDTH + 0.3, HALF_WIDTH - 0.3);
        if i / 11 == team {
            continue;
        }
        match phase {
            Phase::Corner | Phase::FreeKick | Phase::KickOff => *at = away(*at, spot),
            Phase::ThrowIn if flat(*at - spot).length() < 3.0 => {
                *at = spot + flat(-spot).normalize_or_zero() * 4.0;
            }
            Phase::GoalKick if in_box(at.x, at.z, -side) => {
                at.x = -(HALF_LENGTH - BOX_DEPTH - 1.5) * side;
            }
            _ => {}
        }
    }
    // A mate is free near the ball: on with it.
    let free = |i: usize| {
        let at = world.players[i].pos;
        let rival = world.players[world.nearest(other, at)].pos;
        flat(at - spot).length() < 20.0 && flat(at - rival).length() > 8.0
    };
    let room = (other * 11..other * 11 + 11)
        .all(|i| world.players[i].gone || flat(world.players[i].pos - spot).length() > CIRCLE);
    world.set.quick = match phase {
        Phase::ThrowIn => attackers[..an].iter().any(|&i| free(i)),
        Phase::FreeKick => spot.x * side < 0.0 && room && attackers[..an].iter().any(|&i| free(i)),
        _ => false,
    };
    world.set.post = post;
}

/// Where the taker stands before going to the ball.
pub fn stand(world: &World) -> Vec3 {
    let spot = world.spot;
    // A shootout has one goal for both.
    let side = match world.phase {
        Phase::Shootout => 1.0,
        _ => world.attacks(usize::from(world.taking)),
    };
    let goal = Vec3::new(HALF_LENGTH * side, 0.0, 0.0);
    match world.phase {
        Phase::ThrowIn => spot + Vec3::Z * (0.45 * spot.z.signum()),
        Phase::KickOff => spot + Vec3::X * (-0.6 * side),
        Phase::Penalty | Phase::Shootout => spot + Vec3::new(-2.8 * side, 0.0, 1.0),
        Phase::Corner => {
            let to = flat(Vec3::new((HALF_LENGTH - 8.0) * side, 0.0, 0.0) - spot);
            spot - to.normalize_or_zero() * 2.5
        }
        Phase::GoalKick => spot - Vec3::X * (3.0 * side),
        _ => {
            let to = flat(goal - spot);
            let back = if to.length() < 34.0 { 3.0 } else { 2.0 };
            spot - to.normalize_or_zero() * back
        }
    }
}

/// Everybody who is there without taking part in the ball.
pub fn want(world: &World, me: usize) -> Want {
    let p = &world.players[me];
    if p.gone {
        return Want::default();
    }
    let walk = |to: Vec3| {
        let way = flat(to - p.pos);
        Want {
            go: (way * 0.6).clamp_length_max(1.0),
            sprint: way.length() > 14.0,
            face: flat(world.ball.pos - p.pos),
            ..Want::default()
        }
    };
    let side = world.attacks(me / 11);
    if p.leaves {
        return walk(crate::subs::exit(world, me));
    }
    match world.phase {
        Phase::FullTime => Want::default(),
        Phase::HalfTime => walk(Vec3::new(p.pos.x * 0.5, 0.0, -HALF_WIDTH + 3.0)),
        Phase::Goal => match world.set.hero.map(usize::from) {
            Some(hero) if hero == me => {
                let z = if p.pos.z < 0.0 { -1.0 } else { 1.0 };
                let at = Vec3::new((HALF_LENGTH - 3.0) * side, 0.0, (HALF_WIDTH - 3.0) * z);
                let mut run = walk(at);
                run.sprint = world.since < 150;
                run.face = Vec3::ZERO;
                run
            }
            Some(hero) if hero / 11 == me / 11 && me != world.keeper(me / 11) => {
                let turn = me as f32 * 2.4;
                let ring = Vec3::new(crate::maths::cos(turn), 0.0, crate::maths::sin(turn));
                walk(world.players[hero].pos + ring * 1.3)
            }
            _ => {
                let mut back = walk(kick_off_post(world, me));
                back.go *= if world.since < 100 { 0.0 } else { 0.45 };
                back
            }
        },
        _ if me == usize::from(world.set.taker) => {
            if !world.set.running {
                return walk(stand(world));
            }
            let to = flat(world.spot - p.pos);
            Want {
                go: if to.length() < 0.5 {
                    Vec3::ZERO
                } else {
                    to.normalize_or_zero()
                },
                face: world
                    .set
                    .make
                    .map_or(to, |make| flat(aim(make) - world.spot)),
                ..Want::default()
            }
        }
        _ => walk(world.set.post[me]),
    }
}

/// Everybody is put where they belong: nobody waited for them.
pub fn gather(world: &mut World) {
    let taker = usize::from(world.set.taker);
    let at = stand(world);
    for i in 0..PLAYERS {
        let to = if i == taker { at } else { world.set.post[i] };
        let p = &mut world.players[i];
        if !p.gone {
            place(p, to, world.spot - to);
        }
    }
}

/// Puts somebody somewhere, standing.
pub fn place(p: &mut Player, at: Vec3, face: Vec3) {
    p.begin(Act::Move, Meet::default());
    (p.pos, p.vel, p.push) = (at, Vec3::ZERO, Vec3::ZERO);
    if flat(face).length_squared() > 1e-4 {
        p.yaw = yaw_of(face);
    }
}

fn ready(world: &World) -> bool {
    let taker = usize::from(world.set.taker);
    if flat(world.players[taker].pos - stand(world)).length() > 0.7 {
        return false;
    }
    let team = usize::from(world.taking);
    let room = !matches!(
        world.phase,
        Phase::KickOff | Phase::Corner | Phase::FreeKick | Phase::Penalty
    ) || (0..PLAYERS).all(|i| {
        let p = &world.players[i];
        let keeper = world.phase == Phase::Penalty && i == world.keeper(1 - team);
        let counts = i != taker && (i / 11 != team || world.phase == Phase::Penalty);
        p.gone || keeper || !counts || flat(p.pos - world.spot).length() > CIRCLE
    });
    if !room {
        return false;
    }
    if world.set.quick {
        return true;
    }
    let there = |i: &usize| flat(world.players[*i].pos - world.set.post[*i]).length() < 3.0;
    let on = (0..PLAYERS).filter(|&i| i != taker && !world.players[i].gone);
    let (all, ok) = (on.clone().count(), on.filter(there).count());
    // At a penalty and a kick-off nobody may be in the way.
    let need = match world.phase {
        Phase::Penalty | Phase::KickOff => all,
        _ => all * 4 / 5,
    };
    ok >= need
}

/// The pad that takes this restart.
pub fn hand(world: &World) -> Option<usize> {
    (0..2).find(|&i| {
        let pad = world.pads[i];
        pad.on && !pad.asleep() && pad.team == world.taking
    })
}

/// One tick of a dead ball.
pub fn run(world: &mut World, setup: &Setup) {
    let since = world.since;
    let (least, most) = waits(world.phase, world.set.quick);
    if since >= LOOSE {
        world.ball = crate::ball::Ball::at(world.spot.with_y(crate::ball::RADIUS));
    }
    let hand = hand(world);
    if let Some(i) = hand {
        world.pads[i].leads = world.set.taker;
    }
    let skip = world.go_on;
    let held = crate::subs::holds(world) || crate::referee::showing(world);
    if held && !skip && since < PATIENCE + 120 {
        return;
    }
    if held {
        crate::subs::hurry(world);
    }
    if skip && since >= 2 {
        world.go_on = false;
        gather(world);
        if world.set.make.is_none() {
            world.set.make = Some(choose(world, setup));
        }
        world.set.running = true;
    }
    let taker = usize::from(world.set.taker);
    let pressed = hand.and_then(|i| pad::restart(world, i));
    if !world.set.running {
        if let Some(make) = pressed.filter(|_| since >= LOOSE) {
            world.set.make = Some(make);
        }
        let waited = since >= least && (ready(world) || since >= most);
        world.set.waited = if waited {
            world.set.waited.saturating_add(1)
        } else {
            0
        };
        let by_hand = world.set.make.is_some();
        if !(waited || by_hand && since >= least.min(75)) {
            return;
        }
        // A person is waited for; not for ever.
        if hand.is_some() && !by_hand && world.set.waited < HAND {
            return;
        }
        if since >= PATIENCE && !ready(world) {
            gather(world);
        }
        if world.set.make.is_none() {
            world.set.make = Some(choose(world, setup));
        }
        world.set.running = true;
        if matches!(
            world.phase,
            Phase::KickOff | Phase::FreeKick | Phase::Penalty
        ) {
            world.whistle(usize::from(world.taking), 1.0);
        }
    }
    let p = &world.players[taker];
    // Turned to where it goes first.
    let way = world
        .set
        .make
        .map_or(Vec3::ZERO, |make| flat(aim(make) - world.spot));
    let turned = along(p.yaw).dot(way.normalize_or_zero()) > 0.8 || way == Vec3::ZERO;
    let reach = if world.phase == Phase::ThrowIn {
        0.8
    } else {
        1.15
    };
    if flat(world.spot - p.pos).length() < reach && since >= LOOSE && turned {
        take(world, setup);
    } else if since >= PATIENCE + 420 {
        gather(world);
        take(world, setup);
    }
}

/// Where it is meant to go.
fn aim(make: Make) -> Vec3 {
    match make {
        Make::Pass { to, .. } | Make::Drive { to, .. } | Make::Cross { to, .. } => to,
        Make::Shoot { at, .. } | Make::Chip { at } => at,
        _ => Vec3::ZERO,
    }
}

/// The kick itself, or the throw.
fn take(world: &mut World, setup: &Setup) {
    let make = world.set.make.unwrap_or_else(|| choose(world, setup));
    let taker = usize::from(world.set.taker);
    let phase = world.phase;
    let spot = world.spot;
    let to = aim(make);
    let way = flat(to - spot).try_normalize().unwrap_or(Vec3::X);
    let p = &mut world.players[taker];
    p.begin(Act::Move, Meet::default());
    if flat(spot - p.pos).length() > 1.3 {
        p.pos = spot - way * 0.6;
    }
    p.vel = p.vel.clamp_length_max(1.5);
    p.yaw = yaw_of(way);
    world.ball = crate::ball::Ball::at(spot.with_y(crate::ball::RADIUS));
    let skills = &setup.teams[taker / 11].squad[usize::from(p.shirt)];
    let make = match make {
        // A throw is always to hand or head.
        Make::Shoot { at, .. } if phase == Phase::ThrowIn => Make::Pass {
            to: at,
            lofted: false,
        },
        other => other,
    };
    touch::begin(p, make, &world.ball, skills, &mut world.dice);
    if phase == Phase::ThrowIn {
        p.act = Act::ThrowIn;
        p.vel = Vec3::ZERO;
        p.meet.part = Part::BothHands;
        p.meet.tick = timing(Act::ThrowIn).0;
        p.meet.at = p.pos + Vec3::Y * 2.1;
        p.meet.vel = way * flat(to - spot).length().clamp(5.0, 17.0) + Vec3::Y * 2.0;
    }
    // No offside from a throw, a corner or a goal kick.
    world.referee.clean = matches!(phase, Phase::ThrowIn | Phase::Corner | Phase::GoalKick);
    world.go_on = false;
    world.enter(Phase::Play);
    world.last = taker as u8;
}

/// A mate who stands free, near `toward`.
fn open(world: &World, taker: usize, toward: Vec3, reach: f32) -> Vec3 {
    let other = 1 - taker / 11;
    let score = |at: Vec3| {
        let rival = world.players[world.nearest(other, at)].pos;
        flat(at - rival).length().min(8.0) * 2.0
            - flat(at - toward).length() * 0.5
            - (flat(at - world.spot).length() - reach).max(0.0)
            - (4.0 - flat(at - world.spot).length()).max(0.0) * 6.0
    };
    let keeper = world.keeper(taker / 11);
    world
        .mates(taker)
        .filter(|(i, _)| *i != taker && *i != keeper)
        .map(|(_, p)| p.pos)
        .max_by(|a, b| score(*a).total_cmp(&score(*b)))
        .unwrap_or(toward)
}

/// What the computer does with a dead ball.
fn choose(world: &mut World, setup: &Setup) -> Make {
    let taker = usize::from(world.set.taker);
    let team = taker / 11;
    let spot = world.spot;
    let side = world.attacks(team);
    let skills = setup.teams[team].squad[usize::from(world.players[taker].shirt)];
    let goal = Vec3::new(HALF_LENGTH * side, 0.0, 0.0);
    let far = flat(goal - spot).length();
    let a = world.dice.roll();
    let b = world.dice.roll();
    let pass = |to: Vec3, lofted: bool| Make::Pass { to, lofted };
    let cross = |deep: f32, z: f32| pass(Vec3::new((HALF_LENGTH - deep) * side, 0.0, z), true);
    let near = if spot.z < 0.0 { -1.0 } else { 1.0 };
    match world.phase {
        Phase::Penalty => penalty(world, side),
        Phase::KickOff => pass(
            open(world, taker, spot - Vec3::X * (8.0 * side), 12.0),
            false,
        ),
        Phase::ThrowIn => {
            let to = open(world, taker, spot + Vec3::X * (8.0 * side), 14.0);
            pass(to, false)
        }
        Phase::GoalKick => {
            if a > 0.0 {
                let to = open(world, taker, Vec3::new(0.0, 0.0, b * 24.0), 55.0);
                pass(to, true)
            } else {
                pass(
                    open(world, taker, spot + Vec3::X * (12.0 * side), 20.0),
                    false,
                )
            }
        }
        Phase::Corner => match ((a + 1.0) * 2.0) as u32 {
            0 => cross(4.5, near * 3.0 + b),
            1 => cross(5.5, -near * 4.0 + b),
            2 => cross(SPOT - 1.0, b * 3.0),
            _ if b > 0.4 => pass(open(world, taker, spot, 12.0), false),
            _ => cross(8.0, -near * 1.0 + b * 2.0),
        },
        _ => {
            let direct = far < 28.0 && spot.z.abs() < 15.0 && !world.referee.indirect;
            if direct && skills[skill::FINISHING] + skills[skill::POWER] > 0.9 + 0.3 * a {
                // Over the wall into the near corner, or round it into the far one.
                let z = if b > -0.3 { near } else { -near } * (GOAL_HALF - 0.6);
                Make::Shoot {
                    at: Vec3::new(goal.x, 1.6 + 0.4 * a, z),
                    power: 0.55 + 0.15 * b,
                    curl: -z.signum() * side,
                }
            } else if far < 45.0 && spot.x * side > 10.0 {
                let mut to = Vec3::new((HALF_LENGTH - 9.0) * side, 0.0, b * 5.0);
                let mut head = -1.0;
                for (i, p) in world.mates(taker) {
                    let h = setup.teams[team].squad[usize::from(p.shirt)][skill::HEADING];
                    let inside = p.pos.x * side > HALF_LENGTH - BOX_DEPTH && p.pos.z.abs() < 14.0;
                    if i != taker && inside && h + a * 0.1 > head {
                        (to, head) = (p.pos, h);
                    }
                }
                pass(to, true)
            } else {
                let to = open(world, taker, spot + Vec3::X * (15.0 * side), 30.0);
                pass(to, flat(to - spot).length() > 25.0)
            }
        }
    }
}

/// From the spot into a corner; now and then past it.
pub fn penalty(world: &mut World, side: f32) -> Make {
    let (a, b, c) = (world.dice.roll(), world.dice.roll(), world.dice.roll());
    let wide = if c > 0.86 {
        1.0
    } else {
        -0.7 - 0.3 * b.max(0.0)
    };
    let z = if a < 0.0 { -1.0 } else { 1.0 } * (GOAL_HALF + wide);
    Make::Shoot {
        at: Vec3::new(HALF_LENGTH * side, 0.3 + (b + 1.0) * 0.6, z),
        power: 0.65 + 0.15 * a * a,
        curl: 0.0,
    }
}

impl World {
    /// Who takes the dead ball.
    pub fn taker(&self) -> usize {
        usize::from(self.set.taker)
    }
    /// `strength`: 1 short, 2 double, 3 long. `team` has the ball next.
    pub fn whistle(&mut self, team: usize, strength: f32) {
        self.hear(cue::WHISTLE, team, self.ball.pos, Vec3::ZERO, strength);
    }
}
