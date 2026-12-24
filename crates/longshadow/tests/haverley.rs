//! Every puzzle of Haverley, played or at least solved in the simulation.
use longshadow::{
    Command, Valley, World, button,
    flags::{MASONS, MILL_WHEEL, MINUTES, TOOLS, WALL_STONES},
    held::Kind,
    hero::{Act, Hero},
    light::{Hour, TURN},
    places::kit::part,
};
use netplay::{Game, Input, MAX_SEATS, Turn, glam::Vec3};
use std::sync::LazyLock;

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

struct Play {
    world: World,
    tick: u32,
}

impl Play {
    fn at(p: Vec3) -> Self {
        let mut world = World::new(1, 0);
        world.join(&VALLEY, 0);
        (0..3).for_each(|t| world.command(&VALLEY, Command::SetFlag(TOOLS + t)));
        let mut play = Self { world, tick: 0 };
        play.put(p);
        play
    }
    fn put(&mut self, p: Vec3) {
        let lamp = self.world.hero.lamp_on;
        self.world.hero = Hero::at(&VALLEY.land, p.x, p.z);
        self.world.hero.pos.y = p.y;
        self.world.hero.lamp_on = lamp;
    }
    fn go(&mut self, buttons: u16, ticks: u32) {
        for _ in 0..ticks {
            self.tick += 1;
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0].buttons = buttons;
            self.world.step(&VALLEY, &Turn::new(self.tick, &inputs));
        }
    }
    fn turn(&mut self, hour: Hour) {
        self.world.flags.set(hour.flag(), true);
        self.world.command(&VALLEY, Command::TurnTo(hour));
        self.go(0, u32::from(TURN) + 20);
    }
    fn has(&self, flag: u16) -> bool {
        self.world.flags.get(flag)
    }
}

fn wheel() -> Vec3 {
    let wheel = VALLEY.held.iter().find(|h| h.sets == Some(139));
    wheel.expect("the mill's wheel").at
}
fn minute(i: u16) -> Vec3 {
    let found = VALLEY
        .parts
        .iter()
        .find(|p| p.kind == part::MINUTE && p.style == u32::from(i));
    found.expect("a minute").at
}

#[test]
fn a_lamp_wakes_the_wheel_in_the_mills_shade() {
    let hub = wheel();
    let mut play = Play::at(hub + Vec3::new(2.4, 0.0, 2.0) - Vec3::Y * 2.4);
    play.go(0, 60);
    assert!(!play.has(MILL_WHEEL), "it stands in its own shade");
    play.world.hero.lamp_on = true;
    play.go(0, 60);
    assert!(play.has(MILL_WHEEL));
    // For good, as far as Bram is concerned.
    play.world.hero.lamp_on = false;
    play.go(0, 60);
    assert!(play.has(MILL_WHEEL));
}

#[test]
fn the_stones_leave_by_wheel_or_by_hand() {
    let hub = wheel();
    let mut play = Play::at(hub + Vec3::new(2.4, -2.4, 2.0));
    play.world.hero.lamp_on = true;
    play.go(0, 1200);
    assert!(!play.has(WALL_STONES), "Bram has not agreed");
    play.world.flags.set(MASONS, true);
    play.go(0, 1000);
    assert!(play.has(WALL_STONES));

    let spot = VALLEY
        .spots
        .iter()
        .find(|s| s.needs == Some(133))
        .expect("a crank");
    let mut play = Play::at(spot.at - Vec3::Y);
    play.world.flags.set(MASONS, true);
    for times in 1..=3 {
        assert!(!play.has(WALL_STONES), "after {times}");
        play.go(0, 400);
        play.go(button::USE, 2);
        assert!(play.world.hero.breath < 2.0, "it takes all her breath");
    }
    play.go(0, 20);
    assert!(play.has(WALL_STONES));
}

#[test]
fn steam_opens_the_way_to_the_first_minute() {
    let kettle = VALLEY
        .held
        .iter()
        .find(|h| h.sets == Some(137))
        .expect("a kettle");
    let lid = VALLEY
        .held
        .iter()
        .position(|h| h.needs == Some(137))
        .expect("a trapdoor");
    let ladder = VALLEY.held[lid].at;
    let mut play = Play::at(kettle.at.lerp(ladder, 0.45) - Vec3::Y * 0.6);
    play.go(0, 300);
    assert_eq!(play.world.held.progress[lid], 0);
    play.world.hero.lamp_on = true;
    play.go(0, 600);
    assert_eq!(play.world.held.progress[lid], u16::MAX, "the hatch is open");
    // Up through the hatch she climbs.
    play.put(minute(0) + Vec3::new(0.0, 0.1, 0.0));
    play.go(0, 30);
    assert!(
        play.has(MINUTES) && play.world.hero.pos.y > ladder.y - 0.3,
        "the loft carries her"
    );
}

#[test]
fn the_cat_follows_the_sun() {
    let cats: Vec<_> = VALLEY
        .parts
        .iter()
        .filter(|p| p.kind == part::OWN && p.style & 15 == 5)
        .collect();
    assert_eq!(cats.len(), 4);
    let mut play = Play::at(cats[0].at + Vec3::X);
    play.go(0, 60);
    assert!(!play.has(134), "she sleeps in the sun");
    for (i, cat) in cats[..3].iter().enumerate() {
        play.put(cat.at + Vec3::new(0.5, 0.0, 0.0));
        play.go(0, 2);
        // The canopy between her and the sun.
        let sun = play.world.light.sun();
        let foot = cat.at + sun * (1.2 / sun.y) - Vec3::Y * 0.9;
        play.world.hero.tools.parasol = Some(foot);
        play.go(0, 3);
        assert!(play.has(134 + i as u16), "roof {i}");
        play.world.hero.tools.parasol = None;
    }
    // The barn's door swings only in light.
    let door = VALLEY
        .held
        .iter()
        .position(|h| h.needs == Some(136))
        .expect("a door");
    play.put(cats[3].at);
    play.go(0, 200);
    assert_eq!(
        play.world.held.progress[door], 0,
        "in shade at twenty to five"
    );
    play.world.hero.lamp_on = true;
    play.go(0, 200);
    assert_eq!(play.world.held.progress[door], u16::MAX);
}

#[test]
fn only_the_morning_lines_up_the_sheets() {
    let slab = minute(2);
    for hour in [
        Hour::Six,
        Hour::Noon,
        Hour::Dusk,
        Hour::Midnight,
        Hour::Held,
        Hour::Nine,
    ] {
        let mut play = Play::at(slab + Vec3::new(6.0, 0.0, 6.0));
        if hour != Hour::Held {
            play.turn(hour);
        }
        play.go(0, 200);
        let morning = matches!(hour, Hour::Six | Hour::Nine);
        assert_eq!(play.has(138), morning, "{hour:?}");
    }
}

#[test]
fn nobody_starts_inside_a_wall() {
    let mut play = Play::at(Vec3::new(-420.0, VALLEY.land.height(-420.0, 420.0), 420.0));
    play.go(0, 60);
    assert_eq!(play.world.hero.act, Act::Ground);
    assert!(VALLEY.held.iter().filter(|h| h.kind == Kind::Gate).count() >= 5);
}
