//! Haverley, home: cottages round a green on a terrace over the river, the mill in whose own shade the wheel stands, and
//! curtains everywhere. Lost minutes 0 to 2.

use super::{
    Bell, Built, Deeds, Spot, Use, kind,
    kit::{Site, Stand, door_x, facing, part, style},
};
use crate::{
    Valley,
    flags::{MASONS, MILL_WHEEL, WALL_STONES},
    held::{Held, Kind},
    hero::BREATH,
    land::Land,
    light::Hour,
};
use netplay::glam::Vec3;

const PLACE: u8 = 0;
const GREEN: (f32, f32) = (-420.0, 422.0);

/// The hoist's crank has been turned; cleared at once.
const CRANKED: u16 = 130;
/// She has breath enough to crank.
const READY: u16 = 133;
/// The cat has moved on from its first, second and third roof.
const CAT: u16 = 134;
/// The kettle boils.
const BOILED: u16 = 137;
/// The shadows of the three sheets lie in line.
const LINED_UP: u16 = 138;
/// While the wheel turns.
const TURNS: u16 = 139;

/// `HAVERLEY` in apps/longshadow/src/places/haverley: how `Held::look` and `part::OWN` are drawn.
pub mod look {
    pub const WHEEL: u8 = 1;
    pub const WATER: u8 = 2;
    pub const PALLET: u8 = 3;
    pub const KETTLE: u8 = 4;
    pub const TRAPDOOR: u8 = 5;
    pub const DOOR: u8 = 6;

    pub const LAUNDER: u32 = 1;
    pub const LOFT: u32 = 2;
    pub const GANTRY: u32 = 3;
    pub const MAST: u32 = 4;
    pub const CAT: u32 = 5;
    pub const GARDEN: u32 = 6;
    pub const FLOWERS: u32 = 7;
}

const MILL: Vec3 = Vec3::new(-434.0, 0.0, 394.0);
const HUB: f32 = 2.45;
/// Where the pallet hangs.
const HOIST: (f32, f32) = (-419.0, 385.0);
const MAST: (f32, f32) = (-352.0, 349.0);
/// x, z of the slabs between the sheets; the wash-house stands behind the first.
const SLABS: [(f32, f32); 3] = [(-444.5, 466.5), (-441.0, 470.0), (-437.5, 473.5)];
/// From a slab to the sheet that shades it at nine.
const TO_SHEET: f32 = 1.25;

/// Cottages: x, z, a little turn, size, style. All look at the green.
const COTTAGES: [(f32, f32, f32, [f32; 3], u32); 9] = [
    // The curtain maker's: the largest house after the mill.
    (
        -450.0,
        427.0,
        0.05,
        [10.5, 5.3, 7.0],
        style::SLATE | style::FRAME | style::UPPER | style::CHIMNEY_RIGHT | style::door(5),
    ),
    // The cat's three.
    (
        -441.0,
        449.5,
        0.1,
        [8.4, 2.6, 6.0],
        style::RUBBLE | style::CHIMNEY_LEFT | style::door(10),
    ),
    (
        -424.0,
        454.0,
        -0.08,
        [9.0, 2.5, 6.2],
        style::FRAME | style::CHIMNEY_RIGHT | style::door(5),
    ),
    (
        -406.0,
        451.0,
        0.06,
        [8.2, 2.7, 6.0],
        style::PLASTER | style::CHIMNEY_RIGHT | style::door(9),
    ),
    (
        -391.0,
        437.0,
        -0.12,
        [9.0, 2.8, 6.4],
        style::SLATE | style::RUBBLE | style::CHIMNEY_LEFT | style::door(8),
    ),
    (
        -386.0,
        418.0,
        0.1,
        [8.6, 4.9, 6.2],
        style::FRAME | style::UPPER | style::CHIMNEY_LEFT | style::door(4),
    ),
    // Behind the first row.
    (
        -402.0,
        474.0,
        0.5,
        [8.0, 2.5, 5.6],
        style::PLASTER | style::CHIMNEY_LEFT | style::door(6),
    ),
    (
        -369.0,
        432.0,
        -0.3,
        [8.4, 2.6, 6.0],
        style::RUBBLE | style::CHIMNEY_RIGHT | style::door(11),
    ),
    (
        -370.0,
        395.0,
        0.35,
        [7.8, 2.6, 5.6],
        style::SLATE | style::PLASTER | style::CHIMNEY_RIGHT | style::door(7),
    ),
];

fn stand(land: &Land, x: f32, z: f32, yaw: f32) -> Stand {
    Stand::on(land, x, z, yaw)
}
/// Turned to the green.
fn round(land: &Land, x: f32, z: f32, more: f32) -> Stand {
    stand(land, x, z, facing((x, z), GREEN) + more)
}

/// On the ridge of cottage `i`.
fn ridge(land: &Land, i: usize, along: f32) -> Vec3 {
    let (x, z, more, [_, h, d], _) = COTTAGES[i];
    round(land, x, z, more).to(along, h + d / 2.0 * super::kit::PITCH + 0.42, 0.0)
}
/// The cat's places: three roofs, then before the barn's door.
pub fn cat(land: &Land) -> [Vec3; 4] {
    let door = barn(land).to(0.0, 0.12, -4.9);
    [
        ridge(land, 1, 1.6),
        ridge(land, 2, -1.0),
        ridge(land, 3, -0.6),
        door,
    ]
}
fn barn(land: &Land) -> Stand {
    round(land, -458.0, 403.0, 0.1)
}
fn kettle_house(land: &Land) -> Stand {
    round(land, -389.0, 404.0, 0.0)
}
fn wash_house(land: &Land) -> Stand {
    let (x, z) = SLABS[0];
    stand(land, x - 3.6, z - 3.6, facing((x - 1.0, z - 1.0), (x, z)))
}

pub fn build(land: &Land, out: &mut Built) {
    let mut site = Site {
        land,
        place: PLACE,
        out,
    };
    for (i, (x, z, more, size, bits)) in COTTAGES.into_iter().enumerate() {
        let bits = bits | style::seed(i as u32 * 7) | style::color(i as u32);
        let home = round(land, x, z, more);
        site.house(home, size, bits);
        let [w, _, d] = size;
        // Flowers under the windows on the side of the door that has more wall, vegetables behind.
        let door = door_x(w, bits);
        let side = if door > 0.0 { -1.0 } else { 1.0 };
        let long = w / 2.0 - side * door - 1.3;
        let bed = home.then(side * (w - long) / 2.0, 0.0, -d / 2.0 - 0.45, 0.0);
        let bed = Stand::on(land, bed.at.x, bed.at.z, bed.yaw);
        site.part(part::OWN, bed, [long, 0.0, 0.7], look::FLOWERS);
        if i != 0 {
            let bed = home.then(side * 0.6, 0.0, d / 2.0 + 3.4, 0.0);
            let bed = Stand::on(land, bed.at.x, bed.at.z, bed.yaw);
            site.part(part::OWN, bed, [w - 1.5, 0.0, 4.2], look::GARDEN);
        }
    }
    mill(&mut site);
    kettle(&mut site);
    cat_and_barn(&mut site);
    sheets(&mut site);
    terrace(&mut site);
    green(&mut site);
}

/// Bram's: the wheel hangs at the east gable, where the light of twenty to five never comes.
fn mill(site: &mut Site<'_>) {
    let land = site.land;
    let s = stand(land, MILL.x, MILL.z, core::f32::consts::PI);
    let bits = style::SLATE | style::UPPER | style::CHIMNEY_RIGHT | style::door(6);
    site.house(s, [12.0, 5.0, 8.0], bits);
    site.bench(s.then(-4.4, 0.0, -4.35, 0.0));
    site.barrel(s.then(-5.6, 0.0, -4.45, 0.0));
    for (i, (x, z)) in [(3.4, -4.6), (4.2, -4.7), (3.8, -5.3)]
        .into_iter()
        .enumerate()
    {
        // Sacks of flour.
        site.plain(
            part::BASKET,
            s.then(x, 0.0, z, i as f32),
            [0.6, 0.5, 0.6],
            0,
            kind::WOOD,
        );
    }
    site.lamp_post(s.then(6.8, 0.0, -5.0, 0.0), None);
    site.out.spots.push(Spot {
        at: s.to(6.8, 1.0, -5.2),
        reach: 1.6,
        what: Use::Rest,
        needs: None,
    });

    let hub = Vec3::new(MILL.x + 7.15, s.at.y + HUB, MILL.z);
    let size = Vec3::new(4.8, 4.8, 1.1);
    let across = core::f32::consts::FRAC_PI_2;
    let wheel = site.held(
        Held::new(Kind::Wheel, hub, size, 9.0)
            .yaw(across)
            .sets(TURNS)
            .look(look::WHEEL),
    );
    // Its outer bearing, and the water: from a stone trough in the north over a launder to the top of the wheel.
    let pier = Stand::new(Vec3::new(hub.x + 1.0, s.at.y, hub.z), 0.0);
    site.plain(part::BLOCK, pier, [0.7, HUB - 0.2, 1.0], 0, kind::STONE);
    let (from, to) = (hub.z - 23.0, hub.z - 0.9);
    let high = s.at.y + HUB + 2.75;
    let run = Stand::new(Vec3::new(hub.x, high, (from + to) / 2.0), 0.0);
    site.part(
        part::OWN,
        run,
        [0.9, high - s.at.y, to - from],
        look::LAUNDER,
    );
    site.solid(run, [0.0, -0.25, 0.0], [0.9, 0.5, to - from], kind::WOOD);
    let tower = stand(land, hub.x, from - 1.2, 0.0);
    site.plain(
        part::BLOCK,
        tower,
        [2.6, high - tower.at.y + 0.3, 2.6],
        0,
        kind::STONE,
    );
    let water = Vec3::new(hub.x, high - 0.55, to + 0.2);
    site.held(
        Held::new(Kind::Fall, water, Vec3::new(0.62, 0.9, 0.4), 1.0)
            .travel(Vec3::NEG_Y * 3.0)
            .by(wheel)
            .look(look::WATER),
    );

    // The hoist: stones of the old wall go over a rope to the terrace's edge, and on to Sallow.
    let (x, z) = HOIST;
    let foot = stand(land, x, z, facing(HOIST, MAST));
    site.part(part::OWN, foot, [3.0, 4.2, 1.6], look::GANTRY);
    for side in [-1.4, 1.4] {
        site.solid(foot, [side, 2.1, 0.0], [0.24, 4.2, 0.24], kind::WOOD);
    }
    site.solid(foot, [0.0, 4.1, 0.0], [3.0, 0.24, 0.24], kind::WOOD);
    let mast = stand(land, MAST.0, MAST.1, facing(MAST, HOIST));
    site.plain(part::OWN, mast, [0.4, 9.0, 0.4], look::MAST, kind::WOOD);
    let hangs = foot.at + Vec3::Y * 1.0;
    let goes = Vec3::new(mast.at.x, mast.at.y + 5.6, mast.at.z) - hangs;
    let goes = goes * (1.0 - 3.0 / goes.length());
    site.held(
        Held::new(Kind::Gate, hangs, Vec3::new(1.5, 1.0, 1.2), 14.0)
            .yaw(foot.yaw)
            .travel(goes)
            .needs(MASONS)
            .by(wheel)
            .sets(WALL_STONES)
            .look(look::PALLET),
    );
    for (x, z) in [(2.6, 0.8), (3.4, 0.2), (3.1, 1.3)] {
        site.plain(
            part::BLOCK,
            foot.then(x, 0.0, z, x),
            [0.7, 0.45, 0.6],
            1,
            kind::STONE,
        );
    }
    site.out.spots.push(Spot {
        at: foot.to(-1.9, 1.0, 0.0),
        reach: 1.5,
        what: Use::Flag(CRANKED),
        needs: Some(READY),
    });
}

/// Minute 0: a lamp at the cold hearth wakes the fire under the kettle, and its steam shoves the trapdoor aside.
fn kettle(site: &mut Site<'_>) {
    let s = kettle_house(site.land);
    let [w, h, d] = [9.0, 2.7, 6.5];
    let bits = style::PLASTER | style::OPEN | style::CHIMNEY_LEFT | style::door(8) | style::seed(3);
    site.house(s, [w, h, d], bits);
    let kettle = Held::new(
        Kind::Gate,
        s.to(-3.62, 0.62, 0.0),
        Vec3::new(0.34, 0.34, 0.34),
        3.0,
    );
    site.held(kettle.yaw(s.yaw).sets(BOILED).look(look::KETTLE));
    // Loft over the right half, shut towards the room, with a hatch of one metre.
    site.part(part::OWN, s, [w, h, d], look::LOFT);
    let (left, right, deep) = (0.2, w / 2.0 - 0.45, d / 2.0 - 0.45);
    let top = h + 0.14;
    let mut floor = |x0: f32, x1: f32, z0: f32, z1: f32| {
        let (x, z) = ((x0 + x1) / 2.0, (z0 + z1) / 2.0);
        site.solid(s, [x, h + 0.07, z], [x1 - x0, 0.14, z1 - z0], kind::WOOD);
    };
    floor(left, 0.6, -deep, deep);
    floor(1.7, right, -deep, deep);
    floor(0.6, 1.7, -deep, -0.55);
    floor(0.6, 1.7, 0.55, deep);
    for (y, half) in [(0.45, 2.1), (1.35, 1.0)] {
        site.solid(s, [left, h + y, 0.0], [0.1, 0.9, half * 2.0], kind::WOOD);
    }
    let lid = s.to(1.15, top + 0.05, 0.0);
    site.held(
        Held::new(Kind::Gate, lid, Vec3::new(1.2, 0.08, 1.2), 2.2)
            .yaw(s.yaw)
            .travel(s.turn() * Vec3::X * 1.25)
            .needs(BOILED)
            .look(look::TRAPDOOR),
    );
    let ladder = s.then(1.15, 0.0, 0.62, 0.0);
    site.part(part::LADDER, ladder, [0.5, h + 0.1, 0.12], 0);
    site.solid(ladder, [0.0, h / 2.0, 0.0], [0.5, h, 0.08], kind::WOOD);
    site.minute(0, s.then(3.1, top, 0.9, 0.4));
    site.table(s.then(-1.2, 0.0, 1.6, 0.0), 1.7);
    site.plain(
        part::STOOL,
        s.then(-1.6, 0.0, 0.8, 0.0),
        [0.36, 0.45, 0.36],
        0,
        kind::WOOD,
    );
    // The basket in which somebody slept through that afternoon.
    site.plain(
        part::BASKET,
        s.then(-2.4, 0.0, -1.7, 0.6),
        [0.8, 0.34, 0.5],
        0,
        kind::WOOD,
    );
    site.plain(
        part::POT,
        s.then(-0.8, 0.76, 1.7, 0.0),
        [0.24, 0.3, 0.24],
        0,
        kind::STONE,
    );
    site.plain(
        part::WOOD,
        s.then(-5.2, 0.0, 0.9, core::f32::consts::FRAC_PI_2),
        [2.6, 1.2, 0.8],
        0,
        kind::WOOD,
    );
}

/// Minute 1: the cat sleeps in the sun. Take it away and she moves on, over three roofs and to the barn she wants to be let into.
fn cat_and_barn(site: &mut Site<'_>) {
    let s = barn(site.land);
    let bits =
        style::BOARDS | style::PLANKS | style::OPEN | style::GATE | style::BLIND | style::door(7);
    let bits = bits | style::seed(11);
    site.house(s, [11.0, 3.6, 8.0], bits);
    for (i, at) in cat(site.land).into_iter().enumerate() {
        site.part(
            part::OWN,
            Stand::new(at, i as f32 * 1.7),
            [0.5, 0.25, 0.3],
            look::CAT + 16 * i as u32,
        );
    }
    let x = super::kit::door_x(11.0, bits);
    let door = Held::new(
        Kind::Gate,
        s.to(x, 1.08, -3.68),
        Vec3::new(1.4, 2.16, 0.08),
        2.5,
    );
    site.held(
        door.yaw(s.yaw)
            .travel(s.turn() * Vec3::X * 1.4)
            .needs(CAT + 2)
            .look(look::DOOR),
    );
    site.minute(1, s.then(-3.2, 0.0, 1.6, 0.0));
    site.part(part::CART, s.then(2.6, 0.0, 1.2, 0.5), [1.6, 1.3, 3.6], 0);
    site.solid(
        s.then(2.6, 0.0, 1.2, 0.5),
        [0.0, 0.5, 0.0],
        [1.5, 0.9, 2.2],
        kind::WOOD,
    );
    site.barrel(s.then(-4.4, 0.0, 2.6, 0.0));
    // A way up to the first roof, and to the last.
    let (x, z, more, [w, _, d], _) = COTTAGES[1];
    let first = round(site.land, x, z, more);
    site.plain(
        part::WOOD,
        first.then(-w / 2.0 + 1.8, 0.0, d / 2.0 + 0.5, 0.0),
        [2.8, 1.3, 0.8],
        0,
        kind::WOOD,
    );
    let (x, z, more, [_, _, d], _) = COTTAGES[3];
    let last = round(site.land, x, z, more);
    site.barrel(last.then(2.6, 0.0, -d / 2.0 - 0.5, 0.0));
}

/// Minute 2: three sheets on their lines. In the morning each covers the slab behind it, and the wash-house opens.
fn sheets(site: &mut Site<'_>) {
    let land = site.land;
    let s = wash_house(land);
    let bits = style::SLATE
        | style::RUBBLE
        | style::OPEN
        | style::GATE
        | style::CHIMNEY_LEFT
        | style::door(8);
    let size = [6.4, 2.6, 4.6];
    site.house(s, size, bits | style::seed(23));
    let x = super::kit::door_x(size[0], bits);
    let door = Held::new(
        Kind::Gate,
        s.to(x, 1.08, -1.98),
        Vec3::new(1.4, 2.16, 0.08),
        2.0,
    );
    site.held(
        door.yaw(s.yaw)
            .travel(s.turn() * Vec3::X * 1.4)
            .needs(LINED_UP)
            .look(look::DOOR),
    );
    site.minute(2, s.then(1.9, 0.0, 0.9, 0.0));
    site.barrel(s.then(-2.2, 0.0, -2.9, 0.0));
    for (x, z) in SLABS {
        let slab = stand(land, x, z, s.yaw);
        site.plain(part::BLOCK, slab, [1.0, 0.06, 1.0], 1, kind::STONE);
        let line = slab.then(0.0, 0.0, -TO_SHEET, 0.0);
        site.part(part::SHEETS, line, [3.2, 2.1, 0.0], 0);
        site.solid(line, [0.0, 1.05, 0.0], [2.7, 1.5, 0.04], kind::PLASTER);
        for side in [-1.6, 1.6] {
            site.solid(line, [side, 1.05, 0.0], [0.1, 2.1, 0.1], kind::WOOD);
        }
    }
}

/// Dry walls along the edge, and a hay jetty that points at the Needle.
fn terrace(site: &mut Site<'_>) {
    let land = site.land;
    for way in [
        &[
            (-484.0, 372.0),
            (-486.0, 390.0),
            (-487.0, 407.0),
            (-478.0, 425.0),
            (-477.0, 442.0),
            (-476.0, 458.0),
        ][..],
        &[(-470.0, 480.0), (-452.0, 487.0), (-432.0, 490.0)],
        &[
            (-416.0, 490.0),
            (-396.0, 488.0),
            (-379.0, 477.0),
            (-366.0, 462.0),
            (-357.0, 446.0),
        ],
        &[
            (-350.0, 420.0),
            (-349.0, 402.0),
            (-352.0, 384.0),
            (-357.0, 368.0),
        ],
        &[(-376.0, 351.0), (-392.0, 346.0), (-404.0, 345.0)],
        &[
            (-420.0, 346.0),
            (-440.0, 346.0),
            (-456.0, 350.0),
            (-470.0, 360.0),
        ],
    ] {
        site.wall(way, 1.05, 0.55);
    }
    let end = (-354.5, 349.5);
    let root = (-363.0, 358.0);
    let yaw = facing(root, end);
    let mut s = stand(land, (root.0 + end.0) / 2.0, (root.1 + end.1) / 2.0, yaw);
    let over = s.at.y;
    s.at.y = land.height(root.0, root.1) + 0.25;
    site.deck(s, [2.6, s.at.y - over + 2.0, 13.0]);
    site.bench(stand(land, -366.0, 366.0, yaw));
    site.part(
        part::SIGN,
        stand(land, -369.0, 372.0, yaw),
        [0.7, 2.2, 0.1],
        0,
    );
}

fn green(site: &mut Site<'_>) {
    let land = site.land;
    let well = stand(land, -404.0, 414.0, 0.3);
    site.part(part::WELL, well, [1.9, 2.6, 1.9], 0);
    site.solid(well, [0.0, 0.4, 0.0], [1.7, 0.8, 1.7], kind::STONE);
    for (x, z) in [(-437.5, 421.0), (-403.0, 436.5), (-425.0, 446.5)] {
        site.bench(round(land, x, z, 0.0));
    }
    // Outside the curtain maker's: today's linen, a table, a hanging sign.
    let (x, z, more, [w, _, d], _) = COTTAGES[0];
    let shop = round(land, x, z, more);
    site.table(shop.then(-2.6, 0.0, -d / 2.0 - 1.3, 0.0), 2.2);
    let line = shop.then(1.0, 0.0, -d / 2.0 - 3.6, core::f32::consts::FRAC_PI_2 + 0.2);
    site.part(part::SHEETS, line, [4.6, 2.1, 0.0], 0);
    site.part(
        part::SIGN,
        shop.then(-w / 2.0 + 1.4, 2.5, -d / 2.0, 0.0),
        [0.9, 0.7, 0.9],
        1,
    );
    let cart = stand(land, -442.0, 410.5, 2.2);
    site.part(part::CART, cart, [1.6, 1.3, 3.6], 0);
    site.solid(cart, [0.0, 0.5, 0.0], [1.5, 0.9, 2.2], kind::WOOD);
    for (x, z, yaw) in [
        (-389.0, 428.0, 1.2),
        (-414.0, 461.0, 0.2),
        (-379.0, 411.0, 2.0),
    ] {
        site.plain(
            part::WOOD,
            stand(land, x, z, yaw),
            [2.6, 1.3, 0.8],
            0,
            kind::WOOD,
        );
    }
    for (x, z) in [
        (-387.0, 444.0),
        (-393.5, 411.0),
        (-431.0, 447.5),
        (-414.6, 456.2),
    ] {
        site.barrel(stand(land, x, z, x));
    }
    for way in [
        &[(-396.0, 462.0), (-388.0, 456.0), (-380.0, 447.0)][..],
        &[(-380.0, 427.0), (-376.0, 418.0), (-377.0, 408.0)],
        &[(-436.0, 462.0), (-424.0, 463.0), (-413.0, 463.0)],
    ] {
        site.fence(way, 1.1);
    }
    // The village's own bell has no hour. It calls to dinner.
    let post = stand(land, -418.0, 440.5, 0.0);
    site.part(
        part::BELL,
        post.then(0.0, 2.0, 0.0, 0.0),
        [0.46, 0.5, 0.46],
        0,
    );
    for side in [-0.55, 0.55] {
        site.plain(
            part::BEAM,
            post.then(side, 0.0, 0.0, 0.0),
            [0.16, 2.75, 0.16],
            0,
            kind::WOOD,
        );
    }
    site.out.bells.push(Bell {
        at: post.to(0.0, 2.2, 0.0),
        reach: 0.5,
        hour: None,
        needs: None,
        sets: None,
    });
}

/// Which place of `cat` she sleeps at.
fn cat_at(deeds: &Deeds<'_>) -> usize {
    (0..3).filter(|i| deeds.flags.get(CAT + i)).count()
}

pub fn step(valley: &Valley, deeds: &mut Deeds<'_>) {
    let home = Vec3::new(GREEN.0, deeds.hero.pos.y, GREEN.1);
    if !deeds.near(home, 110.0) {
        return;
    }
    if deeds.flags.get(TURNS) {
        deeds.flags.set(MILL_WHEEL, true);
    }
    crank(valley, deeds);
    let at = cat_at(deeds);
    let spots = cat(&valley.land);
    if at < 3 && deeds.near(spots[at], 9.0) && !deeds.lit(valley, spots[at] + Vec3::Y * 0.3) {
        deeds.flags.set(CAT + at as u16, true);
    }
    if !deeds.flags.get(LINED_UP) && !deeds.light.turning() && deeds.light.to != Hour::Midnight {
        let shade = SLABS.iter().all(|&(x, z)| {
            let p = Vec3::new(x, valley.land.height(x, z) + 0.15, z);
            // Of the sheet alone: the sun clears everything else.
            !deeds.lit(valley, p) && deeds.lit(valley, p + Vec3::Y * 2.6)
        });
        if shade {
            deeds.flags.set(LINED_UP, true);
        }
    }
    // Opens whatever the light does now.
    for (i, thing) in valley.held.iter().enumerate() {
        if thing.needs == Some(LINED_UP) && deeds.flags.get(LINED_UP) {
            deeds.held.progress[i] = deeds.held.progress[i].saturating_add(550);
        }
    }
}

/// By hand: three times all her breath instead of the wheel.
fn crank(valley: &Valley, deeds: &mut Deeds<'_>) {
    let ready = deeds.flags.get(MASONS) && !deeds.flags.get(WALL_STONES);
    deeds
        .flags
        .set(READY, ready && deeds.hero.breath > 0.9 * BREATH);
    if deeds.flags.get(CRANKED) {
        deeds.flags.set(CRANKED, false);
        deeds.hero.breath = 0.0;
        deeds.hero.spent = true;
        let pallet = valley.held.iter().position(|h| h.sets == Some(WALL_STONES));
        if let Some(i) = pallet {
            deeds.held.progress[i] = deeds.held.progress[i].saturating_add(u16::MAX / 3 + 1);
        }
    }
}
