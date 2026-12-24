//! What the page sees. `stats` lie at a fixed place; everything else is asked for with `query` and lies in words until the next
//! question. The same numbers stand in packages/wayleave-wasm/src/index.ts.
use crate::PLAY;
use crate::city::{City, Deed};
use crate::command::{Command, Fault};
use crate::maths::V2;
use crate::ways::{Piece, Plan};

/// Raise it with every change of stats, queries or commands.
pub const ABI: u32 = 706;
/// money, income, expenses, people, jobs, day, speed, wish of 5 zones, tax of 5 zones, version of the roads, of the land.
pub const STATS: usize = 19;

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
}

fn put(out: &mut Vec<u32>, p: V2) {
    out.extend([p.x.to_bits(), p.z.to_bits()]);
}
/// Words of one road, one building, one plot.
pub const ROAD: usize = 10;
pub const BUILDING: usize = 11;
pub const PLOT_WORDS: usize = 4;
/// Of one road and one node of query 11, and of the preview of roads: its head, one piece, one guide, one plot.
pub const LAID: usize = 14;
pub const NODE: usize = 7;
pub const DRAFT: usize = 19;
pub const PIECE: usize = 11;
pub const GUIDE: usize = 6;

/// Leaves the answer in `out`. Kinds:
/// 0 all roads: number, kind | connected << 8, start, middle, end, length, load.
/// 1 buildings of chunk `a`: number, middle x, y, z, way back x, z, wide | deep << 8 | item << 16 | zone << 24, level | floors << 8 |
///   seed << 16, built, people | workers << 16, road.
/// 12 the map: where the wind blows to x, z; count of finds, then each: kind (`maps::Kind`), place, radius; count of points of the
///   highway outside the part to build on, from the rim inwards, then each; the same for the railway.
/// 13 the box in which the land has changed since its version was `a`: least x, z, greatest x, z. Nothing: it has not.
/// 2 plots of all roads that fit: place, zone | taken << 8, bearing of the way back in radians.
/// 11 roads as they lie: count of roads, count of nodes; `LAID` words of each road: number, kind | form << 8 | style << 16 | ring << 24,
///   node at its start, at its end, start, middle, end, their heights, length; then of each node: number, `Junction` | arms << 8 |
///   outside << 16, place, height, the two roads that go first (or `u32::MAX`).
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
        11 => {
            let roads = &city.state.roads;
            out.extend([0, 0]);
            for (id, s) in roads.each() {
                out[0] += 1;
                let look = [s.kind, s.form, s.style, s.ring.into()];
                out.extend([id, u32::from_le_bytes(look), s.a, s.b]);
                s.curve.iter().for_each(|&p| put(out, p));
                out.extend(s.y.map(f32::to_bits));
                out.push(s.length.to_bits());
            }
            for (id, n) in roads.nodes.iter().enumerate() {
                let Some(n) = n else { continue };
                out[1] += 1;
                let id = id as u32;
                let (kind, first) = crate::junctions::judge(roads, id);
                let arms = roads.arms(id).count() as u32;
                out.extend([id, kind as u32 | arms << 8 | u32::from(n.outside) << 16]);
                put(out, n.at);
                out.push(n.y.to_bits());
                out.extend(first.map(|f| f.unwrap_or(u32::MAX)));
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
        }
        13 => {
            if let Some((low, high)) = city.land.since(a) {
                put(out, low);
                put(out, high);
            }
        }
        _ => {}
    }
}

/// What roads would be: `DRAFT` words: cost, start, middle, end of the first curve; parts of the cost: road, bridges and tunnels, earth,
/// houses torn down; the place of the trouble x, z; plots that open, that close; counts of pieces, guides, houses to go, plots. Then pieces: kind |
/// form << 8 | style << 16, curve, three heights, length; guides: `Hint`, value, from, to; numbers of the houses; plots: place, bearing of the way back.
fn draft(city: &City, plan: &Plan, cost: f32, trouble: V2, plots: bool, out: &mut Vec<u32>) {
    out.push(cost.to_bits());
    plan.first.iter().for_each(|&p| put(out, p));
    let c = &plan.cost;
    out.extend([c.road, c.built, c.earth, c.torn].map(f32::to_bits));
    put(out, trouble);
    let (open, closed) = if plots {
        city.plots_of(plan)
    } else {
        Default::default()
    };
    out.extend([
        open.len() as u32,
        closed,
        plan.pieces.len() as u32,
        plan.guides.len() as u32,
        plan.torn.len() as u32,
        open.len() as u32,
    ]);
    for p in &plan.pieces {
        out.push(u32::from_le_bytes([p.kind, p.form, p.style, 0]));
        p.curve.iter().for_each(|&p| put(out, p));
        out.extend(p.y.map(f32::to_bits));
        out.push(crate::roads::length(&p.curve).to_bits());
    }
    for g in &plan.guides {
        out.extend([g.what as u32, g.value.to_bits()]);
        g.line.iter().for_each(|&p| put(out, p));
    }
    out.extend(&plan.torn);
    for (at, back) in open {
        put(out, at);
        out.push(crate::maths::atan2(back.z, back.x).to_bits());
    }
}
/// Curves on the land, for a plan that is none.
fn sketch(city: &City, kind: u8, curves: impl Iterator<Item = [V2; 3]>) -> Vec<Piece> {
    let on = |curve: [V2; 3]| Piece {
        curve,
        y: curve.map(|p| city.land.height(p.x, p.z)),
        kind,
        form: 0,
        style: 0,
    };
    curves.map(on).collect()
}

/// What a command would do, without doing it: cost (below 0: comes back), then for all that makes roads see `draft`, for zones the plots, for a
/// building its middle, the way back and its size, for land cubic metres cut and filled and then number, height before and after of each height that
/// moves. 0 when it can be done; roads leave a draft even when not.
pub fn preview(city: &City, command: &Command, out: &mut Vec<u32>) -> u32 {
    out.clear();
    match city.weigh(command) {
        Err((fault, trouble)) => {
            if let (Some(shape), true) = (city.shape_of(command), fault != Fault::Unknown) {
                let curves = shape.lines.iter().flatten().copied();
                let plan = Plan {
                    pieces: sketch(city, shape.kind, curves),
                    guides: shape.guides.clone(),
                    first: shape.lines[0][0],
                    ..Plan::default()
                };
                // For want of money or leave the price is what matters.
                let plan = if matches!(fault, Fault::Money | Fault::Council | Fault::Locked) {
                    city.lay_out(&shape).unwrap_or(plan)
                } else {
                    plan
                };
                let cost = plan.cost.sum();
                draft(city, &plan, cost, trouble, false, out);
            }
            fault as u32
        }
        Ok(deed) => {
            let cost = city.price(&deed);
            if let Deed::Road(plan) = &deed {
                draft(city, plan, cost, V2::default(), true, out);
                return 0;
            }
            if let Deed::Circle(circle, torn, _) = &deed {
                let plan = Plan {
                    pieces: sketch(city, crate::roads::ONE_WAY, circle.ring.iter().copied()),
                    torn: torn.clone(),
                    first: circle.ring[0],
                    ..Plan::default()
                };
                draft(city, &plan, cost, V2::default(), false, out);
                return 0;
            }
            if let Deed::Upgrade(id, kind, _, torn, _) = &deed {
                let s = city.state.roads.get(*id);
                let mut plan = Plan {
                    pieces: sketch(city, *kind, core::iter::once(s.curve)),
                    torn: torn.clone(),
                    first: s.curve,
                    ..Plan::default()
                };
                (plan.pieces[0].form, plan.pieces[0].style) = (s.form, s.style);
                draft(city, &plan, cost, V2::default(), false, out);
                return 0;
            }
            out.push(cost.to_bits());
            match deed {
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
