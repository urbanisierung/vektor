//! Corrie Wood played in the simulation: the way up the great beech to the bell, the three lost minutes and the timber.
use longshadow::{
    Command, Valley, World, button,
    flags::{BELL_WARDENS, MINUTES, TIMBER, TOOLS, WALL_TIMBER},
    held::Kind,
    hero::{Act, Hero},
    light::{Hour, TURN},
    places::kit::part,
};
use netplay::{Game, Input, MAX_SEATS, Turn, glam::Vec3};
use std::{f32::consts::TAU, sync::LazyLock};

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

// `look` of the held things, `places::corrie::look`.
const ROOT: u8 = 30;
const LEAF: u8 = 31;
const LIMB: u8 = 32;
const BEECH: u8 = 33;
const LOGS: u8 = 34;
const SMOKE: u8 = 35;
const TREE: (f32, f32) = (-590.0, -497.0);

struct Play {
    world: World,
    tick: u32,
}

fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}

impl Play {
    fn at(p: Vec3) -> Self {
        let mut world = World::new(1, 0);
        world.join(&VALLEY, 0);
        (0..3).for_each(|t| world.command(&VALLEY, Command::SetFlag(TOOLS + t)));
        let mut play = Self { world, tick: 0 };
        play.put(p);
        play.go(0, 20);
        play
    }
    fn put(&mut self, p: Vec3) {
        let lamp = self.world.hero.lamp_on;
        self.world.hero = Hero::at(&VALLEY.land, p.x, p.z);
        self.world.hero.pos.y = p.y;
        self.world.hero.lamp_on = lamp;
    }
    fn input(&mut self, input: Input) {
        self.tick += 1;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input;
        self.world.step(&VALLEY, &Turn::new(self.tick, &inputs));
    }
    fn go(&mut self, buttons: u16, ticks: u32) {
        for _ in 0..ticks {
            self.input(Input {
                buttons,
                ..Input::default()
            });
        }
    }
    /// The stick forward, looking at `to`.
    fn toward(&self, to: Vec3, buttons: u16) -> Input {
        let way = to - self.world.hero.pos;
        let turns = f32::atan2(-way.x, -way.z) / std::f32::consts::TAU;
        Input {
            x: 0,
            y: 127,
            buttons,
            yaw: (turns.rem_euclid(1.0) * 65536.0) as u16,
            pitch: 0,
        }
    }
    fn walk(&mut self, to: Vec3, ticks: u32) -> bool {
        for _ in 0..ticks {
            if flat(to - self.world.hero.pos).length() < 0.2 {
                self.go(0, 15);
                return true;
            }
            let input = self.toward(to, 0);
            self.input(input);
        }
        false
    }
    fn stands_at(&self, to: Vec3, within: f32) -> bool {
        let hero = self.world.hero;
        matches!(hero.act, Act::Ground | Act::Roll)
            && (hero.pos.y - to.y).abs() < 0.3
            && flat(to - hero.pos).length() < within
    }
    /// Walks to `from`, jumps and steers to `to`; whether she comes to stand there.
    fn hop(&mut self, from: Vec3, to: Vec3, within: f32) -> bool {
        self.walk(from, 90);
        let input = self.toward(to, button::JUMP);
        self.input(input);
        for _ in 0..150 {
            let near = flat(to - self.world.hero.pos).length() < 0.25;
            let input = self.toward(to, button::JUMP);
            let rests = Input {
                buttons: button::JUMP,
                ..Input::default()
            };
            self.input(if near { rests } else { input });
            if self.stands_at(to, within) {
                self.go(0, 20);
                if self.stands_at(to, within + 0.3) {
                    return true;
                }
                break;
            }
        }
        false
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

fn things(look: u8) -> Vec<usize> {
    let found = VALLEY.held.iter().enumerate().filter(|h| h.1.look == look);
    found.map(|h| h.0).collect()
}
fn ground(x: f32, z: f32) -> Vec3 {
    Vec3::new(x, VALLEY.land.height(x, z), z)
}
/// A point round the giant: compass degrees, metres out, metres up.
fn round(az: f32, out: f32, up: f32) -> Vec3 {
    let (sin, cos) = az.to_radians().sin_cos();
    ground(TREE.0, TREE.1) + Vec3::new(sin * out, up, -cos * out)
}
/// Middle of the top of leaf `i`, as it lies when level.
fn leaf(i: usize) -> Vec3 {
    let thing = &VALLEY.held[things(LEAF)[i]];
    let turn = netplay::glam::Quat::from_rotation_y(thing.yaw);
    thing.at + turn * Vec3::NEG_Z * (thing.size.z / 2.0) + Vec3::Y * 0.07
}
fn level(play: &Play, i: usize) -> bool {
    play.world.held.progress[things(LEAF)[i]] == u16::MAX
}
fn minute(i: u16) -> Vec3 {
    let found = VALLEY
        .parts
        .iter()
        .find(|p| p.kind == part::MINUTE && p.style == u32::from(i));
    found.expect("a minute").at
}
/// From `a` to `b` on a level thing: `far` metres along.
fn along(a: Vec3, b: Vec3, far: f32) -> Vec3 {
    a + flat(b - a).normalize() * far
}

/// The knothole's sill, on the swelling.
fn sill() -> Vec3 {
    round(45.0, 4.2, 8.0)
}
/// On the lower shelf, under the western bough.
fn bough() -> Vec3 {
    round(213.0, 6.4, 16.3)
}
/// On the upper shelf.
fn shelf() -> Vec3 {
    round(205.0, 3.0, 19.2)
}
fn fork() -> Vec3 {
    round(200.0, 0.8, 25.6)
}
fn platform() -> Vec3 {
    round(80.0, 13.4, 25.6)
}

#[test]
fn enough_is_built_and_not_too_much() {
    let own = VALLEY.field.shapes().solids.iter().filter(|s| s.room == 3);
    let solids = own.count();
    let held = VALLEY
        .held
        .iter()
        .filter(|h| (30..40).contains(&h.look))
        .count();
    println!("solids {solids}, held {held}");
    assert!((40..=122).contains(&solids), "{solids}");
    assert!(held <= 22, "{held}");
}

#[test]
fn the_way_into_the_tree_needs_a_lamp_or_the_morning() {
    let root = things(ROOT)[0];
    let outside = round(90.0, 6.5, 0.0);
    let inside = round(0.0, 0.0, 0.0);
    let mut play = Play::at(outside);
    play.walk(inside, 400);
    assert_eq!(play.world.held.progress[root], 0, "in shade");
    assert!(
        flat(play.world.hero.pos - inside).length() > 3.0,
        "shut: {}",
        play.world.hero.pos - inside
    );
    play.put(outside);
    play.world.hero.lamp_on = true;
    play.go(0, 250);
    assert_eq!(play.world.held.progress[root], u16::MAX, "the lamp");
    play.world.hero.lamp_on = false;
    assert!(play.walk(inside, 300), "{}", play.world.hero.pos - inside);

    let mut play = Play::at(outside);
    play.turn(Hour::Nine);
    play.go(0, 250);
    assert_eq!(play.world.held.progress[root], u16::MAX, "the morning");
}

#[test]
fn she_climbs_inside_and_comes_out_of_the_knothole() {
    let mut play = Play::at(round(0.0, 0.0, 0.0));
    let out = sill();
    for _ in 0..900 {
        let input = play.toward(out + Vec3::Y * 3.0, 0);
        play.input(input);
        if play.stands_at(out, 1.0) {
            break;
        }
    }
    assert!(
        play.stands_at(out, 1.2),
        "{:?} {}",
        play.world.hero.act,
        play.world.hero.pos - out
    );
}

#[test]
fn nobody_climbs_the_bark_from_outside() {
    for az in [0.0, 130.0, 250.0] {
        let mut play = Play::at(round(az, 7.0, 0.0));
        for _ in 0..900 {
            let input = play.toward(round(az, 0.0, 30.0), 0);
            play.input(input);
        }
        assert!(play.world.hero.pos.y < round(0.0, 0.0, 7.0).y, "{az}");
    }
}

/// Up the six leaves in the shade to the lower shelf.
fn climb_the_leaves(play: &mut Play) {
    let mut from = sill();
    for i in 0..6 {
        let to = leaf(i);
        let take = if i == 0 {
            along(from, to, 0.6)
        } else {
            along(from, to, 0.7)
        };
        assert!(
            play.hop(take, to, 1.1),
            "leaf {i}: {}",
            play.world.hero.pos - to
        );
        from = to;
    }
    let on = round(84.0, 3.8, 16.3);
    assert!(
        play.hop(along(from, on, 0.7), on, 1.2),
        "the shelf: {}",
        play.world.hero.pos - on
    );
}

#[test]
fn leaves_are_stairs_as_long_as_no_lamp_wakes_them() {
    let mut play = Play::at(sill());
    for i in 0..6 {
        assert!(level(&play, i), "leaf {i} lies in the shade");
    }
    climb_the_leaves(&mut play);

    let mut play = Play::at(sill());
    play.world.hero.lamp_on = true;
    play.go(0, 200);
    assert!(!level(&play, 0), "the lamp turns it");
    let take = along(sill(), leaf(0), 0.6);
    assert!(!play.hop(take, leaf(0), 1.1), "and she slides off");
}

/// From the western bough: whether she gets to the upper shelf over the leaf in the sun.
fn over_the_sunlit_leaf(play: &mut Play) -> bool {
    let to = leaf(6);
    let take = along(to, bough(), 2.0);
    play.hop(take, to, 1.1) && play.hop(along(to, shelf(), 0.7), shelf(), 1.6)
}

#[test]
fn the_leaf_in_the_sun_is_shut_until_shaded() {
    let mut play = Play::at(bough());
    play.go(0, 200);
    assert!(!level(&play, 6), "the sun turns it");
    assert!(!over_the_sunlit_leaf(&mut play));
    // Nor straight up, nor by the parasol's glide.
    for out in [2.6, 3.6, 4.2, 4.8] {
        play.put(round(205.0, out, 16.3));
        assert!(
            !play.hop(round(205.0, out, 16.3), shelf(), 1.6),
            "from {out}"
        );
    }
}

#[test]
fn a_parasol_on_the_bough_holds_the_leaf_level() {
    let mut play = Play::at(round(213.0, 7.9, 16.3));
    play.go(0, 100);
    assert!(!level(&play, 6));
    // Planted the way she looks, towards the trunk.
    play.walk(round(213.0, 7.4, 16.3), 60);
    play.go(button::PARASOL, 1);
    play.go(0, 200);
    let foot = play.world.hero.tools.parasol.expect("planted");
    assert!(level(&play, 6), "foot {}", foot - leaf(6));
    let to = leaf(6);
    let take = along(to, bough(), 1.7);
    assert!(play.hop(take, to, 1.1), "{}", play.world.hero.pos - to);
    assert!(
        play.hop(along(to, shelf(), 0.7), shelf(), 1.6),
        "{}",
        play.world.hero.pos - shelf()
    );
}

#[test]
fn or_nine_oclock_lays_the_trunks_shadow_on_it() {
    let mut play = Play::at(bough());
    play.turn(Hour::Nine);
    play.go(0, 200);
    assert!(level(&play, 6));
    assert!(
        over_the_sunlit_leaf(&mut play),
        "{}",
        play.world.hero.pos - shelf()
    );
}

#[test]
fn from_the_shelf_the_bark_leads_to_the_fork() {
    let mut play = Play::at(shelf());
    for _ in 0..700 {
        let input = play.toward(round(0.0, 0.0, 30.0), 0);
        play.input(input);
        if play.world.hero.act == Act::Ground && play.world.hero.pos.y > round(0.0, 0.0, 25.0).y {
            break;
        }
    }
    let up = play.world.hero.pos.y - ground(TREE.0, TREE.1).y;
    assert!((up - 25.6).abs() < 0.3, "{up}");
}

#[test]
fn the_dead_limb_comes_down_by_lamp_and_the_bell_gives_six() {
    let limb = things(LIMB)[0];
    let mut play = Play::at(fork());
    play.go(0, 300);
    let held = play.world.held.progress[limb];
    assert!(held > 10_000 && held < 30_000, "mid-fall: {held}");
    // Shut: neither a jump nor the parasol reaches the platform, not even off the dead stem.
    for stem in [false, true] {
        play.put(round(80.0, 1.6, 25.6));
        if stem {
            play.put(fork());
            let top = fork() + Vec3::Y * 8.0;
            for _ in 0..200 {
                let input = play.toward(round(326.0, 1.6, 33.0), 0);
                play.input(input);
            }
            assert!(play.world.hero.pos.y < top.y - 4.0, "the collar stops her");
            play.go(button::JUMP, 2);
        } else {
            let input = play.toward(platform(), button::JUMP);
            play.input(input);
        }
        for t in 0..400 {
            let glide = if t == 14 { button::PARASOL } else { 0 };
            let input = play.toward(platform(), button::JUMP | glide);
            play.input(input);
            assert!(
                !play.stands_at(platform(), 1.6),
                "across at {t}, stem {stem}"
            );
        }
    }
    play.put(round(80.0, 1.2, 25.6));
    play.world.hero.lamp_on = true;
    play.go(0, 400);
    assert_eq!(play.world.held.progress[limb], u16::MAX, "the lamp");
    assert!(
        play.walk(platform(), 300),
        "{}",
        play.world.hero.pos - platform()
    );

    let bell = VALLEY
        .bells
        .iter()
        .find(|b| b.hour == Some(Hour::Six))
        .expect("the bell of six");
    assert!((bell.at.y - round(0.0, 0.0, 27.3).y).abs() < 0.5);
    let strike = |play: &mut Play| {
        for _ in 0..3 {
            play.walk(along(bell.at, platform(), 1.0), 90);
            let input = play.toward(bell.at, 0);
            play.input(input);
            play.go(button::STRIKE, 2);
            play.go(0, 60);
        }
    };
    strike(&mut play);
    assert!(!play.has(Hour::Six.flag()), "its warden still walks");
    play.world.flags.set(BELL_WARDENS + Hour::Six as u16, true);
    strike(&mut play);
    assert!(play.has(Hour::Six.flag()));
}

#[test]
fn the_morning_brings_the_dead_limb_down_too() {
    let mut play = Play::at(fork());
    play.turn(Hour::Nine);
    play.go(0, 400);
    assert_eq!(play.world.held.progress[things(LIMB)[0]], u16::MAX);
}

#[test]
fn the_beech_over_the_gully_leads_to_a_minute() {
    let beech = things(BEECH)[0];
    let hinge = VALLEY.held[beech].at;
    let bank = hinge + Vec3::new(-0.6, 0.5, 0.0);
    let there = minute(9);
    let mut play = Play::at(bank);
    play.go(0, 300);
    assert!(
        play.world.held.progress[beech] < 30_000,
        "in the shade of its neighbour"
    );
    let input = play.toward(there, button::JUMP);
    play.input(input);
    for t in 0..300 {
        let glide = if t == 14 { button::PARASOL } else { 0 };
        let input = play.toward(there, button::JUMP | glide);
        play.input(input);
    }
    assert!(!play.has(MINUTES + 9));

    play.put(bank);
    play.world.hero.lamp_on = true;
    play.go(0, 500);
    assert_eq!(play.world.held.progress[beech], u16::MAX, "the lamp");
    play.walk(there, 500);
    assert!(play.has(MINUTES + 9), "{}", play.world.hero.pos - there);

    let mut play = Play::at(bank);
    play.turn(Hour::Nine);
    play.go(0, 500);
    assert_eq!(
        play.world.held.progress[beech],
        u16::MAX,
        "lit from the east"
    );
}

#[test]
fn the_small_trees_leaves_lead_to_a_minute_without_a_lamp() {
    let stem = Vec3::new(-568.8, 0.0, -502.7);
    let start = leaf(7) + flat(leaf(7) - stem).normalize() * 2.0;
    let start = ground(start.x, start.z);
    let climb = |play: &mut Play| {
        let mut from = start;
        for i in 7..12 {
            let to = leaf(i);
            let take = along(from, to, if i == 7 { 0.8 } else { 0.7 });
            if !play.hop(take, to, 1.1) {
                return false;
            }
            from = to;
        }
        let nest = minute(10);
        play.hop(along(from, nest, 0.7), nest, 1.3)
    };
    let mut play = Play::at(start);
    for i in 7..12 {
        assert!(level(&play, i), "leaf {i} in the giant's shadow");
    }
    assert!(climb(&mut play), "{}", play.world.hero.pos - start);
    assert!(play.has(MINUTES + 10));

    let mut play = Play::at(start);
    play.world.hero.lamp_on = true;
    play.go(0, 200);
    assert!(!climb(&mut play));
    // Nor up the bark.
    play.put(start);
    for _ in 0..600 {
        let input = play.toward(Vec3::new(stem.x, minute(10).y, stem.z), 0);
        play.input(input);
    }
    assert!(!play.has(MINUTES + 10));
}

#[test]
fn smoke_stands_in_the_shade_and_carries_her_in_the_light() {
    let smoke = things(SMOKE);
    assert_eq!(smoke.len(), 2);
    let (still, rises) = (smoke[0], smoke[1]);
    let column = VALLEY.held[still].at;
    let kiln = ground(column.x, column.z) + Vec3::Y * 2.6;
    let there = minute(11);
    let mut play = Play::at(kiln);
    play.go(0, 100);
    assert_eq!(
        play.world.held.progress[still], 0,
        "held over the first kiln"
    );
    assert!(
        play.world.held.progress[rises] > 0,
        "the second is in the sun"
    );
    let fly = |play: &mut Play| {
        play.go(button::JUMP, 14);
        play.go(button::JUMP | button::PARASOL, 1);
        let (mut high, mut leaves) = (false, false);
        for _ in 0..900 {
            high |= play.world.hero.pos.y > there.y + 1.6;
            let way = there - play.world.hero.pos;
            let off = f32::atan2(-way.x, -way.z) - play.world.hero.yaw;
            leaves |= high && off.rem_euclid(TAU).min(TAU - off.rem_euclid(TAU)) < 0.15;
            // Circling in the column until she is high and faces the platform, then off.
            let input = if leaves {
                play.toward(there, 0)
            } else {
                let yaw = play.world.hero.yaw.rem_euclid(TAU) / TAU;
                Input {
                    x: -127,
                    yaw: (yaw * 65536.0) as u16,
                    ..Input::default()
                }
            };
            play.input(input);
            if play.has(MINUTES + 11) {
                return;
            }
        }
    };
    fly(&mut play);
    assert!(!play.has(MINUTES + 11), "smoke that is held carries nobody");
    // Nor the dead tree's bark.
    play.put(there.with_y(kiln.y - 2.6) + Vec3::X * 2.5);
    for _ in 0..900 {
        let input = play.toward(Vec3::new(-555.2, there.y + 5.0, -507.4), 0);
        play.input(input);
    }
    assert!(!play.has(MINUTES + 11));

    play.put(kiln);
    play.world.hero.lamp_on = true;
    play.go(0, 60);
    fly(&mut play);
    assert!(play.has(MINUTES + 11), "{}", play.world.hero.pos - there);

    let mut play = Play::at(kiln);
    play.turn(Hour::Nine);
    play.go(0, 60);
    fly(&mut play);
    assert!(
        play.has(MINUTES + 11),
        "by the morning: {}",
        play.world.hero.pos - there
    );
}

#[test]
fn the_props_go_down_the_slide_with_corvins_leave() {
    let logs = things(LOGS)[0];
    let thing = VALLEY.held[logs];
    assert_eq!(thing.kind, Kind::Gate);
    let beside = ground(thing.at.x + 1.0, thing.at.z - 3.0);
    let mut play = Play::at(beside);
    play.world.hero.lamp_on = true;
    play.go(0, 400);
    assert_eq!(play.world.held.progress[logs], 0, "he has not said yes");
    play.world.hero.lamp_on = false;
    play.world.flags.set(TIMBER, true);
    play.go(0, 400);
    assert_eq!(
        play.world.held.progress[logs], 0,
        "in the shade of the stack"
    );
    assert!(!play.has(WALL_TIMBER));
    play.world.hero.lamp_on = true;
    play.go(0, 600);
    assert!(play.has(WALL_TIMBER), "the lamp");

    let mut play = Play::at(beside);
    play.world.flags.set(TIMBER, true);
    play.turn(Hour::Nine);
    play.go(0, 600);
    assert!(play.has(WALL_TIMBER), "the morning");
}

#[test]
fn the_warden_of_six_has_room() {
    let arena = VALLEY.arenas[Hour::Six as usize].expect("an arena");
    for x in -15..=15 {
        for z in -15..=15 {
            let (x, z) = (arena.at.x + x as f32, arena.at.z + z as f32);
            if Vec3::new(x - arena.at.x, 0.0, z - arena.at.z).length() > 15.0 {
                continue;
            }
            let from = Vec3::new(x, arena.at.y + 6.0, z);
            let hit = VALLEY.field.shapes().ray(from, Vec3::NEG_Y, 6.0, |_| false);
            let tall = hit.map_or(0.0, |h| h.point.y - VALLEY.land.height(x, z));
            assert!(tall < 1.0, "{x} {z}: {tall}");
        }
    }
}
