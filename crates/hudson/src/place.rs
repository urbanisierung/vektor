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
    /// The next three are the way from Karlsruhe to Barcelona.
    MontBlanc,
    CostaBrava,
    Barcelona,
    /// And these the way to Rome.
    Como,
    CinqueTerre,
    Latium,
    /// The next three are the way from Karlsruhe over the highest Alps to the Riviera.
    Jungfrau,
    Matterhorn,
    Riviera,
    /// The next three are the way from Karlsruhe down the Rhine to Amsterdam.
    Loreley,
    Cologne,
    Amsterdam,
    /// The next three are the way from Karlsruhe west to Mont-Saint-Michel.
    IleDeFrance,
    Etretat,
    MontSaintMichel,
}

/// Where flights begin: place, heading in degrees clockwise from north. Each says in which city it lies.
pub const STARTS: [(Place, Vec3, f32); 54] = [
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
    // Down the valley of Chamonix, the white mountain ahead.
    (
        Place::MontBlanc,
        Vec3::new(1500.0, 2900.0, -10_500.0),
        203.0,
    ),
    // Up the Mer de Glace, between the needles.
    (Place::MontBlanc, Vec3::new(900.0, 3000.0, -3700.0), 148.0),
    // Over the sea, towards Cap de Creus.
    (
        Place::CostaBrava,
        Vec3::new(15_500.0, 420.0, -11_000.0),
        295.0,
    ),
    // Along the beach of the bay to the canals of Empuriabrava.
    (Place::CostaBrava, Vec3::new(-3000.0, 350.0, 3500.0), 355.0),
    // From the cliffs to the Medes islands.
    (Place::CostaBrava, Vec3::new(4600.0, 380.0, 11_800.0), 180.0),
    // In from the sea, over the beaches to the Sagrada Familia.
    (Place::Barcelona, Vec3::new(18_000.0, 480.0, 9600.0), 307.0),
    // Along the saw-toothed mountain, the abbey ahead.
    (
        Place::Barcelona,
        Vec3::new(-10_500.0, 1200.0, -13_000.0),
        245.0,
    ),
    // Over the ridge of Collserola, the city below.
    (Place::Barcelona, Vec3::new(5000.0, 950.0, 500.0), 128.0),
    // Down the lake, Bellagio where it parts.
    (Place::Como, Vec3::new(3300.0, 520.0, -7600.0), 192.0),
    // From Argegno northwards, the villas on the left.
    (Place::Como, Vec3::new(-7900.0, 480.0, 5200.0), 48.0),
    // Along the five villages, all of them ahead.
    (
        Place::CinqueTerre,
        Vec3::new(-15_800.0, 420.0, -4300.0),
        105.0,
    ),
    // Round the island, the church of Portovenere on its rock.
    (Place::CinqueTerre, Vec3::new(-600.0, 330.0, 5600.0), 100.0),
    // In from the sea, over the mouth of the Tiber.
    (Place::Latium, Vec3::new(-14_800.0, 450.0, 11_600.0), 75.0),
    // Towards the dome of St Peter's.
    (Place::Latium, Vec3::new(1800.0, 420.0, -8600.0), 112.0),
    // Over Lake Brienz, Interlaken ahead between its two lakes.
    (Place::Jungfrau, Vec3::new(8500.0, 1350.0, -15_600.0), 242.0),
    // Up the valley of Lauterbrunnen, between its cliffs.
    (Place::Jungfrau, Vec3::new(-300.0, 1420.0, -3700.0), 162.0),
    // Along the north walls: Eiger, Monk, Virgin.
    (Place::Jungfrau, Vec3::new(9500.0, 3000.0, -1500.0), 240.0),
    // Over the roofs of Zermatt, the Matterhorn ahead.
    (Place::Matterhorn, Vec3::new(-600.0, 3300.0, -2800.0), 233.0),
    // Over the ice of the Gorner glacier.
    (Place::Matterhorn, Vec3::new(5000.0, 3750.0, 3600.0), 272.0),
    // Along the shore, Monte Carlo ahead.
    (Place::Riviera, Vec3::new(14_700.0, 380.0, -7600.0), 292.0),
    // Past the light on Cap Ferrat.
    (Place::Riviera, Vec3::new(3500.0, 360.0, -2600.0), 196.0),
    // Over the Bay of Angels, along the promenade.
    (Place::Riviera, Vec3::new(300.0, 320.0, 400.0), 300.0),
    // Bingen on the left, the narrows ahead.
    (Place::Loreley, Vec3::new(15_500.0, 400.0, 16_500.0), 258.0),
    // Over Bacharach, the castle in the river ahead.
    (Place::Loreley, Vec3::new(2400.0, 280.0, 7600.0), 355.0),
    // Before the loop.
    (Place::Loreley, Vec3::new(-8200.0, 330.0, -9200.0), 318.0),
    // Down the river between the bridges.
    (Place::Cologne, Vec3::new(1700.0, 260.0, 1600.0), 332.0),
    (Place::Cologne, Vec3::new(2300.0, 340.0, -5600.0), 216.0),
    (Place::Cologne, Vec3::new(-2000.0, 320.0, 13_400.0), 332.0),
    // The IJ from the east.
    (Place::Amsterdam, Vec3::new(10_200.0, 270.0, 1000.0), 277.0),
    (Place::Amsterdam, Vec3::new(2400.0, 260.0, -6900.0), 330.0),
    // The beach of Zandvoort.
    (Place::Amsterdam, Vec3::new(-19_200.0, 300.0, 1500.0), 92.0),
    // Over Vincennes, Notre-Dame ahead.
    (
        Place::IleDeFrance,
        Vec3::new(10_200.0, 360.0, 2600.0),
        276.0,
    ),
    // Out of the Bois de Boulogne.
    (Place::IleDeFrance, Vec3::new(-5600.0, 330.0, 600.0), 94.0),
    (Place::IleDeFrance, Vec3::new(2100.0, 400.0, -5800.0), 190.0),
    // The Manneporte ahead, the chalk on the right.
    (Place::Etretat, Vec3::new(-6600.0, 220.0, -10_700.0), 72.0),
    (Place::Etretat, Vec3::new(9000.0, 330.0, 17_000.0), 260.0),
    (Place::Etretat, Vec3::new(8300.0, 240.0, -18_900.0), 241.0),
    (
        Place::MontSaintMichel,
        Vec3::new(-600.0, 260.0, 9200.0),
        143.0,
    ),
    (
        Place::MontSaintMichel,
        Vec3::new(-5600.0, 280.0, -11_800.0),
        172.0,
    ),
    (
        Place::MontSaintMichel,
        Vec3::new(2300.0, 240.0, 19_000.0),
        5.0,
    ),
];

/// Karlsruhe/Baden-Baden 21/03. The grass of the glider fields is no runway.
const KARLSRUHE: [Runway; 1] = [((-13_804.0, 15_458.0), (-15_374.0, 18_001.0))];

/// The Lido's grass 05/23, Marco Polo 04R/22L and 04L/22R.
const VENICE: [Runway; 3] = [
    ((3433.0, 2631.0), (4234.0, 2046.0)),
    ((-332.0, -5030.0), (1517.0, -7075.0)),
    ((-191.0, -4886.0), (2036.0, -7348.0)),
];

/// Empuriabrava 17/35.
const COSTA_BRAVA: [Runway; 1] = [((-5093.0, -7084.0), (-4863.0, -6313.0))];
/// El Prat 06L/24R, 02/20 and 06R/24L, Sabadell 13/31.
const BARCELONA: [Runway; 4] = [
    ((3943.0, 17_964.0), (6988.0, 16_577.0)),
    ((6229.0, 16_182.0), (5411.0, 18_570.0)),
    ((4534.0, 19_179.0), (6950.0, 18_076.0)),
    ((6735.0, -7591.0), (7608.0, -6930.0)),
];
/// Sarzana 17/35.
const CINQUE_TERRE: [Runway; 1] = [((15_023.0, 917.0), (15_038.0, -184.0))];
/// Fiumicino 16R/34L, 16L/34R and 07/25, Ciampino 15/33, Urbe 16/34.
const LATIUM: [Runway; 5] = [
    ((-12_742.0, 2718.0), (-11_577.0, 6439.0)),
    ((-8666.0, 3057.0), (-9823.0, -657.0)),
    ((-12_257.0, 4516.0), (-9166.0, 3373.0)),
    ((17_323.0, 3554.0), (18_326.0, 5501.0)),
    ((9954.0, -12_989.0), (10_319.0, -11_974.0)),
];
/// Reichenbach 04/22, in the valley of the Kander.
const JUNGFRAU: [Runway; 1] = [((-17_270.0, -1179.0), (-16_709.0, -1879.0))];
/// Nice 04R/22L and 04L/22R.
const RIVIERA: [Runway; 2] = [
    ((-7849.0, 3693.0), (-5762.0, 1600.0)),
    ((-7662.0, 3068.0), (-5915.0, 1314.0)),
];
/// Nannhausen 06/24 on the Hunsrück.
const LORELEY: [Runway; 1] = [((-18_925.0, 17_931.0), (-18_394.0, 17_596.0))];
/// Cologne Bonn 14L/32R, 14R/32L, 06/24, and Hangelar 11/29.
const COLOGNE: [Runway; 4] = [
    ((11_866.0, 4389.0), (14_435.0, 7196.0)),
    ((11_288.0, 5458.0), (12_544.0, 6831.0)),
    ((11_493.0, 6648.0), (13_706.0, 5588.0)),
    ((13_826.0, 16_505.0), (14_786.0, 16_828.0)),
];
/// Schiphol: Polderbaan, Zwanenburgbaan, Kaagbaan, Buitenveldertbaan, Aalsmeerbaan, Oostbaan.
const AMSTERDAM: [Runway; 6] = [
    ((-6193.0, 6821.0), (-5982.0, 3035.0)),
    ((-4258.0, 9797.0), (-4074.0, 6508.0)),
    ((-4469.0, 11_332.0), (-1564.0, 9509.0)),
    ((-3654.0, 8146.0), (-210.0, 7955.0)),
    ((-1539.0, 11_007.0), (-1348.0, 7626.0)),
    ((-1116.0, 9947.0), (205.0, 8438.0)),
];
/// Orly 07/25, 02/20 and 06/24, Le Bourget 07/25, 09/27 and 03/21.
const ILE_DE_FRANCE: [Runway; 6] = [
    ((-387.0, 15_739.0), (2817.0, 14_020.0)),
    ((3990.0, 16_009.0), (4742.0, 13_736.0)),
    ((2666.0, 15_801.0), (5849.0, 14_911.0)),
    ((7461.0, -11_456.0), (9130.0, -12_133.0)),
    ((7272.0, -11_331.0), (9034.0, -11_477.0)),
    ((7777.0, -9905.0), (8669.0, -11_835.0)),
];
/// Octeville 04/22.
const ETRETAT: [Runway; 1] = [((-11_003.0, 7603.0), (-9430.0, 5928.0))];
/// Avranches 03/21, Granville 07/25.
const MONT_SAINT_MICHEL: [Runway; 2] = [
    ((10_490.0, 11_190.0), (10_977.0, 10_460.0)),
    ((-1571.0, -13_383.0), (-826.0, -13_734.0)),
];

impl Place {
    pub const ALL: [Self; 20] = [
        Self::NewYork,
        Self::Karlsruhe,
        Self::Allgaeu,
        Self::Dolomites,
        Self::Venice,
        Self::MontBlanc,
        Self::CostaBrava,
        Self::Barcelona,
        Self::Como,
        Self::CinqueTerre,
        Self::Latium,
        Self::Jungfrau,
        Self::Matterhorn,
        Self::Riviera,
        Self::Loreley,
        Self::Cologne,
        Self::Amsterdam,
        Self::IleDeFrance,
        Self::Etretat,
        Self::MontSaintMichel,
    ];
    /// Anything unknown is New York.
    pub fn from_raw(place: u32) -> Self {
        Self::ALL.get(place as usize).copied().unwrap_or_default()
    }
    pub fn runways(self) -> &'static [Runway] {
        match self {
            Self::NewYork => &surface::NEW_YORK,
            Self::Karlsruhe => &KARLSRUHE,
            // Fields of grass alone, or none.
            Self::Allgaeu | Self::Dolomites | Self::MontBlanc | Self::Como | Self::Matterhorn => {
                &[]
            }
            Self::Venice => &VENICE,
            Self::CostaBrava => &COSTA_BRAVA,
            Self::Barcelona => &BARCELONA,
            Self::CinqueTerre => &CINQUE_TERRE,
            Self::Latium => &LATIUM,
            Self::Jungfrau => &JUNGFRAU,
            Self::Riviera => &RIVIERA,
            Self::Loreley => &LORELEY,
            Self::Cologne => &COLOGNE,
            Self::Amsterdam => &AMSTERDAM,
            Self::IleDeFrance => &ILE_DE_FRANCE,
            Self::Etretat => &ETRETAT,
            Self::MontSaintMichel => &MONT_SAINT_MICHEL,
        }
    }
    /// No sea all around it: beyond the map the land goes on, and lakes lie as high as their shores.
    pub fn inland(self) -> bool {
        self != Self::NewYork
    }
}
