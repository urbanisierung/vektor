//! What the page sees. `stats` lie at a fixed place; everything else is asked for with `query` and lies in words until the next
//! question. The same numbers stand in packages/wayleave-wasm/src/index.ts.
use crate::PLAY;
use crate::buildings::{ALL_SERVICES, Building, CATALOG, RUIN, Service};
use crate::city::{City, Deed};
use crate::command::{Command, Fault};
use crate::economy::LOANS;
use crate::fields::{SIDE, cell};
use crate::maths::V2;
use crate::needs;
use crate::policies::POLICIES;
use crate::services::expected;
use crate::ways::{Piece, Plan};

/// Raise it with every change of stats, queries or commands.
pub const ABI: u32 = 709;
/// money, income, expenses, people, jobs, day, speed, wish of 5 zones, tax of 5 zones, version of the roads, of the land,
/// mood of the city, percent without work, coins owed, people without power, how much news there has been,
/// how high the water stands over its usual level.
pub const STATS: usize = 25;

/// How high the water stands: by the scenario, or by a flood of its own.
fn flood(city: &City) -> f32 {
    let s = &city.state;
    s.trouble
        .level
        .max(s.story.rule(crate::scenario::Rule::Water))
}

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
    out[19] = e.happy;
    out[20] = 100.0 * e.idle;
    out[21] = e.loans.iter().map(|l| l.left).sum();
    out[22] = e.dark as f32;
    out[23] = s.news.count as f32;
    out[24] = s
        .trouble
        .level
        .max(s.story.rule(crate::scenario::Rule::Water));
}

fn put(out: &mut Vec<u32>, p: V2) {
    out.extend([p.x.to_bits(), p.z.to_bits()]);
}
/// Words of one road, one building, one plot.
pub const ROAD: usize = 10;
pub const BUILDING: usize = 12;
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
///   seed << 16, built, people | workers << 16, road, `state` | mood << 8.
/// 3 a data view, see `view`. 4 all about building `a`, see `about`.
/// 5 the news after the first `a`: number, code | about << 8, day, 1 when it has a place, place, count. 9 the past, a row for each month, see `economy::PAST`.
/// 14 the city's books, see `books`; 15 its people, wishes and services, see `state_of`; 16 the buildings of service `a`: number, used, gives, place.
/// 17 what never changes: the catalogue (cost, upkeep, jobs, 1 + service, gives, reach, smoke, din, lift), then the policies (cost a head, five moods),
///   then the loans (coins, months, interest a year); each after its count.
/// 12 the map: where the wind blows to x, z; count of finds, then each: kind (`maps::Kind`), place, radius; count of points of the
///   highway outside the part to build on, from the rim inwards, then each; the same for the railway; `Place::horizon`, `snow`.
/// 13 the box in which the land has changed since its version was `a`: least x, z, greatest x, z. Nothing: it has not.
/// 18 how the rivers flow; 19 where a flood gets to, now or at `a` centimetres over the usual level; see below.
/// 2 plots of all roads that fit: place, zone | taken << 8, bearing of the way back in radians.
/// 11 roads as they lie: count of roads, count of nodes; `LAID` words of each road: number, kind | form << 8 | style << 16 | ring << 24,
///   node at its start, at its end, start, middle, end, their heights, length; then of each node: number, `Junction` | arms << 8 |
///   outside << 16, place, height, the two roads that go first (or `u32::MAX`).
/// 6 traffic of all roads, see `Traffic::words`; with `a` = 1 + a road who drives there, see `Traffic::who`; with `a` = 0xffffffff the
///   habits of all: minutes to work, percent of trips by bus and tram, percent by car.
/// 7 vehicles with a place of their own, see `Fleet::words`.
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
                    state(city, b) | u32::from(b.mood) << 8,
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
        7 => (city.state.fleet).words(&city.state.roads, &city.land, &city.state.transit, out),
        8 => city.state.transit.words(&city.state.roads, out),
        3 => view(city, a, out),
        4 => about(city, a, out),
        5 => {
            let news = &city.state.news;
            let first = news.count - news.items.len() as u32;
            for (i, n) in news.items.iter().enumerate() {
                let number = first + i as u32 + 1;
                if number > a {
                    let at = n.at.unwrap_or_default();
                    out.extend([
                        number,
                        u32::from(n.code) | u32::from(n.about) << 8,
                        n.tick / crate::DAY,
                        u32::from(n.at.is_some()),
                    ]);
                    put(out, at);
                    out.push(n.n.to_bits());
                }
            }
        }
        9 => out.extend(
            city.state
                .economy
                .past
                .iter()
                .flatten()
                .map(|v| v.to_bits()),
        ),
        14 => books(city, out),
        15 => state_of(city, out),
        16 => {
            for p in city
                .state
                .services
                .posts
                .get(a as usize)
                .into_iter()
                .flatten()
            {
                let at = city
                    .state
                    .buildings
                    .list
                    .get(p.building as usize)
                    .and_then(Option::as_ref);
                out.extend([p.building, p.used.to_bits(), p.gives.to_bits()]);
                put(out, at.map_or(V2::default(), |b| b.at));
            }
        }
        17 => {
            out.push(CATALOG.len() as u32);
            for i in &CATALOG {
                out.extend([
                    i.cost.to_bits(),
                    i.upkeep.to_bits(),
                    u32::from(i.jobs),
                    i.service.map_or(0, |s| s as u32 + 1),
                ]);
                out.extend([i.gives, i.reach, i.smoke, i.din, i.lift].map(f32::to_bits));
            }
            out.push(POLICIES.len() as u32);
            for p in &POLICIES {
                out.push(p.cost.to_bits());
                out.extend(p.moods.map(f32::to_bits));
            }
            out.push(LOANS.len() as u32);
            LOANS
                .iter()
                .for_each(|l| out.extend([l.0, l.1, l.2].map(f32::to_bits)));
        }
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
        18 => {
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
        19 => {
            let level = match a {
                0 => flood(city),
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

/// Bits: 1 without power, 2 without water, 4 homes that nobody lives in, 8 burning, 16 a ruin, 32 under water, 64 without heat it needs.
fn state(city: &City, b: &Building) -> u32 {
    let s = &city.state;
    let lacks = |service| s.services.at(service, b.road) < 0.5;
    u32::from(lacks(Service::Power))
        | u32::from(lacks(Service::Water)) << 1
        | u32::from(b.homes > 0 && b.people == 0 && b.built >= 1.0) << 2
        | u32::from(b.fire > 0 && b.fire < RUIN) << 3
        | u32::from(b.fire == RUIN) << 4
        | u32::from(s.trouble.wet(b.at)) << 5
        | u32::from(city.view().snow > 0.0 && lacks(Service::Heat)) << 6
}

/// A byte for each 16 m, four to a word, rows from the north west: 0 bad or none to 255 good or much. Views: 0 power, 1 water, 2 waste and
/// sewage, 3 worth of the land, 4 mood, 5 clean air, 6 quiet, 7 fire, 8 police (and how safe it is), 9 health, 10 schools, 11 leisure and
/// culture, 12 buses and trams, 13 free roads, 14 how dense, 15 level. Where a view has nothing to say (no road, no building) it is 0.
fn view(city: &City, which: u32, out: &mut Vec<u32>) {
    let s = &city.state;
    let mut all = vec![0_u8; SIDE * SIDE];
    let field =
        |f: &crate::fields::Field| -> Vec<u8> { f.0.iter().map(|v| (v >> 4) as u8).collect() };
    let bad = |f: &crate::fields::Field| -> Vec<u8> {
        f.0.iter().map(|v| (255 - (v >> 4) as u8).max(1)).collect()
    };
    let mean = |list: &[Service], road: u32| {
        let sum: f32 = list.iter().map(|&k| s.services.at(k, road)).sum();
        255.0 * sum / list.len() as f32
    };
    let services: &[Service] = match which {
        0 => &[Service::Power],
        1 => &[Service::Water],
        2 => &[Service::Waste, Service::Sewage],
        7 => &[Service::Fire],
        8 => &[Service::Police],
        9 => &[Service::Health],
        10 => &[Service::School, Service::High, Service::University],
        11 => &[Service::Leisure, Service::Culture],
        12 => &[Service::Transit],
        _ => &[],
    };
    match which {
        3 => all = field(&s.fields.value),
        5 => all = bad(&s.fields.smoke),
        6 => all = bad(&s.fields.noise),
        4 | 14 | 15 => {
            for (_, b) in s
                .buildings
                .each()
                .filter(|(_, b)| b.built >= 1.0 && b.item == 0)
            {
                let area = f32::from(b.wide) * f32::from(b.deep);
                let v = match which {
                    4 => 1.0 + 2.5 * f32::from(b.mood),
                    14 => (18.0 * f32::from(b.people + b.jobs) / area).min(255.0),
                    _ => 51.0 * f32::from(b.level),
                } as u8;
                let (w, d) = (f32::from(b.wide) * 4.0, f32::from(b.deep) * 4.0);
                for (x, z) in [
                    (0.0, 0.0),
                    (0.7, 0.7),
                    (-0.7, 0.7),
                    (0.7, -0.7),
                    (-0.7, -0.7),
                ] {
                    let i = cell(b.at + b.back.right() * (w * x) + b.back * (d * z));
                    all[i] = all[i].max(v).max(1);
                }
            }
        }
        0..=13 => {
            // What a road has, its plots have too.
            for (id, r) in s.roads.each() {
                let v = if which == 13 {
                    255.0 * (1.0 - r.load / 1.5).clamp(0.0, 1.0)
                } else {
                    mean(services, id)
                } as u8;
                let parts = 1 + (r.length / 8.0) as usize;
                for k in 0..=parts {
                    let i = cell(crate::roads::at(&r.curve, k as f32 / parts as f32));
                    all[i] = all[i].max(v).max(1);
                }
                for p in city
                    .strips
                    .get(id as usize)
                    .into_iter()
                    .flat_map(|s| &s.plots)
                    .filter(|p| p.fit && which != 13)
                {
                    let i = cell(p.at);
                    all[i] = all[i].max(v).max(1);
                }
            }
        }
        _ => {}
    }
    out.extend(
        all.chunks_exact(4)
            .map(|c| u32::from_le_bytes([c[0], c[1], c[2], c[3]])),
    );
}

/// Number, wide | deep << 8 | item << 16 | zone << 24, level | `state` << 8, mood; people, room, workers, jobs; four ages; went to high
/// school, to university; worth of the land, smoke, noise, crime (0 to 255); minutes to work, to shops; what the next level asks for: mood,
/// worth, percent schooled in the city; for a thing of the catalogue who comes and for how many it is enough (else 0), coins a month; place;
/// then how many reasons, and each: `Reason`, points. The mood goes towards 52 and the sum of all reasons.
fn about(city: &City, id: u32, out: &mut Vec<u32>) {
    let s = &city.state;
    let Some(Some(b)) = s.buildings.list.get(id as usize) else {
        return;
    };
    out.extend([
        id,
        u32::from_le_bytes([b.wide, b.deep, b.item, b.zone]),
        u32::from(b.level) | state(city, b) << 8,
        u32::from(b.mood),
        u32::from(b.people),
        u32::from(b.room()),
        u32::from(b.workers),
        u32::from(b.jobs),
    ]);
    out.extend(b.folk.ages.map(u32::from));
    out.extend([u32::from(b.folk.high), u32::from(b.folk.learned)]);
    let f = &s.fields;
    out.extend([&f.value, &f.smoke, &f.noise, &f.crime].map(|f| f.get(b.at).to_bits()));
    for all in [&s.services.minutes, &s.services.shops] {
        out.push(u32::from(all.get(b.road as usize).copied().unwrap_or(0)));
    }
    let (mood, worth, schooled) = needs::asks(b.zone(), b.level);
    out.extend([mood, worth, schooled].map(f32::to_bits));
    let post = b.thing().and_then(|i| i.service).and_then(|k| {
        s.services.posts[k as usize]
            .iter()
            .find(|p| p.building == id)
    });
    out.extend(post.map_or([0; 2], |p| [p.used.to_bits(), p.gives.to_bits()]));
    out.push(
        b.thing()
            .map_or(0.0, |i| {
                i.upkeep
                    * s.economy.budget[i.service.map_or(crate::buildings::ROADS, |s| s as usize)]
            })
            .to_bits(),
    );
    put(out, b.at);
    // A thing of the catalogue has no opinions, only what it lacks.
    let mind = needs::mind(&city.view(), b).sorted();
    out.push(mind.count as u32);
    for (reason, points) in &mind.list[..mind.count] {
        out.extend([*reason as u32, points.to_bits()]);
    }
}

/// Last month's income (`Books`: 8) and expenses (18), then the same as a month would be now, budgets (15, 1 is usual); policies in force as
/// bits, months that the ministry stays, months without money; how many loans, and each: coins left, coins a month.
fn books(city: &City, out: &mut Vec<u32>) {
    let s = &city.state;
    let e = &s.economy;
    let now = e.count(&s.buildings, &s.roads, &s.policies);
    for b in [&e.books, &now] {
        out.extend(b.income.map(f32::to_bits));
        out.extend(b.expenses.map(f32::to_bits));
    }
    out.extend(e.budget.map(f32::to_bits));
    out.extend([
        s.policies.0,
        u32::from(e.ministry),
        u32::from(e.red),
        e.loans.len() as u32,
    ]);
    for l in &e.loans {
        out.extend([l.left.to_bits(), l.rate.to_bits()]);
    }
}

/// All f32. 0 mood, 1 clean air, 2 schooled, 3 studied, 4 crime, 5 worth of the land, 6 percent without work, 7 people without power, 8 water,
/// 9 heat, 10 percent of power from wind and sun, 11 minutes to work; 12 four ages; 16 people who can work and 19 jobs, by schooling; 22 share
/// of those jobs filled; 25 shops for people, 26 people for shops, 27 ways for goods (1 is enough); 28 room in homes; 29 this month: came, born,
/// died, left; 33 charge of the batteries, 34 what they hold; 35 days of heat left, 36 metres of flood; 37 for each zone the three largest parts
/// of its wish: `Reason`, share; 67 for each service: need, made, got, how much a town of this size expects it, 0..1.
fn state_of(city: &City, out: &mut Vec<u32>) {
    let s = &city.state;
    let e = &s.economy;
    let mut f = |v: f32| out.push(v.to_bits());
    [
        e.happy,
        e.air,
        e.schooled,
        e.learned,
        e.crime,
        e.value,
        100.0 * e.idle,
    ]
    .into_iter()
    .for_each(&mut f);
    [e.dark, e.dry, e.cold]
        .into_iter()
        .for_each(|v| f(v as f32));
    [e.clean, s.traffic.habits()[0]]
        .into_iter()
        .for_each(&mut f);
    e.ages
        .iter()
        .chain(&e.hands)
        .chain(&e.asked)
        .for_each(|&v| f(v as f32));
    e.fill.into_iter().for_each(&mut f);
    [e.shopping, e.customers, e.trade, e.room as f32]
        .into_iter()
        .for_each(&mut f);
    [e.came, e.born, e.died, e.left.iter().sum()]
        .into_iter()
        .for_each(|v| f(v as f32));
    let today = s.tick / crate::DAY;
    let water = s
        .trouble
        .level
        .max(s.story.rule(crate::scenario::Rule::Water));
    [
        s.services.charge,
        s.services.store,
        s.trouble.hot_until.saturating_sub(today) as f32,
        water,
    ]
    .into_iter()
    .for_each(&mut f);
    for (reason, share) in e.why[1..].iter().flatten() {
        f(f32::from(*reason));
        f(*share);
    }
    for service in ALL_SERVICES {
        let sum = &s.services.sums[service as usize];
        [sum.need, sum.made, sum.got, expected(service, e.people)]
            .into_iter()
            .for_each(&mut f);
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
