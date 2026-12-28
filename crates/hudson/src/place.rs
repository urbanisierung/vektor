//! Where one flies. All maps are as large and lie in the same numbers: their middle is at 0, 0.

use crate::surface::{self, Runway};
use netplay::glam::Vec3;

/// The numbers of `Place` in packages/hudson-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Place {
    #[default]
    NewYork,
    Karlsruhe,
    /// The next three are the way from Karlsruhe over the Alps, `route` in tasks.rs.
    Allgaeu,
    Dolomites,
    Venice,
}

/// Where flights begin: place, heading in degrees clockwise from north. Each says in which city it lies.
pub const STARTS: [(Place, Vec3, f32); 14] = [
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
    // Over the Forggensee, towards the castles before the first rocks.
    (Place::Allgaeu, Vec3::new(-8900.0, 1350.0, -13_400.0), 128.0),
    // Down the Plansee, mountains on both sides.
    (Place::Allgaeu, Vec3::new(1300.0, 1350.0, -900.0), 239.0),
    // Over the Eibsee, the wall of the Zugspitze ahead.
    (Place::Allgaeu, Vec3::new(9500.0, 2300.0, -1500.0), 164.0),
    // Towards the Drei Zinnen, their north walls ahead.
    (
        Place::Dolomites,
        Vec3::new(8000.0, 2750.0, -16_200.0),
        151.0,
    ),
    // Over Misurina, down to Cortina.
    (Place::Dolomites, Vec3::new(7500.0, 2600.0, -6800.0), 242.0),
    // Over the lagoon beside the long bridge, the city ahead.
    (Place::Venice, Vec3::new(-4500.0, 450.0, -2200.0), 130.0),
    // Over the open sea, in through the mouth of the lagoon.
    (Place::Venice, Vec3::new(8500.0, 350.0, 3300.0), 283.0),
    // From Burano's coloured houses southwards.
    (Place::Venice, Vec3::new(6900.0, 320.0, -6200.0), 222.0),
];

/// Karlsruhe/Baden-Baden 21/03. The grass of the glider fields is no runway.
const KARLSRUHE: [Runway; 1] = [((-13_804.0, 15_458.0), (-15_374.0, 18_001.0))];

/// The Lido's grass 05/23, Marco Polo 04R/22L and 04L/22R.
const VENICE: [Runway; 3] = [
    ((3433.0, 2631.0), (4234.0, 2046.0)),
    ((-332.0, -5030.0), (1517.0, -7075.0)),
    ((-191.0, -4886.0), (2036.0, -7348.0)),
];

impl Place {
    pub const ALL: [Self; 5] = [
        Self::NewYork,
        Self::Karlsruhe,
        Self::Allgaeu,
        Self::Dolomites,
        Self::Venice,
    ];
    /// Anything unknown is New York.
    pub fn from_raw(place: u32) -> Self {
        Self::ALL.get(place as usize).copied().unwrap_or_default()
    }
    pub fn runways(self) -> &'static [Runway] {
        match self {
            Self::NewYork => &surface::NEW_YORK,
            Self::Karlsruhe => &KARLSRUHE,
            // Fields of grass alone.
            Self::Allgaeu | Self::Dolomites => &[],
            Self::Venice => &VENICE,
        }
    }
    /// No sea all around it: beyond the map the land goes on, and lakes lie as high as their shores.
    pub fn inland(self) -> bool {
        self != Self::NewYork
    }
}
