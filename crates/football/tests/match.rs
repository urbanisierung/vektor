//! Whole matches, both teams led by the computer.

use football::rules::Phase;
use football::{World, count};
use netplay::{Game, Input, MAX_SEATS, Turn};

fn play(seed: u32, options: u32, input: impl Fn(u32) -> Input) -> World {
    let setup = World::level();
    let mut world = World::new(seed, options);
    world.join(&setup, 0);
    for tick in 1..200_000 {
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input(tick);
        world.step(&setup, &Turn::new(tick, &inputs));
        assert!(world.ball.pos.is_finite() && world.players.iter().all(|p| p.pos.is_finite()));
        if world.phase == Phase::FullTime {
            return world;
        }
    }
    panic!("the match never ends: {:?} at {}", world.phase, world.clock);
}

#[test]
fn a_match_is_played_to_its_end() {
    let (mut goals, mut shots, mut passes) = (0, 0, 0);
    for seed in 1..=8 {
        let world = play(seed, 6, |_| Input::default());
        goals += u32::from(world.score[0] + world.score[1]);
        for c in world.counts {
            shots += u32::from(c[count::SHOTS]);
            passes += u32::from(c[count::PASSES]);
        }
        println!("{:?} {:?}", world.score, world.counts);
    }
    assert!(
        goals > 0 && shots > 20 && passes > 300,
        "{goals} goals, {shots} shots, {passes} passes"
    );
}

#[test]
fn a_person_leads_a_player() {
    // Runs towards the other goal and lets go of the shot button now and then.
    let world = play(3, 1 | 1 << 8, |tick| Input {
        x: 127,
        buttons: if tick % 90 < 30 { 8 } else { 16 },
        ..Input::default()
    });
    assert!(world.pads[0].on && world.pads[0].idle == 0);
}

/// Wild hands at one pad and at two, through whole matches.
#[test]
fn matches_with_people_end_too() {
    let setup = World::level();
    for seed in 1..=6_u32 {
        let mut world = World::new(seed, 3 | 1 << 8 | (seed % 2) << 10);
        world.join(&setup, 0);
        let mut roll = seed;
        let mut inputs = [Input::default(); MAX_SEATS];
        for tick in 1.. {
            if tick % 9 == 0 {
                roll = roll.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                inputs[0].x = (roll >> 24) as u8 as i8;
                inputs[0].y = (roll >> 16) as u8 as i8;
                inputs[0].buttons = (roll >> 8) as u16;
            }
            world.step(&setup, &Turn::new(tick, &inputs));
            assert!(world.ball.pos.is_finite());
            if world.phase == Phase::FullTime {
                break;
            }
            assert!(
                tick < 100_000,
                "{seed}: {:?} at {}",
                world.phase,
                world.clock
            );
        }
    }
}
