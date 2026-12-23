use super::*;
use crate::{Solids, button, level::courtyard, movement::LUNGE_COOLDOWN};
use netplay::{
    Game, Input, MAX_SEATS, Reader, Turn, Writer, glam::vec3, solid::Solid, wire::MAX_PACKET,
};

/// Plaza, a concrete slab east of x = 20, and a thin wall across z = -30 around x = 0.
fn flat() -> Solids {
    Solids::new(&[
        Solid::span(
            vec3(-60.0, -1.0, -60.0),
            vec3(60.0, 0.0, 60.0),
            kind::PLAZA,
            0,
        ),
        Solid::span(
            vec3(20.0, 0.0, -60.0),
            vec3(60.0, 0.5, 60.0),
            kind::CONCRETE,
            0,
        ),
        Solid::span(
            vec3(-2.0, 0.0, -30.1),
            vec3(2.0, 3.0, -29.9),
            kind::CONCRETE,
            0,
        ),
    ])
}

struct Lab {
    level: Solids,
    game: Tag,
    inputs: [Input; MAX_SEATS],
}

impl Lab {
    fn new(seats: usize, options: u32) -> Self {
        let mut lab = Self {
            level: courtyard(),
            game: Tag::new(7, options),
            inputs: [Input::default(); MAX_SEATS],
        };
        (0..seats).for_each(|s| lab.game.join(&lab.level, s));
        lab
    }

    /// Playing on the flat level: runners in a row 6 m apart on the plaza, looking north,
    /// seat 0 the only hunter.
    fn playing(seats: usize, options: u32) -> Self {
        let mut lab = Self::new(seats, options);
        lab.run(1 + COUNTDOWN_TICKS);
        assert_eq!(lab.game.phase, Phase::Playing);
        lab.level = flat();
        lab.game.hunters = 1;
        (0..seats).for_each(|s| lab.put(s, [s as f32 * 6.0 - 24.0, 0.0, 0.0]));
        lab
    }

    fn put(&mut self, seat: usize, pos: [f32; 3]) {
        let mut runner = Runner::at(pos.into());
        runner.yaw = self.inputs[seat].yaw;
        self.game.runners[seat] = runner;
    }

    fn tick(&mut self) {
        let turn = Turn::new(self.game.tick.wrapping_add(1), &self.inputs);
        self.game.step(&self.level, &turn);
    }

    fn run(&mut self, ticks: u32) {
        (0..ticks).for_each(|_| self.tick());
    }

    fn free(&self, seat: usize) -> bool {
        self.game.hunters & (1 << seat) == 0
    }
}

#[test]
fn the_lobby_waits_for_two_and_everybody_runs_freely() {
    let mut lab = Lab::new(1, 0);
    lab.inputs[0].y = 127;
    let start = lab.game.pos(0);
    lab.run(60);
    assert_eq!((lab.game.phase, lab.game.hunters), (Phase::Lobby, 0));
    assert!((lab.game.pos(0) - start).length() > 3.0);
    lab.game.join(&lab.level, 1);
    lab.tick();
    assert_eq!(lab.game.phase, Phase::Countdown);
    assert_eq!(lab.game.ticks_left, COUNTDOWN_TICKS);
}

#[test]
fn the_options_choose_the_first_mode() {
    assert_eq!(Tag::new(1, 0).mode, Mode::HotPotato);
    assert_eq!(Tag::new(1, 1).mode, Mode::Lava);
    assert_eq!(Tag::new(1, 2).mode, Mode::HotPotato);
}

#[test]
fn the_countdown_sets_everybody_on_own_spawns_and_picks_the_hunters() {
    for options in 0..2 {
        for seats in 2..=8 {
            let mut lab = Lab::new(seats, options);
            lab.game.scores = [5; MAX_SEATS];
            lab.tick();
            let want = if options == 0 { 1 } else { seats.div_ceil(4) };
            assert_eq!(lab.game.hunters.count_ones() as usize, want);
            assert_eq!(usize::from(lab.game.hunters) >> seats, 0);
            assert_eq!(lab.game.scores, [0; MAX_SEATS]);
            assert_eq!(lab.game.tagged_by, [NOBODY; MAX_SEATS]);
            for a in 0..seats {
                assert!((0..8).any(|s| lab.game.pos(a) == level::spawn(s)));
                for b in 0..a {
                    assert_ne!(lab.game.pos(a), lab.game.pos(b));
                }
            }
        }
    }
}

#[test]
fn seed_and_round_decide_who_hunts_and_where() {
    let start = |seed, round| {
        let mut lab = Lab::new(8, 0);
        (lab.game.seed, lab.game.round) = (seed, round);
        lab.tick();
        (
            lab.game.hunters,
            core::array::from_fn::<_, 8, _>(|s| lab.game.pos(s).x as i32),
        )
    };
    assert_eq!(start(3, 0), start(3, 0));
    let first = start(3, 0);
    assert!((1..20).any(|r| start(3, r).0 != first.0));
    assert!((1..20).any(|s| start(s, 0).1 != first.1));
}

#[test]
fn in_the_countdown_only_looking_works() {
    let mut lab = Lab::new(2, 0);
    lab.tick();
    let start = lab.game.pos(0);
    lab.inputs[0] = Input {
        x: 127,
        y: 127,
        buttons: button::JUMP | button::LUNGE | button::CROUCH,
        yaw: 1234,
        pitch: -99,
    };
    lab.run(COUNTDOWN_TICKS - 1);
    assert_eq!(lab.game.phase, Phase::Countdown);
    let r = lab.game.runners[0];
    assert!((r.pos - start).length() < 0.05, "{r:?}");
    assert_eq!((r.yaw, r.pitch, r.lunge), (1234, -99, 0));
    lab.tick();
    assert_eq!(
        (lab.game.phase, lab.game.ticks_left),
        (Phase::Playing, ROUND_TICKS)
    );
    assert!((lab.game.pos(0) - start).length() < 0.05);
    lab.run(30);
    assert!((lab.game.pos(0) - start).length() > 1.0);
}

#[test]
fn predicting_over_the_end_of_the_countdown_equals_stepping() {
    for options in 0..2 {
        let mut lab = Lab::new(3, options);
        lab.run(COUNTDOWN_TICKS - 9);
        assert_eq!(lab.game.phase, Phase::Countdown);
        for (seat, input) in lab.inputs.iter_mut().enumerate() {
            (input.y, input.yaw) = (127, seat as u16 * 9000);
        }
        let mut mine = lab.game;
        for _ in 0..20 {
            let tick = lab.game.tick.wrapping_add(1);
            lab.tick();
            for seat in 0..3 {
                // `tick` of the snapshot stays.
                mine.predict(&lab.level, seat, lab.inputs[seat], tick);
                assert_eq!(mine.runners[seat], lab.game.runners[seat], "{tick}");
            }
        }
        assert_eq!(lab.game.phase, Phase::Playing);
    }
}

#[test]
fn predicting_grace_over_both_ends_of_a_match_equals_stepping() {
    let mut lab = Lab::playing(3, 1);
    lab.run(20);
    lab.game.ticks_left = 5;
    let mut mine = lab.game;
    for _ in 0..12 {
        let tick = lab.game.tick.wrapping_add(1);
        lab.tick();
        mine.predict(&lab.level, 1, lab.inputs[1], tick);
        assert_eq!(mine.runners[1], lab.game.runners[1], "{tick}");
    }
    assert_eq!(lab.game.phase, Phase::Results);
}

#[test]
fn a_match_is_followed_by_results_and_the_other_mode() {
    let mut lab = Lab::playing(3, 0);
    lab.game.ticks_left = 1;
    lab.tick();
    assert_eq!(
        (lab.game.phase, lab.game.ticks_left),
        (Phase::Results, RESULTS_TICKS)
    );
    assert_ne!(lab.game.winners, 0);
    // No tags, and running is free.
    let hunters = lab.game.hunters;
    lab.put(1, [-24.0, 0.0, -1.0]);
    lab.inputs[2].y = 127;
    let start = lab.game.pos(2);
    lab.run(RESULTS_TICKS - 1);
    assert_eq!(
        (lab.game.phase, lab.game.hunters),
        (Phase::Results, hunters)
    );
    assert!((lab.game.pos(2) - start).length() > 3.0);
    lab.tick();
    assert_eq!(lab.game.phase, Phase::Countdown);
    assert_eq!(
        (lab.game.mode, lab.game.round, lab.game.winners),
        (Mode::Lava, 1, 0)
    );
}

#[test]
fn one_alone_goes_back_to_the_lobby() {
    let mut lab = Lab::playing(2, 0);
    lab.game.leave(1);
    lab.tick();
    assert_eq!((lab.game.phase, lab.game.ticks_left), (Phase::Lobby, 0));
    assert_eq!((lab.game.hunters, lab.game.winners), (0, 0));
}

#[test]
fn a_tag_passes_it_on_and_there_is_no_tagging_back_for_a_while() {
    let mut lab = Lab::playing(3, 0);
    lab.put(1, [-24.0, 0.0, -1.5]);
    lab.inputs[1].yaw = 32768;
    lab.tick();
    assert_eq!(lab.game.hunters, 0b010);
    assert_eq!(lab.game.tagged_by[1], 0);
    assert_eq!((lab.game.safe, lab.game.safe_ticks), (0, SAFE_TICKS));
    lab.run(u32::from(SAFE_TICKS));
    assert_eq!((lab.game.hunters, lab.game.safe), (0b010, NOBODY));
    lab.tick();
    assert_eq!(lab.game.hunters, 0b001);
}

/// Whether a hunter at the origin, looking north, tags a runner at `at`.
fn tags(at: [f32; 3], lunging: bool) -> bool {
    let mut lab = Lab::playing(2, 0);
    lab.put(0, [0.0, 0.0, 0.0]);
    lab.put(1, at);
    if lunging {
        lab.game.runners[0].lunge = LUNGE_COOLDOWN;
    }
    lab.tick();
    lab.game.hunters == 0b10
}

#[test]
fn the_reach_of_a_tag_is_longer_in_a_lunge() {
    assert!(tags([0.0, 0.0, -2.1], false));
    assert!(!tags([0.0, 0.0, -2.2], false));
    assert!(tags([0.0, 0.0, -3.1], true));
    assert!(!tags([0.0, 0.0, -3.2], true));
    assert!(!tags([0.0, 0.0, 1.5], false), "behind");
    assert!(!tags([1.2, 0.0, -1.0], false), "beside");
}

#[test]
fn a_tag_follows_the_look_up_and_down() {
    let mut lab = Lab::playing(2, 0);
    lab.put(0, [0.0, 0.0, 0.0]);
    lab.put(1, [0.0, 2.6, -0.9]);
    lab.game.runners[1].state = Move::Air;
    let mut low = lab.game;
    low.step(&lab.level, &Turn::new(low.tick + 1, &lab.inputs));
    assert_eq!(low.hunters, 1);
    lab.inputs[0].pitch = 21000;
    lab.tick();
    assert_eq!(lab.game.hunters, 2);
}

#[test]
fn walls_block_a_tag() {
    let mut lab = Lab::playing(2, 0);
    lab.put(0, [0.0, 0.0, -29.4]);
    lab.put(1, [0.0, 0.0, -30.6]);
    lab.tick();
    assert_eq!(lab.game.hunters, 1);
}

#[test]
fn the_nearest_is_tagged() {
    let mut lab = Lab::playing(3, 0);
    lab.put(0, [0.0, 0.0, 0.0]);
    lab.put(1, [0.0, 0.0, -1.8]);
    lab.put(2, [0.0, 0.0, -1.0]);
    lab.tick();
    assert_eq!(lab.game.hunters, 0b100);
}

#[test]
fn a_tag_is_judged_by_what_the_hunter_saw() {
    let mut lab = Lab::playing(2, 0);
    lab.put(0, [0.0, 0.0, 0.0]);
    lab.put(1, [0.0, 0.0, -1.0]);
    let past = lab.game;
    lab.put(1, [0.0, 0.0, -8.0]);
    let tick = lab.game.tick + 1;
    let mut now = lab.game;
    now.step(&lab.level, &Turn::new(tick, &lab.inputs));
    assert_eq!(now.hunters, 1);
    let mut turn = Turn::new(tick, &lab.inputs);
    turn.look_back(0, &past);
    lab.game.step(&lab.level, &turn);
    assert_eq!(lab.game.hunters, 2);
}

#[test]
fn who_is_tagged_hunts_from_the_next_tick_on() {
    let mut lab = Lab::playing(4, 1);
    lab.put(0, [0.0, 0.0, 0.0]);
    lab.put(1, [0.0, 0.0, -1.5]);
    lab.put(2, [0.0, 0.0, -3.0]);
    lab.tick();
    assert_eq!(lab.game.hunters, 0b0011);
    lab.tick();
    assert_eq!(lab.game.hunters, 0b0111);
    assert_eq!(lab.game.tagged_by[..3], [NOBODY, 0, 1]);
}

#[test]
fn the_shortest_time_as_it_wins() {
    let mut lab = Lab::playing(3, 0);
    lab.run(10);
    assert_eq!(lab.game.scores[..3], [10, 0, 0]);
    lab.game.ticks_left = 1;
    lab.tick();
    assert_eq!(lab.game.winners, 0b110);
}

#[test]
fn the_plaza_drains_grace_and_the_empty_one_is_caught() {
    let mut lab = Lab::playing(4, 1);
    lab.put(3, [24.0, 0.5, 0.0]);
    lab.run(50);
    assert_eq!(lab.game.runners[1].grace, GRACE_TICKS - 50);
    assert_eq!(lab.game.runners[3].grace, GRACE_TICKS);
    assert_eq!(lab.game.runners[0].grace, GRACE_TICKS, "hunter");
    assert_eq!(lab.game.scores[..4], [0, 50, 50, 50]);
    lab.put(2, [30.0, 0.5, 0.0]);
    lab.game.runners[2].grace = 10;
    lab.run(4);
    assert_eq!(lab.game.runners[2].grace, 14);
    lab.run(u32::from(GRACE_TICKS) - 54);
    assert_eq!(lab.game.hunters, 0b0011);
    assert_eq!(lab.game.tagged_by[1], NOBODY);
    assert_eq!(lab.game.runners[1].grace, GRACE_TICKS);
}

#[test]
fn grace_only_drains_while_lava_is_played() {
    let mut lab = Lab::playing(3, 0);
    lab.run(30);
    assert_eq!(lab.game.runners[1].grace, GRACE_TICKS);
}

#[test]
fn the_last_one_free_wins_the_lava() {
    let mut lab = Lab::playing(3, 1);
    lab.put(1, [-24.0, 0.0, -1.0]);
    lab.tick();
    assert_eq!((lab.game.phase, lab.game.winners), (Phase::Results, 0b100));
}

#[test]
fn if_none_is_left_the_last_caught_win() {
    let mut lab = Lab::playing(4, 1);
    lab.run(10);
    lab.game.runners[1].grace = 1;
    lab.run(10);
    lab.game.runners[2].grace = 1;
    lab.game.runners[3].grace = 1;
    lab.tick();
    assert_eq!((lab.game.phase, lab.game.winners), (Phase::Results, 0b1100));
}

#[test]
fn at_the_end_of_the_clock_all_free_ones_win() {
    let mut lab = Lab::playing(3, 1);
    lab.game.ticks_left = 1;
    lab.tick();
    assert_eq!(lab.game.winners, 0b110);
}

#[test]
fn when_the_hunter_leaves_the_next_seat_hunts() {
    for options in 0..2 {
        let mut lab = Lab::playing(4, options);
        lab.game.hunters = 0b1000;
        lab.game.tagged_by[0] = 3;
        (lab.game.safe, lab.game.safe_ticks) = (0, 5);
        lab.game.leave(3);
        assert_eq!(lab.game.hunters, 1);
        assert_eq!((lab.game.safe, lab.game.safe_ticks), (NOBODY, 0));
        assert_eq!(lab.game.tagged_by, [NOBODY; MAX_SEATS]);
    }
    let mut lab = Lab::playing(4, 1);
    lab.game.hunters = 0b0101;
    lab.game.leave(2);
    assert_eq!(lab.game.hunters, 1);
}

#[test]
fn who_joins_late_gets_the_worst_score_or_hunts() {
    let mut lab = Lab::playing(3, 0);
    lab.game.scores[..3].copy_from_slice(&[7, 90, 3]);
    lab.game.join(&lab.level, 5);
    assert_eq!((lab.game.scores[5], lab.free(5)), (90, true));
    let mut lab = Lab::playing(3, 1);
    lab.game.scores[1] = 90;
    lab.game.join(&lab.level, 5);
    assert_eq!((lab.game.scores[5], lab.free(5)), (0, false));
}

#[test]
fn who_joins_in_the_countdown_gets_an_own_spawn() {
    for seed in 0..20 {
        let mut lab = Lab::new(0, 0);
        lab.game.seed = seed;
        (0..7).for_each(|s| lab.game.join(&lab.level, s));
        lab.tick();
        lab.game.join(&lab.level, 7);
        assert!((0..7).all(|s| lab.game.pos(s) != lab.game.pos(7)));
    }
}

fn bytes(game: &Tag, buf: &mut [u8]) -> usize {
    let mut w = Writer::new(buf);
    game.write(None, &mut w);
    w.finish().unwrap()
}

#[test]
fn the_state_comes_back_and_is_small() {
    let mut lab = Lab::playing(8, 0);
    lab.put(1, [-24.0, 0.0, -1.0]);
    lab.tick();
    let mut buf = [0; MAX_PACKET];
    for game in [Tag::new(u32::MAX, 1), lab.game] {
        let n = bytes(&game, &mut buf);
        assert!(n < 700, "{n}");
        assert_eq!(Tag::read(None, &mut Reader(&buf[..n])), Some(game));
    }
    assert!(core::mem::size_of::<Tag>() < 700);
}

#[test]
fn nonsense_is_not_read() {
    let good = Lab::playing(3, 0).game;
    let mut buf = [0; MAX_PACKET];
    let spoils: &[fn(&mut Tag)] = &[
        |g| g.ticks_left = ROUND_TICKS + 1,
        |g| g.ticks_left = 0,
        |g| g.phase = Phase::Lobby,
        |g| g.hunters = 0b1000,
        |g| g.winners = 1,
        |g| g.safe = 8,
        |g| g.safe_ticks = SAFE_TICKS + 1,
        |g| g.tagged_by[2] = 8,
        |g| g.runners[1].grace = GRACE_TICKS + 1,
    ];
    for (i, spoil) in spoils.iter().enumerate() {
        let mut bad = good;
        spoil(&mut bad);
        let n = bytes(&bad, &mut buf);
        assert_eq!(Tag::read(None, &mut Reader(&buf[..n])), None, "{i}");
    }
}

#[test]
fn matches_go_on_and_on() {
    let mut lab = Lab::new(8, 0);
    let mut bots = crate::bot::Bots::default();
    for tick in 0..30_000_u32 {
        for (seat, input) in lab.inputs.iter_mut().enumerate() {
            *input = lab.game.drive(&lab.level, &mut bots, seat, 1);
        }
        lab.tick();
        if tick % 600 == 0 {
            let mut buf = [0; MAX_PACKET];
            let n = bytes(&lab.game, &mut buf);
            assert_eq!(Tag::read(None, &mut Reader(&buf[..n])), Some(lab.game));
        }
    }
    assert!(lab.game.round >= 1);
}

#[test]
fn two_play_the_lava_until_one_is_caught() {
    let mut lab = Lab::playing(2, 1);
    lab.run(60);
    assert_eq!((lab.game.phase, lab.free(1)), (Phase::Playing, true));
    lab.run(70);
    assert_eq!((lab.game.phase, lab.game.winners), (Phase::Results, 0b10));
}
