//! Corrie Wood: old beeches, charcoal burners, and the bell of Six in the great tree, where leaves as large as tables are
//! stairs as long as they stay in the shade. Lost minutes 9 to 11.
//!
//! The sun of twenty to five stands in the west-south-west, so everything east-north-east of the giant lies in its shadow:
//! the way up, the kiln with the standing smoke, and the small tree.

use super::{
    Bell, Built, Deeds, Spot, Use, kind,
    kit::{Site, Stand, facing, part, style},
};
use crate::{
    Valley,
    flags::{BELL_WARDENS, TIMBER, WALL_TIMBER},
    foes::Arena,
    held::{Held, Kind, MAX_HELD},
    land::Land,
    light::{Hour, LAMP},
    maths::sin_cos,
};
use netplay::glam::{Quat, Vec3};

const PLACE: u8 = 3;
/// The middle of the place, as on the map.
const MIDDLE: (f32, f32) = (-560.0, -480.0);
/// Farther than this from the middle nothing happens.
const AWAKE: f32 = 120.0;

/// How `Held::look` is drawn (apps/longshadow/src/places/corrie).
pub mod look {
    pub const ROOT: u8 = 30;
    pub const LEAF: u8 = 31;
    pub const LIMB: u8 = 32;
    pub const BEECH: u8 = 33;
    pub const LOGS: u8 = 34;
    pub const SMOKE: u8 = 35;

    /// Of a `part::OWN`, the lowest four bits of its style.
    pub const BOLE: u32 = 1;
    pub const SHELF: u32 = 2;
    pub const BOUGH: u32 = 3;
    pub const CROWN: u32 = 4;
    pub const BUTTRESS: u32 = 14;
    pub const KILN: u32 = 6;
    pub const ASH_RING: u32 = 7;
    pub const STUMP: u32 = 8;
    pub const RAIL: u32 = 9;
    pub const SNAG: u32 = 10;
    pub const HOLLOW: u32 = 11;
    pub const PLATFORM: u32 = 12;
    pub const PROP: u32 = 13;
    pub const FENCE: u32 = 15;

    /// Of a `PROP`, from bit 4 up.
    pub const BUNK: u32 = 0;
    pub const MUG: u32 = 1;
    pub const TOOLS: u32 = 2;
    pub const WORN_BENCH: u32 = 3;
    pub const PLATE: u32 = 4;
}

/// The bell tree.
pub const TREE: (f32, f32) = (-590.0, -497.0);
/// The charcoal kilns: the first stands in the giant's shadow, the second in the sun.
pub const KILNS: [(f32, f32); 2] = [(-551.4, -507.4), (-543.0, -487.0)];
/// The small tree with the leaf stair, also in the shadow.
const SMALL: (f32, f32) = (-568.8, -502.7);
/// The dead beech with the minute above the kiln, sunward of the smoke.
const SNAG: (f32, f32) = (-555.2, -507.4);
/// Where the beech in mid-fall stands on the west bank of the gully.
const GULLY: (f32, f32) = (-512.0, -506.0);
const ARENA: (f32, f32) = (-562.0, -452.0);
/// z of the log slide, and x where it starts, where the load hangs and where it ends.
const SLIDE: f32 = -455.0;
const SLIDE_X: (f32, f32, f32) = (-528.0, -519.0, -503.0);

/// Inside of the hollow foot, and the trunk's radius from storey to storey, metres.
pub const ROOM: f32 = 1.75;
const FOOT: f32 = 3.5;
const SWELL: f32 = 4.9;
const BOLE: f32 = 3.0;
const UPPER: f32 = 2.4;
const TOP: f32 = 2.2;
/// Where the knothole opens, on top of the swelling.
const KNOTHOLE: f32 = 8.0;
/// The two shelves of bracket fungus: radius, and their top. Nobody climbs past their undersides.
const SHELF_A: (f32, f32) = (4.2, 16.3);
const SHELF_B: (f32, f32) = (3.8, 19.2);
/// The floor where the trunk forks, and the platform by the bell.
pub const FORK: f32 = 25.6;
/// Of the dead limb, and of the beech in mid-fall.
const LIMB: f32 = 10.0;
const BEECH: f32 = 14.0;

/// Azimuth and top of each leaf of the way up in the shade, and how far out they are. A jump rises 1.17 m: each is a
/// little less above the one before.
const LEAVES: [(f32, f32); 6] = [
    (60.0, 9.1),
    (88.0, 10.2),
    (60.0, 11.3),
    (88.0, 12.4),
    (60.0, 13.5),
    (88.0, 14.6),
];
const LEAVES_OUT: f32 = 6.2;
/// The one leaf in the sun (only in the south do the western hills let it reach the tree so low), and the bough from which a parasol shades it.
const SUNLIT: (f32, f32, f32) = (200.0, 17.3, 5.8);
const BOUGH: f32 = 213.0;
/// Metres a side of a leaf.
pub const LEAF: f32 = 2.0;
/// How far a leaf is from upright, of 65535: lying level, and turned to the light at 60 degrees.
const LEVEL: u16 = u16::MAX;
const SLOPED: u16 = 25_360;
/// A leaf turns or sinks back so much in a tick: about two seconds.
const TURNING: u16 = 330;
/// A lamp at the hinge brings the dead limb or the beech all the way down, in so much of it a tick.
const DROPS: u16 = 260;
/// How far the dead limb and the beech had fallen when the light stopped.
const LIMB_FALLEN: u16 = 23_000;
const BEECH_FALLEN: u16 = 16_400;

/// Towards a compass bearing in degrees.
fn bearing(az: f32) -> Vec3 {
    let (sin, cos) = sin_cos(az.to_radians());
    Vec3::new(sin, 0.0, -cos)
}
/// Yaw of something that looks that way.
fn looks(az: f32) -> f32 {
    -az.to_radians()
}

/// The giant's axis at `up` metres over its foot.
pub fn axis(land: &Land, up: f32) -> Vec3 {
    Vec3::new(TREE.0, land.height(TREE.0, TREE.1) + up, TREE.1)
}
/// So far out from the axis.
pub fn round(land: &Land, az: f32, out: f32, up: f32) -> Vec3 {
    axis(land, up) + bearing(az) * out
}

fn own(site: &mut Site<'_>, s: Stand, size: [f32; 3], what: u32, more: u32) {
    site.part(part::OWN, s, size, what | more << 4);
}

/// Four boards star-wise make an eight-sided drum between two heights.
fn drum(site: &mut Site<'_>, mid: Vec3, out: f32, from: f32, to: f32, boards: usize) {
    let width = out * 2.0 * 0.4142;
    for k in 0..boards {
        let s = Stand::new(mid, looks(180.0 / boards as f32 * k as f32));
        let middle = [0.0, (from + to) / 2.0, 0.0];
        site.solid(s, middle, [width, to - from, out * 2.0], kind::WOOD);
    }
}

/// A storey of the hollow foot: eight walls round the room, one of them left out. Boards as wide as the bark reach
/// past each other inside, so beside an opening they are cut back there.
fn hollow(site: &mut Site<'_>, mid: Vec3, out: f32, from: f32, to: f32, open: Option<usize>) {
    for k in 0..8 {
        if open == Some(k) {
            continue;
        }
        let s = Stand::new(mid, looks(45.0 * k as f32));
        let mut board = |inner: f32, wide: f32| {
            let thick = out - inner;
            let middle = [0.0, (from + to) / 2.0, -(inner + thick / 2.0)];
            site.solid(s, middle, [wide, to - from, thick], kind::WOOD);
        };
        let beside = open.is_some_and(|o| (k + 1) % 8 == o || (o + 1) % 8 == k);
        if beside {
            board(ROOM, ROOM * 2.0 * 0.4142);
            board(out - 0.7, out * 2.0 * 0.4142);
        } else {
            board(ROOM, out * 2.0 * 0.4142);
        }
    }
}

pub fn build(land: &Land, out: &mut Built) {
    let mut site = Site {
        land,
        place: PLACE,
        out,
    };
    giant(&mut site);
    way_up(&mut site);
    fork(&mut site);
    clearing(&mut site);
    small_tree(&mut site);
    smoke(&mut site);
    gully(&mut site);
    slide(&mut site);
    // Buried far down: what is built keeps the sown trees away, from the giant, from where the warden stands and
    // from the gully and the log slide, which the morning has to reach.
    let clear = [
        (TREE, 9.0),
        (ARENA, 14.0),
        ((-502.0, -502.0), 10.0),
        ((-508.0, -448.0), 12.0),
    ];
    for ((x, z), half) in clear {
        let s = Stand::on(land, x, z, 0.0);
        site.solid(s, [0.0, -12.0, 0.0], [half * 2.0, 0.1, half * 2.0], 0);
    }
    out.arenas[Hour::Six as usize] = Some(Arena {
        at: Stand::on(land, ARENA.0, ARENA.1, 0.0).at,
        yaw: 0.0,
        radius: 16.0,
        posts: stumps().map(Some),
    });
}

fn stumps() -> [(f32, f32); 4] {
    [(-9.0, -7.0), (8.0, -9.0), (-7.0, 9.0), (10.0, 6.0)].map(|(x, z)| (ARENA.0 + x, ARENA.1 + z))
}

/// The great beech: hollow at the foot, two shelves of fungus, a fork at 25 metres.
fn giant(site: &mut Site<'_>) {
    let land = site.land;
    let foot = axis(land, 0.0);
    // The way in faces east: in shade at twenty to five, in the light of the morning.
    hollow(site, foot, FOOT, -1.5, KNOTHOLE - 1.6, Some(2));
    let door = Stand::new(foot, looks(90.0));
    let jamb = (FOOT * 0.8284 - 1.6) / 2.0;
    for side in [-1.0f32, 1.0] {
        let x = side * (0.8 + jamb / 2.0);
        let thick = FOOT - ROOM;
        site.solid(
            door,
            [x, 2.45, -(ROOM + thick / 2.0)],
            [jamb, 7.9, thick],
            kind::WOOD,
        );
    }
    let thick = FOOT - ROOM;
    site.solid(
        door,
        [0.0, 4.4, -(ROOM + thick / 2.0)],
        [1.6, 4.0, thick],
        kind::WOOD,
    );
    hollow(site, foot, SWELL, KNOTHOLE - 1.6, KNOTHOLE, None);
    hollow(site, foot, BOLE + 0.2, KNOTHOLE, 10.4, Some(1));
    drum(site, foot, BOLE, 10.4, SHELF_A.1 - 0.6, 4);
    drum(site, foot, SHELF_A.0, SHELF_A.1 - 0.6, SHELF_A.1, 4);
    drum(site, foot, UPPER, SHELF_A.1, SHELF_B.1 - 0.5, 4);
    drum(site, foot, SHELF_B.0, SHELF_B.1 - 0.5, SHELF_B.1, 4);
    drum(site, foot, TOP, SHELF_B.1, FORK, 4);

    let s = Stand::new(foot, 0.0);
    // Storeys of bark for the picture: from, to, outer radius.
    for (from, to, r, open) in [
        (0.0, KNOTHOLE - 1.6, FOOT, 1),
        (KNOTHOLE - 1.6, KNOTHOLE, SWELL, 0),
        (KNOTHOLE, 10.4, BOLE + 0.2, 2),
        (10.4, SHELF_A.1, BOLE, 0),
        (SHELF_A.1, SHELF_B.1, UPPER, 0),
        (SHELF_B.1, FORK, TOP, 3),
    ] {
        own(
            site,
            s.then(0.0, from, 0.0, 0.0),
            [r, to - from, ROOM],
            look::BOLE,
            open,
        );
    }
    for (r, top, thick) in [(SHELF_A.0, SHELF_A.1, 0.6), (SHELF_B.0, SHELF_B.1, 0.5)] {
        own(
            site,
            s.then(0.0, top, 0.0, 0.0),
            [r, thick, UPPER],
            look::SHELF,
            0,
        );
    }
    for (k, az) in [15.0, 140.0, 190.0, 240.0, 300.0, 345.0]
        .into_iter()
        .enumerate()
    {
        let b = Stand::new(foot, looks(az));
        let long = 3.4 + 0.3 * (k % 3) as f32;
        let dip = Quat::from_rotation_x(-0.55);
        let middle = [0.0, 0.7, -(FOOT + 0.9)];
        site.tilted(b, middle, [1.0, 1.3, long], kind::WOOD, dip);
        own(
            site,
            b,
            [1.0, 3.2, FOOT + 0.9 + long / 2.0],
            look::BUTTRESS,
            k as u32,
        );
    }
    own(site, s, [19.0, 46.0, TOP], look::CROWN, 0);

    let root = round(land, 90.0, FOOT + 0.28, 1.25);
    site.held(
        Held::new(Kind::Gate, root, Vec3::new(1.9, 2.6, 0.45), 3.0)
            .yaw(looks(90.0))
            .travel(Quat::from_rotation_y(looks(90.0)) * Vec3::new(2.3, -0.9, -0.1))
            .look(look::ROOT),
    );
}

fn leaf(site: &mut Site<'_>, middle: Vec3, from: Vec3) {
    let away = (middle - from).with_y(0.0).normalize_or(Vec3::Z);
    // The stalk is at the far end: what turns up to the light shows whoever comes its underside.
    let stalk = middle + away * (LEAF / 2.0);
    let yaw = facing((stalk.x, stalk.z), (middle.x, middle.z));
    site.held(
        Held::new(Kind::Bridge, stalk, Vec3::new(LEAF, 0.14, LEAF), 3600.0)
            .yaw(yaw)
            .look(look::LEAF),
    );
}

/// The bough in the south-west, the leaves in the shade and the one in the sun.
fn way_up(site: &mut Site<'_>) {
    let land = site.land;
    let mut from = round(land, 45.0, SWELL - 0.5, KNOTHOLE);
    for (az, top) in LEAVES {
        let middle = round(land, az, LEAVES_OUT, top - 0.07);
        leaf(site, middle, from);
        from = middle;
    }
    let (az, top, out) = SUNLIT;
    let middle = round(land, az, out, top - 0.07);
    leaf(site, middle, round(land, BOUGH, out, SHELF_A.1));
    bough(
        site,
        round(land, BOUGH, UPPER - 0.2, SHELF_A.1 - 0.45),
        round(land, BOUGH, 9.8, SHELF_A.1 - 0.45),
        1.7,
        0.9,
    );
    // A second bough, above and south-east: at nine its shadow lies on the sunlit leaf.
    bough(
        site,
        round(land, 170.0, UPPER - 0.2, SHELF_B.1 + 0.5),
        round(land, 168.0, 11.0, SHELF_B.1 + 0.9),
        2.0,
        1.4,
    );
}

/// A great limb from a to b: one solid, and drawn as a round bough.
fn bough(site: &mut Site<'_>, a: Vec3, b: Vec3, wide: f32, thick: f32) {
    let way = b - a;
    let long = way.length();
    let yaw = libm::atan2f(-way.z, way.x);
    let rise = libm::asinf(way.y / long);
    let s = Stand::new((a + b) / 2.0, yaw);
    let turn = Quat::from_rotation_z(rise);
    site.tilted(s, [0.0; 3], [long, thick, wide], kind::WOOD, turn);
    let pitch = ((rise * 1000.0) as i32 + 8000) as u32;
    own(site, s, [long, thick, wide], look::BOUGH, pitch);
}

/// Where the trunk divides: the dead stem that shades the dead limb, the limb, and the bell.
fn fork(site: &mut Site<'_>) {
    let land = site.land;
    let floor = axis(land, FORK);
    let stem = Stand::new(floor + Vec3::new(-1.0, 0.0, 0.7), 0.0);
    site.solid(stem, [0.0, 4.5, 0.0], [1.4, 9.0, 1.4], kind::WOOD);
    own(site, stem, [0.75, 9.0, 0.0], look::SNAG, 0);
    drum(site, stem.at, 1.9, 2.2, 2.6, 2);
    own(
        site,
        stem.then(0.0, 2.6, 0.0, 0.0),
        [1.9, 0.4, 0.7],
        look::SHELF,
        1,
    );

    let hinge = round(land, 80.0, TOP - 0.1, FORK - 0.3);
    site.held(
        Held::new(Kind::Bridge, hinge, Vec3::new(1.5, 0.6, LIMB), 4.0)
            .yaw(looks(80.0))
            .look(look::LIMB),
    );
    let platform = Stand::new(round(land, 80.0, TOP + LIMB + 1.2, FORK), looks(80.0));
    site.solid(platform, [0.0, -0.2, 0.0], [2.6, 0.4, 2.6], kind::WOOD);
    own(site, platform, [2.6, 3.7, 2.6], look::PLATFORM, 0);
    // The great limb that carries the bell and, on two ropes, the platform.
    let end = platform.to(-1.6, 3.9, -0.2);
    bough(site, stem.at + Vec3::Y * 7.8, end, 0.8, 0.8);
    let bell = platform.to(-1.05, 1.75, -0.2);
    site.part(
        part::BELL,
        Stand::new(bell, platform.yaw),
        [0.8, 0.9, 0.8],
        0,
    );
    site.out.bells.push(Bell {
        at: bell,
        reach: 0.7,
        hour: Some(Hour::Six),
        needs: Some(BELL_WARDENS + Hour::Six as u16),
        sets: None,
    });
    own(
        site,
        platform.then(1.1, 0.0, 0.4, 0.0),
        [0.45, 0.9, 0.08],
        look::PROP,
        look::PLATE,
    );
}

/// The burners' clearing: Corvin's hut, the cordwood, the long bench and what they left of a third kiln.
fn clearing(site: &mut Site<'_>) {
    let land = site.land;
    let hut = Stand::on(
        land,
        -536.0,
        -470.0,
        facing((-536.0, -470.0), (-550.0, -469.0)),
    );
    let bits = style::THATCH | style::PLANKS | style::OPEN | style::door(5) | style::seed(31);
    site.house(hut, [5.0, 2.3, 4.0], bits);
    own(
        site,
        hut.then(1.2, 0.0, 0.85, 0.0),
        [1.9, 0.5, 0.8],
        look::PROP,
        look::BUNK,
    );
    site.table(hut.then(-1.5, 0.0, 0.9, 0.0), 0.9);
    own(
        site,
        hut.then(-1.6, 0.76, 0.85, 0.7),
        [0.12, 0.13, 0.12],
        look::PROP,
        look::MUG,
    );
    own(
        site,
        hut.then(1.9, 0.0, -2.15, 0.0),
        [1.2, 1.7, 0.3],
        look::PROP,
        look::TOOLS,
    );
    site.lamp_post(hut.then(-2.9, 0.0, -3.2, 0.0), None);
    site.out.spots.push(Spot {
        at: hut.to(-2.9, 1.0, -3.6),
        reach: 1.7,
        what: Use::Rest,
        needs: None,
    });
    let bench = Stand::on(land, -542.0, -464.0, facing((-542.0, -464.0), KILNS[1]));
    own(site, bench, [3.8, 0.46, 0.45], look::PROP, look::WORN_BENCH);
    site.solid(bench, [0.0, 0.23, 0.0], [3.8, 0.46, 0.45], kind::WOOD);
    for (x, z, yaw) in [
        (-535.0, -479.0, 0.2),
        (-534.0, -482.0, 0.35),
        (-548.0, -497.0, 1.5),
        (-532.0, -461.0, 1.2),
    ] {
        let s = Stand::on(land, x, z, yaw);
        site.plain(part::WOOD, s, [3.0, 1.4, 1.0], 0, kind::WOOD);
    }
    // The stump with the carved names, and four to get round in a fight.
    for (i, (x, z)) in stumps().into_iter().chain([(-545.0, -459.5)]).enumerate() {
        let s = Stand::on(land, x, z, i as f32 * 1.3);
        own(site, s, [0.55, 0.65, 0.0], look::STUMP, i as u32);
        site.solid(s, [0.0, 0.32, 0.0], [0.9, 0.65, 0.9], kind::WOOD);
    }
    let ring = Stand::on(land, -561.0, -479.0, 0.0);
    own(site, ring, [5.2, 0.1, 0.0], look::ASH_RING, 0);
    for (i, (x, z)) in KILNS.into_iter().enumerate() {
        let s = Stand::on(land, x, z, 0.3 + i as f32 * 2.0);
        // Turned so that one of them shows its glowing gap to the clearing.
        own(site, s, [5.0, 2.6, 0.0], look::KILN, i as u32);
        // Two tiers that she can get up.
        drum(site, s.at, 2.4, -0.5, 1.4, 2);
        drum(site, s.at, 1.4, 1.4, 2.6, 2);
        // Hurdles against the north wind.
        for (az, high) in [(322.0f32, 1.5), (355.0, 1.7)] {
            let at = s.at + bearing(az) * 3.7;
            let panel = Stand::on(site.land, at.x, at.z, looks(az));
            own(site, panel, [1.9, high, 0.14], look::FENCE, 0);
            site.solid(panel, [0.0, high / 2.0, 0.0], [1.9, high, 0.14], kind::WOOD);
        }
    }
}

/// Minute 10: five leaves round a young beech in the giant's shadow, up to the nest in its crown.
fn small_tree(site: &mut Site<'_>) {
    let s = Stand::on(site.land, SMALL.0, SMALL.1, 0.0);
    site.solid(s, [0.0, 2.7, 0.0], [1.1, 6.2, 1.1], kind::WOOD);
    own(site, s, [0.6, 12.0, 0.0], look::SNAG, 1);
    // The nest hangs out further than anybody can reach round.
    drum(site, s.at, 1.7, 5.8, 6.3, 2);
    own(
        site,
        s.then(0.0, 6.3, 0.0, 0.0),
        [1.7, 0.5, 0.6],
        look::SHELF,
        2,
    );
    let at = |i: usize| s.at + bearing(130.0 - 62.0 * i as f32) * 3.0;
    let mut from = s.at + bearing(190.0) * 3.0;
    for i in 0..5 {
        let middle = at(i) + Vec3::Y * (1.05 * (i + 1) as f32 - 0.07);
        leaf(site, middle, from);
        from = middle;
    }
    site.minute(10, s.then(-0.9, 6.3, 0.6, 0.0));
}

/// Minute 11, and the two columns of smoke: in shade they stand, in light they rise and carry her.
fn smoke(site: &mut Site<'_>) {
    let land = site.land;
    for (x, z) in KILNS {
        let middle = Vec3::new(x, land.height(x, z) + 9.3, z);
        site.held(
            Held::new(Kind::Fall, middle, Vec3::new(3.4, 12.6, 3.4), 2.0)
                .travel(Vec3::Y * 7.0)
                .look(look::SMOKE),
        );
    }
    let s = Stand::on(land, SNAG.0, SNAG.1, 0.0);
    site.solid(s, [0.0, 5.6, 0.0], [0.8, 11.6, 0.8], kind::WOOD);
    own(site, s, [0.45, 15.0, 0.0], look::SNAG, 2);
    drum(site, s.at, 1.6, 11.5, 12.0, 2);
    own(
        site,
        s.then(0.0, 12.0, 0.0, 0.0),
        [1.6, 0.5, 0.45],
        look::SHELF,
        3,
    );
    site.minute(11, s.then(-0.9, 12.0, 0.0, 0.0));
}

/// Minute 9: a torn-up beech over the gully, and the hollow trunk that it can reach.
fn gully(site: &mut Site<'_>) {
    let land = site.land;
    let (x, z) = GULLY;
    let top = land.height(x - 12.0, z) + 0.3;
    let stump = Stand::new(Vec3::new(x - 0.8, top, z), 0.0);
    let deep = top - land.height(x, z) + 1.0;
    site.solid(stump, [0.0, -deep / 2.0, 0.0], [2.2, deep, 2.2], kind::WOOD);
    own(site, stump, [1.2, deep, 0.0], look::STUMP, 8);
    site.held(
        Held::new(
            Kind::Bridge,
            Vec3::new(x + 0.2, top - 0.5, z),
            Vec3::new(1.5, 1.0, BEECH),
            5.0,
        )
        .yaw(looks(90.0))
        .look(look::BEECH),
    );
    // Its neighbour, broken off high up: it stands between the leaning trunk and the sun.
    let neighbour = Stand::on(land, x - 2.2, z + 1.8, 0.0);
    let high = top + 10.5 - neighbour.at.y;
    let middle = [0.0, high / 2.0, 0.0];
    site.solid(neighbour, middle, [1.6, high, 1.6], kind::WOOD);
    own(site, neighbour, [0.85, high, 0.0], look::SNAG, 0);

    // The hollow: the floor hangs out over its pillar, walls on three sides and the rest of the trunk above.
    let floor = Stand::new(Vec3::new(x + 0.2 + BEECH + 1.5, top, z), 0.0);
    let deep = top - land.height(floor.at.x, z) + 1.0;
    site.solid(floor, [0.0, -deep / 2.0, 0.0], [1.0, deep, 1.0], kind::WOOD);
    site.solid(floor, [0.0, -0.25, 0.0], [3.2, 0.5, 3.2], kind::WOOD);
    for (mx, mz, w, d) in [
        (1.35, 0.0, 0.5, 3.2),
        (0.0, -1.35, 3.2, 0.5),
        (0.0, 1.35, 3.2, 0.5),
    ] {
        site.solid(floor, [mx, 1.3, mz], [w, 2.6, d], kind::WOOD);
    }
    site.solid(floor, [0.0, 2.85, 0.0], [3.2, 0.5, 3.2], kind::WOOD);
    own(site, floor, [3.2, deep, 0.0], look::HOLLOW, 0);
    site.minute(9, floor.then(0.5, 0.0, 0.0, 0.0));
}

/// The burners' log slide, and the load that would give the wall of Sallow its timber.
fn slide(site: &mut Site<'_>) {
    let land = site.land;
    let (from, hangs, to) = SLIDE_X;
    let rail = |x: f32, side: f32| Vec3::new(x, land.height(x, SLIDE) + 0.15, SLIDE + side);
    for side in [-1.1, 1.1] {
        for (a, b) in [(from, -510.0), (-510.0, to)] {
            let (a, b) = (rail(a, side), rail(b, side));
            let way = b - a;
            let s = Stand::new((a + b) / 2.0, libm::atan2f(-way.z, way.x));
            let rise = libm::asinf(way.y / way.length());
            let size = [way.length() + 0.3, 0.35, 0.35];
            let turn = Quat::from_rotation_z(rise);
            site.tilted(s, [0.0; 3], size, kind::WOOD, turn);
            let pitch = ((rise * 1000.0) as i32 + 8000) as u32;
            own(site, s, size, look::RAIL, pitch);
        }
    }
    let at = Vec3::new(hangs, land.height(hangs, SLIDE) + 1.0, SLIDE);
    let end = Vec3::new(to, land.height(to, SLIDE) + 0.95, SLIDE);
    site.held(
        Held::new(Kind::Gate, at, Vec3::new(3.4, 1.3, 2.4), 4.0)
            .travel(end - at)
            .needs(TIMBER)
            .sets(WALL_TIMBER)
            .look(look::LOGS),
    );
    // The stack that waits above the cutting, on the side of the sun.
    let top = land.height(-528.0, SLIDE) + 3.6;
    let low = land.height(-521.0, SLIDE + 3.0) - 0.4;
    let s = Stand::new(Vec3::new(-530.5, low, SLIDE + 3.0), 0.0);
    site.plain(part::WOOD, s, [7.0, top - low, 1.1], 0, kind::WOOD);
}

/// A leaf lies level as it was caught. The sun or a lamp turns it, and out of the light it sinks back.
fn leaves(valley: &Valley, deeds: &mut Deeds<'_>) {
    for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
        if thing.look != look::LEAF {
            continue;
        }
        let now = deeds.held.progress[i];
        // Only near her can lamp or parasol change anything.
        if now != 0 && thing.at.distance_squared(deeds.hero.pos) > 40.0 * 40.0 {
            continue;
        }
        let level = thing.at + Quat::from_rotation_y(thing.yaw) * Vec3::NEG_Z * (LEAF / 2.0);
        let lit = deeds
            .light
            .lit_thing(valley, level, deeds.lights, i as u16, LEAF / 2.0);
        let aim = if lit { SLOPED } else { LEVEL };
        deeds.held.progress[i] = if now == 0 {
            aim
        } else if now < aim {
            now.saturating_add(TURNING).min(aim)
        } else {
            now.saturating_sub(TURNING).max(aim)
        };
    }
}

pub fn step(valley: &Valley, deeds: &mut Deeds<'_>) {
    let middle = Vec3::new(MIDDLE.0, deeds.hero.pos.y, MIDDLE.1);
    if !deeds.near(middle, AWAKE) {
        return;
    }
    leaves(valley, deeds);
    // Caught in mid-fall, both of them.
    for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
        let fallen = match thing.look {
            look::LIMB => LIMB_FALLEN,
            look::BEECH => BEECH_FALLEN,
            _ => continue,
        };
        let mut now = deeds.held.progress[i].max(fallen);
        // Their far ends fall out of the lamp's reach: what it does at the hinge is enough.
        let foot = |lamp: Vec3| lamp.distance_squared(thing.at) < LAMP * LAMP;
        if !deeds.held.awake[i] && deeds.hero.lamp().is_some_and(foot) {
            now = now.saturating_add(DROPS);
        }
        deeds.held.progress[i] = now;
    }
}
