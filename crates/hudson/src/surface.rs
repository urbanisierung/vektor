//! What covers the ground of a tile, every four metres: the map's areas and runways, cut out as the picture has them.

use crate::city::{RUNWAY, SECTIONS, TILE};
use crate::maths::sqrt;

/// Cells a side, each `CELL` metres.
pub const CELLS: usize = 256;
const CELL: f32 = TILE / CELLS as f32;
/// Kinds of road, `ROAD` in packages/newyork/tool/build.py.
const RUNWAYS: [u8; 2] = [11, 12];
/// The first section of the roads and of the areas in a tile.
const ROADS: usize = 9;
const AREAS: usize = 14;

type Point = (f32, f32);

/// A runway's middle line from end to end by the map, x and z.
pub type Runway = (Point, Point);
/// New York's: a tile holds only those that begin in it. Each place has its own, `Place::runways`.
pub const NEW_YORK: [Runway; 11] = [
    // Teterboro 1/19 and 6/24.
    ((-7623.0, -12_068.0), (-7504.0, -14_198.0)),
    ((-8461.0, -12_963.0), (-7094.0, -14_187.0)),
    // LaGuardia 4/22 and 13/31.
    ((7244.0, -4350.0), (8378.0, -6156.0)),
    ((7717.0, -5808.0), (9523.0, -4673.0)),
    // Newark 4L/22R, 4R/22L and 11/29.
    ((-17_668.0, 6065.0), (-16_182.0, 2974.0)),
    ((-17_231.0, 5820.0), (-15_905.0, 3076.0)),
    ((-17_774.0, 3018.0), (-15_737.0, 3197.0)),
    // JFK 13R/31L, 13L/31R, 4L/22R and 4R/22L.
    ((12_931.0, 9065.0), (16_721.0, 11_327.0)),
    ((15_164.0, 8021.0), (17_777.0, 9581.0)),
    ((15_557.0, 11_990.0), (17_435.0, 8827.0)),
    ((16_842.0, 11_612.0), (18_148.0, 9412.0)),
];
/// Half their width.
const HALF_RUNWAY: f32 = 26.0;

/// Fills shapes by the cells where an outline begins or ends in its row, a bit each.
pub struct Brush {
    turns: Vec<[u64; CELLS / 64]>,
    /// Rows that have any.
    rows: (usize, usize),
}

/// The first line of cells' middles at or beyond a place.
fn line_at(v: f32) -> usize {
    ((v / CELL + 0.5).max(0.0) as usize).min(CELLS)
}

impl Default for Brush {
    fn default() -> Self {
        Self::new()
    }
}
impl Brush {
    pub fn new() -> Self {
        Self {
            turns: vec![[0; CELLS / 64]; CELLS],
            rows: (CELLS, 0),
        }
    }
    /// A side of the outline, metres from the tile's corner.
    fn side(&mut self, a: Point, b: Point) {
        let (a, b) = if a.1 <= b.1 { (a, b) } else { (b, a) };
        let (first, end) = (line_at(a.1), line_at(b.1));
        if first == end {
            return;
        }
        self.rows = (self.rows.0.min(first), self.rows.1.max(end));
        let slope = (b.0 - a.0) / (b.1 - a.1);
        for (row, turns) in self.turns.iter_mut().enumerate().take(end).skip(first) {
            let column = line_at(a.0 + ((row as f32 + 0.5) * CELL - a.1) * slope);
            if column < CELLS {
                turns[column / 64] ^= 1 << (column % 64);
            }
        }
    }
    /// A strip along a line.
    fn strip(&mut self, a: Point, b: Point, half: f32, out: &mut [u8]) {
        let (dx, dz) = (b.0 - a.0, b.1 - a.1);
        let long = sqrt(dx * dx + dz * dz).max(0.01);
        let (x, z) = (-dz / long * half, dx / long * half);
        let corners = [
            (a.0 + x, a.1 + z),
            (b.0 + x, b.1 + z),
            (b.0 - x, b.1 - z),
            (a.0 - x, a.1 - z),
        ];
        for i in 0..4 {
            self.side(corners[i], corners[(i + 1) % 4]);
        }
        self.fill(out, RUNWAY);
    }
    fn fill(&mut self, out: &mut [u8], kind: u8) {
        for row in self.rows.0..self.rows.1 {
            let mut carry = 0_u64;
            for (i, word) in self.turns[row].iter_mut().enumerate() {
                let mut inside = core::mem::take(word);
                for shift in [1, 2, 4, 8, 16, 32] {
                    inside ^= inside << shift;
                }
                inside ^= carry;
                carry = 0_u64.wrapping_sub(inside >> 63);
                let cells = &mut out[row * CELLS + i * 64..][..64];
                if inside == u64::MAX {
                    cells.fill(kind);
                    continue;
                }
                while inside != 0 {
                    cells[inside.trailing_zeros() as usize] = kind;
                    inside &= inside - 1;
                }
            }
        }
        self.rows = (CELLS, 0);
    }
}

/// Walks lines of points as they lie in a tile: all x, then all z, each the difference from the one before.
struct Walk<'a> {
    points: &'a [u8],
    next: usize,
    first: (i16, i16),
    now: (i16, i16),
}
fn word(section: &[u8], i: usize) -> Option<u16> {
    let n = section.len() / 2;
    Some(u16::from_le_bytes([
        *section[..n].get(i)?,
        *section.get(n + i)?,
    ]))
}
impl<'a> Walk<'a> {
    fn new(points: &'a [u8]) -> Self {
        Self {
            points,
            next: 0,
            first: (0, 0),
            now: (0, 0),
        }
    }
    fn point(&mut self, begins: bool) -> Option<Point> {
        let half = self.points.len() / 4;
        if self.next >= half {
            return None;
        }
        if begins {
            self.now = self.first;
        }
        self.now.0 = (self.now.0).wrapping_add(word(self.points, self.next)? as i16);
        self.now.1 = (self.now.1).wrapping_add(word(self.points, half + self.next)? as i16);
        if begins {
            self.first = self.now;
        }
        self.next += 1;
        Some((f32::from(self.now.0) * 0.125, f32::from(self.now.1) * 0.125))
    }
}

/// Paints a tile that `Shapes::read` has found good; `corner` is its place. None: broken.
pub fn paint(
    bytes: &[u8],
    corner: Point,
    runways: &[Runway],
    brush: &mut Brush,
    out: &mut [u8],
) -> Option<()> {
    out.fill(0);
    let mut sections = [&bytes[..0]; SECTIONS];
    let mut at = (1 + sections.len()) * 4;
    for (i, section) in sections.iter_mut().enumerate() {
        let len = u32::from_le_bytes(*bytes.get((1 + i) * 4..)?.first_chunk()?) as usize;
        *section = bytes.get(at..at.checked_add(len)?)?;
        at += len;
    }
    let [rings, sizes, points, kinds] = *sections[AREAS..].first_chunk()?;
    let (mut ring, mut walk) = (0, Walk::new(points));
    for (area, &kind) in kinds.iter().enumerate() {
        for _ in 0..word(rings, area)? {
            let size = word(sizes, ring)?;
            ring += 1;
            let mut ends: Option<(Point, Point)> = None;
            for k in 0..size {
                let p = walk.point(k == 0)?;
                if let Some((first, last)) = ends {
                    brush.side(last, p);
                    ends = Some((first, p));
                } else {
                    ends = Some((p, p));
                }
            }
            if let Some((first, last)) = ends {
                brush.side(last, first);
            }
        }
        brush.fill(out, kind);
    }
    for &(a, b) in runways {
        let place = |p: Point| (p.0 - corner.0, p.1 - corner.1);
        let (a, b) = (place(a), place(b));
        let away = |a: f32, b: f32| a.max(b) < -40.0 || a.min(b) > TILE + 40.0;
        if !away(a.0, b.0) && !away(a.1, b.1) {
            brush.strip(a, b, HALF_RUNWAY, out);
        }
    }
    let [sizes, points, kinds, _, widths] = *sections[ROADS..].first_chunk()?;
    // Taxiways, and what the map has besides.
    if !kinds.iter().any(|kind| RUNWAYS.contains(kind)) {
        return Some(());
    }
    let mut walk = Walk::new(points);
    for (road, kind) in kinds.iter().enumerate() {
        let half = f32::from(*widths.get(road)?) * 0.125;
        let mut last: Option<Point> = None;
        for k in 0..word(sizes, road)? {
            let p = walk.point(k == 0)?;
            if let (Some(a), true) = (last, RUNWAYS.contains(kind)) {
                brush.strip(a, p, half, out);
            }
            last = Some(p);
        }
    }
    Some(())
}
