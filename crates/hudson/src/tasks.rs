//! What there is to do. The texts are the page's; it knows a task by its `id`.
//! `TASKS` in packages/hudson-wasm/src/tasks.ts is the same list in the same order; its test compares them.

use crate::body::Body;
use crate::city::{City, RUNWAY};
use crate::maths::{atan2, cos, sin, sqrt, wrap};
use crate::place::Place;
use crate::{HERON, KITE, WASP, wing};
use netplay::DT;
use netplay::glam::Vec3;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// Against the clock.
    Run,
    Landing,
    Errand,
    /// Flies by itself.
    Tour,
    /// A stage of a long way: the page goes on to the next place where it ends.
    Route,
}
/// The numbers of `StepKind` in packages/hudson-wasm.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum What {
    /// Cross the line below `at.y + 20`, one way or the other.
    Through,
    /// Touch down inside and stand (or drift) still.
    Land,
    /// Take a picture from inside, the nose towards `next`.
    Look,
    /// Stay inside for some seconds.
    Within,
    /// Come by.
    Follow,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Step {
    pub what: What,
    pub at: Vec3,
    pub radius: f32,
    /// Degrees clockwise from north, -1 for any.
    pub heading: f32,
}

pub struct Task {
    pub place: Place,
    pub id: &'static str,
    pub kind: Kind,
    /// Bits `1 << KITE` and so on: who can do it.
    pub machines: u8,
    /// Where it begins, and the heading there.
    pub from: (Vec3, f32),
    pub steps: &'static [Step],
    /// Seconds for gold, silver, bronze.
    pub times: [f32; 3],
}

const K: u8 = 1 << KITE;
const H: u8 = 1 << HERON;
const W: u8 = 1 << WASP;

const fn step(what: What, x: f32, y: f32, z: f32, radius: f32, heading: f32) -> Step {
    Step {
        what,
        at: Vec3::new(x, y, z),
        radius,
        heading,
    }
}
const fn by(x: f32, y: f32, z: f32, radius: f32) -> Step {
    step(What::Follow, x, y, z, radius, -1.0)
}
/// Beneath a bridge: the middle of the free water, half its width, heading.
const fn under(x: f32, z: f32, half: f32, heading: f32) -> Step {
    step(What::Through, x, 18.0, z, half, heading)
}
const fn land(x: f32, y: f32, z: f32, radius: f32, heading: f32) -> Step {
    step(What::Land, x, y, z, radius, heading)
}
const fn task(
    place: Place,
    id: &'static str,
    kind: Kind,
    machines: u8,
    from: (f32, f32, f32, f32),
    steps: &'static [Step],
) -> Task {
    Task {
        place,
        id,
        kind,
        machines,
        from: (Vec3::new(from.0, from.1, from.2), from.3),
        steps,
        times: [235.0, 265.0, 320.0],
    }
}

const NEW_YORK: Place = Place::NewYork;
const KARLSRUHE: Place = Place::Karlsruhe;
const ALLGAEU: Place = Place::Allgaeu;
const DOLOMITES: Place = Place::Dolomites;
const VENICE: Place = Place::Venice;
const MONT_BLANC: Place = Place::MontBlanc;
const COSTA_BRAVA: Place = Place::CostaBrava;
const BARCELONA: Place = Place::Barcelona;
const COMO: Place = Place::Como;
const CINQUE_TERRE: Place = Place::CinqueTerre;
const LATIUM: Place = Place::Latium;
const JUNGFRAU: Place = Place::Jungfrau;
const MATTERHORN: Place = Place::Matterhorn;
const RIVIERA: Place = Place::Riviera;
const LORELEY: Place = Place::Loreley;
const COLOGNE: Place = Place::Cologne;
const AMSTERDAM: Place = Place::Amsterdam;
const ILE_DE_FRANCE: Place = Place::IleDeFrance;
const ETRETAT: Place = Place::Etretat;
const MONT_SAINT_MICHEL: Place = Place::MontSaintMichel;

/// New ones go to the end: saves know them by their id, the page by their index.
pub static TASKS: [Task; 104] = [
    task(
        NEW_YORK,
        "bridge-run",
        Kind::Run,
        K | H | W,
        (-3500.0, 60.0, 3950.0, 46.0),
        &[
            // Brooklyn, Manhattan, Williamsburg.
            under(-2222.0, 2700.0, 170.0, 46.0),
            under(-1726.0, 2558.0, 170.0, 67.0),
            by(-820.0, 25.0, 2380.0, 190.0),
            under(-180.0, 1824.0, 190.0, 22.0),
            by(170.0, 25.0, 700.0, 250.0),
            by(240.0, 25.0, -900.0, 250.0),
            by(440.0, 25.0, -2080.0, 190.0),
            // Queensboro, west of Roosevelt Island: the middle between its piers.
            under(1073.0, -3118.0, 150.0, 30.0),
            by(1480.0, 25.0, -3660.0, 170.0),
            by(2100.0, 25.0, -4560.0, 170.0),
            by(2760.0, 25.0, -5400.0, 200.0),
            // Triborough, Hell Gate.
            under(3653.0, -5516.0, 150.0, 60.0),
            under(4050.0, -5835.0, 110.0, 45.0),
        ],
    ),
    task(
        NEW_YORK,
        "land-jfk",
        Kind::Landing,
        K,
        (19_300.0, 170.0, 12_870.0, 301.0),
        &[land(16_464.0, 3.0, 11_174.0, 2600.0, 301.0)],
    ),
    task(
        NEW_YORK,
        "land-laguardia",
        Kind::Landing,
        K,
        (5176.0, 180.0, -7405.0, 122.0),
        &[land(7971.0, 3.0, -5649.0, 1800.0, 122.0)],
    ),
    task(
        NEW_YORK,
        "land-newark",
        Kind::Landing,
        K,
        (-14_600.0, 170.0, 376.0, 206.0),
        &[land(-16_035.0, 3.0, 3346.0, 2600.0, 206.0)],
    ),
    task(
        NEW_YORK,
        "land-teterboro",
        Kind::Landing,
        K,
        (-7337.0, 170.0, -17_193.0, 183.0),
        &[land(-7521.0, 3.0, -13_898.0, 1400.0, 183.0)],
    ),
    task(
        NEW_YORK,
        "land-east-river",
        Kind::Landing,
        H,
        (-120.0, 170.0, 2600.0, 10.0),
        &[land(240.0, 0.0, -500.0, 600.0, -1.0)],
    ),
    task(
        NEW_YORK,
        "land-upper-bay",
        Kind::Landing,
        H,
        (-4700.0, 170.0, 8200.0, 341.0),
        &[land(-5750.0, 0.0, 5150.0, 600.0, -1.0)],
    ),
    task(
        NEW_YORK,
        "land-heliport",
        Kind::Landing,
        W,
        (400.0, 130.0, -200.0, 334.0),
        &[land(-178.0, 2.0, -1372.0, 25.0, -1.0)],
    ),
    task(
        NEW_YORK,
        "land-roof",
        Kind::Landing,
        W,
        (-2700.0, 230.0, -1500.0, 55.0),
        &[land(-1560.0, 64.2, -2288.0, 22.0, -1.0)],
    ),
    task(
        NEW_YORK,
        "photo-sunset",
        Kind::Errand,
        K | H | W,
        (-6400.0, 300.0, 9200.0, 10.0),
        &[step(What::Look, -5300.0, 300.0, 5600.0, 900.0, 47.0)],
    ),
    task(
        NEW_YORK,
        "parcel-pier",
        Kind::Errand,
        H | W,
        (-5200.0, 170.0, 7000.0, 35.0),
        &[
            by(-3700.0, 110.0, 4900.0, 350.0),
            land(-2690.0, 1.0, 3850.0, 330.0, -1.0),
        ],
    ),
    task(
        NEW_YORK,
        "parcel-island",
        Kind::Errand,
        W,
        (-2900.0, 120.0, 3700.0, 230.0),
        &[land(-3950.0, 6.0, 4480.0, 70.0, -1.0)],
    ),
    task(
        NEW_YORK,
        "evening-tour",
        Kind::Tour,
        K | H | W,
        (-6300.0, 330.0, 7000.0, 20.0),
        &[
            by(-5300.0, 330.0, 4600.0, 350.0),
            by(-4850.0, 330.0, 2600.0, 200.0),
            by(-4700.0, 330.0, 1300.0, 200.0),
            by(-4250.0, 340.0, -500.0, 250.0),
            by(-3850.0, 350.0, -2600.0, 300.0),
            by(-2900.0, 370.0, -4900.0, 300.0),
            by(-1500.0, 390.0, -7100.0, 300.0),
            by(100.0, 400.0, -9900.0, 300.0),
            by(1000.0, 420.0, -12_200.0, 300.0),
            by(1700.0, 430.0, -13_700.0, 400.0),
            by(3300.0, 420.0, -12_900.0, 400.0),
            by(3700.0, 400.0, -10_600.0, 400.0),
            by(3200.0, 390.0, -7600.0, 400.0),
            by(2600.0, 380.0, -5200.0, 350.0),
            by(1150.0, 370.0, -3300.0, 300.0),
            by(380.0, 360.0, -1500.0, 300.0),
            by(150.0, 350.0, 600.0, 300.0),
            by(-450.0, 340.0, 2200.0, 300.0),
            by(-1800.0, 330.0, 3000.0, 300.0),
            by(-3000.0, 320.0, 4300.0, 350.0),
            by(-4800.0, 320.0, 6000.0, 500.0),
        ],
    ),
    // --- Karlsruhe ---
    // Up the Murg from Rastatt into the Black Forest, round the Merkur and down to Baden-Baden.
    Task {
        times: [405.0, 445.0, 520.0],
        ..task(
            KARLSRUHE,
            "murg-run",
            Kind::Run,
            K | H | W,
            (-6300.0, 130.0, 6900.0, 142.0),
            &[
                by(-5450.0, 110.0, 7950.0, 250.0),
                by(-3500.0, 120.0, 10_300.0, 250.0),
                by(-1500.0, 150.0, 11_700.0, 250.0),
                by(1000.0, 170.0, 13_000.0, 250.0),
                by(2700.0, 200.0, 14_700.0, 250.0),
                by(3500.0, 230.0, 16_600.0, 250.0),
                by(3900.0, 300.0, 18_100.0, 250.0),
                by(2300.0, 480.0, 19_400.0, 300.0),
                by(400.0, 520.0, 19_700.0, 300.0),
                by(-1500.0, 400.0, 19_200.0, 300.0),
                by(-3150.0, 260.0, 18_800.0, 250.0),
            ],
        )
    },
    task(
        KARLSRUHE,
        "land-fkb",
        Kind::Landing,
        K,
        (-12_150.0, 180.0, 12_780.0, 211.7),
        &[land(-14_250.0, 5.0, 16_180.0, 2200.0, 211.7)],
    ),
    // Grass, 1000 m.
    task(
        KARLSRUHE,
        "land-baldenau",
        Kind::Landing,
        K,
        (-7300.0, 165.0, 8018.0, 52.7),
        &[land(-4894.0, 2.0, 6181.0, 550.0, 52.7)],
    ),
    task(
        KARLSRUHE,
        "land-rhine",
        Kind::Landing,
        H,
        (-3600.0, 170.0, -4300.0, 55.0),
        &[land(300.0, 0.0, -7300.0, 700.0, -1.0)],
    ),
    task(
        KARLSRUHE,
        "land-goldkanal",
        Kind::Landing,
        H,
        (-9200.0, 180.0, 3830.0, 33.0),
        &[land(-7300.0, 0.0, 900.0, 600.0, -1.0)],
    ),
    // Beside the old tower.
    task(
        KARLSRUHE,
        "land-turmberg",
        Kind::Landing,
        W,
        (12_600.0, 260.0, -8300.0, 105.0),
        &[land(15_070.0, 146.0, -7400.0, 45.0, -1.0)],
    ),
    // Samples for the laboratory.
    task(
        KARLSRUHE,
        "parcel-clinic",
        Kind::Errand,
        W,
        (9500.0, 190.0, -4700.0, 335.0),
        &[land(6936.0, 16.0, -9814.0, 25.0, -1.0)],
    ),
    // From the spa gardens up to where the paragliders start.
    task(
        KARLSRUHE,
        "parcel-merkur",
        Kind::Errand,
        W,
        (-3900.0, 330.0, 18_700.0, 90.0),
        &[land(-30.0, 546.0, 18_330.0, 60.0, -1.0)],
    ),
    task(
        KARLSRUHE,
        "parcel-rheinstetten",
        Kind::Errand,
        K | W,
        (9200.0, 240.0, -2600.0, 235.0),
        &[
            by(6600.0, 170.0, -1500.0, 400.0),
            land(4558.0, 4.0, -5240.0, 600.0, 344.5),
        ],
    ),
    task(
        KARLSRUHE,
        "photo-palace",
        Kind::Errand,
        K | H | W,
        (9000.0, 330.0, -14_600.0, 180.0),
        &[step(What::Look, 9080.0, 330.0, -11_400.0, 900.0, 180.0)],
    ),
    task(
        KARLSRUHE,
        "karlsruhe-tour",
        Kind::Tour,
        K | H | W,
        (-1800.0, 330.0, -5700.0, 45.0),
        &[
            by(700.0, 330.0, -8000.0, 350.0),
            by(1750.0, 330.0, -11_000.0, 350.0),
            by(3200.0, 340.0, -12_800.0, 400.0),
            by(6200.0, 340.0, -12_900.0, 400.0),
            by(8900.0, 330.0, -11_800.0, 400.0),
            by(9150.0, 320.0, -9900.0, 300.0),
            by(9400.0, 330.0, -8200.0, 350.0),
            by(11_500.0, 350.0, -7300.0, 400.0),
            by(14_300.0, 380.0, -8000.0, 400.0),
            by(16_000.0, 420.0, -6600.0, 400.0),
            by(14_600.0, 440.0, -4300.0, 400.0),
            by(11_800.0, 430.0, -2200.0, 400.0),
            by(9600.0, 400.0, -700.0, 400.0),
            by(6400.0, 360.0, 100.0, 400.0),
            by(3300.0, 340.0, -1400.0, 400.0),
            by(400.0, 330.0, -2600.0, 400.0),
            by(-2300.0, 330.0, -4300.0, 400.0),
            by(-900.0, 330.0, -6500.0, 400.0),
        ],
    ),
    // --- From Karlsruhe over the Alps to Venice, a place a stage ---
    task(
        KARLSRUHE,
        "venice-1",
        Kind::Route,
        K | H | W,
        (9100.0, 400.0, -13_600.0, 180.0),
        &[
            by(9100.0, 420.0, -9300.0, 400.0),
            by(14_600.0, 480.0, -7000.0, 500.0),
            by(17_000.0, 620.0, -3500.0, 500.0),
            by(19_000.0, 750.0, 300.0, 900.0),
        ],
    ),
    // The Forggensee and the castles, up the Lech to Reutte, along the Plansee, round the Eibsee
    // below the wall of the Zugspitze, past Ehrwald to the Fern Pass.
    task(
        ALLGAEU,
        "venice-2",
        Kind::Route,
        K | H | W,
        (-10_500.0, 1400.0, -15_500.0, 140.0),
        &[
            by(-7800.0, 1350.0, -12_200.0, 400.0),
            by(-5000.0, 1250.0, -10_300.0, 350.0),
            by(-8300.0, 1350.0, -9300.0, 350.0),
            by(-11_000.0, 1500.0, -6000.0, 500.0),
            by(-9000.0, 1650.0, -1000.0, 500.0),
            by(-6500.0, 1650.0, -900.0, 300.0),
            by(-4200.0, 1700.0, 200.0, 300.0),
            by(-2400.0, 1750.0, 1100.0, 300.0),
            by(200.0, 1850.0, -300.0, 300.0),
            by(3000.0, 2050.0, 200.0, 400.0),
            by(8500.0, 2350.0, 1200.0, 500.0),
            by(11_200.0, 2450.0, 3900.0, 400.0),
            by(8500.0, 2550.0, 5200.0, 500.0),
            by(6500.0, 2650.0, 8500.0, 500.0),
            by(5000.0, 2700.0, 13_500.0, 900.0),
        ],
    ),
    // The Drei Zinnen, Misurina, Cortina, the Giau Pass, Monte Pelmo.
    task(
        DOLOMITES,
        "venice-3",
        Kind::Route,
        K | H | W,
        (-500.0, 2800.0, -17_200.0, 125.0),
        &[
            by(4000.0, 2800.0, -14_000.0, 400.0),
            by(10_500.0, 2750.0, -12_300.0, 400.0),
            by(13_000.0, 2700.0, -9500.0, 400.0),
            by(7500.0, 2600.0, -6800.0, 400.0),
            by(-1700.0, 2500.0, -1900.0, 500.0),
            by(-8000.0, 2700.0, 2500.0, 300.0),
            by(-6000.0, 2750.0, 5500.0, 300.0),
            by(-5200.0, 2700.0, 9500.0, 400.0),
            by(1000.0, 2700.0, 8500.0, 400.0),
            by(1500.0, 2600.0, 13_000.0, 900.0),
        ],
    ),
    // Beside the long bridge, down the Grand Canal, past San Marco and out over the lagoon to the Lido.
    task(
        VENICE,
        "venice-4",
        Kind::Route,
        K | W,
        (-5000.0, 900.0, -10_500.0, 180.0),
        &[
            by(-4900.0, 650.0, -5000.0, 500.0),
            by(-2300.0, 380.0, 500.0, 350.0),
            by(-1200.0, 320.0, 1300.0, 300.0),
            by(-200.0, 300.0, 2100.0, 300.0),
            by(800.0, 280.0, 3300.0, 400.0),
            // The grass of the Lido, 1000 m.
            land(3560.0, 2.0, 2540.0, 420.0, 53.9),
        ],
    ),
    task(
        VENICE,
        "venice-4-water",
        Kind::Route,
        H,
        (-5000.0, 900.0, -10_500.0, 180.0),
        &[
            by(-4900.0, 650.0, -5000.0, 500.0),
            by(-2300.0, 380.0, 500.0, 350.0),
            by(-1200.0, 320.0, 1300.0, 300.0),
            by(-200.0, 260.0, 2100.0, 300.0),
            land(500.0, 0.0, 4600.0, 700.0, -1.0),
        ],
    ),
    // --- One landing each on the way ---
    // Grass, 760 m, between the mountains.
    task(
        ALLGAEU,
        "land-reutte",
        Kind::Landing,
        K,
        (-12_800.0, 1000.0, 3340.0, 45.5),
        &[land(-10_500.0, 856.0, 1070.0, 400.0, 45.5)],
    ),
    task(
        ALLGAEU,
        "land-plansee",
        Kind::Landing,
        H,
        (1300.0, 1230.0, -900.0, 239.0),
        &[land(-1100.0, 976.0, 480.0, 600.0, -1.0)],
    ),
    // Snow, half a kilometre below the summit.
    task(
        ALLGAEU,
        "land-zugspitze",
        Kind::Landing,
        W,
        (14_500.0, 2850.0, 8300.0, 285.0),
        &[land(11_200.0, 2561.0, 7280.0, 60.0, -1.0)],
    ),
    // The meadow by the lakes, before the north walls of the Drei Zinnen.
    task(
        DOLOMITES,
        "land-drei-zinnen",
        Kind::Landing,
        W,
        (8800.0, 2650.0, -14_800.0, 125.0),
        &[land(12_140.0, 2345.0, -12_760.0, 60.0, -1.0)],
    ),
    task(
        VENICE,
        "land-marco-polo",
        Kind::Landing,
        K,
        (-1900.0, 180.0, -3300.0, 42.1),
        &[land(150.0, 2.0, -5560.0, 1600.0, 42.1)],
    ),
    task(
        VENICE,
        "land-lagoon",
        Kind::Landing,
        H,
        (-5000.0, 170.0, 5600.0, 57.0),
        &[land(-2800.0, 0.0, 4200.0, 700.0, -1.0)],
    ),
    // A playing field at the eastern tip of the old city.
    task(
        VENICE,
        "land-sant-elena",
        Kind::Landing,
        W,
        (3300.0, 150.0, 4100.0, 315.0),
        &[land(1911.0, 2.0, 2693.0, 40.0, -1.0)],
    ),
    // --- From Karlsruhe to Barcelona ---
    task(
        KARLSRUHE,
        "barcelona-1",
        Kind::Route,
        K | H | W,
        (9100.0, 400.0, -13_600.0, 180.0),
        &[
            by(9100.0, 420.0, -9300.0, 400.0),
            by(5500.0, 480.0, -5500.0, 500.0),
            by(-1500.0, 520.0, 2500.0, 500.0),
            by(-5600.0, 520.0, 8000.0, 500.0),
            by(-11_500.0, 600.0, 14_000.0, 900.0),
        ],
    ),
    // Over the lake of Emosson, down past Argentiere, up the Mer de Glace, across the ridge beside the Aiguille du Midi,
    // over Chamonix and out below the glaciers.
    task(
        MONT_BLANC,
        "barcelona-2",
        Kind::Route,
        K | H | W,
        (3500.0, 3500.0, -19_000.0, 190.0),
        &[
            by(2500.0, 3500.0, -14_500.0, 500.0),
            by(1500.0, 3500.0, -8500.0, 500.0),
            by(900.0, 3550.0, -3900.0, 400.0),
            by(2300.0, 3650.0, -700.0, 400.0),
            by(3300.0, 3750.0, 1700.0, 400.0),
            by(1900.0, 3900.0, 4300.0, 400.0),
            by(-300.0, 4000.0, 2700.0, 400.0),
            by(-2700.0, 3800.0, 500.0, 400.0),
            by(-7800.0, 3400.0, 2000.0, 500.0),
            by(-11_500.0, 3200.0, 8000.0, 500.0),
            by(-12_500.0, 3200.0, 14_000.0, 900.0),
        ],
    ),
    // The abbey over Port de la Selva, Cap de Creus, Cadaques, the bay with its canals and the ruins, the cliffs, the islands.
    task(
        COSTA_BRAVA,
        "barcelona-3",
        Kind::Route,
        K | H | W,
        (-6000.0, 950.0, -17_800.0, 125.0),
        &[
            by(-900.0, 900.0, -14_300.0, 400.0),
            by(5500.0, 650.0, -14_800.0, 400.0),
            by(12_800.0, 450.0, -13_800.0, 400.0),
            by(10_300.0, 380.0, -9600.0, 350.0),
            by(9200.0, 380.0, -3600.0, 400.0),
            by(1000.0, 360.0, -5600.0, 400.0),
            by(-3300.0, 350.0, -4700.0, 350.0),
            by(-3300.0, 340.0, 6500.0, 400.0),
            by(-1200.0, 380.0, 9000.0, 400.0),
            by(5200.0, 380.0, 12_500.0, 400.0),
            by(5300.0, 340.0, 16_300.0, 350.0),
            by(4300.0, 420.0, 18_000.0, 700.0),
        ],
    ),
    // Montserrat, Tibidabo, Park Guell, the Sagrada Familia, the beach, the harbour, El Prat.
    task(
        BARCELONA,
        "barcelona-4",
        Kind::Route,
        K | W,
        (-8000.0, 1350.0, -18_500.0, 238.0),
        &[
            by(-12_600.0, 1250.0, -15_600.0, 400.0),
            by(-14_300.0, 1150.0, -12_600.0, 400.0),
            by(-7500.0, 1000.0, -3000.0, 500.0),
            by(6800.0, 900.0, 2500.0, 400.0),
            by(11_000.0, 600.0, 4400.0, 350.0),
            by(13_000.0, 420.0, 6000.0, 350.0),
            by(15_000.0, 380.0, 7900.0, 350.0),
            by(13_800.0, 380.0, 10_000.0, 350.0),
            by(11_500.0, 330.0, 13_600.0, 400.0),
            land(5500.0, 4.0, 17_255.0, 1400.0, 245.5),
        ],
    ),
    task(
        BARCELONA,
        "barcelona-4-water",
        Kind::Route,
        H,
        (-8000.0, 1350.0, -18_500.0, 238.0),
        &[
            by(-12_600.0, 1250.0, -15_600.0, 400.0),
            by(-14_300.0, 1150.0, -12_600.0, 400.0),
            by(-7500.0, 1000.0, -3000.0, 500.0),
            by(6800.0, 900.0, 2500.0, 400.0),
            by(11_000.0, 600.0, 4400.0, 350.0),
            by(13_000.0, 420.0, 6000.0, 350.0),
            by(15_000.0, 380.0, 7900.0, 350.0),
            by(13_800.0, 380.0, 10_000.0, 350.0),
            by(15_300.0, 200.0, 11_800.0, 350.0),
            land(18_000.0, 0.0, 9500.0, 800.0, -1.0),
        ],
    ),
    // --- From Karlsruhe to Rome ---
    task(
        KARLSRUHE,
        "rome-1",
        Kind::Route,
        K | H | W,
        (9100.0, 400.0, -13_600.0, 180.0),
        &[
            by(9100.0, 420.0, -9300.0, 400.0),
            by(9300.0, 560.0, -1500.0, 500.0),
            by(3500.0, 850.0, 9500.0, 500.0),
            by(-1300.0, 1050.0, 16_500.0, 900.0),
        ],
    ),
    // Down the lake between the villages, round the point of Bellagio, past the villas to the town of Como.
    task(
        COMO,
        "rome-2",
        Kind::Route,
        K | H | W,
        (9500.0, 900.0, -19_300.0, 212.0),
        &[
            by(5600.0, 750.0, -15_200.0, 400.0),
            by(4300.0, 620.0, -9500.0, 350.0),
            by(2700.0, 520.0, -3800.0, 350.0),
            by(300.0, 480.0, -1200.0, 300.0),
            by(-2300.0, 460.0, 2300.0, 300.0),
            by(-6000.0, 470.0, 2800.0, 300.0),
            by(-8200.0, 480.0, 4800.0, 300.0),
            by(-7700.0, 480.0, 8600.0, 300.0),
            by(-8000.0, 490.0, 11_900.0, 300.0),
            by(-10_300.0, 490.0, 13_400.0, 300.0),
            by(-12_300.0, 520.0, 16_600.0, 600.0),
        ],
    ),
    // From Levanto past the five villages, Portovenere and its islands, across the gulf to Lerici.
    task(
        CINQUE_TERRE,
        "rome-3",
        Kind::Route,
        K | H | W,
        (-18_500.0, 800.0, -13_500.0, 160.0),
        &[
            by(-16_300.0, 500.0, -8000.0, 400.0),
            by(-14_200.0, 380.0, -4000.0, 400.0),
            by(-11_500.0, 320.0, -5000.0, 350.0),
            by(-9600.0, 300.0, -4000.0, 350.0),
            by(-7700.0, 300.0, -2400.0, 350.0),
            by(-6000.0, 300.0, -1000.0, 350.0),
            by(-5000.0, 300.0, 100.0, 350.0),
            by(1500.0, 320.0, 4800.0, 350.0),
            by(4300.0, 360.0, 8200.0, 400.0),
            by(7400.0, 360.0, 2600.0, 400.0),
            by(13_500.0, 500.0, 7500.0, 900.0),
        ],
    ),
    // Along the beach, over the mouth of the Tiber and the old harbour town, up the river, the Colosseum, St Peter's, Urbe.
    task(
        LATIUM,
        "rome-4",
        Kind::Route,
        K | W,
        (-19_500.0, 650.0, -9500.0, 150.0),
        &[
            by(-15_800.0, 480.0, -1500.0, 400.0),
            by(-14_300.0, 430.0, 6000.0, 400.0),
            by(-12_600.0, 400.0, 10_800.0, 400.0),
            by(-7400.0, 400.0, 9300.0, 400.0),
            by(6500.0, 430.0, 1500.0, 400.0),
            by(7900.0, 400.0, -2100.0, 350.0),
            by(9400.0, 400.0, -5300.0, 300.0),
            by(6800.0, 380.0, -7200.0, 300.0),
            by(7600.0, 340.0, -10_300.0, 350.0),
            by(11_200.0, 260.0, -8800.0, 350.0),
            land(10_170.0, 17.0, -12_390.0, 420.0, 340.2),
        ],
    ),
    // The other way round: the city first, then down the river to the sea.
    task(
        LATIUM,
        "rome-4-water",
        Kind::Route,
        H,
        (-19_500.0, 650.0, -9500.0, 150.0),
        &[
            by(-16_500.0, 480.0, -3500.0, 400.0),
            by(-8000.0, 480.0, -7000.0, 500.0),
            by(4500.0, 430.0, -7700.0, 400.0),
            by(6900.0, 380.0, -7000.0, 300.0),
            by(9300.0, 400.0, -5600.0, 300.0),
            by(7900.0, 400.0, -2100.0, 350.0),
            by(6500.0, 430.0, 1500.0, 400.0),
            by(-7400.0, 350.0, 9300.0, 400.0),
            by(-12_000.0, 220.0, 10_400.0, 400.0),
            land(-14_300.0, 0.0, 12_300.0, 800.0, -1.0),
        ],
    ),
    // --- One landing each on these ways ---
    task(
        MONT_BLANC,
        "land-emosson",
        Kind::Landing,
        H,
        (3500.0, 2330.0, -14_600.0, 332.0),
        &[land(1400.0, 1918.0, -18_500.0, 700.0, -1.0)],
    ),
    // Bare ice between its moraines.
    task(
        MONT_BLANC,
        "land-mer-de-glace",
        Kind::Landing,
        W,
        (1500.0, 2600.0, -1900.0, 139.0),
        &[land(3760.0, 2112.0, 680.0, 70.0, -1.0)],
    ),
    task(
        COSTA_BRAVA,
        "land-empuriabrava",
        Kind::Landing,
        K,
        (-4200.0, 150.0, -3800.0, 344.0),
        &[land(-4950.0, 3.0, -6650.0, 380.0, 343.4)],
    ),
    task(
        COSTA_BRAVA,
        "land-roses",
        Kind::Landing,
        H,
        (5000.0, 170.0, -2000.0, 280.0),
        &[land(1200.0, 0.0, -3200.0, 800.0, -1.0)],
    ),
    task(
        COSTA_BRAVA,
        "land-montgri",
        Kind::Landing,
        W,
        (-1500.0, 380.0, 13_800.0, 218.0),
        &[land(-3080.0, 158.0, 15_800.0, 60.0, -1.0)],
    ),
    task(
        BARCELONA,
        "land-el-prat",
        Kind::Landing,
        K,
        (11_500.0, 250.0, 14_500.0, 245.5),
        &[land(5500.0, 4.0, 17_255.0, 1500.0, 245.5)],
    ),
    task(
        BARCELONA,
        "land-beach",
        Kind::Landing,
        H,
        (19_500.0, 170.0, 6500.0, 220.0),
        &[land(17_000.0, 0.0, 9300.0, 800.0, -1.0)],
    ),
    task(
        BARCELONA,
        "land-montjuic",
        Kind::Landing,
        W,
        (11_900.0, 340.0, 8000.0, 177.0),
        &[land(12_000.0, 176.0, 10_220.0, 45.0, -1.0)],
    ),
    task(
        COMO,
        "land-bellagio",
        Kind::Landing,
        H,
        (3300.0, 280.0, -7000.0, 195.0),
        &[land(1900.0, 0.0, -2600.0, 700.0, -1.0)],
    ),
    task(
        COMO,
        "land-como",
        Kind::Landing,
        H,
        (-10_200.0, 230.0, 13_400.0, 222.0),
        &[land(-12_250.0, 0.0, 15_900.0, 500.0, -1.0)],
    ),
    task(
        COMO,
        "land-magreglio",
        Kind::Landing,
        W,
        (2600.0, 1150.0, 4300.0, 228.0),
        &[land(640.0, 781.0, 6080.0, 60.0, -1.0)],
    ),
    task(
        CINQUE_TERRE,
        "land-sarzana",
        Kind::Landing,
        K,
        (14_950.0, 170.0, 3900.0, 359.0),
        &[land(15_030.0, 10.0, 350.0, 500.0, 0.8)],
    ),
    task(
        CINQUE_TERRE,
        "land-gulf",
        Kind::Landing,
        H,
        (6500.0, 180.0, 6500.0, 335.0),
        &[land(5000.0, 0.0, 2600.0, 700.0, -1.0)],
    ),
    task(
        CINQUE_TERRE,
        "land-palmaria",
        Kind::Landing,
        W,
        (1500.0, 330.0, 7000.0, 60.0),
        &[land(3600.0, 184.0, 5360.0, 60.0, -1.0)],
    ),
    task(
        LATIUM,
        "land-fiumicino",
        Kind::Landing,
        K,
        (-10_100.0, 190.0, 10_700.0, 342.6),
        &[land(-11_800.0, 2.0, 5700.0, 1700.0, 342.6)],
    ),
    task(
        LATIUM,
        "land-ostia",
        Kind::Landing,
        H,
        (-11_500.0, 170.0, 15_000.0, 325.0),
        &[land(-14_000.0, 0.0, 12_500.0, 800.0, -1.0)],
    ),
    task(
        LATIUM,
        "land-vatican",
        Kind::Landing,
        W,
        (3700.0, 330.0, -8200.0, 125.0),
        &[land(5465.0, 60.0, -6907.0, 40.0, -1.0)],
    ),
    // --- From Karlsruhe to the Riviera ---
    // Over the palace and Ettlingen, up the valley of the Alb.
    task(
        KARLSRUHE,
        "riviera-1",
        Kind::Route,
        K | H | W,
        (9100.0, 400.0, -13_600.0, 180.0),
        &[
            by(9100.0, 420.0, -9300.0, 400.0),
            by(9250.0, 480.0, -2500.0, 500.0),
            by(10_900.0, 700.0, 5000.0, 500.0),
            by(13_000.0, 850.0, 8000.0, 500.0),
            by(11_700.0, 950.0, 14_000.0, 500.0),
            by(10_300.0, 1050.0, 18_300.0, 900.0),
        ],
    ),
    // High over Lake Brienz to Grindelwald, along the wall of the Eiger, across the Jungfraujoch to the middle of the Aletsch glacier,
    // back over two saddles and down between the cliffs of Lauterbrunnen. In this order because up there nobody climbs much.
    task(
        JUNGFRAU,
        "riviera-2",
        Kind::Route,
        K | H | W,
        (10_200.0, 3430.0, -13_200.0, 174.0),
        &[
            by(10_800.0, 3450.0, -7500.0, 500.0),
            by(10_200.0, 3480.0, -2800.0, 500.0),
            by(7200.0, 3520.0, -400.0, 400.0),
            by(4300.0, 3600.0, 1000.0, 400.0),
            by(4300.0, 3660.0, 2700.0, 400.0),
            by(5900.0, 3740.0, 5300.0, 350.0),
            by(9300.0, 3650.0, 9300.0, 400.0),
            by(9300.0, 3620.0, 11_300.0, 400.0),
            by(5200.0, 3580.0, 13_650.0, 300.0),
            by(2700.0, 3540.0, 13_700.0, 300.0),
            by(300.0, 3500.0, 13_500.0, 250.0),
            by(-700.0, 3430.0, 12_700.0, 250.0),
            by(-1300.0, 3000.0, 10_600.0, 400.0),
            by(-700.0, 2650.0, 8700.0, 400.0),
            by(100.0, 2350.0, 6800.0, 400.0),
            by(200.0, 2050.0, 4700.0, 300.0),
            by(750.0, 1800.0, 2600.0, 300.0),
            by(750.0, 1540.0, 500.0, 300.0),
            by(-300.0, 1360.0, -3000.0, 300.0),
            by(-2000.0, 1300.0, -6500.0, 400.0),
            by(-2800.0, 1250.0, -9300.0, 600.0),
        ],
    ),
    // Zermatt, the Gornergrat, the glacier before Monte Rosa, round the Matterhorn and away to the south.
    task(
        MATTERHORN,
        "riviera-3",
        Kind::Route,
        K | H | W,
        (2500.0, 3100.0, -16_500.0, 188.0),
        &[
            by(1500.0, 3150.0, -9500.0, 400.0),
            by(-600.0, 3300.0, -2800.0, 400.0),
            by(1500.0, 3500.0, 900.0, 400.0),
            by(4000.0, 3650.0, 2800.0, 400.0),
            by(2500.0, 3700.0, 4200.0, 500.0),
            by(-1500.0, 3700.0, 4200.0, 400.0),
            by(-4300.0, 3650.0, 1500.0, 400.0),
            by(-7000.0, 3750.0, -300.0, 400.0),
            by(-10_300.0, 3950.0, 1200.0, 400.0),
            by(-9900.0, 4000.0, 3500.0, 400.0),
            by(-8300.0, 3950.0, 6300.0, 500.0),
            by(-9500.0, 3800.0, 13_000.0, 900.0),
        ],
    ),
    // Down from the mountains over Menton, Monte Carlo, Eze, round Cap Ferrat, the promenade, the runway by the sea.
    task(
        RIVIERA,
        "riviera-4",
        Kind::Route,
        K | W,
        (15_000.0, 1300.0, -18_500.0, 162.0),
        &[
            by(16_300.0, 1000.0, -14_500.0, 500.0),
            by(16_900.0, 600.0, -11_000.0, 500.0),
            by(14_700.0, 380.0, -7600.0, 400.0),
            by(11_600.0, 320.0, -6100.0, 350.0),
            by(10_400.0, 320.0, -5300.0, 300.0),
            by(8300.0, 420.0, -4300.0, 350.0),
            by(5700.0, 430.0, -4500.0, 350.0),
            by(3500.0, 360.0, -2600.0, 350.0),
            by(2900.0, 320.0, 300.0, 300.0),
            by(900.0, 320.0, 700.0, 350.0),
            by(-1500.0, 300.0, -900.0, 300.0),
            by(-3400.0, 250.0, -950.0, 300.0),
            land(-6806.0, 2.0, 2646.0, 1400.0, 225.1),
        ],
    ),
    task(
        RIVIERA,
        "riviera-4-water",
        Kind::Route,
        H,
        (15_000.0, 1300.0, -18_500.0, 162.0),
        &[
            by(16_300.0, 1000.0, -14_500.0, 500.0),
            by(16_900.0, 600.0, -11_000.0, 500.0),
            by(14_700.0, 380.0, -7600.0, 400.0),
            by(11_600.0, 320.0, -6100.0, 350.0),
            by(10_400.0, 320.0, -5300.0, 300.0),
            by(8300.0, 420.0, -4300.0, 350.0),
            by(5700.0, 430.0, -4500.0, 350.0),
            by(3500.0, 360.0, -2600.0, 350.0),
            by(2900.0, 320.0, 300.0, 300.0),
            by(900.0, 320.0, 700.0, 350.0),
            by(-1500.0, 300.0, -900.0, 300.0),
            land(-3600.0, 0.0, 700.0, 800.0, -1.0),
        ],
    ),
    // --- One landing each on this way ---
    task(
        JUNGFRAU,
        "land-reichenbach",
        Kind::Landing,
        K,
        (-18_900.0, 900.0, 800.0, 38.7),
        &[land(-16_990.0, 722.0, -1529.0, 450.0, 38.7)],
    ),
    task(
        JUNGFRAU,
        "land-brienz",
        Kind::Landing,
        H,
        (11_200.0, 760.0, -16_700.0, 250.0),
        &[land(7000.0, 560.0, -15_200.0, 700.0, -1.0)],
    ),
    // Between the cliffs, the falls beside it.
    task(
        JUNGFRAU,
        "land-lauterbrunnen",
        Kind::Landing,
        W,
        (-300.0, 1150.0, -3700.0, 162.0),
        &[land(1030.0, 795.0, 1616.0, 50.0, -1.0)],
    ),
    task(
        MATTERHORN,
        "land-mattmark",
        Kind::Landing,
        H,
        (15_400.0, 2420.0, -9500.0, 179.0),
        // Along the lake: the walls stand close on both sides.
        &[land(15_500.0, 2158.0, -4500.0, 600.0, 179.0)],
    ),
    // Snow, the Matterhorn behind it.
    task(
        MATTERHORN,
        "land-theodul",
        Kind::Landing,
        W,
        (-1200.0, 3480.0, 3200.0, 226.0),
        &[land(-3500.0, 3157.0, 5400.0, 60.0, -1.0)],
    ),
    task(
        RIVIERA,
        "land-nice",
        Kind::Landing,
        K,
        (-10_500.0, 240.0, 6350.0, 44.9),
        &[land(-6806.0, 2.0, 2646.0, 1500.0, 44.9)],
    ),
    task(
        RIVIERA,
        "land-villefranche",
        Kind::Landing,
        H,
        (1700.0, 200.0, 2500.0, 350.0),
        &[land(1100.0, 0.0, -1000.0, 500.0, -1.0)],
    ),
    // By the harbour of Fontvieille.
    task(
        RIVIERA,
        "land-monaco",
        Kind::Landing,
        W,
        (10_900.0, 200.0, -3600.0, 220.0),
        &[land(9640.0, 4.0, -5095.0, 45.0, -1.0)],
    ),
    // --- From Karlsruhe down the Rhine to Amsterdam ---
    // Over the palace to the harbour and down the river.
    task(
        KARLSRUHE,
        "amsterdam-1",
        Kind::Route,
        K | H | W,
        (9250.0, 400.0, -4300.0, 358.0),
        &[
            by(9100.0, 420.0, -9300.0, 400.0),
            by(5000.0, 380.0, -11_300.0, 400.0),
            by(2100.0, 320.0, -12_700.0, 400.0),
            by(3600.0, 330.0, -15_800.0, 400.0),
            by(5700.0, 420.0, -18_300.0, 900.0),
        ],
    ),
    // Into the gorge at Bingen, bend after bend with the river: the castle in the water, the Loreley, the loop of Boppard, the Marksburg.
    task(
        LORELEY,
        "amsterdam-2",
        Kind::Route,
        K | H | W,
        (19_000.0, 440.0, 15_600.0, 256.0),
        &[
            by(13_500.0, 410.0, 16_950.0, 400.0),
            by(11_400.0, 390.0, 17_450.0, 300.0),
            by(9900.0, 370.0, 17_480.0, 300.0),
            by(9050.0, 340.0, 16_700.0, 250.0),
            by(8700.0, 310.0, 15_000.0, 300.0),
            by(8450.0, 300.0, 13_900.0, 300.0),
            by(6900.0, 300.0, 12_250.0, 300.0),
            by(5300.0, 300.0, 11_000.0, 300.0),
            by(3350.0, 300.0, 9100.0, 300.0),
            by(2370.0, 300.0, 7800.0, 300.0),
            by(2450.0, 270.0, 6500.0, 250.0),
            by(1700.0, 240.0, 5150.0, 250.0),
            by(750.0, 270.0, 4050.0, 250.0),
            by(0.0, 300.0, 3050.0, 250.0),
            by(-850.0, 320.0, 2150.0, 250.0),
            by(-1000.0, 310.0, 1300.0, 250.0),
            by(-250.0, 290.0, 200.0, 250.0),
            by(-560.0, 270.0, -770.0, 200.0),
            by(-1030.0, 260.0, -1200.0, 200.0),
            by(-1250.0, 270.0, -2150.0, 250.0),
            by(-2400.0, 300.0, -3250.0, 300.0),
            by(-4200.0, 310.0, -4450.0, 300.0),
            by(-6100.0, 320.0, -5050.0, 300.0),
            by(-6750.0, 320.0, -6600.0, 300.0),
            by(-7000.0, 310.0, -8000.0, 300.0),
            by(-8700.0, 320.0, -9800.0, 300.0),
            by(-9300.0, 340.0, -11_000.0, 300.0),
            by(-10_700.0, 350.0, -11_550.0, 300.0),
            by(-11_500.0, 350.0, -12_300.0, 300.0),
            by(-10_400.0, 350.0, -13_400.0, 300.0),
            by(-8500.0, 350.0, -13_050.0, 300.0),
            by(-6450.0, 340.0, -13_600.0, 300.0),
            by(-6750.0, 330.0, -15_300.0, 300.0),
            by(-7900.0, 330.0, -16_500.0, 300.0),
            by(-9700.0, 330.0, -18_300.0, 800.0),
        ],
    ),
    // Bonn, the garden of Brühl, over the bridges, and once around the cathedral.
    task(
        COLOGNE,
        "amsterdam-3",
        Kind::Route,
        K | H | W,
        (11_000.0, 420.0, 19_600.0, 320.0),
        &[
            by(9400.0, 400.0, 17_700.0, 500.0),
            by(4500.0, 380.0, 14_000.0, 500.0),
            by(-2700.0, 300.0, 11_300.0, 400.0),
            by(1700.0, 260.0, 3800.0, 400.0),
            by(2100.0, 240.0, 2300.0, 300.0),
            by(900.0, 230.0, 100.0, 300.0),
            by(650.0, 230.0, -900.0, 250.0),
            by(480.0, 250.0, -2000.0, 250.0),
            by(600.0, 290.0, -3100.0, 250.0),
            by(0.0, 330.0, -3600.0, 250.0),
            by(-800.0, 340.0, -2900.0, 250.0),
            by(-850.0, 330.0, -1900.0, 250.0),
            by(-200.0, 300.0, -1300.0, 250.0),
            by(500.0, 290.0, -1900.0, 250.0),
            by(650.0, 320.0, -3100.0, 300.0),
            by(1500.0, 330.0, -4100.0, 400.0),
            by(2600.0, 340.0, -6000.0, 400.0),
            by(500.0, 350.0, -8200.0, 400.0),
            by(0.0, 380.0, -12_600.0, 500.0),
            by(-5500.0, 420.0, -16_600.0, 900.0),
        ],
    ),
    // Over the IJ and the rings of canals, the mills on the Zaan, along the ship canal to the sea, the beach, Haarlem, and down below it.
    task(
        AMSTERDAM,
        "amsterdam-4",
        Kind::Route,
        K | W,
        (12_200.0, 300.0, 1900.0, 288.0),
        &[
            by(8600.0, 260.0, 700.0, 400.0),
            by(7300.0, 250.0, 1000.0, 300.0),
            by(5900.0, 250.0, 1000.0, 250.0),
            by(5000.0, 260.0, 1900.0, 250.0),
            by(5200.0, 260.0, 3000.0, 250.0),
            by(6400.0, 260.0, 3600.0, 250.0),
            by(7100.0, 270.0, 2600.0, 250.0),
            by(6700.0, 290.0, 300.0, 300.0),
            by(5800.0, 300.0, -700.0, 300.0),
            by(3000.0, 300.0, -5500.0, 400.0),
            by(1500.0, 250.0, -8600.0, 300.0),
            by(600.0, 250.0, -9600.0, 300.0),
            by(-5000.0, 300.0, -7800.0, 500.0),
            by(-12_600.0, 300.0, -7900.0, 500.0),
            by(-17_100.0, 260.0, -5600.0, 400.0),
            by(-18_000.0, 240.0, -700.0, 400.0),
            by(-15_200.0, 250.0, 1500.0, 400.0),
            by(-11_300.0, 260.0, 1800.0, 300.0),
            by(-8500.0, 290.0, 500.0, 400.0),
            by(-5900.0, 260.0, -600.0, 400.0),
            land(-6130.0, 1.3, 4300.0, 1200.0, 183.2),
        ],
    ),
    task(
        AMSTERDAM,
        "amsterdam-4-water",
        Kind::Route,
        H,
        (12_200.0, 300.0, 1900.0, 288.0),
        &[
            by(8600.0, 260.0, 700.0, 400.0),
            by(7300.0, 250.0, 1000.0, 300.0),
            by(5900.0, 250.0, 1000.0, 250.0),
            by(5000.0, 260.0, 1900.0, 250.0),
            by(5200.0, 260.0, 3000.0, 250.0),
            by(6400.0, 260.0, 3600.0, 250.0),
            by(7100.0, 270.0, 2600.0, 250.0),
            by(6700.0, 290.0, 300.0, 300.0),
            by(5800.0, 300.0, -700.0, 300.0),
            by(3000.0, 300.0, -5500.0, 400.0),
            by(1500.0, 250.0, -8600.0, 300.0),
            by(600.0, 250.0, -9600.0, 300.0),
            by(-5000.0, 300.0, -7800.0, 500.0),
            by(-12_600.0, 300.0, -7900.0, 500.0),
            by(-17_100.0, 260.0, -5600.0, 400.0),
            by(-18_000.0, 240.0, -700.0, 400.0),
            land(-18_700.0, 0.0, 2600.0, 700.0, -1.0),
        ],
    ),
    // --- One landing each on this way ---
    // Short and high on the Hunsrück.
    task(
        LORELEY,
        "land-nannhausen",
        Kind::Landing,
        K,
        (-15_600.0, 480.0, 15_856.0, 237.7),
        &[land(-18_660.0, 297.4, 17_763.0, 330.0, 237.7)],
    ),
    // On the river, downstream past the Marksburg.
    task(
        LORELEY,
        "land-braubach",
        Kind::Landing,
        H,
        (-7050.0, 260.0, -15_550.0, 317.0),
        &[land(-9100.0, 0.0, -17_750.0, 500.0, 317.0)],
    ),
    // On top of the rock.
    task(
        LORELEY,
        "land-loreley",
        Kind::Landing,
        W,
        (700.0, 300.0, 900.0, 310.0),
        &[land(-480.0, 123.2, -1300.0, 45.0, -1.0)],
    ),
    task(
        COLOGNE,
        "land-cologne-bonn",
        Kind::Landing,
        K,
        (9160.0, 280.0, 1440.0, 137.5),
        &[land(12_900.0, 38.0, 5519.0, 1600.0, 137.5)],
    ),
    // Between barges.
    task(
        COLOGNE,
        "land-wesseling",
        Kind::Landing,
        H,
        (5500.0, 220.0, 15_600.0, 345.0),
        &[land(4920.0, 0.0, 13_000.0, 700.0, -1.0)],
    ),
    // The meadows across from the city.
    task(
        COLOGNE,
        "land-poll",
        Kind::Landing,
        W,
        (2500.0, 220.0, 2600.0, 330.0),
        &[land(1640.0, 5.0, 1000.0, 50.0, -1.0)],
    ),
    task(
        AMSTERDAM,
        "land-schiphol",
        Kind::Landing,
        K,
        (-5850.0, 240.0, 700.0, 183.2),
        &[land(-6087.0, 1.3, 4900.0, 1700.0, 183.2)],
    ),
    task(
        AMSTERDAM,
        "land-ijmeer",
        Kind::Landing,
        H,
        (17_600.0, 200.0, 4000.0, 290.0),
        &[land(14_000.0, 0.0, 2600.0, 800.0, -1.0)],
    ),
    // Behind the Rijksmuseum.
    task(
        AMSTERDAM,
        "land-museumplein",
        Kind::Landing,
        W,
        (6900.0, 200.0, 4700.0, 310.0),
        &[land(5600.0, 3.6, 3620.0, 50.0, -1.0)],
    ),
    // --- From Karlsruhe west to Mont-Saint-Michel ---
    // Over the palace, across the Rhine at Maxau, towards the hills of the Palatinate.
    task(
        KARLSRUHE,
        "montsaintmichel-1",
        Kind::Route,
        K | H | W,
        (9100.0, 400.0, -13_600.0, 180.0),
        &[
            by(9100.0, 420.0, -9300.0, 400.0),
            by(6800.0, 400.0, -7700.0, 400.0),
            by(3600.0, 370.0, -9600.0, 400.0),
            by(-1500.0, 370.0, -12_600.0, 500.0),
            by(-9500.0, 420.0, -13_800.0, 500.0),
            by(-17_800.0, 520.0, -14_500.0, 900.0),
        ],
    ),
    // Vincennes, Notre-Dame, down the Seine past the Louvre, once around the Eiffel Tower, the Arc and the Grande Arche.
    task(
        ILE_DE_FRANCE,
        "montsaintmichel-2",
        Kind::Route,
        K | H | W,
        (16_500.0, 420.0, 3000.0, 274.0),
        &[
            by(9900.0, 330.0, 2500.0, 400.0),
            by(8300.0, 290.0, 1650.0, 300.0),
            by(5600.0, 270.0, 1900.0, 300.0),
            by(3300.0, 250.0, 1650.0, 250.0),
            by(2250.0, 240.0, 1420.0, 250.0),
            by(1250.0, 235.0, 680.0, 250.0),
            by(300.0, 235.0, 60.0, 250.0),
            by(-700.0, 245.0, -330.0, 250.0),
            by(-1500.0, 265.0, -330.0, 250.0),
            by(-2250.0, 285.0, -260.0, 250.0),
            by(-2750.0, 300.0, 300.0, 250.0),
            by(-2500.0, 310.0, 950.0, 250.0),
            by(-1800.0, 310.0, 1150.0, 250.0),
            by(-1250.0, 305.0, 650.0, 250.0),
            by(-1250.0, 300.0, -250.0, 250.0),
            by(-1500.0, 300.0, -1050.0, 250.0),
            by(-2400.0, 300.0, -1800.0, 300.0),
            by(-4300.0, 320.0, -2150.0, 300.0),
            by(-6200.0, 340.0, -2750.0, 300.0),
            by(-7100.0, 340.0, -3900.0, 300.0),
            by(-6500.0, 340.0, -5400.0, 400.0),
            by(-8200.0, 350.0, -6600.0, 400.0),
            by(-12_200.0, 380.0, -7600.0, 500.0),
            by(-17_600.0, 420.0, -9300.0, 900.0),
        ],
    ),
    // Over both bridges, past Honfleur and the cranes of Le Havre, round the cape and along the chalk; past the arches twice.
    task(
        ETRETAT,
        "montsaintmichel-3",
        Kind::Route,
        K | H | W,
        (19_800.0, 380.0, 13_400.0, 270.0),
        &[
            by(16_900.0, 250.0, 13_600.0, 300.0),
            by(13_500.0, 230.0, 15_300.0, 400.0),
            by(8500.0, 260.0, 16_600.0, 400.0),
            by(4300.0, 290.0, 17_500.0, 300.0),
            by(2000.0, 290.0, 18_500.0, 300.0),
            by(300.0, 250.0, 18_550.0, 300.0),
            by(-2500.0, 240.0, 17_100.0, 400.0),
            by(-5600.0, 230.0, 15_600.0, 400.0),
            by(-8700.0, 220.0, 13_600.0, 300.0),
            by(-9950.0, 220.0, 12_000.0, 300.0),
            by(-11_600.0, 210.0, 10_300.0, 300.0),
            by(-12_150.0, 200.0, 8700.0, 300.0),
            by(-11_300.0, 190.0, 4500.0, 400.0),
            by(-9700.0, 180.0, -800.0, 400.0),
            by(-7900.0, 180.0, -5200.0, 400.0),
            by(-6300.0, 175.0, -8900.0, 300.0),
            by(-5300.0, 165.0, -10_300.0, 250.0),
            by(-4200.0, 150.0, -11_500.0, 200.0),
            by(-3300.0, 140.0, -12_420.0, 180.0),
            by(-2850.0, 135.0, -12_900.0, 180.0),
            by(-2000.0, 140.0, -13_560.0, 200.0),
            by(-700.0, 160.0, -14_150.0, 250.0),
            by(-700.0, 210.0, -15_300.0, 300.0),
            by(-2300.0, 220.0, -15_700.0, 300.0),
            by(-3400.0, 210.0, -14_600.0, 250.0),
            by(-4200.0, 220.0, -13_300.0, 300.0),
            by(-6200.0, 270.0, -12_200.0, 400.0),
            by(-8400.0, 330.0, -12_400.0, 900.0),
        ],
    ),
    // Past Granville and the cliffs of Carolles into the bay, by Tombelaine and around the Mont, and down at Avranches.
    task(
        MONT_SAINT_MICHEL,
        "montsaintmichel-4",
        Kind::Route,
        K | W,
        (-3000.0, 450.0, -18_500.0, 195.0),
        &[
            by(-4300.0, 360.0, -13_700.0, 400.0),
            by(-5300.0, 290.0, -10_300.0, 300.0),
            by(-5350.0, 240.0, -8300.0, 300.0),
            by(-4700.0, 230.0, -6300.0, 300.0),
            by(-3700.0, 230.0, -2700.0, 400.0),
            by(-2500.0, 220.0, 500.0, 300.0),
            by(-1700.0, 210.0, 2300.0, 300.0),
            by(-300.0, 200.0, 3900.0, 300.0),
            by(600.0, 200.0, 6500.0, 400.0),
            by(1700.0, 190.0, 9300.0, 300.0),
            by(2150.0, 175.0, 11_000.0, 250.0),
            by(2150.0, 165.0, 12_600.0, 250.0),
            by(2050.0, 165.0, 13_700.0, 200.0),
            by(2350.0, 170.0, 14_450.0, 200.0),
            by(3050.0, 175.0, 14_600.0, 200.0),
            by(3600.0, 180.0, 14_050.0, 200.0),
            by(3650.0, 185.0, 13_350.0, 200.0),
            by(3050.0, 190.0, 12_950.0, 200.0),
            by(2200.0, 190.0, 13_350.0, 200.0),
            by(2050.0, 190.0, 14_200.0, 200.0),
            by(2700.0, 195.0, 14_900.0, 250.0),
            by(4300.0, 210.0, 15_400.0, 400.0),
            by(6800.0, 230.0, 15_300.0, 400.0),
            by(8500.0, 225.0, 14_150.0, 300.0),
            land(10_733.5, 6.5, 10_825.0, 560.0, 33.7),
        ],
    ),
    task(
        MONT_SAINT_MICHEL,
        "montsaintmichel-4-water",
        Kind::Route,
        H,
        (-3000.0, 450.0, -18_500.0, 195.0),
        &[
            by(-4300.0, 360.0, -13_700.0, 400.0),
            by(-5300.0, 290.0, -10_300.0, 300.0),
            by(-5350.0, 240.0, -8300.0, 300.0),
            by(-4700.0, 230.0, -6300.0, 300.0),
            by(-3700.0, 230.0, -2700.0, 400.0),
            by(-2500.0, 220.0, 500.0, 300.0),
            by(-1700.0, 210.0, 2300.0, 300.0),
            by(-300.0, 200.0, 3900.0, 300.0),
            by(600.0, 200.0, 6500.0, 400.0),
            by(1700.0, 190.0, 9300.0, 300.0),
            by(2150.0, 175.0, 11_000.0, 250.0),
            by(2150.0, 165.0, 12_600.0, 250.0),
            by(2050.0, 165.0, 13_700.0, 200.0),
            by(2350.0, 170.0, 14_450.0, 200.0),
            by(3050.0, 175.0, 14_600.0, 200.0),
            by(3600.0, 180.0, 14_050.0, 200.0),
            by(3650.0, 185.0, 13_350.0, 200.0),
            by(3050.0, 190.0, 12_950.0, 200.0),
            by(1500.0, 210.0, 12_150.0, 300.0),
            by(-1600.0, 220.0, 10_400.0, 400.0),
            by(-2700.0, 215.0, 8700.0, 400.0),
            by(-2600.0, 210.0, 7000.0, 400.0),
            by(-1700.0, 205.0, 6000.0, 400.0),
            by(-700.0, 200.0, 6800.0, 350.0),
            land(1700.0, 0.0, 11_600.0, 700.0, -1.0),
        ],
    ),
    // --- One landing each on this way ---
    // In from the south, the stadium on the left.
    task(
        ILE_DE_FRANCE,
        "land-le-bourget",
        Kind::Landing,
        K,
        (6378.0, 290.0, -6876.0, 24.8),
        &[land(8223.0, 18.7, -10_870.0, 1500.0, 24.8)],
    ),
    // Between two bridges.
    task(
        ILE_DE_FRANCE,
        "land-seine",
        Kind::Landing,
        H,
        (-4323.0, 230.0, -9288.0, 230.0),
        &[land(-6620.0, 0.0, -7360.0, 700.0, 230.0)],
    ),
    task(
        ILE_DE_FRANCE,
        "land-issy",
        Kind::Landing,
        W,
        (-2300.0, 250.0, 900.0, 209.5),
        &[land(-3594.0, 5.1, 3185.0, 45.0, -1.0)],
    ),
    // Over the edge of the cliff.
    task(
        ETRETAT,
        "land-octeville",
        Kind::Landing,
        K,
        (-13_160.0, 320.0, 9900.0, 43.2),
        &[land(-10_216.0, 90.2, 6765.0, 1900.0, 43.2)],
    ),
    task(
        ETRETAT,
        "land-etretat",
        Kind::Landing,
        H,
        (-6600.0, 210.0, -14_100.0, 99.0),
        &[land(-3000.0, 0.0, -13_500.0, 600.0, -1.0)],
    ),
    task(
        ETRETAT,
        "land-aval",
        Kind::Landing,
        W,
        (-3900.0, 250.0, -13_700.0, 148.0),
        &[land(-2660.0, 92.1, -11_700.0, 45.0, -1.0)],
    ),
    // Downhill.
    task(
        MONT_SAINT_MICHEL,
        "land-granville",
        Kind::Landing,
        K,
        (-4546.0, 225.0, -11_982.0, 64.8),
        &[land(-1198.0, 8.4, -13_558.0, 520.0, 64.8)],
    ),
    task(
        MONT_SAINT_MICHEL,
        "land-tombelaine",
        Kind::Landing,
        H,
        (-500.0, 200.0, 8200.0, 147.0),
        &[land(1700.0, 0.0, 11_600.0, 700.0, -1.0)],
    ),
    task(
        MONT_SAINT_MICHEL,
        "land-salt-meadow",
        Kind::Landing,
        W,
        (4700.0, 200.0, 12_900.0, 210.0),
        &[land(3500.0, 7.0, 15_000.0, 50.0, -1.0)],
    ),
];

/// How a landing went.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Landing {
    /// Shares: gentle, place, speed, straightness.
    pub marks: [f32; 4],
    /// Has touched and not stood still yet.
    pub open: bool,
    /// It stands since this tick.
    pub done: bool,
    /// It has stood since it was last in the air.
    landed: bool,
    /// Seconds in the air, seconds of standing still.
    air: f32,
    still: f32,
}

/// A task, if it is one of the place.
pub fn find(place: Place, index: usize) -> Option<&'static Task> {
    TASKS.get(index).filter(|t| t.place == place)
}

/// Where a task lands: place, radius and heading of its last step, then place and heading of where it begins.
pub fn site(index: usize) -> Option<[f32; 9]> {
    let task = TASKS.get(index)?;
    let step = task.steps.last().filter(|s| s.what == What::Land)?;
    let ([x, y, z], [a, b, c]) = (step.at.to_array(), task.from.0.to_array());
    Some([x, y, z, step.radius, step.heading, a, b, c, task.from.1])
}

/// Nearest runway: metres from its middle line, metres from its nearer end, its direction.
fn runway(place: Place, pos: Vec3) -> (f32, f32, f32) {
    let mut best = (f32::MAX, 0.0, 0.0);
    for &(a, b) in place.runways() {
        let (dx, dz) = (b.0 - a.0, b.1 - a.1);
        let long = sqrt(dx * dx + dz * dz);
        let (dx, dz) = (dx / long, dz / long);
        let (x, z) = (pos.x - a.0, pos.z - a.1);
        let along = x * dx + z * dz;
        let off = (x * -dz + z * dx).abs();
        if along > -50.0 && along < long + 50.0 && off < best.0 {
            best = (off, along.min(long - along), atan2(dx, -dz));
        }
    }
    best
}

impl Landing {
    /// One tick. `target` is where the task wants it.
    pub fn step(&mut self, city: &City, body: &Body, aircraft: u8, target: Option<&Step>) {
        self.done = false;
        let feel = &body.feel;
        let speed = sqrt(body.vel.x * body.vel.x + body.vel.z * body.vel.z);
        if !feel.carried {
            self.air += DT;
            self.still = 0.0;
            // Off again before it stood: that was none.
            self.open &= self.air < 4.0;
            self.landed &= self.air < 2.0;
            return;
        }
        if feel.touchdown > 0.0 {
            let gentle = 1.0 - ((feel.touchdown - 0.8) / 3.2).clamp(0.0, 1.0);
            if self.open {
                // It bounced.
                self.marks[0] = self.marks[0].min(gentle);
            } else if self.air > 2.0 {
                self.open = true;
                self.marks = Self::judge(city, body, aircraft, target, speed);
                self.marks[0] = gentle;
            }
        }
        self.air = 0.0;
        let calm = if feel.on_water { 4.5 } else { 0.7 };
        self.still = if speed < calm { self.still + DT } else { 0.0 };
        if self.open && self.still > 1.0 {
            (self.open, self.done, self.landed) = (false, true, true);
        }
    }

    fn judge(
        city: &City,
        body: &Body,
        aircraft: u8,
        target: Option<&Step>,
        speed: f32,
    ) -> [f32; 4] {
        let pos = body.pos;
        let (_, bank, heading) = body.attitude();
        let track = if speed > 2.0 {
            wrap(atan2(body.vel.x, -body.vel.z) - heading).abs()
        } else {
            0.0
        };
        let (off, inside, way) = runway(city.place, pos);
        let on_runway = off < 30.0 && city.cover_at(pos.x, pos.z) == RUNWAY;
        let place = if on_runway {
            1.0 - 0.5 * (off / 30.0) - 0.5 * ((inside - 600.0) / 900.0).clamp(0.0, 1.0)
        } else if let Some(step) = target {
            let away = pos.with_y(0.0).distance(step.at.with_y(0.0));
            1.0 - ((away / step.radius - 0.25) / 0.75).clamp(0.0, 1.0)
        } else {
            0.6
        };
        let mut askew = track + bank.abs() * 0.5;
        if on_runway {
            let off = wrap(heading - way).abs();
            askew = askew.max(off.min(core::f32::consts::PI - off));
        }
        let fast = if aircraft == WASP {
            speed / 5.0
        } else {
            let kind = if aircraft == HERON {
                &wing::HERON
            } else {
                &wing::KITE
            };
            ((body.air().0 / wing::stall_speed(body, kind) - 1.35).abs() - 0.15) / 0.6
        };
        [
            0.0,
            place,
            1.0 - fast.clamp(0.0, 1.0),
            1.0 - ((askew - 0.03) / 0.3).clamp(0.0, 1.0),
        ]
    }

    pub fn mean(&self) -> f32 {
        self.marks.iter().sum::<f32>() / 4.0
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum State {
    #[default]
    None,
    Running,
    Done,
    Failed,
}

/// The task that runs.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Run {
    pub index: u8,
    pub state: State,
    pub step: u8,
    pub medal: u8,
    /// Seconds since it began, and that the step or the end lasts.
    pub time: f32,
    pub hold: f32,
}
/// Seconds that the page sees how it ended.
const SHOWN: f32 = 6.0;
/// Seconds inside for `What::Within`.
const STAY: f32 = 5.0;

impl Run {
    pub fn begin(index: u32) -> Self {
        Self {
            index: index as u8,
            state: State::Running,
            ..Self::default()
        }
    }
    pub fn task(&self) -> Option<&'static Task> {
        (self.state != State::None).then(|| &TASKS[usize::from(self.index)])
    }
    /// The step that is to do; the last one once all is done.
    pub fn target(&self) -> Option<&'static Step> {
        let steps = self.task()?.steps;
        steps.get(usize::from(self.step).min(steps.len() - 1))
    }
    pub fn next(&self) -> Option<&'static Step> {
        let steps = self.task()?.steps;
        steps.get((usize::from(self.step) + 1).min(steps.len() - 1))
    }
    /// Share of a step that takes time.
    pub fn share(&self) -> f32 {
        match self.target() {
            Some(step) if step.what == What::Within => (self.hold / STAY).min(1.0),
            _ => 0.0,
        }
    }

    /// One tick; `old` is where the aircraft was, `ended` that it has just hit something.
    pub fn step(
        &mut self,
        old: Vec3,
        body: &Body,
        landing: &Landing,
        picture: bool,
        ended: bool,
        hour: f32,
    ) {
        let (Some(task), Some(step)) = (self.task(), self.target()) else {
            return;
        };
        if self.state != State::Running {
            self.hold += DT;
            if self.hold > SHOWN {
                self.state = State::None;
            }
            return;
        }
        self.time += DT;
        if ended && matches!(task.kind, Kind::Run | Kind::Landing) {
            (self.state, self.hold) = (State::Failed, 0.0);
            return;
        }
        let pos = body.pos;
        let flat = (pos - step.at).with_y(0.0);
        let inside = flat.length() < step.radius;
        let done = match step.what {
            What::Through => {
                let h = step.heading.to_radians();
                let way = Vec3::new(sin(h), 0.0, -cos(h));
                let before = (old - step.at).dot(way);
                let after = (pos - step.at).dot(way);
                before * after <= 0.0
                    && before != after
                    && inside
                    && pos.y < step.at.y + 20.0
                    && old.distance(pos) < 5.0
            }
            // One may also roll there.
            What::Land => inside && landing.landed && landing.still > 1.0,
            What::Look => {
                let (.., heading) = body.attitude();
                let off = wrap(heading - step.heading.to_radians()).abs();
                inside && picture && off < 0.7 && (15.5..21.5).contains(&hour)
            }
            What::Within => {
                self.hold = if inside { self.hold + DT } else { 0.0 };
                self.hold >= STAY
            }
            What::Follow => inside,
        };
        if !done {
            return;
        }
        self.step += 1;
        self.hold = 0.0;
        if usize::from(self.step) < task.steps.len() {
            return;
        }
        self.state = State::Done;
        self.medal = match (task.kind, step.what) {
            (Kind::Run, _) => task.times.iter().filter(|t| self.time <= **t).count() as u8,
            (Kind::Tour, _) => 0,
            (Kind::Route, what) if what != What::Land => 0,
            (_, What::Land) => {
                let mean = landing.mean();
                [0.5, 0.7, 0.88].iter().filter(|m| mean >= **m).count() as u8
            }
            _ => 3,
        };
    }
}
