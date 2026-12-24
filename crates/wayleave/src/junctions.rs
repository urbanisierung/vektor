//! Places where roads meet: who goes first there, and roundabouts.
use crate::command::Fault;
use crate::land::Land;
use crate::maths::{PI, V2, atan2, cos, sin, v2};
use crate::roads::{self, KINDS, ONE_WAY, Roads, STUB, Segment, form};
use serde::{Deserialize, Serialize};

/// Who goes first where roads meet.
#[repr(u8)]
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum Rule {
    /// As the kinds of roads say.
    #[default]
    Auto = 0,
    /// The largest road, straight on; the others wait.
    Major = 1,
    Lights = 2,
    /// Everybody stops.
    Stop = 3,
}
impl Rule {
    pub fn from(v: u8) -> Option<Self> {
        [Self::Auto, Self::Major, Self::Lights, Self::Stop]
            .get(v as usize)
            .copied()
    }
}
/// What a place where roads meet turns out to be.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Junction {
    /// One road ends.
    End = 0,
    /// Two go on from each other.
    Bend = 1,
    /// Small streets: from the right first.
    Equal = 2,
    /// Two arms have priority.
    Major = 3,
    Lights = 4,
    /// Who drives round goes first.
    Round = 5,
    /// A ramp joins or leaves.
    Merge = 6,
    Stop = 7,
}
/// The kind of a junction, and the two arms that go first there.
pub fn judge(roads: &Roads, node: u32) -> (Junction, [Option<u32>; 2]) {
    let arms: Vec<(u32, &Segment)> = roads
        .arms(node)
        .filter(|(_, s)| s.what().capacity > 0.0)
        .collect();
    let none = [None, None];
    match arms.len() {
        0 | 1 => return (Junction::End, none),
        2 => return (Junction::Bend, [Some(arms[0].0), Some(arms[1].0)]),
        _ => {}
    }
    if arms.iter().any(|(_, s)| s.ring) {
        let mut ring = arms.iter().filter(|(_, s)| s.ring).map(|a| a.0);
        return (Junction::Round, [ring.next(), ring.next()]);
    }
    // The two that carry most and go on straightest.
    let mut best = (f32::MIN, none);
    for (i, a) in arms.iter().enumerate() {
        for b in &arms[i + 1..] {
            let straight = -a.1.from(node).dot(b.1.from(node));
            let worth = (a.1.what().capacity + b.1.what().capacity) / 10_000.0 + straight * 1.5;
            if worth > best.0 {
                best = (worth, [Some(a.0), Some(b.0)]);
            }
        }
    }
    let first = best.1;
    if arms
        .iter()
        .any(|(_, s)| s.kind == roads::RAMP || s.what().apart)
    {
        return (Junction::Merge, first);
    }
    let large = arms.iter().filter(|(_, s)| s.what().capacity > 12_000.0);
    let large = large.count();
    let kind = match roads.spot(node).rule {
        Rule::Major => Junction::Major,
        Rule::Lights => Junction::Lights,
        Rule::Stop => Junction::Stop,
        Rule::Auto if large >= 3 || large == 2 && arms.len() > 3 => Junction::Lights,
        Rule::Auto if arms.iter().all(|(_, s)| s.kind == arms[0].1.kind) => Junction::Equal,
        Rule::Auto => Junction::Major,
    };
    (kind, first)
}

/// A roundabout to be: which place, where each road is cut, and the ring.
pub struct Circle {
    pub node: u32,
    pub at: V2,
    pub radius: f32,
    pub cost: f32,
    /// Road, what is left of it.
    pub arms: Vec<(u32, [V2; 3])>,
    pub ring: Vec<[V2; 3]>,
}
impl Roads {
    /// The place nearest to `p` where at least two roads meet.
    pub fn crossing(&self, p: V2, reach: f32) -> Option<u32> {
        let far = v2(reach, reach);
        let near = self.near(p - far, p + far);
        let ends = near.flat_map(|(_, s)| [(s.a, s.curve[0]), (s.b, s.curve[2])]);
        ends.filter(|(_, e)| (*e - p).length() <= reach)
            .filter(|(n, _)| self.arms(*n).count() > 2)
            .min_by(|a, b| (a.1 - p).length().total_cmp(&(b.1 - p).length()))
            .map(|e| e.0)
    }
    pub fn circle(&self, land: &Land, p: V2, radius: f32) -> Result<Circle, (Fault, V2)> {
        let node = self.crossing(p, 30.0).ok_or((Fault::Nothing, p))?;
        let at = self.spot(node).at;
        let mut arms = Vec::new();
        let mut cuts: Vec<(f32, V2)> = Vec::new();
        for (id, s) in self.arms(node) {
            let round = s.ring || s.a == s.b || s.what().rail || s.what().apart;
            if round || !s.ground() {
                return Err((Fault::Occupied, at));
            }
            // The first place on the way out that is far enough away.
            let turned = s.b == node;
            let c = if turned {
                [s.curve[2], s.curve[1], s.curve[0]]
            } else {
                s.curve
            };
            let far = |t: f32| (roads::at(&c, t) - at).length();
            let Some(k) = (1..=64).find(|&k| far(k as f32 / 64.0) >= radius) else {
                return Err((Fault::Short, roads::at(&c, 1.0)));
            };
            let (mut low, mut high) = ((k - 1) as f32 / 64.0, k as f32 / 64.0);
            for _ in 0..12 {
                let mid = (low + high) / 2.0;
                if far(mid) < radius {
                    low = mid
                } else {
                    high = mid
                }
            }
            let rest = roads::cut(&c, high).1;
            if roads::length(&rest) < STUB + 1.0 {
                return Err((Fault::Short, rest[2]));
            }
            let out = rest[0] - at;
            cuts.push((atan2(out.z, out.x), rest[0]));
            arms.push((
                id,
                if turned {
                    [rest[2], rest[1], rest[0]]
                } else {
                    rest
                },
            ));
        }
        // Against the clock, seen from above with north up: z points south, so the angle falls.
        cuts.sort_by(|a, b| b.0.total_cmp(&a.0));
        let mut ring = Vec::new();
        for (i, &(from, a)) in cuts.iter().enumerate() {
            let (to, b) = cuts[(i + 1) % cuts.len()];
            let turn = if i + 1 == cuts.len() {
                from - to + 2.0 * PI
            } else {
                from - to
            };
            if turn * radius < STUB + 1.0 {
                return Err((Fault::Sharp, a));
            }
            let parts = libm::ceilf(turn / 1.1) as usize;
            let place = |k: usize| match k {
                0 => a,
                k if k == parts => b,
                _ => {
                    let w = from - turn * k as f32 / parts as f32;
                    at + v2(cos(w), sin(w)) * radius
                }
            };
            for k in 0..parts {
                let w = from - turn * (k as f32 + 0.5) / parts as f32;
                let out = radius / cos(turn / parts as f32 / 2.0);
                ring.push([place(k), at + v2(cos(w), sin(w)) * out, place(k + 1)]);
            }
        }
        for c in &ring {
            for k in 0..4 {
                let q = roads::at(c, k as f32 / 4.0);
                if land.wet(q.x, q.z) {
                    return Err((Fault::Water, q));
                }
                let mine = |id: u32| arms.iter().any(|a| a.0 == id);
                let half = KINDS[ONE_WAY as usize].width / 2.0;
                let far = v2(24.0, 24.0);
                let other = self.near(q - far, q + far).any(|(id, s)| {
                    !mine(id)
                        && s.form != form::TUNNEL
                        && roads::nearest(&s.curve, q).1 < s.half() + half
                });
                if other {
                    return Err((Fault::Occupied, q));
                }
            }
        }
        let long: f32 = ring.iter().map(roads::length).sum();
        Ok(Circle {
            node,
            at,
            radius,
            cost: long * KINDS[ONE_WAY as usize].cost * 1.5 + 400.0,
            arms,
            ring,
        })
    }
    pub(crate) fn round(&mut self, circle: &Circle, land: &Land) -> (V2, V2) {
        let y = |p: V2| land.height(p.x, p.z);
        let mut old = None;
        let mut rest = Vec::new();
        for (id, curve) in &circle.arms {
            let gone = self.set(*id, None).expect("a road");
            rest.push(Segment {
                curve: *curve,
                y: [y(curve[0]), 0.0, y(curve[2])],
                ..gone.clone()
            });
            old = Some(gone);
        }
        self.tidy(&[circle.node]);
        for s in rest {
            self.add(s);
        }
        let old = old.expect("roads meet here");
        for curve in &circle.ring {
            self.add(Segment {
                curve: *curve,
                y: [y(curve[0]), 0.0, y(curve[2])],
                kind: ONE_WAY,
                ring: true,
                ..old.clone()
            });
        }
        self.connect();
        let far = v2(circle.radius + 10.0, circle.radius + 10.0);
        (circle.at - far, circle.at + far)
    }
}
