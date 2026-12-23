//! Saltreach: a chalk-cliff hamlet, a lighthouse blind on the land side, a tide that has been about to come in for 23
//! years, and the wreck of the Second Thursday. Its bell is the ship's bell. Lost minutes 21 to 23.

use super::{
    Bell, Built, Deeds, Spot, Use, kind,
    kit::{Site, Stand, facing, part, style},
};
use crate::{
    Valley,
    flags::{BELL_WARDENS, LENS, LIGHTHOUSE},
    foes::Arena,
    held::{Held, Kind},
    hero::Act,
    land::Land,
    light::{Glow, Hour},
    map,
};
use core::f32::consts::{FRAC_PI_2, FRAC_PI_4, PI};
use netplay::glam::{Quat, Vec3};

const PLACE: u8 = 7;

/// The hatch of the hold is free.
const HATCH: u16 = 176;
/// The windlass on the fore deck turns.
const CAPSTAN: u16 = 177;
/// All four things are back on their marks in the cabin.
const SHIPSHAPE: u16 = 178;
/// She came up on the warm air, and has not stood anywhere else since.
pub const RISEN: u16 = 179;
/// Of the cabin's four things: carried, then put down. One each.
pub const TAKEN: u16 = 180;
pub const PLACED: u16 = 184;

/// `SALTREACH` in apps/longshadow/src/places/saltreach: how `Held::look` and `part::OWN` are drawn.
pub mod look {
    pub const WAVE: u8 = 40;
    pub const HATCH: u8 = 41;
    pub const MIRROR: u8 = 42;
    pub const WINDLASS: u8 = 43;
    pub const LIFT: u8 = 44;
    pub const DRAUGHT: u8 = 45;
    pub const VANE: u8 = 46;
    pub const OLD_MIRROR: u8 = 47;

    pub const TOWER: u32 = 1;
    pub const FLIGHT: u32 = 2;
    pub const FORE: u32 = 3;
    pub const AFT: u32 = 4;
    /// Not 5: that is Haverley's cat, which its test counts in the whole valley.
    pub const MAST: u32 = 0;
    pub const NEST: u32 = 6;
    pub const FLAGSTAFF: u32 = 7;
    pub const UPTURNED: u32 = 8;
    pub const NETS: u32 = 9;
    pub const ANCHOR: u32 = 10;
    pub const STUMP: u32 = 11;
    pub const PEN: u32 = 12;
    /// `style >> 4`: which of the four, plus 4 for the copy on its mark.
    pub const THING: u32 = 13;
    /// `style >> 4`: 0 the lens's, 1 a chest to climb by.
    pub const CRATE: u32 = 14;
    /// `style >> 4`: 0 the brass plate at the bell, 1 the laid table, 2 the windlass house, 3 the vane's niche.
    pub const EXTRA: u32 = 15;
}

/// The hamlet's middle; the stair's head; the wreck's middle, on the sand.
pub const SQUARE: (f32, f32) = (153.0, 772.0);
pub const WRECK: (f32, f32) = (300.0, 893.0);
/// Small houses: x, z, size, style. All look at the square.
const HOUSES: [(f32, f32, [f32; 3], u32); 4] = [
    (
        134.0,
        757.0,
        [7.0, 2.6, 5.4],
        style::SLATE | style::PLASTER | style::CHIMNEY_LEFT | style::door(6),
    ),
    (
        152.0,
        749.0,
        [7.6, 2.8, 5.6],
        style::SLATE | style::RUBBLE | style::CHIMNEY_RIGHT | style::door(9),
    ),
    (
        172.0,
        758.0,
        [6.8, 2.5, 5.2],
        style::SLATE | style::PLASTER | style::door(5),
    ),
    (
        134.0,
        777.0,
        [6.6, 2.5, 5.0],
        style::SLATE | style::RUBBLE | style::door(10),
    ),
];

/// The tavern, and the table outside that is always reserved.
const TAVERN: (f32, f32) = (156.0, 787.0);
pub const TABLE: (f32, f32) = (148.0, 779.5);

/// Height of the tower's gallery above its foot, and of the old mirror.
pub const GALLERY: f32 = 16.8;
pub const EYE: f32 = 18.0;
/// Across the flats of the eight-sided tower and of its gallery.
const TOWER: f32 = 5.6;
const WALK: f32 = 7.0;
const ROOM: f32 = 5.2;

/// The stair: x of its two turns, and the drop of one flight.
const TURNS: (f32, f32) = (150.0, 165.0);
const DROP: f32 = 6.6;
const RISER_WIDE: f32 = 2.0;

/// The mirror in the hold, and the windlass it has to find, from the wreck's middle.
pub const MIRROR: Vec3 = Vec3::new(4.0, 0.9, 0.4);
pub const WINDLASS: Vec3 = Vec3::new(-7.0, 7.2, -1.4);
/// Deck of the fore part; top of the foremast's platform and of the broken mainmast's.
pub const FORE_DECK: f32 = 5.5;
pub const NEST: Vec3 = Vec3::new(-11.0, 14.0, -4.0);
pub const PERCH: Vec3 = Vec3::new(9.0, 22.0, -6.2);
/// The aft deck: heeled, its low edge to the north. z and height of both edges.
const LOW: (f32, f32) = (-3.4, 2.4);
const HIGH: (f32, f32) = (2.4, 4.4);
/// Where her four things lie, and the table in the cabin where they belong. From the wreck's middle.
pub const LIES: [(f32, f32, f32); 4] = [
    (18.0, 0.0, 2.0),
    (14.8, 0.0, 1.6),
    (3.0, 0.0, -5.5),
    (10.5, 3.9, 0.9),
];
const CABIN_TABLE: (f32, f32) = (13.6, -1.6);
pub const MARKS: f32 = 0.55;

/// The pen on the sandbar where minute 21 lies, and its wave in the mouth.
pub const PEN: (f32, f32) = (110.0, 910.0);

/// The updraft before the chalk, and the vane in its niche that says whether the wall is warm.
pub const DRAUGHT: Vec3 = Vec3::new(298.0, 25.0, 828.0);
const DRAUGHT_SIZE: Vec3 = Vec3::new(14.0, 38.0, 12.0);
const VANE: (f32, f32) = (288.0, 815.0);

/// Rows of the tide: x and z of the middle, length.
pub const WAVES: [(f32, f32, f32); 3] = [
    (298.0, 873.0, 12.0),
    (309.0, 878.5, 11.0),
    (304.0, 884.5, 10.0),
];

fn stand(land: &Land, x: f32, z: f32, yaw: f32) -> Stand {
    Stand::on(land, x, z, yaw)
}
/// Turned to the square.
fn round(land: &Land, x: f32, z: f32) -> Stand {
    stand(land, x, z, facing((x, z), SQUARE))
}
/// The wreck lies on the sand, its bow to the west.
pub fn wreck() -> Stand {
    Stand::new(Vec3::new(WRECK.0, 0.0, WRECK.1), 0.0)
}
/// The foot of the lighthouse.
pub fn tower(land: &Land) -> Stand {
    let (x, z) = map::LIGHTHOUSE;
    stand(land, x, z, 0.0)
}
fn deck(z: f32) -> f32 {
    LOW.1 + (HIGH.1 - LOW.1) * (z - LOW.0) / (HIGH.0 - LOW.0)
}

pub fn build(land: &Land, out: &mut Built) {
    let mut site = Site {
        land,
        place: PLACE,
        out,
    };
    hamlet(&mut site);
    stair(&mut site);
    lighthouse(&mut site);
    tide(&mut site);
    fore(&mut site);
    aft(&mut site);
    cabin(&mut site);
    pen(&mut site);
    warm_wall(&mut site);
    arena(&mut site);
}

fn hamlet(site: &mut Site<'_>) {
    let land = site.land;
    for (i, (x, z, size, bits)) in HOUSES.into_iter().enumerate() {
        let bits = bits | style::seed(i as u32 * 11 + 3) | style::color(i as u32 + 2);
        site.house(round(land, x, z), size, bits);
    }

    // The Slack Water: open, with its bar along the back wall.
    let s = stand(land, TAVERN.0, TAVERN.1, 0.0);
    let bits = style::SLATE
        | style::PLASTER
        | style::OPEN
        | style::CHIMNEY_LEFT
        | style::door(8)
        | style::seed(5);
    site.house(s, [12.0, 3.2, 8.0], bits);
    site.plain(
        part::BEAM,
        s.then(1.6, 0.0, 1.9, 0.0),
        [5.4, 1.05, 0.55],
        0,
        kind::WOOD,
    );
    for x in [-4.6, -3.8] {
        site.barrel(s.then(x, 0.0, 2.9, x));
    }
    site.table(s.then(-3.4, 0.0, -0.4, 0.0), 1.9);
    site.bench(s.then(-3.4, 0.0, 0.5, 0.0));
    let second = s.then(-3.4, 0.0, -1.3, 0.0);
    site.part(part::BENCH, second, [1.8, 0.46, 0.4], 0);
    site.part(
        part::BARREL,
        s.then(4.9, 0.0, 2.8, 1.0),
        [0.62, 0.86, 0.62],
        0,
    );

    // The laid table outside, with its two stools and its board.
    let t = stand(land, TABLE.0, TABLE.1, 0.25);
    site.table(t, 2.0);
    for x in [-1.45, 1.45] {
        site.part(part::STOOL, t.then(x, 0.0, 0.0, x), [0.36, 0.45, 0.36], 0);
    }
    site.part(part::OWN, t, [2.0, 0.76, 0.85], look::EXTRA + 16);

    site.part(part::SIGN, s.then(-3.2, 2.6, -4.0, 0.0), [0.9, 0.7, 0.9], 1);
    site.lamp_post(s.then(5.4, 0.0, -5.0, 0.0), None);
    site.part(
        part::BARREL,
        s.then(-5.4, 0.0, -4.5, 0.4),
        [0.62, 0.86, 0.62],
        0,
    );
    site.part(
        part::BENCH,
        s.then(-3.0, 0.0, -4.5, 0.0),
        [1.8, 0.46, 0.4],
        0,
    );
    site.out.spots.push(Spot {
        at: s.to(5.4, 1.0, -5.3),
        reach: 1.6,
        what: Use::Rest,
        needs: None,
    });

    let staff = stand(land, 167.0, 779.0, 0.0);
    site.part(part::OWN, staff, [0.24, 11.0, 0.24], look::FLAGSTAFF);
    site.solid(staff, [0.0, 5.5, 0.0], [0.24, 11.0, 0.24], kind::WOOD);

    // A boat turned over on two dry walls: the net shed.
    let shed = stand(land, 173.5, 773.0, FRAC_PI_2 - 0.2);
    site.part(part::OWN, shed, [6.4, 2.6, 2.9], look::UPTURNED);
    site.solid(shed, [0.0, 1.1, 0.0], [5.4, 2.2, 2.7], kind::WOOD);

    let nets = stand(land, 134.0, 790.0, 0.35);
    site.part(part::OWN, nets, [5.0, 2.2, 0.3], look::NETS);
    let anchor = stand(land, 166.0, 793.0, 0.8);
    site.part(part::OWN, anchor, [1.9, 2.3, 0.6], look::ANCHOR);
    for (x, z) in [(143.0, 763.0), (164.0, 765.0)] {
        site.part(part::BENCH, round(land, x, z), [1.8, 0.46, 0.4], 0);
    }
    site.part(
        part::WOOD,
        stand(land, 128.5, 766.0, 1.4),
        [2.6, 1.2, 0.8],
        0,
    );
    let road = stand(land, 141.0, 744.0, 0.1);
    site.wall(&[(130.0, 745.0), (136.0, 743.0)], 1.0, 0.5);
    site.part(
        part::SIGN,
        road.then(5.0, 0.0, 0.0, 0.0),
        [0.7, 2.2, 0.1],
        0,
    );
}

/// Planks from `a` to `b`, the top through both: a ramp for the feet, drawn as steps.
fn flight(site: &mut Site<'_>, a: Vec3, b: Vec3) {
    let along = b - a;
    let flat = along.with_y(0.0).length();
    let yaw = libm::atan2f(-along.z, along.x);
    let tilt = libm::atan2f(along.y, flat);
    let s = Stand::new((a + b) / 2.0, yaw);
    let long = along.length() + 0.1;
    let down = (-s.at.y + site.land.height(s.at.x, s.at.z)).min(0.0);
    let size = [long, -down, RISER_WIDE];
    site.part(part::OWN, s, size, look::FLIGHT | milli(tilt) << 4);
    let turn = Quat::from_rotation_z(tilt);
    let under = turn * Vec3::new(0.0, -0.12, 0.0);
    site.tilted(s, under.into(), [long, 0.24, RISER_WIDE], kind::WOOD, turn);
}
/// An angle in thousandths of a radian, from -8 up: how a tilt goes into a style.
fn milli(angle: f32) -> u32 {
    ((angle * 1000.0) as i32 + 8000) as u32
}

/// The z nearest to the cliff, not nearer than `from`, at which the whole flight clears the chalk.
fn clear(land: &Land, a: (f32, f32), b: (f32, f32), from: f32) -> f32 {
    let mut z = from;
    'out: while z < from + 30.0 {
        for i in 0..=20 {
            let t = i as f32 / 20.0;
            let (x, y) = (a.0 + (b.0 - a.0) * t, a.1 + (b.1 - a.1) * t);
            for side in [-RISER_WIDE / 2.0, 0.0, RISER_WIDE / 2.0] {
                if land.height(x, z + side) > y - 0.1 {
                    z += 0.5;
                    continue 'out;
                }
            }
        }
        break;
    }
    z
}

/// Down the chalk in zigzags, from the lip above the hamlet to the flats. Each flight stands as close to the cliff as
/// the land allows.
fn stair(site: &mut Site<'_>) {
    let land = site.land;
    let head = Vec3::new(TURNS.0, land.height(TURNS.0, 815.0), 815.0);
    let (mut x, mut y, mut z) = (head.x, head.y, head.z);
    let mut other = TURNS.1;
    while y > 0.5 {
        let next = (y - DROP).max(0.25);
        let run = (other - x) * ((y - next) / DROP).max(0.35);
        let to = x + run;
        let at = clear(land, (x, y), (to, next), z + RISER_WIDE - 0.1);
        // The landing that leads from the last flight out to this one.
        let deep = at - z + RISER_WIDE;
        let side = if other > x { -0.9 } else { 0.9 };
        let mid = Vec3::new(x + side, y, (z + at) / 2.0);
        let under = (y - land.height(mid.x, at)).max(0.3);
        site.deck(Stand::new(mid, 0.0), [2.2, under, deep]);
        flight(site, Vec3::new(x, y, at), Vec3::new(to, next, at));
        (x, y, z) = (to, next, at);
        other = if other == TURNS.1 { TURNS.0 } else { TURNS.1 };
    }
    let end = if other == TURNS.0 { 1.2 } else { -1.2 };
    // And a boardwalk over the gully at the foot, to the sand.
    site.deck(
        Stand::new(Vec3::new(x + end, y, z + 4.7), 0.0),
        [2.6, 1.0, 12.0],
    );
}

/// One eight-sided slab: four boxes crossed.
fn eight(site: &mut Site<'_>, s: Stand, middle: f32, across: f32, high: f32, kind: u8) {
    let side = across * 0.4142;
    for i in 0..4 {
        let turn = s.then(0.0, 0.0, 0.0, i as f32 * FRAC_PI_4);
        site.solid(turn, [0.0, middle, 0.0], [side, high, across], kind);
    }
}

/// White, eight-sided, on the edge of the chalk. The lamp room is open to the sea and shuttered towards the land.
fn lighthouse(site: &mut Site<'_>) {
    let s = tower(site.land);
    site.part(part::OWN, s, [TOWER, GALLERY, ROOM], look::TOWER);
    let deep = 9.0;
    let shaft = GALLERY - 0.3;
    eight(
        site,
        s,
        (shaft - deep) / 2.0,
        TOWER,
        shaft + deep,
        kind::PLASTER,
    );
    eight(site, s, GALLERY - 0.15, WALK, 0.3, kind::STONE);
    // String courses up the east face, to stand on and get her breath back.
    for y in [5.6, 11.2] {
        site.solid(
            s,
            [TOWER / 2.0 + 0.12, y, 0.0],
            [0.45, 0.18, 1.7],
            kind::STONE,
        );
    }
    // Shutters: north and north-west.
    for a in [0.0, FRAC_PI_4] {
        let wall = s.then(0.0, 0.0, 0.0, a).then(0.0, 0.0, -ROOM / 2.0, 0.0);
        site.solid(
            wall,
            [0.0, GALLERY + 1.4, 0.0],
            [1.95, 2.8, 0.16],
            kind::BRONZE,
        );
    }
    site.solid(
        s,
        [0.0, GALLERY + 3.0, 0.0],
        [ROOM, 0.4, ROOM],
        kind::BRONZE,
    );
    site.solid(s, [0.0, GALLERY + 3.8, 0.0], [3.0, 1.2, 3.0], kind::BRONZE);
    let eye = s.to(0.0, EYE, 0.0);
    site.held(
        Held::new(Kind::Mirror, eye, Vec3::new(1.1, 1.5, 0.14), 1.0)
            .yaw(PI + 0.3)
            .look(look::OLD_MIRROR),
    );
    site.out.spots.push(Spot {
        at: s.to(0.0, GALLERY + 1.0, 0.0),
        reach: 2.4,
        what: Use::Flag(LIGHTHOUSE),
        needs: Some(LENS),
    });
}

/// The sternpost the sea tore off her: its shadow holds the third wave.
pub const POST: (f32, f32) = (295.5, 886.8);

/// Three rows of the sea, each about to come in.
fn tide(site: &mut Site<'_>) {
    let post = stand(site.land, POST.0, POST.1, 0.2);
    site.part(part::OWN, post, [0.7, 6.0, 0.7], look::STUMP + 16);
    site.solid(post, [0.0, 3.0, 0.0], [0.7, 6.0, 0.7], kind::WOOD);
    for (x, z, long) in WAVES {
        site.held(wave(Vec3::new(x, 1.0, z), long));
    }
}
fn wave(at: Vec3, long: f32) -> Held {
    Held::new(Kind::Fall, at, Vec3::new(long, 2.0, 2.2), 1.0)
        .travel(Vec3::new(0.0, 0.0, -6.0))
        .look(look::WAVE)
}

/// A slab whose middle line goes from `a` to `b` in the plane across x, `long` along x.
fn across(site: &mut Site<'_>, s: Stand, x: f32, a: (f32, f32), b: (f32, f32), long: f32) {
    let (dz, dy) = (b.0 - a.0, b.1 - a.1);
    let high = libm::sqrtf(dz * dz + dy * dy);
    let turn = Quat::from_rotation_x(libm::atan2f(dz, dy));
    let middle = [x, (a.1 + b.1) / 2.0, (a.0 + b.0) / 2.0];
    site.tilted(s, middle, [long, high, 0.3], kind::WOOD, turn);
}

/// The fore part stands on its keel. Its sides flare out all round, so nobody climbs up to the deck: the old cargo
/// boom's pallet has to lift her.
fn fore(site: &mut Site<'_>) {
    let s = wreck();
    site.part(
        part::OWN,
        s.then(-10.0, 0.0, 0.0, 0.0),
        [10.0, FORE_DECK, 6.0],
        look::FORE,
    );
    let top = FORE_DECK - 0.2;
    for side in [-1.0f32, 1.0] {
        across(site, s, -10.0, (side * 0.8, -0.2), (side * 2.85, top), 8.4);
        // Stem and stern of this half.
        let (dx, dy) = (1.8 * side, top);
        let turn = Quat::from_rotation_z(-libm::atan2f(dx, dy));
        let middle = [-10.0 + side * 3.9, top / 2.0, 0.0];
        let high = libm::sqrtf(dx * dx + dy * dy);
        site.tilted(s, middle, [0.3, high, 4.4], kind::WOOD, turn);
    }
    site.solid(
        s,
        [-10.0, FORE_DECK - 0.15, 0.0],
        [10.0, 0.3, 6.0],
        kind::WOOD,
    );

    // The windlass in its little house: no sun gets in, but the way up from the hold is open.
    let w = WINDLASS;
    site.part(
        part::OWN,
        s.then(w.x, FORE_DECK, w.z, 0.0),
        [2.0, 2.9, 2.2],
        look::EXTRA + 32,
    );
    let roof = w.y + 1.1;
    let high = roof - FORE_DECK;
    let mid = FORE_DECK + high / 2.0;
    site.solid(s, [w.x - 1.1, mid, w.z], [0.2, high, 2.3], kind::WOOD);
    for side in [-1.15, 1.15] {
        site.solid(
            s,
            [w.x - 0.05, mid, w.z + side],
            [2.3, high, 0.16],
            kind::WOOD,
        );
    }
    site.solid(s, [w.x, roof + 0.08, w.z], [2.4, 0.16, 2.5], kind::WOOD);
    site.solid(
        s,
        [w.x + 1.1, w.y + 0.57, w.z],
        [0.12, 1.06, 2.3],
        kind::WOOD,
    );

    let windlass = site.held(
        Held::new(
            Kind::Wheel,
            s.to(w.x, w.y, w.z),
            Vec3::new(1.2, 1.2, 0.5),
            5.0,
        )
        .yaw(FRAC_PI_2)
        .sets(CAPSTAN)
        .look(look::WINDLASS),
    );
    let pallet = s.to(NEST.x, 0.1, -3.97);
    site.held(
        Held::new(Kind::Lift, pallet, Vec3::new(1.9, 0.3, 1.9), 3.0)
            .travel(Vec3::Y * (FORE_DECK - 0.25))
            .by(windlass)
            .look(look::LIFT),
    );

    // The foremast leans out towards the land, with her platform and the bell.
    let foot = Vec3::new(NEST.x, FORE_DECK - 0.3, 0.0);
    mast(site, s, foot, NEST - Vec3::Y * 0.1, 0.62);
    let floor = s.then(NEST.x, NEST.y, NEST.z + 0.35, 0.0);
    site.part(part::OWN, floor, [1.9, 0.2, 2.2], look::NEST);
    site.solid(floor, [0.0, -0.1, 0.0], [1.9, 0.2, 2.2], kind::WOOD);
    // What is left of the topsail hangs over it.
    site.solid(
        s,
        [NEST.x, NEST.y + 2.7, NEST.z],
        [2.8, 0.12, 2.8],
        kind::PLASTER,
    );
    let head = s.then(NEST.x, NEST.y + 1.15, NEST.z - 0.6, 0.0);
    site.part(part::BELL, head, [0.6, 0.62, 0.6], 0);
    site.out.bells.push(Bell {
        at: head.to(0.0, 0.25, 0.0),
        reach: 0.55,
        hour: Some(Hour::Dusk),
        needs: Some(BELL_WARDENS + Hour::Dusk as u16),
        sets: None,
    });
    site.part(
        part::OWN,
        head.then(0.0, -1.15, -0.25, 0.0),
        [0.4, 0.3, 0.04],
        look::EXTRA,
    );
}

/// A round mast or what is left of it, from `a` to `b` in the plane across x.
fn mast(site: &mut Site<'_>, s: Stand, a: Vec3, b: Vec3, thick: f32) {
    let along = b - a;
    let lean = libm::atan2f(along.z, along.y);
    let middle = (a + b) / 2.0;
    let size = [thick, along.length(), thick];
    let at = s.then(middle.x, middle.y, middle.z, 0.0);
    site.part(part::OWN, at, size, look::MAST | milli(lean) << 4);
    site.tilted(
        s,
        middle.into(),
        size,
        kind::WOOD,
        Quat::from_rotation_x(lean),
    );
}

/// The after part lies heeled: the south side can be climbed, the deck is a slope, and under it is the hold.
fn aft(site: &mut Site<'_>) {
    let s = wreck();
    site.part(
        part::OWN,
        s.then(8.0, 0.0, 0.0, 0.0),
        [16.0, HIGH.1, 6.0],
        look::AFT,
    );
    // North side: overhangs seen from outside. South side: climbable.
    across(site, s, 8.0, (-2.3, -0.2), (LOW.0, LOW.1 - 0.1), 16.0);
    across(site, s, 8.0, (3.6, -0.2), (HIGH.0, HIGH.1 - 0.1), 16.0);

    // The deck, round a hatch.
    let (west, east, north, south) = (5.9, 8.1, -1.3, 0.7);
    let mut plank = |x0: f32, x1: f32, z0: f32, z1: f32| {
        let a = (z0, deck(z0) - 0.1);
        let b = (z1, deck(z1) - 0.1);
        let tilt = libm::atan2f(b.1 - a.1, b.0 - a.0);
        let turn = Quat::from_rotation_x(-tilt);
        let long = libm::sqrtf((b.0 - a.0) * (b.0 - a.0) + (b.1 - a.1) * (b.1 - a.1));
        let middle = [(x0 + x1) / 2.0, (a.1 + b.1) / 2.0, (z0 + z1) / 2.0];
        site.tilted(s, middle, [x1 - x0, 0.2, long], kind::WOOD, turn);
    };
    plank(-0.2, west, LOW.0, HIGH.0);
    plank(east, 14.0, LOW.0, HIGH.0);
    plank(west, east, LOW.0, north);
    plank(west, east, south, HIGH.0);

    // The forward bulkhead, broken: a slot where the evening looks in, and a gap towards the fore deck.
    let mut bulk = |x: f32, z0: f32, z1: f32, y0: f32, y1: f32| {
        let size = [0.3, y1 - y0, z1 - z0];
        site.solid(s, [x, (y0 + y1) / 2.0, (z0 + z1) / 2.0], size, kind::WOOD);
    };
    bulk(0.0, -2.8, 3.3, -0.2, 2.2);
    // Too low to get through, wide enough to aim through.
    bulk(0.0, -2.8, -1.0, 2.2, 2.6);
    bulk(0.0, -1.0, 0.45, 2.2, 2.85);
    bulk(0.0, 0.45, 1.23, 2.2, 3.4);
    bulk(0.0, 1.75, 2.9, 2.2, 3.8);
    // The after one.
    bulk(12.0, -2.8, 3.3, -0.2, 2.45);
    bulk(12.0, -1.6, 2.6, 2.45, 3.2);

    // Held shut by what slid over it, out of the sun under a fallen sail.
    let lid = s.to(7.0, deck(-0.3) + 0.2, -0.3);
    site.held(
        Held::new(Kind::Gate, lid, Vec3::new(2.4, 1.0, 2.2), 2.5)
            .travel(Vec3::X * 3.4)
            .sets(HATCH)
            .look(look::HATCH),
    );
    let top = deck(1.0) + 2.3;
    site.solid(
        s,
        [4.6, (top + 2.4) / 2.0, 0.0],
        [0.12, top - 2.4, 4.2],
        kind::PLASTER,
    );
    site.solid(
        s,
        [6.6, (top + 2.9) / 2.0, 2.0],
        [4.0, top - 2.9, 0.12],
        kind::PLASTER,
    );

    // Down in the hold: the mirror on a crate, the way out over crates, the lens in its straw.
    let m = MIRROR;
    let aim = WINDLASS - MIRROR;
    let pitch = libm::atan2f(aim.y, libm::sqrtf(aim.x * aim.x + aim.z * aim.z));
    let mirror = site.held(
        Held::new(
            Kind::Mirror,
            s.to(m.x, m.y, m.z),
            Vec3::new(0.8, 1.0, 0.12),
            1.0,
        )
        .yaw(PI)
        .travel(Vec3::new(pitch, 0.0, 0.0))
        .look(look::MIRROR),
    );
    site.solid(s, [m.x, 0.2, m.z], [0.6, 0.4, 0.6], kind::WOOD);
    site.out.spots.push(Spot {
        at: s.to(m.x, m.y, m.z),
        reach: 1.6,
        what: Use::Turn(mirror),
        needs: None,
    });
    for (x, z, high) in [(6.4, 0.1, 1.1), (7.5, -0.1, 2.2)] {
        let crate_ = s.then(x, 0.0, z, 0.0);
        site.part(part::OWN, crate_, [1.0, high, 1.0], look::CRATE + 16);
        site.solid(crate_, [0.0, high / 2.0, 0.0], [1.0, high, 1.0], kind::WOOD);
    }
    let lens = s.then(10.4, 0.0, -1.5, 0.3);
    site.part(part::OWN, lens, [0.9, 0.7, 0.7], look::CRATE);
    site.solid(lens, [0.0, 0.35, 0.0], [0.9, 0.7, 0.7], kind::WOOD);
    site.out.spots.push(Spot {
        at: lens.to(0.0, 0.8, 0.0),
        reach: 1.7,
        what: Use::Flag(LENS),
        needs: None,
    });
    site.part(
        part::BARREL,
        s.then(2.0, 0.0, -2.0, 0.0),
        [0.62, 0.86, 0.62],
        0,
    );

    // The broken mainmast: a stump, and the head of it hanging in its stays far above.
    let stump = Vec3::new(PERCH.x, deck(1.4) - 0.2, 1.4);
    mast(site, s, stump, stump + Vec3::new(0.0, 2.2, -0.5), 0.6);
    mast(
        site,
        s,
        Vec3::new(PERCH.x, 11.0, -2.0),
        PERCH - Vec3::Y * 0.1,
        0.5,
    );
    site.part(
        part::OWN,
        s.then(PERCH.x, PERCH.y, PERCH.z, 0.0),
        [2.2, 0.2, 2.2],
        look::NEST + 16,
    );
    site.solid(
        s,
        [PERCH.x, PERCH.y - 0.1, PERCH.z],
        [2.2, 0.2, 2.2],
        kind::WOOD,
    );
    let at = s.then(PERCH.x, PERCH.y, PERCH.z, 0.0);
    site.minute(23, at);
    needs(site, RISEN);
}

/// The zone just made answers only once `flag` is set.
fn needs(site: &mut Site<'_>, flag: u16) {
    if let Some(zone) = site.out.zones.last_mut() {
        zone.needs = Some(flag);
    }
}

/// On the cabin table, the place of thing `i`, from the wreck's middle.
pub fn mark(i: usize) -> Vec3 {
    let x = CABIN_TABLE.0 + (i as f32 - 1.5) * MARKS;
    Vec3::new(x, 0.76, CABIN_TABLE.1)
}

/// Her four things, the four pale shapes in the dust where they stood, and the minute that waits for all of them.
fn cabin(site: &mut Site<'_>) {
    let s = wreck();
    let table = s.then(CABIN_TABLE.0, 0.0, CABIN_TABLE.1, 0.0);
    site.table(table, 2.3);
    for (i, (x, y, z)) in LIES.into_iter().enumerate() {
        let thing = look::THING + 16 * i as u32;
        let lies = s.then(x, y, z, i as f32 * 1.3);
        site.part(part::OWN, lies, [0.3; 3], thing);
        let m = mark(i);
        site.part(part::OWN, s.then(m.x, m.y, m.z, 0.0), [0.3; 3], thing + 64);
        site.out.spots.push(Spot {
            at: lies.to(0.0, 0.2, 0.0),
            reach: 1.4,
            what: Use::Flag(TAKEN + i as u16),
            needs: None,
        });
        site.out.spots.push(Spot {
            at: s.to(m.x, m.y, m.z),
            reach: 1.6,
            what: Use::Flag(PLACED + i as u16),
            needs: Some(TAKEN + i as u16),
        });
    }
    site.minute(22, s.then(13.4, 0.0, 0.4, 0.0));
    needs(site, SHIPSHAPE);
}

/// A broken hull on a sandbar, open towards the land, and a wave in its mouth. Its low wings shade the wave only when
/// the sun is low.
fn pen(site: &mut Site<'_>) {
    let s = Stand::new(Vec3::new(PEN.0, 0.0, PEN.1), 0.0);
    site.part(part::OWN, s, [9.0, 5.0, 10.0], look::PEN);
    for side in [-1.0f32, 1.0] {
        // The wings beside the wave, and the hull behind them.
        for (z, long, high) in [(-4.8, 3.6, 2.8), (0.7, 7.4, 4.6)] {
            let turn = Quat::from_rotation_z(-side * 0.42);
            let tall = high / libm::cosf(0.42);
            let middle = [side * (4.35 + high * 0.22), high / 2.0 - 0.2, z];
            site.tilted(s, middle, [0.3, tall, long], kind::WOOD, turn);
        }
    }
    let turn = Quat::from_rotation_x(0.42);
    site.tilted(s, [0.0, 2.1, 5.3], [11.0, 5.0, 0.3], kind::WOOD, turn);
    // What is left of her deck, over the far end.
    site.solid(s, [0.0, 4.5, 2.3], [11.4, 0.25, 6.0], kind::WOOD);
    site.held(wave(Vec3::new(PEN.0, 1.0, PEN.1 - 5.4), 8.8));
    site.minute(21, s.then(0.4, 0.0, 2.8, 0.0));
}

/// Warm air off the chalk. A sun vane in a deep niche shows when: only the noon sun gets to it.
fn warm_wall(site: &mut Site<'_>) {
    let s = stand(site.land, VANE.0, VANE.1, 0.0);
    let eye = s.to(0.0, 1.7, 0.6);
    let n = Stand::new(eye, 0.0);
    for side in [-0.9, 0.9] {
        site.solid(n, [side, 0.0, 0.0], [0.5, 2.4, 2.6], kind::STONE);
    }
    site.part(part::OWN, n, [2.3, 2.4, 2.6], look::EXTRA + 48);
    let vane = site.held(
        Held::new(Kind::Sail, eye, Vec3::new(0.9, 0.9, 0.1), 3.0)
            .yaw(0.0)
            .look(look::VANE),
    );
    site.held(
        Held::new(Kind::Fall, DRAUGHT, DRAUGHT_SIZE, 1.0)
            .travel(Vec3::Y * 5.0)
            .by(vane)
            .look(look::DRAUGHT),
    );
}

/// The Rake's ground: flat sand, and four old mooring posts to catch its arm.
fn arena(site: &mut Site<'_>) {
    let (x, z) = (262.0, 884.0);
    let mut posts = [None; 4];
    for (i, (dx, dz)) in [(6.0, 6.0), (-6.0, 6.0), (6.0, -6.0), (-6.0, -6.0)]
        .into_iter()
        .enumerate()
    {
        let s = stand(site.land, x + dx, z + dz, i as f32);
        site.part(part::OWN, s, [0.5, 3.5, 0.5], look::STUMP);
        site.solid(s, [0.0, 1.75, 0.0], [0.5, 3.5, 0.5], kind::WOOD);
        posts[i] = Some((x + dx, z + dz));
    }
    site.out.arenas[Hour::Dusk as usize] = Some(Arena {
        at: Vec3::new(x, site.land.height(x, z), z),
        yaw: 0.0,
        radius: 18.0,
        posts,
    });
}

/// Whether a mirror's beam meets the ball round p.
fn struck(glow: &Glow, p: Vec3, wide: f32) -> bool {
    let (way, off) = (glow.to - glow.from, p - glow.from);
    let t = (off.dot(way) / way.length_squared().max(1e-6)).clamp(0.0, 1.0);
    (off - way * t).length() < glow.reach + wide
}

pub fn step(valley: &Valley, deeds: &mut Deeds<'_>) {
    // Between the hamlet and the wreck.
    let middle = Vec3::new(215.0, deeds.hero.pos.y, 850.0);
    if !deeds.near(middle, 200.0) {
        return;
    }
    if !deeds.flags.get(LIGHTHOUSE) {
        let old = valley.held.iter().position(|h| h.look == look::OLD_MIRROR);
        if let Some(i) = old {
            let at = valley.held[i].at;
            let beam = deeds
                .lights
                .glows()
                .iter()
                .any(|g| g.of.is_some_and(|m| usize::from(m) != i) && struck(g, at, 0.3));
            if beam {
                deeds.flags.set(LIGHTHOUSE, true);
            }
        }
    }
    if !deeds.flags.get(SHIPSHAPE) && deeds.flags.count(PLACED, 4) == 4 {
        deeds.flags.set(SHIPSHAPE, true);
    }
    risen(valley, deeds);
}

fn risen(valley: &Valley, deeds: &mut Deeds<'_>) {
    let act = deeds.hero.act;
    if act == Act::Glide && deeds.hero.vel.y > 0.5 {
        let air = valley
            .held
            .iter()
            .enumerate()
            .find(|(_, h)| h.look == look::DRAUGHT);
        if let Some((i, air)) = air
            && deeds.held.awake[i]
            && air.holds(deeds.hero.pos + Vec3::Y)
        {
            deeds.flags.set(RISEN, true);
        }
    } else if matches!(act, Act::Ground | Act::Climb | Act::Swim) {
        let perch = wreck().to(PERCH.x, PERCH.y, PERCH.z);
        if !deeds.near(perch, 3.0) {
            deeds.flags.set(RISEN, false);
        }
    }
}
