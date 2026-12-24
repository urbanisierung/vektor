//! Plays the puzzles of the eastern places in the real valley, with real keys.
use longshadow::{
    Command, Valley, World, button, flags,
    hero::{Hero, facing},
    light::Hour,
    places::{burn, needle, sallow, stair},
};
use netplay::{Game, Input, MAX_SEATS, Turn, glam::Vec3};
use std::{f32::consts::TAU, sync::LazyLock};

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

struct Play {
    world: World,
    tick: u32,
}

impl Play {
    fn new(at: Vec3) -> Self {
        let mut world = World::new(1, 0);
        world.join(&VALLEY, 0);
        for tool in 0..3 {
            world.flags.set(flags::TOOLS + tool, true);
        }
        let mut play = Self { world, tick: 0 };
        play.put(at);
        play
    }
    /// Sets her down there, rested.
    fn put(&mut self, at: Vec3) -> &mut Self {
        let tools = self.world.hero.tools;
        self.world.hero = Hero::new(at);
        self.world.hero.tools = tools;
        self.wait(20)
    }
    fn step(&mut self, input: Input) {
        self.tick += 1;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input;
        self.world.step(&VALLEY, &Turn::new(self.tick, &inputs));
    }
    fn wait(&mut self, ticks: u32) -> &mut Self {
        for _ in 0..ticks {
            self.step(Input::default());
        }
        self
    }
    fn press(&mut self, buttons: u16) -> &mut Self {
        self.step(Input {
            buttons,
            ..Input::default()
        });
        self.wait(30)
    }
    fn hour(&mut self, hour: Hour) -> &mut Self {
        self.world.flags.set(hour.flag(), true);
        self.world.command(&VALLEY, Command::TurnTo(hour));
        self.wait(200)
    }
    fn lamp(&mut self, on: bool) -> &mut Self {
        if self.world.hero.lamp_on != on {
            self.press(button::LAMP);
        }
        assert_eq!(self.world.hero.lamp_on, on);
        self
    }
    fn towards(&self, to: Vec3) -> Input {
        let way = (to - self.world.hero.pos).with_y(0.0);
        let near = way.length() < 0.8;
        Input {
            y: if near { 60 } else { 127 },
            yaw: (facing(way).rem_euclid(TAU) / TAU * 65536.0) as i32 as u16,
            ..Input::default()
        }
    }
    /// Walks (or climbs) there, or says where it ended.
    fn go(&mut self, to: Vec3) -> &mut Self {
        for _ in 0..60 * 25 {
            let d = to - self.world.hero.pos;
            if d.with_y(0.0).length() < 0.45 && d.y.abs() < 1.2 {
                return self;
            }
            let input = self.towards(to);
            self.step(input);
        }
        panic!("wanted {to}, stands at {:?}", self.world.hero);
    }
    fn has(&self, flag: u16) -> bool {
        self.world.flags.get(flag)
    }
    fn index(&self, sets: u16) -> usize {
        VALLEY
            .held
            .iter()
            .position(|h| h.sets == Some(sets))
            .expect("there is one")
    }
    fn strike(&mut self) -> &mut Self {
        self.press(button::STRIKE).wait(60)
    }
}

fn needle_at(p: Vec3) -> Vec3 {
    p + Vec3::Y * (VALLEY.land.height(0.0, 0.0) - 0.15)
}

#[test]
fn the_needle_opens_with_the_first_bell_and_is_climbed_to_the_top() {
    let mut p = Play::new(Vec3::new(0.0, 97.0, 28.0));
    p.wait(300);
    let inside = needle_at(Vec3::new(0.0, 0.15, 5.0));
    let shut = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        p.go(inside);
    }));
    assert!(shut.is_err(), "the door is shut");
    p.put(Vec3::new(0.0, 97.0, 28.0));
    p.world.flags.set(flags::BELLS + 2, true);
    p.wait(300).go(inside);
    for i in 0..=needle::LANDINGS[0] {
        p.go(needle_at(needle::corner(i)));
    }
    assert!(p.has(flags::LANDINGS));
    for i in 7..=8 {
        p.go(needle_at(needle::corner(i)));
    }
    // The lift: on to it, the lamp lit, off on the other side.
    let lift = VALLEY
        .held
        .iter()
        .position(|h| {
            h.travel.length() > 10.0 && h.at.x.abs() < 5.0 && h.travel.y > 5.0 && h.at.z.abs() < 9.0
        })
        .expect("the weight in the shaft");
    let on = p.world.held.pose(&VALLEY.held[lift], lift).0;
    p.go(on).lamp(true);
    for _ in 0..60 * 9 {
        p.step(Input::default());
        let done = f32::from(p.world.held.progress[lift]) / 65535.0;
        if (0.47..0.53).contains(&done) {
            break;
        }
    }
    p.lamp(false);
    p.go(needle_at(needle::corner(10)))
        .go(needle_at(needle::corner(11)));
    assert!(p.has(flags::LANDINGS + 1));
    for i in 12..=16 {
        p.go(needle_at(needle::corner(i)));
    }
    // Out through the breach, over what hangs there, in again.
    let steps: Vec<Vec3> = VALLEY
        .held
        .iter()
        .filter(|h| h.time == 3.4 && h.size.y > 1.0)
        .map(|h| h.at + Vec3::Y * h.size.y * 0.5)
        .collect();
    let (from, to) = (needle::corner(16), needle::corner(17));
    let mut way: Vec<Vec3> = steps
        .into_iter()
        .filter(|s| (needle_at(from).y - 1.0..needle_at(to).y + 0.7).contains(&s.y))
        .collect();
    way.sort_by(|a, b| b.z.total_cmp(&a.z));
    for s in way {
        p.go(s);
    }
    for i in 17..=needle::FLIGHTS {
        p.go(needle_at(needle::corner(i)));
    }
    assert!(p.has(flags::LANDINGS + 2));
    let oda = needle_at(Vec3::new(2.0, needle::HALL, 0.0));
    p.go(oda);
}

#[test]
fn everybody_in_sallow_is_held_at_every_hour() {
    let f = sallow::frame(&VALLEY.land);
    let mut p = Play::new(f.out(Vec3::new(-90.0, 2.0, 0.0)));
    for hour in [Hour::Held, Hour::Six, Hour::Nine, Hour::Noon, Hour::Dusk] {
        p.hour(hour);
        for x in (-90..16).step_by(6) {
            let at = f.out(Vec3::new(x as f32, 1.0, 0.0));
            let at = at.with_y(VALLEY.land.height(at.x, at.z) + 1.0);
            let lights = p.world.lights(&VALLEY);
            assert!(!p.world.light.lit(&VALLEY, at, &lights), "{hour:?} {x}");
        }
    }
}

#[test]
fn a_lamp_drops_the_rock_and_clears_the_road() {
    let f = sallow::frame(&VALLEY.land);
    let i = Play::new(Vec3::ZERO).index(flags::ROAD_CLEAR);
    let rock = VALLEY.held[i];
    let mut p = Play::new(f.out(Vec3::new(sallow::HEAP.0 - 12.0, 0.0, 0.0)));
    assert!(!p.has(flags::ROAD_CLEAR));
    // From the crag beside it.
    p.put(rock.at - f.turn() * Vec3::new(0.0, 3.0, 3.6))
        .wait(60);
    assert!(!p.has(flags::ROAD_CLEAR));
    p.lamp(true).wait(200);
    assert!(p.has(flags::ROAD_CLEAR));
    p.wait(200);
    let beyond = f.out(Vec3::new(sallow::HEAP.0 + 9.0, 0.0, 0.0));
    p.lamp(false)
        .put(f.out(Vec3::new(sallow::HEAP.0 - 9.0, 1.0, 5.0)))
        .go(beyond.with_y(VALLEY.land.height(beyond.x, beyond.z)));
}

#[test]
fn the_bridge_needs_planks_and_then_carries() {
    let f = sallow::frame(&VALLEY.land);
    let at = |x: f32| {
        let p = f.out(Vec3::new(x, 0.0, 0.0));
        p.with_y(VALLEY.land.height(p.x, p.z))
    };
    let mut p = Play::new(at(sallow::BRIDGE.0 - 2.0));
    p.press(button::USE);
    assert!(!p.has(flags::BRIDGE), "no planks yet");
    p.world.flags.set(flags::PLANKS, true);
    p.press(button::USE);
    assert!(p.has(flags::BRIDGE));
    p.wait(240).go(at(sallow::BRIDGE.1 + 3.0));
}

#[test]
fn a_lamp_hangs_on_a_post_only_if_somebody_gave_one() {
    let f = sallow::frame(&VALLEY.land);
    let post = |i: usize| {
        let (x, z) = sallow::POSTS[i];
        let p = f.out(Vec3::new(x + 0.8, 0.0, z));
        p.with_y(VALLEY.land.height(p.x, p.z))
    };
    let mut p = Play::new(post(0));
    p.press(button::USE);
    assert!(!p.has(flags::LAMP_POSTS));
    p.world.flags.set(flags::LAMPS + 4, true);
    p.wait(2).press(button::USE);
    assert!(p.has(flags::LAMP_POSTS));
    p.put(post(3)).press(button::USE);
    assert!(!p.has(flags::LAMP_POSTS + 3), "one lamp, one post");
}

#[test]
fn the_wall_is_closed_with_a_capstone_held_in_its_swing() {
    let f = sallow::frame(&VALLEY.land);
    let (x, z) = sallow::GAP;
    let foot = f.out(Vec3::new(x, 0.0, z + 2.6));
    let mut p = Play::new(foot.with_y(VALLEY.land.height(foot.x, foot.z)));
    p.press(button::USE);
    assert!(!p.has(flags::WALL_LAID));
    p.world.flags.set(flags::WALL_STONES, true);
    p.wait(2).press(button::USE);
    assert!(p.has(flags::WALL_LAID));
    let capstone = |h: &longshadow::held::Held| h.look == sallow::look::CAPSTONE;
    let cap = VALLEY.held.iter().position(capstone).expect("on its hoist");
    // It swings in the lamplight; the lamp goes out as it comes down.
    p.hour(Hour::Midnight).lamp(true);
    assert!(p.world.held.awake[cap], "it swings");
    for _ in 0..400 {
        p.step(Input::default());
        let done = f32::from(p.world.held.progress[cap]) / 65535.0;
        if (0.44..0.5).contains(&done) {
            break;
        }
    }
    p.press(button::LAMP).wait(10);
    assert!(
        p.has(flags::CAPSTONE_SITS),
        "{}",
        p.world.held.progress[cap]
    );
    p.press(button::USE);
    assert!(p.has(flags::WALL_GAP));
    p.lamp(true).wait(60);
    assert!(!p.world.held.awake[cap], "it stays");
}

#[test]
fn the_slope_comes_down_when_the_hour_strikes() {
    let mut p = Play::new(needle_at(Vec3::new(2.0, needle::HALL, 0.0)));
    let first = VALLEY
        .held
        .iter()
        .position(|h| h.needs == Some(flags::SLOPE_FALLS))
        .expect("the slope");
    p.wait(60);
    assert_eq!(p.world.held.progress[first], 0);
    p.world.flags.set(flags::HOUR_STRUCK, true);
    p.wait(60);
    assert_eq!(
        p.world.held.progress[first], 0,
        "first the clock, then the hill"
    );
    p.world.flags.set(flags::EVENING, true);
    p.wait(600);
    let down = |i: usize| p.world.held.progress[i] == u16::MAX;
    assert!((first..first + sallow::SLIDE).all(down));
}

#[test]
fn noon_is_rung_over_two_falls() {
    let f = stair::frame(&VALLEY.land);
    let mut p = Play::new(f.out(Vec3::new(1.0, 0.5, -20.0)));
    let falls: Vec<usize> = (0..VALLEY.held.len())
        .filter(|i| {
            let h = &VALLEY.held[*i];
            h.travel == Vec3::new(0.0, -7.0, 2.0) && h.at.distance(f.at) < 60.0
        })
        .collect();
    assert_eq!(falls.len(), 2);
    p.wait(30);
    assert!(!p.world.held.awake[falls[0]], "in the tower's shade");
    // Up the glass.
    p.go(f.out(Vec3::new(1.0, 10.5, -29.0)));
    assert!(p.world.held.awake[falls[1]], "the upper one runs");
    p.go(f.out(Vec3::new(13.4, 10.5, -30.0))).press(button::USE);
    p.wait(300);
    assert!(
        !p.world.held.awake[falls[1]],
        "behind the shutter it stands"
    );
    p.go(f.out(Vec3::new(9.0, 10.5, -30.6))).wait(200);
    p.go(f.out(Vec3::new(9.0, 22.0, -37.0)));
    p.go(f.out(Vec3::new(9.0, 22.0, -37.9)));
    p.strike();
    assert!(!p.has(Hour::Noon.flag()), "its warden keeps it silent");
    p.world.flags.set(flags::BELL_WARDENS + 3, true);
    p.wait(40).strike();
    assert!(p.has(Hour::Noon.flag()) && p.has(flags::BELLS + 3));
}

#[test]
fn the_tarn_is_drained_by_lamp_and_lever() {
    // The wheel turns in the light of a lamp, although it stands in the shade.
    let wheel = VALLEY.held[Play::new(Vec3::ZERO).index(flags::TARN_SLUICE) - 1];
    let mut p = Play::new(wheel.at + Vec3::new(1.4, -1.2, 0.6));
    p.wait(240);
    assert!(!p.has(flags::TARN_SLUICE), "held");
    p.lamp(true).wait(600);
    assert!(p.has(flags::TARN_SLUICE), "{:?}", p.world.hero.pos);
    let rock = p.index(flags::TARN_CHANNEL);
    let at = VALLEY.held[rock].at;
    p.lamp(false).put(at + Vec3::new(4.2, 1.0, 0.5)).wait(100);
    assert!(
        !p.has(flags::TARN_CHANNEL),
        "it hangs in the shade of the bridge"
    );
    p.press(button::LAMP).wait(120);
    assert!(p.has(flags::TARN_CHANNEL));
    let lever = VALLEY
        .spots
        .iter()
        .find(|s| s.needs == Some(flags::TARN_CHANNEL))
        .expect("the lever");
    p.put(lever.at).press(button::USE);
    let one = p.has(flags::TARN_TO_LAKE);
    assert!(one != p.has(flags::TARN_TO_BURN));
    p.press(button::USE);
    assert!(one != p.has(flags::TARN_TO_LAKE), "and back");
}

#[test]
fn midnight_is_reached_by_two_mirrors() {
    let mirrors: Vec<usize> = (0..VALLEY.held.len())
        .filter(|i| {
            let h = &VALLEY.held[*i];
            h.kind == longshadow::held::Kind::Mirror && h.at.x > 600.0 && h.at.z > 370.0
        })
        .collect();
    let (one, two) = (mirrors[0], mirrors[1]);
    let bell = VALLEY.bells.iter().find(|b| b.hour == Some(Hour::Midnight));
    let bell = bell.expect("the bell").at;
    let weight = (0..VALLEY.held.len())
        .find(|i| VALLEY.held[*i].by.is_some() && VALLEY.held[*i].at.distance(bell) < 6.0)
        .map(|i| (i, VALLEY.held[i].by.expect("driven") as usize))
        .expect("the grate");
    let mut p = Play::new(VALLEY.held[one].at + Vec3::new(0.4, 0.0, 1.0));
    p.wait(30);
    assert!(p.world.held.awake[one], "the first stands in the sun");
    // Turned by hand until the next one shines.
    let turn = |p: &mut Play, mirror: usize, lit: usize| {
        for _ in 0..60 * 20 {
            p.step(Input {
                buttons: button::USE,
                ..Input::default()
            });
            if p.world.held.awake[lit] {
                // On to its middle.
                (0..5).for_each(|_| {
                    p.step(Input {
                        buttons: button::USE,
                        ..Input::default()
                    });
                });
                return;
            }
        }
        panic!("mirror {mirror} never reached {lit}");
    };
    turn(&mut p, one, two);
    p.wait(20);
    p.put(VALLEY.held[two].at + Vec3::new(0.6, -1.2, 0.5));
    turn(&mut p, two, weight.1);
    p.wait(400);
    assert!(p.world.held.progress[weight.0] > 60000, "the grate is down");
    p.put((bell + (Vec3::new(632.0, bell.y, 401.0) - bell) * 0.35).with_y(bell.y - 1.9));
    p.go(bell.with_y(bell.y - 1.9) + (Vec3::new(632.0, bell.y, 401.0) - bell).normalize() * 0.8);
    p.world.flags.set(flags::BELL_WARDENS + 5, true);
    p.strike();
    assert!(p.has(Hour::Midnight.flag()));
}

#[test]
fn the_stone_lies_in_shade_at_nine_and_at_noon() {
    let (x, z) = (620.0 + burn::SHADED.0, 380.0 + burn::SHADED.1);
    let stone = Vec3::new(x, VALLEY.land.height(x, z), z);
    let mut p = Play::new(stone + Vec3::new(-2.0, 0.0, 3.0));
    p.hour(Hour::Nine).hour(Hour::Noon);
    assert!(!p.has(flags::BURN_OWN + 3) && !p.has(flags::BURN_OWN + 4));
    for i in 0..2 {
        let crank = VALLEY
            .spots
            .iter()
            .find(|s| s.what == longshadow::places::Use::Flag(flags::BURN_OWN + i))
            .expect("a crank");
        let ground = VALLEY.land.height(crank.at.x, crank.at.z);
        p.put(crank.at.with_y(ground)).press(button::USE);
        assert!(p.has(flags::BURN_OWN + i));
    }
    p.put(stone + Vec3::new(-2.0, 0.0, 3.0)).wait(200);
    p.hour(Hour::Nine).hour(Hour::Noon);
    assert!(p.has(flags::MINUTES + 18));
}

#[test]
fn each_heliograph_reaches_the_next_when_the_light_is_right() {
    for (i, (x, z)) in longshadow::map::HELIOGRAPHS.into_iter().enumerate() {
        let flag = flags::HELIOGRAPHS + i as u16;
        let spot = VALLEY
            .spots
            .iter()
            .find(|s| s.at.distance(Vec3::new(x, s.at.y, z)) < 1.5)
            .expect("where she turns it");
        let mut p = Play::new(spot.at);
        // A full turn of the mirror.
        let turn = |p: &mut Play| {
            for _ in 0..60 * 16 {
                p.step(Input {
                    buttons: button::USE,
                    ..Input::default()
                });
                if p.has(flag) {
                    return true;
                }
            }
            false
        };
        let good: Vec<bool> = [
            Hour::Held,
            Hour::Six,
            Hour::Nine,
            Hour::Noon,
            Hour::Dusk,
            Hour::Midnight,
        ]
        .map(|hour| {
            p.hour(hour);
            p.put(spot.at);
            p.world.flags.set(flag, false);
            turn(&mut p)
        })
        .into();
        println!("{i}: {good:?}");
        assert!(good.contains(&true), "{i} never reaches the next");
        assert!(good.contains(&false), "{i} is no puzzle");
    }
}

#[test]
fn the_low_sun_glows_through_the_dial_into_the_hall_only() {
    let p = Play::new(needle_at(Vec3::new(4.0, needle::HALL, 3.0)));
    let lights = p.world.lights(&VALLEY);
    assert!(!p.world.hero.lamp_on);
    let middle = needle_at(Vec3::new(0.0, needle::HALL + 1.1, 0.0));
    assert!(p.world.light.lit(&VALLEY, middle, &lights));
    assert!(p.world.light.open(&VALLEY, middle, &lights));
    // On the same ray, but outside on the other side.
    let beyond = middle - p.world.light.sun() * 20.0;
    assert!(!needle::in_hall(beyond));
    assert!(!p.world.light.lit(&VALLEY, beyond, &lights));
}
