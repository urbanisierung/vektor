//! Each rule in a constructed scene, and matches that must end.

use football::body::Act;
use football::pitch::{CIRCLE, HALF_LENGTH, HALF_WIDTH, SPOT};
use football::rules::Phase;
use football::team::Setup;
use football::{World, cue};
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
