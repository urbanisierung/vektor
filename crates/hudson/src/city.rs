//! What one can touch: the land, the water, the buildings around the aircraft and the landmarks' boxes.
//! The page hands over the same files that it draws (`packages/newyork/README.md`), unpacked.

use crate::boxes::Boxes;
use crate::maths::{floor, sqrt};
use crate::place::Place;
use crate::surface::{self, Brush};
use netplay::glam::Vec3;

/// Metres of one tile, and tiles a side of the whole map.
pub const TILE: f32 = 1024.0;
pub const COLUMNS: i32 = 40;
const HALF: f32 = TILE * COLUMNS as f32 / 2.0;

/// Tiles held at once: 5 by 5 around the aircraft.
pub const RING: usize = 5;
/// Cells a side of a tile's map of tops, each `CELL` metres.
const CELLS: usize = 256;
const CELL: f32 = TILE / CELLS as f32;
const MAGIC: u32 = 0x3243_594E;
pub const SECTIONS: usize = 28;
/// Sections of a tile that are read: the buildings'.
const READ: usize = 9;
/// Room of one tile; what does not fit is left out, and the tallest come first.
const BUILDINGS: usize = 4096;
const RINGS: usize = 4096;
const POINTS: usize = 28672;
/// Each tile lists its buildings by the cells of a grid, `GRID` a side, `PATCH` metres each.
/// What reaches beyond the tile is listed at the edge.
const GRID: usize = 32;
const PATCH: f32 = TILE / GRID as f32;
/// Places in the lists of one tile.
const ENTRIES: usize = 32768;
/// Heights are `i16` decimetres; nothing stands there.
const EMPTY: i16 = i16::MIN;

const LAND: usize = 1025;
const LAND_SPACING: f32 = 40.0;
const COVER: usize = 2049;
const COVER_SPACING: f32 = 20.0;
/// Bytes of the unpacked land file, the largest that is handed over.
pub const INBOX: usize = LAND * LAND * 2 + COVER * COVER;

pub const WATER: u8 = 1;
/// In the coarse map: water that no way leads to from its edge, as `markLakes` of the engine has it.
const LAKE: u8 = 129;
pub const RUNWAY: u8 = 13;

/// Of a height in the land file. Over 3276 m they wrap; no land lies as deep as those then seem to.
fn metres(high: i16) -> f32 {
    let own = i32::from(high);
    (if own < -1000 { own + 65536 } else { own }) as f32 * 0.1
}

pub struct City {
    pub place: Place,
    /// Files arrive here.
    pub inbox: Vec<u8>,
    heights: Vec<i16>,
    cover: Vec<u8>,
    /// RING * RING maps; tile (c, r) lies in slot (c mod RING, r mod RING).
    tops: Vec<i16>,
    held: [Option<(i32, i32)>; RING * RING],
    /// The exact shapes of each slot.
    shapes: Vec<Shapes>,
    boxes: Boxes,
    /// A bit for each cell of the tops map where an outline begins or ends in its row.
    turns: Vec<Turns>,
    /// What covers the ground of each slot every four metres, and whether its tile said so.
    surface: Vec<u8>,
    painted: [bool; RING * RING],
    brush: Brush,
}

type Turns = [u64; CELLS / 64];

/// How one gets out of a solid.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Hit {
    /// Out of the solid, unit length.
    pub normal: Vec3,
    /// Metres inside.
    pub depth: f32,
    /// Pushes up onto a surface that can be stood on.
    pub roof: bool,
}

/// What `City::floor` found.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Floor {
    Ground,
    Water,
    Roof,
}

#[derive(Clone, Copy, Default)]
struct Building {
    /// Decimetres above the sea.
    low: i16,
    high: i16,
    /// Box of the outline in eighths of a metre from the tile's corner: x, z, x, z.
    bounds: [i16; 4],
    first_ring: u16,
    rings: u16,
    /// Has room below.
    raised: bool,
    flat: bool,
    erased: bool,
}

/// The buildings of one tile.
struct Shapes {
    buildings: Vec<Building>,
    /// Where each ring ends in `points`.
    ends: Vec<u16>,
    points: Vec<(i16, i16)>,
    start: Vec<u32>,
    entries: Vec<u16>,
    /// Highest top listed in each cell.
    highest: Vec<i16>,
    /// The tile's corner, and the box of all that stands in it.
    corner: (f32, f32),
    min: Vec3,
    max: Vec3,
}

/// The cells of the grid that a box reaches, those beyond the tile at its edge.
fn patches(bounds: [i16; 4]) -> [usize; 4] {
    bounds.map(|v| (v >> 8).clamp(0, GRID as i16 - 1) as usize)
}

impl Default for City {
    fn default() -> Self {
        Self::new()
    }
}

fn slot(column: i32, row: i32) -> usize {
    let n = RING as i32;
    (row.rem_euclid(n) * n + column.rem_euclid(n)) as usize
}

/// The 16-bit numbers of a section lie with all low bytes first.
fn word(section: &[u8], i: usize) -> u16 {
    let n = section.len() / 2;
    u16::from_le_bytes([section[i], section[n + i]])
}

impl City {
    pub fn new() -> Self {
        Self {
            place: Place::NewYork,
            inbox: vec![0; INBOX],
            heights: vec![0; LAND * LAND],
            cover: vec![WATER; COVER * COVER],
            tops: vec![EMPTY; CELLS * CELLS * RING * RING],
            held: [None; RING * RING],
            shapes: (0..RING * RING).map(|_| Shapes::new()).collect(),
            boxes: Boxes::new(),
            turns: vec![[0; CELLS / 64]; CELLS],
            surface: vec![0; CELLS * CELLS * RING * RING],
            painted: [false; RING * RING],
            brush: Brush::new(),
        }
    }

    /// The tile a place lies in; may be off the map.
    pub fn tile_at(x: f32, z: f32) -> (i32, i32) {
        (
            floor((x + HALF) / TILE) as i32,
            floor((z + HALF) / TILE) as i32,
        )
    }

    pub fn holds(&self, column: i32, row: i32) -> bool {
        self.held[slot(column, row)] == Some((column, row))
    }

    /// Takes `land.bin` from the inbox. False: not that file, and nothing changed.
    pub fn take_land(&mut self, len: usize, place: Place) -> bool {
        if len != INBOX {
            return false;
        }
        let (high, cover) = self.inbox.split_at(LAND * LAND * 2);
        for (row, heights) in self.heights.chunks_mut(LAND).enumerate() {
            let mut h = 0_i16;
            for (i, height) in heights.iter_mut().enumerate() {
                h = h.wrapping_add(word(high, row * LAND + i) as i16);
                *height = h;
            }
        }
        self.cover.copy_from_slice(cover);
        self.place = place;
        if place.inland() {
            self.mark_lakes();
        }
        true
    }

    /// Water inland lies as high as the land around it, all but the river, which crosses the map's edge and lies at 0.
    fn mark_lakes(&mut self) {
        for kind in &mut self.cover {
            if *kind == WATER {
                *kind = LAKE;
            }
        }
        // Swept over and back until nothing changes: a list of open cells grows large at a sea, and
        // memory that grows takes the page's views of it away.
        let last = COVER - 1;
        let mut change = true;
        while change {
            change = false;
            for turn in 0..2 {
                for k in 0..COVER * COVER {
                    let at = if turn == 0 { k } else { COVER * COVER - 1 - k };
                    if self.cover[at] != LAKE {
                        continue;
                    }
                    let (x, y) = (at % COVER, at / COVER);
                    let edge = x == 0 || y == 0 || x == last || y == last;
                    if edge
                        || (y - 1..=y + 1)
                            .any(|v| (x - 1..=x + 1).any(|u| self.cover[v * COVER + u] == WATER))
                    {
                        self.cover[at] = WATER;
                        change = true;
                    }
                }
            }
        }
    }

    /// Whether water at a place is a lake. Near a shore the coarse map is often off by one.
    fn lake(&self, x: f32, z: f32) -> bool {
        let at = |v: f32| floor((v + HALF) / COVER_SPACING + 0.5) as i32;
        let (i, j) = (at(x), at(z));
        self.place.inland()
            && (0..9).all(|k| {
                let (u, v) = (i + k % 3 - 1, j + k / 3 - 1);
                let last = COVER as i32 - 1;
                self.cover[v.clamp(0, last) as usize * COVER + u.clamp(0, last) as usize] != WATER
            })
    }

    /// Takes a tile from the inbox. False: broken, and the tile counts as empty.
    pub fn take_tile(&mut self, column: i32, row: i32, len: usize) -> bool {
        let at = slot(column, row);
        self.held[at] = Some((column, row));
        let shapes = &mut self.shapes[at];
        let corner = (column as f32 * TILE - HALF, row as f32 * TILE - HALF);
        shapes.corner = corner;
        let read = self
            .inbox
            .get(..len)
            .and_then(|bytes| shapes.read(bytes))
            .is_some();
        if !read {
            shapes.clear();
        }
        let surface = &mut self.surface[at * CELLS * CELLS..(at + 1) * CELLS * CELLS];
        self.painted[at] = read
            && surface::paint(
                &self.inbox[..len],
                corner,
                self.place.runways(),
                &mut self.brush,
                surface,
            )
            .is_some();
        self.build(at);
        read
    }

    /// Takes `landmarks.bin` from the inbox; replaces earlier ones. False: broken.
    pub fn take_landmarks(&mut self, len: usize) -> bool {
        let taken = self
            .inbox
            .get(..len)
            .is_some_and(|bytes| self.boxes.take(bytes));
        if taken {
            for at in 0..RING * RING {
                self.build(at);
            }
        }
        taken
    }

    /// What follows from a slot's buildings and the erasers: the lists and the map of tops.
    fn build(&mut self, at: usize) {
        let shapes = &mut self.shapes[at];
        shapes.index(&self.boxes);
        let tops = &mut self.tops[at * CELLS * CELLS..(at + 1) * CELLS * CELLS];
        tops.fill(EMPTY);
        for b in shapes.buildings.iter().filter(|b| !b.erased) {
            shapes.draw(b, tops, &mut self.turns);
        }
    }

    /// A small ball against walls, roofs and boxes: the deepest contact, with the shortest way out.
    /// None: free.
    pub fn hit(&self, at: Vec3, radius: f32) -> Option<Hit> {
        let mut best = None;
        for shapes in &self.shapes {
            shapes.hit(at, radius, &mut best);
        }
        self.boxes.hit(at, radius, &mut best);
        best
    }

    /// The highest surface at or below `at.y + step` that carries something there: its height and kind.
    pub fn floor(&self, at: Vec3, step: f32) -> (f32, Floor) {
        let limit = at.y + step;
        let ground = self.ground(at.x, at.z);
        let mut roof = None;
        for shapes in &self.shapes {
            shapes.floor(at.x, at.z, limit, &mut roof);
        }
        self.boxes.floor(at.x, at.z, limit, &mut roof);
        match roof {
            Some(height) if height > ground => (height, Floor::Roof),
            _ if self.cover_at(at.x, at.z) == WATER => (ground, Floor::Water),
            _ => (ground, Floor::Ground),
        }
    }

    /// Metres along a ray (`dir` of unit length) until something solid, the ground and the water too,
    /// at most `max`.
    pub fn ray(&self, from: Vec3, dir: Vec3, max: f32) -> f32 {
        let mut best = self.ray_ground(from, dir, max);
        for shapes in &self.shapes {
            shapes.ray(from, dir, &mut best);
        }
        self.boxes.ray(from, dir, &mut best);
        best
    }

    /// The highest solid thing over a place, metres above the sea: roofs, bridges, towers or the ground.
    pub fn solid(&self, x: f32, z: f32) -> f32 {
        const SKY: f32 = 700.0;
        let from = self.ground(x, z) + SKY;
        from - self.ray(Vec3::new(x, from, z), Vec3::NEG_Y, SKY)
    }

    /// Steps along the ray, shorter near the ground, and halves the last step.
    fn ray_ground(&self, from: Vec3, dir: Vec3, max: f32) -> f32 {
        let over = |t: f32| {
            let p = from + dir * t;
            p.y - self.ground(p.x, p.z)
        };
        // The whole map is less than this across.
        let end = max.min(65_536.0);
        let (mut last, mut t) = (0.0, 0.0);
        loop {
            let gap = over(t);
            if gap <= 0.0 {
                for _ in 0..12 {
                    let middle = (last + t) * 0.5;
                    if over(middle) <= 0.0 {
                        t = middle;
                    } else {
                        last = middle;
                    }
                }
                return t;
            }
            if t >= end {
                return max;
            }
            last = t;
            t = (t + (gap * 0.5).clamp(2.0, 32.0)).min(end);
        }
    }

    /// Metres above the sea, or inland above the river; both lie at about 0, and lakes as high as the land.
    pub fn ground(&self, x: f32, z: f32) -> f32 {
        let last = (LAND - 2) as f32;
        let (u, v) = (
            ((x + HALF) / LAND_SPACING).clamp(0.0, last + 0.999),
            ((z + HALF) / LAND_SPACING).clamp(0.0, last + 0.999),
        );
        let (i, j) = (floor(u).min(last), floor(v).min(last));
        let (fu, fv) = (u - i, v - j);
        let at =
            |di: usize, dj: usize| metres(self.heights[(j as usize + dj) * LAND + i as usize + di]);
        // Two triangles, parted from the first corner to the last, as the picture has them.
        let height = if fu > fv {
            at(0, 0) + (at(1, 0) - at(0, 0)) * fu + (at(1, 1) - at(1, 0)) * fv
        } else {
            at(0, 0) + (at(0, 1) - at(0, 0)) * fv + (at(1, 1) - at(0, 1)) * fu
        };
        if self.cover_at(x, z) == WATER && !self.lake(x, z) {
            0.0
        } else {
            height.max(1.0)
        }
    }

    /// What the place is, as `AREA` in packages/newyork/tool/build.py; off the map lies the sea, or inland what its edge has.
    pub fn cover_at(&self, x: f32, z: f32) -> u8 {
        let (column, row) = Self::tile_at(x, z);
        if self.holds(column, row) && self.painted[slot(column, row)] {
            return self.surface[Self::cell(column, row, x, z)];
        }
        let (i, j) = (
            floor((x + HALF) / COVER_SPACING + 0.5),
            floor((z + HALF) / COVER_SPACING + 0.5),
        );
        let side = COVER as f32;
        let off = i < 0.0 || j < 0.0 || i >= side || j >= side;
        if off && !self.place.inland() {
            return WATER;
        }
        let (i, j) = (i.clamp(0.0, side - 1.0), j.clamp(0.0, side - 1.0));
        // Without the mark of a lake.
        self.cover[j as usize * COVER + i as usize] & 127
    }

    /// The highest roof over a place, metres above the sea. None: nothing, or its tile is not here.
    pub fn roof(&self, x: f32, z: f32) -> Option<f32> {
        let (column, row) = Self::tile_at(x, z);
        if !self.holds(column, row) {
            return None;
        }
        let top = self.tops[Self::cell(column, row, x, z)];
        (top != EMPTY).then(|| f32::from(top) * 0.1)
    }
    /// Where a place lies in `tops` and `surface`; the tile is the one it lies in.
    fn cell(column: i32, row: i32, x: f32, z: f32) -> usize {
        let i = ((x + HALF - column as f32 * TILE) / CELL) as usize;
        let j = ((z + HALF - row as f32 * TILE) / CELL) as usize;
        slot(column, row) * CELLS * CELLS + j.min(CELLS - 1) * CELLS + i.min(CELLS - 1)
    }
}

impl Shapes {
    fn new() -> Self {
        Self {
            buildings: Vec::with_capacity(BUILDINGS),
            ends: Vec::with_capacity(RINGS),
            points: Vec::with_capacity(POINTS),
            start: vec![0; GRID * GRID + 1],
            entries: vec![0; ENTRIES],
            highest: vec![EMPTY; GRID * GRID],
            corner: (0.0, 0.0),
            min: Vec3::ZERO,
            max: Vec3::ZERO,
        }
    }

    fn clear(&mut self) {
        self.buildings.clear();
        self.ends.clear();
        self.points.clear();
    }

    /// Reads the buildings of a tile. None: broken.
    fn read(&mut self, bytes: &[u8]) -> Option<()> {
        self.clear();
        let head = |i: usize| Some(u32::from_le_bytes(*bytes.get(i * 4..)?.first_chunk()?));
        if head(0)? != MAGIC {
            return None;
        }
        let mut at = (1 + SECTIONS) * 4;
        let mut sections = [&bytes[..0]; READ];
        for (i, section) in sections.iter_mut().enumerate() {
            let len = head(1 + i)? as usize;
            *section = bytes.get(at..at.checked_add(len)?)?;
            at += len;
        }
        let [rings, sizes, points, top, base, ground, _, roof, _] = sections;
        let count = rings.len() / 2;
        let all = points.len() / 4;
        if top.len() < count * 2
            || base.len() < count * 2
            || ground.len() < count * 2
            || roof.len() < count
        {
            return None;
        }
        let (mut ring, mut point) = (0, 0);
        let mut first = (0_i16, 0_i16);
        for (b, &shape) in roof.iter().enumerate().take(count.min(BUILDINGS)) {
            let own = usize::from(word(rings, b));
            if ring + own > RINGS {
                break;
            }
            if (ring + own) * 2 > sizes.len() {
                return None;
            }
            let mut bounds = [i16::MAX, i16::MAX, i16::MIN, i16::MIN];
            for r in ring..ring + own {
                let size = usize::from(word(sizes, r));
                if point + size > all {
                    return None;
                }
                if point + size > POINTS {
                    return Some(());
                }
                let mut p = first;
                for k in 0..size {
                    // All x, then all z.
                    p.0 = p.0.wrapping_add(word(points, point + k) as i16);
                    p.1 = p.1.wrapping_add(word(points, all + point + k) as i16);
                    if k == 0 {
                        first = p;
                    }
                    self.points.push(p);
                    bounds = [
                        bounds[0].min(p.0),
                        bounds[1].min(p.1),
                        bounds[2].max(p.0),
                        bounds[3].max(p.1),
                    ];
                }
                point += size;
                self.ends.push(point as u16);
            }
            let floor = i32::from(word(ground, b) as i16);
            let up = i32::from(word(base, b));
            let above = |v: i32| v.clamp(i32::from(i16::MIN + 1), i32::from(i16::MAX)) as i16;
            self.buildings.push(Building {
                // Down into the ground, which slopes, as the picture has it.
                low: above(floor + if up > 0 { up } else { -40 }),
                high: above(floor + i32::from(word(top, b))),
                bounds,
                first_ring: ring as u16,
                rings: own as u16,
                raised: up > 0,
                flat: shape == 0,
                erased: false,
            });
            ring += own;
        }
        Some(())
    }

    fn ring(&self, r: usize) -> &[(i16, i16)] {
        let start = if r == 0 { 0 } else { self.ends[r - 1] };
        &self.points[usize::from(start)..usize::from(self.ends[r])]
    }

    /// Every side of a building's outline, in metres from the tile's corner.
    fn sides(&self, b: &Building, mut side: impl FnMut((f32, f32), (f32, f32))) {
        let metres = |p: (i16, i16)| (f32::from(p.0) * 0.125, f32::from(p.1) * 0.125);
        for r in usize::from(b.first_ring)..usize::from(b.first_ring) + usize::from(b.rings) {
            let ring = self.ring(r);
            let Some(&end) = ring.last() else { continue };
            let mut a = metres(end);
            for &p in ring {
                let p = metres(p);
                side(a, p);
                a = p;
            }
        }
    }

    /// Lists the buildings that are not erased by the cells they reach into.
    fn index(&mut self, boxes: &Boxes) {
        let (x, z) = self.corner;
        self.start.fill(0);
        self.highest.fill(EMPTY);
        self.min = Vec3::splat(f32::MAX);
        self.max = Vec3::splat(f32::MIN);
        let (mut listed, mut places) = (0, 0);
        for i in 0..self.buildings.len() {
            let mut b = self.buildings[i];
            // A building begins with the first point of its first ring.
            let first = (b.rings > 0)
                .then(|| self.ring(usize::from(b.first_ring)).first().copied())
                .flatten();
            b.erased = first.is_none_or(|p| {
                boxes.erases(x + f32::from(p.0) * 0.125, z + f32::from(p.1) * 0.125)
            });
            self.buildings[i] = b;
            listed = i + 1;
            if b.erased {
                continue;
            }
            let [a, c, d, e] = patches(b.bounds);
            let needs = (d - a + 1) * (e - c + 1);
            if places + needs > ENTRIES {
                listed = i;
                break;
            }
            places += needs;
            for row in c..=e {
                for column in a..=d {
                    self.start[row * GRID + column] += 1;
                    let high = &mut self.highest[row * GRID + column];
                    *high = (*high).max(b.high);
                }
            }
            let [a, c, d, e] = b.bounds.map(|v| f32::from(v) * 0.125);
            self.min = self
                .min
                .min(Vec3::new(x + a, f32::from(b.low) * 0.1, z + c));
            self.max = self
                .max
                .max(Vec3::new(x + d, f32::from(b.high) * 0.1, z + e));
        }
        let mut end = 0;
        for s in &mut self.start {
            end += *s;
            *s = end;
        }
        // Filled from the back, which leaves every start where its list begins.
        for i in (0..listed).rev() {
            let b = self.buildings[i];
            if b.erased {
                continue;
            }
            let [a, c, d, e] = patches(b.bounds);
            for row in c..=e {
                for column in a..=d {
                    let s = &mut self.start[row * GRID + column];
                    *s -= 1;
                    self.entries[*s as usize] = i as u16;
                }
            }
        }
    }

    /// Draws one building into the map of tops: the cells whose middle lies in the outline.
    fn draw(&self, building: &Building, tops: &mut [i16], turns: &mut [Turns]) {
        // The first row or column whose middle line is at or beyond a place.
        let line_at = |v: f32| ((v / CELL + 0.5).max(0.0) as usize).min(CELLS);
        let [west, north, east, south] = building.bounds.map(|v| f32::from(v) * 0.125);
        self.sides(building, |a, b| {
            let (a, b) = if a.1 <= b.1 { (a, b) } else { (b, a) };
            // Most short sides lie between two lines.
            let (first, end) = (line_at(a.1), line_at(b.1));
            if first == end {
                return;
            }
            let slope = (b.0 - a.0) / (b.1 - a.1);
            for (row, turn) in turns.iter_mut().enumerate().take(end).skip(first) {
                let line = (row as f32 + 0.5) * CELL;
                let column = line_at(a.0 + (line - a.1) * slope);
                if column < CELLS {
                    turn[column / 64] ^= 1 << (column % 64);
                }
            }
        });
        let words = line_at(west).min(CELLS - 1) / 64..=line_at(east).min(CELLS - 1) / 64;
        for row in line_at(north)..line_at(south) {
            // All ones from here on while inside.
            let mut carry = 0_u64;
            for word in words.clone() {
                let mut inside = std::mem::take(&mut turns[row][word]);
                for shift in [1, 2, 4, 8, 16, 32] {
                    inside ^= inside << shift;
                }
                inside ^= carry;
                carry = 0_u64.wrapping_sub(inside >> 63);
                while inside != 0 {
                    let cell = word * 64 + inside.trailing_zeros() as usize;
                    let old = &mut tops[row * CELLS + cell];
                    *old = (*old).max(building.high);
                    inside &= inside - 1;
                }
            }
        }
    }

    fn listed(&self, column: usize, row: usize) -> impl Iterator<Item = &Building> {
        let at = row * GRID + column;
        self.entries[self.start[at] as usize..self.start[at + 1] as usize]
            .iter()
            .map(|&i| &self.buildings[usize::from(i)])
    }

    /// Whether a place, from the tile's corner, lies in the outline: an odd number of sides east of it.
    fn inside(&self, b: &Building, x: f32, z: f32) -> bool {
        let mut inside = false;
        self.sides(b, |a, c| {
            if (a.1 <= z) != (c.1 <= z) && x < a.0 + (z - a.1) / (c.1 - a.1) * (c.0 - a.0) {
                inside = !inside;
            }
        });
        inside
    }

    fn contact(&self, b: &Building, x: f32, y: f32, z: f32, radius: f32) -> Option<Hit> {
        let [west, north, east, south] = b.bounds.map(|v| f32::from(v) * 0.125);
        let (low, high) = (f32::from(b.low) * 0.1, f32::from(b.high) * 0.1);
        if x <= west - radius
            || x >= east + radius
            || z <= north - radius
            || z >= south + radius
            || y >= high + radius
            || y <= low - radius
        {
            return None;
        }
        // The nearest side: its distance squared, the way to it and its direction.
        let mut nearest = f32::MAX;
        let (mut to, mut along) = ((0.0, 0.0), (1.0, 0.0));
        let mut inside = false;
        self.sides(b, |a, c| {
            if (a.1 <= z) != (c.1 <= z) && x < a.0 + (z - a.1) / (c.1 - a.1) * (c.0 - a.0) {
                inside = !inside;
            }
            let e = (c.0 - a.0, c.1 - a.1);
            let square = e.0 * e.0 + e.1 * e.1;
            if square > 0.0 {
                let s = (((x - a.0) * e.0 + (z - a.1) * e.1) / square).clamp(0.0, 1.0);
                let way = (a.0 + e.0 * s - x, a.1 + e.1 * s - z);
                let distance = way.0 * way.0 + way.1 * way.1;
                if distance < nearest {
                    (nearest, to, along) = (distance, way, e);
                }
            }
        });
        if nearest == f32::MAX {
            return None;
        }
        let distance = sqrt(nearest);
        // Level and out of the outline.
        let out = if distance > 1e-3 {
            let side = if inside { 1.0 } else { -1.0 } / distance;
            Vec3::new(to.0 * side, 0.0, to.1 * side)
        } else {
            let length = sqrt(along.0 * along.0 + along.1 * along.1);
            let (nx, nz) = (along.1 / length, -along.0 / length);
            let side = if self.inside(b, x + nx * 0.01, z + nz * 0.01) {
                -1.0
            } else {
                1.0
            };
            Vec3::new(nx * side, 0.0, nz * side)
        };
        let (normal, depth) = if inside && y > low && y < high {
            let mut way = (out, distance);
            if high - y < way.1 {
                way = (Vec3::Y, high - y);
            }
            if b.raised && y - low < way.1 {
                way = (Vec3::NEG_Y, y - low);
            }
            (way.0, way.1 + radius)
        } else {
            let level = if inside { 0.0 } else { distance };
            let upright = y - y.clamp(low, high);
            let square = level * level + upright * upright;
            if square >= radius * radius {
                return None;
            }
            let gap = sqrt(square);
            if gap > 1e-4 {
                ((out * level + Vec3::Y * upright) / gap, radius - gap)
            } else {
                // On the surface itself.
                let normal = if inside && y >= high {
                    Vec3::Y
                } else if inside {
                    Vec3::NEG_Y
                } else {
                    out
                };
                (normal, radius)
            }
        };
        Some(Hit {
            normal,
            depth,
            roof: b.flat && normal.y > 0.7,
        })
    }

    fn hit(&self, at: Vec3, radius: f32, best: &mut Option<Hit>) {
        if !(at.cmpgt(self.min - radius).all() && at.cmplt(self.max + radius).all()) {
            return;
        }
        let (x, z) = (at.x - self.corner.0, at.z - self.corner.1);
        let patch = |v: f32| ((v / PATCH) as i32).clamp(0, GRID as i32 - 1) as usize;
        for row in patch(z - radius)..=patch(z + radius) {
            for column in patch(x - radius)..=patch(x + radius) {
                for b in self.listed(column, row) {
                    if let Some(hit) = self.contact(b, x, at.y, z, radius) {
                        deeper(best, hit);
                    }
                }
            }
        }
    }

    /// Raises `height` to the highest flat roof over the place that is not above `limit`.
    fn floor(&self, x: f32, z: f32, limit: f32, height: &mut Option<f32>) {
        if !(x >= self.min.x && x <= self.max.x && z >= self.min.z && z <= self.max.z) {
            return;
        }
        let (x, z) = (x - self.corner.0, z - self.corner.1);
        let patch = |v: f32| ((v / PATCH) as i32).clamp(0, GRID as i32 - 1) as usize;
        for b in self.listed(patch(x), patch(z)) {
            let high = f32::from(b.high) * 0.1;
            let [west, north, east, south] = b.bounds.map(|v| f32::from(v) * 0.125);
            if b.flat
                && high <= limit
                && height.is_none_or(|h| high > h)
                && x >= west
                && x <= east
                && z >= north
                && z <= south
                && self.inside(b, x, z)
            {
                *height = Some(high);
            }
        }
    }

    /// Shortens `best` to the first building along the ray.
    fn ray(&self, from: Vec3, dir: Vec3, best: &mut f32) {
        let Some((enter, leave)) = slab(from, dir, self.min, self.max, *best) else {
            return;
        };
        let o = Vec3::new(from.x - self.corner.0, from.y, from.z - self.corner.1);
        walk((o.x, o.z), dir, PATCH, enter, leave, |column, row, a, b| {
            if a > *best {
                return false;
            }
            let edge = |i: i32| i.clamp(0, GRID as i32 - 1) as usize;
            let (column, row) = (edge(column), edge(row));
            // Above all that stands here.
            let lowest = o.y + dir.y * if dir.y < 0.0 { b } else { a };
            if lowest <= f32::from(self.highest[row * GRID + column]) * 0.1 {
                for building in self.listed(column, row) {
                    self.strike(building, o, dir, best);
                }
            }
            true
        });
    }

    /// Where the ray, from the tile's corner, first meets a building.
    fn strike(&self, b: &Building, o: Vec3, dir: Vec3, best: &mut f32) {
        let [west, north, east, south] = b.bounds.map(|v| f32::from(v) * 0.125);
        let (low, high) = (f32::from(b.low) * 0.1, f32::from(b.high) * 0.1);
        let (min, max) = (Vec3::new(west, low, north), Vec3::new(east, high, south));
        if slab(o, dir, min, max, *best).is_none() {
            return;
        }
        if o.y > low && o.y < high && self.inside(b, o.x, o.z) {
            *best = 0.0;
            return;
        }
        // The roof from above, or the underside from below.
        let face = if dir.y < 0.0 { high } else { low };
        if dir.y != 0.0 {
            let t = (face - o.y) / dir.y;
            if t >= 0.0 && t < *best && self.inside(b, o.x + dir.x * t, o.z + dir.z * t) {
                *best = t;
            }
        }
        self.sides(b, |a, c| {
            let e = (c.0 - a.0, c.1 - a.1);
            let turn = dir.x * e.1 - dir.z * e.0;
            if turn == 0.0 {
                return;
            }
            let w = (a.0 - o.x, a.1 - o.z);
            let t = (w.0 * e.1 - w.1 * e.0) / turn;
            let s = (w.0 * dir.z - w.1 * dir.x) / turn;
            let y = o.y + dir.y * t;
            if t >= 0.0 && t < *best && (0.0..=1.0).contains(&s) && y >= low && y <= high {
                *best = t;
            }
        });
    }
}

pub(crate) fn deeper(best: &mut Option<Hit>, hit: Hit) {
    if best.is_none_or(|b| hit.depth > b.depth) {
        *best = Some(hit);
    }
}

/// The part of a ray within a box, at most `max` along it.
pub(crate) fn slab(from: Vec3, dir: Vec3, min: Vec3, max: Vec3, far: f32) -> Option<(f32, f32)> {
    let (mut enter, mut leave) = (0.0_f32, far);
    for i in 0..3 {
        if dir[i] == 0.0 {
            if from[i] < min[i] || from[i] > max[i] {
                return None;
            }
            continue;
        }
        let (a, b) = ((min[i] - from[i]) / dir[i], (max[i] - from[i]) / dir[i]);
        enter = enter.max(a.min(b));
        leave = leave.min(a.max(b));
    }
    (enter <= leave).then_some((enter, leave))
}

/// Visits the square cells under a ray in order, from `enter` to `leave` along it. `from` is x and z from
/// the grid's corner. `visit` gets the cell and where the ray is in it; false stops.
pub(crate) fn walk(
    from: (f32, f32),
    dir: Vec3,
    size: f32,
    enter: f32,
    leave: f32,
    mut visit: impl FnMut(i32, i32, f32, f32) -> bool,
) {
    // The cell, its step, where the next side is crossed and how far apart sides are.
    let axis = |o: f32, d: f32| {
        let cell = floor((o + d * enter) / size) as i32;
        if d == 0.0 {
            return (cell, 0, f32::INFINITY, f32::INFINITY);
        }
        let side = (cell + i32::from(d > 0.0)) as f32 * size;
        (
            cell,
            if d > 0.0 { 1 } else { -1 },
            (side - o) / d,
            size / d.abs(),
        )
    };
    let (mut i, step_i, mut next_i, each_i) = axis(from.0, dir.x);
    let (mut j, step_j, mut next_j, each_j) = axis(from.1, dir.z);
    let mut t = enter;
    // More than the whole map has along a line.
    for _ in 0..4096 {
        let out = next_i.min(next_j).min(leave);
        if !visit(i, j, t, out) || out >= leave {
            return;
        }
        t = out;
        if next_i < next_j {
            i += step_i;
            next_i += each_i;
        } else {
            j += step_j;
            next_j += each_j;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use netplay::glam::Quat;
    use std::path::PathBuf;

    struct Made {
        /// Rings of (x, z) in metres from the tile's corner.
        rings: Vec<Vec<(f32, f32)>>,
        /// Metres over the ground.
        base: f32,
        top: f32,
        roof: u8,
    }

    fn square(x: f32, z: f32, side: f32) -> Vec<(f32, f32)> {
        vec![(x, z), (x + side, z), (x + side, z + side), (x, z + side)]
    }

    fn block(rings: Vec<Vec<(f32, f32)>>) -> Made {
        Made {
            rings,
            base: 0.0,
            top: 30.0,
            roof: 0,
        }
    }

    /// A tile as build.py writes it, the buildings on ground at 5 m.
    fn made(buildings: &[Made]) -> Vec<u8> {
        let words = |v: &[i16]| -> Vec<u8> {
            let b: Vec<[u8; 2]> = v.iter().map(|w| w.to_le_bytes()).collect();
            b.iter()
                .map(|w| w[0])
                .chain(b.iter().map(|w| w[1]))
                .collect()
        };
        let (mut counts, mut sizes, mut xs, mut zs) = (vec![], vec![], vec![], vec![]);
        let (mut last, mut first) = ((0_i16, 0_i16), (0_i16, 0_i16));
        for b in buildings {
            counts.push(b.rings.len() as i16);
            for ring in &b.rings {
                sizes.push(ring.len() as i16);
                for (k, p) in ring.iter().enumerate() {
                    let q = ((p.0 * 8.0) as i16, (p.1 * 8.0) as i16);
                    let from = if k == 0 { first } else { last };
                    xs.push(q.0.wrapping_sub(from.0));
                    zs.push(q.1.wrapping_sub(from.1));
                    if k == 0 {
                        first = q;
                    }
                    last = q;
                }
            }
        }
        xs.extend(zs);
        let dm = |f: &dyn Fn(&Made) -> f32| -> Vec<i16> {
            buildings.iter().map(|b| (f(b) * 10.0) as i16).collect()
        };
        let parts = [
            words(&counts),
            words(&sizes),
            words(&xs),
            words(&dm(&|b| b.top)),
            words(&dm(&|b| b.base)),
            words(&dm(&|_| 5.0)),
            vec![0; buildings.len()],
            buildings.iter().map(|b| b.roof).collect(),
            words(&dm(&|b| if b.roof == 0 { 0.0 } else { 3.0 })),
        ];
        let mut out = MAGIC.to_le_bytes().to_vec();
        for i in 0..SECTIONS {
            out.extend((parts.get(i).map_or(0, Vec::len) as u32).to_le_bytes());
        }
        out.extend(parts.concat());
        out
    }

    /// One square building, 20 m a side at (100, 200) in its tile, 30 m on ground at 5 m.
    fn tile() -> Vec<u8> {
        made(&[block(vec![square(100.0, 200.0, 20.0)])])
    }

    /// Tile (20, 20), whose corner is the origin.
    fn take(city: &mut City, bytes: &[u8]) -> bool {
        city.inbox[..bytes.len()].copy_from_slice(bytes);
        city.take_tile(20, 20, bytes.len())
    }

    fn city(buildings: &[Made]) -> City {
        let mut city = City::new();
        assert!(take(&mut city, &made(buildings)));
        city
    }

    /// Centre, half sizes, rotation, flags.
    type Box = ([f32; 3], [f32; 3], Quat, u32);

    fn landmarks(boxes: &[Box]) -> Vec<u8> {
        let mut out = 0x314C_594E_u32.to_le_bytes().to_vec();
        out.extend((boxes.len() as u32).to_le_bytes());
        for (at, half, rot, flags) in boxes {
            for v in at.iter().chain(half).chain(&rot.to_array()) {
                out.extend(v.to_le_bytes());
            }
            out.extend(flags.to_le_bytes());
        }
        out
    }

    fn put(city: &mut City, bytes: &[u8]) -> bool {
        city.inbox[..bytes.len()].copy_from_slice(bytes);
        city.take_landmarks(bytes.len())
    }

    fn near(a: Vec3, b: Vec3) -> bool {
        (a - b).length() < 1e-3
    }

    fn hit(city: &City, x: f32, y: f32, z: f32) -> Hit {
        let h = city.hit(Vec3::new(x, y, z), 1.0).expect("a hit");
        assert!((h.normal.length() - 1.0).abs() < 1e-4, "{h:?}");
        h
    }

    fn free(city: &City, x: f32, y: f32, z: f32) -> bool {
        city.hit(Vec3::new(x, y, z), 1.0).is_none()
    }

    #[test]
    fn a_building_stands_where_the_tile_says() {
        let mut city = City::new();
        assert!(take(&mut city, &tile()));
        assert_eq!(city.roof(110.0, 210.0), Some(35.0));
        assert_eq!(city.roof(90.0, 210.0), None);
        assert_eq!(city.roof(130.0, 210.0), None);
        assert_eq!(
            city.roof(110.0 + TILE, 210.0),
            None,
            "a tile that is not here"
        );
    }

    #[test]
    fn walls_push_out_and_corners_push_slantwise() {
        let city = city(&[block(vec![square(100.0, 200.0, 20.0)])]);
        let outside = hit(&city, 99.5, 20.0, 210.0);
        assert!(near(outside.normal, Vec3::NEG_X), "{outside:?}");
        assert!((outside.depth - 0.5).abs() < 1e-3 && !outside.roof);
        let inside = hit(&city, 101.0, 20.0, 210.0);
        assert!(near(inside.normal, Vec3::NEG_X), "{inside:?}");
        assert!((inside.depth - 2.0).abs() < 1e-3);
        let on = hit(&city, 100.0, 20.0, 210.0);
        assert!(near(on.normal, Vec3::NEG_X), "{on:?}");
        let corner = hit(&city, 99.6, 20.0, 199.6);
        let slant = Vec3::new(-1.0, 0.0, -1.0).normalize();
        assert!(near(corner.normal, slant), "{corner:?}");
        assert!(free(&city, 98.9, 20.0, 210.0));
        assert!(free(&city, 99.2, 20.0, 199.2));
    }

    #[test]
    fn a_courtyard_is_free() {
        let city = city(&[block(vec![
            square(100.0, 200.0, 40.0),
            square(110.0, 210.0, 20.0),
        ])]);
        assert!(free(&city, 120.0, 20.0, 220.0));
        assert!(near(hit(&city, 110.5, 20.0, 220.0).normal, Vec3::X));
        assert!(!free(&city, 105.0, 20.0, 220.0));
        let (height, kind) = city.floor(Vec3::new(120.0, 50.0, 220.0), 0.0);
        assert_eq!((height, kind), (1.0, Floor::Ground));
    }

    #[test]
    fn the_tops_map_follows_any_outline() {
        let star: Vec<_> = [
            (0, 0),
            (90, 40),
            (200, 3),
            (150, 90),
            (210, 190),
            (100, 130),
        ]
        .map(|(x, z)| (x as f32 + 201.0, z as f32 + 101.0))
        .into();
        let city = city(&[block(vec![star, square(291.0, 171.0, 30.0)])]);
        let mut roofed = 0;
        for i in 0..100 {
            for j in 0..100 {
                let (x, z) = (i as f32 * 4.0 + 102.0, j as f32 * 4.0 + 2.0);
                let above = city.floor(Vec3::new(x, 100.0, z), 0.0).1 == Floor::Roof;
                assert_eq!(city.roof(x, z).is_some(), above, "{x} {z}");
                roofed += i32::from(above);
            }
        }
        assert!(roofed > 500, "{roofed}");
    }

    #[test]
    fn a_raised_base_leaves_room_below() {
        let mut high = block(vec![square(100.0, 200.0, 20.0)]);
        high.base = 10.0;
        let city = city(&[high]);
        assert!(free(&city, 110.0, 10.0, 210.0));
        let under = hit(&city, 110.0, 14.5, 210.0);
        assert!(near(under.normal, Vec3::NEG_Y) && !under.roof, "{under:?}");
        assert!((under.depth - 0.5).abs() < 1e-3);
        assert!(near(hit(&city, 110.0, 16.0, 210.0).normal, Vec3::NEG_Y));
        // Without a base there is no way out downwards.
        let low = self::city(&[block(vec![square(100.0, 200.0, 20.0)])]);
        assert!(hit(&low, 110.0, 5.5, 210.0).normal.y >= 0.0);
    }

    #[test]
    fn flat_roofs_carry_and_pitched_ones_do_not() {
        let mut gabled = block(vec![square(200.0, 200.0, 20.0)]);
        gabled.roof = 1;
        let city = city(&[block(vec![square(100.0, 200.0, 20.0)]), gabled]);
        let flat = hit(&city, 110.0, 35.6, 210.0);
        assert!(near(flat.normal, Vec3::Y) && flat.roof, "{flat:?}");
        assert!((flat.depth - 0.4).abs() < 1e-3);
        assert!(hit(&city, 110.0, 34.5, 210.0).roof);
        let pitched = hit(&city, 210.0, 35.6, 210.0);
        assert!(near(pitched.normal, Vec3::Y) && !pitched.roof);
        let above = |x| city.floor(Vec3::new(x, 36.0, 210.0), 0.0);
        assert_eq!(above(110.0), (35.0, Floor::Roof));
        assert_eq!(above(210.0).1, Floor::Ground);
        assert_eq!(
            city.floor(Vec3::new(110.0, 34.0, 210.0), 0.5).1,
            Floor::Ground
        );
        assert_eq!(
            city.floor(Vec3::new(110.0, 34.0, 210.0), 1.5),
            (35.0, Floor::Roof)
        );
    }

    #[test]
    fn what_reaches_into_the_next_tile_is_touched_there() {
        let city = city(&[block(vec![square(1000.0, 200.0, 100.0)])]);
        assert!(!free(&city, 1080.0, 20.0, 250.0));
        assert_eq!(
            city.floor(Vec3::new(1080.0, 40.0, 250.0), 0.0).1,
            Floor::Roof
        );
        let to = city.ray(Vec3::new(1200.0, 20.0, 250.0), Vec3::NEG_X, 500.0);
        assert!((to - 100.0).abs() < 1e-2, "{to}");
    }

    #[test]
    fn rays_end_at_walls_roofs_bridges_and_water() {
        let mut city = city(&[block(vec![square(100.0, 200.0, 20.0)])]);
        let deck = ([0.0, 40.0, 0.0], [200.0, 2.0, 10.0], Quat::IDENTITY, 1);
        assert!(put(&mut city, &landmarks(&[deck])));
        let ray = |from: [f32; 3], to: Vec3| city.ray(from.into(), to, 1500.0);
        assert!((ray([0.0, 20.0, 210.0], Vec3::X) - 100.0).abs() < 1e-2);
        assert!((ray([110.0, 135.0, 210.0], Vec3::NEG_Y) - 100.0).abs() < 1e-2);
        assert_eq!(ray([0.0, 20.0, 260.0], Vec3::X), 1500.0);
        // Under the deck, against it, and down to the water.
        assert_eq!(ray([0.0, 20.0, -100.0], Vec3::Z), 1500.0);
        assert!((ray([0.0, 40.0, -100.0], Vec3::Z) - 90.0).abs() < 1e-2);
        assert!((ray([0.0, 100.0, 0.0], Vec3::NEG_Y) - 58.0).abs() < 1e-2);
        let down = Vec3::new(1.0, -1.0, 0.0).normalize();
        let sea = ray([-3000.0, 100.0, 3000.0], down);
        assert!((sea - 100.0 * 2.0_f32.sqrt()).abs() < 0.1, "{sea}");
        assert_eq!(ray([110.0, 20.0, 210.0], Vec3::X), 0.0, "from inside");
        assert_eq!(city.roof(0.0, 0.0), None, "bridges are not in the tops");
        assert!((city.solid(0.0, 0.0) - 42.0).abs() < 1e-2, "but solid");
        assert!((city.solid(110.0, 210.0) - 35.0).abs() < 1e-2);
        assert!(city.solid(-3000.0, 3000.0).abs() < 1e-2);
    }

    #[test]
    fn a_tilted_box_and_its_top() {
        let mut city = City::new();
        // Half a radian round z: the top climbs towards +x.
        let tilt = Quat::from_xyzw(0.0, 0.0, 0.247_404, 0.968_912_4);
        let ramp = ([500.0, 50.0, 500.0], [20.0, 1.0, 5.0], tilt, 1);
        assert!(put(&mut city, &landmarks(&[ramp])));
        let out = tilt * Vec3::Y;
        let at = Vec3::new(500.0, 50.0, 500.0) + tilt * Vec3::new(10.0, 1.5, 0.0);
        let h = hit(&city, at.x, at.y, at.z);
        assert!(near(h.normal, out) && h.roof, "{h:?}");
        assert!((h.depth - 0.5).abs() < 1e-3);
        let (height, kind) = city.floor(Vec3::new(at.x, 100.0, at.z), 0.0);
        let top = at - out * 0.5;
        let expected = top.y + (out.x * (top.x - at.x)) / out.y;
        assert!(
            (height - expected).abs() < 1e-2 && kind == Floor::Roof,
            "{height}"
        );
        assert!(free(&city, 500.0, 58.0, 500.0));
        let steep = ([0.0, 50.0, 0.0], [5.0, 1.0, 5.0], tilt, 0);
        assert!(put(&mut city, &landmarks(&[steep])));
        let at = Vec3::new(0.0, 50.0, 0.0) + tilt * Vec3::new(0.0, 1.5, 0.0);
        assert!(!hit(&city, at.x, at.y, at.z).roof);
        assert!(free(&city, 510.0, 50.0, 500.0), "replaced");
    }

    #[test]
    fn an_eraser_takes_buildings_away_before_and_after() {
        let two = [
            block(vec![square(100.0, 200.0, 20.0)]),
            block(vec![square(300.0, 200.0, 20.0)]),
        ];
        let eraser = ([95.0, 0.0, 195.0], [10.0, 1.0, 10.0], Quat::IDENTITY, 2);
        let erased = |city: &City| {
            assert!(free(city, 110.0, 20.0, 210.0) && free(city, 95.0, 0.5, 195.0));
            assert_eq!(city.roof(110.0, 210.0), None);
            assert_eq!(city.roof(310.0, 210.0), Some(35.0));
            assert!(!free(city, 310.0, 20.0, 210.0));
            assert_eq!(city.ray(Vec3::new(0.0, 20.0, 210.0), Vec3::X, 500.0), 300.0);
        };
        let mut before = City::new();
        assert!(put(&mut before, &landmarks(&[eraser])));
        assert!(take(&mut before, &made(&two)));
        erased(&before);
        let mut after = city(&two);
        assert!(put(&mut after, &landmarks(&[eraser])));
        erased(&after);
        assert!(put(&mut after, &landmarks(&[])));
        assert_eq!(after.roof(110.0, 210.0), Some(35.0));
        assert!(!free(&after, 110.0, 20.0, 210.0));
    }

    #[test]
    fn broken_tiles_are_refused_at_any_length() {
        let mut city = City::new();
        let bytes = tile();
        for len in 0..bytes.len() {
            city.inbox[..bytes.len()].copy_from_slice(&bytes);
            assert!(!city.take_tile(20, 20, len), "{len}");
            assert!(free(&city, 110.0, 20.0, 210.0));
        }
        assert!(!city.take_land(7, Place::NewYork));
        assert!(!city.take_tile(3, 3, INBOX + 1));
    }

    #[test]
    fn broken_landmarks_change_nothing() {
        let mut city = City::new();
        let good = ([0.0, 0.0, 0.0], [5.0, 5.0, 5.0], Quat::IDENTITY, 0);
        let bytes = landmarks(&[good]);
        assert!(put(&mut city, &bytes));
        for len in 0..bytes.len() {
            assert!(!city.take_landmarks(len), "{len}");
        }
        assert!(!city.take_landmarks(INBOX + 1));
        for word in 2..12 {
            let mut bad = bytes.clone();
            bad[word * 4..word * 4 + 4].copy_from_slice(&f32::NAN.to_le_bytes());
            assert!(!put(&mut city, &bad), "word {word}");
        }
        assert!(!put(&mut city, &landmarks(&vec![good; 4097])));
        assert!(!free(&city, 0.0, 0.0, 0.0));
        assert!(put(&mut city, &landmarks(&vec![good; 4096])));
    }

    #[test]
    fn what_does_not_fit_is_left_out() {
        let many: Vec<Made> = (0..4200)
            .map(|i| {
                let (x, z) = ((i % 100) as f32 * 10.0, (i / 100) as f32 * 10.0);
                block(vec![square(x, z, 5.0)])
            })
            .collect();
        let city = city(&many);
        assert!(!free(&city, 2.0, 20.0, 2.0));
        assert!(free(&city, 992.0, 20.0, 412.0));
    }

    /// A file of packages/newyork/data, unpacked.
    fn real(name: &str) -> Vec<u8> {
        let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../packages/newyork/data")
            .join(name);
        let out = std::process::Command::new("gzip")
            .arg("-dc")
            .arg(&path)
            .output()
            .expect("gzip runs");
        assert!(out.status.success(), "{}", path.display());
        out.stdout
    }

    /// The land and the 3 by 3 tiles round the Empire State Building.
    fn midtown() -> City {
        let mut city = City::new();
        let land = real("land.bin");
        city.inbox[..land.len()].copy_from_slice(&land);
        assert!(city.take_land(land.len(), Place::NewYork));
        for column in 17..20 {
            for row in 17..20 {
                let bytes = real(&format!("tiles/{column}_{row}.bin"));
                city.inbox[..bytes.len()].copy_from_slice(&bytes);
                assert!(city.take_tile(column, row, bytes.len()));
            }
        }
        city
    }

    #[test]
    fn the_empire_state_building_is_hit_and_flown_over() {
        let city = midtown();
        let (x, z) = (-1321.0, -2048.0);
        assert!(!free(&city, x, 200.0, z));
        assert!(free(&city, x, 500.0, z));
        let from = Vec3::new(x - 600.0, 200.0, z);
        let to = city.ray(from, Vec3::X, 1500.0);
        assert!(to > 400.0 && to < 600.0, "{to}");
        let (height, kind) = city.floor(Vec3::new(x, 600.0, z), 0.0);
        assert!(height > 300.0 && kind == Floor::Roof, "{height}");
    }

    #[test]
    #[ignore = "timings, run in release with --nocapture"]
    fn timings() {
        use std::hint::black_box;
        use std::time::Instant;
        let mut city = midtown();
        let bytes = real("tiles/16_29.bin");
        city.inbox[..bytes.len()].copy_from_slice(&bytes);
        let start = Instant::now();
        for _ in 0..100 {
            assert!(city.take_tile(16, 29, bytes.len()));
        }
        println!("take_tile 16_29: {:?}", start.elapsed() / 100);
        let city = midtown();
        let place = |i: u32| {
            let (a, b) = (i * 7919 % 1000, i * 104_729 % 997);
            Vec3::new(
                -1800.0 + a as f32,
                20.0 + (i % 150) as f32,
                -2500.0 + b as f32,
            )
        };
        let n = 100_000;
        let start = Instant::now();
        let mut hits = 0;
        for i in 0..n {
            hits += u32::from(city.hit(black_box(place(i)), 1.0).is_some());
        }
        println!("hit: {:?} ({hits} of {n})", start.elapsed() / n);
        for (name, y) in [("level", 0.0), ("down", -0.15)] {
            let start = Instant::now();
            let mut sum = 0.0;
            for i in 0..10_000 {
                let turn = i as f32 * 0.01;
                let dir = Vec3::new(1.0 - turn % 2.0, y, (turn * 3.0) % 2.0 - 1.0);
                let from = place(i) + Vec3::Y * 80.0;
                sum += city.ray(black_box(from), dir.normalize_or_zero(), 1500.0);
            }
            println!(
                "ray {name}: {:?} (mean {} m)",
                start.elapsed() / 10_000,
                sum / 1e4
            );
        }
    }
}
