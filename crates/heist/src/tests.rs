//! The rules, one test each.

use crate::{
    drone::{Drone, RECHARGE},
    level::{self, HATCH, Mount},
    rules::COUNTDOWN_TICKS,
    weapon::{CHARGE, COOLDOWN, aim},
    world::door,
    *,
};
use netplay::{Cue, MAX_SEATS};

extern crate std;
use std::vec::Vec;

struct Match {
    level: Solids,
    game: Heist,
    tick: u32,
    inputs: [Input; MAX_SEATS],
    cues: Cues,
}

impl Match {
    /// Seat 0 as `wish`, in the first tick of a round.
    fn new(players: usize, options: u32) -> Self {
        let level = Heist::level();
        let mut game = Heist::new(1, options);
        (0..players).for_each(|s| game.join(&level, s));
        let mut m = Self {
            level,
            game,
            tick: 0,
            inputs: Default::default(),
            cues: Cues::default(),
        };
        m.run(COUNTDOWN_TICKS + 1);
        assert_eq!(m.game.phase, Phase::Playing);
        m
    }
    fn run(&mut self, ticks: u32) {
        for _ in 0..ticks {
            self.tick += 1;
            let old = self.game;
            self.game
                .step(&self.level, &Turn::new(self.tick, &self.inputs));
            Heist::cues(&old, &self.game, Who::All, &mut self.cues);
        }
    }
    fn cues(&self, kind: u32) -> impl Iterator<Item = &Cue> {
        self.cues.as_slice().iter().filter(move |c| c.kind == kind)
    }
    fn put(&mut self, seat: usize, pos: Vec3) {
        self.game.drones[seat] = Drone::at(Mount { pos, yaw: 0 });
    }
    /// Makes the guard in `seat` look at `at` from `node`.
    fn look(&mut self, seat: usize, node: usize, at: Vec3) {
        let way = (at - self.game.muzzle(node)).normalize();
        let input = &mut self.inputs[seat];
        input.buttons = input.buttons & 255 | (node as u16 + 1) << button::NODE_SHIFT;
        let turn = netplay::glam::Vec2::new(-way.z, -way.x).to_angle() / core::f32::consts::TAU;
        input.yaw = (turn * 65536.0) as i32 as u16;
        let flat = netplay::glam::Vec2::new(way.x, way.z).length();
        let nod = netplay::glam::Vec2::new(flat, way.y).to_angle();
        input.pitch = (nod / core::f32::consts::FRAC_PI_2 * 32767.0) as i16;
    }
}

/// In the picture of turret 0, on a free line.
const SPOT: Vec3 = Vec3::new(1.5, 4.0, 5.0);

#[test]
fn a_guard_against_up_to_three_and_two_guards_against_more() {
    for (players, guards) in [(2, 1), (4, 1), (5, 2), (6, 2)] {
        for options in 0..3 {
            let m = Match::new(players, options);
            let count = m
                .game
                .roles
                .iter()
                .filter(|r| **r == Role::Security)
                .count();
            assert_eq!(count, guards, "{players} players");
        }
    }
    assert_eq!(Match::new(4, 1).game.roles[0], Role::Security);
    assert_eq!(Match::new(4, 2).game.roles[0], Role::Drone);
}

#[test]
fn everybody_takes_a_turn_as_guard() {
    let mut m = Match::new(4, 0);
    let mut been = 0;
    for _ in 0..4 {
        let guard = m.game.roles.iter().position(|r| *r == Role::Security);
        been |= 1 << guard.unwrap();
        m.game.ticks_left = 1;
        m.run(1);
        assert_eq!(m.game.phase, Phase::Results);
        assert_eq!(m.game.winner, Role::Security);
        m.run(rules::RESULTS_TICKS + COUNTDOWN_TICKS + 1);
        assert_eq!(m.game.phase, Phase::Playing);
    }
    assert_eq!(been, 0b1111);
}

#[test]
fn three_lasers_take_a_drone_down() {
    let mut m = Match::new(2, 1);
    m.put(1, SPOT);
    m.look(0, 0, SPOT);
    m.run(1);
    m.inputs[0].buttons |= button::FIRE;
    m.run(u32::from(CHARGE) - 1);
    assert_eq!(m.game.drones[1].health, 100);
    m.run(1);
    assert_eq!(m.game.drones[1].health, 66);
    let gun = m.game.guns[0];
    assert!(gun.end().distance(SPOT) < 0.5, "the beam ends at the drone");
    m.run(2 * u32::from(CHARGE + COOLDOWN) + 2);
    assert!(!m.game.drones[1].alive);
    assert_eq!(m.cues(cue::HIT).count(), 3);
    assert_eq!(m.cues(cue::SHOT).count(), 3);
    assert_eq!(m.cues(cue::CRASH).count(), 1);
    assert_eq!(m.game.winner, Role::Security);
}

#[test]
fn a_shot_counts_where_the_guard_saw_the_drone() {
    let mut m = Match::new(2, 1);
    m.put(1, SPOT);
    m.look(0, 0, SPOT);
    m.inputs[0].buttons |= button::FIRE;
    m.run(u32::from(CHARGE) - 1);
    let past = m.game;
    m.game.drones[1].pos += Vec3::X * 2.0;
    let mut missed = m.game;
    missed.step(&m.level, &Turn::new(m.tick + 1, &m.inputs));
    assert_eq!(missed.drones[1].health, 100);
    let mut turn = Turn::new(m.tick + 1, &m.inputs);
    turn.look_back(0, &past);
    m.game.step(&m.level, &turn);
    assert_eq!(m.game.drones[1].health, 66);
}

#[test]
fn glass_stops_the_first_shot_only() {
    let mut m = Match::new(2, 1);
    // behind the front of the upper west gallery
    let behind = Vec3::new(-8.2, 5.6, 5.2);
    m.put(1, behind);
    m.look(0, 0, behind);
    m.inputs[0].buttons |= button::FIRE;
    m.run(u32::from(CHARGE));
    assert_eq!(m.game.drones[1].health, 100);
    assert_eq!(m.game.world.panes.count_ones(), 1);
    let glass = m.cues(cue::GLASS).next().unwrap();
    assert!(glass.dir.x < -0.3, "shards fly on with the shot");
    m.run(u32::from(CHARGE + COOLDOWN) + 1);
    assert_eq!(m.game.drones[1].health, 66);
}

#[test]
fn an_emp_stuns_and_ends_the_cloak() {
    let mut m = Match::new(2, 1);
    m.put(1, SPOT);
    m.game.drones[1].cloak = 100;
    m.look(0, 0, SPOT);
    m.inputs[0].buttons |= button::SPECIAL;
    m.run(25);
    assert!(m.game.drones[1].stunned > 60);
    assert_eq!(m.game.drones[1].cloak, 0);
    assert_eq!(m.game.drones[1].health, 100);
    assert_eq!(m.cues(cue::EMP).count(), 1);
    assert_eq!(m.cues(cue::EMP_BURST).count(), 1);
    assert_eq!(m.cues(cue::STUN).count(), 1);
}

#[test]
fn turrets_have_gimbal_limits() {
    let mut m = Match::new(2, 1);
    // turret 0 looks north; straight behind it is the wall
    m.inputs[0].yaw = 32768;
    m.inputs[0].pitch = 32767;
    m.inputs[0].buttons = 1 << button::NODE_SHIFT;
    m.run(1);
    let turn = i32::from(m.game.guns[0].yaw as i16).abs();
    assert_eq!(turn, 160 * 65536 / 360);
    assert!(aim(0, m.game.guns[0].pitch).y < 0.18);
}

#[test]
fn a_node_has_one_guard_and_the_lower_seat_goes_first() {
    let mut m = Match::new(6, 1);
    let other = (1..SEATS)
        .find(|s| m.game.roles[*s] == Role::Security)
        .unwrap();
    let take = |n: u16| (n + 1) << button::NODE_SHIFT;
    m.inputs[0].buttons = take(5);
    m.inputs[other].buttons = take(5);
    m.run(1);
    assert_eq!(m.game.operators[0].node, 5);
    assert_ne!(m.game.operators[other].node, 5);
    m.inputs[other].buttons = take(4);
    m.inputs[0].buttons = 0;
    m.run(1);
    // the previous one is taken, so it skips
    m.inputs[0].buttons = button::DOWN;
    m.run(3);
    assert_eq!(m.game.operators[0].node, 3);
}

#[test]
fn being_seen_raises_the_alarm_and_locks_doors_for_ten_seconds() {
    let mut m = Match::new(2, 1);
    m.put(1, SPOT);
    m.look(0, 0, SPOT);
    m.run(5);
    assert!(!m.game.world.alert);
    m.run(20);
    assert!(m.game.world.alert);
    assert_eq!(m.cues(cue::ALARM).count(), 1);
    m.run(2);
    assert!((0..HATCH).all(|i| m.game.world.door(i) == door::LOCKED));
    assert_eq!(
        m.game.world.lasers.count_ones() as usize,
        level::LASERS.len()
    );
    // locked for a drone, open for a rover
    m.put(1, Vec3::new(4.5, 1.2, 7.0));
    m.run(2);
    assert_eq!(m.game.world.door(2), door::LOCKED);
    m.game.rovers[0].pos = Vec3::new(0.0, 0.34, -13.0);
    m.look(0, TURRETS, Vec3::ZERO);
    m.run(2);
    assert_eq!(m.game.world.door(6), door::OPEN);
    // hidden in a vent
    m.put(1, level::spawn(0).pos);
    m.run(10 * TICK_HZ);
    assert_eq!(m.game.world.door(0), door::CLOSED);
    assert!(m.game.world.alert);
    m.run(11 * TICK_HZ);
    assert!(!m.game.world.alert);
    assert_eq!(m.cues(cue::ALARM_OVER).count(), 1);
}

#[test]
fn cloaked_drones_are_not_seen() {
    let mut m = Match::new(2, 1);
    m.put(1, SPOT);
    m.look(0, 0, SPOT);
    m.inputs[1].buttons = button::SPECIAL;
    m.run(100);
    assert!(!m.game.world.alert);
    assert_eq!(m.game.drones[1].recharge, RECHARGE);
}

#[test]
fn light_barriers_raise_the_alarm() {
    let mut m = Match::new(2, 1);
    let beam = level::LASERS[0].center();
    m.put(1, beam);
    m.look(0, 5, Vec3::new(19.4, 0.0, 5.0));
    m.run(6 * TICK_HZ);
    assert!(m.game.world.alert);
}

#[test]
fn doors_open_for_who_comes_near_and_close_again() {
    let mut m = Match::new(2, 1);
    m.look(0, 5, Vec3::new(19.4, 0.0, 5.0));
    m.put(1, Vec3::new(4.8, 1.2, 7.0));
    m.run(1);
    assert_eq!(m.game.world.door(2), door::OPEN);
    // from the vent above it
    m.put(1, Vec3::new(7.0, 3.2, 7.0));
    m.run(1);
    assert_eq!(m.game.world.door(2), door::CLOSED);
}

#[test]
fn eight_seconds_decrypt_a_terminal_and_three_open_the_roof() {
    let mut m = Match::new(3, 1);
    // two do not go faster than one
    for (k, i) in [1, 2, 4].into_iter().enumerate() {
        m.game.alarm = 0;
        for seat in 1..3 {
            let x = if seat == 1 { 0.7 } else { -0.7 };
            m.put(seat, level::TERMINALS[i] + Vec3::new(-0.2, 0.5, x));
        }
        m.look(0, 4, Vec3::new(-19.4, 0.0, 10.0));
        m.run(8 * TICK_HZ - 4);
        assert!(m.game.world.terminals[i] < HACKED);
        m.run(6);
        assert_eq!(m.game.world.terminals[i], HACKED);
        assert_eq!(m.game.world.decrypted() as usize, k + 1);
        assert_eq!(m.cues(cue::HACK_START).count(), k + 1);
        assert_eq!(m.cues(cue::HACKED).count(), k + 1);
        assert_eq!(m.game.world.door(HATCH) == door::OPEN, k == 2);
    }
    assert_eq!(m.cues(cue::PING).count(), 21);
    // out through the roof: one of two is enough
    m.put(1, Vec3::new(0.0, 7.0, -7.6));
    m.inputs[1].buttons = button::UP;
    m.run(40);
    assert_eq!(m.game.escaped, 0b10);
    assert_eq!(m.cues(cue::ESCAPE).count(), 1);
    assert_eq!(m.game.phase, Phase::Results);
    assert_eq!(m.game.winner, Role::Drone);
}

#[test]
fn a_fast_drone_breaks_glass_and_a_crash_hurts() {
    let mut m = Match::new(2, 1);
    m.look(0, 5, Vec3::new(19.4, 0.0, 5.0));
    m.put(1, Vec3::new(-2.0, 5.5, 3.6));
    m.inputs[1].x = -127;
    m.run(65);
    assert!(m.game.drones[1].pos.x < -7.5, "{}", m.game.drones[1].pos);
    assert_eq!(m.game.drones[1].health, 92);
    assert_eq!(m.cues(cue::GLASS).count(), 1);
    m.run(90);
    assert!(m.game.drones[1].health < 92, "it hits the far wall");
    assert!(m.cues(cue::BUMP).count() > 0);
}

#[test]
fn coming_back_revives_only_once() {
    let mut m = Match::new(4, 1);
    for alive in [true, false] {
        m.game.hurt(2, 100);
        m.run(1);
        m.game.leave(2);
        m.game.join(&m.level, 2);
        assert_eq!(m.game.drones[2].alive, alive);
        assert_eq!(m.game.roles[2], Role::Drone);
        m.run(1);
    }
}

#[test]
fn snapshots_are_small() {
    let m = Match::new(6, 0);
    let mut buf = [0; 1200];
    let size = |base, buf: &mut [u8]| {
        let mut w = Writer::new(buf);
        m.game.write(base, &mut w);
        w.finish().unwrap()
    };
    let full = size(None, &mut buf);
    let world = full - size(Some(&m.game), &mut buf);
    assert!(full < 700 && world < 24, "{full} bytes, the world {world}");
}

#[test]
fn a_player_hears_what_the_server_did_to_them() {
    let mut m = Match::new(2, 1);
    let old = m.game;
    m.game.hurt(1, 34);
    m.game.drones[1].stunned = 90;
    let mut cues = Cues::default();
    Heist::cues(&old, &m.game, Who::Own(1), &mut cues);
    assert!(cues.as_slice().is_empty());
    Heist::cues(&old, &m.game, Who::Others(1), &mut cues);
    let kinds = [0, 1].map(|i| cues.as_slice()[i].kind);
    assert_eq!(kinds, [cue::HIT, cue::STUN]);
}

#[test]
fn a_new_guard_never_shares_a_node() {
    let mut m = Match::new(6, 0);
    let mut guards = (0..SEATS).filter(|s| m.game.roles[*s] == Role::Security);
    let (low, high) = (guards.next().unwrap(), guards.next().unwrap());
    m.game.leave(low);
    m.game.operators[high].node = 0;
    m.game.join(&m.level, low);
    assert_eq!(m.game.roles[low], Role::Security);
    assert_ne!(m.game.operators[low].node, 0);
}

#[test]
fn leaving_neither_repairs_nor_helps_to_win() {
    let mut m = Match::new(6, 1);
    let drone = (0..SEATS).find(|s| m.game.flies(*s)).unwrap();
    m.game.hurt(drone, 34);
    m.game.leave(drone);
    m.game.join(&m.level, drone);
    assert_eq!(m.game.drones[drone].health, 66);
    assert_eq!(m.game.needed, 2);
    m.game.hurt(drone, 100);
    m.game.leave(drone);
    m.run(1);
    assert_eq!(m.game.needed, 2);
}

#[test]
fn an_emp_recharges_for_all_nodes_and_is_told_even_at_arms_length() {
    let mut m = Match::new(2, 1);
    m.put(1, level::TURRETS[0].pos - Vec3::Z);
    m.look(0, 0, m.game.drones[1].pos);
    m.inputs[0].buttons |= button::SPECIAL;
    for tick in 0..8 {
        m.inputs[0].buttons = button::SPECIAL | (tick + 1) << button::NODE_SHIFT;
        m.run(1);
    }
    assert_eq!(m.cues(cue::EMP).count(), 1);
    assert_eq!(m.cues(cue::EMP_BURST).count(), 1);
}

#[test]
fn a_snapshot_with_glass_that_does_not_exist_is_refused() {
    let mut m = Match::new(2, 1);
    m.game.world.panes = 1 << level::PANE_COUNT;
    let mut buf = [0; 1200];
    let mut w = Writer::new(&mut buf);
    m.game.write(None, &mut w);
    let n = w.finish().unwrap();
    assert!(Heist::read(None, &mut Reader(&buf[..n])).is_none());
}

/// Guard in seat 0 drives rover 0 east along the corridor at rover 1, which nobody drives and
/// which stands at `at`, turned `yaw` degrees. Returns both, after every tick it was checked that
/// rover 1 stayed where it stood.
fn ram(at: Vec3, yaw: f32) -> Match {
    let mut m = Match::new(2, 1);
    let place = |pos: Vec3, yaw: f32| {
        let mut r = rover::Rover::at(level::ROVERS[0]);
        (r.pos, r.rot) = (pos, netplay::glam::Quat::from_rotation_y(yaw.to_radians()));
        r
    };
    m.game.rovers[0] = place(Vec3::new(at.x - 4.0, 0.34, at.z), 270.0);
    m.game.rovers[1] = place(at, yaw);
    m.inputs[0].buttons = (TURRETS as u16 + 1) << button::NODE_SHIFT;
    m.run(60);
    let parked = m.game.rovers[1].pos;
    m.inputs[0].y = 127;
    let mut last = m.game.rovers[0].pos;
    for tick in 0..180 {
        let mut foreseen = m.game;
        foreseen.predict(&m.level, 0, m.inputs[0], 0);
        m.run(1);
        let [a, b] = m.game.rovers;
        // the client of its driver gets the same, bit for bit
        assert_eq!(foreseen.rovers[0], a, "tick {tick}");
        assert!(
            b.pos.distance(parked) < 0.005,
            "tick {tick}: pushed {}",
            b.pos - parked
        );
        // no jitter once they touch
        if tick > 120 {
            assert!(
                a.pos.distance(last) < 0.003,
                "tick {tick}: {}",
                a.pos - last
            );
        }
        last = a.pos;
    }
    m
}

#[test]
fn a_rover_stops_at_one_that_stands_head_on_and_side_on() {
    // nose to nose, and the nose against a flank
    for (yaw, far) in [(90.0, 0.87), (0.0, 0.785)] {
        let m = ram(Vec3::new(-8.0, 0.34, -13.3), yaw);
        let [a, b] = m.game.rovers;
        let gap = a.pos.distance(b.pos) - far;
        assert!((-0.02..0.04).contains(&gap), "{yaw}: gap {gap}");
    }
}

#[test]
fn two_rovers_driven_into_each_other_stop_without_overlap() {
    let mut m = Match::new(6, 0);
    let guards: Vec<usize> = (0..SEATS)
        .filter(|s| m.game.roles[*s] == Role::Security)
        .collect();
    for (i, &seat) in guards.iter().enumerate() {
        m.inputs[seat].buttons = ((TURRETS + i) as u16 + 1) << button::NODE_SHIFT;
        let mut r = rover::Rover::at(level::ROVERS[0]);
        let east = if i == 0 { 1.0 } else { -1.0 };
        r.pos = Vec3::new(-8.0 - 4.0 * east, 0.34, -13.3);
        r.rot = netplay::glam::Quat::from_rotation_y(-east * core::f32::consts::FRAC_PI_2);
        m.game.rovers[i] = r;
    }
    m.run(30);
    guards.iter().for_each(|&s| m.inputs[s].y = 127);
    let mut last = m.game.rovers;
    for tick in 0..180 {
        m.run(1);
        let [a, b] = m.game.rovers;
        assert!(
            a.pos.distance(b.pos) > 0.85,
            "tick {tick}: {}",
            a.pos - b.pos
        );
        assert!(a.pos.x < b.pos.x, "tick {tick}: through each other");
        if tick > 120 {
            let moved = a.pos.distance(last[0].pos).max(b.pos.distance(last[1].pos));
            assert!(moved < 0.003, "tick {tick}: {moved}");
        }
        last = m.game.rovers;
    }
}

#[test]
fn a_rover_at_a_wall_is_not_pushed_into_it() {
    // the corridor's north wall, found by driving into it
    let level = Heist::level();
    let mut r = rover::Rover::at(level::ROVERS[0]);
    (r.pos, r.rot) = (Vec3::new(-8.0, 0.34, -13.3), netplay::glam::Quat::IDENTITY);
    for _ in 0..120 {
        r.step(&level, &World::default(), None, 0.0, 1.0, netplay::DT);
    }
    // standing across the way, its flank 0.1 m clear of nothing but the wall
    let m = ram(r.pos, 90.0);
    let [a, b] = m.game.rovers;
    assert!(a.pos.x < b.pos.x);
}

/// `options` 3: a drone alone in a round, for the lesson.
#[test]
fn the_lesson_is_a_round_alone_that_one_terminal_and_the_vent_belong_to() {
    let level = Heist::level();
    let mut game = Heist::new(1, 3);
    game.join(&level, 0);
    let mut m = Match {
        level,
        game,
        tick: 0,
        inputs: Default::default(),
        cues: Cues::default(),
    };
    m.run(1);
    assert_eq!(m.game.phase, Phase::Playing);
    assert_eq!(m.game.world.decrypted(), NEEDED - 1);
    assert_ne!(m.game.world.door(HATCH), door::OPEN);
    // A free start in the atrium, and room ahead.
    let start = m.game.drones[0].pos;
    assert_eq!(level::room_at(start), Some(0));
    m.inputs[0].y = 127;
    m.run(60);
    assert!((m.game.drones[0].pos - start).length() > 4.0);
    assert_eq!(m.cues(cue::BUMP).count(), 0);
    m.inputs[0].y = 0;
    // It does not end by itself.
    m.run(ROUND_TICKS + 10);
    assert_eq!(m.game.phase, Phase::Playing);
    // A wreck starts again.
    m.game.drones[0].alive = false;
    m.run(1);
    assert!(m.game.flies(0));
    assert_eq!(m.game.drones[0].pos, start);
    // The third terminal opens the vent, and out it is.
    m.put(0, level::TERMINALS[0] + Vec3::Z);
    m.run(8 * TICK_HZ + 60);
    assert_eq!(m.game.world.decrypted(), NEEDED);
    assert_eq!(m.game.world.door(HATCH), door::OPEN);
    m.put(0, Vec3::new(0.0, 7.5, -7.6));
    m.inputs[0].buttons = button::UP;
    m.run(120);
    assert_eq!(m.game.escaped, 1);
    assert_eq!(m.game.phase, Phase::Playing);
}
