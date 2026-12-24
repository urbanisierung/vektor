//! What the page sees. `stats` lie at a fixed place; everything else is asked for with `query` and lies in words until the next
//! question. The same numbers stand in packages/wayleave-wasm/src/index.ts.
use crate::PLAY;
use crate::city::{City, Deed};
use crate::command::{Command, Fault};
use crate::maths::V2;

/// Raise it with every change of stats, queries or commands.
pub const ABI: u32 = 706;
/// money, income, expenses, people, jobs, day, speed, wish of 5 zones, tax of 5 zones, version of the roads, of the land,
/// how high the water stands over its usual level.
pub const STATS: usize = 20;

pub fn stats(city: &City, out: &mut [f32; STATS]) {
    let s = &city.state;
    let e = &s.economy;
    out[..7].copy_from_slice(&[
        e.money,
        e.income,
        e.expenses,
        e.people as f32,
        e.jobs as f32,
        s.tick as f32 / crate::DAY as f32,
        f32::from(s.speed),
    ]);
    out[7..12].copy_from_slice(&e.wish[1..]);
    out[12..17].copy_from_slice(&e.tax[1..]);
    out[17] = s.roads.version as f32;
    out[18] = city.land.version as f32;
    out[19] = s.story.rule(crate::scenario::Rule::Water);
}

fn put(out: &mut Vec<u32>, p: V2) {
    out.extend([p.x.to_bits(), p.z.to_bits()]);
}
/// Words of one road, one building, one plot.
pub const ROAD: usize = 10;
pub const BUILDING: usize = 11;
pub const PLOT_WORDS: usize = 4;

/// Leaves the answer in `out`. Kinds:
/// 0 all roads: number, kind | connected << 8, start, middle, end, length, load.
/// 1 buildings of chunk `a`: number, middle x, y, z, way back x, z, wide | deep << 8 | item << 16 | zone << 24, level | floors << 8 |
///   seed << 16, built, people | workers << 16, road.
/// 12 the map: where the wind blows to x, z; count of finds, then each: kind (`maps::Kind`), place, radius; count of points of the
///   highway outside the part to build on, from the rim inwards, then each; the same for the railway; `Place::horizon`, `snow`.
/// 13 the box in which the land has changed since its version was `a`: least x, z, greatest x, z. Nothing: it has not.
/// 2 plots of all roads that fit: place, zone | taken << 8, bearing of the way back in radians.
/// 6 traffic of all roads, see `Traffic::words`; with `a` = 1 + a road who drives there, see `Traffic::who`; with `a` = 0xffffffff the
///   habits of all: minutes to work, percent of trips by bus and tram, percent by car.
/// 8 lines of buses and trams, see `Transit::words`.
/// 10 how the scenario stands, see `scenario::words`; with `a` = 1 + a number what that scenario has, see `scenario::kit`.
pub fn query(city: &City, kind: u32, a: u32, out: &mut Vec<u32>) {
    out.clear();
    match kind {
        0 => {
            for (id, s) in city.state.roads.each() {
                out.extend([id, u32::from(s.kind) | u32::from(s.connected) << 8]);
                s.curve.iter().for_each(|&p| put(out, p));
                out.extend([s.length.to_bits(), s.load.to_bits()]);
            }
        }
        1 => {
            let side = crate::CHUNKS as u32;
            let corner = |v: u32| v as f32 * crate::CHUNK - crate::WORLD;
            let low = crate::maths::v2(corner(a % side), corner(a / side));
            let high = low + crate::maths::v2(crate::CHUNK, crate::CHUNK);
            if low.x >= PLAY || low.z >= PLAY || high.x <= -PLAY || high.z <= -PLAY {
                return;
            }
            for (id, b) in city.state.buildings.near(low, high) {
                if crate::chunk_of(b.at.x, b.at.z) != a as usize {
                    continue;
                }
                out.extend([id, b.at.x.to_bits(), b.y.to_bits(), b.at.z.to_bits()]);
                put(out, b.back);
                out.extend([
                    u32::from_le_bytes([b.wide, b.deep, b.item, b.zone]),
                    u32::from(b.level) | u32::from(b.floors) << 8 | u32::from(b.seed) << 16,
                    b.built.to_bits(),
                    u32::from(b.people) | u32::from(b.workers) << 16,
                    b.road,
                ]);
            }
        }
        2 => {
            for p in city.strips.iter().flat_map(|s| &s.plots).filter(|p| p.fit) {
                put(out, p.at);
                out.push(city.zones.get(p.at) as u32 | u32::from(p.taken) << 8);
                out.push(crate::maths::atan2(p.back.z, p.back.x).to_bits());
            }
        }
        6 if a == u32::MAX => out.extend(city.state.traffic.habits().map(f32::to_bits)),
        6 if a > 0 => city.state.traffic.who(&city.state.roads, a - 1, out),
        6 => city.state.traffic.words(&city.state.roads, out),
        8 => city.state.transit.words(&city.state.roads, out),
        10 if a > 0 => crate::scenario::kit(a - 1, out),
        10 => crate::scenario::words(city, out),
        12 => {
            let place = &city.place;
            put(out, place.wind);
            out.push(place.finds.len() as u32);
            for f in &place.finds {
                out.push(f.kind as u32);
                put(out, f.at);
                out.push(f.radius.to_bits());
            }
            for way in [&place.highway, &place.railway] {
                out.push(way.len() as u32);
                way.iter().for_each(|&p| put(out, p));
            }
            out.extend(place.horizon.iter().map(|h| h.to_bits()));
            out.push(place.snow.to_bits());
        }
        13 => {
            if let Some((low, high)) = city.land.since(a) {
                put(out, low);
                put(out, high);
            }
        }
        // How the rivers flow, every 32 m: two signed bytes a place, 1/32 m a second each, along x and z.
        14 => {
            let side = crate::relief::COARSE;
            let at = |k: usize| k as f32 * crate::relief::COARSE_STEP - crate::WORLD;
            let byte = |v: f32| (v * 32.0).clamp(-127.0, 127.0) as i8 as u8;
            let of = |i: usize| {
                let v = city
                    .place
                    .flow(crate::maths::v2(at(i % side), at(i / side)));
                u16::from_le_bytes([byte(v.x), byte(v.z)])
            };
            out.extend((0..(side * side).div_ceil(2)).map(|k| {
                let next = (2 * k + 1).min(side * side - 1);
                u32::from(of(2 * k)) | u32::from(of(next)) << 16
            }));
        }
        // The water while it stands higher than 0, or `a` centimetres high if it did: how high, then a bit for every height of the land, set where it is wet.
        15 => {
            let level = match a {
                0 => city.state.story.rule(crate::scenario::Rule::Water),
                _ => a as f32 * 0.01,
            };
            if level > 0.0 {
                out.push(level.to_bits());
                let wet = city.land.flood(level).wet;
                out.extend(wet.chunks(32).map(|bits| {
                    bits.iter()
                        .enumerate()
                        .fold(0, |sum, (k, &b)| sum | u32::from(b) << k)
                }));
            }
        }
        _ => {}
    }
}

/// What a command would do, without doing it: cost, then for a road its curve, for zones the plots, for a building its middle, the way
/// back and its size, for land cubic metres cut and filled and then number, height before and after of each height that moves. 0 when it can be done.
pub fn preview(city: &City, command: &Command, out: &mut Vec<u32>) -> u32 {
    out.clear();
    match city.plan(command) {
        Err(fault) => {
            // The curve is shown where it would lie even so.
            if let (Command::Road { curve, .. }, true) = (command, fault != Fault::Unknown) {
                out.push(0);
                put(out, city.state.roads.snap(curve[0]));
                put(out, curve[1]);
                put(out, city.state.roads.snap(curve[2]));
            }
            fault as u32
        }
        Ok(deed) => {
            out.push(city.price(&deed).to_bits());
            match deed {
                Deed::Road(plan) => plan.curve.iter().for_each(|&p| put(out, p)),
                Deed::Zone(_, plots) => plots.iter().for_each(|&p| put(out, p)),
                Deed::Place(b, _) => {
                    put(out, b.at);
                    put(out, b.back);
                    out.extend([u32::from(b.wide), u32::from(b.deep)]);
                }
                Deed::Shape(change) => {
                    out.extend([change.cut.to_bits(), change.fill.to_bits()]);
                    for (cell, before, after) in change.cells {
                        out.extend([cell, before.to_bits(), after.to_bits()]);
                    }
                }
                Deed::RemoveRoad(id) | Deed::RemoveBuilding(id) => out.push(id),
                _ => {}
            }
            0
        }
    }
}
