//! The others in the air. Each flies a fixed route, so where it is follows from the time alone;
//! only how far it keeps clear of the player is state.

use crate::maths::{asin, atan2, floor, smooth, sqrt};
use crate::place::Place;
use netplay::glam::{Quat, Vec3};
use netplay::{DT, Reader, Writer};

pub const COUNT: usize = crate::TRAFFIC;

const HELI: u8 = 0;
const LIGHT: u8 = 1;
const AIRLINER: u8 = 2;
const BLIMP: u8 = 3;
const SEA: u8 = 4;
/// By kind: turns of propeller or rotor per second.
const TURNS: [f32; 5] = [6.5, 40.0, 55.0, 18.0, 35.0];

/// Kinds, the same numbers as `Other` in packages/hudson-wasm: heli 0, light 1, airliner 2, blimp 3, sea 4.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Other {
    pub kind: u8,
    pub pos: Vec3,
    pub vel: Vec3,
    pub rot: Quat,
    /// Of propeller or rotor per second.
    pub turns: f32,
}

/// A place on a closed route: x, height, z, speed there.
type Point = [f32; 4];
/// Most places of a route.
const POINTS: usize = 32;

/// Helicopters: from West 30th Street down the west side of the Hudson to the statue, up the east side.
const TOUR: &[Point] = &[
    [-3200.0, 70.0, -2750.0, 14.0],
    [-3750.0, 180.0, -2850.0, 35.0],
    [-4300.0, 300.0, -1800.0, 45.0],
    [-4550.0, 310.0, -300.0, 45.0],
    [-5000.0, 310.0, 2400.0, 45.0],
    [-5300.0, 310.0, 4200.0, 45.0],
    [-5600.0, 310.0, 5700.0, 42.0],
    [-5250.0, 310.0, 6350.0, 40.0],
    [-4850.0, 320.0, 5800.0, 42.0],
    [-5030.0, 320.0, 4200.0, 45.0],
    [-4730.0, 320.0, 2400.0, 45.0],
    [-4280.0, 320.0, -300.0, 45.0],
    [-4030.0, 320.0, -1800.0, 45.0],
    [-3350.0, 330.0, -3400.0, 45.0],
    [-2600.0, 340.0, -4900.0, 45.0],
    [-1500.0, 340.0, -6700.0, 45.0],
    [-900.0, 340.0, -7900.0, 40.0],
    [-1400.0, 340.0, -8450.0, 40.0],
    [-1900.0, 340.0, -7800.0, 40.0],
    [-2900.0, 340.0, -5600.0, 45.0],
    [-3800.0, 320.0, -3900.0, 40.0],
    [-3700.0, 180.0, -3100.0, 30.0],
];
/// Helicopters: down the East River from 34th Street to Pier 6 at Wall Street and back.
const EAST: &[Point] = &[
    [20.0, 70.0, -1350.0, 14.0],
    [180.0, 180.0, -650.0, 35.0],
    [150.0, 300.0, 600.0, 45.0],
    [-250.0, 310.0, 1900.0, 45.0],
    [-1100.0, 280.0, 2500.0, 40.0],
    [-2300.0, 170.0, 2930.0, 30.0],
    [-3100.0, 70.0, 3380.0, 14.0],
    [-3400.0, 140.0, 3950.0, 25.0],
    [-2900.0, 220.0, 4300.0, 35.0],
    [-2100.0, 280.0, 3850.0, 40.0],
    [-1100.0, 320.0, 2950.0, 45.0],
    [150.0, 340.0, 2200.0, 45.0],
    [650.0, 340.0, 900.0, 45.0],
    [620.0, 330.0, -700.0, 40.0],
    [520.0, 250.0, -1800.0, 30.0],
    [290.0, 160.0, -1880.0, 25.0],
];
/// Helicopters: higher, between Midtown and the George Washington Bridge.
const BRIDGE: &[Point] = &[
    [-3400.0, 420.0, -1800.0, 40.0],
    [-3200.0, 420.0, -3300.0, 45.0],
    [-2500.0, 420.0, -4900.0, 45.0],
    [-900.0, 420.0, -7500.0, 45.0],
    [400.0, 420.0, -9800.0, 45.0],
    [1600.0, 440.0, -12_800.0, 45.0],
    [1700.0, 440.0, -14_200.0, 40.0],
    [1000.0, 440.0, -14_400.0, 40.0],
    [600.0, 440.0, -13_200.0, 45.0],
    [-400.0, 420.0, -10_000.0, 45.0],
    [-1800.0, 420.0, -7500.0, 45.0],
    [-3200.0, 420.0, -5000.0, 45.0],
    [-4100.0, 420.0, -3000.0, 45.0],
    [-4350.0, 420.0, -1500.0, 40.0],
    [-4000.0, 420.0, -800.0, 36.0],
    [-3500.0, 420.0, -1000.0, 36.0],
];
/// Light aircraft: the whole Hudson corridor.
const HUDSON: &[Point] = &[
    [-4300.0, 520.0, -1800.0, 55.0],
    [-4550.0, 520.0, -300.0, 55.0],
    [-5000.0, 520.0, 2400.0, 55.0],
    [-5300.0, 520.0, 4200.0, 55.0],
    [-5850.0, 520.0, 5900.0, 52.0],
    [-5300.0, 520.0, 7250.0, 50.0],
    [-4650.0, 520.0, 6100.0, 52.0],
    [-5030.0, 520.0, 4200.0, 55.0],
    [-4730.0, 520.0, 2400.0, 55.0],
    [-4280.0, 520.0, -300.0, 55.0],
    [-4030.0, 520.0, -1800.0, 55.0],
    [-3000.0, 530.0, -4200.0, 55.0],
    [-700.0, 540.0, -8200.0, 55.0],
    [1600.0, 540.0, -12_800.0, 55.0],
    [3900.0, 560.0, -17_500.0, 55.0],
    [3800.0, 560.0, -19_400.0, 50.0],
    [2500.0, 560.0, -19_200.0, 50.0],
    [800.0, 540.0, -13_500.0, 55.0],
    [-1700.0, 540.0, -8200.0, 55.0],
    [-3900.0, 530.0, -4200.0, 55.0],
];
/// Light aircraft: out over Long Island Sound.
const SOUND: &[Point] = &[
    [15_200.0, 420.0, -8500.0, 52.0],
    [17_300.0, 440.0, -11_700.0, 55.0],
    [19_300.0, 460.0, -15_500.0, 55.0],
    [19_500.0, 460.0, -17_800.0, 48.0],
    [18_300.0, 450.0, -18_200.0, 48.0],
    [16_800.0, 430.0, -15_000.0, 55.0],
    [14_200.0, 400.0, -10_000.0, 55.0],
    [13_900.0, 400.0, -8300.0, 48.0],
    [14_500.0, 400.0, -7800.0, 48.0],
];
/// Seaplanes: down on the East River off 23rd Street, off again northwards, round over Queens.
const RIVER: &[Point] = &[
    [-150.0, 130.0, 2200.0, 34.0],
    [0.0, 60.0, 1200.0, 30.0],
    [70.0, 1.5, 350.0, 24.0],
    [150.0, 1.5, -150.0, 14.0],
    [240.0, 1.5, -650.0, 24.0],
    [330.0, 1.5, -1100.0, 30.0],
    [500.0, 90.0, -2000.0, 35.0],
    [1100.0, 220.0, -2900.0, 40.0],
    [2000.0, 300.0, -2700.0, 40.0],
    [2300.0, 320.0, -1500.0, 40.0],
    [2000.0, 320.0, 1000.0, 40.0],
    [1200.0, 300.0, 2800.0, 40.0],
    [200.0, 240.0, 3300.0, 38.0],
    [-250.0, 180.0, 2900.0, 35.0],
];
/// The blimp: around the middle of Central Park.
const PARK: &[Point] = &[
    [1120.0, 500.0, -5800.0, 14.0],
    [915.0, 500.0, -5305.0, 14.0],
    [420.0, 500.0, -5100.0, 14.0],
    [-75.0, 500.0, -5305.0, 14.0],
    [-280.0, 500.0, -5800.0, 14.0],
    [-75.0, 500.0, -6295.0, 14.0],
    [420.0, 500.0, -6500.0, 14.0],
    [915.0, 500.0, -6295.0, 14.0],
];

/// The end of a runway where airliners come down: where, height of the field, and the way back
/// up the approach (unit, x and z).
#[derive(Clone, Copy)]
struct Runway {
    x: f32,
    /// At its end.
    elevation: f32,
    /// Metres that it climbs in one.
    climb: f32,
    z: f32,
    out: [f32; 2],
}

/// Kennedy 31R and 22L, LaGuardia 22, Newark 22L.
const KENNEDY_31: Runway = Runway {
    x: 16_850.0,
    elevation: 4.0,
    climb: 0.0,
    z: 11_370.0,
    out: [0.857, 0.515],
};
const KENNEDY_22: Runway = Runway {
    x: 17_820.0,
    elevation: 4.0,
    climb: 0.0,
    z: 7950.0,
    out: [0.515, -0.857],
};
const LAGUARDIA_22: Runway = Runway {
    x: 8350.0,
    elevation: 6.0,
    climb: 0.0,
    z: -6160.0,
    out: [0.53, -0.848],
};
const NEWARK_22: Runway = Runway {
    x: -16_240.0,
    elevation: 5.0,
    climb: 0.0,
    z: 2500.0,
    out: [0.438, -0.899],
};

/// Metres out where an approach begins, its speed, where braking starts (past the runway's
/// end it counts down), how hard, and the speed at which the aircraft is gone.
const OUT: f64 = 22_000.0;
const APPROACH: f64 = 72.0;
const BRAKE_AT: f64 = -600.0;
const BRAKING: f64 = 1.8;
const ROLLED: f64 = 8.0;
/// Of three degrees.
const SLOPE: f32 = 0.0524;
/// Seconds from one airliner to the next on the same way.
const EVERY: f64 = 440.0;

#[derive(Clone, Copy)]
enum Way {
    Round(u8, &'static [Point]),
    Land(Runway),
}

/// Who flies which way, and how far through it (0..1) each is when the flight begins.
/// At most `COUNT`.
type Fleet = [(Way, f32)];
fn fleet(place: Place) -> &'static Fleet {
    match place {
        Place::NewYork => &NEW_YORK,
        Place::Karlsruhe => &KARLSRUHE,
        Place::Allgaeu => ALLGAEU,
        Place::Dolomites => DOLOMITES,
        Place::Venice => VENICE,
        Place::MontBlanc => MONT_BLANC,
        Place::CostaBrava => COSTA_BRAVA,
        Place::Barcelona => BARCELONA,
        Place::Como => COMO,
        Place::CinqueTerre => CINQUE_TERRE,
        Place::Latium => LATIUM,
        Place::Jungfrau => JUNGFRAU,
        Place::Matterhorn => MATTERHORN,
        Place::Riviera => RIVIERA,
        Place::Loreley => LORELEY,
        Place::Cologne => COLOGNE,
        Place::Amsterdam => AMSTERDAM,
        Place::IleDeFrance => ILE_DE_FRANCE,
        Place::Etretat => ETRETAT,
        Place::MontSaintMichel => MONT_SAINT_MICHEL,
    }
}

static NEW_YORK: [(Way, f32); COUNT] = {
    use Way::{Land, Round};
    [
        (Round(HELI, TOUR), 0.02),
        (Round(HELI, TOUR), 0.36),
        (Round(HELI, TOUR), 0.69),
        (Round(HELI, EAST), 0.1),
        (Round(HELI, EAST), 0.43),
        (Round(HELI, EAST), 0.77),
        (Round(HELI, BRIDGE), 0.2),
        (Round(HELI, BRIDGE), 0.7),
        (Round(LIGHT, HUDSON), 0.05),
        (Round(LIGHT, HUDSON), 0.4),
        (Round(LIGHT, HUDSON), 0.72),
        (Round(LIGHT, SOUND), 0.0),
        (Round(LIGHT, SOUND), 0.33),
        (Round(LIGHT, SOUND), 0.66),
        (Land(KENNEDY_31), 0.3),
        (Land(KENNEDY_31), 0.8),
        (Land(KENNEDY_22), 0.55),
        (Land(LAGUARDIA_22), 0.15),
        (Land(LAGUARDIA_22), 0.65),
        (Land(NEWARK_22), 0.45),
        (Land(NEWARK_22), 0.95),
        (Round(BLIMP, PARK), 0.0),
        (Round(SEA, RIVER), 0.8),
        (Round(SEA, RIVER), 0.3),
    ]
};

/// Helicopters: the port, the palace and the old town of Durlach.
const FAN: &[Point] = &[
    [2600.0, 260.0, -8300.0, 40.0],
    [5200.0, 300.0, -9700.0, 45.0],
    [7800.0, 310.0, -10_900.0, 42.0],
    [9900.0, 310.0, -10_500.0, 40.0],
    [11_900.0, 320.0, -9200.0, 45.0],
    [14_300.0, 370.0, -8500.0, 42.0],
    [15_300.0, 390.0, -7500.0, 35.0],
    [14_200.0, 380.0, -6500.0, 42.0],
    [11_500.0, 340.0, -6100.0, 45.0],
    [8700.0, 320.0, -6700.0, 45.0],
    [5900.0, 300.0, -7300.0, 45.0],
    [3600.0, 270.0, -7300.0, 42.0],
];
/// Helicopters: between Baden-Baden's hills and the airport.
const SPA: &[Point] = &[
    [-13_300.0, 70.0, 16_000.0, 14.0],
    [-12_400.0, 200.0, 16_400.0, 35.0],
    [-9500.0, 380.0, 17_300.0, 45.0],
    [-6200.0, 520.0, 18_400.0, 45.0],
    [-3300.0, 640.0, 19_300.0, 42.0],
    [-1200.0, 760.0, 19_000.0, 40.0],
    [-900.0, 760.0, 17_600.0, 40.0],
    [-2900.0, 640.0, 15_600.0, 42.0],
    [-6500.0, 480.0, 14_600.0, 45.0],
    [-10_200.0, 320.0, 14_800.0, 45.0],
    [-12_600.0, 180.0, 15_300.0, 30.0],
];
/// Light aircraft: along the Rhine, down one side and up the other.
const RHINE: &[Point] = &[
    [-13_700.0, 520.0, 12_700.0, 45.0],
    [-11_900.0, 520.0, 7500.0, 55.0],
    [-9200.0, 520.0, 2000.0, 55.0],
    [-6400.0, 520.0, -3000.0, 55.0],
    [-1200.0, 520.0, -6200.0, 55.0],
    [1500.0, 530.0, -11_000.0, 55.0],
    [4600.0, 530.0, -15_600.0, 55.0],
    [6300.0, 530.0, -18_200.0, 45.0],
    [7700.0, 530.0, -17_300.0, 45.0],
    [5900.0, 530.0, -14_300.0, 52.0],
    [2700.0, 530.0, -10_600.0, 55.0],
    [-100.0, 520.0, -5200.0, 55.0],
    [-5400.0, 520.0, -1900.0, 55.0],
    [-8100.0, 520.0, 3000.0, 55.0],
    [-10_800.0, 520.0, 8000.0, 55.0],
    [-12_000.0, 520.0, 12_900.0, 45.0],
];
/// Light aircraft: over the edge of the Black Forest.
const FOREST: &[Point] = &[
    [9500.0, 760.0, -1500.0, 52.0],
    [12_500.0, 820.0, 2500.0, 52.0],
    [12_000.0, 980.0, 7500.0, 50.0],
    [9000.0, 1080.0, 12_500.0, 50.0],
    [4500.0, 1080.0, 17_300.0, 50.0],
    [900.0, 980.0, 16_200.0, 50.0],
    [1500.0, 860.0, 11_000.0, 52.0],
    [4300.0, 760.0, 6000.0, 52.0],
    [6800.0, 740.0, 1000.0, 52.0],
];
/// Seaplanes: down on the Rhine at Maxau, round over the Palatinate and back.
const MAXAU: &[Point] = &[
    [-3300.0, 130.0, -4480.0, 34.0],
    [-1500.0, 60.0, -5500.0, 30.0],
    [-200.0, 1.5, -6780.0, 24.0],
    [130.0, 1.5, -7130.0, 14.0],
    [480.0, 1.5, -7600.0, 24.0],
    [900.0, 1.5, -8420.0, 30.0],
    [1350.0, 90.0, -9800.0, 35.0],
    [900.0, 220.0, -11_000.0, 40.0],
    [-900.0, 300.0, -11_300.0, 40.0],
    [-3200.0, 320.0, -10_000.0, 40.0],
    [-5200.0, 320.0, -7800.0, 40.0],
    [-6300.0, 300.0, -5600.0, 40.0],
    [-5700.0, 240.0, -4200.0, 38.0],
    [-4500.0, 180.0, -4050.0, 35.0],
];
/// The blimp: around the palace.
const PALACE: &[Point] = &[
    [9900.0, 480.0, -9300.0, 14.0],
    [9665.0, 480.0, -8735.0, 14.0],
    [9100.0, 480.0, -8500.0, 14.0],
    [8535.0, 480.0, -8735.0, 14.0],
    [8300.0, 480.0, -9300.0, 14.0],
    [8535.0, 480.0, -9865.0, 14.0],
    [9100.0, 480.0, -10_100.0, 14.0],
    [9665.0, 480.0, -9865.0, 14.0],
];
/// Karlsruhe/Baden-Baden 21.
const BADEN_21: Runway = Runway {
    x: -13_939.0,
    elevation: 5.0,
    climb: 0.0,
    z: 15_676.0,
    out: [0.5255, -0.8508],
};
static KARLSRUHE: [(Way, f32); COUNT] = {
    use Way::{Land, Round};
    [
        (Round(HELI, FAN), 0.02),
        (Round(HELI, FAN), 0.27),
        (Round(HELI, FAN), 0.52),
        (Round(HELI, FAN), 0.77),
        (Round(HELI, SPA), 0.1),
        (Round(HELI, SPA), 0.43),
        (Round(HELI, SPA), 0.77),
        (Round(LIGHT, RHINE), 0.05),
        (Round(LIGHT, RHINE), 0.22),
        (Round(LIGHT, RHINE), 0.38),
        (Round(LIGHT, RHINE), 0.55),
        (Round(LIGHT, RHINE), 0.72),
        (Round(LIGHT, RHINE), 0.88),
        (Round(LIGHT, FOREST), 0.0),
        (Round(LIGHT, FOREST), 0.2),
        (Round(LIGHT, FOREST), 0.4),
        (Round(LIGHT, FOREST), 0.6),
        (Round(LIGHT, FOREST), 0.8),
        (Land(BADEN_21), 0.3),
        (Land(BADEN_21), 0.8),
        (Round(BLIMP, PALACE), 0.0),
        (Round(SEA, MAXAU), 0.8),
        (Round(SEA, MAXAU), 0.47),
        (Round(SEA, MAXAU), 0.13),
    ]
};

/// Light aircraft: round the lakes before the first rocks.
const LAKES: &[Point] = &[
    [-7500.0, 1500.0, -16_800.0, 52.0],
    [-4200.0, 1500.0, -15_200.0, 55.0],
    [-3300.0, 1550.0, -12_600.0, 50.0],
    [-5600.0, 1600.0, -11_200.0, 50.0],
    [-8600.0, 1600.0, -11_200.0, 52.0],
    [-11_800.0, 1550.0, -12_800.0, 52.0],
    [-11_600.0, 1500.0, -15_800.0, 52.0],
];
/// Helicopters: high round the summit of the Zugspitze.
const SUMMIT: &[Point] = &[
    [11_700.0, 3250.0, 3600.0, 40.0],
    [14_200.0, 3250.0, 4600.0, 42.0],
    [15_000.0, 3250.0, 7000.0, 42.0],
    [13_600.0, 3250.0, 9200.0, 42.0],
    [10_800.0, 3250.0, 9600.0, 42.0],
    [8800.0, 3200.0, 7600.0, 42.0],
    [9000.0, 3200.0, 4900.0, 42.0],
];
static ALLGAEU: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, LAKES), 0.1),
        (Round(LIGHT, LAKES), 0.45),
        (Round(LIGHT, LAKES), 0.8),
        (Round(HELI, SUMMIT), 0.0),
        (Round(HELI, SUMMIT), 0.5),
    ]
};
/// Light aircraft: wide round the Drei Zinnen.
const ZINNEN: &[Point] = &[
    [10_500.0, 3400.0, -14_600.0, 50.0],
    [13_600.0, 3400.0, -13_800.0, 50.0],
    [14_900.0, 3400.0, -11_000.0, 50.0],
    [13_400.0, 3400.0, -8300.0, 50.0],
    [10_400.0, 3400.0, -7600.0, 50.0],
    [7800.0, 3400.0, -9400.0, 50.0],
    [7900.0, 3400.0, -12_600.0, 50.0],
];
/// Helicopters: over the valley of Cortina.
const CORTINA: &[Point] = &[
    [-1900.0, 2150.0, -5200.0, 40.0],
    [-700.0, 2150.0, -2800.0, 42.0],
    [300.0, 2150.0, 0.0, 42.0],
    [1500.0, 2150.0, 2500.0, 40.0],
    [600.0, 2200.0, 3500.0, 36.0],
    [-1000.0, 2200.0, 1500.0, 42.0],
    [-2300.0, 2200.0, -1500.0, 42.0],
    [-3000.0, 2200.0, -4300.0, 38.0],
];
static DOLOMITES: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, ZINNEN), 0.0),
        (Round(LIGHT, ZINNEN), 0.5),
        (Round(HELI, CORTINA), 0.2),
        (Round(HELI, CORTINA), 0.7),
    ]
};
/// Helicopters: round the old city, over the water.
const LAGOON: &[Point] = &[
    [-2900.0, 420.0, 1500.0, 40.0],
    [-2200.0, 420.0, 3300.0, 42.0],
    [-200.0, 420.0, 3700.0, 42.0],
    [2200.0, 420.0, 3400.0, 42.0],
    [3000.0, 420.0, 1500.0, 40.0],
    [1900.0, 420.0, -900.0, 42.0],
    [-300.0, 420.0, -1300.0, 42.0],
    [-2300.0, 420.0, -300.0, 42.0],
];
/// Light aircraft: along the outer beaches.
const BEACH: &[Point] = &[
    [4900.0, 480.0, 4300.0, 52.0],
    [2200.0, 480.0, 8000.0, 55.0],
    [800.0, 480.0, 12_000.0, 55.0],
    [-1300.0, 480.0, 16_500.0, 52.0],
    [-3600.0, 480.0, 16_900.0, 45.0],
    [-3500.0, 480.0, 13_500.0, 52.0],
    [-1500.0, 480.0, 9500.0, 55.0],
    [1200.0, 480.0, 5800.0, 55.0],
    [6500.0, 480.0, 1400.0, 52.0],
    [10_500.0, 480.0, -1700.0, 52.0],
    [14_000.0, 480.0, -2700.0, 48.0],
    [14_200.0, 480.0, 100.0, 48.0],
    [9000.0, 480.0, 2600.0, 55.0],
];
/// Marco Polo 04R.
const MARCO_POLO_04: Runway = Runway {
    x: -230.0,
    elevation: 2.0,
    climb: 0.0,
    z: -5143.0,
    out: [-0.671, 0.742],
};
static VENICE: &Fleet = {
    use Way::{Land, Round};
    &[
        (Round(HELI, LAGOON), 0.1),
        (Round(HELI, LAGOON), 0.6),
        (Round(LIGHT, BEACH), 0.0),
        (Round(LIGHT, BEACH), 0.35),
        (Round(LIGHT, BEACH), 0.7),
        (Land(MARCO_POLO_04), 0.1),
        (Land(MARCO_POLO_04), 0.6),
    ]
};

/// Light aircraft: high round the needles of Chamonix.
const MASSIF: &[Point] = &[
    [-3500.0, 3900.0, -1000.0, 50.0],
    [-500.0, 4000.0, -5500.0, 50.0],
    [3500.0, 4250.0, -6500.0, 50.0],
    [4500.0, 4450.0, -1000.0, 50.0],
    [1200.0, 4300.0, 2500.0, 50.0],
    [-2500.0, 4100.0, 2200.0, 50.0],
];
/// Helicopters: up and down the valley of Chamonix.
const VALLEY: &[Point] = &[
    [-7700.0, 1950.0, 2000.0, 40.0],
    [-4500.0, 1950.0, -100.0, 42.0],
    [-2300.0, 1950.0, -1900.0, 42.0],
    [-200.0, 2000.0, -4100.0, 42.0],
    [1300.0, 2050.0, -6200.0, 40.0],
    [1900.0, 2100.0, -7300.0, 36.0],
    [1500.0, 2100.0, -8000.0, 34.0],
    [700.0, 2100.0, -7700.0, 34.0],
    [100.0, 2050.0, -6400.0, 38.0],
    [-1200.0, 2000.0, -4700.0, 42.0],
    [-3100.0, 1950.0, -2700.0, 42.0],
    [-5000.0, 1950.0, -450.0, 42.0],
    [-8000.0, 1950.0, 900.0, 38.0],
    [-8500.0, 1950.0, 1600.0, 34.0],
];
/// Light aircraft: round the bay of Roses.
const BAY: &[Point] = &[
    [-3500.0, 520.0, -3000.0, 52.0],
    [-3600.0, 520.0, 4000.0, 52.0],
    [-1500.0, 520.0, 7600.0, 52.0],
    [2500.0, 520.0, 5500.0, 52.0],
    [6000.0, 520.0, 500.0, 52.0],
    [5500.0, 520.0, -3500.0, 52.0],
    [1500.0, 520.0, -5200.0, 52.0],
];
/// Helicopters: along the rocks of the cape.
const CAPE: &[Point] = &[
    [9800.0, 460.0, -6500.0, 42.0],
    [10_500.0, 460.0, -10_000.0, 42.0],
    [13_300.0, 460.0, -12_800.0, 42.0],
    [14_500.0, 460.0, -10_500.0, 42.0],
    [13_000.0, 460.0, -7000.0, 42.0],
    [11_000.0, 460.0, -5000.0, 42.0],
];
/// Helicopters: along the beaches and round the harbour.
const BEACHES: &[Point] = &[
    [17_800.0, 320.0, 7000.0, 42.0],
    [15_900.0, 320.0, 9200.0, 42.0],
    [14_900.0, 320.0, 11_200.0, 42.0],
    [13_500.0, 340.0, 13_300.0, 42.0],
    [14_800.0, 340.0, 14_400.0, 42.0],
    [16_500.0, 330.0, 12_500.0, 42.0],
    [18_200.0, 320.0, 9500.0, 42.0],
];
/// Light aircraft: behind the ridge of Collserola.
const HILLS: &[Point] = &[
    [9500.0, 1050.0, -1500.0, 52.0],
    [5000.0, 1050.0, 500.0, 52.0],
    [500.0, 1000.0, 3500.0, 52.0],
    [-2500.0, 1000.0, 1500.0, 52.0],
    [-1000.0, 1000.0, -3500.0, 52.0],
    [4500.0, 1000.0, -6000.0, 52.0],
    [9000.0, 1050.0, -5000.0, 52.0],
];
/// Seaplanes: up and down the lake.
const LAKE: &[Point] = &[
    [-300.0, 640.0, -2500.0, 40.0],
    [1500.0, 620.0, -4600.0, 40.0],
    [4300.0, 560.0, -7600.0, 40.0],
    [5000.0, 620.0, -7000.0, 40.0],
    [3300.0, 600.0, -3600.0, 40.0],
    [3200.0, 600.0, -300.0, 40.0],
    [1600.0, 620.0, -2600.0, 40.0],
];
/// Light aircraft: high over both arms of the lake.
const VILLAS: &[Point] = &[
    [-3500.0, 1450.0, 500.0, 50.0],
    [500.0, 1450.0, -3500.0, 50.0],
    [4500.0, 1500.0, -7000.0, 50.0],
    [6000.0, 1600.0, -3500.0, 50.0],
    [5200.0, 1700.0, 1500.0, 50.0],
    [3500.0, 1700.0, 5500.0, 50.0],
    [-500.0, 1650.0, 6500.0, 50.0],
    [-3500.0, 1500.0, 4000.0, 50.0],
];
/// Light aircraft: off the five villages.
const VILLAGES: &[Point] = &[
    [-14_500.0, 560.0, -1500.0, 50.0],
    [-9500.0, 560.0, -1500.0, 50.0],
    [-5000.0, 560.0, 2200.0, 50.0],
    [-500.0, 560.0, 6000.0, 50.0],
    [-2500.0, 560.0, 8800.0, 50.0],
    [-8000.0, 560.0, 4500.0, 50.0],
    [-13_500.0, 560.0, 1500.0, 50.0],
];
/// Helicopters: round the gulf.
const GULF: &[Point] = &[
    [3300.0, 480.0, 1500.0, 42.0],
    [5200.0, 480.0, 100.0, 42.0],
    [7000.0, 480.0, 1200.0, 42.0],
    [7600.0, 480.0, 4000.0, 42.0],
    [6800.0, 480.0, 6500.0, 42.0],
    [5800.0, 480.0, 5000.0, 42.0],
    [4700.0, 480.0, 3300.0, 42.0],
];
/// Light aircraft: along the beach.
const COAST: &[Point] = &[
    [-17_500.0, 560.0, -2500.0, 52.0],
    [-16_300.0, 560.0, 2500.0, 52.0],
    [-15_200.0, 560.0, 8500.0, 52.0],
    [-13_500.0, 560.0, 13_500.0, 52.0],
    [-9500.0, 560.0, 17_000.0, 52.0],
    [-10_500.0, 560.0, 19_000.0, 52.0],
    [-15_500.0, 560.0, 15_000.0, 52.0],
    [-17_500.0, 560.0, 8500.0, 52.0],
    [-19_000.0, 560.0, 1500.0, 52.0],
];
/// Helicopters: wide round the old city.
const SEVEN_HILLS: &[Point] = &[
    [4800.0, 520.0, -9500.0, 42.0],
    [8000.0, 520.0, -11_000.0, 42.0],
    [11_500.0, 520.0, -9000.0, 42.0],
    [12_500.0, 520.0, -5500.0, 42.0],
    [10_500.0, 520.0, -2500.0, 42.0],
    [7000.0, 520.0, -2200.0, 42.0],
    [4600.0, 520.0, -4500.0, 42.0],
];
/// El Prat 24R.
const EL_PRAT_24: Runway = Runway {
    x: 6988.0,
    elevation: 4.0,
    climb: 0.0,
    z: 16_577.0,
    out: [0.910, -0.4145],
};
/// Fiumicino 34L.
const FIUMICINO_34: Runway = Runway {
    x: -11_577.0,
    elevation: 2.0,
    climb: 0.0,
    z: 6439.0,
    out: [0.2988, 0.9543],
};
/// Light aircraft: past the three walls and over the high ice.
const THREE_WALLS: &[Point] = &[
    [2500.0, 4350.0, 2000.0, 50.0],
    [6500.0, 4350.0, -500.0, 50.0],
    [11_000.0, 4400.0, -500.0, 50.0],
    [13_500.0, 4500.0, 4500.0, 50.0],
    [11_500.0, 4500.0, 9500.0, 50.0],
    [7000.0, 4500.0, 9000.0, 50.0],
    [2500.0, 4400.0, 6000.0, 50.0],
];
/// Helicopters: up and down the valley of Lauterbrunnen.
const FALLS: &[Point] = &[
    [-1900.0, 1550.0, -7300.0, 40.0],
    [-900.0, 1650.0, -4700.0, 42.0],
    [500.0, 1700.0, -1200.0, 42.0],
    [900.0, 1750.0, 2200.0, 40.0],
    [600.0, 1850.0, 4200.0, 34.0],
    [100.0, 1900.0, 4500.0, 32.0],
    [-100.0, 1900.0, 3700.0, 34.0],
    [100.0, 1800.0, 1200.0, 40.0],
    [-400.0, 1750.0, -2300.0, 42.0],
    [-1500.0, 1650.0, -5100.0, 42.0],
    [-2600.0, 1550.0, -7300.0, 38.0],
    [-2400.0, 1550.0, -8100.0, 36.0],
];
/// Light aircraft: a wide round between the Matterhorn and Monte Rosa.
const ZERMATT: &[Point] = &[
    [-6200.0, 4300.0, -1500.0, 50.0],
    [-1500.0, 4200.0, -3000.0, 50.0],
    [3500.0, 4250.0, -500.0, 50.0],
    [5500.0, 4400.0, 3000.0, 50.0],
    [2500.0, 4450.0, 5000.0, 50.0],
    [-2500.0, 4350.0, 4000.0, 50.0],
];
/// Helicopters: from above Zermatt up to the glaciers.
const RESCUE: &[Point] = &[
    [600.0, 2980.0, -4500.0, 40.0],
    [450.0, 2980.0, -5300.0, 36.0],
    [0.0, 2980.0, -5700.0, 36.0],
    [-450.0, 2980.0, -5300.0, 36.0],
    [-700.0, 2980.0, -4500.0, 40.0],
    [-1100.0, 3020.0, -2000.0, 40.0],
    [-1700.0, 3150.0, 1200.0, 40.0],
    [-1500.0, 3400.0, 3000.0, 34.0],
    [-500.0, 3450.0, 3200.0, 34.0],
    [100.0, 3300.0, 1500.0, 38.0],
    [300.0, 3080.0, -1800.0, 42.0],
];
/// Light aircraft: along the shore from Cap d'Ail to Menton and back over the sea.
const AZURE: &[Point] = &[
    [5000.0, 620.0, -3300.0, 52.0],
    [9000.0, 620.0, -4200.0, 52.0],
    [12_500.0, 620.0, -5900.0, 52.0],
    [16_500.0, 620.0, -8200.0, 52.0],
    [18_500.0, 620.0, -7200.0, 52.0],
    [17_000.0, 620.0, -4500.0, 52.0],
    [11_000.0, 620.0, -1500.0, 52.0],
    [5500.0, 620.0, -500.0, 52.0],
];
/// Helicopters: between the airport and Monaco, a few hundred metres off the shore.
const SHUTTLE: &[Point] = &[
    [-4450.0, 160.0, 2250.0, 36.0],
    [-1500.0, 200.0, 1800.0, 50.0],
    [2300.0, 220.0, 2200.0, 50.0],
    [5500.0, 220.0, -1500.0, 50.0],
    [8500.0, 200.0, -3500.0, 45.0],
    [9900.0, 170.0, -4300.0, 30.0],
    [10_300.0, 180.0, -3900.0, 32.0],
    [9000.0, 220.0, -2500.0, 48.0],
    [6000.0, 240.0, -300.0, 50.0],
    [2600.0, 240.0, 3000.0, 50.0],
    [-1500.0, 220.0, 2800.0, 50.0],
    [-4250.0, 170.0, 3000.0, 36.0],
];
/// Nice 04L, in from the sea.
const NICE_04: Runway = Runway {
    x: -7662.0,
    elevation: 3.0,
    climb: 0.0,
    z: 3068.0,
    out: [-0.7057, 0.7085],
};
static JUNGFRAU: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, THREE_WALLS), 0.0),
        (Round(LIGHT, THREE_WALLS), 0.35),
        (Round(LIGHT, THREE_WALLS), 0.7),
        (Round(HELI, FALLS), 0.1),
        (Round(HELI, FALLS), 0.6),
    ]
};
static MATTERHORN: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, ZERMATT), 0.0),
        (Round(LIGHT, ZERMATT), 0.5),
        (Round(HELI, RESCUE), 0.1),
        (Round(HELI, RESCUE), 0.6),
    ]
};
static RIVIERA: &Fleet = {
    use Way::{Land, Round};
    &[
        (Round(HELI, SHUTTLE), 0.0),
        (Round(HELI, SHUTTLE), 0.35),
        (Round(HELI, SHUTTLE), 0.7),
        (Round(LIGHT, AZURE), 0.1),
        (Round(LIGHT, AZURE), 0.45),
        (Round(LIGHT, AZURE), 0.8),
        (Land(NICE_04), 0.1),
        (Land(NICE_04), 0.6),
    ]
};
/// Light aircraft: high along the gorge, from Bingen to the Loreley and back.
const GORGE: &[Point] = &[
    [9500.0, 680.0, 15_500.0, 50.0],
    [5500.0, 680.0, 11_500.0, 50.0],
    [2200.0, 680.0, 7000.0, 50.0],
    [-500.0, 680.0, 2000.0, 50.0],
    [-2600.0, 680.0, -2600.0, 50.0],
    [-1500.0, 680.0, -4600.0, 50.0],
    [800.0, 680.0, -3000.0, 50.0],
    [3200.0, 680.0, 4000.0, 50.0],
    [7000.0, 680.0, 9500.0, 50.0],
    [11_500.0, 680.0, 13_500.0, 50.0],
];
/// Helicopters: over the loop of Boppard and the two castles of the brothers.
const LOOP: &[Point] = &[
    [-7200.0, 620.0, -8000.0, 42.0],
    [-9000.0, 620.0, -9500.0, 42.0],
    [-10_900.0, 620.0, -10_900.0, 42.0],
    [-11_600.0, 620.0, -12_500.0, 40.0],
    [-10_300.0, 620.0, -13_700.0, 40.0],
    [-8300.0, 620.0, -12_900.0, 42.0],
    [-6600.0, 620.0, -11_000.0, 42.0],
];
/// Light aircraft: a wide round over Cologne.
const DOM: &[Point] = &[
    [2600.0, 560.0, -6500.0, 50.0],
    [-2500.0, 560.0, -6000.0, 50.0],
    [-4800.0, 560.0, -2000.0, 50.0],
    [-3000.0, 560.0, 2500.0, 50.0],
    [1500.0, 560.0, 4500.0, 50.0],
    [4800.0, 560.0, 1500.0, 50.0],
    [5000.0, 560.0, -3500.0, 50.0],
];
/// Helicopters: along the right bank and back.
const DEUTZ: &[Point] = &[
    [1900.0, 430.0, 600.0, 42.0],
    [1500.0, 430.0, -1200.0, 42.0],
    [1300.0, 430.0, -2900.0, 42.0],
    [2000.0, 430.0, -4700.0, 42.0],
    [2900.0, 430.0, -4400.0, 40.0],
    [2700.0, 430.0, -2500.0, 42.0],
    [2600.0, 430.0, -500.0, 42.0],
    [2700.0, 430.0, 800.0, 40.0],
];
/// Cologne Bonn 14R, in over the heath; it climbs with the land.
const COLOGNE_14: Runway = Runway {
    x: 11_288.0,
    elevation: 30.0,
    climb: 0.0066,
    z: 5458.0,
    out: [-0.675, -0.738],
};
/// Light aircraft: over the beaches from IJmuiden to Zandvoort and back behind the dunes.
const DUNES: &[Point] = &[
    [-16_500.0, 480.0, -7000.0, 50.0],
    [-17_600.0, 480.0, -2500.0, 50.0],
    [-18_200.0, 480.0, 2500.0, 50.0],
    [-16_500.0, 480.0, 4500.0, 50.0],
    [-14_000.0, 480.0, 2500.0, 50.0],
    [-13_000.0, 480.0, -3000.0, 50.0],
    [-13_800.0, 480.0, -7500.0, 50.0],
];
/// Helicopters: around the rings of canals and along the IJ.
const CANALS: &[Point] = &[
    [9000.0, 430.0, -300.0, 42.0],
    [6500.0, 430.0, -200.0, 42.0],
    [4300.0, 430.0, 1000.0, 42.0],
    [4000.0, 430.0, 3000.0, 42.0],
    [5600.0, 430.0, 4600.0, 42.0],
    [7800.0, 430.0, 4200.0, 42.0],
    [9300.0, 430.0, 2400.0, 42.0],
];
/// Schiphol: the Kaagbaan, in from the south-west.
const KAAGBAAN: Runway = Runway {
    x: -4469.0,
    elevation: 1.3,
    climb: 0.0,
    z: 11_332.0,
    out: [-0.847, 0.532],
};
static LORELEY: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, GORGE), 0.0),
        (Round(LIGHT, GORGE), 0.35),
        (Round(LIGHT, GORGE), 0.7),
        (Round(HELI, LOOP), 0.1),
        (Round(HELI, LOOP), 0.6),
    ]
};
static COLOGNE: &Fleet = {
    use Way::{Land, Round};
    &[
        (Round(HELI, DEUTZ), 0.1),
        (Round(HELI, DEUTZ), 0.6),
        (Round(LIGHT, DOM), 0.0),
        (Round(LIGHT, DOM), 0.35),
        (Round(LIGHT, DOM), 0.7),
        (Land(COLOGNE_14), 0.1),
        (Land(COLOGNE_14), 0.6),
    ]
};
static AMSTERDAM: &Fleet = {
    use Way::{Land, Round};
    &[
        (Round(HELI, CANALS), 0.0),
        (Round(HELI, CANALS), 0.5),
        (Round(LIGHT, DUNES), 0.1),
        (Round(LIGHT, DUNES), 0.45),
        (Round(LIGHT, DUNES), 0.8),
        (Land(KAAGBAAN), 0.1),
        (Land(KAAGBAAN), 0.6),
    ]
};
/// Light aircraft: a wide round over the western suburbs of Paris, past La Défense.
const SUBURBS: &[Point] = &[
    [-4200.0, 620.0, -5200.0, 50.0],
    [-8200.0, 620.0, -7600.0, 50.0],
    [-12_500.0, 620.0, -5500.0, 50.0],
    [-13_500.0, 620.0, -500.0, 50.0],
    [-9500.0, 620.0, 3800.0, 50.0],
    [-5200.0, 620.0, 4600.0, 50.0],
    [-3600.0, 620.0, 600.0, 50.0],
];
/// Helicopters: along the Seine and back over the south of the city.
const SEINE: &[Point] = &[
    [-3900.0, 480.0, 2600.0, 42.0],
    [-3000.0, 480.0, -300.0, 42.0],
    [-700.0, 480.0, -900.0, 42.0],
    [1800.0, 480.0, 500.0, 42.0],
    [4300.0, 480.0, 2700.0, 42.0],
    [2500.0, 480.0, 3600.0, 42.0],
    [-800.0, 480.0, 3400.0, 42.0],
];
/// Orly 25, in over the Seine.
const ORLY_25: Runway = Runway {
    x: 5849.0,
    elevation: 54.3,
    climb: 0.0,
    z: 14_911.0,
    out: [0.963, -0.269],
};
static ILE_DE_FRANCE: &Fleet = {
    use Way::{Land, Round};
    &[
        (Round(HELI, SEINE), 0.0),
        (Round(HELI, SEINE), 0.5),
        (Round(LIGHT, SUBURBS), 0.1),
        (Round(LIGHT, SUBURBS), 0.45),
        (Round(LIGHT, SUBURBS), 0.8),
        (Land(ORLY_25), 0.1),
        (Land(ORLY_25), 0.6),
    ]
};
/// Light aircraft: along the white cliffs from Le Havre to Fécamp and back over the fields.
const ALABASTER: &[Point] = &[
    [-12_600.0, 430.0, 7500.0, 50.0],
    [-9500.0, 430.0, -2500.0, 50.0],
    [-6000.0, 430.0, -10_500.0, 50.0],
    [-2200.0, 430.0, -14_300.0, 50.0],
    [5000.0, 430.0, -17_300.0, 50.0],
    [6500.0, 430.0, -13_000.0, 50.0],
    [1000.0, 430.0, -7000.0, 50.0],
    [-5500.0, 430.0, 2500.0, 50.0],
];
/// Helicopters: over the mouth of the Seine.
const ESTUARY: &[Point] = &[
    [-7500.0, 430.0, 14_500.0, 42.0],
    [-1500.0, 430.0, 17_500.0, 42.0],
    [4500.0, 430.0, 16_500.0, 42.0],
    [5000.0, 430.0, 14_500.0, 42.0],
    [0.0, 430.0, 13_300.0, 42.0],
    [-5000.0, 430.0, 13_000.0, 42.0],
];
static ETRETAT: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, ALABASTER), 0.0),
        (Round(LIGHT, ALABASTER), 0.35),
        (Round(LIGHT, ALABASTER), 0.7),
        (Round(HELI, ESTUARY), 0.1),
        (Round(HELI, ESTUARY), 0.6),
    ]
};
/// Light aircraft: around the whole bay.
const BAY_OF_THE_MONT: &[Point] = &[
    [-5800.0, 460.0, -8500.0, 50.0],
    [-3200.0, 460.0, 1000.0, 50.0],
    [-800.0, 460.0, 8000.0, 50.0],
    [-1500.0, 460.0, 13_500.0, 50.0],
    [3500.0, 460.0, 16_800.0, 50.0],
    [8500.0, 460.0, 13_500.0, 50.0],
    [6000.0, 460.0, 8000.0, 50.0],
    [2500.0, 460.0, 2500.0, 50.0],
    [-1000.0, 460.0, -6000.0, 50.0],
];
/// Helicopters: once around the Mont and the islet.
const TIDE: &[Point] = &[
    [1200.0, 430.0, 10_500.0, 42.0],
    [900.0, 430.0, 13_800.0, 42.0],
    [2600.0, 430.0, 15_300.0, 42.0],
    [4600.0, 430.0, 14_000.0, 42.0],
    [4500.0, 430.0, 11_300.0, 42.0],
    [2900.0, 430.0, 9700.0, 42.0],
];
static MONT_SAINT_MICHEL: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, BAY_OF_THE_MONT), 0.0),
        (Round(LIGHT, BAY_OF_THE_MONT), 0.35),
        (Round(LIGHT, BAY_OF_THE_MONT), 0.7),
        (Round(HELI, TIDE), 0.1),
        (Round(HELI, TIDE), 0.6),
    ]
};
static MONT_BLANC: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, MASSIF), 0.0),
        (Round(LIGHT, MASSIF), 0.5),
        (Round(HELI, VALLEY), 0.1),
        (Round(HELI, VALLEY), 0.6),
    ]
};
static COSTA_BRAVA: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, BAY), 0.0),
        (Round(LIGHT, BAY), 0.35),
        (Round(LIGHT, BAY), 0.7),
        (Round(HELI, CAPE), 0.2),
        (Round(HELI, CAPE), 0.7),
    ]
};
static BARCELONA: &Fleet = {
    use Way::{Land, Round};
    &[
        (Round(HELI, BEACHES), 0.0),
        (Round(HELI, BEACHES), 0.35),
        (Round(HELI, BEACHES), 0.7),
        (Round(LIGHT, HILLS), 0.1),
        (Round(LIGHT, HILLS), 0.45),
        (Round(LIGHT, HILLS), 0.8),
        (Land(EL_PRAT_24), 0.1),
        (Land(EL_PRAT_24), 0.6),
    ]
};
static COMO: &Fleet = {
    use Way::Round;
    &[
        (Round(SEA, LAKE), 0.1),
        (Round(SEA, LAKE), 0.6),
        (Round(LIGHT, VILLAS), 0.0),
        (Round(LIGHT, VILLAS), 0.35),
        (Round(LIGHT, VILLAS), 0.7),
    ]
};
static CINQUE_TERRE: &Fleet = {
    use Way::Round;
    &[
        (Round(LIGHT, VILLAGES), 0.0),
        (Round(LIGHT, VILLAGES), 0.35),
        (Round(LIGHT, VILLAGES), 0.7),
        (Round(HELI, GULF), 0.2),
        (Round(HELI, GULF), 0.7),
    ]
};
static LATIUM: &Fleet = {
    use Way::{Land, Round};
    &[
        (Round(LIGHT, COAST), 0.0),
        (Round(LIGHT, COAST), 0.35),
        (Round(LIGHT, COAST), 0.7),
        (Round(HELI, SEVEN_HILLS), 0.0),
        (Round(HELI, SEVEN_HILLS), 0.35),
        (Round(HELI, SEVEN_HILLS), 0.7),
        (Land(FIUMICINO_34), 0.1),
        (Land(FIUMICINO_34), 0.6),
    ]
};

/// A closed route with the seconds at which each place is reached.
struct Round {
    points: &'static [Point],
    at: [f64; POINTS + 1],
}

fn place(p: Point) -> Vec3 {
    Vec3::new(p[0], p[1], p[2])
}

impl Round {
    fn new(points: &'static [Point]) -> Self {
        let mut at = [0.0; POINTS + 1];
        for (i, &a) in points.iter().enumerate() {
            let b = points[(i + 1) % points.len()];
            let length = place(a).distance(place(b));
            at[i + 1] = at[i] + f64::from(2.0 * length / (a[3] + b[3]));
        }
        Self { points, at }
    }

    fn period(&self) -> f64 {
        self.at[self.points.len()]
    }

    /// The velocity at a place: along the line through its neighbours. Level where the height
    /// turns or stays, so that nothing dips under the water or a pad.
    fn tangent(&self, i: usize) -> Vec3 {
        let n = self.points.len();
        let (before, here, after) = (
            self.points[(i + n - 1) % n],
            self.points[i % n],
            self.points[(i + 1) % n],
        );
        let mut way = place(after) - place(before);
        let level = (here[1] - before[1]) * (after[1] - here[1]) <= 0.0;
        if level {
            way.y = 0.0;
        }
        way.normalize_or_zero() * here[3]
    }

    /// Place and velocity, a Hermite curve between two places.
    fn sample(&self, seconds: f64) -> (Vec3, Vec3) {
        let t = seconds.rem_euclid(self.period());
        let n = self.points.len();
        let i = (0..n - 1).find(|&i| t < self.at[i + 1]).unwrap_or(n - 1);
        let long = (self.at[i + 1] - self.at[i]) as f32;
        let s = (t - self.at[i]) as f32 / long;
        let (a, b) = (place(self.points[i]), place(self.points[(i + 1) % n]));
        let (m, k) = (self.tangent(i) * long, self.tangent(i + 1) * long);
        let d = b - a;
        let two = d * 3.0 - m * 2.0 - k;
        let three = m + k - d * 2.0;
        (
            a + (m + (two + three * s) * s) * s,
            (m + (two * 2.0 + three * (3.0 * s)) * s) / long,
        )
    }
}

/// Seconds that an approach takes, and the second at which braking begins.
fn approach() -> (f64, f64) {
    let brake = (OUT - BRAKE_AT) / APPROACH;
    (brake + (APPROACH - ROLLED) / BRAKING, brake)
}

/// Place, velocity and height over the field of an airliner, `u` seconds after it appeared.
fn landing(runway: Runway, u: f64) -> (Vec3, Vec3, f32) {
    let brake = approach().1;
    let over = (u - brake).max(0.0);
    let gone = APPROACH * u - 0.5 * BRAKING * over * over;
    let speed = (APPROACH - BRAKING * over) as f32;
    let left = (OUT - gone) as f32;
    // Down the slope to a point before the runway's end, rounded off into the ground.
    let (s, round) = (left + 300.0, 200.0);
    let (high, slope) = if s >= round {
        (s * SLOPE, SLOPE)
    } else if s > -round {
        let k = SLOPE / (4.0 * round);
        ((s + round) * (s + round) * k, 2.0 * (s + round) * k)
    } else {
        (0.0, 0.0)
    };
    let [x, z] = runway.out;
    // It climbs from its end on, eased in over 300 m, or the wheels would feel a kink.
    let (on, ease) = ((-left).max(0.0), 300.0);
    let climbed = runway.climb
        * if on < ease {
            on * on / (2.0 * ease)
        } else {
            on - ease / 2.0
        };
    let slope = slope - runway.climb * (on / ease).min(1.0);
    (
        Vec3::new(
            runway.x + x * left,
            runway.elevation + 4.0 + high + climbed,
            runway.z + z * left,
        ),
        Vec3::new(-x, -slope, -z) * speed,
        high,
    )
}

/// Place and velocity on the route alone, `ahead` seconds from `seconds`.
fn route(place: Place, index: usize, seconds: f32, ahead: f64) -> Option<(u8, Vec3, Vec3)> {
    let &(way, offset) = fleet(place).get(index)?;
    match way {
        Way::Round(kind, points) => {
            let round = Round::new(points);
            let t = f64::from(seconds) + ahead + f64::from(offset) * round.period();
            let (pos, vel) = round.sample(t);
            Some((kind, pos, vel))
        }
        Way::Land(runway) => {
            let u = (f64::from(seconds) + ahead + f64::from(offset) * EVERY).rem_euclid(EVERY);
            (u < approach().0).then(|| {
                let (pos, vel, _) = landing(runway, u);
                (AIRLINER, pos, vel)
            })
        }
    }
}

/// How much of its dodge applies: none for those who are landing or taking off.
fn free(kind: u8, height: f32) -> f32 {
    if matches!(kind, AIRLINER | SEA) {
        smooth(60.0, 200.0, height)
    } else {
        1.0
    }
}

/// Who is where at a time in seconds since the flight began; None: not in the air now.
pub fn at(index: usize, seconds: f32, dodge: &Dodge) -> Option<Other> {
    let &(way, offset) = fleet(dodge.place).get(index)?;
    // The place, and how fast the way turns, to the right.
    let (kind, mut pos, mut vel, turn, high) = match way {
        Way::Round(kind, points) => {
            let round = Round::new(points);
            let t = f64::from(seconds) + f64::from(offset) * round.period();
            let (pos, vel) = round.sample(t);
            let (a, b) = (round.sample(t - 1.5).1, round.sample(t + 1.5).1);
            let turn = atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / 3.0;
            (kind, pos, vel, turn, 0.0)
        }
        Way::Land(runway) => {
            let u = (f64::from(seconds) + f64::from(offset) * EVERY).rem_euclid(EVERY);
            if u >= approach().0 {
                return None;
            }
            let (pos, vel, high) = landing(runway, u);
            (AIRLINER, pos, vel, 0.0, high)
        }
    };
    let speed = vel.length();
    let level = sqrt(vel.x * vel.x + vel.z * vel.z);
    let heading = atan2(vel.x, -vel.z);
    let bank = atan2(level * turn, 9.81);
    let pitch = match kind {
        HELI => -0.1 * (speed / 45.0).min(1.0),
        // The nose stands above the path until the wheels are down.
        AIRLINER => asin(vel.y / speed) + 0.09 * smooth(0.0, 15.0, high),
        _ => asin(vel.y / speed),
    };
    let rot = Quat::from_rotation_y(-heading)
        * Quat::from_rotation_x(pitch)
        * Quat::from_rotation_z(-bank);

    let part = free(kind, pos.y);
    let up = dodge.up[index] * part;
    pos.y += up;
    vel.y += f32::from(dodge.rate[index]) / STEPS * part;
    Some(Other {
        kind,
        pos,
        vel,
        rot,
        turns: TURNS[usize::from(kind)],
    })
}

/// The player comes this near, level: move. Seconds of the route looked ahead.
const NEAR: f32 = 600.0;
const LOOK: [f64; 5] = [4.0, 8.0, 12.0, 16.0, 20.0];
/// The height kept from the player.
const CLEAR: f32 = 130.0;
const UNDER: f32 = 75.0;
/// `Dodge::rate` in steps a metre a second; the most of them. One a tick is 4 m/s².
const STEPS: f32 = 15.0;
const MOST: f32 = 8.0;

/// How far each has moved off its route to stay clear of the player.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Dodge {
    /// Whose routes: where the flight began.
    pub place: Place,
    /// Metres up.
    up: [f32; COUNT],
    rate: [i8; COUNT],
}

/// Level distance from a place to the line from `a` to `b`.
fn beside(p: Vec3, a: Vec3, b: Vec3) -> f32 {
    let (x, z) = (b.x - a.x, b.z - a.z);
    let long = x * x + z * z;
    let s = (((p.x - a.x) * x + (p.z - a.z) * z) / long.max(1.0)).clamp(0.0, 1.0);
    let (x, z) = (a.x + x * s - p.x, a.z + z * s - p.z);
    sqrt(x * x + z * z)
}

impl Dodge {
    /// Where one wants to be, metres above its route.
    fn wanted(&self, index: usize, seconds: f32, player: Vec3) -> f32 {
        let Some((_, pos, _)) = route(self.place, index, seconds, 0.0) else {
            return 0.0;
        };
        // Too far to matter within the time looked ahead.
        if beside(player, pos, pos) > 2000.0 {
            return 0.0;
        }
        let mut last = pos;
        let near = beside(player, pos, pos) < NEAR
            || LOOK.iter().any(|&ahead| {
                route(self.place, index, seconds, ahead).is_some_and(|(_, next, _)| {
                    let near = beside(player, last, next) < NEAR;
                    last = next;
                    near
                })
            });
        if !near {
            return 0.0;
        }
        // Well below the player already: stay there. Else up, never down: whoever goes down
        // to a player who then comes down too is caught above the water.
        if player.y - (pos.y + self.up[index]) >= UNDER {
            0.0
        } else {
            (player.y + CLEAR - pos.y).max(0.0)
        }
    }

    /// One tick.
    pub fn step(&mut self, seconds: f32, player: Vec3) {
        for i in 0..COUNT {
            let off = self.wanted(i, seconds, player) - self.up[i];
            let rate = floor((off * 0.8).clamp(-MOST, MOST) * STEPS + 0.5) as i8;
            self.rate[i] += (i16::from(rate) - i16::from(self.rate[i])).clamp(-1, 1) as i8;
            self.up[i] += f32::from(self.rate[i]) / STEPS * DT;
        }
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        for i in 0..COUNT {
            w.f32(self.up[i]);
            w.u8(self.rate[i] as u8);
        }
    }

    pub fn new(place: Place) -> Self {
        Self {
            place,
            ..Self::default()
        }
    }

    /// `place` is not sent: it follows from where the flight began.
    pub fn read(place: Place, r: &mut Reader<'_>) -> Option<Self> {
        let mut dodge = Self::new(place);
        for i in 0..COUNT {
            dodge.up[i] = r.f32().filter(|v| v.is_finite())?;
            dodge.rate[i] = r.u8()? as i8;
        }
        Some(dodge)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const NY: Place = Place::NewYork;
    const KA: Place = Place::Karlsruhe;

    fn calm(place: Place, i: usize, t: f32) -> Option<Other> {
        at(i, t, &Dodge::new(place))
    }

    fn all() -> impl Iterator<Item = (Place, usize)> {
        Place::ALL
            .into_iter()
            .flat_map(|place| (0..COUNT).map(move |i| (place, i)))
    }

    /// Every aircraft every half second for half an hour.
    fn everywhere(place: Place, mut see: impl FnMut(usize, f32, Other)) {
        for i in 0..COUNT {
            for n in 0..3600 {
                let t = n as f32 * 0.5;
                if let Some(o) = calm(place, i, t) {
                    see(i, t, o);
                }
            }
        }
    }

    #[test]
    fn who_is_up_there() {
        for (place, kinds) in [
            (NY, [8, 6, 7, 1, 2]),
            (KA, [7, 11, 2, 1, 3]),
            (Place::Allgaeu, [2, 3, 0, 0, 0]),
            (Place::Dolomites, [2, 2, 0, 0, 0]),
            (Place::Venice, [2, 3, 2, 0, 0]),
            (Place::MontBlanc, [2, 2, 0, 0, 0]),
            (Place::CostaBrava, [2, 3, 0, 0, 0]),
            (Place::Barcelona, [3, 3, 2, 0, 0]),
            (Place::Como, [0, 3, 0, 0, 2]),
            (Place::CinqueTerre, [2, 3, 0, 0, 0]),
            (Place::Latium, [3, 3, 2, 0, 0]),
            (Place::Jungfrau, [2, 3, 0, 0, 0]),
            (Place::Matterhorn, [2, 2, 0, 0, 0]),
            (Place::Riviera, [3, 3, 2, 0, 0]),
            (Place::Loreley, [2, 3, 0, 0, 0]),
            (Place::Cologne, [2, 3, 2, 0, 0]),
            (Place::Amsterdam, [2, 3, 2, 0, 0]),
            (Place::IleDeFrance, [2, 3, 2, 0, 0]),
            (Place::Etretat, [2, 3, 0, 0, 0]),
            (Place::MontSaintMichel, [2, 3, 0, 0, 0]),
        ] {
            assert!(fleet(place).len() <= COUNT);
            let mut seen = [None; COUNT];
            everywhere(place, |i, _, o| seen[i] = Some(o.kind));
            let count = |kind| seen.iter().filter(|&&k| k == Some(kind)).count();
            assert_eq!([0, 1, 2, 3, 4].map(count), kinds);
            assert_eq!(calm(place, COUNT, 0.0), None);
        }
    }

    #[test]
    fn nothing_jumps_even_after_ten_hours() {
        for (place, i) in all() {
            for from in [0.0, 36_000.0] {
                let mut before = calm(place, i, from);
                for n in 1..1500 * 64 {
                    let t = from + n as f32 / 64.0;
                    let now = calm(place, i, t);
                    if let (Some(a), Some(b)) = (before, now) {
                        let moved = a.pos.distance(b.pos);
                        assert!(moved < 1.6, "{i} at {t}: {moved} m");
                        assert!((moved - b.vel.length() / 64.0).abs() < 0.05, "{i} at {t}");
                        assert!(a.vel.distance(b.vel) < 0.4, "{i} at {t}: {a:?} {b:?}");
                        let turned = a.rot.angle_between(b.rot);
                        assert!(turned < 0.02, "{i} at {t}: {turned} rad, {b:?}");
                    } else if before.is_some() != now.is_some() {
                        assert_eq!(before.or(now).map(|o| o.kind), Some(AIRLINER), "{i}");
                    }
                    before = now;
                }
            }
        }
    }

    #[test]
    fn airliners_come_from_far_out_and_leave_slowly_on_the_ground() {
        let mut landings = 0;
        for (place, i) in all() {
            let mut before = calm(place, i, 0.0);
            for n in 1..3600 {
                let now = calm(place, i, n as f32);
                match (before, now) {
                    (Some(a), None) => {
                        let Way::Land(runway) = fleet(place)[i].0 else {
                            panic!("{i} went in the air: {a:?}");
                        };
                        let left = (a.pos.x - runway.x).hypot(a.pos.z - runway.z);
                        let over = a.pos.y - runway.elevation - runway.climb * left;
                        assert!(over < 10.0 && a.vel.length() < 20.0, "{i}: {a:?}");
                        landings += 1;
                    }
                    (None, Some(b)) => assert!(b.pos.y > 900.0, "{i}: {b:?}"),
                    _ => {}
                }
                before = now;
            }
        }
        assert!(landings >= 9);
    }

    #[test]
    fn attitudes_are_believable() {
        for place in Place::ALL {
            everywhere(place, |i, t, o| {
                let forward = o.rot * Vec3::NEG_Z;
                let along = forward.dot(o.vel.normalize());
                assert!(along > 0.9, "{i} at {t}: {o:?}");
                let bank = (o.rot * Vec3::X).y.abs();
                assert!(bank < 0.6, "{i} at {t}: {bank}, {o:?}");
                assert!(o.turns > 0.0 && o.pos.y > 0.5, "{i} at {t}: {o:?}");
                assert!(o.kind != HELI || o.pos.y >= 60.0, "{i} at {t}: {o:?}");
            });
        }
    }

    #[test]
    fn no_route_comes_near_a_tall_building() {
        let json = include_str!("../../../packages/newyork/data/index.json");
        let (_, list) = json.split_once("\"tall\"").expect("tall");
        let number = |s: &str, key: &str| -> f32 {
            let (_, rest) = s.split_once(key).expect("key");
            let rest = rest.trim_start_matches(['"', ':', ' ']);
            let end = rest.find([',', '}', '\n']).unwrap_or(rest.len());
            rest[..end].trim().parse().expect("number")
        };
        let tall: Vec<[f32; 3]> = list
            .split('{')
            .skip(1)
            .map(|s| {
                [
                    number(s, "\"x\""),
                    number(s, "\"z\""),
                    number(s, "\"height\""),
                ]
            })
            .collect();
        assert!(tall.len() > 200);
        everywhere(NY, |i, t, o| {
            for &[x, z, height] in &tall {
                let aside = (o.pos.x - x).hypot(o.pos.z - z);
                assert!(
                    aside >= 150.0 || o.pos.y >= height + 60.0,
                    "{i} at {t}: {} by ({x}, {z}) of {height}",
                    o.pos
                );
            }
        });
    }

    #[test]
    fn everybody_keeps_away_from_the_world_trade_center() {
        everywhere(NY, |i, t, o| {
            let (x, z) = (-3660.0 - o.pos.x, 1890.0 - o.pos.z);
            let away = x.hypot(z);
            if o.pos.y < 900.0 {
                // Along the middle of the Hudson only.
                let river = o.pos.x < -4400.0;
                let least = if river { 700.0 } else { 1500.0 };
                assert!(away >= least, "{i} at {t}: {away} m, {}", o.pos);
            }
            let speed = o.vel.x.hypot(o.vel.z);
            if away < 3000.0 && speed > 1.0 {
                let (dx, dz) = (o.vel.x / speed, o.vel.z / speed);
                let closest = if x * dx + z * dz > 0.0 {
                    (x * dz - z * dx).abs()
                } else {
                    away
                };
                assert!(
                    closest > 500.0,
                    "{i} at {t}: heads within {closest} m, {o:?}"
                );
            }
        });
    }

    #[test]
    fn a_player_on_the_same_way_is_kept_clear_of() {
        let mut worst = f32::MAX;
        for (place, i) in all() {
            for (meet, pace) in [(100.0, -1.0), (333.0, -1.0), (200.0, 1.5), (450.0, 0.6)] {
                // The player flies the route of `i`, meeting it at `meet`.
                let player = |t: f32| calm(place, i, meet + (t - meet) * pace).map(|o| o.pos);
                let mut dodge = Dodge::new(place);
                for n in -2400..2400 {
                    let t = meet + n as f32 * DT;
                    let Some(p) = player(t) else { continue };
                    dodge.step(t, p);
                    for j in 0..COUNT {
                        let (Some(route), Some(o)) = (calm(place, j, t), at(j, t, &dodge)) else {
                            continue;
                        };
                        if o.kind == HELI {
                            assert!(o.pos.y >= 60.0, "{j} at {t}: {o:?}");
                        }
                        // Landing and taking off are left alone.
                        if matches!(o.kind, AIRLINER | SEA) && route.pos.y < 200.0 {
                            continue;
                        }
                        // Somebody who appears on top of another has had no time.
                        if n < -1500 || calm(place, j, t - 20.0).is_none() {
                            continue;
                        }
                        let near = o.pos.distance(p);
                        worst = worst.min(near);
                        assert!(
                            near >= 60.0,
                            "{j} by the player of {i}, {meet} {pace}, at {t}: {near}"
                        );
                    }
                }
            }
        }
        assert!(worst < 600.0);
    }

    #[test]
    fn they_move_softly_and_come_back() {
        let t0 = 50.0;
        let start = calm(NY, 0, t0).expect("a helicopter").pos;
        let mut dodge = Dodge::default();
        let (mut last, mut speed) = (0.0, 0.0);
        for n in 0..3600 {
            let t = t0 + n as f32 * DT;
            let player = if n < 900 {
                calm(NY, 0, t).expect("up").pos
            } else {
                start + Vec3::new(0.0, 5000.0, 0.0)
            };
            dodge.step(t, player);
            let up = at(0, t, &dodge).expect("up").pos.y - calm(NY, 0, t).expect("up").pos.y;
            let now = (up - last) / DT;
            assert!(now.abs() <= 8.05, "{n}: {now} m/s");
            assert!((now - speed).abs() < 0.2, "{n}: from {speed} to {now} m/s");
            (last, speed) = (up, now);
            if n == 899 {
                assert!(up.abs() > 60.0, "{up}");
            }
        }
        assert!(last.abs() < 1.0, "{last}");
    }

    #[test]
    fn the_dodge_survives_the_wire() {
        let mut dodge = Dodge::default();
        for n in 0..300 {
            dodge.step(
                n as f32 * DT,
                calm(NY, 0, n as f32 * DT).map_or(Vec3::ZERO, |o| o.pos),
            );
        }
        assert_ne!(dodge, Dodge::default());
        let mut bytes = [0; 256];
        let mut w = Writer::new(&mut bytes);
        dodge.write(&mut w);
        let n = w.finish().expect("fits");
        assert_eq!(Dodge::read(NY, &mut Reader(&bytes[..n])), Some(dodge));
        assert_eq!(Dodge::read(NY, &mut Reader(&bytes[..n - 1])), None);
    }

    #[test]
    #[ignore = "a timing, for release"]
    fn how_long_a_tick_takes() {
        let mut dodge = Dodge::default();
        let start = std::time::Instant::now();
        for n in 0..10_000 {
            let t = n as f32 * DT;
            dodge.step(t, Vec3::new(-4600.0, 350.0, 0.0));
            for i in 0..COUNT {
                std::hint::black_box(at(i, std::hint::black_box(t), &dodge));
            }
        }
        println!("{:?} a tick", start.elapsed() / 10_000);
    }
}
