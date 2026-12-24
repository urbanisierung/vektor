//! Plots of 8 m along the roads, five deep, and the zones painted over the land. Plots follow from roads and are never saved;
//! zones lie in a raster of their own, so roads can change under them.
use crate::PLAY;
use crate::land::Land;
use crate::maths::{V2, v2};
use crate::roads::{self, KINDS, PAVEMENT, Roads, Segment, form};

pub const PLOT: f32 = 8.0;
pub const DEEP: usize = 5;
const RASTER: usize = 1024;
const STEP: f32 = 4.0;

#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Zone {
    None = 0,
    Houses = 1,
    Flats = 2,
    Shops = 3,
    Offices = 4,
    Industry = 5,
}
impl Zone {
    pub fn from(v: u8) -> Self {
        [
            Self::None,
            Self::Houses,
            Self::Flats,
            Self::Shops,
            Self::Offices,
            Self::Industry,
        ]
        .get(v as usize)
        .copied()
        .unwrap_or(Self::None)
    }
}

/// `place` 0 along the road, from its start; `row` away from it.
#[derive(Clone, Copy, Debug)]
pub struct Plot {
    pub at: V2,
    /// Away from the road.
    pub back: V2,
    /// Nothing is in the way: water, slope, another road or plot.
    pub fit: bool,
    pub taken: bool,
}
/// Both sides of one road: `plots[side * places * DEEP + place * DEEP + row]`; side 0 is to the right.
#[derive(Clone, Default)]
pub struct Strip {
    pub places: usize,
    pub plots: Vec<Plot>,
}
impl Strip {
    pub fn get(&self, side: usize, place: usize, row: usize) -> &Plot {
        &self.plots[(side * self.places + place) * DEEP + row]
    }
}

pub struct Zones(pub Vec<u8>);
impl Default for Zones {
    fn default() -> Self {
        Self(vec![0; RASTER * RASTER])
    }
}
impl Zones {
    fn at(p: V2) -> Option<usize> {
        let (i, j) = ((p.x + PLAY) / STEP, (p.z + PLAY) / STEP);
        let inside = i >= 0.0 && j >= 0.0 && i < RASTER as f32 && j < RASTER as f32;
        inside.then(|| j as usize * RASTER + i as usize)
    }
    pub fn get(&self, p: V2) -> Zone {
        Self::at(p).map_or(Zone::None, |i| Zone::from(self.0[i]))
    }
    /// One plot, whichever way it is turned. What was there goes to `before`: cell, zone.
    pub fn paint(&mut self, p: V2, zone: Zone, before: &mut Vec<(u32, u8)>) {
        for (dx, dz) in [(0.0, 0.0), (STEP, 0.0), (0.0, STEP), (STEP, STEP)] {
            if let Some(i) = Self::at(p + v2(dx - 2.0, dz - 2.0)) {
                if self.0[i] != zone as u8 {
                    before.push((i as u32, self.0[i]));
                }
                self.0[i] = zone as u8;
            }
        }
    }
    /// One cell; returns where it lies.
    pub(crate) fn put(&mut self, cell: u32, zone: u8) -> V2 {
        self.0[cell as usize] = zone;
        let at = |i: usize| (i as f32 + 0.5) * STEP - PLAY;
        v2(at(cell as usize % RASTER), at(cell as usize / RASTER))
    }
}

/// Lays out one road. `strips` are those of all roads: older ones keep their plots.
pub fn lay(
    id: u32,
    roads: &Roads,
    strips: &[Strip],
    land: &Land,
    taken: impl Fn(V2) -> bool,
) -> Strip {
    match roads.segments.get(id as usize) {
        Some(Some(road)) if road.ground() => lay_beside(id, road, roads, strips, land, taken),
        _ => Strip::default(),
    }
}
/// The same for a road that need not be there yet: then `id` is higher than all others.
pub fn lay_beside(
    id: u32,
    road: &Segment,
    roads: &Roads,
    strips: &[Strip],
    land: &Land,
    taken: impl Fn(V2) -> bool,
) -> Strip {
    let kind = &KINDS[road.kind as usize];
    let places = (road.length / PLOT) as usize;
    if !kind.frontage || places == 0 {
        return Strip::default();
    }
    let reach = PLOT * DEEP as f32 + 40.0;
    let (low, high) = roads::bounds(&road.curve, reach);
    // Each with the room that it needs, and the box around that.
    let others: Vec<_> = roads
        .near(low, high)
        .filter(|(o, s)| *o != id && s.form != form::TUNNEL)
        .map(|(o, s)| {
            let clear = s.half() + PAVEMENT + PLOT * 0.45;
            (o, s, clear, roads::bounds(&s.curve, clear))
        })
        .collect();
    let older: Vec<V2> = others
        .iter()
        .filter(|(o, ..)| *o < id)
        .filter_map(|(o, ..)| strips.get(*o as usize))
        .flat_map(|s| s.plots.iter().filter(|p| p.fit).map(|p| p.at))
        .filter(|p| p.x > low.x && p.z > low.z && p.x < high.x && p.z < high.z)
        .collect();
    // Even steps along the curve, whatever t does.
    let line = roads::line(&road.curve);
    let along = |far: f32| {
        let mut left = far;
        for (i, w) in line.windows(2).enumerate() {
            let step = (w[1] - w[0]).length();
            if left <= step || i + 2 == line.len() {
                return ((i as f32 + left / step.max(1e-6)) / (line.len() - 1) as f32).min(1.0);
            }
            left -= step;
        }
        1.0
    };
    let margin = (road.length - places as f32 * PLOT) / 2.0;
    let mut plots: Vec<Plot> = Vec::with_capacity(2 * places * DEEP);
    for side in 0..2 {
        for place in 0..places {
            let t = along(margin + (place as f32 + 0.5) * PLOT);
            let ahead = roads::way(&road.curve, t);
            let back = if side == 0 {
                ahead.right()
            } else {
                ahead.right() * -1.0
            };
            let mut open = true;
            for row in 0..DEEP {
                let off = kind.width / 2.0 + PAVEMENT + (row as f32 + 0.5) * PLOT;
                let p = roads::at(&road.curve, t) + back * off;
                let slope = (land.height(p.x + 4.0, p.z) - land.height(p.x - 4.0, p.z)).abs()
                    + (land.height(p.x, p.z + 4.0) - land.height(p.x, p.z - 4.0)).abs();
                open = open
                    && p.x.abs() < PLAY
                    && p.z.abs() < PLAY
                    && slope < 2.6
                    && !land.wet(p.x, p.z)
                    && others.iter().all(|(_, o, clear, (low, high))| {
                        let out = p.x < low.x || p.z < low.z || p.x > high.x || p.z > high.z;
                        out || roads::nearest(&o.curve, p).1 > *clear
                    })
                    // Inside of a bend a road comes near itself.
                    && roads::nearest(&road.curve, p).1 > off - 1.0
                    && !older.iter().chain(plots.iter().filter(|q| q.fit).map(|q| &q.at)).any(
                        |q| {
                            let d = *q - p;
                            d.dot(d) < (PLOT * 0.8) * (PLOT * 0.8)
                        },
                    );
                plots.push(Plot {
                    at: p,
                    back,
                    fit: open,
                    taken: open && taken(p),
                });
            }
        }
    }
    Strip { places, plots }
}
