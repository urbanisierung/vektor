//! What people built along the paths: dry stone walls, field walls, rail fences, cairns and signposts, all found
//! by rule from `land.ways`.

use super::{Built, WILD, kind};
use crate::{
    Solid,
    land::{Cover, Land, MIN},
    map,
    maths::{fbm, hash},
};
use alloc::{vec, vec::Vec};
use core::f32::consts::TAU;
use netplay::glam::{Quat, Vec2, Vec3, Vec3Swizzles};

/// Side of a square for looking up points of the ways.
const CELL: f32 = 8.0;
const CELLS: usize = 256;
/// Nothing is built closer than this to the middle of a way.
const CLEAR: f32 = 2.4;
/// Length of a piece of wall, and half its thickness.
const PIECE: f32 = 4.0;
const THICK: f32 = 0.275;
/// Most pieces of road wall near each town, elsewhere, and of field wall; most spans of fence; most cairns and signs.
const TOWN: usize = 84;
const WILDER: usize = 70;
const FIELD: usize = 200;
const SPANS: usize = 50;
const CAIRNS: usize = 30;
const SIGNS: usize = 14;

/// The points of the ways by square.
struct Near {
    start: Vec<u32>,
    /// Way and point.
    list: Vec<(u16, u16)>,
}

fn cell(v: f32) -> usize {
    ((v - MIN) / CELL).clamp(0.0, (CELLS - 1) as f32) as usize
}

impl Near {
    fn new(ways: &[Vec<Vec2>]) -> Self {
        let square = |p: Vec2| cell(p.y) * CELLS + cell(p.x);
        let mut start = vec![0u32; CELLS * CELLS + 1];
        for p in ways.iter().flatten() {
            start[square(*p)] += 1;
        }
        // First the end of each square, then filled from the back.
        for i in 1..start.len() {
            start[i] += start[i - 1];
        }
        let mut list = vec![(0, 0); start[CELLS * CELLS] as usize];
        for (w, way) in ways.iter().enumerate() {
            for (i, p) in way.iter().enumerate() {
                let at = &mut start[square(*p)];
                *at -= 1;
                list[*at as usize] = (w as u16, i as u16);
            }
        }
        Self { start, list }
    }

    /// Way and point of those in the squares around p: all within `CELL`, and some farther.
    fn around(&self, p: Vec2) -> impl Iterator<Item = (usize, usize)> {
        let (i, j) = (cell(p.x), cell(p.y));
        (j.saturating_sub(1)..=(j + 1).min(CELLS - 1)).flat_map(move |j| {
            let first = j * CELLS + i.saturating_sub(1);
            let last = j * CELLS + (i + 1).min(CELLS - 1);
            self.list[self.start[first] as usize..self.start[last + 1] as usize]
                .iter()
                .map(|(w, i)| (usize::from(*w), usize::from(*i)))
        })
    }

    /// Whether no way comes within `reach` of p.
    fn clear(&self, land: &Land, p: Vec2, reach: f32) -> bool {
        self.around(p)
            .all(|(w, i)| land.ways[w][i].distance_squared(p) >= reach * reach)
    }
}

fn place(i: usize) -> Vec2 {
    Vec2::new(map::PLACES[i].x, map::PLACES[i].z)
}

/// Dry ground away from paths and places, where something may stand.
fn free(land: &Land, p: Vec2, steep: f32) -> bool {
    !matches!(land.cover(p.x, p.y), Cover::Path | Cover::Shingle)
        && land.water(p.x, p.y).is_none()
        && land.normal(p.x, p.y).y >= steep
        && map::PLACES
            .iter()
            .enumerate()
            .all(|(i, q)| place(i).distance_squared(p) > (q.flat + 1.0) * (q.flat + 1.0))
}

fn ground(land: &Land, p: Vec2) -> Vec3 {
    Vec3::new(p.x, land.height(p.x, p.y), p.y)
}

/// A box standing on p, its feet `sunk` in the ground.
fn post(land: &Land, p: Vec2, half: Vec3, sunk: f32, kind: u8) -> Solid {
    let at = ground(land, p) + Vec3::Y * (half.y - sunk);
    Solid::new(at, half, kind, WILD)
}

/// A box along the line from a to b, `up` above it, as long as the line and a little more.
fn beam(a: Vec3, b: Vec3, up: f32, wide: f32, high: f32, kind: u8) -> Solid {
    let d = b - a;
    let flat = d.xz().length();
    let turn = Quat::from_rotation_y(libm::atan2f(d.x, d.z))
        * Quat::from_rotation_x(-libm::atan2f(d.y, flat));
    let half = Vec3::new(wide, high, 0.5 * d.length() + 0.04);
    Solid::new((a + b) * 0.5 + Vec3::Y * up, half, kind, WILD).turned(turn)
}

struct Builder<'a> {
    land: &'a Land,
    near: Near,
    out: Vec<Solid>,
    /// Middles of the walls and fences so far, so that they do not run into each other.
    taken: Vec<(Vec2, usize)>,
    /// Which line is being built.
    line: usize,
}

impl Builder<'_> {
    /// Whether a wall or fence may run from a to b.
    fn open(&self, a: Vec2, b: Vec2) -> bool {
        let middle = a.lerp(b, 0.5);
        (0..=6).all(|i| {
            let p = a.lerp(b, i as f32 / 6.0);
            free(self.land, p, 0.8) && self.near.clear(self.land, p, CLEAR + 0.05)
        }) && self
            .taken
            .iter()
            .all(|(q, line)| *line == self.line || q.distance_squared(middle) > 9.0)
    }

    /// A piece of dry stone wall from a to b; its top is `ha` and `hb` over the ground there.
    fn piece(&mut self, a: Vec2, b: Vec2, ha: f32, hb: f32) {
        let (low, high) = (ground(self.land, a), ground(self.land, b));
        // Where the ground bends away from a straight piece, two short ones.
        let middle = a.lerp(b, 0.5);
        let bend = self.land.height(middle.x, middle.y) - 0.5 * (low.y + high.y);
        if bend.abs() > 0.18 && a.distance_squared(b) > 6.0 {
            let h = 0.5 * (ha + hb);
            self.piece(a, middle, ha, h);
            self.piece(middle, b, h, hb);
            return;
        }
        // Still too far from the ground: a gap.
        if bend.abs() > 0.25 {
            return;
        }
        let h = 0.5 * (ha + hb);
        // Feet 0.3 in the ground. A pitched box is lower across, so that its ends stand as high as it should.
        let level = low.xz().distance(high.xz()) / low.distance(high);
        let mut wall = beam(low, high, 0.0, THICK, 0.5 * (h + 0.3) * level, kind::STONE);
        wall.center += wall.rot * Vec3::Y * (0.5 * (h - 0.3) * level);
        self.out.push(wall);
        self.taken.push((middle, self.line));
    }

    /// The height of a whole wall at p: changes so slowly that neighbours meet.
    fn height(p: Vec2) -> f32 {
        1.05 + 0.2 * fbm(p.x / 23.0, p.y / 23.0, 2, 211).clamp(-0.5, 0.5)
    }

    /// A piece as time has left it: gone, half fallen or whole. Returns how many were built.
    fn worn(&mut self, a: Vec2, b: Vec2) -> usize {
        let m = a.lerp(b, 0.5);
        if fbm(m.x / 9.0, m.y / 9.0, 2, 223) < -0.34 || !self.open(a, b) {
            return 0;
        }
        let before = self.out.len();
        if fbm(m.x / 7.0, m.y / 7.0, 2, 227) > 0.3 {
            self.piece(a, b, 0.55, 0.5);
        } else {
            self.piece(a, b, Self::height(a), Self::height(b));
        }
        self.out.len() - before
    }

    /// Walls beside the roads: in the country of `town`, or here and there on meadows elsewhere.
    fn road_walls(&mut self, town: Option<usize>, most: usize) {
        let land = self.land;
        let mut built = 0;
        for way in land.ways.iter().take(map::ROADS.len()) {
            for side in [-1.0f32, 1.0] {
                self.line += 1;
                // Beside the i-th point.
                let beside = |i: usize| {
                    let along = way[(i + 2).min(way.len() - 1)] - way[i.saturating_sub(2)];
                    let p = way[i];
                    let off = 3.3 + 0.5 * fbm(p.x / 31.0, p.y / 31.0, 2, 229).clamp(-0.5, 0.5);
                    p + along.perp().normalize_or_zero() * side * off
                };
                // So that every road of a town gets some.
                let (mut i, mut here_built) = (0, 0);
                while i + 2 < way.len() && built < most && here_built < 14 {
                    let (a, b) = (beside(i), beside(i + 2));
                    i += 2;
                    let m = a.lerp(b, 0.5);
                    if !(2.0..5.5).contains(&a.distance(b)) {
                        continue;
                    }
                    let far = |t: usize| place(t).distance(m);
                    let in_country = |t: usize| (60.0..260.0).contains(&far(t));
                    // Which stretches of which side have a wall.
                    let luck = fbm(m.x / 55.0, m.y / 55.0, 2, 233 + u32::from(side > 0.0));
                    let here = match town {
                        Some(t) => in_country(t) && luck > -0.08,
                        None => {
                            ![0, 5, 7].into_iter().any(in_country)
                                && luck > 0.25
                                && [a, m, b]
                                    .iter()
                                    .all(|p| land.cover(p.x, p.y) == Cover::Meadow)
                        }
                    };
                    if here {
                        let n = self.worn(a, b);
                        built += n;
                        here_built += n;
                    }
                }
            }
        }
    }

    /// A line from `from`: along the contour, or `downhill` (or up), in the sense of `heading`.
    fn walk(&self, line: &mut Vec<Vec2>, heading: Vec2, downhill: bool, length: f32) -> Vec2 {
        let mut p = line[line.len() - 1];
        let side = heading;
        let mut heading = heading;
        for _ in 0..(length / PIECE) as usize {
            let height = |x: f32, z: f32| self.land.height(x, z);
            let slope = Vec2::new(
                height(p.x + 8.0, p.y) - height(p.x - 8.0, p.y),
                height(p.x, p.y + 8.0) - height(p.x, p.y - 8.0),
            ) / 16.0;
            if let Some(down) = (-slope).try_normalize() {
                let mut wish = if downhill { down } else { down.perp() };
                if wish.dot(heading) < 0.0 {
                    wish = -wish;
                }
                // Flat ground has no say.
                let say = (slope.length() * 4.0).min(0.35);
                let next = heading.lerp(wish, say).normalize_or(heading);
                // A side bends by 30 degrees at most, so that no pasture curls into itself.
                if next.dot(side) > 0.866 {
                    heading = next;
                }
            }
            p += heading * PIECE;
            line.push(p);
        }
        heading
    }

    /// Pastures round Haverley, each with a gate.
    fn field_walls(&mut self) {
        let home = place(0);
        let mut middles: Vec<Vec2> = Vec::new();
        let mut built = 0;
        for n in 0..90 {
            if middles.len() == 5 || built >= FIELD {
                break;
            }
            let luck = |salt| hash(n, 17, salt);
            // North (-z) round over east to south.
            let angle = (-0.6 + 1.2 * luck(1)) * core::f32::consts::PI;
            let out = Vec2::from_angle(angle);
            let seed = home + out * (145.0 + 105.0 * luck(2));
            if middles.iter().any(|m| m.distance(seed) < 85.0) {
                continue;
            }
            let (long, short) = (36.0 + 24.0 * luck(3), 28.0 + 20.0 * luck(4));
            let mut line = vec![seed];
            let first = self.walk(&mut line, out.perp(), false, long);
            let b = line.len() - 1;
            // Inwards, so that the four sides go round one way.
            let across = first.perp();
            let second = self.walk(&mut line, across, true, short);
            let c = line.len() - 1;
            let back = (line[0] - line[b]).normalize_or(-first);
            self.walk(&mut line, back.lerp(-second, 0.1), false, long * 0.85);
            let d = line.len() - 1;
            // Closed straight, with a slight bend.
            let (from, to) = (line[d], seed);
            let parts = (from.distance(to) / PIECE + 0.5).max(1.0) as usize;
            for i in 1..=parts {
                let t = i as f32 / parts as f32;
                let bend = (to - from).perp().normalize_or_zero() * 3.0 * t * (1.0 - t);
                line.push(from.lerp(to, t) + bend);
            }
            let fits = |a: Vec2, b: Vec2, own: &Self| {
                let m = a.lerp(b, 0.5);
                (120.0..300.0).contains(&home.distance(m))
                    && [a, m, b]
                        .iter()
                        .all(|p| own.land.cover(p.x, p.y) == Cover::Meadow)
                    && own.open(a, b)
            };
            self.line += 1;
            let good = line.windows(2).filter(|w| fits(w[0], w[1], self)).count();
            if good * 10 < (line.len() - 1) * 7 || crosses_itself(&line) {
                continue;
            }
            // The gate in the middle of one of the sides, where both posts can stand.
            let gate = [(c + d) / 2, b / 2, (b + c) / 2].into_iter().find_map(|i| {
                let (a, z) = (line[i], line[i + 1]);
                let along = (z - a).normalize_or_zero();
                let m = a.lerp(z, 0.5);
                // 3 m between posts 0.4 thick.
                let posts = [m - along * 1.7, m + along * 1.7];
                (fits(a, z, self) && posts.iter().all(|p| self.open(*p, *p))).then_some((i, posts))
            });
            let Some((gate, posts)) = gate else {
                continue;
            };
            let before = self.out.len();
            for (i, w) in line.windows(2).enumerate() {
                let (a, z) = (w[0], w[1]);
                if i == gate {
                    // What is left of this piece on both sides of the gate.
                    for (from, to) in [(a, posts[0]), (posts[1], z)] {
                        if (to - from).dot(z - a) > 0.0 && from.distance(to) > 0.3 {
                            self.piece(from, to, Self::height(from), Self::height(to));
                        }
                    }
                } else if fits(a, z, self) {
                    // Kept up better than those on the road.
                    if i + 1 == gate || i == gate + 1 {
                        self.piece(a, z, Self::height(a), Self::height(z));
                    } else {
                        self.worn(a, z);
                    }
                }
            }
            for p in posts {
                let half = Vec3::new(0.2, 0.8, 0.2);
                let along = line[gate + 1] - line[gate];
                let turn = Quat::from_rotation_y(libm::atan2f(along.x, along.y));
                self.out
                    .push(post(self.land, p, half, 0.3, kind::STONE).turned(turn));
            }
            built += self.out.len() - before;
            middles.push(seed);
        }
    }

    /// Stretches of split rail fence along `line`, `off` metres to its side.
    fn fences(&mut self, line: &[Vec2], off: f32, mut spans: usize) -> usize {
        // A point every 2.6 m beside the line.
        let mut posts = Vec::new();
        let mut gone = 0.0;
        for i in 1..line.len() {
            gone += line[i].distance(line[i - 1]);
            if gone >= 2.6 {
                gone -= 2.6;
                let along = line[i] - line[i - 1];
                let back = line[i] - along.normalize_or_zero() * gone;
                posts.push(back + along.perp().normalize_or_zero() * off);
            }
        }
        let mut i = 0;
        while i + 1 < posts.len() && spans > 0 {
            // 25 to 60 m.
            let most = (10 + (hash(i as i32, self.line as i32, 241) * 13.0) as usize).min(spans);
            self.line += 1;
            let mut n = 0;
            while n < most && i + n + 1 < posts.len() {
                let (a, b) = (posts[i + n], posts[i + n + 1]);
                // On level ground only: uphill a jump would not clear it.
                let level = self.land.normal(a.x, a.y).y > 0.97;
                if !level || !(1.8..3.4).contains(&a.distance(b)) || !self.open(a, b) {
                    break;
                }
                n += 1;
            }
            if n < 7 {
                i += n + 1;
                continue;
            }
            for k in 0..=n {
                let half = Vec3::new(0.06, 0.62, 0.06);
                self.out
                    .push(post(self.land, posts[i + k], half, 0.3, kind::WOOD));
            }
            for k in 0..n {
                let (a, b) = (posts[i + k], posts[i + k + 1]);
                // Low enough to jump, and below her chest: a rail up there would be taken for a wall to climb.
                for up in [0.42, 0.76] {
                    let (a, b) = (ground(self.land, a), ground(self.land, b));
                    self.out.push(beam(a, b, up, 0.04, 0.04, kind::WOOD));
                }
                self.taken.push((a.lerp(b, 0.5), self.line));
            }
            spans -= n;
            // A long gap before the next.
            i += n + 24;
        }
        spans
    }

    fn cairns(&mut self) {
        let land = self.land;
        let mut built: Vec<Vec2> = Vec::new();
        for (w, way) in land.ways.iter().enumerate() {
            let mut gone = 0.0;
            let mut next = 45.0;
            for i in 1..way.len().saturating_sub(1) {
                gone += way[i].distance(way[i - 1]);
                if gone < next || built.len() == CAIRNS {
                    continue;
                }
                let p = way[i];
                let across = (way[i + 1] - way[i - 1]).perp().normalize_or_zero();
                let first = if hash(w as i32, i as i32, 251) < 0.5 {
                    1.0
                } else {
                    -1.0
                };
                let spot = [first, -first]
                    .into_iter()
                    .map(|side| p + across * side * 2.25)
                    .find(|q| {
                        matches!(
                            land.cover(q.x, q.y),
                            Cover::Alp | Cover::Rock | Cover::Scree | Cover::Snow
                        ) && free(land, *q, 0.75)
                            && self.near.clear(land, *q, 2.15)
                    });
                let Some(q) = spot else {
                    continue;
                };
                gone = 0.0;
                next = 45.0 + 25.0 * hash(w as i32, i as i32, 257);
                // Another way's cairn will do.
                if built.iter().any(|c| c.distance(q) < 40.0) {
                    continue;
                }
                built.push(q);
                self.cairn(q, w as i32, i as i32);
            }
        }
    }

    fn cairn(&mut self, p: Vec2, w: i32, i: i32) {
        let stones = 3 + (hash(w, i, 263) * 2.0) as usize;
        let tall = 0.9 + 0.6 * hash(w, i, 269);
        let mut y = self.land.height(p.x, p.y) - 0.15;
        // Each stone 0.82 as high as the one below; the foot is in the ground.
        let sum: f32 = (0..stones).map(|k| libm::powf(0.82, k as f32)).sum();
        let mut high = (tall + 0.15) / sum;
        for k in 0..stones {
            let salt = 271 + 4 * k as u32;
            let wide = 0.38 - 0.07 * k as f32;
            let half = Vec3::new(
                wide * (0.85 + 0.3 * hash(w, i, salt)),
                0.5 * high,
                wide * (0.85 + 0.3 * hash(w, i, salt + 1)),
            );
            let shift = Vec2::new(hash(w, i, salt + 2) - 0.5, hash(w, i, salt + 3) - 0.5) * 0.12;
            let at = Vec3::new(p.x + shift.x, y + half.y, p.y + shift.y);
            let turn = Quat::from_rotation_y(hash(w, i, salt + 40) * TAU);
            self.out
                .push(Solid::new(at, half, kind::STONE, WILD).turned(turn));
            y += high;
            high *= 0.82;
        }
    }

    fn signposts(&mut self, signs: &[Sign]) {
        for sign in signs {
            let half = Vec3::new(0.07, 1.45, 0.07);
            self.out
                .push(post(self.land, sign.at.xz(), half, 0.3, kind::WOOD));
            for (k, (_, dir)) in sign.to.iter().enumerate() {
                let turn = Quat::from_rotation_y(libm::atan2f(-dir.y, dir.x));
                let at = sign.at
                    + Vec3::new(dir.x, 0.0, dir.y) * 0.55
                    + Vec3::Y * (2.45 - 0.22 * k as f32);
                let half = Vec3::new(0.55, 0.09, 0.025);
                self.out
                    .push(Solid::new(at, half, kind::WOOD, WILD).turned(turn));
            }
        }
    }
}

/// Whether two pieces of the line that are not neighbours cross.
fn crosses_itself(line: &[Vec2]) -> bool {
    let side = |a: Vec2, b: Vec2, p: Vec2| (b - a).perp_dot(p - a) > 0.0;
    let n = line.len() - 1;
    (0..n).any(|i| {
        // The first and the last meet at the seed.
        (i + 2..n - usize::from(i == 0)).any(|j| {
            let (a, b, c, d) = (line[i], line[i + 1], line[j], line[j + 1]);
            side(a, b, c) != side(a, b, d) && side(c, d, a) != side(c, d, b)
        })
    })
}

/// A signpost where ways part.
pub struct Sign {
    /// The foot of the post.
    pub at: Vec3,
    /// Per arm the place it leads to (index of `map::PLACES`) and its direction.
    pub to: Vec<(u8, Vec2)>,
}

/// The place where each end of a way is, or the nearest to it.
fn ends(way: &[Vec2]) -> [u8; 2] {
    [way[0], way[way.len() - 1]].map(|p| {
        (0..map::PLACES.len())
            .min_by(|a, b| place(*a).distance(p).total_cmp(&place(*b).distance(p)))
            .unwrap_or(0) as u8
    })
}

/// Points where one way leaves another by more than 5 m.
fn forks(land: &Land, near: &Near) -> Vec<Vec2> {
    let mut found: Vec<Vec2> = Vec::new();
    for (a, way) in land.ways.iter().enumerate() {
        for b in (0..land.ways.len()).filter(|b| *b != a) {
            let off = |p: Vec2| {
                near.around(p)
                    .filter(|(w, _)| *w == b)
                    .map(|(w, i)| land.ways[w][i].distance(p))
                    .fold(CELL, f32::min)
            };
            // Both ways along: leaving and joining.
            for back in [false, true] {
                let mut joined = None;
                for i in 0..way.len() {
                    let p = way[if back { way.len() - 1 - i } else { i }];
                    let d = off(p);
                    if d < 2.0 {
                        joined = Some(p);
                    } else if d > 5.0
                        && let Some(q) = joined.take()
                        && found.iter().all(|f| f.distance(q) >= 40.0)
                    {
                        found.push(q);
                    }
                }
            }
        }
    }
    found
}

/// The signposts of the valley; texts are painted on them later.
pub fn signs(land: &Land) -> Vec<Sign> {
    signs_near(land, &Near::new(&land.ways))
}

fn signs_near(land: &Land, near: &Near) -> Vec<Sign> {
    let mut signs = Vec::new();
    for fork in forks(land, near) {
        if signs.len() == SIGNS {
            break;
        }
        // Beside the fork, not on a way.
        let spot = (0..6)
            .flat_map(|r| (0..16).map(move |a| (2.7 + 0.8 * r as f32, a as f32 * TAU / 16.0)))
            .map(|(r, a)| fork + Vec2::from_angle(a) * r)
            .find(|p| free(land, *p, 0.75) && near.clear(land, *p, CLEAR));
        let Some(spot) = spot else {
            continue;
        };
        // Every way through here, both ways along: a point far on, one for the arm, and where it ends up.
        let mut arms: Vec<(Vec2, Vec2, u8, usize)> = Vec::new();
        for (w, way) in land.ways.iter().enumerate() {
            let Some((i, d)) = near
                .around(fork)
                .filter(|(o, _)| *o == w)
                .map(|(_, i)| (i, way[i].distance(fork)))
                .min_by(|a, b| a.1.total_cmp(&b.1))
            else {
                continue;
            };
            if d > 4.0 {
                continue;
            }
            let [from, to] = ends(way);
            let last = way.len() - 1;
            // 30 m on to tell ways apart, 16 m for the direction.
            for (far, at, goal, left) in [
                ((i + 15).min(last), (i + 8).min(last), to, last - i),
                (i.saturating_sub(15), i.saturating_sub(8), from, i),
            ] {
                if left < 8 {
                    continue;
                }
                let (far, at) = (way[far], way[at]);
                match arms.iter_mut().find(|arm| arm.0.distance(far) < 7.0) {
                    // Of two places the same way, the nearer.
                    Some(arm) if left < arm.3 => (arm.2, arm.3) = (goal, left),
                    Some(_) => {}
                    None => arms.push((far, at, goal, left)),
                }
            }
        }
        if arms.len() < 3 {
            continue;
        }
        let at = ground(land, spot);
        let to = arms
            .iter()
            .take(4)
            .filter_map(|arm| Some((arm.2, (arm.1 - fork).try_normalize()?)))
            .collect();
        signs.push(Sign { at, to });
    }
    signs
}

pub fn build(land: &Land, built: &mut Built) {
    let mut b = Builder {
        land,
        near: Near::new(&land.ways),
        out: Vec::new(),
        taken: Vec::new(),
        line: 0,
    };
    // Signs first: they matter most. Walls then keep away from their posts.
    let signs = signs_near(land, &b.near);
    b.signposts(&signs);
    b.taken.extend(signs.iter().map(|s| (s.at.xz(), 0)));
    b.cairns();
    b.field_walls();
    for town in [0, 7, 5] {
        b.road_walls(Some(town), TOWN);
    }
    // The brook is the second stream; the lake road goes from Haverley past the Glasswater.
    let brook: Vec<Vec2> = land
        .banks
        .iter()
        .scan(0, |streams, bank| {
            *streams += u32::from(bank.first);
            Some((*streams, bank.at))
        })
        .filter_map(|(stream, at)| (stream == 2).then_some(at))
        .collect();
    let left = b.fences(&brook, 6.5, SPANS / 2);
    let spans = SPANS / 2 + left;
    let left = b.fences(&land.ways[1], 3.2, spans);
    let left = b.fences(&land.ways[2], -3.2, left);
    b.fences(&land.ways[1], -3.2, left);
    b.road_walls(None, WILDER);
    built.solids.append(&mut b.out);
}
