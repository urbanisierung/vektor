//! Every puzzle of the Glasswater, played in the simulation: each shut before, and each way of solving it.
use longshadow::{
    Command, Valley, World, button,
    flags::{BELL_WARDENS, BELLS, HOURS, MINUTES, TOOLS},
    held::Kind,
    hero::{Act, Hero, LampIs},
    light::{Hour, TURN},
};
use netplay::{Game, Input, MAX_SEATS, Turn, glam::Vec3};
use std::sync::LazyLock;

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

const PLACE: u8 = 2;
const FLOATED: u16 = 162;
const TOLLED: u16 = 163;
/// Of the belfry, x and z, and the heights of its floors.
const CX: f32 = -526.0;
const CZ: f32 = 128.0;
const YARD: f32 = 28.6;
const LOFT: f32 = 33.2;
const BELFRY: f32 = 39.6;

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
        play.go(0, 30);
        play
    }
    fn put(&mut self, p: Vec3) {
        let lamp = self.world.hero.lamp_on;
        self.world.hero = Hero::at(&VALLEY.land, p.x, p.z);
        self.world.hero.pos.y = p.y;
        self.world.hero.lamp_on = lamp;
    }
    fn step(&mut self, buttons: u16, x: f32, y: f32) {
        self.tick += 1;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0].buttons = buttons;
        inputs[0].x = (x * 127.0) as i8;
        inputs[0].y = (y * 127.0) as i8;
        self.world.step(&VALLEY, &Turn::new(self.tick, &inputs));
    }
    fn go(&mut self, buttons: u16, ticks: u32) {
        (0..ticks).for_each(|_| self.step(buttons, 0.0, 0.0));
    }
    /// The stick towards (x, z), slower when she is nearly there.
    fn steer(&mut self, x: f32, z: f32, buttons: u16) {
        let (dx, dz) = (x - self.pos().x, z - self.pos().z);
        let far = (dx * dx + dz * dz).sqrt().max(1e-3);
        let much = (far / 1.2).min(1.0);
        self.step(buttons, dx / far * much, -dz / far * much);
    }
    fn walk(&mut self, x: f32, z: f32, ticks: u32) {
        (0..ticks).for_each(|_| self.steer(x, z, 0));
    }
    /// One jump that comes down at (x, z).
    fn hop(&mut self, x: f32, z: f32) {
        (0..25).for_each(|_| self.steer(x, z, button::JUMP));
        self.walk(x, z, 70);
    }
    fn pos(&self) -> Vec3 {
        self.world.hero.pos
    }
    /// The highest she comes while the stick points at (x, z).
    fn highest(&mut self, x: f32, z: f32, ticks: u32) -> f32 {
        (0..ticks).fold(self.pos().y, |high, _| {
            self.steer(x, z, 0);
            high.max(self.pos().y)
        })
    }
    fn turn(&mut self, hour: Hour) {
        self.world.flags.set(hour.flag(), true);
        self.world.command(&VALLEY, Command::TurnTo(hour));
        self.go(0, u32::from(TURN) + 20);
    }
    fn lamp(&mut self, on: bool) {
        self.world.hero.lamp_on = on;
        self.go(0, 20);
    }
    /// The lamp set down there, burning.
    fn leave_lamp(&mut self, at: Vec3) {
        self.world.hero.tools.lamp = LampIs::Set;
        self.world.hero.tools.lamp_at = at;
        self.world.hero.lamp_on = true;
        self.go(0, 20);
    }
    fn has(&self, flag: u16) -> bool {
        self.world.flags.get(flag)
    }
}

/// The held thing of this place with this look.
fn thing(look: u8) -> usize {
    let found = VALLEY.held.iter().position(|h| h.look == look);
    found.expect("a held thing")
}
fn tower(x: f32, y: f32, z: f32) -> Vec3 {
    Vec3::new(CX + x, y, CZ + z)
}
#[test]
fn the_door_of_held_water_opens_to_light() {
    let mut play = Play::at(tower(6.0, YARD, 0.0));
    play.walk(CX, CZ, 240);
    assert!(play.pos().x > CX + 3.7, "shut: {}", play.pos());
    play.put(tower(6.0, YARD, 0.0));
    play.lamp(true);
    play.walk(CX + 2.0, CZ, 300);
    assert!(
        play.pos().x < CX + 2.4,
        "it runs and lets her in: {}",
        play.pos()
    );
    assert!((play.pos().y - YARD).abs() < 0.1);
    // The sun at noon does the same, without a lamp.
    let mut play = Play::at(tower(6.0, YARD, 0.0));
    play.turn(Hour::Noon);
    play.walk(CX + 2.0, CZ, 300);
    assert!(play.pos().x < CX + 2.4, "noon: {}", play.pos());
}

/// Up the column from the ground room, and off its top on to the first floor.
fn climbs_the_column(play: &mut Play) -> bool {
    play.walk(CX - 0.4, CZ, 90);
    let top = play.highest(CX + 1.25, CZ, 600);
    play.walk(CX + 2.4, CZ, 90);
    top > LOFT - 0.2 && (play.pos().y - LOFT).abs() < 0.1
}

#[test]
fn the_column_carries_only_in_shade() {
    // The lamp on her belt: the column runs.
    let mut play = Play::at(tower(-1.0, YARD, 0.0));
    play.lamp(true);
    assert!(!climbs_the_column(&mut play), "it runs: {}", play.pos());
    // Switched off.
    play.lamp(false);
    play.put(tower(-1.0, YARD, 0.0));
    play.go(0, 30);
    assert!(climbs_the_column(&mut play), "{}", play.pos());
    // Left outside, where it keeps the door running and not the column.
    let mut play = Play::at(tower(6.0, YARD, 0.0));
    play.leave_lamp(tower(7.4, YARD, 0.0));
    play.walk(CX + 2.4, CZ, 300);
    play.walk(CX - 1.0, CZ + 1.8, 120);
    assert!(climbs_the_column(&mut play), "lamp outside: {}", play.pos());
}

#[test]
fn no_way_up_but_the_water() {
    // The ground room's walls end under the floor, the loft's under the bell floor.
    for (from, floor) in [(YARD, LOFT), (LOFT, BELFRY)] {
        for (x, z) in [
            (-9.0_f32, -2.0_f32),
            (-9.0, 2.0),
            (-2.0, -9.0),
            (2.0, 9.0),
            (-9.0, -9.0),
            (9.0, -9.0),
        ] {
            let mut play = Play::at(tower(x.clamp(-2.4, 2.4), from, z.clamp(-2.4, 2.4)));
            let top = play.highest(CX + x, CZ + z, 1200);
            assert!(top < floor - 0.5, "from {from} towards {x} {z}: {top}");
        }
    }
    // And the string course stops whoever climbs outside.
    for (x, z) in [
        (0.0, -6.0),
        (0.0, 6.0),
        (6.0, -3.0),
        (-6.0, 0.0),
        (6.0, -6.0),
    ] {
        let from = tower(x, YARD, z);
        let mut play = Play::at(from);
        let top = play.highest(CX, CZ, 1500);
        assert!(top < 37.0, "outside from {x} {z}: {top}");
    }
}

/// Steps on to the lift, rides it up and steps off.
fn rides_up(play: &mut Play) -> bool {
    let lift = thing(26);
    // Beside the hole until the lift is down.
    play.walk(CX - 1.15, CZ + 0.6, 90);
    for _ in 0..600 {
        if play.world.held.progress[lift] < 3000 {
            break;
        }
        play.go(0, 1);
    }
    play.walk(CX - 1.15, CZ - 1.15, 60);
    for _ in 0..600 {
        play.step(0, 0.0, 0.0);
        if play.pos().y > BELFRY - 0.1 {
            break;
        }
    }
    play.walk(CX + 1.5, CZ - 1.15, 90);
    (play.pos().y - BELFRY).abs() < 0.1
}

#[test]
fn the_spout_winds_the_lift() {
    let lift = thing(26);
    let mut play = Play::at(tower(1.0, LOFT, 1.8));
    play.go(0, 600);
    assert_eq!(play.world.held.progress[lift], 0, "it stands");
    play.lamp(true);
    assert!(rides_up(&mut play), "lamp on the belt: {}", play.pos());
    // The lamp set down beside the spout.
    let mut play = Play::at(tower(1.0, LOFT, 1.8));
    play.leave_lamp(tower(1.0, LOFT, -1.0));
    assert!(rides_up(&mut play), "lamp set down: {}", play.pos());
    // Dusk's low sun through the west slit.
    let mut play = Play::at(tower(1.0, LOFT, 1.8));
    play.turn(Hour::Dusk);
    assert!(rides_up(&mut play), "dusk: {}", play.pos());
}

#[test]
fn the_bell_rings_once_the_dipper_is_broken() {
    let mut play = Play::at(tower(1.7, BELFRY, 0.0));
    let strike = |play: &mut Play| {
        play.put(tower(1.9, BELFRY, 0.0));
        play.go(0, 20);
        play.walk(CX, CZ, 16);
        play.go(0, 20);
        play.go(button::STRIKE, 4);
        play.go(0, 60);
    };
    strike(&mut play);
    assert!(!play.has(BELLS + 2) && !play.has(HOURS + 2), "silent");
    play.world.flags.set(BELL_WARDENS + 2, true);
    strike(&mut play);
    assert!(
        play.has(HOURS + 2),
        "Nine: {} {} {:?}",
        play.pos(),
        play.world.hero.yaw,
        play.world.hero.tools.blow
    );
}

#[test]
fn the_way_out_is_a_glide() {
    let mut play = Play::at(tower(2.0, BELFRY, 0.0));
    let embers = play.world.hero.embers;
    for t in 0..900 {
        let parasol = if t % 40 == 30 && play.world.hero.act == Act::Air {
            button::PARASOL
        } else {
            0
        };
        let jump = if t % 50 == 10 && play.world.hero.act == Act::Ground && play.pos().y > 36.0 {
            button::JUMP
        } else {
            0
        };
        play.steer(CX + 60.0, CZ, parasol | jump);
    }
    assert!(play.pos().x > -500.0, "{}", play.pos());
    assert_eq!(play.world.hero.embers, embers);
}

#[test]
fn dry_shod_from_the_jetty_to_the_churchyard() {
    let mut play = Play::at(Vec3::new(-468.5, 28.9, 132.6));
    play.hop(-473.6, 134.2);
    // To the end of each roof, and over.
    for (edge, to) in [
        ((-475.3, 134.2), (-478.8, 134.0)),
        ((-480.8, 133.8), (-484.4, 133.1)),
        ((-486.4, 132.8), (-489.6, 131.8)),
        ((-491.5, 131.6), (-494.5, 131.0)),
    ] {
        play.walk(edge.0, edge.1, 60);
        play.hop(to.0, to.1);
        assert!(play.pos().y > 28.2, "towards {to:?}: {}", play.pos());
    }
}

/// From the end of the jetty over the splashes to the mooring post.
fn over_the_splashes(play: &mut Play) {
    for z in [129.6, 127.2, 124.8, 122.4, 120.0] {
        play.hop(-471.0, z);
    }
    play.hop(-471.0, 117.2);
}

#[test]
fn the_fish_minute_over_their_splashes() {
    let mut play = Play::at(Vec3::new(-470.6, 28.9, 131.6));
    over_the_splashes(&mut play);
    assert!(
        play.has(MINUTES + 6),
        "{} {:?}",
        play.pos(),
        play.world.hero.act
    );
    // With the lamp they are water again, and she is in the lake.
    let mut play = Play::at(Vec3::new(-470.6, 28.9, 131.6));
    play.lamp(true);
    over_the_splashes(&mut play);
    assert!(
        !play.has(MINUTES + 6) && play.pos().y < 28.0,
        "{}",
        play.pos()
    );
    // And from the water nobody gets up there, round about.
    for (x, z) in [
        (-468.0, 117.2),
        (-474.0, 117.2),
        (-471.0, 114.0),
        (-471.0, 122.0),
    ] {
        let mut play = Play::at(Vec3::new(x, 26.7, z));
        play.lamp(true);
        for t in 0..600 {
            play.steer(-471.0, 117.2, if t % 60 == 0 { button::JUMP } else { 0 });
        }
        assert!(!play.has(MINUTES + 6), "from {x} {z}: {}", play.pos());
    }
}

/// From the ground beside the ferry on to its deck.
fn boards(play: &mut Play) {
    play.hop(-399.0, 152.0);
    assert_eq!(
        play.world.hero.on,
        Some(thing(21) as u16),
        "aboard: {}",
        play.pos()
    );
}

/// Waits out the ride and jumps from the bow to the hide.
fn jumps_to_the_hide(play: &mut Play) -> bool {
    play.go(0, 400);
    assert!(play.pos().x < -445.0, "it carried her: {}", play.pos());
    play.walk(-451.4, 152.0, 120);
    play.hop(-454.6, 152.0);
    play.walk(-455.4, 152.0, 120);
    play.has(MINUTES + 7)
}

#[test]
fn the_ferry_floats_again() {
    let boat = thing(21);
    let beside = Vec3::new(-399.0, VALLEY.land.height(-399.0, 149.6), 149.6);
    let mut play = Play::at(beside);
    play.go(0, 600);
    assert!(
        !play.has(FLOATED) && play.world.held.progress[boat] == 0,
        "aground"
    );
    boards(&mut play);
    play.lamp(true);
    assert!(play.has(FLOATED));
    assert!(jumps_to_the_hide(&mut play), "lamp: {}", play.pos());
    // Noon comes over the culvert's wall as well.
    let mut play = Play::at(beside);
    boards(&mut play);
    play.turn(Hour::Noon);
    assert!(jumps_to_the_hide(&mut play), "noon: {}", play.pos());
}

#[test]
fn nobody_swims_up_to_the_hide() {
    for (x, z) in [
        (-451.0, 152.0),
        (-459.0, 152.0),
        (-455.0, 148.0),
        (-455.0, 156.0),
    ] {
        let mut play = Play::at(Vec3::new(x, 26.7, z));
        for t in 0..600 {
            play.steer(-455.4, 152.0, if t % 60 == 0 { button::JUMP } else { 0 });
        }
        assert!(!play.has(MINUTES + 7), "from {x} {z}: {}", play.pos());
    }
}

#[test]
fn the_low_sun_drops_the_stone_on_the_drowned_bell() {
    let edge = Vec3::new(-518.5, YARD, 123.3);
    let stone = thing(27);
    let mut play = Play::at(Vec3::new(-508.0, YARD, 126.0));
    play.walk(edge.x, edge.z, 300);
    assert!(!play.has(TOLLED) && !play.has(MINUTES + 8), "it hangs");
    assert_eq!(play.world.held.progress[stone], 0);
    let mut play = Play::at(Vec3::new(-508.0, YARD, 126.0));
    play.turn(Hour::Dusk);
    play.go(0, 200);
    assert!(play.has(TOLLED));
    play.walk(edge.x, edge.z, 300);
    assert!(play.has(MINUTES + 8), "{}", play.pos());
    // A lamp held near does it too.
    let mut play = Play::at(Vec3::new(-508.0, YARD, 123.3));
    play.lamp(true);
    play.walk(edge.x, edge.z, 300);
    play.go(0, 100);
    play.walk(edge.x, edge.z, 30);
    assert!(play.has(TOLLED) && play.has(MINUTES + 8), "{}", play.pos());
}

#[test]
fn water_that_stands_round_her_lets_her_out() {
    for (at, to) in [
        (tower(1.25, YARD, 0.0), tower(-1.5, YARD, 0.0)),
        (tower(4.2, YARD, 0.0), tower(7.0, YARD, 0.0)),
    ] {
        let mut play = Play::at(at + Vec3::X * 0.1);
        play.lamp(true);
        play.put(at + Vec3::X * 0.1);
        play.go(0, 5);
        play.lamp(false);
        play.walk(to.x, to.z, 200);
        assert!(play.pos().distance(to) < 1.0, "from {at}: {}", play.pos());
    }
}

#[test]
fn the_dipper_holds_the_churchyard() {
    let mut play = Play::at(Vec3::new(-497.0, YARD, 131.0));
    play.go(0, 600);
    let dipper = play
        .world
        .foes
        .list
        .iter()
        .find(|f| (f.pos - Vec3::new(-504.0, YARD, 128.0)).length() < 16.0);
    let dipper = dipper.expect("a warden");
    assert!((dipper.pos.y - YARD).abs() < 0.2, "{}", dipper.pos);
}

#[test]
fn what_stands_there() {
    let solids = VALLEY
        .field
        .shapes()
        .solids
        .iter()
        .filter(|s| s.room == PLACE)
        .count();
    let held: Vec<_> = VALLEY
        .held
        .iter()
        .filter(|h| (20..30).contains(&h.look))
        .collect();
    println!("{solids} solids, {} held", held.len());
    assert!(solids >= 40 && held.len() <= 22);
    assert_eq!(held.iter().filter(|h| h.kind == Kind::Fall).count(), 9);
}
