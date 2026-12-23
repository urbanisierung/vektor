//! Each of Tam's moves.
mod yard;

use longshadow::{
    button, flags,
    hero::{Act, BREATH, EMBERS},
    map,
};
use netplay::{Input, glam::Vec3};
use yard::*;

#[test]
fn starts_quickly_and_stops_softly() {
    let mut walk = Walk::new(0.0, 0.0);
    let hero = walk.go(NORTH, 12);
    assert!(hero.vel.length() > 4.4, "{}", hero.vel);
    let stops = walk.until(Input::default(), 60, |h| h.vel.length() < 0.05);
    assert!((12..=24).contains(&stops), "{stops}");
}

#[test]
fn sprinting_turns_with_weight_and_takes_breath() {
    let mut walk = Walk::new(0.0, 0.0);
    let hero = walk.go(held(NORTH, button::SPRINT), 60);
    assert!(hero.vel.z < -7.0 && hero.breath < BREATH);
    let turns = walk.until(held(stick(127, 0), button::SPRINT), 60, |h| h.vel.x > 7.0);
    assert!((18..=40).contains(&turns), "{turns}");
    walk.until(held(NORTH, button::SPRINT), 1200, |h| h.spent);
    let tired = walk.go(held(NORTH, button::SPRINT), 60);
    assert!(tired.vel.length() < 5.0, "out of breath she cannot sprint");
}

#[test]
fn a_long_press_jumps_higher_than_a_short_one() {
    let top = |ticks| {
        let mut walk = Walk::new(0.0, 0.0);
        walk.go(Input::default(), 5);
        walk.go(held(Input::default(), button::JUMP), ticks);
        let mut top: f32 = walk.height();
        while walk.tick(held(Input::default(), 0)).act == Act::Air {
            top = top.max(walk.height());
        }
        top
    };
    let (short, long) = (top(3), top(24));
    assert!((0.3..0.7).contains(&short), "{short}");
    assert!((1.0..1.3).contains(&long), "{long}");
}

#[test]
fn a_jump_just_after_the_edge_still_counts() {
    let mut walk = Walk::new(120.0, -3.0);
    walk.world.hero.pos.y = Y + 4.3;
    walk.until(NORTH, 200, |h| h.act == Act::Air);
    walk.go(NORTH, 3);
    let hero = walk.go(held(NORTH, button::JUMP), 1);
    assert!(hero.vel.y > 5.0, "{}", hero.vel);
}

#[test]
fn walks_up_and_down_stairs_without_a_hop() {
    let mut walk = Walk::new(150.0, 3.0);
    for _ in 0..115 {
        assert_eq!(walk.tick(NORTH).act, Act::Ground, "{}", walk.world.hero.pos);
    }
    assert!((walk.height() - 3.0).abs() < 0.05, "{}", walk.height());
    assert!(walk.jolt < 0.16, "{}", walk.jolt);
    let mut south = stick(0, -127);
    south.yaw = 0;
    walk.jolt = 0.0;
    for _ in 0..130 {
        assert_eq!(walk.tick(south).act, Act::Ground, "{}", walk.world.hero.pos);
    }
    assert!(walk.height() < 0.05, "{}", walk.height());
    assert!(walk.jolt < 0.18, "{}", walk.jolt);
}

#[test]
fn walks_up_a_ramp_slower_than_on_the_level() {
    let mut walk = Walk::new(20.0, 0.0);
    walk.until(NORTH, 200, |_| true);
    walk.until(NORTH, 300, |h| h.pos.y > Y + 2.0);
    let hero = walk.world.hero;
    assert_eq!(hero.act, Act::Ground);
    assert!(hero.vel.length() < 4.0, "{}", hero.vel);
}

#[test]
fn vaults_what_is_as_high_as_her_hips() {
    let mut walk = Walk::new(140.0, 3.0);
    walk.until(NORTH, 80, |h| h.act == Act::Mantle);
    walk.until(NORTH, 120, |h| h.pos.z < -1.0 && h.act == Act::Ground);
    let mut higher = Walk::new(160.0, 3.0);
    higher.until(NORTH, 200, |h| h.pos.z < -2.0 && h.act == Act::Ground);
    assert!((higher.height() - 0.6).abs() < 0.05);
}

#[test]
fn climbs_a_wall_and_over_its_edge() {
    let mut walk = Walk::new(100.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    let ticks = walk.until(NORTH, 700, |h| h.act == Act::Ground);
    assert!((walk.height() - 12.0).abs() < 0.1, "{}", walk.height());
    assert!(walk.world.hero.breath > 2.0, "after {ticks} ticks");
    assert!(walk.jolt < 0.2, "{}", walk.jolt);
}

#[test]
fn a_wall_is_not_gripped_in_passing() {
    let mut walk = Walk::new(98.0, 0.6);
    for _ in 0..30 {
        assert_eq!(walk.tick(stick(127, 30)).act, Act::Ground);
    }
}

#[test]
fn climbs_round_an_outer_and_into_an_inner_corner() {
    let mut walk = Walk::new(100.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    walk.go(NORTH, 60);
    let mut out = Walk {
        world: walk.world.clone(),
        ..walk
    };
    walk = Walk {
        world: out.world.clone(),
        tick: 0,
        jolt: 0.0,
    };
    walk.until(stick(-127, 0), 300, |h| h.normal.x < -0.9);
    assert_eq!(walk.go(stick(-127, 0), 30).act, Act::Climb);
    assert!(walk.world.hero.pos.z < -0.5, "{}", walk.world.hero.pos);
    out.until(stick(127, 0), 300, |h| h.normal.x < -0.9);
    assert_eq!(out.go(stick(127, 0), 30).act, Act::Climb);
    assert!(out.world.hero.pos.z > 0.2, "{}", out.world.hero.pos);
}

#[test]
fn climbs_down_to_the_ground() {
    let mut walk = Walk::new(100.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    walk.until(NORTH, 200, |h| h.pos.y > Y + 3.0);
    walk.until(stick(0, -127), 300, |h| h.act == Act::Ground);
    assert!(walk.height().abs() < 0.05);
}

#[test]
fn passes_the_eaves_of_a_house() {
    let mut walk = Walk::new(120.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    walk.until(NORTH, 500, |h| h.act == Act::Ground);
    assert!((walk.height() - 4.3).abs() < 0.1, "{}", walk.height());
}

#[test]
fn leaps_along_a_wall_and_off_it() {
    let mut walk = Walk::new(100.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    let from = walk.height();
    assert_eq!(walk.go(held(NORTH, button::JUMP), 1).act, Act::Leap);
    walk.go(NORTH, 20);
    assert!(walk.height() > from + 0.9, "{}", walk.height() - from);
    walk.go(Input::default(), 10);
    let hero = walk.go(held(Input::default(), button::JUMP), 1);
    assert_eq!(hero.act, Act::Air);
    assert!(hero.vel.z > 3.0, "{}", hero.vel);
}

#[test]
fn falls_off_when_her_breath_is_gone() {
    let mut walk = Walk::new(170.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    walk.world.hero.breath = 1.0;
    walk.until(NORTH, 130, |h| h.act == Act::Air);
    assert!(walk.world.hero.spent);
    let down = walk.go(NORTH, 80);
    assert_eq!(down.act, Act::Ground, "spent, she does not grip again");
}

#[test]
fn her_grip_slips_once_before_it_fails() {
    let mut walk = Walk::new(170.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    walk.world.hero.breath = BREATH * 0.2 + 0.5;
    let (mut slips, mut was, mut sank) = (0, false, 0.0);
    for _ in 0..600 {
        let y = walk.world.hero.pos.y;
        let hero = walk.tick(NORTH);
        if hero.act != Act::Climb {
            break;
        }
        let slip = hero.bits() & 64 != 0;
        slips += u32::from(slip && !was);
        sank += if slip { y - hero.pos.y } else { 0.0 };
        was = slip;
    }
    assert!(walk.world.hero.spent && slips == 1);
    assert!((0.2..0.4).contains(&sank), "{sank}");
}

#[test]
fn rests_with_her_feet_on_a_ledge() {
    let mut walk = Walk::new(170.0, 2.0);
    walk.until(NORTH, 90, |h| h.act == Act::Climb);
    walk.until(NORTH, 500, |h| h.pos.y > Y + 5.05);
    let was = walk.world.hero.breath;
    let hero = walk.go(Input::default(), 60);
    assert!(hero.rests && hero.breath > was + 1.0, "{hero:?}");
}

#[test]
fn climbs_a_cliff_of_land() {
    let mut walk = Walk::new(220.0, -6.0);
    walk.until(NORTH, 100, |h| h.act == Act::Climb);
    walk.world.hero.breath = BREATH;
    walk.until(NORTH, 400, |h| h.pos.y > Y + 10.0);
    walk.world.hero.breath = BREATH;
    walk.until(NORTH, 700, |h| h.pos.y > Y + 20.0);
    walk.world.hero.breath = BREATH;
    walk.until(NORTH, 700, |h| h.act == Act::Ground);
    assert!((walk.height() - CLIFF).abs() < 1.0, "{}", walk.height());
    assert!(walk.jolt < 0.25, "{}", walk.jolt);
}

#[test]
fn a_cliff_stops_who_cannot_climb() {
    let mut walk = Walk::new(220.0, -6.0);
    for _ in 0..200 {
        walk.world.hero.breath = 0.5;
        walk.world.hero.spent = true;
        walk.tick(NORTH);
    }
    assert!(walk.height() < 2.0, "{}", walk.height());
}

#[test]
fn slides_down_scree_and_runs_out() {
    let mut walk = Walk::new(320.0, 4.0);
    let south = stick(0, -127);
    walk.until(south, 90, |h| h.act == Act::Slide);
    walk.until(Input::default(), 60, |h| h.vel.length() > 5.0);
    walk.until(Input::default(), 600, |h| {
        h.act == Act::Ground || h.act == Act::Roll
    });
    assert!(walk.height() < 2.0, "{}", walk.height());
    assert!(walk.world.hero.embers == EMBERS);
}

#[test]
fn a_fall_hurts_from_seven_metres() {
    let falls = |height, buttons| {
        let mut walk = Walk::above(0.0, height, 0.0);
        walk.go(held(Input::default(), buttons), 1);
        walk.until(Input::default(), 400, |h| h.act != Act::Air);
        walk.world.hero.embers
    };
    assert_eq!(falls(6.5, 0), EMBERS);
    assert_eq!(falls(8.0, 0), EMBERS - 1);
    assert!(falls(14.0, 0) < EMBERS - 1);
    let mut rolls = Walk::above(0.0, 5.0, 0.0);
    rolls.world.hero.vel.z = -5.0;
    rolls.until(NORTH, 200, |h| h.act == Act::Roll);
    rolls.until(NORTH, 60, |h| h.act == Act::Ground);
}

#[test]
fn a_roll_in_time_saves_an_ember() {
    let mut walk = Walk::above(0.0, 8.0, 0.0);
    walk.until(Input::default(), 400, |h| h.pos.y < Y + 1.5);
    walk.tick(held(Input::default(), button::DODGE));
    walk.until(Input::default(), 60, |h| h.act != Act::Air);
    assert_eq!(walk.world.hero.embers, EMBERS);
}

#[test]
fn out_of_embers_she_wakes_where_she_rested() {
    let mut walk = Walk::above(0.0, 60.0, 0.0);
    walk.world.hero.rest = Vec3::new(10.0, Y, 10.0);
    walk.until(Input::default(), 600, |h| h.act == Act::Down);
    walk.until(Input::default(), 300, |h| h.act == Act::Ground);
    let hero = walk.world.hero;
    assert!(hero.pos.distance(hero.rest) < 0.1 && hero.embers == EMBERS);
}

#[test]
fn glides_far_banks_and_runs_out() {
    let mut walk = Walk::above(0.0, 30.0, 100.0);
    walk.world.hero.vel.z = -4.0;
    walk.go(NORTH, 5);
    walk.go(held(NORTH, button::PARASOL), 1);
    assert_eq!(walk.world.hero.act, Act::Glide);
    walk.go(NORTH, 180);
    let hero = walk.world.hero;
    assert!(
        hero.vel.z < -9.0 && (-2.5..-1.0).contains(&hero.vel.y),
        "{}",
        hero.vel
    );
    // A quarter turn to the left takes more than a second, and she leans.
    let west = stick(-127, 0);
    let turns = walk.until(west, 200, |h| h.vel.x < -8.5);
    assert!((50..=130).contains(&turns), "{turns}");
    let mut far = Walk::above(0.0, 30.0, 100.0);
    far.go(held(NORTH, button::PARASOL), 1);
    far.until(NORTH, 1500, |h| h.act == Act::Ground);
    assert!(far.world.hero.pos.z < -20.0, "{}", far.world.hero.pos);
    assert!(
        far.world.hero.vel.length() > 6.0,
        "she runs out of a landing"
    );
    assert_eq!(far.world.hero.embers, EMBERS);
}

#[test]
fn a_glide_held_back_stalls() {
    let sinks = |input| {
        let mut walk = Walk::above(0.0, 60.0, 0.0);
        walk.world.hero.vel.z = -8.0;
        walk.go(held(NORTH, button::PARASOL), 1);
        walk.go(input, 150);
        walk.world.hero.vel.y
    };
    assert!(sinks(stick(0, -127)) < sinks(NORTH) - 1.5);
}

#[test]
fn swims_dives_and_comes_up() {
    let mut walk = Walk::new(map::LAKE.x, map::LAKE.y);
    walk.world.hero.pos.y = map::LAKE_LEVEL + 3.0;
    walk.world.hero.act = Act::Air;
    walk.until(Input::default(), 300, |h| h.act == Act::Swim);
    let hero = walk.go(NORTH, 150);
    let deep = map::LAKE_LEVEL - hero.pos.y;
    assert!((1.2..1.5).contains(&deep), "{deep}");
    let under = walk.go(held(NORTH, button::DODGE), 90);
    assert_eq!(under.act, Act::Dive);
    assert!(map::LAKE_LEVEL - under.pos.y > 3.0);
    walk.until(Input::default(), 200, |h| h.act == Act::Swim);
    assert!(under.breath < BREATH - 1.5);
}

#[test]
fn rides_a_lift_and_is_pushed_by_a_gate() {
    let mut walk = Walk::new(-100.0, 0.0);
    walk.world.hero.pos.y += 0.3;
    walk.until(Input::default(), 300, |h| h.pos.y > Y + 7.0);
    walk.until(Input::default(), 400, |h| h.pos.y < Y + 1.0);
    assert!(walk.world.hero.on == Some(0) && walk.world.hero.act == Act::Ground);
    // On top of the gate she travels ten metres.
    let mut gate = Walk::new(-120.0, 0.0);
    gate.world.hero.pos.y = Y + 4.0;
    let hero = gate.go(Input::default(), 300);
    assert!(
        (hero.pos.x + 110.0).abs() < 0.5 && hero.pos.y > Y + 3.9,
        "{}",
        hero.pos
    );
    // In its way she is pushed along.
    let mut way = Walk::new(-117.4, 0.0);
    let hero = way.go(Input::default(), 300);
    assert!(hero.pos.x > -108.0, "{}", hero.pos);
}

#[test]
fn climbs_a_turning_wheel_and_stays_on_it() {
    let mut walk = Walk::new(-150.0, 2.0);
    walk.until(NORTH, 120, |h| h.act == Act::Climb);
    let hero = walk.go(Input::default(), 20);
    assert_eq!((hero.act, hero.on), (Act::Climb, Some(2)));
}

#[test]
fn needs_her_tools() {
    let mut walk = Walk::above(0.0, 30.0, 0.0);
    walk.world.flags = flags::Flags::default();
    let hero = walk.go(held(NORTH, button::PARASOL | button::LAMP), 1);
    assert!(hero.act == Act::Air && !hero.lamp_on);
}

#[test]
fn vaults_a_thin_wall_that_stands_free() {
    let mut walk = Walk::new(132.0, 3.0);
    walk.until(NORTH, 200, |h| h.pos.z < -1.0 && h.act == Act::Ground);
    assert!(walk.height() < 0.05);
}

#[test]
fn pulls_herself_on_to_a_lift_that_moves() {
    let mut walk = Walk::new(-100.0, 2.45);
    while walk.world.held.pose(&YARD.held[0], 0).0.y < Y + 0.9 {
        walk.go(Input::default(), 1);
    }
    walk.until(NORTH, 60, |h| h.on == Some(0) && h.act == Act::Ground);
    walk.go(Input::default(), 30);
    assert_eq!(walk.world.hero.on, Some(0));
}

#[test]
fn a_save_in_the_air_continues_on_the_ground() {
    use netplay::{Game, Reader, Writer};
    let mut walk = Walk::new(0.0, 0.0);
    walk.go(NORTH, 30);
    let stood = walk.world.hero.pos;
    walk.world.hero.pos.y += 60.0;
    walk.world.hero.act = Act::Glide;
    walk.go(NORTH, 5);
    let save = |world: &longshadow::World| {
        let mut buf = [0; netplay::wire::MAX_STATE];
        let mut w = Writer::new(&mut buf);
        world.write(None, &mut w);
        let n = w.finish().expect("fits");
        longshadow::World::read(None, &mut Reader(&buf[..n])).expect("reads")
    };
    let mut back = save(&walk.world);
    assert!(back.hero.pos.distance(stood) < 0.2);
    back.hero.embers = 0;
    assert_eq!(save(&back).hero.embers, EMBERS, "she wakes");
}
