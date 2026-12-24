//! Substitutions: who waits to come on, the walk to the touch line, and what the computer changes. Whoever is sent off walks here, too.

use crate::pitch::HALF_WIDTH;
use crate::referee::{self, sign};
use crate::team::{FORMATIONS, SQUAD, plan};
use crate::{PLAYERS, World, cue};
use netplay::glam::Vec3;

/// Changes a team may make in a match.
const MOST: usize = 5;
/// Breath below which the computer thinks of a change, from the 60th minute on.
const TIRED: f32 = 0.9;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Subs {
    /// Per player on the pitch: the index in the squad of who comes for him.
    next: [Option<u8>; PLAYERS],
    /// Per team, a bit per index in the squad: has been on, or is on the way.
    used: [u32; 2],
    made: [u8; 2],
}
impl Default for Subs {
    fn default() -> Self {
        Self {
            next: [None; PLAYERS],
            used: [(1 << 11) - 1; 2],
            made: [0; 2],
        }
    }
}
impl Subs {
    fn waiting(&self, team: usize) -> usize {
        self.next[team * 11..team * 11 + 11]
            .iter()
            .flatten()
            .count()
    }
}

/// `shirt` of the squad comes for player `who` at the next dead ball. Nobody comes back.
pub fn queue(world: &mut World, who: usize, shirt: usize) {
    if who >= PLAYERS || shirt >= SQUAD {
        return;
    }
    let team = who / 11;
    let subs = &world.subs;
    let p = &world.players[who];
    if p.gone
        || p.leaves
        || subs.used[team] & 1 << shirt != 0
        || subs.next[who].is_some()
        || usize::from(subs.made[team]) + subs.waiting(team) >= MOST
    {
        return;
    }
    world.subs.next[who] = Some(shirt as u8);
    world.subs.used[team] |= 1 << shirt;
}

/// Where somebody leaves the pitch: who is sent off the shortest way, who is replaced at the halfway line.
pub fn exit(world: &World, who: usize) -> Vec3 {
    let at = world.players[who].pos;
    if world.referee.off & 1 << who == 0 {
        return Vec3::new(0.0, 0.0, -HALF_WIDTH - 0.8);
    }
    let z = if at.z < 0.0 { -1.0 } else { 1.0 };
    Vec3::new(at.x, 0.0, z * (HALF_WIDTH + 0.8))
}

/// Somebody is still on the way off.
pub fn holds(world: &World) -> bool {
    world.players.iter().any(|p| p.leaves)
}

/// Off the pitch: gone for good, or the shirt changes.
fn arrive(world: &mut World, i: usize) {
    world.players[i].leaves = false;
    if world.referee.off & 1 << i != 0 {
        world.referee.off &= !(1 << i);
        world.subs.next[i] = None;
        let p = &mut world.players[i];
        p.gone = true;
        p.pos = Vec3::new(i as f32 - 11.0, 0.0, -HALF_WIDTH - 4.0);
        p.vel = Vec3::ZERO;
    } else if let Some(shirt) = world.subs.next[i].take() {
        world.subs.made[i / 11] += 1;
        world.referee.lost += 2;
        let p = &mut world.players[i];
        (p.shirt, p.breath, p.booked) = (shirt, 1.0, 0);
        referee::newcomer(world, i);
        let at = world.players[i].pos;
        world.hear(cue::SUBSTITUTE, i, at, Vec3::ZERO, f32::from(shirt));
    }
}

/// Nobody is waited for any longer.
pub fn hurry(world: &mut World) {
    for i in 0..PLAYERS {
        if world.players[i].leaves {
            let at = exit(world, i);
            (world.players[i].pos, world.players[i].vel) = (at, Vec3::ZERO);
            arrive(world, i);
        }
    }
}

/// Every tick.
pub fn run(world: &mut World) {
    for i in 0..PLAYERS {
        if world.players[i].leaves
            && (world.players[i].pos - exit(world, i)).with_y(0.0).length() < 1.2
        {
            arrive(world, i);
        }
    }
}

/// At a break everything happens at once.
pub fn at_the_break(world: &mut World) {
    think(world);
    start(world);
    hurry(world);
}

/// The ball is dead: who waits, goes.
pub fn dead_ball(world: &mut World) {
    think(world);
    start(world);
}

fn start(world: &mut World) {
    for i in 0..PLAYERS {
        if world.subs.next[i].is_some() && !world.players[i].gone && !world.players[i].leaves {
            world.players[i].leaves = true;
            referee::signal(world, 1, sign::FLAG_ACROSS, Vec3::ZERO);
        }
    }
}

/// Like for like: the bench by position, for the place in the formation. 11 is the second keeper.
fn bench(up: f32) -> core::ops::Range<usize> {
    match up {
        u if u < 0.3 => 12..14,
        u if u < 0.6 => 14..16,
        _ => 16..18,
    }
}

/// The computer changes tired legs from the 60th minute on, unless a person is there to do it.
fn think(world: &mut World) {
    let minute = match world.half {
        0 => return,
        1 => world.clock * 45 / world.half_ticks,
        _ => 45,
    };
    if minute < 15 {
        return;
    }
    let due = (1 + (minute - 15) / 8).min(MOST as u32) as usize;
    for team in 0..2 {
        let by_hand = world
            .pads
            .iter()
            .any(|p| p.on && !p.asleep() && usize::from(p.team) == team);
        if by_hand || usize::from(world.subs.made[team]) + world.subs.waiting(team) >= due {
            continue;
        }
        let formation = world.plans[team][plan::FORMATION] as usize % FORMATIONS.len();
        let keeper = world.keeper(team);
        let used = world.subs.used[team];
        let tired = world
            .mates(team * 11)
            .filter(|(i, p)| *i != keeper && !p.leaves && world.subs.next[*i].is_none())
            .filter(|(_, p)| p.breath < TIRED)
            .filter_map(|(i, p)| {
                let fresh = bench(FORMATIONS[formation][i % 11].0).find(|s| used & 1 << s == 0)?;
                Some((i, fresh, p.breath))
            })
            .min_by(|a, b| a.2.total_cmp(&b.2));
        if let Some((i, shirt, _)) = tired {
            queue(world, i, shirt);
        }
    }
}
