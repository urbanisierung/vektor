//! What one can touch: the land, the water and the tops of the buildings around the aircraft.
//! The page hands over the same files that it draws (`packages/newyork/README.md`), unpacked.

use crate::maths::floor;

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
const SECTIONS: usize = 28;
/// Heights are `i16` decimetres; nothing stands there.
const EMPTY: i16 = i16::MIN;

const LAND: usize = 1025;
const LAND_SPACING: f32 = 40.0;
const COVER: usize = 2049;
const COVER_SPACING: f32 = 20.0;
/// Bytes of the unpacked land file, the largest that is handed over.
pub const INBOX: usize = LAND * LAND * 2 + COVER * COVER;

pub const WATER: u8 = 1;
pub const RUNWAY: u8 = 13;

pub struct City {
    /// Files arrive here.
    pub inbox: Vec<u8>,
    heights: Vec<i16>,
    cover: Vec<u8>,
    /// RING * RING maps; tile (c, r) lies in slot (c mod RING, r mod RING).
    tops: Vec<i16>,
    held: [Option<(i32, i32)>; RING * RING],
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
            inbox: vec![0; INBOX],
            heights: vec![0; LAND * LAND],
            cover: vec![WATER; COVER * COVER],
            tops: vec![EMPTY; CELLS * CELLS * RING * RING],
            held: [None; RING * RING],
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
    pub fn take_land(&mut self, len: usize) -> bool {
        if len != INBOX {
            return false;
        }
        let (high, cover) = self.inbox.split_at(LAND * LAND * 2);
        for row in 0..LAND {
            let mut h = 0_i16;
            for i in row * LAND..(row + 1) * LAND {
                h = h.wrapping_add(word(high, i) as i16);
                self.heights[i] = h;
            }
        }
        self.cover.copy_from_slice(cover);
        true
    }

    /// Takes a tile from the inbox. False: broken, and the tile counts as empty.
    pub fn take_tile(&mut self, column: i32, row: i32, len: usize) -> bool {
        let at = slot(column, row);
        let tops = &mut self.tops[at * CELLS * CELLS..(at + 1) * CELLS * CELLS];
        tops.fill(EMPTY);
        self.held[at] = Some((column, row));
        self.inbox
            .get(..len)
            .and_then(|bytes| fill(bytes, tops))
            .is_some()
    }

    /// Metres above the sea; water lies at about 0.
    pub fn ground(&self, x: f32, z: f32) -> f32 {
        let last = (LAND - 2) as f32;
        let (u, v) = (
            ((x + HALF) / LAND_SPACING).clamp(0.0, last + 0.999),
            ((z + HALF) / LAND_SPACING).clamp(0.0, last + 0.999),
        );
        let (i, j) = (floor(u).min(last), floor(v).min(last));
        let (fu, fv) = (u - i, v - j);
        let at = |di: usize, dj: usize| {
            f32::from(self.heights[(j as usize + dj) * LAND + i as usize + di]) * 0.1
        };
        let near = at(0, 0) + (at(1, 0) - at(0, 0)) * fu;
        let far = at(0, 1) + (at(1, 1) - at(0, 1)) * fu;
        if self.cover_at(x, z) == WATER {
            0.0
        } else {
            (near + (far - near) * fv).max(0.5)
        }
    }

    /// What the place is, as `AREA` in packages/newyork/tool/build.py; off the map lies the sea.
    pub fn cover_at(&self, x: f32, z: f32) -> u8 {
        let (i, j) = (
            floor((x + HALF) / COVER_SPACING + 0.5),
            floor((z + HALF) / COVER_SPACING + 0.5),
        );
        let side = COVER as f32;
        if i < 0.0 || j < 0.0 || i >= side || j >= side {
            return WATER;
        }
        self.cover[j as usize * COVER + i as usize]
    }

    /// The highest roof over a place, metres above the sea. None: nothing, or its tile is not here.
    pub fn roof(&self, x: f32, z: f32) -> Option<f32> {
        let (column, row) = Self::tile_at(x, z);
        if !self.holds(column, row) {
            return None;
        }
        let i = ((x + HALF - column as f32 * TILE) / CELL) as usize;
        let j = ((z + HALF - row as f32 * TILE) / CELL) as usize;
        let at = slot(column, row) * CELLS * CELLS + j.min(CELLS - 1) * CELLS + i.min(CELLS - 1);
        let top = self.tops[at];
        (top != EMPTY).then(|| f32::from(top) * 0.1)
    }
}

/// Draws the buildings of a tile into its map of tops.
fn fill(bytes: &[u8], tops: &mut [i16]) -> Option<()> {
    let head = |i: usize| Some(u32::from_le_bytes(*bytes.get(i * 4..)?.first_chunk()?));
    if head(0)? != MAGIC {
        return None;
    }
    let mut at = (1 + SECTIONS) * 4;
    let mut sections = [&bytes[..0]; 6];
    for (i, section) in sections.iter_mut().enumerate() {
        let len = head(1 + i)? as usize;
        *section = bytes.get(at..at.checked_add(len)?)?;
        at += len;
    }
    let [rings, sizes, points, top, _, ground] = sections;
    let count = points.len() / 4;
    let (mut ring, mut point) = (0, 0);
    let mut first = (0_i16, 0_i16);
    let mut outline: Vec<(f32, f32)> = Vec::new();
    let mut crossings: Vec<f32> = Vec::new();
    let mut ends: Vec<usize> = Vec::new();
    for b in 0..rings.len() / 2 {
        outline.clear();
        ends.clear();
        for _ in 0..word(rings, b) {
            if ring * 2 >= sizes.len() {
                return None;
            }
            let size = usize::from(word(sizes, ring));
            ring += 1;
            if point + size > count {
                return None;
            }
            let mut p = first;
            for k in 0..size {
                // All x, then all z.
                p.0 = p.0.wrapping_add(word(points, point + k) as i16);
                p.1 = p.1.wrapping_add(word(points, count + point + k) as i16);
                if k == 0 {
                    first = p;
                }
                let cells = 0.125 / CELL;
                outline.push((f32::from(p.0) * cells, f32::from(p.1) * cells));
            }
            point += size;
            ends.push(outline.len());
        }
        if b * 2 >= top.len() || b * 2 >= ground.len() {
            return None;
        }
        let high = i32::from(word(ground, b) as i16) + i32::from(word(top, b));
        let high = high.min(i32::from(i16::MAX)) as i16;
        let (low, up) = outline
            .iter()
            .fold((f32::MAX, f32::MIN), |(a, b), p| (a.min(p.1), b.max(p.1)));
        let rows = (floor(low + 0.5).max(0.0) as usize)..(floor(up + 0.5).max(0.0) as usize);
        for row in rows.start..rows.end.min(CELLS) {
            let line = row as f32 + 0.5;
            crossings.clear();
            let mut start = 0;
            for &end in &ends {
                for k in start..end {
                    let a = outline[k];
                    let b = outline[if k + 1 == end { start } else { k + 1 }];
                    if (a.1 <= line) != (b.1 <= line) {
                        crossings.push(a.0 + (line - a.1) / (b.1 - a.1) * (b.0 - a.0));
                    }
                }
                start = end;
            }
            crossings.sort_unstable_by(f32::total_cmp);
            for pair in crossings.chunks_exact(2) {
                let from = floor(pair[0] + 0.5).max(0.0) as usize;
                let to = (floor(pair[1] + 0.5).max(0.0) as usize).min(CELLS);
                for cell in from..to {
                    let old = &mut tops[row * CELLS + cell];
                    *old = (*old).max(high);
                }
            }
        }
    }
    Some(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// One square building, 20 m a side at (100, 200) in its tile, 30 m on ground at 5 m.
    fn tile() -> Vec<u8> {
        let words = |v: &[i16]| -> Vec<u8> {
            let b: Vec<[u8; 2]> = v.iter().map(|w| w.to_le_bytes()).collect();
            b.iter()
                .map(|w| w[0])
                .chain(b.iter().map(|w| w[1]))
                .collect()
        };
        let parts = [
            words(&[1]),
            words(&[4]),
            words(&[800, 160, 0, -160, 1600, 0, 160, 0]),
            words(&[300]),
            words(&[0]),
            words(&[50]),
        ];
        let mut out = MAGIC.to_le_bytes().to_vec();
        for i in 0..SECTIONS {
            out.extend((parts.get(i).map_or(0, Vec::len) as u32).to_le_bytes());
        }
        out.extend(parts.concat());
        out
    }

    #[test]
    fn a_building_stands_where_the_tile_says() {
        let mut city = City::new();
        let bytes = tile();
        city.inbox[..bytes.len()].copy_from_slice(&bytes);
        assert!(city.take_tile(20, 20, bytes.len()));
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
    fn broken_tiles_are_refused_at_any_length() {
        let mut city = City::new();
        let bytes = tile();
        city.inbox[..bytes.len()].copy_from_slice(&bytes);
        for len in 0..bytes.len() - 1 {
            city.take_tile(3, 3, len);
        }
        assert!(!city.take_tile(3, 3, 40));
        assert!(!city.take_land(7));
    }
}
