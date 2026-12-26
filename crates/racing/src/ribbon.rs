//! The road: a centre line with heights, and on each side the width, the camber, a kerb, what lies
//! beside the road, and a wall. The picture is built from the same formulas (`Ribbon::at`), so what
//! one sees is what one drives on.

use crate::maths::{lerp, smooth, sqrt};
use netplay::glam::{Vec2, Vec3};

/// Across the kerb, m.
pub const KERB: f32 = 1.3;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Surface {
    #[default]
    Asphalt = 0,
    Kerb = 1,
    Grass = 2,
    Gravel = 3,
    /// Painted asphalt: slippery in the wet.
    Paint = 4,
    Concrete = 5,
}

impl Surface {
    /// Friction as a share of dry asphalt, and drag as a share of the load.
    pub fn feel(self, wet: f32) -> (f32, f32) {
        let (dry, soaked, drag) = match self {
            Self::Asphalt => (1.0, 0.72, 0.0),
            Self::Kerb => (0.95, 0.55, 0.0),
            Self::Grass => (0.42, 0.26, 0.09),
            Self::Gravel => (0.55, 0.48, 0.28),
            Self::Paint => (0.97, 0.58, 0.0),
            Self::Concrete => (0.98, 0.70, 0.0),
        };
        (lerp(dry, soaked, wet), drag)
    }
    pub fn from_raw(raw: u8) -> Option<Self> {
        Some(match raw {
            0 => Self::Asphalt,
            1 => Self::Kerb,
            2 => Self::Grass,
            3 => Self::Gravel,
            4 => Self::Paint,
            5 => Self::Concrete,
            _ => return None,
        })
    }
}

/// One side of the road. Distances are from the centre line, in metres outwards.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Edge {
    pub width: f32,
    /// Rise per metre outwards; negative falls.
    pub camber: f32,
    /// Height of the kerb at its crown, 0 for none.
    pub kerb: f32,
    /// Rise per metre outwards beyond the kerb.
    pub verge: f32,
    /// From the edge of the road to here lies `near`, and `far` beyond, up to the wall.
    pub apron: f32,
    pub wall: f32,
    pub near: Surface,
    pub far: Surface,
}

impl Edge {
    fn mix(a: &Self, b: &Self, t: f32) -> Self {
        let n = if t < 0.5 { a } else { b };
        Self {
            width: lerp(a.width, b.width, t),
            camber: lerp(a.camber, b.camber, t),
            kerb: lerp(a.kerb, b.kerb, t),
            verge: lerp(a.verge, b.verge, t),
            apron: lerp(a.apron, b.apron, t),
            wall: lerp(a.wall, b.wall, t),
            near: n.near,
            far: n.far,
        }
    }
    /// Height over the centre line and its rise per metre, `out` metres outwards.
    fn rise(&self, out: f32) -> (f32, f32) {
        if out <= self.width {
            return (self.camber * out, self.camber);
        }
        let beyond = out - self.width;
        let edge = self.camber * self.width;
        // Up to the crown at 60 % of the kerb, and down again.
        let (bump, steep) = if self.kerb > 0.0 && beyond < KERB {
            let crown = 0.6 * KERB;
            if beyond < crown {
                (self.kerb * beyond / crown, self.kerb / crown)
            } else {
                let down = KERB - crown;
                (self.kerb * (KERB - beyond) / down, -self.kerb / down)
            }
        } else {
            (0.0, 0.0)
        };
        // The camber goes over into the verge without an edge.
        let slope = lerp(self.camber, self.verge, smooth(0.0, 6.0, beyond));
        let mean = lerp(self.camber, self.verge, 0.5 * smooth(0.0, 6.0, beyond));
        let flat = if beyond > 6.0 {
            0.5 * (self.camber + self.verge) * 6.0 + self.verge * (beyond - 6.0)
        } else {
            mean * beyond
        };
        (edge + flat + bump, slope + steep)
    }
    pub fn surface(&self, out: f32) -> Surface {
        if out <= self.width {
            Surface::Asphalt
        } else if self.kerb > 0.0 && out < self.width + KERB {
            Surface::Kerb
        } else if out < self.apron {
            self.near
        } else {
            self.far
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Node {
    /// On the centre line.
    pub pos: Vec3,
    pub left: Edge,
    pub right: Edge,
}

/// Where something is along the road.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Spot {
    /// Metres from the start of the line, and to the right of it.
    pub s: f32,
    pub d: f32,
    /// Height of the ground here.
    pub y: f32,
    pub normal: Vec3,
    pub surface: Surface,
    /// Distance from the centre line to the wall on this side.
    pub wall: f32,
    /// Between nodes `seg` and the next one, `t` of the way.
    pub seg: u16,
    pub t: f32,
}

/// Immutable once made.
#[derive(Clone, Debug)]
pub struct Ribbon {
    pub nodes: Vec<Node>,
    /// Its end leads to its start.
    pub closed: bool,
    /// Distance of each node from the first; one more, the length, at the end when closed.
    s: Vec<f32>,
    /// Unit vector ahead at each node, level.
    ahead: Vec<Vec2>,
    /// Rise per metre at each node.
    slope: Vec<f32>,
    /// 1 / m, positive to the right.
    pub curve: Vec<f32>,
}

impl Ribbon {
    /// At least four nodes, a few metres apart.
    pub fn new(nodes: Vec<Node>, closed: bool) -> Self {
        let n = nodes.len();
        assert!((4..=usize::from(u16::MAX)).contains(&n));
        let flat = |i: usize| Vec2::new(nodes[i].pos.x, nodes[i].pos.z);
        let next = |i: usize| {
            if closed {
                (i + 1) % n
            } else {
                (i + 1).min(n - 1)
            }
        };
        let prev = |i: usize| {
            if closed {
                (i + n - 1) % n
            } else {
                i.saturating_sub(1)
            }
        };
        let mut s = vec![0.0; n + usize::from(closed)];
        for i in 1..s.len() {
            s[i] = s[i - 1] + flat(i % n).distance(flat(i - 1));
        }
        let ahead: Vec<Vec2> = (0..n)
            .map(|i| (flat(next(i)) - flat(prev(i))).normalize_or(Vec2::NEG_Y))
            .collect();
        let slope = (0..n)
            .map(|i| {
                let run = flat(next(i)).distance(flat(i)) + flat(i).distance(flat(prev(i)));
                (nodes[next(i)].pos.y - nodes[prev(i)].pos.y) / run.max(0.01)
            })
            .collect();
        let curve = (0..n)
            .map(|i| {
                let (a, b) = (ahead[prev(i)], ahead[next(i)]);
                let run = flat(next(i)).distance(flat(i)) + flat(i).distance(flat(prev(i)));
                a.perp_dot(b).clamp(-1.0, 1.0) / run.max(0.01)
            })
            .collect();
        Self {
            nodes,
            closed,
            s,
            ahead,
            slope,
            curve,
        }
    }

    /// From a file as `crates/formula/tool/build.py` writes it: "TRK1", nodes and 1 for a closed road as `u32`, then per
    /// node its place and for left and right the eight fields of `Edge`, all `f32`, little-endian.
    pub fn read(bytes: &[u8]) -> Option<Self> {
        let (head, body) = bytes.split_at_checked(12)?;
        let word = |i: usize| Some(u32::from_le_bytes(head.get(i..i + 4)?.try_into().ok()?));
        let count = word(4)? as usize;
        if &head[..4] != b"TRK1" || body.len() != count * 76 || !(4..60_000).contains(&count) {
            return None;
        }
        let nodes = body.as_chunks::<76>().0.iter().map(|raw| {
            let mut v = [0.0_f32; 19];
            for (v, raw) in v.iter_mut().zip(raw.as_chunks::<4>().0) {
                *v = f32::from_le_bytes(*raw);
            }
            let edge = |v: &[f32]| {
                Some(Edge {
                    width: v[0],
                    camber: v[1],
                    kerb: v[2],
                    verge: v[3],
                    apron: v[4],
                    wall: v[5],
                    near: Surface::from_raw(v[6] as u8)?,
                    far: Surface::from_raw(v[7] as u8)?,
                })
            };
            Some(Node {
                pos: Vec3::new(v[0], v[1], v[2]),
                left: edge(&v[3..11])?,
                right: edge(&v[11..])?,
            })
        });
        Some(Self::new(nodes.collect::<Option<_>>()?, word(8)? == 1))
    }

    pub fn length(&self) -> f32 {
        self.s[self.s.len() - 1]
    }
    fn segments(&self) -> usize {
        self.s.len() - 1
    }
    fn after(&self, seg: usize) -> usize {
        (seg + 1) % self.nodes.len()
    }
    /// Into 0..length on a closed road, clamped on an open one.
    pub fn wrap(&self, s: f32) -> f32 {
        let l = self.length();
        if !self.closed {
            return s.clamp(0.0, l);
        }
        let mut s = s;
        while s >= l {
            s -= l;
        }
        while s < 0.0 {
            s += l;
        }
        s
    }
    /// From `a` to `b` the short way, positive ahead.
    pub fn gap(&self, a: f32, b: f32) -> f32 {
        let (l, g) = (self.length(), b - a);
        if !self.closed {
            g
        } else if g > 0.5 * l {
            g - l
        } else if g < -0.5 * l {
            g + l
        } else {
            g
        }
    }
    /// Segment and share of the way for a distance.
    pub fn seek(&self, s: f32) -> (usize, f32) {
        let s = self.wrap(s);
        let (mut lo, mut hi) = (0, self.segments());
        while hi - lo > 1 {
            let mid = (lo + hi) / 2;
            if self.s[mid] <= s {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        let span = self.s[lo + 1] - self.s[lo];
        (lo, ((s - self.s[lo]) / span).clamp(0.0, 1.0))
    }

    fn base(&self, seg: usize, t: f32) -> (f32, f32) {
        let (a, b) = (seg, self.after(seg));
        let run = self.s[seg + 1] - self.s[seg];
        let (ya, yb) = (self.nodes[a].pos.y, self.nodes[b].pos.y);
        let (ma, mb) = (self.slope[a] * run, self.slope[b] * run);
        // Hermite: heights and slopes without kinks.
        let (t2, t3) = (t * t, t * t * t);
        let y = (2.0 * t3 - 3.0 * t2 + 1.0) * ya
            + (t3 - 2.0 * t2 + t) * ma
            + (3.0 * t2 - 2.0 * t3) * yb
            + (t3 - t2) * mb;
        let dy = (6.0 * t2 - 6.0 * t) * (ya - yb)
            + (3.0 * t2 - 4.0 * t + 1.0) * ma
            + (3.0 * t2 - 2.0 * t) * mb;
        (y, dy / run)
    }

    /// Left and right side at a place of the line.
    pub fn edges(&self, seg: usize, t: f32) -> (Edge, Edge) {
        let (a, b) = (&self.nodes[seg], &self.nodes[self.after(seg)]);
        (
            Edge::mix(&a.left, &b.left, t),
            Edge::mix(&a.right, &b.right, t),
        )
    }
    /// Unit vector ahead, level.
    pub fn heading(&self, seg: usize, t: f32) -> Vec2 {
        self.ahead[seg]
            .lerp(self.ahead[self.after(seg)], t)
            .normalize_or(Vec2::NEG_Y)
    }
    /// The same at a node.
    pub fn heading_at(&self, node: usize) -> Vec2 {
        self.ahead[node]
    }
    /// Rise per metre at a node.
    pub fn rise(&self, node: usize) -> f32 {
        self.slope[node]
    }
    fn centre(&self, seg: usize, t: f32) -> Vec2 {
        let (a, b) = (self.nodes[seg].pos, self.nodes[self.after(seg)].pos);
        Vec2::new(lerp(a.x, b.x, t), lerp(a.z, b.z, t))
    }

    fn spot(&self, seg: usize, t: f32, d: f32) -> Spot {
        let (left, right) = self.edges(seg, t);
        let (edge, sign) = if d < 0.0 { (left, -1.0) } else { (right, 1.0) };
        let (base, along) = self.base(seg, t);
        let (rise, steep) = edge.rise(d.abs());
        let ahead = self.heading(seg, t);
        // Right of `ahead` seen from above, with z towards the viewer.
        let (side, across) = (Vec2::new(-ahead.y, ahead.x), steep * sign);
        let normal = Vec3::new(
            -along * ahead.x - across * side.x,
            1.0,
            -along * ahead.y - across * side.y,
        );
        Spot {
            s: self.s[seg] + t * (self.s[seg + 1] - self.s[seg]),
            d,
            y: base + rise,
            normal: normal / sqrt(normal.length_squared()),
            surface: edge.surface(d.abs()),
            wall: edge.wall,
            seg: seg as u16,
            t,
        }
    }

    /// The point `d` metres to the right of the line at `s`, on the ground.
    pub fn at(&self, s: f32, d: f32) -> (Vec3, Spot) {
        let (seg, t) = self.seek(s);
        let spot = self.spot(seg, t, d);
        let ahead = self.heading(seg, t);
        let p = self.centre(seg, t) + Vec2::new(-ahead.y, ahead.x) * d;
        (Vec3::new(p.x, spot.y, p.y), spot)
    }

    /// The place on the road below or above `pos`, searched from segment `near` on, a few segments
    /// each way. Whoever moves faster than that per call is lost: use `find`.
    pub fn locate(&self, pos: Vec3, near: u16) -> Spot {
        let p = Vec2::new(pos.x, pos.z);
        let count = self.segments();
        let mut seg = usize::from(near).min(count - 1);
        let mut t = 0.0;
        // Never back and forth between two segments.
        let mut way = 0;
        for _ in 0..12 {
            // Where the line across the road goes through `p`: two steps of Newton.
            let (a, b) = (seg, self.after(seg));
            let run = self.centre(seg, 1.0) - self.centre(seg, 0.0);
            t = 0.5;
            for _ in 0..3 {
                let off = p - self.centre(seg, t);
                let ahead = self.ahead[a].lerp(self.ahead[b], t);
                let f = off.dot(ahead);
                let df = off.dot(self.ahead[b] - self.ahead[a]) - run.dot(ahead);
                if df > -0.05 * run.length() {
                    // Further inside a bend than its centre.
                    t = if f > 0.0 { 1.0 } else { 0.0 };
                    break;
                }
                t -= f / df;
                t = t.clamp(-4.0, 5.0);
            }
            let step = if t < 0.0 {
                -1
            } else if t > 1.0 {
                1
            } else {
                0
            };
            if step == 0 || step == -way {
                break;
            }
            let to = seg as i32 + step;
            if to < 0 || to >= count as i32 {
                if !self.closed {
                    break;
                }
                seg = if to < 0 { count - 1 } else { 0 };
            } else {
                seg = to as usize;
            }
            way = step;
        }
        let t = t.clamp(0.0, 1.0);
        let ahead = self.heading(seg, t);
        let d = (p - self.centre(seg, t)).dot(Vec2::new(-ahead.y, ahead.x));
        self.spot(seg, t, d)
    }

    /// The same without a hint, over the whole road.
    pub fn find(&self, pos: Vec3) -> Spot {
        let near = (0..self.nodes.len()).min_by(|a, b| {
            let far = |i: &usize| self.nodes[*i].pos.distance_squared(pos);
            far(a).total_cmp(&far(b))
        });
        self.locate(pos, near.unwrap_or(0) as u16)
    }
}

/// A round course on flat ground, for tests: `radius` metres, 12 m wide.
#[doc(hidden)]
pub fn oval(radius: f32, straight: f32) -> Ribbon {
    use core::f32::consts::PI;
    let edge = Edge {
        width: 6.0,
        kerb: 0.0,
        apron: 6.0,
        wall: 16.0,
        near: Surface::Grass,
        far: Surface::Grass,
        ..Edge::default()
    };
    let round = PI * radius;
    let total = 2.0 * (round + straight);
    let n = (total / 4.0) as usize;
    let nodes = (0..n).map(|i| {
        let s = i as f32 / n as f32 * total;
        // Clockwise from above, x east, z south: north along the west side first.
        let (x, z) = if s < straight {
            (-radius, straight / 2.0 - s)
        } else if s < straight + round {
            let a = (s - straight) / radius;
            (
                -radius * libm::cosf(a),
                -straight / 2.0 - radius * libm::sinf(a),
            )
        } else if s < 2.0 * straight + round {
            (radius, -straight / 2.0 + s - straight - round)
        } else {
            let a = (s - 2.0 * straight - round) / radius;
            (
                radius * libm::cosf(a),
                straight / 2.0 + radius * libm::sinf(a),
            )
        };
        Node {
            pos: Vec3::new(x, 0.0, z),
            left: edge,
            right: edge,
        }
    });
    Ribbon::new(nodes.collect(), true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_place_leads_to_the_point_and_back() {
        let road = oval(60.0, 200.0);
        assert!((road.length() - 777.0).abs() < 2.0, "{}", road.length());
        let mut near = 0;
        for i in 0..770 {
            for d in [-14.0, -3.0, 0.0, 5.0, 15.0] {
                let (p, a) = road.at(i as f32, d);
                let b = road.locate(p, near);
                near = b.seg;
                assert!((road.gap(a.s, b.s)).abs() < 0.05, "{a:?} {b:?}");
                assert!((a.d - b.d).abs() < 0.02, "{a:?} {b:?}");
                assert_eq!(road.find(p).seg, b.seg);
            }
        }
    }

    #[test]
    fn right_is_right() {
        let road = oval(60.0, 200.0);
        // Heading north along the west side, east is to the right, and the bend goes right.
        let (p, _) = road.at(50.0, 5.0);
        assert!((p.x - -55.0).abs() < 0.1, "{p}");
        let bend = road.seek(290.0).0;
        assert!(
            (road.curve[bend] - 1.0 / 60.0).abs() < 0.002,
            "{}",
            road.curve[bend]
        );
    }

    #[test]
    fn heights_have_no_steps_and_normals_fit_them() {
        let mut road = oval(60.0, 200.0);
        for (i, n) in road.nodes.iter_mut().enumerate() {
            n.pos.y = 6.0 * libm::sinf(i as f32 / 194.0 * 4.0 * core::f32::consts::PI);
            n.left.kerb = 0.06;
            n.left.camber = 0.05;
            n.left.verge = -0.1;
        }
        let road = Ribbon::new(road.nodes, true);
        for i in 0..4000 {
            let (s, d) = (i as f32 * 0.19, -15.0 + (i % 211) as f32 * 0.14);
            let (p, a) = road.at(s, d);
            let step = 0.02;
            for way in [Vec3::X, Vec3::Z] {
                let b = road.locate(p + way * step, a.seg);
                let foreseen = a.y - step * a.normal.dot(way) / a.normal.y;
                // The edges of a kerb are real kinks.
                assert!(
                    (b.y - foreseen).abs() < 0.004,
                    "s {s} d {d}: {} {foreseen}",
                    b.y
                );
            }
        }
    }

    #[test]
    fn an_open_road_ends() {
        let mut nodes = oval(60.0, 200.0).nodes;
        nodes.truncate(100);
        let road = Ribbon::new(nodes, false);
        assert_eq!(road.wrap(1e6), road.length());
        assert_eq!(road.gap(0.0, 390.0), 390.0);
        let end = road.locate(road.nodes[99].pos + Vec3::X * 50.0, 98);
        assert!(end.s <= road.length());
    }
}
