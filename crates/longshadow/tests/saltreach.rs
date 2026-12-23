//! Every puzzle of Saltreach, played in the simulation, and shut before it is solved.
use longshadow::{
    Command, Valley, World, button,
    flags::{BELL_WARDENS, LENS, LIGHTHOUSE, MINUTES, TOOLS},
    held::{Held, Kind},
    hero::{Act, Hero},
    light::{Hour, TURN},
    map,
    places::{Use, kit::part},
};
use netplay::{Game, Input, MAX_SEATS, Turn, glam::Vec3};
use std::sync::LazyLock;

type Level = <World as Game>::Level;

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

const HATCH: u16 = 176;
const CAPSTAN: u16 = 177;
const RISEN: u16 = 179;
const WRECK: Vec3 = Vec3::new(300.0, 0.0, 893.0);

/// From the wreck's middle.
fn ship(x: f32, y: f32, z: f32) -> Vec3 {
    WRECK + Vec3::new(x, y, z)
}
fn held(look: u8) -> usize {
    let found = VALLEY.held.iter().position(|h| h.look == look);
    found.expect("a held thing")
}
fn ground(x: f32, z: f32) -> Vec3 {
    Vec3::new(x, VALLEY.land.height(x, z), z)
}
fn yaw(from: Vec3, to: Vec3) -> u16 {
    let turn = (from.x - to.x).atan2(from.z - to.z) / std::f32::consts::TAU;
    (turn * 65536.0) as i32 as u16
}

struct Play<'a> {
    valley: &'a Level,
    world: World,
    tick: u32,
}

impl Play<'static> {
    fn at(p: Vec3) -> Self {
        Play::on(&VALLEY, p)
    }
}
impl<'a> Play<'a> {
    fn on(valley: &'a Level, p: Vec3) -> Self {
        let mut world = World::new(1, 0);
        world.join(&VALLEY, 0);
        let mut play = Self {
            valley,
            world,
            tick: 0,
        };
        (0..3).for_each(|t| play.world.command(valley, Command::SetFlag(TOOLS + t)));
        play.put(p);
        play
    }
    fn put(&mut self, p: Vec3) {
        let lamp = self.world.hero.lamp_on;
        self.world.hero = Hero::at(&self.valley.land, p.x, p.z);
        self.world.hero.pos.y = p.y;
        self.world.hero.lamp_on = lamp;
    }
    fn input(&mut self, input: Input) {
        self.tick += 1;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input;
        // The wardens of the flats are somebody else's test.
        self.world.foes = Default::default();
        self.world.step(self.valley, &Turn::new(self.tick, &inputs));
    }
    fn go(&mut self, buttons: u16, ticks: u32) {
        for _ in 0..ticks {
            self.input(Input {
                buttons,
                ..Input::default()
            });
        }
    }
    fn press(&mut self, button: u16) {
        self.go(button, 2);
        self.go(0, 2);
    }
    /// Forward towards `to`, with these keys held.
    fn push(&mut self, to: Vec3, buttons: u16, ticks: u32) {
        for _ in 0..ticks {
            let yaw = yaw(self.world.hero.pos, to);
            self.input(Input {
                y: 127,
                yaw,
                buttons,
                ..Input::default()
            });
        }
    }
    /// Walks there, seen from above; false when she does not arrive.
    fn walk(&mut self, to: Vec3) -> bool {
        for _ in 0..1800 {
            let off = (to - self.world.hero.pos).with_y(0.0).length();
            if off < 0.4 {
                self.go(0, 20);
                return true;
            }
            self.push(to, 0, 1);
        }
        false
    }
    fn face(&mut self, to: Vec3) {
        self.world.hero.yaw = yaw(self.world.hero.pos, to) as f32 / 65536.0 * std::f32::consts::TAU;
    }
    fn turn(&mut self, hour: Hour) {
        self.world.flags.set(hour.flag(), true);
        self.world.command(self.valley, Command::TurnTo(hour));
        self.go(0, u32::from(TURN) + 20);
    }
    fn has(&self, flag: u16) -> bool {
        self.world.flags.get(flag)
    }
    fn pos(&self) -> Vec3 {
        self.world.hero.pos
    }
}

/// Holds the use key at the mirror in the hold until its beam meets the windlass.
fn aim(play: &mut Play<'_>) -> bool {
    let mirror = held(42);
    let at = VALLEY.held[mirror].at;
    play.put((at + Vec3::new(1.1, -0.9, 0.0)).with_y(0.0));
    play.face(at);
    play.go(0, 10);
    for _ in 0..900 {
        play.go(button::USE, 1);
        if play.has(CAPSTAN) {
            // A little further, to the middle of it.
            play.go(0, 20);
            return true;
        }
    }
    false
}

#[test]
fn a_wave_in_the_sun_throws_her_back_and_one_in_shade_is_climbed() {
    for (i, shaded) in [(0, false), (1, false), (2, true)] {
        let wave = VALLEY.held.iter().filter(|h| h.look == 40).nth(i).unwrap();
        let from = wave.at.with_y(0.0) + Vec3::new(0.0, 0.1, -4.0);
        let past = wave.at.with_y(0.0) + Vec3::new(0.0, 0.0, 4.0);
        let mut play = Play::at(from);
        play.go(0, 30);
        play.push(past, 0, 600);
        let across = play.pos().z > wave.at.z + 1.3;
        assert_eq!(across, shaded, "wave {i} at {}", play.pos());
        if shaded {
            assert_eq!(play.world.hero.act, Act::Ground);
        }
    }
}

#[test]
fn the_parasol_stills_a_running_wave() {
    let wave = VALLEY.held.iter().find(|h| h.look == 40).unwrap();
    let mid = wave.at.with_y(0.1);
    let past = mid + Vec3::Z * 4.0;
    // West of the middle of its crest, where the canopy's shadow falls on it.
    let stand = mid + Vec3::new(-1.35, 0.0, -1.5);
    let mut play = Play::at(stand);
    play.face(stand + Vec3::Z);
    play.go(0, 10);
    play.press(button::PARASOL);
    play.go(0, 60);
    assert!(play.world.hero.tools.parasol.is_some(), "planted");
    assert!(!play.world.held.awake[held(40)], "it stands still");
    assert!(play.walk(mid + Vec3::new(1.5, 0.0, -4.0)));
    play.push(past + Vec3::X * 1.5, 0, 500);
    assert!(play.pos().z > wave.at.z + 1.3, "over it: {}", play.pos());
}

#[test]
fn the_hatch_opens_to_a_lamp_or_to_the_morning() {
    let hatch = held(41);
    let lid = VALLEY.held[hatch].at;
    let mut play = Play::at(lid + Vec3::new(0.0, 1.0, 0.0));
    play.go(0, 300);
    assert_eq!(
        play.world.held.progress[hatch], 0,
        "it lies in the sail's shade"
    );
    play.world.hero.lamp_on = true;
    play.go(0, 300);
    assert!(play.has(HATCH));

    let mut play = Play::at(ground(280.0, 880.0));
    play.turn(Hour::Six);
    play.go(0, 300);
    assert!(play.has(HATCH), "the low sun comes in from the east");
}

#[test]
fn down_into_the_hold_and_out_again_with_the_lens() {
    let lid = VALLEY.held[held(41)].at;
    let mut play = Play::at(lid + Vec3::Y);
    play.world.hero.lamp_on = true;
    play.go(0, 400);
    play.world.hero.lamp_on = false;
    // In through the hatch.
    play.put(ship(6.6, 3.9, -1.0));
    play.go(0, 90);
    assert!(play.pos().y < 2.3, "below: {}", play.pos());
    let spot = VALLEY
        .spots
        .iter()
        .find(|s| s.what == Use::Flag(LENS))
        .unwrap();
    play.put(ship(10.4, 0.1, -0.4));
    play.face(spot.at);
    play.go(0, 10);
    play.press(button::USE);
    assert!(play.has(LENS));
    // Out over the crates.
    play.put(ship(5.2, 0.1, 0.1));
    for _ in 0..8 {
        play.push(ship(9.0, 0.0, 0.0), 0, 20);
        play.push(ship(9.0, 0.0, 0.0), button::JUMP, 30);
        play.go(0, 20);
    }
    for _ in 0..6 {
        play.push(ship(7.4, 0.0, -3.0), button::JUMP, 30);
        play.go(0, 30);
    }
    assert!(play.pos().y > 2.5, "on deck again: {}", play.pos());
}

#[test]
fn nobody_gets_up_the_fore_part_from_the_sand() {
    let middle = ship(-10.0, 0.0, 0.0);
    for i in 0..16 {
        let a = i as f32 / 16.0 * std::f32::consts::TAU;
        let from = middle + Vec3::new(a.cos() * 8.0, 0.2, a.sin() * 6.0);
        let mut play = Play::at(from);
        play.go(0, 30);
        for _ in 0..8 {
            play.push(middle, 0, 60);
            play.push(middle, button::JUMP, 40);
            assert!(play.pos().y < 4.0, "up from {from} to {}", play.pos());
        }
    }
}

#[test]
fn the_evening_in_the_hold_drives_the_boom() {
    let lift = held(44);
    let mut play = Play::at(ship(3.0, 0.1, 0.4));
    play.go(0, 200);
    assert!(!play.has(CAPSTAN), "the mirror looks away");
    assert_eq!(play.world.held.progress[lift], 0);
    assert!(aim(&mut play), "the held sun reaches the windlass");
    // To the pallet, and up.
    let pallet = VALLEY.held[lift].at;
    play.put(pallet.with_y(0.4));
    let mut top = 0.0_f32;
    for _ in 0..420 {
        play.go(0, 1);
        top = top.max(play.pos().y);
    }
    assert!(top > 5.3, "carried to {top}");
    // Off at the top, on to the fore deck.
    for _ in 0..400 {
        if play.pos().y > 5.45 {
            break;
        }
        play.go(0, 1);
    }
    let on = ship(-11.0, 5.5, -1.5);
    for _ in 0..90 {
        play.push(on, 0, 1);
    }
    assert!(play.walk(on), "{}", play.pos());
    assert!(play.pos().y > 5.3, "{}", play.pos());
}

#[test]
fn a_lamp_lights_the_mirror_at_any_hour() {
    let mut play = Play::at(ground(280.0, 880.0));
    play.turn(Hour::Midnight);
    play.put(ship(3.0, 0.1, 0.4));
    play.go(0, 100);
    assert!(!play.has(CAPSTAN));
    play.world.hero.lamp_on = true;
    assert!(aim(&mut play));
}

#[test]
fn the_bell_hangs_at_the_head_of_the_foremast() {
    let bell = VALLEY
        .bells
        .iter()
        .find(|b| b.hour == Some(Hour::Dusk))
        .unwrap();
    assert_eq!(bell.needs, Some(BELL_WARDENS + Hour::Dusk as u16));
    assert!(bell.at.y > 14.0);
    let mut play = Play::at(ship(-11.0, 5.55, 1.2));
    play.go(0, 30);
    // Up the leaning mast, over the edge of the platform.
    for _ in 0..1500 {
        if play.pos().y > 13.9 && play.world.hero.act == Act::Ground {
            break;
        }
        play.push(ship(-11.0, 14.0, -5.0), 0, 1);
    }
    assert!(play.pos().y > 13.9, "in the nest: {}", play.pos());
    play.world.flags.set(BELL_WARDENS + Hour::Dusk as u16, true);
    let beside = bell.at.with_y(14.0) + Vec3::new(0.0, 0.0, 0.9);
    play.walk(beside);
    play.face(bell.at);
    for _ in 0..5 {
        play.press(button::STRIKE);
        play.go(0, 40);
    }
    assert!(play.has(Hour::Dusk.flag()), "from {}", play.pos());
}

#[test]
fn the_cabins_four_things_go_back_to_their_marks() {
    let mut play = Play::at(ship(13.4, 0.1, 0.4));
    play.go(0, 60);
    assert!(!play.has(MINUTES + 22), "not while the cabin is untidy");
    let spot = |flag: u16| {
        VALLEY
            .spots
            .iter()
            .find(|s| s.what == Use::Flag(flag))
            .unwrap()
    };
    // Any order.
    for i in [2, 0, 3, 1] {
        for flag in [180 + i, 184 + i] {
            let at = spot(flag).at;
            let beside = at + Vec3::new(0.0, 0.0, if flag < 184 { 0.6 } else { 1.0 });
            // The bottle lies up on the deck.
            let floor = if flag == 183 { 3.9 } else { 0.1 };
            play.put(beside.with_y(floor));
            play.go(0, 30);
            play.face(at);
            play.press(button::USE);
            play.go(0, 30);
            assert!(play.has(flag), "{flag} from {}", play.pos());
        }
    }
    assert!(play.walk(ship(13.4, 0.0, 0.4)));
    play.go(0, 10);
    assert!(play.has(MINUTES + 22));
}

/// From the lip of the chalk out to the broken mainmast, through the air before the cliff.
fn glide(play: &mut Play<'_>) {
    let edge = ground(296.0, 802.0);
    play.put(edge);
    play.go(0, 20);
    let perch = ship(9.0, 22.0, -6.2);
    play.push(perch, button::JUMP, 8);
    play.push(perch, 0, 25);
    play.push(perch, button::PARASOL, 2);
    assert_eq!(play.world.hero.act, Act::Glide, "at {}", play.pos());
    for _ in 0..3000 {
        let p = play.pos();
        if play.world.hero.act != Act::Glide {
            break;
        }
        let off = (perch - p).with_y(0.0).length();
        // Circles until she is just above, then down on it.
        let high = p.y - perch.y;
        if off < 1.6 && (0.0..4.0).contains(&high) {
            // Folds the parasol over it and drops.
            play.press(button::PARASOL);
            for _ in 0..90 {
                if play.world.hero.act != Act::Air {
                    break;
                }
                play.push(perch, 0, 1);
            }
            break;
        }
        let heading = play.world.hero.yaw;
        let want = yaw(p, perch) as f32 / 65536.0 * std::f32::consts::TAU;
        let mut turn = (want - heading).rem_euclid(std::f32::consts::TAU);
        if turn > std::f32::consts::PI {
            turn -= std::f32::consts::TAU;
        }
        // Far above it she holds back and turns, and sinks; else straight to it.
        let sinks = off < 9.0 && high > 3.0;
        let ahead = (heading + turn.clamp(-1.3, 1.3)) / std::f32::consts::TAU * 65536.0;
        let dives = !sinks && high > 2.0 + off * 0.25;
        play.input(Input {
            x: if sinks { -110 * turn.signum() as i8 } else { 0 },
            y: if sinks { -70 } else { 127 },
            yaw: if sinks {
                (heading / std::f32::consts::TAU * 65536.0) as i32 as u16
            } else {
                ahead as i32 as u16
            },
            buttons: if dives { button::SPRINT } else { 0 },
            ..Input::default()
        });
    }
    play.go(0, 30);
}

#[test]
fn warm_air_at_noon_carries_her_to_the_broken_mainmast() {
    let perch = ship(9.0, 22.0, -6.2);
    let air = held(45);
    let mut play = Play::at(ground(280.0, 790.0));
    play.go(0, 60);
    assert!(
        !play.world.held.awake[air],
        "the chalk is cold at twenty to five"
    );
    // Without it she may get there, but the minute does not answer.
    glide(&mut play);
    play.put(perch + Vec3::Y * 0.1);
    play.go(0, 30);
    assert!(!play.has(MINUTES + 23));

    let mut play = Play::at(ground(280.0, 790.0));
    play.turn(Hour::Noon);
    play.go(0, 30);
    assert!(play.world.held.awake[air], "warm");
    glide(&mut play);
    assert!(play.has(RISEN), "lifted");
    assert!(play.has(MINUTES + 23), "at {}", play.pos());
}

#[test]
fn the_wave_before_the_pen_rests_when_the_sun_is_low() {
    let wave = VALLEY.held.iter().filter(|h| h.look == 40).count();
    assert_eq!(wave, 3 + 1);
    let from = Vec3::new(110.0, 0.2, 899.0);
    let inside = Vec3::new(110.4, 0.0, 912.8);
    let mut play = Play::at(from);
    play.go(0, 30);
    play.push(inside, 0, 600);
    play.push(inside, button::JUMP, 100);
    assert!(play.pos().z < 905.0, "thrown back: {}", play.pos());
    assert!(!play.has(MINUTES + 21));
    play.turn(Hour::Dusk);
    play.put(from);
    for _ in 0..6 {
        play.push(inside, 0, 150);
        if play.has(MINUTES + 21) {
            break;
        }
    }
    assert!(play.has(MINUTES + 21), "over and in: {}", play.pos());
    // And out again, at any hour.
    play.turn(Hour::Held);
    for _ in 0..4 {
        play.push(from - Vec3::Z * 4.0, 0, 200);
    }
    assert!(play.pos().z < 903.0, "out: {}", play.pos());
}

#[test]
fn the_stair_goes_down_to_the_flats_and_up_again() {
    let mut way = vec![ground(152.0, 795.0), ground(150.0, 814.0)];
    let flights: Vec<_> = VALLEY
        .parts
        .iter()
        .filter(|p| p.place == 7 && p.kind == part::OWN && p.style & 15 == 2)
        .collect();
    assert!(flights.len() >= 6);
    let mut foot = Vec3::ZERO;
    let mut dir = 1.0;
    for f in &flights {
        // Its two ends, along its yaw and down its tilt.
        let tilt = (f.style >> 4) as f32 / 1000.0 - 8.0;
        dir = f.yaw.cos().signum();
        let half = Vec3::X * dir * (f.size.x - 0.1) / 2.0 * tilt.cos();
        way.push(Vec3::new(f.at.x - half.x, 0.0, f.at.z));
        foot = Vec3::new(f.at.x + half.x, 0.0, f.at.z);
        way.push(foot);
    }
    way.push(foot + Vec3::X * dir);
    way.push(foot + Vec3::new(dir, 0.0, 11.0));
    let mut play = Play::at(way[0]);
    for (i, to) in way.iter().enumerate().skip(1) {
        assert!(play.walk(*to), "step {i} to {to}, at {}", play.pos());
    }
    assert!(play.pos().y < 1.0, "on the flats: {}", play.pos());
    for (i, to) in way.iter().enumerate().rev() {
        assert!(play.walk(*to), "back {i} to {to}, at {}", play.pos());
    }
    assert!(play.pos().y > 37.0);
    assert_eq!(play.world.hero.embers, 5);
}

#[test]
fn she_climbs_the_lighthouse_and_gives_it_its_lens() {
    let (x, z) = map::LIGHTHOUSE;
    let foot = ground(x + 4.5, z);
    let floor = VALLEY.land.height(x, z) + 16.8;
    let mut play = Play::at(foot);
    play.go(0, 30);
    let core = Vec3::new(x, 0.0, z);
    for _ in 0..3000 {
        if play.world.hero.act == Act::Ground && play.pos().y > floor - 0.2 {
            break;
        }
        play.push(core, 0, 1);
    }
    assert!(play.pos().y > floor - 0.2, "on the gallery: {}", play.pos());
    let inside = Vec3::new(x + 1.4, floor, z + 0.6);
    assert!(play.walk(inside), "into the lamp room: {}", play.pos());
    play.face(core);
    play.press(button::USE);
    assert!(!play.has(LIGHTHOUSE), "it has no lens");
    play.go(0, 60);
    play.world.flags.set(LENS, true);
    play.press(button::USE);
    assert!(play.has(LIGHTHOUSE));
}

#[test]
fn or_a_beam_from_the_downs_finds_the_old_mirror() {
    let mut valley = World::level();
    let old = valley.held[held(47)].at;
    let (x, z) = map::HELIOGRAPHS[3];
    let from = Vec3::new(x, valley.land.height(x, z) + 3.0, z);
    let way = old - from;
    let pitch = way.y.atan2(way.with_y(0.0).length());
    let mirror = Held::new(Kind::Mirror, from, Vec3::splat(0.8), 1.0)
        .yaw((-way.x).atan2(-way.z))
        .travel(Vec3::new(pitch, 0.0, 0.0));
    valley.held.push(mirror);
    // Far off while the sun goes down.
    let mut play = Play::on(&valley, ground(-200.0, 700.0));
    play.turn(Hour::Midnight);
    play.put(ground(x + 3.0, z));
    assert!(!play.has(LIGHTHOUSE), "night, and nothing shines");
    play.world.hero.lamp_on = true;
    play.go(0, 60);
    assert!(play.has(LIGHTHOUSE), "the beam came in past the shutters");
}

#[test]
fn the_rake_has_posts_on_the_flats() {
    let arena = VALLEY.arenas[Hour::Dusk as usize].unwrap();
    assert!(arena.radius >= 18.0 && arena.at.y.abs() < 0.6);
    for (x, z) in arena.posts.into_iter().flatten() {
        let d = Vec3::new(x - arena.at.x, 0.0, z - arena.at.z).length();
        assert!((8.0..9.0).contains(&d));
    }
    let count = VALLEY
        .field
        .shapes()
        .solids
        .iter()
        .filter(|s| s.room == 7)
        .count();
    assert!((40..=120).contains(&count), "{count}");
    assert!(
        VALLEY
            .held
            .iter()
            .filter(|h| (40..50).contains(&h.look))
            .count()
            <= 22
    );
}
