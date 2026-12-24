//! What stands in the valley: one file per place, each adding its solids and held things.

pub mod burn;
mod corrie;
mod glasswater;
mod haverley;
pub mod heliographs;
pub mod kit;
pub mod needle;
pub mod ruin;
pub mod sallow;
mod saltreach;
pub mod stair;
pub mod wayside;

use crate::{
    Solid,
    flags::Flags,
    foes::{
        Arena, Foes,
        camps::{self, Camp},
    },
    held::{Held, HeldState},
    hero::Hero,
    land::Land,
    light::{Hour, Light, Lights},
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

/// `Solid::room` of what belongs to no place.
pub const WILD: u8 = 8;
/// Of the four heliographs, which stand apart from every place.
pub const HILLTOPS: u8 = 9;

/// `Solid::room` holds the index of the place in `map::PLACES`, so that each place's look finds its own.
#[derive(Default)]
pub struct Built {
    pub solids: Vec<Solid>,
    pub held: Vec<Held>,
    pub lamps: Vec<PlaceLamp>,
    pub bells: Vec<Bell>,
    pub spots: Vec<Spot>,
    /// More wardens than the open country has.
    pub camps: Vec<Camp>,
    /// By `Hour` of the bell, the first for the Escapement: where the large warden stands.
    pub arenas: [Option<Arena>; 6],
    pub zones: Vec<Zone>,
    pub parts: Vec<Part>,
}

/// Tam's feet within `reach` set a flag for good: a lost minute found, a landing reached.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Zone {
    pub at: Vec3,
    pub reach: f32,
    pub sets: u16,
    pub needs: Option<u16>,
    /// Only while the light stands at this hour.
    pub hour: Option<Hour>,
}

/// Something the page draws in detail: a house, a boat, a table. The simulation knows only its solids. It is drawn by the
/// place's folder in apps/longshadow/src/places, which gets this list, so that nothing is placed twice.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Part {
    /// `PartKind` in packages/longshadow-wasm: 0..64 are `kit::part`, 64..128 those of the eastern places.
    pub kind: u8,
    /// Index in `map::PLACES`.
    pub place: u8,
    /// On the ground, in the middle.
    pub at: Vec3,
    /// 0 looks along -z, grows to the left.
    pub yaw: f32,
    /// Width, height, depth.
    pub size: Vec3,
    /// Bits and numbers that the kind explains; below 2^24.
    pub style: u32,
}

/// What a place may change in a tick.
pub struct Deeds<'a> {
    pub hero: &'a mut Hero,
    pub light: &'a Light,
    pub lights: &'a Lights,
    /// Also of a thing that lies in shade.
    pub held: &'a mut HeldState,
    pub flags: &'a mut Flags,
    pub foes: &'a Foes,
}

impl Deeds<'_> {
    /// Whether Tam's feet are within `reach` of p.
    pub fn near(&self, p: Vec3, reach: f32) -> bool {
        self.hero.pos.distance_squared(p) < reach * reach
    }
    pub fn lit(&self, valley: &crate::Valley, p: Vec3) -> bool {
        self.light.lit(valley, p, self.lights)
    }
}

/// Once per tick, after Tam. The logic of single places that no table can say; each looks first whether she is near.
pub fn step(valley: &crate::Valley, deeds: &mut Deeds<'_>) {
    for zone in &valley.zones {
        let near = deeds.near(zone.at, zone.reach);
        let on_time = zone
            .hour
            .is_none_or(|h| deeds.light.to == h && !deeds.light.turning());
        if near && on_time && zone.needs.is_none_or(|f| deeds.flags.get(f)) {
            deeds.flags.set(zone.sets, true);
        }
    }
    heliographs::step(valley, deeds);
    haverley::step(valley, deeds);
    glasswater::step(valley, deeds);
    corrie::step(valley, deeds);
    saltreach::step(valley, deeds);
    needle::step(deeds.flags);
    sallow::step(valley, deeds.held, deeds.foes, deeds.flags);
    burn::step(
        valley,
        deeds.light,
        deeds.hero.pos,
        deeds.lights,
        deeds.flags,
    );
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
    let mut built = Built {
        camps: camps::country(land),
        arenas: camps::arenas(land),
        ..Built::default()
    };
    haverley::build(land, &mut built);
    glasswater::build(land, &mut built);
    corrie::build(land, &mut built);
    saltreach::build(land, &mut built);
    needle::build(land, &mut built);
    sallow::build(land, &mut built);
    stair::build(land, &mut built);
    burn::build(land, &mut built);
    ruin::hands(&mut built);
    heliographs::build(land, &mut built);
    wayside::build(land, &mut built);
    built
}
