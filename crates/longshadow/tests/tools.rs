//! Lamp, parasol, striker, use, and held things.
mod yard;

use longshadow::{
    button, flags,
    foes::{Foe, Kind},
    hero::{Act, BREATH, EMBERS, LampIs, Struck},
    light::{Hour, TURN},
};
use netplay::{Input, glam::Vec3};
use yard::*;

const STILL: Input = Input {
    x: 0,
    y: 0,
    buttons: 0,
    yaw: 0,
    pitch: 0,
};

fn press(walk: &mut Walk, buttons: u16) {
    walk.go(held(STILL, buttons), 1);
    walk.go(STILL, 1);
}

fn with_foe(at: Vec3) -> Walk {
    let mut walk = Walk::new(0.0, 0.0);
    walk.world.foes.list[3] = Foe::new(Kind::Mower, at, 0.0);
    walk
}

#[test]
fn the_lamp_burns_is_set_down_and_taken_up() {
    let mut walk = Walk::new(0.0, 0.0);
    press(&mut walk, button::LAMP);
    assert!(walk.world.hero.lamp().is_some());
    walk.go(held(STILL, button::LAMP), 20);
    walk.go(STILL, 30);
    let set = walk.world.hero.tools.lamp_at;
    assert_eq!(walk.world.hero.tools.lamp, LampIs::Set);
    assert!((set.y - Y).abs() < 0.05, "{set}");
    walk.go(stick(0, -127), 100);
    assert_eq!(walk.world.hero.tools.lamp_at, set);
    press(&mut walk, button::USE);
    assert_eq!(walk.world.hero.tools.lamp, LampIs::Set, "out of reach");
    walk.until(NORTH, 200, |h| h.tools.offer.is_some());
    press(&mut walk, button::USE);
    assert_eq!(walk.world.hero.tools.lamp, LampIs::OnBelt);
}

#[test]
fn a_thrown_lamp_lands_ahead_and_burns() {
    let mut walk = Walk::new(0.0, 0.0);
    walk.go(held(STILL, button::GUARD), 5);
    walk.go(held(STILL, button::GUARD | button::LAMP), 2);
    walk.go(held(STILL, button::GUARD), 1);
    assert_eq!(walk.world.hero.act, Act::Throw);
    walk.until(STILL, 200, |h| h.tools.lamp == LampIs::Set);
    let at = walk.world.hero.tools.lamp_at;
    assert!((-14.0..-6.0).contains(&at.z), "{at}");
    assert!(walk.world.hero.lamp_on && (at.y - Y).abs() < 0.1);
}

#[test]
fn a_planted_parasol_holds_what_it_shades() {
    let mut walk = Walk::new(-175.0, 0.0);
    walk.go(STILL, 60);
    let before = walk.world.held.progress[3];
    assert!(before > 0, "the gate is on its way");
    let gate = walk.world.held.pose(&YARD.held[3], 3).0;
    let sun = walk.world.light.sun();
    // Before the gate, on the line to the sun.
    let foot = gate + sun * ((1.5 + Y - gate.y) / sun.y);
    walk.world.hero.tools.parasol = Some(foot.with_y(Y));
    walk.go(STILL, 8);
    let held = walk.world.held.progress[3];
    walk.go(STILL, 60);
    assert_eq!(walk.world.held.progress[3], held);
    walk.world.hero.tools.parasol = None;
    walk.go(STILL, 300);
    assert!(walk.world.flags.get(400), "open: its flag is set");
}

#[test]
fn plants_the_parasol_and_takes_it_back() {
    let mut walk = Walk::new(0.0, 0.0);
    press(&mut walk, button::PARASOL);
    let foot = walk.world.hero.tools.parasol.expect("planted");
    assert!((-1.3..-0.9).contains(&foot.z), "{foot}");
    walk.go(STILL, 40);
    assert!(!walk.go(held(STILL, button::GUARD), 3).tools.guards);
    press(&mut walk, button::PARASOL);
    assert_eq!(walk.world.hero.tools.parasol, None);
    walk.go(STILL, 40);
    assert!(walk.go(held(STILL, button::GUARD), 3).tools.guards);
}

#[test]
fn guards_in_front_dodges_in_time_and_is_hit_otherwise() {
    let mut walk = Walk::new(0.0, 0.0);
    let north = Vec3::new(0.0, Y, -2.0);
    walk.go(held(STILL, button::GUARD), 20);
    let hero = &mut walk.world.hero;
    assert_eq!(hero.strike_at(north, 1, 1.0, false), Struck::Guarded);
    assert!(hero.embers == EMBERS && hero.breath < BREATH - 2.0);
    assert_eq!(
        hero.strike_at(-north.with_y(-Y), 1, 1.0, false),
        Struck::Hit
    );
    assert_eq!((hero.act, hero.embers), (Act::Hurt, EMBERS - 1));
    assert_eq!(
        hero.strike_at(north, 1, 1.0, false),
        Struck::Missed,
        "mercy"
    );
    walk.until(STILL, 60, |h| h.act == Act::Ground);
    walk.go(STILL, 60);
    walk.go(held(stick(127, 0), button::DODGE), 1);
    let hero = walk.go(stick(127, 0), 6);
    assert_eq!(hero.act, Act::Dodge);
    assert_eq!(
        walk.world.hero.strike_at(north, 1, 1.0, false),
        Struck::Missed
    );
    let from = hero.pos.x;
    walk.until(STILL, 60, |h| h.act == Act::Ground);
    assert!(walk.world.hero.pos.x > from + 1.0);
}

#[test]
fn strikes_light_in_a_row_and_heavy_when_drawn_back() {
    let mut walk = Walk::new(0.0, 0.0);
    walk.go(STILL, 5);
    let forces = |walk: &mut Walk, down: u32| {
        walk.go(held(STILL, button::STRIKE), down);
        let mut found = None;
        for _ in 0..70 {
            if let Some(blow) = walk.tick(STILL).tools.blow {
                assert!(found.replace(blow).is_none(), "one tick only");
            }
        }
        found.expect("a blow")
    };
    let light = forces(&mut walk, 3);
    assert!(light.force == 1.0 && light.at.z < walk.world.hero.pos.z);
    let heavy = forces(&mut walk, 80);
    assert_eq!(heavy.force, 3.0);
    // Again and again while the key goes down in time.
    let mut hits = 0;
    for i in 0..100 {
        let down = if i % 10 < 5 { button::STRIKE } else { 0 };
        hits += u32::from(walk.tick(held(STILL, down)).tools.blow.is_some());
    }
    assert!((3..=5).contains(&hits), "{hits}");
}

#[test]
fn a_bell_gives_its_hour_when_its_warden_is_broken() {
    let mut walk = Walk::new(0.0, 301.6);
    let strike = |walk: &mut Walk| {
        walk.go(held(STILL, button::STRIKE), 3);
        walk.go(STILL, 60);
    };
    strike(&mut walk);
    assert!(!walk.world.flags.get(Hour::Noon.flag()));
    walk.world.flags.set(404, true);
    strike(&mut walk);
    assert!(walk.world.flags.get(Hour::Noon.flag()));
    assert!(walk.world.flags.get(flags::BELLS + Hour::Noon as u16));
}

#[test]
fn keeps_her_eyes_on_a_foe() {
    let mut walk = with_foe(Vec3::new(3.0, Y, -8.0));
    press(&mut walk, button::LOCK);
    assert_eq!(walk.world.hero.tools.lock, Some(3));
    let hero = walk.go(stick(-127, 0), 40);
    let to = Vec3::new(3.0, 0.0, -8.0) - hero.pos.with_y(0.0);
    let looks = Vec3::new(-hero.yaw.sin(), 0.0, -hero.yaw.cos());
    assert!(looks.dot(to.normalize()) > 0.97);
    walk.world.foes.list[3].act = longshadow::foes::act::BROKEN;
    walk.go(STILL, 1);
    assert_eq!(walk.world.hero.tools.lock, None);
}

#[test]
fn uses_what_is_near_and_wakes_where_she_rested() {
    let mut walk = Walk::new(0.0, 321.5);
    walk.go(STILL, 2);
    press(&mut walk, button::USE);
    assert!(walk.world.flags.get(405));
    walk.go(STILL, 40);
    assert_eq!(walk.world.hero.tools.offer, None, "it is done");
    let mut walk = Walk::new(10.0, 321.0);
    walk.world.hero.embers = 2;
    walk.go(STILL, 2);
    press(&mut walk, button::USE);
    walk.go(STILL, 80);
    assert_eq!(
        (walk.world.hero.embers, walk.world.hero.act),
        (EMBERS, Act::Ground)
    );
    walk.world.hero.pos = Vec3::new(50.0, Y, 300.0);
    walk.world.hero.hurt(9);
    walk.until(STILL, 300, |h| h.act == Act::Ground);
    assert!(walk.world.hero.pos.distance(Vec3::new(10.0, Y, 321.0)) < 0.2);
}

#[test]
fn lost_minutes_make_her_stronger() {
    let mut walk = Walk::new(0.0, 0.0);
    walk.world.flags.set(flags::BELLS + 3, true);
    for i in 0..6 {
        walk.world.flags.set(flags::MINUTES + i, true);
    }
    walk.world.hero.embers = 99;
    walk.world.hero.breath = 99.0;
    let hero = walk.go(STILL, 2);
    assert_eq!((hero.embers, hero.breath), (EMBERS + 1, BREATH + 2.0));
}

#[test]
fn a_lamp_wakes_a_wheel_and_the_wheel_a_lift() {
    let mut walk = Walk::new(-195.0, 3.0);
    walk.go(STILL, 60);
    assert!(!walk.world.held.awake[4] && !walk.world.flags.get(402));
    walk.world.hero.lamp_on = true;
    walk.go(STILL, 60);
    assert!(walk.world.held.awake[4] && walk.world.flags.get(402));
    assert_eq!(walk.world.held.progress[5], 0, "the lift needs its flag");
    walk.world.flags.set(401, true);
    walk.go(STILL, 60);
    assert!(walk.world.held.progress[5] > 0);
    walk.world.hero.lamp_on = false;
    walk.go(STILL, 10);
    let held = walk.world.held.progress;
    walk.go(STILL, 30);
    assert_eq!(
        (held[4], held[5]),
        (walk.world.held.progress[4], walk.world.held.progress[5])
    );
}

#[test]
fn a_lamp_of_the_place_burns_when_its_flag_is_set() {
    let mut walk = Walk::new(-190.0, 20.0);
    let p = YARD.lamps[0].at + Vec3::X * 3.0;
    let lit = |walk: &Walk| walk.world.light.lit(&YARD, p, &walk.world.lights(&YARD));
    assert!(!lit(&walk));
    walk.world.flags.set(403, true);
    assert!(lit(&walk));
}

#[test]
fn a_mirror_turned_by_hand_throws_the_sun_into_the_shade() {
    let mut walk = Walk::new(-195.0, 32.0);
    walk.go(STILL, 30);
    assert!(walk.world.held.awake[8] && !walk.world.held.awake[4]);
    let mut stick = held(STILL, button::USE);
    stick.x = 127;
    for _ in 0..200 {
        walk.tick(stick);
        if walk.world.held.awake[4] {
            break;
        }
    }
    assert!(walk.world.held.awake[4], "{}", walk.world.held.progress[8]);
}

#[test]
fn the_stick_turns_a_mirror_and_not_her_feet() {
    let mut walk = Walk::new(-195.0, 32.0);
    walk.go(STILL, 30);
    let (stood, was) = (walk.world.hero.pos, walk.world.held.progress[8]);
    let mut stick = held(STILL, button::USE);
    stick.x = 127;
    walk.go(stick, 400);
    assert!(walk.world.hero.pos.distance(stood) < 0.05);
    // 400 ticks of a turn of 14 seconds.
    let turned = was.wrapping_sub(walk.world.held.progress[8]);
    assert!(turned.abs_diff(31200) < 400, "{turned}");
}

#[test]
fn held_water_can_be_climbed_until_it_runs() {
    let mut walk = Walk::new(-198.0, 3.0);
    walk.until(NORTH, 120, |h| h.act == Act::Climb);
    walk.until(NORTH, 200, |h| h.pos.y > Y + 2.5);
    walk.world.hero.lamp_on = true;
    walk.until(STILL, 30, |h| h.act == Act::Air);
    let under = walk.go(STILL, 60);
    assert!(under.pos.z > 0.3, "{}", under.pos);
}

#[test]
fn a_stone_falls_in_the_light_and_hangs_again_later() {
    let mut walk = Walk::new(-186.0, 3.0);
    walk.world.hero.lamp_on = true;
    walk.go(STILL, 300);
    assert_eq!(walk.world.held.progress[7], u16::MAX);
    walk.world.hero.lamp_on = false;
    walk.world.flags.set(Hour::Noon.flag(), true);
    walk.world
        .command(&YARD, longshadow::Command::TurnTo(Hour::Noon));
    walk.go(STILL, u32::from(TURN));
    assert_eq!(walk.world.held.progress[7], u16::MAX, "not before her eyes");
    walk.world.hero.pos = Vec3::new(-90.0, Y, 30.0);
    walk.world
        .command(&YARD, longshadow::Command::TurnTo(Hour::Held));
    walk.go(STILL, 5);
    // The sun may have it again already.
    assert!(walk.world.held.progress[7] < 10_000);
}

#[test]
fn a_stone_that_falls_on_her_hurts() {
    let mut walk = Walk::new(-186.0, 0.3);
    walk.world.hero.lamp_on = true;
    walk.go(STILL, 260);
    assert_eq!(walk.world.hero.embers, EMBERS - 1);
}

#[test]
fn a_leaf_turns_to_the_sun() {
    let mut walk = Walk::new(-230.0, 5.0);
    walk.go(STILL, 900);
    let (_, turn) = walk.world.held.pose(&YARD.held[9], 9);
    let faces = turn * Vec3::Y;
    let sun = walk.world.light.sun();
    assert!(
        faces
            .with_y(0.0)
            .normalize()
            .dot(sun.with_y(0.0).normalize())
            > 0.99
    );
}

#[test]
fn a_shut_gate_throws_a_shadow() {
    let walk = Walk::new(-120.0, 5.0);
    let sun = walk.world.light.sun();
    let p = YARD.held[1].at - sun * 3.0;
    let lights = walk.world.lights(&YARD);
    assert!(!walk.world.light.lit(&YARD, p, &lights));
    assert!(walk.world.light.lit(&YARD, p, &Default::default()));
}

/// `cargo test --release -p longshadow --test tools cost -- --ignored --nocapture`: at most 100 us a tick.
#[test]
#[ignore = "measures time"]
fn cost_of_256_held_things() {
    use longshadow::{
        World,
        held::{Held, Kind},
    };
    use netplay::{Game, MAX_SEATS, Turn};
    for all_near in [false, true] {
        let mut valley = World::level();
        let kinds = [
            Kind::Rock,
            Kind::Wheel,
            Kind::Gate,
            Kind::Lift,
            Kind::Leaf,
            Kind::Mirror,
        ];
        valley.held = (0..256)
            .map(|i| {
                let far = if all_near { 6.0 } else { 100.0 };
                let (x, z) = (
                    -420.0 + (i % 16 - 8) as f32 * far,
                    420.0 + (i / 16 - 8) as f32 * far,
                );
                let at = Vec3::new(x, valley.land.height(x, z) + 1.5, z);
                Held::new(kinds[i as usize % 6], at, Vec3::splat(2.0), 5.0)
            })
            .collect();
        let mut world = World::new(1, 0);
        world.join(&valley, 0);
        let start = std::time::Instant::now();
        for tick in 0..2000 {
            world.step(&valley, &Turn::new(tick, &[NORTH; MAX_SEATS]));
        }
        println!("near: {all_near}, {:?} a tick", start.elapsed() / 2000);
    }
}

#[test]
fn a_lever_is_always_on_one_side() {
    let mut walk = Walk::new(20.0, 321.0);
    let sides = |walk: &Walk| [406, 407].map(|f| walk.world.flags.get(f));
    for expects in [[true, false], [false, true], [true, false]] {
        walk.go(STILL, 40);
        press(&mut walk, button::USE);
        assert_eq!(sides(&walk), expects);
    }
}

#[test]
fn a_thrown_lamp_strikes_a_foe() {
    let mut walk = with_foe(Vec3::new(0.0, Y, -6.0));
    press(&mut walk, button::LOCK);
    walk.go(held(STILL, button::GUARD), 5);
    walk.go(held(STILL, button::GUARD | button::LAMP), 2);
    walk.until(held(STILL, button::GUARD), 100, |h| h.tools.blow.is_some());
    walk.until(STILL, 100, |h| h.tools.lamp == LampIs::Set);
    assert!(walk.world.hero.tools.lamp_at.z > -7.5);
}

#[test]
fn the_parasol_breaks_a_fall_without_breath() {
    let mut walk = Walk::above(0.0, 50.0, 0.0);
    walk.world.hero.breath = 0.0;
    walk.world.hero.spent = true;
    walk.go(held(STILL, button::PARASOL), 1);
    walk.until(STILL, 1200, |h| h.act == Act::Ground);
    assert_eq!(walk.world.hero.embers, EMBERS);
}

#[test]
fn a_mirror_goes_out_at_midnight() {
    let mut walk = Walk::new(-190.0, 40.0);
    walk.go(STILL, 20);
    assert!(walk.world.held.awake[8]);
    walk.world.light = longshadow::light::Light {
        to: Hour::Midnight,
        ..Default::default()
    };
    walk.go(STILL, 20);
    assert!(!walk.world.held.awake[8]);
}

#[test]
fn a_loaded_lamp_still_rides_its_lift() {
    use longshadow::World;
    use netplay::{Game, Reader, Writer};
    let mut walk = Walk::new(-100.0, 5.0);
    let lift = YARD.held[0].at;
    walk.world.hero.lamp_on = true;
    walk.world.hero.tools.lamp = LampIs::Set;
    walk.world.hero.tools.lamp_at = lift + Vec3::Y * 0.1;
    let mut buf = [0; netplay::wire::MAX_STATE];
    let mut w = Writer::new(&mut buf);
    walk.world.write(None, &mut w);
    let n = w.finish().expect("fits");
    walk.world = World::read(None, &mut Reader(&buf[..n])).expect("reads");
    walk.go(STILL, 200);
    assert!(walk.world.hero.tools.lamp_at.y > Y + 3.0);
}

#[test]
fn planting_again_and_again_is_no_shield() {
    let mut walk = Walk::new(0.0, 0.0);
    press(&mut walk, button::PARASOL);
    assert_eq!(walk.world.hero.act, Act::Reach);
    let from = Vec3::new(0.0, Y, -2.0);
    assert_eq!(walk.world.hero.strike_at(from, 1, 1.0, false), Struck::Hit);
}
