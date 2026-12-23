use longshadow::{
    Command, Valley, World, button,
    held::Kind,
    hero::Act,
    light::{Glow, Hour, Lights, TURN},
    map,
};
use netplay::{Game, Input, MAX_SEATS, Reader, Turn, Writer, glam::Vec3};
use std::sync::LazyLock;

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

fn start(place: u32) -> World {
    let mut world = World::new(1, place);
    world.join(&VALLEY, 0);
    world
}

fn run(world: &mut World, input: Input, ticks: u32) {
    for tick in 1..=ticks {
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input;
        world.step(&VALLEY, &Turn::new(tick, &inputs));
    }
}

/// Raw yaw towards x, z.
fn towards(world: &World, x: f32, z: f32) -> u16 {
    let d = Vec3::new(x, 0.0, z) - world.hero.pos;
    ((-d.x).atan2(-d.z).rem_euclid(std::f32::consts::TAU) / std::f32::consts::TAU * 65536.0) as u16
}

#[test]
fn places_are_level_and_dry() {
    for p in map::PLACES {
        assert!(VALLEY.land.normal(p.x, p.z).y > 0.95, "{}", p.name);
        assert!(VALLEY.land.water(p.x, p.z).is_none(), "{}", p.name);
    }
    assert!(VALLEY.land.water(map::LAKE.x, map::LAKE.y).is_some());
    assert!(VALLEY.land.water(150.0, 1000.0).is_some());
}

#[test]
fn a_ray_stops_at_the_ground() {
    let from = Vec3::new(-420.0, 300.0, 420.0);
    let t = VALLEY.ray(None, from, Vec3::NEG_Y, 500.0);
    assert!((from.y - t - VALLEY.land.height(from.x, from.z)).abs() < 0.1);
}

#[test]
fn tam_walks_from_home_towards_the_needle() {
    let mut world = start(0);
    for _ in 0..60 {
        let yaw = towards(&world, 0.0, 46.0);
        run(
            &mut world,
            Input {
                y: 127,
                yaw,
                ..Input::default()
            },
            60,
        );
        let p = world.hero.pos;
        assert!(p.is_finite() && p.y >= VALLEY.land.height(p.x, p.z) - 0.01);
    }
    let start = Vec3::new(-420.0, 0.0, 420.0);
    assert!(
        world.hero.pos.with_y(0.0).distance(start) > 150.0,
        "{:?}",
        world.hero
    );
}

#[test]
fn jumps_and_comes_down_again() {
    let mut world = start(0);
    run(&mut world, Input::default(), 10);
    run(
        &mut world,
        Input {
            buttons: button::JUMP,
            ..Input::default()
        },
        5,
    );
    assert_eq!(world.hero.act, Act::Air);
    run(&mut world, Input::default(), 90);
    assert_eq!(world.hero.act, Act::Ground);
}

#[test]
fn an_hour_needs_its_bell() {
    let mut world = start(0);
    world.command(&VALLEY, Command::TurnTo(Hour::Noon));
    assert!(!world.light.turning());
    world.command(&VALLEY, Command::SetFlag(Hour::Noon.flag()));
    world.command(&VALLEY, Command::TurnTo(Hour::Noon));
    run(&mut world, Input::default(), TURN.into());
    assert!(!world.light.turning() && world.light.sun().y > 0.7);
}

#[test]
fn the_needle_holds_what_is_in_its_shadow_until_the_light_turns() {
    let mut world = start(1);
    run(&mut world, Input::default(), 60);
    let slot = (0..VALLEY.held.len())
        .find(|&i| {
            let thing = &VALLEY.held[i];
            thing.kind == Kind::Rock && thing.needs.is_none() && thing.travel.y < -20.0
        })
        .expect("a rock hangs in the shadow");
    let hung = world.held.pose(&VALLEY.held[slot], slot).0;
    assert_eq!(hung, VALLEY.held[slot].at, "in shade it hangs");
    let sallow = map::PLACES[5];
    let y = VALLEY.land.height(sallow.x, sallow.z) + 1.0;
    let p = Vec3::new(sallow.x, y, sallow.z);
    assert!(
        !world.light.lit(&VALLEY, p, &Lights::default()),
        "the Quarter lies in the shadow"
    );
    assert!(
        world.light.lit(&VALLEY, p, &Glow::lamp(p).into()),
        "a lamp wakes it"
    );
    world.flags.set(Hour::Noon.flag(), true);
    world.command(&VALLEY, Command::TurnTo(Hour::Noon));
    run(&mut world, Input::default(), 400);
    assert!(
        world.held.pose(&VALLEY.held[slot], slot).0.y < hung.y - 1.0,
        "in the light it falls"
    );
}

#[test]
fn a_save_brings_everything_back() {
    let mut world = start(0);
    world.command(&VALLEY, Command::SetFlag(300));
    run(
        &mut world,
        Input {
            y: 127,
            ..Input::default()
        },
        200,
    );
    let mut buf = [0; netplay::wire::MAX_STATE];
    let mut w = Writer::new(&mut buf);
    world.write(None, &mut w);
    let n = w.finish().expect("fits into a packet");
    let back = World::read(None, &mut Reader(&buf[..n])).expect("reads");
    assert_eq!((back.hero.pos, back.flags), (world.hero.pos, world.flags));
    assert!(World::read(None, &mut Reader(&[1, 2, 3])).is_none());
}

#[test]
fn a_bot_crosses_the_valley() {
    use longshadow::hero::bot::head_for;
    // Up to the Needle, down into the Quarter, from the coast home, and through the lake.
    for (from, to) in [(0, 1), (1, 5), (7, 0), (0, 3)] {
        let mut world = start(from);
        for tool in 0..3 {
            world.command(&VALLEY, Command::SetFlag(longshadow::flags::TOOLS + tool));
        }
        let goal = map::PLACES[to];
        let there = (1..60 * 420).any(|tick| {
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = head_for(&world.hero, &VALLEY, goal.x, goal.z, tick);
            world.step(&VALLEY, &Turn::new(tick, &inputs));
            let p = world.hero.pos;
            assert!(p.is_finite());
            (p.x - goal.x).hypot(p.z - goal.z) < goal.flat
        });
        assert!(there, "{from} to {}: {:?}", goal.name, world.hero);
    }
}

#[test]
fn streams_run_down_the_valley() {
    let land = &VALLEY.land;
    let (mut seen, mut still) = (0, 0);
    for pair in land.banks.windows(2) {
        let at = pair[0].at;
        // Where two streams meet, the nearest point may belong to the other.
        if pair[1].first || !pair[0].wet || land.water(at.x, at.y) != Some(pair[0].level) {
            continue;
        }
        let way = land.flow(at.x, at.y);
        if way.length() < 0.5 {
            // The tarn and the lake stand still.
            still += 1;
            continue;
        }
        assert!(way.dot((pair[1].at - at).normalize()) > 0.5, "{at}");
        seen += 1;
    }
    assert!(seen > 100 && still < seen / 10, "{seen} {still}");
    assert_eq!(land.flow(-900.0, -900.0), Default::default());
}

#[test]
fn no_sun_counts_in_the_quarter_until_the_hour_strikes() {
    let shadow = Vec3::new(620.0, 0.0, -166.0).normalize();
    let side = Vec3::new(-shadow.z, 0.0, shadow.x);
    let mut suns = 0;
    for (far, off) in (330..=465)
        .step_by(15)
        .flat_map(|far| [-18.0, 0.0, 18.0].map(|off| (far as f32, off)))
    {
        let p = shadow * far + side * off;
        for up in [1.0, 40.0] {
            let p = p.with_y(VALLEY.land.height(p.x, p.z) + up);
            assert!(map::quarter(p), "{p}");
            for hour in 0..5 {
                let to = Hour::from_u8(hour).expect("an hour");
                let light = longshadow::light::Light {
                    to,
                    ..Default::default()
                };
                assert!(!light.lit(&VALLEY, p, &Lights::default()), "{p} {to:?}");
                assert!(light.lit(&VALLEY, p, &Glow::lamp(p).into()));
                let mut free = Lights::default();
                free.struck = true;
                suns += u32::from(light.lit(&VALLEY, p, &free));
            }
        }
    }
    assert!(suns > 100, "{suns}");
    // The hanging slope is held too, or it would fall at noon; the stones at the Needle's foot are not.
    assert!(map::quarter(Vec3::new(500.0, 0.0, -330.0)));
    assert!(!map::quarter(Vec3::new(40.0, 0.0, -10.0)));
}
