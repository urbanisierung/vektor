//! Rivers, brooks and falls that stand while no light reaches them.

use longshadow::{
    Valley, World, flags,
    hero::{Act, Hero, LampIs},
    light::{Hour, Light},
    runs::Stretch,
};
use netplay::{Game, Input, MAX_SEATS, Turn, glam::Vec3};
use std::{f32::consts::TAU, sync::LazyLock};

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

struct Walk {
    world: World,
    tick: u32,
}

impl Walk {
    fn new(at: Vec3, hour: Hour) -> Self {
        let mut world = World::new(1, 0);
        world.join(&VALLEY, 0);
        world.light = Light {
            to: hour,
            ..Light::default()
        };
        world.hero = Hero::new(at);
        world.flags.set(flags::TOOLS, true);
        Self { world, tick: 0 }
    }
    fn go(&mut self, way: Vec3, buttons: u16, ticks: u32) -> Hero {
        for _ in 0..ticks {
            self.tick += 1;
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = Input {
                y: if way == Vec3::ZERO { 0 } else { 127 },
                buttons,
                yaw: (libm::atan2f(-way.x, -way.z) / TAU * 65536.0) as i32 as u16,
                ..Input::default()
            };
            self.world.step(&VALLEY, &Turn::new(self.tick, &inputs));
        }
        self.world.hero
    }
}

fn point(i: usize) -> Vec3 {
    let b = &VALLEY.land.banks[i];
    Vec3::new(b.at.x, b.level, b.at.y)
}

/// Deep, level stretches of the river, and their middle on the water.
fn deep() -> impl Iterator<Item = (usize, Vec3)> {
    let list = VALLEY.streams.list.iter().enumerate();
    list.filter(|(_, s)| s.ice.is_none() && s.to - s.from == 10)
        .map(|(i, s)| (i, point(s.from + 4)))
        .filter(|(i, p)| {
            let near = [-4.0, 0.0, 4.0];
            let deep = |x: f32, z: f32| {
                let water = VALLEY.streams.at(&VALLEY.land, p.x + x, p.z + z);
                water.is_some_and(|w| w.1 - VALLEY.land.height(p.x + x, p.z + z) > 1.3)
            };
            let calm = VALLEY.streams.list[i + 1].ice.is_none() && p.y > 1.0;
            calm && near
                .iter()
                .filter(|d| deep(**d, 0.0) || deep(0.0, **d))
                .count()
                == 3
        })
}

#[test]
fn water_stands_in_shade_and_all_of_it_at_midnight() {
    let all = VALLEY.streams.list.len();
    let standing = |hour| {
        let mut walk = Walk::new(Vec3::ZERO, hour);
        walk.go(Vec3::ZERO, 0, 1);
        let runs = walk.world.held.runs;
        (0..all).filter(|i| runs.stands(*i)).count()
    };
    let (held, noon, night) = (
        standing(Hour::Held),
        standing(Hour::Noon),
        standing(Hour::Midnight),
    );
    println!("of {all} stretches {held} stand at the held hour, {noon} at noon");
    assert_eq!(night, all);
    assert!(noon < held && held < all && held > all / 20);
}

#[test]
fn held_water_carries_her_and_does_not_pull() {
    let mut tried = 0;
    for (i, at) in deep().step_by(5) {
        let mut walk = Walk::new(at, Hour::Midnight);
        let rests = walk.go(Vec3::ZERO, 0, 60);
        assert_eq!(rests.act, Act::Ground, "stretch {i} at {at}");
        assert!(rests.pos.distance(at) < 0.1, "{at} {}", rests.pos);
        let next = point(VALLEY.streams.list[i].from + 7);
        let way = (next - at).with_y(0.0).normalize();
        let walks = walk.go(way, 0, 60);
        assert!((walks.pos - at).dot(way) > 3.0, "{at} {}", walks.pos);
        tried += 1;
    }
    assert!(tried > 4, "{tried}");
}

#[test]
fn a_lamp_frees_the_water_and_it_closes_again() {
    let (_, at) = deep().next().expect("deep water");
    let mut walk = Walk::new(at, Hour::Midnight);
    walk.go(Vec3::ZERO, 0, 30);
    walk.world.hero.lamp_on = true;
    let swims = walk.go(Vec3::ZERO, 0, 60);
    assert_eq!(swims.act, Act::Swim, "{at} {}", swims.pos);
    let drifts = walk.go(Vec3::ZERO, 0, 60);
    assert!(drifts.pos.distance(swims.pos) > 0.5, "the river pulls");
    walk.world.hero.lamp_on = false;
    let stands = walk.go(Vec3::ZERO, 0, 20);
    assert_eq!(stands.act, Act::Ground);
    let level = VALLEY.streams.at(&VALLEY.land, stands.pos.x, stands.pos.z);
    assert!((stands.pos.y - level.expect("water").1).abs() < 0.05);
}

#[test]
fn a_lamp_set_down_on_held_water_comes_back() {
    let (_, at) = deep().next().expect("deep water");
    let mut walk = Walk::new(at, Hour::Midnight);
    walk.world.hero.lamp_on = true;
    walk.world.hero.tools.lamp = LampIs::Set;
    walk.world.hero.tools.lamp_at = at;
    walk.go(Vec3::ZERO, 0, 20);
    assert_eq!(walk.world.hero.tools.lamp, LampIs::OnBelt);
}

#[test]
fn held_falls_can_be_climbed_and_let_her_go_when_they_run() {
    let falls: Vec<&Stretch> = VALLEY
        .streams
        .list
        .iter()
        .filter(|s| s.ice.is_some())
        .collect();
    let mut stuck = Vec::new();
    for fall in &falls {
        let (lip, foot) = (point(fall.from), point(fall.from + 1));
        let way = (lip - foot).with_y(0.0).normalize();
        let mut walk = Walk::new(foot - way * 4.0, Hour::Midnight);
        walk.world.hero.pos.y = VALLEY
            .land
            .height(walk.world.hero.pos.x, walk.world.hero.pos.z)
            .max(foot.y);
        let mut climbed = false;
        let top = (0..1200).any(|_| {
            let hero = walk.go(way, 0, 1);
            climbed |= hero.act == Act::Climb;
            hero.pos.y > lip.y - 0.1 && hero.act == Act::Ground
        });
        let high = lip.y - foot.y;
        if !top || (high > 3.0 && !climbed) {
            stuck.push((lip, high, walk.world.hero.pos, walk.world.hero.act));
        }
    }
    println!(
        "{} of {} falls, not {stuck:?}",
        falls.len() - stuck.len(),
        falls.len()
    );
    assert!(stuck.is_empty());

    let high = falls
        .iter()
        .find(|f| point(f.from).y - point(f.from + 1).y > 8.0);
    let fall = high.expect("a high one");
    let (lip, foot) = (point(fall.from), point(fall.from + 1));
    let way = (lip - foot).with_y(0.0).normalize();
    let mut walk = Walk::new(foot - way * 4.0, Hour::Midnight);
    let up = (0..900).any(|_| {
        let hero = walk.go(way, 0, 1);
        hero.act == Act::Climb && hero.pos.y > foot.y + 3.0
    });
    assert!(up);
    let hung = walk.world.hero.pos;
    walk.world.hero.lamp_on = true;
    let falls = walk.go(Vec3::ZERO, 0, 30).pos;
    assert!(hung.distance(falls) > 0.4, "{hung} {falls}");
}
