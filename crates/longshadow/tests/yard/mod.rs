//! A yard with something for each of Tam's moves and tools, and somebody who walks in it.
#![allow(dead_code)]

use longshadow::{
    Command, Solid, Valley, World, flags,
    foes::Arena,
    held::{Held, Kind},
    hero::{Act, Hero},
    land::{Cover, MIN, SIDE, SPACING},
    light::Hour,
    map,
    places::{Bell, PlaceLamp, Spot, Use},
    plants::Plants,
};
use netplay::{
    Game, Input, MAX_SEATS, Turn,
    glam::{Quat, Vec3},
    solid::Field,
};
use std::{f32::consts::PI, sync::LazyLock};

/// The yard's ground.
/// Of all bell wardens, far from everything else.
pub const ARENA: Vec3 = Vec3::new(700.0, Y, -700.0);
pub const Y: f32 = 50.0;
pub const CLIFF: f32 = 30.0;

fn wall(center: [f32; 3], half: [f32; 3]) -> Solid {
    Solid::new(center.into(), half.into(), 0, 0)
}

pub static YARD: LazyLock<Box<Valley>> = LazyLock::new(|| {
    let mut valley = World::level();
    for j in 0..SIDE {
        for i in 0..SIDE {
            let (x, z) = (MIN + i as f32 * SPACING, MIN + j as f32 * SPACING);
            let mut h = Y;
            if (180.0..=260.0).contains(&x) {
                // 70 degrees, up to the north.
                h += (2.75 * (-z - 10.0)).clamp(0.0, CLIFF);
            }
            if (290.0..=360.0).contains(&x) {
                // 50 degrees, down to the south.
                h += (40.0 - 1.19 * z).clamp(0.0, 40.0);
            }
            if map::LAKE.distance((x, z).into()) < 60.0 {
                h = map::LAKE_LEVEL - 8.0;
            }
            valley.land.heights[j * SIDE + i] = h;
        }
    }
    valley.land.cover.fill(Cover::Path);
    let mut solids = vec![
        // To climb: 12 m high, 6 m wide, south face at z = 0.
        wall([100.0, Y + 6.0, -2.0], [3.0, 6.0, 2.0]),
        // Behind it to the right an inner corner.
        wall([104.0, Y + 6.0, 1.0], [1.0, 6.0, 3.0]),
        // A house with eaves 40 cm wide.
        wall([120.0, Y + 2.0, -3.0], [4.0, 2.0, 3.0]),
        wall([120.0, Y + 4.15, -3.0], [4.4, 0.15, 3.4]),
        // To vault.
        wall([140.0, Y + 0.5, 0.0], [4.0, 0.5, 0.4]),
        // The same, thin.
        wall([132.0, Y + 0.5, 0.0], [2.0, 0.5, 0.06]),
        // Too high to step on to.
        wall([160.0, Y + 0.3, -5.0], [4.0, 0.3, 5.0]),
        // A wall with a ledge for the feet half way up.
        wall([170.0, Y + 10.0, -1.0], [3.0, 10.0, 1.0]),
        wall([170.0, Y + 5.0, 0.04], [3.0, 0.1, 0.09]),
        // Throws its shade to the east.
        wall([-206.0, Y + 6.0, 0.0], [1.0, 6.0, 12.0]),
        // A ramp of 30 degrees.
        wall([20.0, Y, -10.0], [3.0, 0.2, 8.0]).turned(Quat::from_rotation_x(PI / 6.0)),
    ];
    // Stairs up to the north.
    for i in 0..10 {
        let top = 0.3 * (i + 1) as f32;
        solids.push(wall(
            [150.0, Y + top / 2.0, -0.35 * i as f32 - 3.0],
            [2.0, top / 2.0, 3.0],
        ));
    }
    valley.plants = Plants::new(&valley.land, &solids);
    assert!(valley.plants.list.is_empty());
    // No warm air rises over it.
    valley.land.cover.fill(Cover::Marsh);
    valley.field = Field::new(solids);
    let box_ = |kind, x: f32, y: f32, size: [f32; 3]| {
        Held::new(kind, Vec3::new(x, Y + y, 0.0), size.into(), 4.0)
    };
    valley.held = vec![
        box_(Kind::Lift, -100.0, 0.1, [4.0, 0.2, 4.0]).travel(Vec3::Y * 8.0),
        box_(Kind::Gate, -120.0, 2.0, [4.0, 4.0, 1.0]).travel(Vec3::X * 10.0),
        box_(Kind::Wheel, -150.0, 1.0, [6.0, 6.0, 1.0]),
        // 3: a gate that a parasol can hold.
        box_(Kind::Gate, -170.0, 1.0, [2.0, 2.0, 0.4])
            .travel(Vec3::Y * 3.0)
            .sets(400),
        // 4 and 5, in the shade of a wall: a wheel, and a lift that it drives once flag 401 is set.
        box_(Kind::Wheel, -195.0, 1.5, [3.0, 3.0, 0.6]).sets(402),
        box_(Kind::Lift, -190.0, 0.1, [3.0, 0.2, 3.0])
            .travel(Vec3::Y * 4.0)
            .needs(401)
            .by(4),
        // 6: held water, 7: a stone that hangs, both in that shade.
        box_(Kind::Fall, -198.0, 4.0, [3.0, 8.0, 1.0]).travel(Vec3::new(0.0, -6.0, 4.0)),
        Held {
            time: 1.2,
            ..box_(Kind::Rock, -186.0, 5.0, [1.6, 1.6, 1.6]).travel(Vec3::NEG_Y * 4.2)
        },
        // 8: a mirror in the sun, 9: a leaf.
        box_(Kind::Mirror, -195.0, 1.5, [1.2, 1.2, 0.1]).at_z(30.0),
        box_(Kind::Leaf, -230.0, 1.0, [3.0, 0.2, 3.0]).travel(Vec3::X * 0.5),
    ];
    valley.lamps = vec![PlaceLamp {
        at: Vec3::new(-190.0, Y + 2.0, -7.0),
        needs: Some(403),
    }];
    valley.bells = vec![Bell {
        at: Vec3::new(0.0, Y + 1.2, 300.0),
        reach: 0.6,
        hour: Some(Hour::Noon),
        needs: Some(404),
        sets: None,
    }];
    let spot = |x: f32, z: f32, what| Spot {
        at: Vec3::new(x, Y + 0.8, z),
        reach: 1.8,
        what,
        needs: None,
    };
    valley.camps.clear();
    // All in the same place: set the flags of those that shall lie broken.
    let post = |x: f32, z: f32| Some((ARENA.x + x, ARENA.z + z));
    valley.arenas = [Some(Arena {
        at: ARENA,
        yaw: 0.0,
        radius: 16.0,
        posts: [
            post(6.0, 6.0),
            post(-6.0, 6.0),
            post(6.0, -6.0),
            post(-6.0, -6.0),
        ],
    }); 6];
    valley.spots = vec![
        spot(0.0, 320.0, Use::Flag(405)),
        spot(10.0, 320.0, Use::Rest),
        spot(20.0, 320.0, Use::Either(406, 407)),
        spot(-195.0, 31.0, Use::Turn(8)),
    ];
    valley
});

trait AtZ {
    fn at_z(self, z: f32) -> Self;
}
impl AtZ for Held {
    fn at_z(mut self, z: f32) -> Self {
        self.at.z = z;
        self
    }
}

pub struct Walk {
    pub world: World,
    pub tick: u32,
    /// Largest change of the drawn feet in one tick.
    pub jolt: f32,
}

/// Looks north.
pub const NORTH: Input = Input {
    x: 0,
    y: 127,
    buttons: 0,
    yaw: 0,
    pitch: 0,
};

pub fn held(input: Input, buttons: u16) -> Input {
    Input { buttons, ..input }
}
pub fn stick(x: i8, y: i8) -> Input {
    Input { x, y, ..NORTH }
}

impl Walk {
    pub fn new(x: f32, z: f32) -> Self {
        let mut world = World::new(1, 0);
        world.join(&YARD, 0);
        // The mirror looks away from the shade.
        world.held.progress[8] = 9000;
        world.hero = Hero::at(&YARD.land, x, z);
        for tool in 0..3 {
            world.command(&YARD, Command::SetFlag(flags::TOOLS + tool));
        }
        Self {
            world,
            tick: 0,
            jolt: 0.0,
        }
    }
    pub fn above(x: f32, height: f32, z: f32) -> Self {
        let mut walk = Self::new(x, z);
        walk.world.hero.pos.y += height;
        walk.world.hero.act = Act::Air;
        walk
    }
    pub fn tick(&mut self, input: Input) -> Hero {
        self.tick += 1;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input;
        let was = self.world.hero.shown();
        self.world.step(&YARD, &Turn::new(self.tick, &inputs));
        let hero = self.world.hero;
        let moved = hero.shown().distance(was);
        if moved > 0.24 && std::env::var("JOLTS").is_ok() {
            eprintln!("{} {moved} {:?} {}", self.tick, hero.act, hero.pos);
        }
        assert!(hero.pos.is_finite() && hero.vel.is_finite(), "{hero:?}");
        self.jolt = self.jolt.max(hero.shown().distance(was));
        hero
    }
    pub fn go(&mut self, input: Input, ticks: u32) -> Hero {
        (0..ticks).for_each(|_| {
            self.tick(input);
        });
        self.world.hero
    }
    /// Ticks until `done`, or panics.
    pub fn until(&mut self, input: Input, most: u32, done: impl Fn(&Hero) -> bool) -> u32 {
        for i in 0..most {
            if done(&self.tick(input)) {
                return i + 1;
            }
        }
        panic!("never: {:?}", self.world.hero);
    }
    /// Where she is, seen from the yard's ground.
    pub fn height(&self) -> f32 {
        self.world.hero.pos.y - Y
    }
}
