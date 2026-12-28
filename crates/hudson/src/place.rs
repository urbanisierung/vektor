//! Where one flies. Both maps are as large and lie in the same numbers: their middle is at 0, 0.

use crate::surface::{self, Runway};
use netplay::glam::Vec3;

/// The numbers of `Place` in packages/hudson-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Place {
    #[default]
    NewYork,
    Karlsruhe,
}

/// Where flights begin: place, heading in degrees clockwise from north. Each says in which city it lies.
pub const STARTS: [(Place, Vec3, f32); 6] = [
    // Over the Upper Bay, the Statue of Liberty ahead on the left, Lower Manhattan behind it.
    (Place::NewYork, Vec3::new(-6000.0, 320.0, 8800.0), 12.0),
    // Down the Hudson, abeam the George Washington Bridge.
    (Place::NewYork, Vec3::new(400.0, 400.0, -13_500.0), 208.0),
    // Over the East River, towards the Brooklyn Bridge.
    (Place::NewYork, Vec3::new(-1500.0, 300.0, 6500.0), 335.0),
    // Over the avenues of the Hardtwald, which all lead to the palace's tower.
    (Place::Karlsruhe, Vec3::new(9100.0, 400.0, -13_600.0), 180.0),
    // Down the Rhine, towards the bridges of Maxau.
    (Place::Karlsruhe, Vec3::new(-2300.0, 280.0, -5100.0), 45.0),
    // Out of the plain towards Baden-Baden, the Merkur behind it.
    (Place::Karlsruhe, Vec3::new(-6900.0, 480.0, 14_600.0), 134.0),
];

/// Karlsruhe/Baden-Baden 21/03. The grass of the glider fields is no runway.
const KARLSRUHE: [Runway; 1] = [((-13_804.0, 15_458.0), (-15_374.0, 18_001.0))];

impl Place {
    pub fn from_raw(place: u32) -> Self {
        if place == 1 {
            Self::Karlsruhe
        } else {
            Self::NewYork
        }
    }
    pub fn runways(self) -> &'static [Runway] {
        match self {
            Self::NewYork => &surface::NEW_YORK,
            Self::Karlsruhe => &KARLSRUHE,
        }
    }
    /// No sea around it: beyond the map the land goes on, and lakes lie as high as their shores.
    pub fn inland(self) -> bool {
        self == Self::Karlsruhe
    }
}
