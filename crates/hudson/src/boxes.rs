//! The boxes of the landmarks: bridges, decks, cables, and erasers for what a model replaces.

use crate::city::{Hit, deeper, slab, walk};
use crate::maths::sqrt;
use netplay::glam::{Quat, Vec3};

const MAGIC: u32 = 0x314C_594E;
/// Most boxes; more is refused.
pub const MOST: usize = 4096;
/// Words of one box.
const WORDS: usize = 11;
/// The top carries an aircraft.
const CARRIES: u32 = 1;
/// Not a solid: takes the buildings in it away.
const ERASER: u32 = 2;

/// Cells a side of the map's grid, `CELL` metres each; what lies beyond is listed at the edge.
const CELLS: usize = 160;
const CELL: f32 = 256.0;
const HALF: f32 = CELLS as f32 * CELL / 2.0;
/// A box over more cells than this is not listed but always looked at.
const SPREAD: usize = 64;
/// Numbers beyond this are refused.
const FAR: f32 = 1.0e6;

#[derive(Clone, Copy)]
struct Solid {
    at: Vec3,
    half: Vec3,
    /// Box axes to world.
    rot: Quat,
    flags: u32,
    min: Vec3,
    max: Vec3,
}

impl Solid {
    fn read(bytes: &[u8]) -> Option<Self> {
        let word = |i: usize| *bytes[i * 4..].first_chunk::<4>().unwrap_or(&[0xff; 4]);
        let mut v = [0.0_f32; WORDS - 1];
        for (i, v) in v.iter_mut().enumerate() {
            *v = f32::from_le_bytes(word(i));
            if !v.is_finite() || v.abs() > FAR {
                return None;
            }
        }
        let at = Vec3::new(v[0], v[1], v[2]);
        let half = Vec3::new(v[3], v[4], v[5]);
        let length = sqrt(v[6] * v[6] + v[7] * v[7] + v[8] * v[8] + v[9] * v[9]);
        if half.min_element() < 0.0 || length < 0.5 {
            return None;
        }
        let rot = Quat::from_xyzw(v[6], v[7], v[8], v[9]) * (1.0 / length);
        let reach = (rot * Vec3::X).abs() * half.x
            + (rot * Vec3::Y).abs() * half.y
            + (rot * Vec3::Z).abs() * half.z;
        Some(Self {
            at,
            half,
            rot,
            flags: u32::from_le_bytes(word(WORDS - 1)),
            min: at - reach,
            max: at + reach,
        })
    }

    /// A place in the box's own axes.
    fn local(&self, p: Vec3) -> Vec3 {
        self.rot.conjugate() * (p - self.at)
    }

    fn contact(&self, p: Vec3, radius: f32) -> Option<Hit> {
        let local = self.local(p);
        let off = local - local.clamp(-self.half, self.half);
        let square = off.length_squared();
        let (normal, depth) = if square > 1e-8 {
            let distance = sqrt(square);
            if distance >= radius {
                return None;
            }
            (off / distance, radius - distance)
        } else {
            // Inside: out through the nearest face.
            let gap = self.half - local.abs();
            let axis = if gap.x <= gap.y && gap.x <= gap.z {
                Vec3::X
            } else if gap.y <= gap.z {
                Vec3::Y
            } else {
                Vec3::Z
            };
            let side = if local.dot(axis) < 0.0 { -axis } else { axis };
            (side, gap.dot(axis) + radius)
        };
        let normal = self.rot * normal;
        Some(Hit {
            normal,
            depth,
            roof: self.flags & CARRIES != 0 && normal.y > 0.7,
        })
    }

    /// Height of the top over a place, if it can be stood on.
    fn top(&self, x: f32, z: f32) -> Option<f32> {
        let up = self.rot * Vec3::Y;
        if self.flags & CARRIES == 0 || up.y <= 0.7 {
            return None;
        }
        let middle = self.at + up * self.half.y;
        let y = middle.y - (up.x * (x - middle.x) + up.z * (z - middle.z)) / up.y;
        let local = self.local(Vec3::new(x, y, z));
        (local.x.abs() <= self.half.x && local.z.abs() <= self.half.z).then_some(y)
    }
}

pub(crate) struct Boxes {
    list: Vec<Solid>,
    /// Where the list of each cell begins in `entries`, and one more for the end.
    start: Vec<u32>,
    entries: Vec<u16>,
    wide: Vec<u16>,
}

/// The cell of a number along x or z, those beyond at the edge.
fn cell(v: f32) -> usize {
    (((v + HALF) / CELL) as i32).clamp(0, CELLS as i32 - 1) as usize
}

fn cells(b: &Solid) -> (usize, usize, usize, usize) {
    (cell(b.min.x), cell(b.max.x), cell(b.min.z), cell(b.max.z))
}

impl Boxes {
    pub fn new() -> Self {
        Self {
            list: Vec::with_capacity(MOST),
            start: vec![0; CELLS * CELLS + 1],
            entries: vec![0; MOST * SPREAD],
            wide: Vec::with_capacity(MOST),
        }
    }

    /// Replaces the boxes with those of a file. False: broken, and nothing changed.
    pub fn take(&mut self, bytes: &[u8]) -> bool {
        let head = |i: usize| {
            bytes
                .get(i * 4..)
                .and_then(<[u8]>::first_chunk)
                .map(|w| u32::from_le_bytes(*w))
        };
        let (Some(MAGIC), Some(count)) = (head(0), head(1)) else {
            return false;
        };
        let count = count as usize;
        if count > MOST || bytes.len() != 8 + count * WORDS * 4 {
            return false;
        }
        let records = || {
            bytes[8..]
                .as_chunks::<{ WORDS * 4 }>()
                .0
                .iter()
                .map(|r| r.as_slice())
        };
        if records().any(|r| Solid::read(r).is_none()) {
            return false;
        }
        self.list.clear();
        self.list.extend(records().filter_map(Solid::read));
        self.index();
        true
    }

    /// Lists the boxes by the cells they reach into.
    fn index(&mut self) {
        self.wide.clear();
        self.start.fill(0);
        for (i, b) in self.list.iter().enumerate() {
            let (a, c, d, e) = cells(b);
            if (c - a + 1) * (e - d + 1) > SPREAD {
                self.wide.push(i as u16);
                continue;
            }
            for row in d..=e {
                for column in a..=c {
                    self.start[row * CELLS + column] += 1;
                }
            }
        }
        let mut end = 0;
        for s in &mut self.start {
            end += *s;
            *s = end;
        }
        // Filled from the back, which leaves every start where its list begins.
        for (i, b) in self.list.iter().enumerate().rev() {
            let (a, c, d, e) = cells(b);
            if (c - a + 1) * (e - d + 1) > SPREAD {
                continue;
            }
            for row in d..=e {
                for column in a..=c {
                    let s = &mut self.start[row * CELLS + column];
                    *s -= 1;
                    self.entries[*s as usize] = i as u16;
                }
            }
        }
    }

    fn listed(&self, column: usize, row: usize) -> impl Iterator<Item = &Solid> {
        let at = row * CELLS + column;
        self.entries[self.start[at] as usize..self.start[at + 1] as usize]
            .iter()
            .map(|&i| &self.list[usize::from(i)])
    }

    fn wide(&self) -> impl Iterator<Item = &Solid> {
        self.wide.iter().map(|&i| &self.list[usize::from(i)])
    }

    /// Whether a building that begins here is left out.
    pub fn erases(&self, x: f32, z: f32) -> bool {
        self.listed(cell(x), cell(z)).chain(self.wide()).any(|b| {
            if b.flags & ERASER == 0 || x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z {
                return false;
            }
            // The upright line through the place meets the box.
            let back = b.rot.conjugate();
            let from = b.local(Vec3::new(x, b.at.y, z));
            let (up, far) = (back * Vec3::Y, b.half.length() + 1.0);
            slab(from - up * far, up, -b.half, b.half, 2.0 * far).is_some()
        })
    }

    pub fn hit(&self, at: Vec3, radius: f32, best: &mut Option<Hit>) {
        let mut test = |b: &Solid| {
            if b.flags & ERASER == 0
                && at.cmpgt(b.min - radius).all()
                && at.cmplt(b.max + radius).all()
                && let Some(hit) = b.contact(at, radius)
            {
                deeper(best, hit);
            }
        };
        for row in cell(at.z - radius)..=cell(at.z + radius) {
            for column in cell(at.x - radius)..=cell(at.x + radius) {
                self.listed(column, row).for_each(&mut test);
            }
        }
        self.wide().for_each(&mut test);
    }

    /// Raises `height` to the highest top over the place that is not above `limit`.
    pub fn floor(&self, x: f32, z: f32, limit: f32, height: &mut Option<f32>) {
        for b in self.listed(cell(x), cell(z)).chain(self.wide()) {
            if b.flags & ERASER == 0
                && let Some(top) = b.top(x, z)
                && top <= limit
                && height.is_none_or(|h| top > h)
            {
                *height = Some(top);
            }
        }
    }

    /// Shortens `best` to the first box along the ray.
    pub fn ray(&self, from: Vec3, dir: Vec3, best: &mut f32) {
        let test = |b: &Solid, best: &mut f32| {
            if b.flags & ERASER != 0 || slab(from, dir, b.min, b.max, *best).is_none() {
                return;
            }
            let back = b.rot.conjugate();
            if let Some((t, _)) = slab(b.local(from), back * dir, -b.half, b.half, *best) {
                *best = best.min(t);
            }
        };
        self.wide().for_each(|b| test(b, best));
        if self.list.len() == self.wide.len() {
            return;
        }
        let corner = (from.x + HALF, from.z + HALF);
        walk(corner, dir, CELL, 0.0, *best, |column, row, enter, _| {
            if enter > *best {
                return false;
            }
            let edge = |i: i32| i.clamp(0, CELLS as i32 - 1) as usize;
            for b in self.listed(edge(column), edge(row)) {
                test(b, best);
            }
            true
        });
    }
}
