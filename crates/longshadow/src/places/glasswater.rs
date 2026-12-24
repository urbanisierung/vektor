//! The Glasswater: a lake that has sunk. Stilt houses on dry sand, a ferry forty metres from the water, and out in the
//! lake the drowned church, whose belfry holds the bell of Nine. Held water is stone here and lit water runs: that is the
//! bell's puzzle. Lost minutes 6 to 8.
//!
//! Masonry, decks and posts are parts of their own, so that the page draws each box where the simulation has it.

use super::{
    Bell, Built, Deeds, PlaceLamp, Spot, Use, Zone, kind,
    kit::{Site, Stand, part, style},
};
use crate::{
    Valley,
    flags::{BELL_WARDENS, MINUTES},
    foes::Arena,
    held::{Held, Kind},
    land::Land,
    light::Hour,
};
use core::f32::consts::{FRAC_PI_2, PI};
use netplay::glam::Vec3;

const PLACE: u8 = 2;

/// The culvert's stream has run once: the ferry is loose.
pub const FLOATED: u16 = 162;
/// The hung stone has struck the drowned bell.
pub const TOLLED: u16 = 163;

/// `GLASSWATER` in apps/longshadow/src/places/glasswater: how `Held::look` and `part::OWN` are drawn.
pub mod look {
    pub const SPLASH: u8 = 20;
    pub const FERRY: u8 = 21;
    pub const SHEET: u8 = 22;
    pub const COLUMN: u8 = 23;
    pub const SPOUT: u8 = 24;
    pub const WHEEL: u8 = 25;
    pub const LIFT: u8 = 26;
    pub const STONE: u8 = 27;
    pub const STREAM: u8 = 28;

    pub const MASONRY: u32 = 1;
    /// Of `MASONRY`, times 16, what the stones are built into: a plain wall, the churchyard, the tower, a pier, a
    /// pointed arch, a parapet, the tower's dressing, half an arch, a window with tracery, the corbelled course.
    pub const WALL: u32 = 0;
    pub const TERRACE: u32 = 1;
    pub const TOWER: u32 = 2;
    pub const PIER: u32 = 3;
    pub const ARCH: u32 = 4;
    pub const PARAPET: u32 = 5;
    pub const DRESS: u32 = 6;
    pub const HALF: u32 = 7;
    pub const WINDOW: u32 = 8;
    pub const COURSE: u32 = 9;
    pub const STAIR: u32 = 10;
    pub const ROOF: u32 = 2;
    pub const STILT: u32 = 3;
    pub const GEAR: u32 = 4;
    /// Not 5: Haverley's cat, which its test counts in the whole valley.
    pub const REEDS: u32 = 0;
    pub const WEIR: u32 = 6;
    pub const SUNK: u32 = 7;
    pub const SLAB: u32 = 8;
    pub const HAND: u32 = 9;
    pub const PLATE: u32 = 10;
    pub const ROLLERS: u32 = 11;
    pub const BED: u32 = 12;
    pub const CAP: u32 = 13;
    pub const ARM: u32 = 14;
    pub const HEADSTOCK: u32 = 15;

    /// Of `GEAR`, times 16: a net on its frame, a bundle of reed, an eel basket.
    pub const NET: u32 = 0;
    pub const BUNDLE: u32 = 1;
    pub const EELS: u32 = 2;
}

/// The lake's surface (`map::LAKE_LEVEL`).
const LAKE: f32 = 28.0;
/// Of the village's floors and decks.
const FLOOR: f32 = 33.0;
/// Top of the jetty, and the line it follows westward.
const JETTY: (f32, f32) = (28.9, 132.0);
/// The ferry on its rollers and where it comes to rest, x of its middle; its lane between the houses is at z.
const FERRY_FROM: f32 = -400.0;
const FERRY_TO: f32 = -449.0;
const LANE: f32 = 152.0;
/// Its deck, when it floats.
const FERRY_DECK: f32 = 28.3;

/// The churchyard: a stone terrace that just clears the water.
const YARD: (f32, f32, f32, f32) = (-519.0, -493.0, 114.0, 142.0);
pub const YARD_TOP: f32 = 28.6;
/// The belfry's middle; 8 m square, walls 0.8 m.
pub const TOWER: (f32, f32) = (-526.0, 128.0);
/// Tops of its first floor and of the bell floor.
pub const LOFT: f32 = 33.2;
pub const BELFRY: f32 = 39.6;
/// The hung stone and the drowned bell under it, x and z.
const HUNG: (f32, f32) = (-520.4, 123.3);
/// Five splashes where fish jumped, x, and the z of each; the mooring post beyond.
const SPLASH_X: f32 = -471.0;
const SPLASHES: [f32; 5] = [129.6, 127.2, 124.8, 122.4, 120.0];
const MOORING: f32 = 117.2;
/// The eel weir west of them.
const WEIR_X: f32 = -476.5;
/// The reed-cutter's hide over the water, beyond the ferry's bow.
const HIDE: (f32, f32) = (-455.0, LANE);

pub fn build(land: &Land, out: &mut Built) {
    let mut site = Site {
        land,
        place: PLACE,
        out,
    };
    village(&mut site);
    jetty(&mut site);
    ferry(&mut site);
    fish(&mut site);
    church(&mut site);
    belfry(&mut site);
    drowned_bell(&mut site);
    reeds(&mut site);
    site.out.arenas[Hour::Nine as usize] = Some(Arena {
        // Out of the belfry's shade at the hour that everybody starts with.
        at: Vec3::new(-503.0, YARD_TOP, 131.5),
        yaw: -FRAC_PI_2,
        radius: 10.0,
        posts: [None; 4],
    });
}

/// One of my own parts with a box round it, standing on `(x, y, z)`.
fn own(site: &mut Site<'_>, what: u32, at: [f32; 3], yaw: f32, size: [f32; 3], made: u8) {
    let s = Stand::new(at.into(), yaw);
    site.plain(part::OWN, s, size, what, made);
}
/// Only the picture.
fn shown(site: &mut Site<'_>, what: u32, at: [f32; 3], yaw: f32, size: [f32; 3]) {
    site.part(part::OWN, Stand::new(at.into(), yaw), size, what);
}
/// Masonry from corner to corner: x, y and z from and to.
fn mass(site: &mut Site<'_>, what: u32, x: (f32, f32), y: (f32, f32), z: (f32, f32)) {
    let at = [(x.0 + x.1) / 2.0, y.0, (z.0 + z.1) / 2.0];
    let size = [x.1 - x.0, y.1 - y.0, z.1 - z.0];
    own(site, look::MASONRY | what << 4, at, 0.0, size, kind::STONE);
}
/// Stone that the picture of something else already shows.
fn unseen(site: &mut Site<'_>, x: (f32, f32), y: (f32, f32), z: (f32, f32)) {
    let at = Vec3::new((x.0 + x.1) / 2.0, y.0, (z.0 + z.1) / 2.0);
    let (w, h, d) = (x.1 - x.0, y.1 - y.0, z.1 - z.0);
    site.solid(
        Stand::new(at, 0.0),
        [0.0, h / 2.0, 0.0],
        [w, h, d],
        kind::STONE,
    );
}

/// A stilt under `top`, from the ground or the lake bed.
fn stilt(site: &mut Site<'_>, x: f32, z: f32, top: f32) {
    let foot = site.land.height(x, z) - 0.3;
    let size = [0.26, top - foot, 0.26];
    shown(site, look::STILT, [x, foot, z], 0.0, size);
}

/// Planks with their top at `y`, on stilts that are as long as the ground asks.
fn planks(site: &mut Site<'_>, x: (f32, f32), y: f32, z: (f32, f32)) {
    let (mx, mz) = ((x.0 + x.1) / 2.0, (z.0 + z.1) / 2.0);
    let (w, d) = (x.1 - x.0, z.1 - z.0);
    // The page's deck stands on posts of its own only down to its beams.
    site.deck(Stand::new(Vec3::new(mx, y, mz), 0.0), [w, 0.45, d]);
    let along = w.max(d);
    let n = libm::ceilf(along / 4.0).max(1.0) as usize;
    for i in 0..=n {
        let t = 0.2 + (along - 0.4) * i as f32 / n as f32;
        for side in [-1.0, 1.0] {
            let (px, pz) = if w > d {
                (x.0 + t, mz + side * (d / 2.0 - 0.15))
            } else {
                (mx + side * (w / 2.0 - 0.15), z.0 + t)
            };
            stilt(site, px, pz, y - 0.2);
        }
    }
}

fn village(site: &mut Site<'_>) {
    let land = site.land;
    let west = FRAC_PI_2;
    let houses = [
        (-420.0, 140.0),
        (-420.0, 124.0),
        (-419.0, 164.0),
        (-419.0, 175.0),
    ];
    for (i, (x, z)) in houses.into_iter().enumerate() {
        let mut bits = style::PLANKS | style::THATCH | style::seed(i as u32 * 13 + 3);
        bits |= style::color(i as u32 + 2) | style::door(if i % 2 == 0 { 5 } else { 10 });
        bits |= if i == 0 {
            // The reed-cutter's stands open.
            style::OPEN | style::CHIMNEY_LEFT
        } else {
            style::CHIMNEY_RIGHT
        };
        site.house(
            Stand::new(Vec3::new(x, FLOOR, z), west),
            [6.0, 2.4, 5.0],
            bits,
        );
        for (dx, dz) in [(-2.3, -2.8), (-2.3, 2.8), (2.3, -2.8), (2.3, 2.8)] {
            stilt(site, x + dx, z + dz, FLOOR - 0.9);
        }
    }
    reed_cutter(site);
    // A walk before the doors of the northern two, and one before the southern; the ferry's lane lies between.
    planks(site, (-424.4, -422.5), FLOOR, (121.0, 143.0));
    planks(site, (-423.4, -421.5), FLOOR, (161.0, 178.0));
    for (x, z) in [(-424.4, 134.0), (-423.4, 169.0)] {
        let foot = Stand::on(land, x - 4.0, z, -FRAC_PI_2);
        site.steps(foot, [1.4, FLOOR - foot.at.y, 4.0], kind::WOOD);
    }

    // Nets on their frames, bundles of reed and eel baskets: what they lived by.
    for (x, z, yaw) in [
        (-429.0, 122.5, 0.4),
        (-428.5, 163.0, -0.2),
        (-413.0, 156.5, 1.3),
    ] {
        let at = [x, land.height(x, z), z];
        let what = look::GEAR | look::NET << 4;
        shown(site, what, at, yaw, [3.4, 2.0, 0.6]);
    }
    for (x, z, yaw) in [
        (-428.0, 127.0, 0.3),
        (-427.0, 128.4, 1.9),
        (-413.0, 134.0, 0.8),
        (-412.0, 171.0, 2.4),
    ] {
        let at = [x, land.height(x, z), z];
        let what = look::GEAR | look::BUNDLE << 4;
        own(site, what, at, yaw, [1.6, 0.7, 0.8], kind::THATCH);
    }
    for (x, z, yaw) in [
        (-429.5, 130.0, 0.2),
        (-428.8, 138.5, 1.1),
        (-413.5, 160.0, 2.0),
    ] {
        let at = [x, land.height(x, z), z];
        let what = look::GEAR | look::EELS << 4;
        shown(site, what, at, yaw, [1.3, 0.45, 0.45]);
    }
    for (x, z) in [(-413.0, 146.0), (-413.4, 147.0), (-427.5, 175.0)] {
        site.barrel(Stand::on(land, x, z, x));
    }
    // Where she rests, between Jory's boat and the steps.
    let lamp = Stand::on(land, -408.0, 146.0, PI);
    site.lamp_post(lamp, None);
    site.out.spots.push(Spot {
        at: lamp.to(0.0, 1.0, -0.2),
        reach: 1.6,
        what: Use::Rest,
        needs: None,
    });
}

/// Bed, table and the autumn's reed, never tied into mats.
fn reed_cutter(site: &mut Site<'_>) {
    let bed = [-418.6, FLOOR, 141.8];
    own(site, look::BED, bed, 0.0, [1.9, 0.45, 0.9], kind::WOOD);
    site.table(Stand::new(Vec3::new(-419.0, FLOOR, 138.6), FRAC_PI_2), 1.4);
    let stool = Stand::new(Vec3::new(-420.0, FLOOR, 138.4), 0.0);
    site.plain(part::STOOL, stool, [0.36, 0.45, 0.36], 0, kind::WOOD);
    for (z, yaw) in [(137.8, 0.2), (137.9, 0.7)] {
        let at = [-418.3, FLOOR, z + yaw];
        shown(
            site,
            look::GEAR | look::BUNDLE << 4,
            at,
            FRAC_PI_2 + yaw,
            [1.3, 0.55, 0.6],
        );
    }
}

/// From the dry shore out into what is left of the lake. The last planks are gone.
fn jetty(site: &mut Site<'_>) {
    let (y, z) = JETTY;
    for x in [
        (-448.0, -432.0),
        (-458.0, -448.0),
        (-464.6, -459.3),
        (-470.0, -465.8),
    ] {
        planks(site, x, y, (z - 0.9, z + 0.9));
    }
    for x in [-440.0, -456.0] {
        let at = [x, y, z + 0.6];
        shown(site, look::GEAR | look::EELS << 4, at, x, [1.3, 0.45, 0.45]);
    }
}

/// Minute 7: the ferry lies on rollers, forty metres from the water. A stream that once ran under it is held in the
/// shade of its culvert wall; woken, it floats her off, and from her deck the hide in the reeds is in reach.
fn ferry(site: &mut Site<'_>) {
    let land = site.land;
    let ground = land.height(FERRY_FROM, LANE);
    let from = Vec3::new(FERRY_FROM, ground + 0.75, LANE);
    let to = Vec3::new(FERRY_TO, FERRY_DECK - 0.4, LANE);
    shown(
        site,
        look::ROLLERS,
        [FERRY_FROM, ground, LANE],
        0.0,
        [6.0, 0.35, 2.6],
    );

    // The stream comes down from the east; its culvert's wall keeps the afternoon off it.
    let bed = land.height(-394.2, LANE);
    let stream = site.held(
        Held::new(
            Kind::Fall,
            Vec3::new(-394.2, bed + 0.25, LANE),
            Vec3::new(2.4, 0.5, 1.2),
            1.0,
        )
        .travel(Vec3::X * -1.0)
        .sets(FLOATED)
        .look(look::STREAM),
    );
    debug_assert!(usize::from(stream) < crate::held::MAX_HELD);
    mass(
        site,
        look::WALL,
        (-395.9, -395.5),
        (bed - 0.5, bed + 1.6),
        (LANE - 1.6, LANE + 1.6),
    );
    for side in [-1.0, 1.0] {
        let z = LANE + side * 1.0;
        mass(
            site,
            look::WALL,
            (-395.5, -392.2),
            (bed - 0.5, bed + 0.35),
            (z - 0.2, z + 0.2),
        );
    }

    site.held(
        Held::new(Kind::Gate, from, Vec3::new(6.0, 0.8, 2.3), 5.5)
            .travel(to - from)
            .needs(FLOATED)
            .always()
            .look(look::FERRY),
    );

    // The hide: a floor on one pole, wider than anyone can climb round from below.
    let (x, z) = HIDE;
    let top = LAKE + 2.2;
    let foot = land.height(x, z) - 0.3;
    own(
        site,
        look::STILT,
        [x, foot, z],
        0.0,
        [0.36, top - 0.4 - foot, 0.36],
        kind::WOOD,
    );
    own(
        site,
        look::CAP,
        [x, top - 0.4, z],
        0.0,
        [3.0, 0.4, 3.0],
        kind::WOOD,
    );
    site.minute(7, Stand::new(Vec3::new(x - 0.4, top, z), 0.3));

    // The fare board and what the ferryman sleeps by.
    let sign = Stand::on(land, -403.0, 148.8, 0.3);
    site.part(part::SIGN, sign, [0.9, 2.0, 0.1], 0);
    site.barrel(Stand::on(land, -396.5, 149.2, 0.0));
}

/// Minute 6: where five fish jumped their splashes hang in the shade of the eel weir, stepping stones to a mooring post.
fn fish(site: &mut Site<'_>) {
    for z in SPLASHES {
        site.held(
            Held::new(
                Kind::Fall,
                Vec3::new(SPLASH_X, LAKE + 0.1, z),
                Vec3::new(1.1, 0.5, 1.1),
                1.0,
            )
            .look(look::SPLASH),
        );
    }
    let top = LAKE + 1.4;
    let foot = site.land.height(SPLASH_X, MOORING) - 0.3;
    let at = [SPLASH_X, foot, MOORING];
    own(
        site,
        look::STILT,
        at,
        0.0,
        [0.36, top - 0.35 - foot, 0.36],
        kind::WOOD,
    );
    let cap = [SPLASH_X, top - 0.35, MOORING];
    own(site, look::CAP, cap, 0.0, [3.0, 0.35, 3.0], kind::WOOD);
    site.minute(6, Stand::new(Vec3::new(SPLASH_X, top, MOORING), 0.0));

    // The weir: wattle on stakes, with a thatched coping that nobody gets over from the water.
    for (from, to) in [(114.0, 120.0), (120.0, 126.0), (126.0, 132.6)] {
        let (mid, long) = ((from + to) / 2.0, to - from);
        let foot = site.land.height(WEIR_X, mid) - 0.5;
        let at = [WEIR_X, foot, mid];
        let high = LAKE + 2.7 - foot;
        own(
            site,
            look::WEIR,
            at,
            FRAC_PI_2,
            [long, high, 0.16],
            kind::WOOD,
        );
        let coping = Stand::new(Vec3::new(WEIR_X, LAKE + 2.7, mid), 0.0);
        site.solid(coping, [0.0, 0.2, 0.0], [2.2, 0.4, long], kind::THATCH);
    }
}

/// The drowned church: what is left of the nave stands round the warden's ground.
fn church(site: &mut Site<'_>) {
    let land = site.land;
    let (west, east, north, south) = YARD;
    let bed = land.height(-505.0, TOWER.1) - 1.0;
    let under = (bed, YARD_TOP);
    // The south-east corner has slumped into the lake.
    mass(site, look::TERRACE, (west, east), under, (north, 137.0));
    mass(site, look::TERRACE, (west, -497.5), under, (137.0, south));
    mass(
        site,
        look::TERRACE,
        (-497.5, east),
        (bed, LAKE - 0.35),
        (137.0, south),
    );
    let top = YARD_TOP;
    // The water steps on the south side, down into the lake.
    for i in 0..5 {
        let from = south + 0.55 * i as f32;
        let high = top - 0.3 * (i + 1) as f32;
        mass(
            site,
            look::STAIR,
            (-515.0, -511.6),
            (high - 1.2, high),
            (from, from + 0.55),
        );
    }

    // A broken parapet, with room to climb out of the water on every side.
    for (x, z, high) in [
        ((-519.0, -507.0), (114.0, 114.5), 0.8),
        ((-499.0, -493.0), (114.0, 114.5), 0.8),
        ((-509.0, -501.0), (141.5, 142.0), 0.8),
        ((-519.0, -518.5), (114.5, 119.0), 0.8),
        ((-519.0, -518.5), (132.0, 141.5), 0.7),
        ((-493.5, -493.0), (114.5, 122.0), 0.7),
    ] {
        mass(site, look::PARAPET, x, (top, top + high), z);
    }

    // The nave's two walls: piers, the pointed arches that have held, and one window.
    for (z, heights, arches) in [
        (119.0, [5.0, 5.0, 4.2, 2.1, 1.2], [look::ARCH, 0, 0, 0]),
        (
            137.0,
            [5.0, 5.0, 5.0, 5.0, 2.6],
            [look::WINDOW, look::ARCH, look::ARCH, 0],
        ),
    ] {
        for (i, high) in heights.into_iter().enumerate() {
            let x = -515.0 + 4.6 * i as f32;
            mass(
                site,
                look::PIER,
                (x - 0.55, x + 0.55),
                (top, top + high),
                (z - 0.45, z + 0.45),
            );
            let Some(&what) = arches.get(i) else { continue };
            if what == 0 {
                continue;
            }
            let y = top + high.min(heights[i + 1]);
            let span = (x + 0.55, x + 4.05);
            mass(site, what, span, (y - 0.4, y), (z - 0.4, z + 0.4));
            if what == look::WINDOW {
                unseen(site, span, (top, top + 1.2), (z - 0.3, z + 0.3));
            }
        }
    }
    // What is left of the west front and of the chancel's arch.
    for z in [120.0, 136.0] {
        mass(
            site,
            look::WALL,
            (-517.2, -516.2),
            (top, top + 2.4),
            (z - 1.2, z + 1.2),
        );
    }
    for (z, high) in [(121.4, 6.4), (134.6, 5.2)] {
        mass(
            site,
            look::PIER,
            (-496.6, -495.4),
            (top, top + high),
            (z - 0.7, z + 0.7),
        );
    }
    let springs = [-496.0, top + 2.6, 122.1];
    shown(
        site,
        look::MASONRY | look::HALF << 4,
        springs,
        0.0,
        [1.0, 3.0, 1.6],
    );
    unseen(
        site,
        (-496.5, -495.5),
        (top + 4.6, top + 5.4),
        (122.1, 123.6),
    );
    // Reed and weed against the stones.
    for (i, (x, z)) in [
        (-520.2, 137.0),
        (-517.0, 143.1),
        (-507.5, 143.0),
        (-497.0, 140.2),
        (-491.9, 119.5),
        (-503.0, 112.8),
        (-531.2, 131.0),
    ]
    .into_iter()
    .enumerate()
    {
        let at = [x, LAKE - 0.6, z];
        shown(site, look::REEDS, at, i as f32 * 1.3, [2.2, 1.5, 1.0]);
    }

    // Two piers that fell, in their drums.
    for (x, z, yaw) in [(-510.0, 139.6, 0.12), (-500.5, 116.6, -0.2)] {
        let s = Stand::new(Vec3::new(x, top, z), yaw);
        site.plain(
            part::OWN,
            s,
            [4.6, 0.95, 0.95],
            look::SLAB | 1 << 4,
            kind::STONE,
        );
    }
    // Grave slabs that lean where the ground under them gave way.
    for (i, (x, z)) in [
        (-514.0, 116.4),
        (-511.6, 116.2),
        (-507.0, 116.8),
        (-503.5, 139.8),
        (-499.0, 139.4),
        (-494.8, 126.0),
        (-494.6, 131.0),
        (-515.6, 139.0),
    ]
    .into_iter()
    .enumerate()
    {
        let i = i as f32;
        let yaw = (i * 1.7) % 0.7 - 0.3;
        shown(
            site,
            look::SLAB | (i as u32 % 4) << 6,
            [x, top, z],
            yaw,
            [0.75, 1.05, 0.16],
        );
    }

    // Roofs of the lich house and the sexton's, just showing: the dry way out from the jetty.
    for (x, z) in [
        (-474.0, 134.4),
        (-479.5, 134.0),
        (-485.0, 133.0),
        (-490.2, 131.6),
    ] {
        let foot = land.height(x, z);
        shown(site, look::SUNK, [x, LAKE + 0.4, z], 0.0, [3.6, 1.4, 2.6]);
        let s = Stand::new(Vec3::new(x, foot, z), 0.0);
        let high = LAKE + 0.45 - foot;
        site.solid(s, [0.0, high / 2.0, 0.0], [3.6, high, 2.6], kind::STONE);
    }
}

/// The belfry and the bell's puzzle. From the churchyard: a door of held water; no stair, but a column of held water;
/// a spout over a little wheel that drives the lift; and the bell.
fn belfry(site: &mut Site<'_>) {
    let land = site.land;
    let (cx, cz) = TOWER;
    let ground = YARD_TOP;
    let x = |a: f32, b: f32| (cx + a, cx + b);
    let z = |a: f32, b: f32| (cz + a, cz + b);
    let bed = land.height(cx, cz) - 1.0;
    mass(site, look::TOWER, x(-4.0, 4.0), (bed, ground), z(-4.0, 4.0));
    // The sill that leads over from the churchyard.
    mass(
        site,
        look::TERRACE,
        x(4.0, 7.0),
        (bed, ground),
        z(-1.1, 1.1),
    );

    let high = (ground, BELFRY);
    let t = look::TOWER;
    mass(site, t, x(-4.0, 4.0), high, z(-4.0, -3.2));
    mass(site, t, x(-4.0, 4.0), high, z(3.2, 4.0));
    // East: the door.
    mass(site, t, x(3.2, 4.0), high, z(-3.2, -0.85));
    mass(site, t, x(3.2, 4.0), high, z(0.85, 3.2));
    mass(site, t, x(3.2, 4.0), (31.2, BELFRY), z(-0.85, 0.85));
    // West: one slit beside the spout, too narrow to pass.
    mass(site, t, x(-4.0, -3.2), high, z(-3.2, -3.0));
    mass(site, t, x(-4.0, -3.2), high, z(-2.5, 3.2));
    mass(site, t, x(-4.0, -3.2), (ground, 36.45), z(-3.0, -2.5));
    mass(site, t, x(-4.0, -3.2), (37.3, BELFRY), z(-3.0, -2.5));
    // Buttresses at the corners, two to each, that step back as they rise.
    for side in [-1.0, 1.0] {
        for end in [-1.0, 1.0] {
            for (top, out) in [(33.0, 0.6), (35.6, 0.35)] {
                let across = (end * 3.55 - 0.45, end * 3.55 + 0.45);
                let proud = (side * (4.0 + out / 2.0), out / 2.0);
                let deep = (proud.0 - proud.1, proud.0 + proud.1);
                // On the door's side only as high as a shoulder: the noon sun has to reach the water.
                let face = if side > 0.0 { 31.0 } else { top };
                unseen(
                    site,
                    x(deep.0, deep.1),
                    (ground, face),
                    z(across.0, across.1),
                );
                unseen(
                    site,
                    x(across.0, across.1),
                    (ground, top),
                    z(deep.0, deep.1),
                );
            }
        }
    }
    let dress = [cx, ground, cz];
    shown(
        site,
        look::MASONRY | look::DRESS << 4,
        dress,
        0.0,
        [8.0, 15.0, 8.0],
    );
    // The first floor, open where the column rises and where the stair was.
    let loft = (LOFT - 0.4, LOFT);
    floor(site, loft, (-0.5, 1.75), (-1.1, 1.1));
    // The bell floor, open where the lift comes up; too far from any wall to climb to.
    let belfry = (BELFRY - 0.4, BELFRY);
    floor(site, belfry, (-2.0, -0.3), (-2.0, -0.3));
    // The string course: nobody climbs past it from outside.
    let course = (37.4, 38.0);
    let c = look::COURSE;
    mass(site, c, x(-5.4, 5.4), course, z(-5.4, -4.0));
    mass(site, c, x(-5.4, 5.4), course, z(4.0, 5.4));
    mass(site, c, x(4.0, 5.4), course, z(-4.0, 4.0));
    mass(site, c, x(-5.4, -4.0), course, z(-4.0, 4.0));
    // Four piers, a low sill on three sides, and the slate spire, which has settled a little.
    for (px, pz) in [(-3.4, -3.4), (-3.4, 3.4), (3.4, -3.4), (3.4, 3.4)] {
        mass(
            site,
            look::TOWER,
            x(px - 0.6, px + 0.6),
            (BELFRY, 43.6),
            z(pz - 0.6, pz + 0.6),
        );
    }
    let sill = (BELFRY, BELFRY + 0.5);
    mass(site, look::WALL, x(-4.0, -3.6), sill, z(-2.8, 2.8));
    mass(site, look::WALL, x(-2.8, 2.8), sill, z(-4.0, -3.6));
    mass(site, look::WALL, x(-2.8, 2.8), sill, z(3.6, 4.0));
    // Shafts and what is left of the louvres: nobody, and no camera, gets through. The eastern window has lost both.
    let boards = (BELFRY, 42.0);
    unseen(site, x(-3.95, -3.65), boards, z(-2.8, 2.8));
    unseen(site, x(-2.8, 2.8), boards, z(-3.95, -3.65));
    unseen(site, x(-2.8, 2.8), boards, z(3.65, 3.95));
    shown(site, look::ROOF, [cx, 43.6, cz], 0.0, [8.8, 5.4, 8.8]);
    let spire = Stand::new(Vec3::new(cx, 43.6, cz), 0.0);
    for (i, side) in [8.6, 5.8, 3.0].into_iter().enumerate() {
        let y = 0.7 + 1.4 * i as f32;
        site.solid(spire, [0.0, y, 0.0], [side, 1.4, side], kind::STONE);
    }

    // The bell on its beam, and the keepers' plate on a pier.
    let hangs = Vec3::new(cx, 40.6, cz);
    site.part(part::BELL, Stand::new(hangs, 0.0), [1.0, 1.0, 1.0], 0);
    shown(site, look::HEADSTOCK, [cx, 41.62, cz], 0.0, [6.8, 0.3, 0.3]);
    shown(
        site,
        look::PLATE,
        [cx + 3.4, BELFRY + 1.3, cz - 2.79],
        PI,
        [0.6, 0.4, 0.04],
    );
    site.out.bells.push(Bell {
        at: hangs + Vec3::Y * 0.4,
        reach: 0.6,
        hour: Some(Hour::Nine),
        needs: Some(BELL_WARDENS + Hour::Nine as u16),
        sets: None,
    });
    site.out.lamps.push(PlaceLamp {
        at: Vec3::new(cx + 3.4, BELFRY + 2.0, cz + 2.7),
        needs: Some(crate::flags::BELLS + Hour::Nine as u16),
    });

    // Step 1: the door.
    water(
        site,
        look::SHEET,
        [cx + 4.2, ground + 1.3, cz],
        [0.4, 2.6, 1.8],
        1.2,
    );
    // Step 2: the column.
    let tall = LOFT - ground;
    water(
        site,
        look::COLUMN,
        [cx + 1.25, ground + tall / 2.0, cz],
        [1.0, tall, 1.0],
        1.2,
    );
    // Step 3: the spout, the wheel under it and the lift that the wheel winds.
    let spout = water(
        site,
        look::SPOUT,
        [cx + 0.7, 36.5, cz - 2.4],
        [0.6, 2.6, 0.6],
        1.5,
    );
    let hub = Vec3::new(cx + 0.7, 34.3, cz - 2.65);
    let wheel = site.held(
        Held::new(Kind::Wheel, hub, Vec3::new(1.8, 1.8, 0.5), 5.0)
            .by(spout)
            .look(look::WHEEL),
    );
    let lift = Vec3::new(cx - 1.15, LOFT - 0.1, cz - 1.15);
    site.held(
        Held::new(Kind::Lift, lift, Vec3::new(1.5, 0.2, 1.5), 3.0)
            .travel(Vec3::Y * (BELFRY - LOFT))
            .by(wheel)
            .look(look::LIFT),
    );
}

/// A floor of the tower with one hole, all from the middle of the tower.
fn floor(site: &mut Site<'_>, y: (f32, f32), hx: (f32, f32), hz: (f32, f32)) {
    let (cx, cz) = TOWER;
    let x = |a: f32, b: f32| (cx + a, cx + b);
    let z = |a: f32, b: f32| (cz + a, cz + b);
    let w = look::WALL;
    mass(site, w, x(-3.2, hx.0), y, z(-3.2, 3.2));
    mass(site, w, x(hx.1, 3.2), y, z(-3.2, 3.2));
    mass(site, w, x(hx.0, hx.1), y, z(-3.2, hz.0));
    mass(site, w, x(hx.0, hx.1), y, z(hz.1, 3.2));
}

/// A held fall that pushes downwards, m/s.
fn water(site: &mut Site<'_>, look: u8, at: [f32; 3], size: [f32; 3], push: f32) -> u16 {
    site.held(
        Held::new(Kind::Fall, at.into(), size.into(), 1.0)
            .travel(Vec3::NEG_Y * push)
            .look(look),
    )
}

/// Minute 8: a little bell under water, and over it a stone that the morning finds.
fn drowned_bell(site: &mut Site<'_>) {
    let (x, z) = HUNG;
    let under = Vec3::new(x, 26.4, z);
    site.part(part::BELL, Stand::new(under, 0.4), [0.7, 0.7, 0.7], 0);
    // Its ledge on the tower's foot.
    let s = Stand::new(Vec3::new(x - 0.4, 25.8, z), 0.0);
    own(
        site,
        look::MASONRY,
        s.at.into(),
        0.0,
        [1.8, 0.6, 1.4],
        kind::STONE,
    );

    // The broken arch: a pier on the churchyard's edge and what still reaches out from it.
    let high = (YARD_TOP, 34.9);
    mass(site, look::PIER, (-518.6, -517.6), high, (120.9, 121.9));
    let (from, to) = (
        Vec3::new(-518.1, 34.55, 121.4),
        Vec3::new(x - 0.2, 34.55, z + 0.1),
    );
    let along = to - from;
    let yaw = libm::atan2f(-along.z, along.x);
    let long = along.length();
    let middle = (from + to) / 2.0;
    let arm = Stand::new(middle - Vec3::Y * 0.25, yaw);
    site.plain(part::OWN, arm, [long, 0.5, 0.5], look::ARM, kind::STONE);

    let size = Vec3::new(1.2, 0.9, 1.2);
    let at = Vec3::new(x, 33.6, z);
    site.held(
        Held::new(Kind::Rock, at, size, 1.0)
            .travel(Vec3::Y * (under.y + 1.1 - at.y))
            .sets(TOLLED)
            .look(look::STONE),
    );
    // The minute lies on the churchyard's edge above, once the bell has sounded.
    let edge = Vec3::new(YARD.0 + 0.5, YARD_TOP, z);
    site.part(part::OWN, Stand::new(edge, 0.0), [0.3; 3], look::HAND);
    site.out.zones.push(Zone {
        at: edge,
        reach: 1.3,
        sets: MINUTES + 8,
        needs: Some(TOLLED),
        hour: None,
    });
}

/// Reed where the water has gone shallow.
fn reeds(site: &mut Site<'_>) {
    for (i, (x, z)) in [
        (-437.0, 122.0),
        (-441.0, 119.0),
        (-439.0, 141.0),
        (-443.0, 145.0),
        (-447.0, 143.5),
        (-452.0, 146.5),
        (-457.0, 147.5),
        (-459.0, 156.0),
        (-452.0, 158.5),
        (-445.0, 160.0),
        (-440.0, 165.0),
        (-437.0, 172.0),
        (-442.0, 179.0),
        (-446.0, 126.0),
        (-461.0, 136.0),
        (-434.0, 112.0),
        (-431.0, 184.0),
        (-457.0, 111.0),
    ]
    .into_iter()
    .enumerate()
    {
        let foot = site.land.height(x, z);
        let size = [3.2, (LAKE - foot).max(0.0) + 1.6, 2.6];
        shown(site, look::REEDS, [x, foot, z], i as f32 * 2.1, size);
    }
}

pub fn step(_valley: &Valley, _deeds: &mut Deeds<'_>) {}
