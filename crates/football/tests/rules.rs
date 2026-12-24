//! Each rule in a constructed scene, and matches that must end.

use football::body::{Act, Make};
use football::pitch::{CIRCLE, HALF_LENGTH, HALF_WIDTH, SPOT};
use football::referee::{self, Why, sign};
use football::rules::Phase;
use football::team::Setup;
use football::{World, count, cue, touch};
use netplay::glam::Vec3;
use netplay::{Game, Input, MAX_SEATS, Turn};

struct Scene {
    setup: Setup,
    w: World,
    tick: u32,
    heard: Vec<(u32, u32)>,
}
impl Scene {
    fn new(seed: u32, options: u32) -> Self {
        let setup = World::level();
        let mut w = World::new(seed, options);
        w.join(&setup, 0);
        Self {
            setup,
            w,
            tick: 0,
            heard: Vec::new(),
        }
    }
    fn step_with(&mut self, input: Input) {
        self.tick += 1;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input;
        self.w.step(&self.setup, &Turn::new(self.tick, &inputs));
        let heard = &self.w.heard[..usize::from(self.w.hears)];
        self.heard.extend(heard.iter().map(|c| (c.kind, c.seat)));
    }
    fn step(&mut self) {
        self.step_with(Input::default());
    }
    /// Until something holds; how many ticks it took.
    fn until(&mut self, most: u32, what: impl Fn(&World) -> bool) -> u32 {
        for n in 1..=most {
            self.step();
            if what(&self.w) {
                return n;
            }
        }
        panic!(
            "never: {:?} since {} half {}",
            self.w.phase, self.w.since, self.w.half
        );
    }
    fn heard(&self, kind: u32) -> bool {
        self.heard.iter().any(|(k, _)| *k == kind)
    }
    /// Said by a call between two ticks.
    fn heard_now(&self, kind: u32) -> bool {
        self.w.heard[..usize::from(self.w.hears)]
            .iter()
            .any(|c| c.kind == kind)
    }
    fn restart(&mut self, phase: Phase, team: usize, at: Vec3) {
        self.w.restart(&self.setup, phase, team, at);
    }
}

fn flat_far(a: Vec3, b: Vec3) -> f32 {
    (a - b).with_y(0.0).length()
}

/// Nobody of the other team within ten yards.
fn assert_room(w: &World) {
    let other = 1 - usize::from(w.taking);
    for i in other * 11..other * 11 + 11 {
        let p = &w.players[i];
        assert!(
            p.gone || flat_far(p.pos, w.spot) > CIRCLE - 0.15,
            "{i} is {} m from the ball at {:?}",
            flat_far(p.pos, w.spot),
            w.spot
        );
    }
}

#[test]
fn a_kick_off_waits_for_the_halves_and_the_circle() {
    let mut s = Scene::new(1, 6);
    s.until(700, |w| w.phase == Phase::Play);
    assert_room(&s.w);
    for i in 0..22 {
        let p = &s.w.players[i];
        assert!(
            p.pos.x * s.w.attacks(i / 11) < 0.8,
            "{i} in the other half: {}",
            p.pos
        );
    }
}

#[test]
fn a_corner_is_set_up_and_crossed_after_a_run_up() {
    let mut s = Scene::new(2, 6);
    s.until(700, |w| w.phase == Phase::Play);
    let at = Vec3::new(HALF_LENGTH - 0.3, 0.0, HALF_WIDTH - 0.3);
    s.restart(Phase::Corner, 0, at);
    let taker = s.w.taker();
    let n = s.until(700, |w| w.phase == Phase::Play);
    assert!((180..=620).contains(&n), "{n}");
    assert_room(&s.w);
    let in_box = |team: usize| {
        (team * 11..team * 11 + 11)
            .filter(|&i| football::pitch::in_box(s.w.players[i].pos.x, s.w.players[i].pos.z, 1.0))
            .count()
    };
    assert!(
        in_box(0) >= 4 && in_box(1) >= 5,
        "{} {}",
        in_box(0),
        in_box(1)
    );
    s.until(40, |w| w.ball.vel.length() > 5.0);
    assert_eq!(usize::from(s.w.last), taker);
}

#[test]
fn a_free_kick_has_a_wall() {
    let mut s = Scene::new(3, 6);
    s.until(700, |w| w.phase == Phase::Play);
    let at = Vec3::new(HALF_LENGTH - 22.0, 0.0, 4.0);
    s.restart(Phase::FreeKick, 0, at);
    s.until(700, |w| w.phase == Phase::Play);
    assert_room(&s.w);
    let wall = (11..22)
        .filter(|&i| (flat_far(s.w.players[i].pos, at) - 9.3).abs() < 0.8)
        .count();
    assert!(wall >= 3, "{wall}");
}

#[test]
fn at_a_penalty_all_others_wait_outside() {
    let mut s = Scene::new(4, 6);
    s.until(700, |w| w.phase == Phase::Play);
    let at = Vec3::new(HALF_LENGTH - SPOT, 0.0, 0.0);
    s.restart(Phase::Penalty, 0, at);
    let taker = s.w.taker();
    s.until(700, |w| w.phase == Phase::Play);
    let keeper = s.w.keeper(1);
    for i in (0..22).filter(|&i| i != taker && i != keeper) {
        let p = s.w.players[i].pos;
        assert!(
            flat_far(p, at) > CIRCLE - 0.15 && !football::pitch::in_box(p.x, p.z, 1.0),
            "{i} at {p}"
        );
    }
    assert!((s.w.players[keeper].pos.x - HALF_LENGTH).abs() < 1.2);
}

#[test]
fn a_person_takes_a_free_kick_by_hand() {
    let mut s = Scene::new(5, 6 | 1 << 8);
    s.until(900, |w| w.phase == Phase::Play);
    s.restart(Phase::FreeKick, 0, Vec3::new(10.0, 0.0, 0.0));
    let stick = Input {
        x: 127,
        ..Input::default()
    };
    // Waits for them.
    for _ in 0..560 {
        s.step_with(stick);
    }
    assert_eq!(s.w.phase, Phase::FreeKick);
    assert_eq!(usize::from(s.w.pads[0].leads), s.w.taker());
    for _ in 0..20 {
        s.step_with(Input {
            buttons: football::pad::button::PASS,
            ..stick
        });
    }
    let n = (1..200)
        .find(|_| {
            s.step_with(stick);
            s.w.phase == Phase::Play
        })
        .expect("never taken");
    assert!(n < 120, "{n}");
}

#[test]
fn a_goal_is_celebrated_and_the_others_kick_off() {
    let mut s = Scene::new(6, 6);
    s.until(700, |w| w.phase == Phase::Play);
    s.w.last = 9;
    s.w.ball.pos = Vec3::new(HALF_LENGTH - 0.05, 1.0, 0.0);
    s.w.ball.vel = Vec3::new(20.0, 0.0, 0.0);
    for p in &mut s.w.players {
        p.rest = 60;
    }
    s.until(5, |w| w.phase == Phase::Goal);
    assert_eq!(s.w.score, [1, 0]);
    assert_eq!(s.w.players[9].act, Act::Celebrate);
    assert!(s.w.players[9].variant <= 5);
    let n = s.until(2000, |w| w.phase == Phase::KickOff);
    assert!(n >= 360, "{n}");
    s.until(900, |w| w.phase == Phase::Play);
    assert_eq!(s.w.taking, 1);
}

#[test]
fn go_on_cuts_the_waiting_short() {
    let mut s = Scene::new(7, 6);
    s.until(700, |w| w.phase == Phase::Play);
    s.restart(Phase::Corner, 0, Vec3::new(52.2, 0.0, 33.7));
    s.step();
    s.w.command(4, 0, 0);
    let n = s.until(100, |w| w.phase == Phase::Play);
    assert!(n < 60, "{n}");
}

#[test]
fn the_half_has_added_time_and_the_second_one_changed_ends() {
    let mut s = Scene::new(8, 1);
    s.until(700, |w| w.phase == Phase::Play);
    assert_eq!(s.w.attacks(0), 1.0);
    s.until(20_000, |w| w.phase == Phase::HalfTime);
    assert!((1..=6).contains(&s.w.referee.added));
    assert!(s.w.clock >= s.w.half_ticks + u32::from(s.w.referee.added) * s.w.half_ticks / 45);
    assert!(s.heard(cue::WHISTLE));
    s.until(700, |w| w.phase == Phase::KickOff);
    assert_eq!((s.w.half, s.w.attacks(0), s.w.taking), (1, -1.0, 1));
}

#[test]
fn level_after_two_halves_means_extra_time_of_a_third() {
    let mut s = Scene::new(9, 1 | 1 << 12);
    s.w.half = 1;
    s.w.phase = Phase::Play;
    s.w.clock = s.w.half_ticks * 2;
    s.w.ball.pos = Vec3::new(0.0, 0.11, 0.0);
    s.step();
    assert_eq!(s.w.phase, Phase::HalfTime);
    s.until(700, |w| w.phase == Phase::KickOff);
    assert_eq!((s.w.half, s.w.half_ticks), (2, 1200));
}

#[test]
fn nobody_jumps_and_free_kicks_have_room() {
    for seed in 1..=4 {
        let mut s = Scene::new(seed, 2);
        while s.w.phase != Phase::FullTime {
            let before = s.w.clone();
            s.step();
            assert!(s.tick < 100_000);
            if before.phase == Phase::FreeKick && s.w.phase == Phase::Play {
                assert_room(&before);
            }
            // Only those are put somewhere who were waited for long enough, or stand up for a new half.
            if before.since >= 470 || before.phase == Phase::HalfTime {
                continue;
            }
            for i in 0..22 {
                let (p, q) = (&before.players[i], &s.w.players[i]);
                assert!(
                    p.gone || q.gone || flat_far(p.pos, q.pos) < 0.75,
                    "seed {seed}: {i} jumps {} m in {:?}",
                    flat_far(p.pos, q.pos),
                    s.w.phase
                );
            }
        }
    }
}

impl Scene {
    /// Only these are on the pitch, at these places, standing; the ball is in play.
    fn only(seed: u32, on: &[(usize, f32, f32)]) -> Self {
        let mut s = Self::new(seed, 6);
        s.w.phase = Phase::Play;
        for (i, p) in s.w.players.iter_mut().enumerate() {
            p.gone = true;
            p.pos = Vec3::new(i as f32 - 11.0, 0.0, -40.0);
        }
        for &(i, x, z) in on {
            let p = &mut s.w.players[i];
            (p.gone, p.pos, p.yaw) = (false, Vec3::new(x, 0.0, z), 0.0);
        }
        s
    }
    fn ball(&mut self, x: f32, z: f32) {
        self.w.ball = football::ball::Ball::at(Vec3::new(x, 0.11, z));
    }
    fn make(&mut self, who: usize, make: Make) {
        let p = &mut self.w.players[who];
        p.yaw = match make {
            Make::Pass { to, .. } => football::maths::yaw_of(to - p.pos),
            _ => p.yaw,
        };
        let skills = &self.setup.teams[who / 11].squad[usize::from(p.shirt)];
        touch::begin(p, make, &self.w.ball, skills, &mut self.w.dice);
        assert!(p.act != Act::Move, "{who} could not");
    }
    fn pass(&mut self, who: usize, to: Vec3) {
        self.make(who, Make::Pass { to, lofted: false });
    }
    fn foul(&mut self, culprit: usize, victim: usize, badness: f32) {
        referee::foul(&mut self.w, &self.setup, culprit, victim, badness);
    }
}

/// A pass from x = 10 to a mate at `x`, the last defender but the keeper at x = 30.
fn through(seed: u32, x: f32) -> Scene {
    let mut s = Scene::only(
        seed,
        &[
            (9, 9.3, 0.0),
            (10, x, 0.0),
            (11, 50.0, 0.0),
            (12, 30.0, 30.0),
        ],
    );
    s.ball(10.0, 0.0);
    s.pass(9, Vec3::new(x, 0.0, 0.0));
    s.until(400, |w| w.phase != Phase::Play || w.owner == Some(10));
    s
}

#[test]
fn a_mate_beyond_the_last_line_is_offside() {
    let s = through(1, 34.0);
    assert_eq!(
        (s.w.phase, s.w.taking, s.w.referee.why),
        (Phase::FreeKick, 1, Why::Offside)
    );
    assert!(s.heard(cue::OFFSIDE));
    assert_eq!(s.w.counts[0][count::OFFSIDES], 1);
    assert!(s.w.referee.indirect);
    let flags = |a: &football::body::Player| a.act == Act::Signal && a.variant == sign::FLAG_UP;
    assert!(s.w.officials[1..].iter().any(flags));
}

#[test]
fn level_is_onside_and_so_is_a_throw() {
    assert_eq!(through(1, 30.1).w.counts[0][count::OFFSIDES], 0);
    let mut s = Scene::only(
        2,
        &[
            (9, 9.3, 0.0),
            (10, 34.0, 0.0),
            (11, 50.0, 0.0),
            (12, 30.0, 30.0),
        ],
    );
    s.ball(10.0, 0.0);
    s.w.referee.clean = true;
    s.pass(9, Vec3::new(34.0, 0.0, 0.0));
    s.until(400, |w| w.owner == Some(10) || w.last == 10);
    assert_eq!(s.w.phase, Phase::Play);
}

#[test]
fn whoever_challenges_from_an_offside_place_is_judged() {
    let mut s = Scene::only(3, &[(10, 34.0, 0.0), (11, 50.0, 0.0)]);
    s.ball(34.6, 0.0);
    s.w.referee.offside = 1 << 10;
    s.w.players[10].rest = 60;
    s.until(3, |w| w.phase == Phase::FreeKick);
}

#[test]
fn the_offside_line_is_the_second_last_one() {
    let s = Scene::only(1, &[(11, 50.0, 0.0), (12, 30.0, 0.0), (13, 20.0, 0.0)]);
    assert_eq!(s.w.offside_line(0), 30.0);
    assert_eq!(s.w.offside_line(1), 0.0);
}

#[test]
fn two_yellows_are_a_red_and_who_is_sent_off_walks() {
    let mut s = Scene::only(4, &[(0, -50.0, 0.0), (11, 50.0, 0.0), (9, 0.0, 0.0)]);
    for (i, player) in s.w.players[12..20].iter_mut().enumerate() {
        player.gone = false;
        player.pos = Vec3::new(5.0, 0.0, i as f32 - 4.0);
    }
    s.ball(0.3, 0.0);
    s.foul(12, 9, 0.7);
    assert_eq!((s.w.phase, s.w.taking), (Phase::FreeKick, 0));
    assert_eq!(s.w.players[12].booked, 1);
    assert!(s.heard_now(cue::CARD));
    assert_eq!(s.w.counts[1][count::YELLOWS], 1);
    s.until(800, |w| w.phase == Phase::Play);
    s.foul(12, 9, 0.7);
    assert_eq!(s.w.counts[1][count::REDS], 1);
    assert!(s.w.players[12].leaves && !s.w.players[12].gone);
    s.until(900, |w| w.players[12].gone);
}

#[test]
fn nobody_plays_with_fewer_than_seven() {
    let mut s = Scene::only(5, &[(9, 0.0, 0.0)]);
    for player in &mut s.w.players[11..18] {
        player.gone = false;
    }
    s.foul(12, 9, 1.2);
    assert_eq!(s.w.counts[1][count::REDS], 0);
    assert!(!s.w.players[12].leaves);
}

#[test]
fn a_foul_in_the_box_is_a_penalty_and_the_last_man_outside_it_goes() {
    let mut s = Scene::only(6, &[(9, 42.0, 3.0), (12, 41.4, 3.0), (11, 50.0, 0.0)]);
    s.ball(42.4, 3.0);
    s.w.owner = Some(9);
    s.foul(12, 9, 0.3);
    assert_eq!((s.w.phase, s.w.taking), (Phase::Penalty, 0));
    let mut s = Scene::only(6, &[(9, 27.0, 3.0), (11, 50.0, 0.0)]);
    for (i, player) in s.w.players[12..20].iter_mut().enumerate() {
        player.gone = false;
        player.pos = Vec3::new(0.0, 0.0, i as f32 + 12.0);
    }
    s.ball(27.4, 3.0);
    s.w.owner = Some(9);
    s.foul(12, 9, 0.3);
    assert_eq!(s.w.phase, Phase::FreeKick);
    assert_eq!(s.w.counts[1][count::REDS], 1);
}

#[test]
fn the_referee_lets_them_play_on_and_comes_back_if_it_is_lost() {
    let at = [
        (9, 0.0, 0.0),
        (10, 8.0, 0.0),
        (11, 50.0, 0.0),
        (12, -0.7, 0.0),
        (13, 20.0, 30.0),
    ];
    for lost in [false, true] {
        let mut s = Scene::only(7, &at);
        s.ball(8.5, 0.0);
        s.w.owner = Some(10);
        s.w.last = 10;
        s.foul(12, 9, 0.7);
        assert_eq!(s.w.phase, Phase::Play);
        assert!(s.heard_now(cue::ADVANTAGE));
        if lost {
            let at = s.w.players[13].pos;
            s.ball(at.x, at.z);
            s.w.owner = Some(13);
            s.step();
            assert_eq!((s.w.phase, s.w.taking), (Phase::FreeKick, 0));
        } else {
            for _ in 0..100 {
                s.w.owner = Some(10);
                s.step();
            }
            assert_eq!(s.w.phase, Phase::Play);
            assert_eq!(s.w.referee.advantage, None);
            s.restart(Phase::ThrowIn, 0, Vec3::new(0.0, 0.0, HALF_WIDTH));
        }
        assert_eq!(s.w.players[12].booked, 1);
    }
}

#[test]
fn a_tackle_from_behind_is_often_a_foul() {
    let (mut fouls, mut clean) = (0, 0);
    for seed in 1..=60 {
        // Both look along +x, the tackler behind the one with the ball.
        let mut s = Scene::only(seed, &[(9, 0.0, 0.0), (12, -0.75, 0.0), (11, 50.0, 0.0)]);
        for i in [9, 12] {
            s.w.players[i].yaw = football::maths::yaw_of(Vec3::X);
        }
        s.ball(0.9, 0.0);
        s.w.owner = Some(9);
        s.w.referee.had[9] = 1;
        s.make(12, Make::Slide);
        for _ in 0..30 {
            s.step();
        }
        if s.w.counts[1][count::FOULS] > 0 {
            fouls += 1;
        } else {
            clean += 1;
        }
    }
    assert!(fouls > 10 && clean > 5, "{fouls} {clean}");
}

#[test]
fn a_keeper_may_not_pick_up_a_back_pass() {
    let mut s = Scene::only(8, &[(0, -45.0, 0.0), (2, -35.0, 0.0), (11, 50.0, 0.0)]);
    s.ball(-35.7, 0.0);
    s.pass(2, Vec3::new(-45.0, 0.0, 0.0));
    s.until(30, |w| w.last == 2 && w.ball.vel.x < -5.0);
    assert!(!s.w.hands_allowed(0) && s.w.hands_allowed(11));
    s.w.ball = football::ball::Ball::at(s.w.players[0].pos + Vec3::Y);
    s.w.players[0].begin(Act::Catch, football::body::Meet::default());
    s.until(3, |w| w.phase == Phase::FreeKick);
    assert_eq!((s.w.taking, s.w.referee.why), (1, Why::BackPass));
    // Far enough from the line for a wall.
    assert!(HALF_LENGTH + s.w.spot.x > CIRCLE);
}

#[test]
fn a_keeper_lets_go_after_six_seconds() {
    let mut s = Scene::only(9, &[(0, -45.0, 0.0), (2, -35.0, 9.0)]);
    s.w.players[0].begin(Act::Hold, football::body::Meet::default());
    s.w.players[0].since = 361;
    s.step();
    assert_eq!(s.w.players[0].act, Act::Throw);
}

#[test]
fn passes_that_arrive_and_shots_on_target_are_counted() {
    let mut s = Scene::only(
        10,
        &[
            (9, -0.7, 0.0),
            (10, 12.0, 0.0),
            (11, 50.0, 0.0),
            (12, 30.0, 30.0),
        ],
    );
    s.ball(0.0, 0.0);
    s.pass(9, Vec3::new(12.0, 0.0, 0.0));
    s.until(400, |w| w.owner == Some(10));
    for _ in 0..90 {
        s.step();
    }
    let c = s.w.counts[0];
    assert_eq!((c[count::PASSES], c[count::COMPLETED]), (1, 1));
    let mut s = Scene::only(10, &[(9, 39.3, 0.0), (11, 51.5, 0.0)]);
    s.ball(40.0, 0.0);
    s.make(
        9,
        Make::Shoot {
            at: Vec3::new(HALF_LENGTH, 0.8, 0.5),
            power: 0.3,
            curl: 0.0,
        },
    );
    s.until(200, |w| w.counts[0][count::ON_TARGET] == 1);
    assert_eq!(s.w.counts[0][count::SHOTS], 1);
}

#[test]
fn the_officials_keep_up() {
    let mut s = Scene::only(11, &[(11, 50.0, 0.0), (12, 30.0, 20.0)]);
    for _ in 0..600 {
        s.ball(0.0, 0.0);
        s.step();
    }
    // Level with the line of the half that is his.
    let a = s.w.officials[1].pos;
    let line = s.w.offside_line(0);
    assert!(
        (a.x - line).abs() < 1.5 && (a.z + HALF_WIDTH + 0.6).abs() < 0.3,
        "{a} {line}"
    );
    let far = flat_far(s.w.officials[0].pos, s.w.ball.pos);
    assert!((11.0..19.0).contains(&far), "{far}");
}

#[test]
fn a_change_happens_at_the_next_dead_ball_and_nobody_comes_back() {
    let mut s = Scene::new(12, 6 | 1 << 8);
    s.until(700, |w| w.phase == Phase::Play);
    s.w.command(2, 5, 14);
    s.w.command(2, 6, 14);
    s.step();
    assert!(!s.w.players[5].leaves);
    let line = Vec3::new(20.0, 0.0, HALF_WIDTH);
    s.restart(Phase::ThrowIn, 0, line);
    assert!(s.w.players[5].leaves && !s.w.players[6].leaves);
    let n = s.until(900, |w| w.players[5].shirt == 14);
    assert!(n <= 620 && s.heard(cue::SUBSTITUTE), "{n}");
    assert!(s.w.players[5].breath > 0.99 && !s.w.players[5].leaves);
    s.until(700, |w| w.phase == Phase::Play);
    s.w.command(2, 5, 5);
    s.restart(Phase::ThrowIn, 0, line);
    assert!(!s.w.players[5].leaves);
    // Five a match.
    for (place, shirt) in (1..8).zip([12, 13, 15, 16, 17, 11, 11]) {
        s.w.command(2, place, shirt);
    }
    s.restart(Phase::ThrowIn, 0, line);
    assert_eq!((0..11).filter(|&i| s.w.players[i].leaves).count(), 4);
}

#[test]
fn the_computer_brings_fresh_legs_late_in_the_game() {
    let mut s = Scene::new(13, 6);
    s.until(700, |w| w.phase == Phase::Play);
    s.w.half = 1;
    s.w.clock = s.w.half_ticks / 2;
    for p in &mut s.w.players {
        p.breath = 0.8;
    }
    s.w.players[9].breath = 0.3;
    s.restart(Phase::ThrowIn, 0, Vec3::new(20.0, 0.0, HALF_WIDTH));
    assert!(s.w.players[9].leaves);
    s.until(700, |w| !w.players[9].leaves);
    assert!((16..18).contains(&s.w.players[9].shirt));
}

#[test]
fn a_plan_can_be_changed_during_the_match() {
    let mut s = Scene::new(14, 6);
    s.w.command(3, 1 | 4 << 8, 900);
    s.w.command(3, 0, 3000);
    s.w.command(3, 7, 500);
    assert_eq!((s.w.plans[1][4], s.w.plans[0][0]), (0.9, 3.0));
}

#[test]
fn a_shootout_alone_ends_with_a_winner() {
    for seed in 1..=5 {
        let mut s = Scene::new(seed, 1 | 3 << 12);
        assert_eq!(s.w.phase, Phase::Shootout);
        s.until(40_000, |w| w.phase == Phase::FullTime);
        let r = s.w.referee;
        assert!(s.w.winner().is_some(), "{r:?}");
        assert!(r.kicks[0] >= 3 && r.kicks[0].abs_diff(r.kicks[1]) <= 1);
        assert_eq!(s.w.counts[0][count::SHOTS], 0);
    }
}

#[test]
fn a_person_shoots_in_a_shootout() {
    let mut s = Scene::new(1, 1 | 1 << 8 | 3 << 12);
    let held = Input {
        buttons: football::pad::button::SHOOT,
        ..Input::default()
    };
    for _ in 0..200 {
        s.step_with(Input {
            x: 1,
            ..Input::default()
        });
    }
    assert_eq!(s.w.referee.kicks, [0, 0]);
    for _ in 0..25 {
        s.step_with(held);
    }
    for _ in 0..200 {
        s.step_with(Input {
            x: 1,
            ..Input::default()
        });
    }
    assert_eq!(s.w.referee.kicks, [1, 0]);
}

#[test]
fn every_drill_is_ten_tries_and_some_succeed() {
    for drill in 1..=6 {
        let (mut won, mut tries) = (0, 0);
        for seed in 1..=4 {
            let mut s = Scene::new(seed, 1 | drill << 14);
            assert!(s.w.players.iter().filter(|p| !p.gone).count() <= 9);
            s.until(20_000, |w| w.phase == Phase::FullTime);
            won += u32::from(s.w.score[0]);
            tries += u32::from(s.w.counts[0][count::SHOTS]);
        }
        println!("drill {drill}: {won} of {tries}");
        assert_eq!(tries, 40);
        assert!(won > 0, "drill {drill} never succeeds");
    }
}

#[test]
fn no_match_hangs() {
    let kinds = [0, 1 << 12, 2 << 12, 3 << 12]
        .into_iter()
        .chain((1..=6).map(|d| d << 14));
    let cases: Vec<u32> = kinds.collect();
    std::thread::scope(|scope| {
        for options in cases {
            scope.spawn(move || {
                for seed in 1..=100 {
                    let mut s = Scene::new(seed, 1 | options);
                    s.until(80_000, |w| w.phase == Phase::FullTime);
                }
            });
        }
    });
}
