//! The maps, made by code. `make` is the same for the same number, everywhere. A map is drawn by hand as a `Design` (maps/*.rs): where
//! the water lies, how high the land is, where woods stand; rain then cuts valleys into it, and highway and railway get their beds.
//! See one from above: `cargo run --release -p wayleave --example map <number> out.ppm`.
use crate::land::{COVER_SIDE, COVER_SPACING, Land, SIDE, SPACING, area};
use crate::maths::{V2, Weave, rough, smooth, v2};
use crate::relief::{self, COARSE_STEP, Way};
use crate::{PLAY, WORLD};

mod free;
mod north;
mod south;

/// 1 to 10 belong to the scenarios, 11 to 15 to free play. Any other number is the first.
pub const COUNT: u32 = 15;

/// What lies in the ground or stands on it, for scenarios and for industry.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    Coal = 0,
    Ore = 1,
    Clay = 2,
    /// Trees that are hundreds of years old.
    OldWood = 3,
    /// A rock or a cliff one looks at.
    Rock = 4,
    /// A place to look at everything from.
    View = 5,
    Beach = 6,
    /// Good, dry, flat land.
    Meadow = 7,
    /// Where a bridge is short.
    Ford = 8,
    /// Deep water at a shore for ships.
    Haven = 9,
}
#[derive(Clone, Copy, Debug)]
pub struct Find {
    pub kind: Kind,
    pub at: V2,
    pub radius: f32,
}

pub struct Map {
    pub name: &'static str,
    pub land: Land,
    /// The highway from the border of the part to build on to its first end inside.
    pub entry: [V2; 2],
    pub place: Place,
}
/// What a map says of itself.
pub struct Place {
    /// The highway from the rim of the world to `entry[0]`, and the railway from the rim to where a station may stand. Their beds lie
    /// ready. Empty: none.
    pub highway: Vec<V2>,
    pub railway: Vec<V2>,
    /// Where the wind blows to on most days, metres a second.
    pub wind: V2,
    pub finds: Vec<Find>,
    /// Rivers, and how fast they flow along where they are 50 m from the middle to the bank, metres a second.
    pub rivers: Vec<(Way, f32)>,
    /// How high the hills beyond the map are, by bearing: from north on, clockwise, every 45 degrees. And from where on snow lies.
    pub horizon: [f32; 8],
    pub snow: f32,
    /// Good ground for what a scenario is about, by name.
    pub places: Vec<(&'static str, V2)>,
}
impl Place {
    pub fn named(&self, name: &str) -> Option<V2> {
        self.places.iter().find(|p| p.0 == name).map(|p| p.1)
    }
    /// How the water flows at a place, metres a second. Lakes and the sea stand still.
    pub fn flow(&self, p: V2) -> V2 {
        let mut out = V2::default();
        for (way, fast) in &self.rivers {
            let part = smooth(140.0, 40.0, way.off(p));
            if part > 0.0 {
                let (along, half) = way.runs(p);
                // What flows through a wide place takes its time.
                let own = along * (fast * (50.0 / half.max(25.0)).min(1.4));
                out = out + (own - out) * part;
            }
        }
        out
    }
}

/// How a place on a map is drawn. All lengths in metres.
struct Design {
    name: &'static str,
    seed: u32,
    /// From the shore, below 0 in water. Drawn every 32 m: nothing narrower than 40.
    shore: Box<dyn Fn(V2) -> f32>,
    /// How high the land is before it rains, given how far the water is. The shore itself is made from `bank`.
    rise: Box<dyn Fn(V2, f32) -> f32>,
    /// How wide the land takes to come up from the water: 15 is a cliff, 60 a river's bank, 250 a beach or a marsh.
    bank: Box<dyn Fn(V2) -> f32>,
    /// How deep the water gets.
    deep: f32,
    /// How much rain has done: 0 nothing, 1 old mountains.
    rain: f32,
    /// Shares of the land, 0..1: woods; sand and reeds along low shores; fields outside the part to build on.
    wood: f32,
    sand: f32,
    marsh: f32,
    farms: f32,
    /// Above it no tree stands.
    treeline: f32,
    /// More (above 0) or fewer (below 0) trees at a place, by about -1..1.
    grove: Box<dyn Fn(V2) -> f32>,
    /// From the rim inwards. The last two points lie on the border of the part to build on and inside it.
    highway: Vec<V2>,
    railway: Vec<V2>,
    wind: V2,
    finds: Vec<Find>,
    rivers: Vec<(Way, f32)>,
    places: Vec<(&'static str, V2)>,
    horizon: [f32; 8],
    snow: f32,
    /// How ragged shores are: 1 as nature makes them, 0 as people do.
    ragged: f32,
}
/// A gentle meadow without water: what a design starts from.
fn plain(name: &'static str, seed: u32) -> Design {
    Design {
        name,
        seed,
        shore: Box::new(|_| 5000.0),
        rise: Box::new(move |p, _| 14.0 + 8.0 * relief::waves(p, 1400.0, seed)),
        bank: Box::new(|_| 70.0),
        deep: 9.0,
        rain: 0.4,
        wood: 0.35,
        sand: 0.3,
        marsh: 0.4,
        farms: 0.6,
        treeline: 420.0,
        grove: Box::new(|_| 0.0),
        highway: vec![
            v2(-WORLD, -260.0),
            v2(-PLAY + 8.0, -260.0),
            v2(-1500.0, -200.0),
        ],
        railway: Vec::new(),
        wind: v2(3.0, 1.0),
        finds: Vec::new(),
        rivers: Vec::new(),
        places: Vec::new(),
        horizon: [260.0; 8],
        snow: 1500.0,
        ragged: 1.0,
    }
}
fn find(kind: Kind, x: f32, z: f32, radius: f32) -> Find {
    Find {
        kind,
        at: v2(x, z),
        radius,
    }
}

fn design(number: u32) -> Design {
    match number {
        2 => south::rush_hour(),
        3 => south::mill(),
        4 => south::high_water(),
        5 => north::last_lump(),
        6 => south::visitors(),
        7 => north::yellow_air(),
        8 => south::in_the_red(),
        9 => north::white_winter(),
        10 => north::thousand_windows(),
        11 => free::gorge(),
        12 => free::islands(),
        13 => free::delta(),
        14 => free::crater(),
        15 => free::fjord(),
        _ => south::first_street(),
    }
}

/// For `PLAY` and what lies around it: 0 inside, 1 well outside, with an edge that nobody sees as one.
fn outside(p: V2) -> f32 {
    let far = p.x.abs().max(p.z.abs()) + 520.0 * relief::waves(p, 900.0, 7);
    smooth(PLAY - 220.0, PLAY + 160.0, far)
}

/// Points every 16 m along a line of places, smooth but for the last part: that is a road of the game, and straight.
fn course(way: &[V2]) -> Vec<V2> {
    let mut line = Vec::new();
    for (k, w) in way.windows(2).enumerate() {
        let (a, b, c) = (if k == 0 { w[0] } else { way[k - 1] }, w[0], w[1]);
        let last = k + 2 == way.len();
        let d = if last { c } else { way[k + 2] };
        let steps = ((c - b).length() / 16.0).max(1.0) as usize;
        for s in 0..steps {
            let t = s as f32 / steps as f32;
            line.push(if last {
                b.lerp(c, t)
            } else {
                b + ((c - a) * t
                    + (a * 2.0 - b * 5.0 + c * 4.0 - d) * (t * t)
                    + (b * 3.0 - c * 3.0 + d - a) * (t * t * t))
                    * 0.5
            });
        }
    }
    line.extend(way.last());
    line
}
/// How high a way lies along its course: as the land, but never steeper than 5 in 100, rather through a hill than over it.
fn bed(line: &[V2], height: impl Fn(V2) -> f32) -> Vec<(V2, f32)> {
    const STEP: f32 = 0.05 * 16.0;
    let mut high: Vec<f32> = line.iter().map(|&p| height(p).max(2.5)).collect();
    let n = high.len();
    for k in 1..2 * n - 1 {
        let (i, from) = if k < n {
            (k, k - 1)
        } else {
            (2 * n - 2 - k, 2 * n - 1 - k)
        };
        high[i] = high[i].min(high[from] + STEP);
    }
    for _ in 0..40 {
        let old = high.clone();
        for i in 1..n - 1 {
            high[i] = 0.25 * old[i - 1] + 0.5 * old[i] + 0.25 * old[i + 1];
        }
    }
    line.iter().copied().zip(high).collect()
}

pub fn make(number: u32) -> Map {
    let d = design(number);
    let seed = d.seed;
    let shore = relief::draw(&*d.shore);
    let mut land = {
        let mut i = 0;
        relief::draw(|p| {
            let off = shore[i];
            i += 1;
            if off < 0.0 {
                0.0
            } else {
                // Hills are uneven before it rains, or all brooks would run side by side.
                ((d.rise)(p, off) * (1.0 + 0.16 * relief::waves(p, 330.0, seed + 91))).max(0.3)
            }
        })
    };
    let good = |f: &&Find| f.kind == Kind::Meadow;
    let iron = |land: &mut [f32]| {
        for f in d.finds.iter().filter(good) {
            relief::iron(land, &shore, f.at, f.radius);
        }
        relief::iron(land, &shore, d.highway[d.highway.len() - 1], 420.0);
    };
    iron(&mut land);
    let ways = [(course(&d.highway), 11.0), (course(&d.railway), 5.0)];
    for (line, _) in ways.iter().filter(|w| w.0.len() > 1) {
        let bed = bed(line, |p| relief::read(&land, p));
        relief::open(&mut land, &bed);
    }
    let water = relief::rain(&mut land, &shore, d.rain);
    iron(&mut land);
    let bank = relief::draw(&*d.bank);
    // How much water runs near a place, 0..1.
    let mut moist: Vec<f32> = water
        .iter()
        .map(|&w| smooth(2.5, 7.0, libm::log2f(w)))
        .collect();
    moist = {
        let n = relief::COARSE;
        let at = |i: isize| moist[i.clamp(0, (n * n) as isize - 1) as usize];
        (0..(n * n) as isize)
            .map(|i| {
                0.4 * at(i)
                    + 0.15 * (at(i - 1) + at(i + 1) + at(i - n as isize) + at(i + n as isize))
            })
            .collect()
    };

    let fine = (COARSE_STEP / SPACING) as usize;
    let (mut heights, off, bank) = (
        relief::refine(&land, fine),
        relief::refine(&shore, fine),
        relief::refine(&bank, fine),
    );
    let weave = |size: f32, by: u32| Weave::new(size, seed + by, -WORLD, SPACING, SIDE);
    let (mut mid, mut wide, mut near) = (weave(47.0, 71), weave(130.0, 72), weave(19.0, 73));
    for j in 0..SIDE {
        let z = j as f32 * SPACING - WORLD;
        for w in [&mut mid, &mut wide, &mut near] {
            w.row(z);
        }
        for i in 0..SIDE {
            let k = j * SIDE + i;
            // Shores fray by some metres; land has humps where it is high.
            let small = mid.at(i) - 0.5;
            let fray = 13.0 * small + 26.0 * (wide.at(i) - 0.5);
            let off = off[k] + d.ragged * fray;
            let bank = bank[k].max(8.0);
            heights[k] = if off < 0.0 {
                -d.deep * (1.0 - 1.0 / (1.0 + (-off / (bank * 0.5 + 14.0)).min(8.0))) - 0.01
            } else {
                let high = heights[k].max(0.4);
                let rough = (high * 0.035).min(3.0);
                let humps = rough * (small + 0.5 * (near.at(i) - 0.5));
                // The strand first, then what stands behind it.
                let strand = (off * 0.03).min(1.2);
                (strand + (high + humps - strand).max(0.0) * smooth(0.0, bank, off)).max(0.02)
            };
        }
    }
    let cover = paint(&d, &heights, &off, &bank, &moist);
    let mut land = Land::new(heights, cover);
    for (line, half) in ways {
        if line.len() > 1 {
            let bed = bed(&line, |p| land.height(p.x, p.z));
            let change = land.grade(&bed, half, |_| false);
            land.settle(&change);
        }
    }
    let end = d.highway.len();
    Map {
        name: d.name,
        entry: [d.highway[end - 2], d.highway[end - 1]],
        place: Place {
            highway: d.highway[..end - 1].to_vec(),
            railway: d.railway,
            wind: d.wind,
            finds: d.finds,
            rivers: d.rivers,
            places: d.places,
            horizon: d.horizon,
            snow: d.snow,
        },
        land,
    }
}

/// What covers the land, every 4 m: by height, slope, water and chance.
fn paint(d: &Design, heights: &[f32], off: &[f32], bank: &[f32], moist: &[f32]) -> Vec<u8> {
    let seed = d.seed;
    let fine = (COARSE_STEP / SPACING) as usize;
    let moist = relief::refine(moist, fine);
    let trees = relief::refine(
        &relief::draw(|p| {
            let clumps = 0.62 * rough(p.x / 640.0, p.z / 640.0, seed + 31)
                + 0.38 * rough(p.x / 210.0, p.z / 210.0, seed + 32);
            clumps + 0.24 * (d.grove)(p)
        }),
        fine,
    );
    let outer = relief::refine(&relief::draw(outside), fine);
    // `rough` lies around one half: this share of the land has more than its mark.
    let mark = |share: f32| 0.76 - 0.5 * share.clamp(0.0, 1.0);
    let (wooded, farmed) = (mark(d.wood), d.farms);
    let mut cover = vec![0_u8; COVER_SIDE * COVER_SIDE];
    let weave = |size: f32, by: u32| Weave::new(size, seed + by, -WORLD, COVER_SPACING, COVER_SIDE);
    let (mut edges, mut lows, mut fields) = (weave(11.0, 41), weave(170.0, 5), weave(900.0, 55));
    for (j, row) in cover.chunks_mut(COVER_SIDE).enumerate() {
        let z = j as f32 * COVER_SPACING - WORLD;
        for w in [&mut edges, &mut lows, &mut fields] {
            w.row(z);
        }
        for (i, out) in row.iter_mut().enumerate() {
            // Between four heights; those know all but the finest edges.
            let (a, b) = (i / 2, j / 2);
            let (c, e) = (i.div_ceil(2), j.div_ceil(2));
            let mid = |of: &[f32]| {
                0.25 * (of[b * SIDE + a] + of[b * SIDE + c] + of[e * SIDE + a] + of[e * SIDE + c])
            };
            // As `Land::height`: a cell is split from its first corner to its last.
            let h = if i % 2 == 1 && j % 2 == 1 {
                0.5 * (heights[b * SIDE + a] + heights[e * SIDE + c])
            } else {
                mid(heights)
            };
            if h < 0.0 {
                *out = area::WATER;
                continue;
            }
            let k = b * SIDE + a;
            let right = (k + 1).min(heights.len() - 1);
            let below = (k + SIDE).min(heights.len() - 1);
            let slope =
                v2(heights[right] - heights[k], heights[below] - heights[k]).length() / SPACING;
            let edge = edges.at(i) - 0.5;
            let off = mid(off);
            let low = lows.at(i) + 0.2 * edge;
            let flat = bank[k] > 45.0;
            if slope > 0.62 + 0.25 * edge {
                *out = area::ROCK;
            } else if h < 1.7 + 0.8 * edge && off < 40.0 + 1.2 * bank[k] && flat && low < d.sand {
                *out = area::SAND;
            } else if h < 1.9 + 0.8 * edge && flat && low > 1.0 - d.marsh {
                *out = area::MARSH;
            } else {
                let far = outer[k];
                let trees = mid(&trees) + 0.07 * mid(&moist) + 0.05 * edge
                    // Slopes are left to the woods, the best land is not.
                    + 0.22 * smooth(0.1, 0.4, slope)
                    - 0.3 * smooth(d.treeline - 60.0, d.treeline + 40.0, h);
                let tilled = far * farmed * (1.0 - smooth(0.09, 0.16, slope));
                *out = if trees > wooded + 0.12 * tilled {
                    area::WOOD
                } else if h > d.treeline + 60.0 * edge || slope > 0.42 + 0.2 * edge {
                    area::HEATH
                } else if tilled > 0.3 + 0.5 * fields.at(i) {
                    area::FARM
                } else {
                    area::GRASS
                };
            }
        }
    }
    cover
}
