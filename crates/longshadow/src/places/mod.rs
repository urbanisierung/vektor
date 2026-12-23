//! What stands in the valley: one file per place, each adding its solids and held things.

mod haverley;
mod needle;
pub mod wayside;

use crate::{Solid, held::Held, land::Land};
use alloc::vec::Vec;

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

/// `Solid::room` holds the index of the place in `map::PLACES`, so that each place's look finds its own.
#[derive(Default)]
pub struct Built {
    pub solids: Vec<Solid>,
    pub held: Vec<Held>,
}

pub fn build(land: &Land) -> Built {
    let mut built = Built::default();
    haverley::build(land, &mut built);
    needle::build(land, &mut built);
    wayside::build(land, &mut built);
    built
}
