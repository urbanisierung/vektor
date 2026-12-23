//! Ways through the garage for computer drivers: a few waypoints per deck, joined where a car has
//! a clear run between them and over the ramps. Works on the floor plan, `Vec2::new(x, z)`.

use crate::{
    MAX_CARS,
    car::RIDE_HEIGHT,
    level::{BoxKind, DECKS, HALF_X, HALF_Z, Level, RAMP_HALF_X, RAMP_HALF_Z, RAMP_Z, STOREY},
};
use glam::{Vec2, Vec3};

const PER_DECK: usize = 11;
pub const NODES: usize = PER_DECK * DECKS;
const RAMPS: usize = DECKS - 1;
/// Waypoints of a deck. The two at each ramp line stand in front of the ramp's ends.
const PLAN: [Vec2; PER_DECK] = [
    Vec2::new(-24.0, 0.0),
    Vec2::new(0.0, 0.0),
    Vec2::new(24.0, 0.0),
    Vec2::new(-21.5, RAMP_Z),
    Vec2::new(21.5, RAMP_Z),
    Vec2::new(-21.5, -RAMP_Z),
    Vec2::new(21.5, -RAMP_Z),
    Vec2::new(-24.0, 18.0),
    Vec2::new(24.0, 18.0),
    Vec2::new(-24.0, -18.0),
    Vec2::new(24.0, -18.0),
];
/// Metres kept between the car's middle and concrete when looking for a clear run.
const SIGHT_PAD: f32 = 1.25;
/// The same for a car already on its way, which may have strayed from the middle of the road.
const TIGHT_PAD: f32 = 0.95;
const RAMP_LENGTH: f32 = 43.0;
/// From here on, seen from the ramp's middle, a car fits below the ramp.
const HEADROOM_X: f32 = 1.0;
const MAX_PILLARS: usize = 32;
const FAR: f32 = 1e6;

/// Where a car is: on a deck, or on the ramp that rises from a deck.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Place {
    Deck(usize),
    Ramp(usize),
}

/// A spot in the garage.
#[derive(Clone, Copy, Debug)]
pub struct Spot {
    pub at: Vec2,
    pub place: Place,
}

impl Spot {
    /// `pos` is a car's body position.
    pub fn of(pos: Vec3) -> Self {
        let at = Vec2::new(pos.x, pos.z);
        let height = (pos.y - RIDE_HEIGHT) / STOREY;
        for ramp in 0..RAMPS {
            let (side, rise) = lie(ramp);
            let up = ramp as f32 + 0.5 + rise * at.x / (2.0 * RAMP_HALF_X);
            if at.x.abs() < RAMP_HALF_X
                && (at.y - side * RAMP_Z).abs() < RAMP_HALF_Z
                && (height - up).abs() < 0.2
            {
                return Self {
                    at,
                    place: Place::Ramp(ramp),
                };
            }
        }
        // `as usize` saturates below zero.
        let deck = ((height + 0.2) as usize).min(DECKS - 1);
        Self {
            at,
            place: Place::Deck(deck),
        }
    }
}

/// The side (sign of z) of a ramp and the direction (sign of x) it rises in.
fn lie(ramp: usize) -> (f32, f32) {
    if ramp.is_multiple_of(2) {
        (1.0, 1.0)
    } else {
        (-1.0, -1.0)
    }
}

/// The waypoints before a ramp's low and high end.
fn ends(ramp: usize) -> [usize; 2] {
    let (low, high) = if ramp.is_multiple_of(2) {
        (3, 4)
    } else {
        (6, 5)
    };
    [ramp * PER_DECK + low, (ramp + 1) * PER_DECK + high]
}

/// Distance along a unit `dir` at which a ray from `o` enters the box, if it does. A ray that
/// starts inside only counts while it goes deeper, so that a car can get out or along.
fn enter(o: Vec2, dir: Vec2, center: Vec2, half: Vec2) -> Option<f32> {
    let p = o - center;
    if p.x.abs() < half.x && p.y.abs() < half.y {
        let axis = usize::from(half.y - p.y.abs() < half.x - p.x.abs());
        return (dir[axis] * p[axis].signum() < -0.1).then_some(0.0);
    }
    let (mut near, mut far) = (0.0_f32, FAR);
    for axis in 0..2 {
        if dir[axis].abs() < 1e-6 {
            if p[axis].abs() >= half[axis] {
                return None;
            }
            continue;
        }
        let side = half[axis] * dir[axis].signum();
        near = near.max((-side - p[axis]) / dir[axis]);
        far = far.min((side - p[axis]) / dir[axis]);
    }
    (near < far).then_some(near)
}

/// Metres to every waypoint by the shortest way.
pub type Field = [f32; NODES];

#[derive(Clone, Debug)]
pub struct Nav {
    pillars: [[Vec2; MAX_PILLARS]; DECKS],
    pillar_count: [usize; DECKS],
    pillar_half: f32,
    apart: [[f32; NODES]; NODES],
}

pub fn node(index: usize) -> Spot {
    Spot {
        at: PLAN[index % PER_DECK],
        place: Place::Deck(index / PER_DECK),
    }
}

impl Nav {
    /// For `Level::deck9`: the ramps come from the constants in `level`, the pillars from its boxes.
    pub fn new(level: &Level) -> Self {
        let mut nav = Self {
            pillars: [[Vec2::ZERO; MAX_PILLARS]; DECKS],
            pillar_count: [0; DECKS],
            pillar_half: 0.0,
            apart: [[FAR; NODES]; NODES],
        };
        for b in level.boxes().iter().filter(|b| b.kind == BoxKind::Pillar) {
            let deck = b.deck as usize;
            nav.pillars[deck][nav.pillar_count[deck]] = Vec2::new(b.center.x, b.center.z);
            nav.pillar_count[deck] += 1;
            nav.pillar_half = nav.pillar_half.max(b.half.x);
        }
        for a in 0..NODES {
            nav.apart[a][a] = 0.0;
            for b in 0..NODES {
                if a != b && nav.sees_past(node(a), node(b), SIGHT_PAD) {
                    nav.apart[a][b] = node(a).at.distance(node(b).at);
                }
            }
        }
        for ramp in 0..RAMPS {
            let [low, high] = ends(ramp);
            nav.apart[low][high] = RAMP_LENGTH;
            nav.apart[high][low] = RAMP_LENGTH;
        }
        for via in 0..NODES {
            for a in 0..NODES {
                for b in 0..NODES {
                    nav.apart[a][b] = nav.apart[a][b].min(nav.apart[a][via] + nav.apart[via][b]);
                }
            }
        }
        nav
    }

    /// Free metres from `from` along a unit `dir`, at most `max`, `pad` away from all concrete.
    /// A ramp is closed at its far end unless it is the one in `via`.
    pub fn clear(&self, from: Spot, dir: Vec2, max: f32, pad: f32, via: Option<usize>) -> f32 {
        let o = from.at;
        let mut free = max;
        let mut hit = |center: Vec2, half: Vec2| {
            if let Some(t) = enter(o, dir, center, half + Vec2::splat(pad)) {
                free = free.min(t);
            }
        };
        let (long, short) = (RAMP_HALF_X, 0.3);
        let ramp_side = |ramp: usize, sign: f32| {
            Vec2::new(0.0, lie(ramp).0 * RAMP_Z + sign * (RAMP_HALF_Z + 0.15))
        };
        match from.place {
            Place::Ramp(ramp) => {
                for sign in [-1.0, 1.0] {
                    hit(ramp_side(ramp, sign), Vec2::new(long, 0.15));
                }
            }
            Place::Deck(deck) => {
                let half = Vec2::splat(self.pillar_half);
                for &p in &self.pillars[deck][..self.pillar_count[deck]] {
                    hit(p, half);
                }
                if deck < RAMPS {
                    // The ramp up: its sides, as far as they are too low to pass below.
                    let (side, rise) = lie(deck);
                    let reach = (RAMP_HALF_X + HEADROOM_X) / 2.0;
                    let x = rise * (HEADROOM_X - reach);
                    for sign in [-1.0, 1.0] {
                        let z = ramp_side(deck, sign).y;
                        hit(Vec2::new(x, z), Vec2::new(reach, 0.15));
                    }
                    if via != Some(deck) {
                        // Too low to pass below, as long as it is not yet a floor to drive on.
                        let (from, to) = (-8.0, HEADROOM_X);
                        let middle = Vec2::new(rise * (from + to) / 2.0, side * RAMP_Z);
                        hit(middle, Vec2::new((to - from) / 2.0, RAMP_HALF_Z));
                    }
                }
                if deck > 0 {
                    // The hole of the ramp from below, fenced but for its high end.
                    let (side, rise) = lie(deck - 1);
                    for sign in [-1.0, 1.0] {
                        hit(ramp_side(deck - 1, sign), Vec2::new(long, 0.15));
                    }
                    if via != Some(deck - 1) {
                        let end = Vec2::new(-rise * (long + 0.15), side * RAMP_Z);
                        hit(end, Vec2::new(short, RAMP_HALF_Z));
                    }
                }
            }
        }
        for (axis, half) in [(0, HALF_X), (1, HALF_Z)] {
            if dir[axis].abs() > 1e-6 {
                let wall = (half - 0.3 - pad) * dir[axis].signum();
                free = free.min(((wall - o[axis]) / dir[axis]).max(0.0));
            }
        }
        free
    }

    /// The ramp to drive over from `a` to get to `b` in a straight line.
    fn ramp_between(a: Spot, b: Spot) -> Option<usize> {
        // In line with the ramp, before the end that opens on this deck.
        let before = |s: Spot, deck: usize, ramp: usize| {
            let (side, rise) = lie(ramp);
            let outward = if deck == ramp { -rise } else { rise };
            (s.at.y - side * RAMP_Z).abs() < RAMP_HALF_Z - SIGHT_PAD
                && s.at.x * outward > RAMP_HALF_X - 1.0
                && s.at.x * outward < 27.0
        };
        match (a.place, b.place) {
            (Place::Ramp(r), Place::Ramp(q)) => (r == q).then_some(r),
            (Place::Ramp(r), Place::Deck(d)) | (Place::Deck(d), Place::Ramp(r)) => {
                let s = if a.place == Place::Deck(d) { a } else { b };
                ((d == r || d == r + 1) && before(s, d, r)).then_some(r)
            }
            (Place::Deck(d), Place::Deck(e)) => {
                let r = d.min(e);
                (d.abs_diff(e) == 1 && before(a, d, r) && before(b, e, r)).then_some(r)
            }
        }
    }

    /// Whether a car can drive from `a` to `b` in a straight line.
    pub fn sees(&self, a: Spot, b: Spot) -> bool {
        self.sees_past(a, b, TIGHT_PAD)
    }

    fn sees_past(&self, a: Spot, b: Spot, pad: f32) -> bool {
        if a.place != b.place {
            return Self::ramp_between(a, b).is_some();
        }
        let way = b.at - a.at;
        let far = way.length();
        far < 0.1 || self.clear(a, way / far, far, pad, None) >= far
    }

    /// The waypoints in sight of `from`, with their distance.
    fn near(&self, from: Spot) -> impl Iterator<Item = (usize, f32)> {
        let decks = match from.place {
            Place::Deck(d) => d.saturating_sub(1)..(d + 2).min(DECKS),
            Place::Ramp(r) => r..r + 2,
        };
        (decks.start * PER_DECK..decks.end * PER_DECK)
            .filter(move |&n| self.sees(from, node(n)))
            .map(move |n| (n, from.at.distance(node(n).at)))
    }

    /// Metres to drive between two waypoints.
    pub fn apart(&self, a: usize, b: usize) -> f32 {
        self.apart[a][b]
    }

    pub fn field(&self, from: Spot) -> Field {
        let mut field = [FAR; NODES];
        let mut any = false;
        for (n, far) in self.near(from) {
            any = true;
            for (f, apart) in field.iter_mut().zip(&self.apart[n]) {
                *f = f.min(far + apart);
            }
        }
        if !any {
            // Too close to concrete to see anything: the closest waypoint will do.
            let deck = match from.place {
                Place::Deck(d) | Place::Ramp(d) => d,
            };
            let near = (deck * PER_DECK..(deck + 1) * PER_DECK)
                .min_by(|&a, &b| {
                    let far = |n| from.at.distance_squared(node(n).at);
                    far(a).total_cmp(&far(b))
                })
                .unwrap_or(0);
            let far = from.at.distance(node(near).at);
            for (f, apart) in field.iter_mut().zip(&self.apart[near]) {
                *f = far + apart;
            }
        }
        field
    }

    /// Metres to drive from `a` to `b`, whose field is `field`.
    pub fn distance(&self, a: Spot, b: Spot, field: &Field) -> f32 {
        if self.sees(a, b) {
            return a.at.distance(b.at);
        }
        self.near(a)
            .map(|(n, far)| far + field[n])
            .fold(FAR, f32::min)
    }

    /// Where to head from `a` to get to `b`, whose field is `field`: a point in sight, and the ramp
    /// that leads there.
    pub fn next(&self, a: Spot, b: Spot, field: &Field) -> (Spot, Option<usize>) {
        if self.sees(a, b) {
            return (b, Self::ramp_between(a, b));
        }
        let mut best = (FAR, None);
        for (n, far) in self.near(a) {
            // Having arrived, look past the waypoint.
            let cost = far + field[n] + if far < 2.5 { 5.0 } else { 0.0 };
            if cost < best.0 {
                best = (cost, Some(n));
            }
        }
        match best.1 {
            Some(n) => (node(n), Self::ramp_between(a, node(n))),
            None => {
                let near = (0..NODES)
                    .filter(|&n| node(n).place == a.place)
                    .min_by(|&n, &m| {
                        let far = |n| a.at.distance_squared(node(n).at);
                        far(n).total_cmp(&far(m))
                    })
                    .map_or(b, node);
                (near, None)
            }
        }
    }
}

/// Fields of all cars, computed when asked for.
pub(crate) type Fields = [Option<Field>; MAX_CARS];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_waypoint_reaches_every_other() {
        let nav = Nav::new(&Level::deck9());
        for (a, row) in nav.apart.iter().enumerate() {
            for (b, way) in row.iter().enumerate() {
                assert!(*way < 400.0, "{a} {b}: {way}");
            }
        }
    }

    #[test]
    fn spots_know_ramps_from_decks() {
        let place =
            |x: f32, floor: f32, z: f32| Spot::of(Vec3::new(x, floor + RIDE_HEIGHT, z)).place;
        assert_eq!(place(0.0, 0.0, 0.0), Place::Deck(0));
        assert_eq!(place(0.0, STOREY / 2.0, 12.0), Place::Ramp(0));
        assert_eq!(place(8.0, 0.0, 12.0), Place::Deck(0));
        assert_eq!(place(-7.0, 1.75 * STOREY, -12.0), Place::Ramp(1));
        assert_eq!(place(0.0, 3.0 * STOREY, 0.0), Place::Deck(3));
        assert_eq!(place(0.0, -0.05, 0.0), Place::Deck(0));
    }

    #[test]
    fn pillars_walls_and_ramps_block_the_view() {
        let nav = Nav::new(&Level::deck9());
        let at = |x: f32, z: f32| Spot {
            at: Vec2::new(x, z),
            place: Place::Deck(0),
        };
        assert!(nav.sees(at(-24.0, 0.0), at(24.0, 0.0)));
        assert!(!nav.sees(at(4.0, 0.0), at(4.0, 7.0)));
        assert!(!nav.sees(at(-20.0, 12.0), at(20.0, 12.0)));
        // Below the high end of the ramp.
        assert!(nav.sees(at(8.0, 0.0), at(8.0, 12.0)));
        let free = nav.clear(at(0.0, 0.0), Vec2::X, 99.0, 1.0, None);
        assert!((free - 30.7).abs() < 0.01);
    }
}
