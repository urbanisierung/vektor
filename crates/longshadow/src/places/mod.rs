//! What stands in the valley: one file per place, each adding its solids and held things.

pub mod burn;
mod haverley;
pub mod needle;
pub mod ruin;
pub mod sallow;
pub mod stair;

use crate::{
    Solid, Valley, World,
    flags::Flags,
    held::Held,
    land::Land,
    light::{Hour, Lights},
};
use alloc::vec::Vec;
use netplay::glam::Vec3;

/// Of a solid (`SolidKind` in packages/longshadow-wasm): what it is made of, for steps, climbing and plain pictures.
pub mod kind {
    pub const STONE: u8 = 0;
    pub const WOOD: u8 = 1;
    pub const PLASTER: u8 = 2;
    pub const THATCH: u8 = 3;
    pub const BRONZE: u8 = 4;
}

/// `Solid::room` holds the index of the place in `map::PLACES`, so that each place's look finds its own.
#[derive(Default)]
pub struct Built {
    pub solids: Vec<Solid>,
    pub held: Vec<Held>,
    pub lamps: Vec<PlaceLamp>,
    pub bells: Vec<Bell>,
    pub spots: Vec<Spot>,
    pub zones: Vec<Zone>,
}

/// A lamp that belongs to a place. It burns always, or while its flag is set.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct PlaceLamp {
    pub at: Vec3,
    pub needs: Option<u16>,
}

/// Struck with the striker within `reach` it gives its hour. A bell without an hour only sounds.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bell {
    pub at: Vec3,
    pub reach: f32,
    pub hour: Option<Hour>,
    /// Silent until this flag is set, for example `BELL_WARDENS + hour`.
    pub needs: Option<u16>,
    /// Another flag that a stroke sets.
    pub sets: Option<u16>,
}

/// Sets a flag when Tam stands there: for minutes and landings.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Zone {
    pub at: Vec3,
    pub reach: f32,
    /// Only while the light stands at this hour.
    pub hour: Option<Hour>,
    pub needs: Option<u16>,
    pub sets: u16,
}

/// Where the use key does something.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Spot {
    pub at: Vec3,
    pub reach: f32,
    pub what: Use,
    /// Offered only while this flag is set.
    pub needs: Option<u16>,
}

/// `UseKind` in packages/longshadow-wasm has a number for each, see `Use::number`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Use {
    /// Sets this flag, and is gone.
    Flag(u16),
    /// A lever: always one of the two flags is set, once it has been used.
    Either(u16, u16),
    /// A lamp to rest at: embers and breath come back, and here she wakes.
    Rest,
    /// Turns this held mirror while the key is held: to the left, or where the stick says.
    Turn(u16),
}

pub fn build(land: &Land) -> Built {
    let mut built = Built::default();
    haverley::build(land, &mut built);
    needle::build(land, &mut built);
    sallow::build(land, &mut built);
    stair::build(land, &mut built);
    burn::build(land, &mut built);
    built
}

/// What happens in the places once per tick, after everything else.
pub fn step(world: &World, lights: &Lights, valley: &Valley, flags: &mut Flags) {
    let (light, tam) = (&world.light, world.hero.pos);
    for zone in &valley.zones {
        let on_time = zone.hour.is_none_or(|h| light.to == h && !light.turning());
        let allowed = zone.needs.is_none_or(|f| flags.get(f));
        if on_time && allowed && zone.at.distance_squared(tam) < zone.reach * zone.reach {
            flags.set(zone.sets, true);
        }
    }
    needle::step(flags);
    sallow::step(valley, &world.held, &world.foes, flags);
    burn::step(valley, light, tam, lights, flags);
}
