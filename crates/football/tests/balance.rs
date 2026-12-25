//! How matches between computers come out: `examples/matches` over fewer of them, with room for luck.

#[path = "../examples/hands/mod.rs"]
mod hands;

use football::rules::Phase;
use football::team::{Setup, plan};
use football::{World, count};
use netplay::{Game, Input, MAX_SEATS, Turn};

/// Plays matches side by side, the home team led by a simple person or not; `watch` sees every sixtieth tick of play.
fn matches<T: Send>(
    seeds: core::ops::Range<u32>,
    minutes: u32,
    levels: [u8; 2],
    person: bool,
    setup: &Setup,
    watch: impl Fn(&World, &mut T) + Sync,
    new: impl Fn() -> T + Sync,
) -> Vec<(World, T)> {
    let threads = std::thread::available_parallelism().map_or(4, |n| n.get() as u32);
    std::thread::scope(|scope| {
        let hands: Vec<_> = (0..threads)
            .map(|t| {
                let (seeds, watch, new) = (seeds.clone(), &watch, &new);
                scope.spawn(move || {
                    let mine = seeds.filter(|seed| seed % threads == t);
                    mine.map(|seed| {
                        let mut world = World::new(seed, minutes | u32::from(person) << 8);
                        world.levels = levels;
                        world.join(setup, 0);
                        let (mut seen, mut held) = (new(), (0, 0));
                        for tick in 1.. {
                            let mut inputs = [Input::default(); MAX_SEATS];
                            if person {
                                inputs[0] = hands::hands(&world, &mut held);
                            }
                            world.step(setup, &Turn::new(tick, &inputs));
                            if world.phase == Phase::FullTime {
                                break;
                            }
                            if world.phase == Phase::Play && tick % 60 == 0 {
                                watch(&world, &mut seen);
                            }
                        }
                        (world, seen)
                    })
                    .collect::<Vec<_>>()
                })
            })
            .collect();
        hands.into_iter().flat_map(|h| h.join().unwrap()).collect()
    })
}

#[test]
fn a_match_has_the_numbers_of_a_good_one() {
    let all = matches(
        1..33,
        6,
        [1, 1],
        false,
        &Setup::default(),
        |_, ()| (),
        || (),
    );
    let sum = |of: usize| -> f32 {
        let both = |w: &World| f32::from(w.counts[0][of]) + f32::from(w.counts[1][of]);
        all.iter().map(|(w, ())| both(w)).sum::<f32>() / all.len() as f32
    };
    let score = |w: &World| f32::from(w.score[0]) + f32::from(w.score[1]);
    let goals = all.iter().map(|(w, ())| score(w)).sum::<f32>() / all.len() as f32;
    let arrive = sum(count::COMPLETED) / sum(count::PASSES);
    let shots = sum(count::SHOTS) / 2.0;
    let (fouls, offsides) = (sum(count::FOULS), sum(count::OFFSIDES));
    println!("{goals} goals, {shots} shots, {arrive} arrive, {fouls} fouls, {offsides} offsides");
    assert!((1.6..3.8).contains(&goals), "{goals} goals");
    assert!((8.0..15.0).contains(&shots), "{shots} shots a team");
    assert!(
        (0.72..0.88).contains(&arrive),
        "{arrive} of the passes arrive"
    );
    assert!((5.0..14.0).contains(&fouls), "{fouls} fouls");
    assert!((1.0..4.0).contains(&offsides), "{offsides} offsides");
    let even = |w: &World| {
        let [a, b] = w.counts.map(|c| f32::from(c[count::POSSESSION]));
        (0.35..0.65).contains(&(a / (a + b)))
    };
    assert!(all.iter().filter(|(w, ())| even(w)).count() >= 29);
}

#[test]
fn a_hard_computer_beats_an_easy_one() {
    let all = matches(
        1..25,
        6,
        [2, 0],
        false,
        &Setup::default(),
        |_, ()| (),
        || (),
    );
    let goals = |t: usize| all.iter().map(|(w, ())| u32::from(w.score[t])).sum::<u32>();
    assert!(goals(0) > goals(1) + 4, "{} : {}", goals(0), goals(1));
}

/// Of the home team: how deep and how wide it stands without the ball, how wide with it.
#[derive(Default)]
struct Shape {
    n: [f32; 2],
    deep: f32,
    wide: [f32; 2],
}

#[test]
fn a_plan_can_be_seen_from_the_stand() {
    let by = |line: f32, width: f32| {
        let mut setup = Setup::default();
        setup.teams[0].plan[plan::LINE] = line;
        setup.teams[0].plan[plan::WIDTH] = width;
        let watch = |w: &World, s: &mut Shape| {
            let has = usize::from(w.minds.teams[0].has);
            let men = &w.players[1..11];
            s.n[has] += 1.0;
            s.wide[has] += men.iter().map(|p| p.pos.z.abs()).sum::<f32>() / 10.0;
            if has == 0 {
                s.deep += men.iter().map(|p| p.pos.x * w.attacks(0)).sum::<f32>() / 10.0;
            }
        };
        let all = matches(1..5, 3, [1, 1], false, &setup, watch, Shape::default);
        let sum = |of: fn(&Shape) -> f32| all.iter().map(|(_, s)| of(s)).sum::<f32>();
        (
            sum(|s| s.deep) / sum(|s| s.n[0]),
            sum(|s| s.wide[1]) / sum(|s| s.n[1]),
        )
    };
    let (low, narrow) = by(0.1, 0.1);
    let (high, wide) = by(0.9, 0.9);
    assert!(high > low + 3.0, "{low} {high}");
    assert!(wide > narrow + 1.0, "{narrow} {wide}");
}

/// Somebody who only runs at the goal and presses buttons in time: wins on easy about three times as
/// many goals as the computer, is about level on normal and has no chance on hard.
#[test]
fn a_simple_person_wins_on_easy_and_loses_on_hard() {
    let play = |level: u8, seeds| {
        let all = matches(
            seeds,
            6,
            [level; 2],
            true,
            &World::level(),
            |_, ()| (),
            || (),
        );
        let goals = |t: usize| all.iter().map(|(w, ())| u32::from(w.score[t])).sum::<u32>() as f32;
        let won = all.iter().filter(|(w, ())| w.score[0] > w.score[1]).count();
        let lost = all.iter().filter(|(w, ())| w.score[0] < w.score[1]).count();
        let share = goals(0) / (goals(0) + goals(1));
        println!("level {level}: {won} won, {lost} lost, {share} of the goals");
        (won, lost, share)
    };
    let (won, lost, share) = play(0, 1..33);
    assert!(won >= 3 * lost && won > 16 && share > 0.62);
    let (_, _, share) = play(1, 1..33);
    assert!((0.36..0.6).contains(&share));
    let (won, lost, share) = play(2, 1..17);
    assert!(lost >= 3 * won && share < 0.4);
}
