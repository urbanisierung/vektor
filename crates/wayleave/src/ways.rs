//! From what a hand draws to roads that can be built: snapping, shapes, heights, bridges, tunnels, and what is in the way. Nothing
//! changes here; `Roads::build` does what a `Plan` says.
use crate::PLAY;
use crate::command::Fault;
use crate::land::{Bed, Change, Land};
use crate::maths::{PI, V2, atan2, cos, sin, v2};
use crate::roads::{self, KINDS, Kind, PAVEMENT, RAMP, Roads, SHORTEST, STUB, Segment, at, form};
use crate::roads::{length, nearest, style, way};

/// How near a new end takes over a place that is there, and a road.
const SNAP: f32 = 14.0;
/// The same when the player wants none of it: nothing else could be built.
const LEAST_SNAP: f32 = 8.0;
/// Metres between two looks at the land.
const STEP: f32 = 6.0;
/// A road this high over the land stands on a bridge, this deep under it lies in a tunnel.
const HIGH: f32 = 5.0;
const DEEP: f32 = 8.0;
/// Between the surfaces of two roads, one over the other.
pub const CLEAR: f32 = 6.2;
/// Under a bridge over water.
const SHIPS: f32 = 5.0;
/// Two roads that meet in less than this angle cannot be told apart, radians.
const SHARP: f32 = 0.42;
/// Coins a metre: times the price of the road, and what each metre of it costs whatever runs there.
const BRIDGE: (f32, f32) = (4.0, 40.0);
const TUNNEL: (f32, f32) = (5.0, 90.0);

/// Wishes of the player, bits.
pub mod wish {
    /// Exactly there, please.
    pub const FREE: u8 = 1;
    /// The places are the way of a hand, not curves.
    pub const HAND: u8 = 2;
    /// Over whatever is in the way.
    pub const OVER: u8 = 4;
    pub const UNDER: u8 = 8;
}

/// Something that the shape has followed: which kind of thing, a number, and a line to show.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Guide {
    pub what: Hint,
    /// Degrees to the road it leaves, metres long, metres beside.
    pub value: f32,
    pub line: [V2; 2],
}
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Hint {
    End = 0,
    Road = 1,
    Middle = 2,
    Angle = 3,
    Length = 4,
    /// Beside another road, with whole plots between the two.
    Beside = 5,
}

/// One segment to be.
#[derive(Clone, Debug)]
pub struct Piece {
    pub curve: [V2; 3],
    pub y: [f32; 3],
    pub kind: u8,
    pub form: u8,
    pub style: u8,
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Cost {
    pub road: f32,
    /// Bridges and tunnels.
    pub built: f32,
    pub earth: f32,
    pub torn: f32,
}
impl Cost {
    pub fn sum(&self) -> f32 {
        self.road + self.built + self.earth + self.torn
    }
}
/// What roads would be, before anything is built.
#[derive(Default)]
pub struct Plan {
    pub pieces: Vec<Piece>,
    /// Where roads on the ground are cut so that others meet them there: place, height, whether by tracks.
    pub joins: Vec<(V2, f32, bool)>,
    pub change: Change,
    pub cost: Cost,
    /// Houses that must go.
    pub torn: Vec<u32>,
    pub guides: Vec<Guide>,
    /// Its first curve as a whole.
    pub first: [V2; 3],
}
/// A shape after snapping: one way after the other, each of curves that go on from each other.
#[derive(Default)]
pub struct Shape {
    pub kind: u8,
    pub wish: u8,
    pub lines: Vec<Vec<[V2; 3]>>,
    pub guides: Vec<Guide>,
}
/// Why not, and where.
pub type Refusal = (Fault, V2);

pub fn straight(a: V2, b: V2) -> [V2; 3] {
    [a, a.lerp(b, 0.5), b]
}
fn turned(v: V2, angle: f32) -> V2 {
    let (s, c) = (sin(angle), cos(angle));
    v2(v.x * c - v.z * s, v.x * s + v.z * c)
}
/// The angle from one way to another, -PI..PI.
fn between(a: V2, b: V2) -> f32 {
    atan2(a.cross(b), a.dot(b))
}

impl Segment {
    /// As it will be, but for its nodes.
    pub fn plan(piece: &Piece) -> Self {
        Self {
            a: 0,
            b: 0,
            curve: piece.curve,
            y: piece.y,
            kind: piece.kind,
            form: piece.form,
            style: piece.style,
            ring: false,
            length: length(&piece.curve),
            connected: false,
            load: 0.0,
        }
    }
}
impl Roads {
    /// What a new end at `p` takes over: a place where roads end, or a place on a road.
    pub(crate) fn take(&self, kind: &Kind, p: V2, reach: f32) -> Option<(V2, Hint)> {
        let far = v2(reach, reach);
        let near: Vec<&Segment> = self
            .near(p - far, p + far)
            .map(|(_, s)| s)
            .filter(|s| s.what().rail == kind.rail)
            .collect();
        let ends = near.iter().flat_map(|s| [s.curve[0], s.curve[2]]);
        if let Some((_, end)) = ends
            .map(|e| ((e - p).length(), e))
            .filter(|e| e.0 < reach)
            .min_by(|a, b| a.0.total_cmp(&b.0))
        {
            return Some((end, Hint::End));
        }
        let on = near
            .iter()
            .filter(|s| s.ground())
            .map(|s| (nearest(&s.curve, p), s));
        let ((t, _), s) = on
            .filter(|((_, away), _)| *away < reach)
            .min_by(|a, b| a.0.1.total_cmp(&b.0.1))?;
        let q = at(&s.curve, t);
        // No short piece may be left over.
        for end in [s.curve[0], s.curve[2]] {
            if (end - q).length() < STUB + 1.0 {
                return Some((end, Hint::End));
            }
        }
        let middle = at(&s.curve, 0.5);
        if (middle - q).length() < reach * 0.5 && s.length > 4.0 * STUB {
            return Some((middle, Hint::Middle));
        }
        Some((q, Hint::Road))
    }
    /// The end of a road, or the middle of one, that a new end would take over.
    pub fn snap(&self, p: V2) -> V2 {
        self.take(&KINDS[0], p, SNAP).map_or(p, |t| t.0)
    }
    /// The ways that roads leave a place.
    fn ways_from(&self, p: V2, rail: bool) -> Vec<V2> {
        let near = v2(1.0, 1.0);
        let mut out = Vec::new();
        for (_, s) in self.near(p - near, p + near) {
            let (t, away) = nearest(&s.curve, p);
            if away > 0.6 || s.what().rail != rail {
                continue;
            }
            let ahead = way(&s.curve, t);
            if (s.curve[2] - p).length() > 1.0 {
                out.push(ahead);
            }
            if (s.curve[0] - p).length() > 1.0 {
                out.push(ahead * -1.0);
            }
        }
        out
    }

    /// One curve as the player means it.
    pub fn follow(&self, kind: u8, wish: u8, curve: [V2; 3]) -> Shape {
        let what = &KINDS[kind as usize];
        let free = wish & wish::FREE != 0;
        let reach = if free { LEAST_SNAP } else { SNAP };
        let mut guides = Vec::new();
        let mut end = |p: V2| match self.take(what, p, reach) {
            Some((q, hint)) => {
                guides.push(Guide {
                    what: hint,
                    value: (q - p).length(),
                    line: [p, q],
                });
                (q, true)
            }
            None => (p, false),
        };
        let [a, m, b] = curve;
        let (from, _) = end(a);
        let (mut to, held) = end(b);
        let plain = (m - a.lerp(b, 0.5)).length() < 0.02 * (b - a).length() + 0.1;
        let mut mid = m + (from - a + to - b) * 0.5;
        if !free {
            let leaving = self.ways_from(from, what.rail);
            // The way it sets out: a straight one with its end, a bent one with its middle.
            let aim = if plain { to } else { mid };
            let far = (aim - from).length();
            if !(plain && held) && far > 4.0 {
                let ahead = (aim - from) * (1.0 / far);
                let near = leaving
                    .iter()
                    .map(|&w| (between(w, ahead), w))
                    .min_by(|a, b| a.0.abs().total_cmp(&b.0.abs()));
                let mut ahead = ahead;
                let mut found = false;
                if let Some((angle, old)) = near {
                    let step = PI / 12.0;
                    let round = libm::roundf(angle / step) * step;
                    if (angle - round).abs() < 0.075 {
                        ahead = turned(old, round);
                        found = true;
                        guides.push(Guide {
                            what: Hint::Angle,
                            value: libm::roundf(round.abs() * 180.0 / PI),
                            line: [from, from + ahead * far.min(60.0)],
                        });
                    }
                }
                let mut goal = from + ahead * far;
                if plain {
                    if let Some((side, value, line)) = self.beside(what, from, goal) {
                        // Only the end moves; along a road that is there it is whole plots away.
                        if !found || side.dot(ahead).abs() > 0.5 * side.length() {
                            goal = goal + side;
                            guides.push(Guide {
                                what: Hint::Beside,
                                value,
                                line,
                            });
                        }
                    }
                    let long = (goal - from).length();
                    let round = libm::roundf(long / 8.0) * 8.0;
                    if found && round >= SHORTEST && (goal - from - ahead * long).length() < 0.1 {
                        goal = from + ahead * round;
                        guides.push(Guide {
                            what: Hint::Length,
                            value: round,
                            line: [from, goal],
                        });
                    }
                    to = goal;
                } else {
                    mid = goal;
                }
            }
        }
        if plain {
            mid = from.lerp(to, 0.5);
        }
        Shape {
            kind,
            wish,
            lines: vec![vec![[from, mid, to]]],
            guides,
        }
    }
    /// Curves that go on from each other: only the two ends look for others.
    pub fn follow_all(&self, kind: u8, wish: u8, mut curves: Vec<[V2; 3]>) -> Shape {
        let what = &KINDS[kind as usize];
        let reach = if wish & wish::FREE == 0 {
            SNAP
        } else {
            LEAST_SNAP
        };
        let last = curves.len() - 1;
        for (i, end) in [(0, 0), (last, 2)] {
            if let Some((q, _)) = self.take(what, curves[i][end], reach) {
                curves[i][end] = q;
            }
        }
        Shape {
            kind,
            wish,
            lines: vec![curves],
            guides: Vec::new(),
        }
    }
    /// How far the end of a way must move so that whole plots fit between it and a road beside its end or across it.
    fn beside(&self, kind: &Kind, from: V2, to: V2) -> Option<(V2, f32, [V2; 2])> {
        if !kind.frontage {
            return None;
        }
        let far = v2(110.0, 110.0);
        let mut best: Option<(f32, V2, f32, [V2; 2])> = None;
        for (_, s) in self.near(to - far, to + far) {
            if !s.what().frontage || !s.ground() {
                continue;
            }
            let (t, away) = nearest(&s.curve, to);
            let q = at(&s.curve, t);
            if !(0.02..0.98).contains(&t) || away < 20.0 || (q - from).length() < 1.0 {
                continue;
            }
            let gap = away - s.half() - kind.width / 2.0 - 2.0 * PAVEMENT;
            let plots = libm::roundf(gap / 8.0);
            if !(1.0..=10.0).contains(&plots) {
                continue;
            }
            let off = plots * 8.0 - gap;
            // Ten plots and five are what fills up.
            let taste = off.abs()
                + if plots == 10.0 || plots == 5.0 {
                    0.0
                } else {
                    1.5
                };
            if off.abs() < 3.5 && best.as_ref().is_none_or(|b| taste < b.0) {
                let out = (to - q).unit();
                best = Some((taste, out * off, plots, [q, to + out * off]));
            }
        }
        best.map(|(_, side, value, line)| (side, value, line))
    }

    /// The way of a hand as few curves that go on from each other.
    pub fn drawn(&self, kind: u8, wish: u8, points: &[V2]) -> Shape {
        let ends = self.follow(
            kind,
            wish | wish::FREE,
            straight(points[0], points[points.len() - 1]),
        );
        let what = &KINDS[kind as usize];
        let reach = if wish & wish::FREE == 0 {
            SNAP
        } else {
            LEAST_SNAP
        };
        let take = |p: V2| self.take(what, p, reach).map_or(p, |t| t.0);
        // Places closer than a hand can mean, and jitter, go.
        let mut line = vec![take(points[0])];
        for &p in &points[1..] {
            if (p - line[line.len() - 1]).length() > 10.0 {
                line.push(p);
            }
        }
        let last = take(points[points.len() - 1]);
        if line.len() > 1 && (line[line.len() - 1] - last).length() < 18.0 {
            line.pop();
        }
        line.push(last);
        for _ in 0..2 {
            let old = line.clone();
            for i in 1..line.len() - 1 {
                line[i] = old[i] * 0.5 + (old[i - 1] + old[i + 1]) * 0.25;
            }
        }
        let mut curves = Vec::new();
        fit(&line, &mut curves);
        // Where two go on in about the same way they do so without a kink.
        for i in 1..curves.len() {
            let (c, d): (V2, V2) = (curves[i - 1][1], curves[i][1]);
            let joint: V2 = curves[i][0];
            if between(joint - c, d - joint).abs() < 0.9 {
                let (u, v) = ((joint - c).length(), (d - joint).length());
                let new = c.lerp(d, u / (u + v).max(1e-3));
                (curves[i - 1][2], curves[i][0]) = (new, new);
            }
        }
        Shape {
            kind,
            wish,
            lines: vec![curves],
            guides: ends.guides,
        }
    }

    /// Streets in both directions over a rectangle from `a` to `b`, turned by `turn`, with blocks of about `size`.
    pub fn grid(&self, kind: u8, wish: u8, a: V2, b: V2, mut turn: f32, size: V2) -> Shape {
        let what = &KINDS[kind as usize];
        let free = wish & wish::FREE != 0;
        let mut guides = Vec::new();
        let mut from = a;
        if let (false, Some((q, hint))) = (free, self.take(what, a, SNAP)) {
            from = q;
            guides.push(Guide {
                what: hint,
                value: (q - a).length(),
                line: [a, q],
            });
            for old in self.ways_from(q, what.rail) {
                let angle = between(v2(cos(turn), sin(turn)), old);
                let quarter = PI / 2.0;
                let off = angle - libm::roundf(angle / quarter) * quarter;
                if off.abs() < 0.2 {
                    turn += off;
                    guides.push(Guide {
                        what: Hint::Angle,
                        value: 90.0,
                        line: [q, q + old * 40.0],
                    });
                    break;
                }
            }
        }
        let (u, v) = (v2(cos(turn), sin(turn)), v2(-sin(turn), cos(turn)));
        let across = b - from;
        let (w, d) = (across.dot(u), across.dot(v));
        let parts = |long: f32, size: f32| {
            let size = size.max(24.0);
            let n = libm::roundf(long.abs() / size).clamp(1.0, 12.0);
            // Whole plots between the streets, unless the hand says otherwise.
            let step = if free { long.abs() / n } else { size };
            (n as usize, if long < 0.0 { -step } else { step })
        };
        let ((nu, su), (nv, sv)) = (parts(w, size.x), parts(d, size.z));
        let place = |i: usize, j: usize| from + u * (su * i as f32) + v * (sv * j as f32);
        let mut lines: Vec<Vec<[V2; 3]>> = Vec::new();
        for j in 0..=nv {
            lines.push(vec![straight(place(0, j), place(nu, j))]);
        }
        for i in 0..=nu {
            lines.push(vec![straight(place(i, 0), place(i, nv))]);
        }
        // Where a street runs already, no second one.
        lines.retain(|l| {
            let c = &l[0];
            let on = (0..=20).filter(|&i| {
                let p = at(c, i as f32 / 20.0);
                self.pick_of(p, 4.0, |s| s.ground() && s.what().rail == what.rail)
                    .is_some()
            });
            on.count() < 15
        });
        Shape {
            kind,
            wish,
            lines,
            guides,
        }
    }

    /// Finds heights, bridges, tunnels, crossings, and what is in the way. `fixed`: land that must stay as it is.
    pub fn plan(
        &self,
        land: &Land,
        shape: &Shape,
        fixed: impl Fn(V2) -> bool,
    ) -> Result<Plan, Refusal> {
        let kind = &KINDS[shape.kind as usize];
        let mut plan = Plan {
            guides: shape.guides.clone(),
            first: shape.lines.first().map_or([V2::default(); 3], |l| l[0]),
            ..Plan::default()
        };
        let mut beds: Vec<Vec<(V2, f32)>> = Vec::new();
        // Where new roads meet each other: the height must be the same for both.
        let mut agreed: Vec<(V2, f32)> = Vec::new();
        for (i, line) in shape.lines.iter().enumerate() {
            let others: Vec<&[V2; 3]> = shape
                .lines
                .iter()
                .enumerate()
                .filter(|(j, _)| *j != i)
                .flat_map(|(_, l)| l)
                .collect();
            let run = Run {
                roads: self,
                land,
                kind,
                shape,
                line,
            };
            run.plan(&others, &mut agreed, &mut plan, &mut beds)?;
        }
        if plan.pieces.is_empty() {
            return Err((Fault::Nothing, V2::default()));
        }
        let half = kind.width / 2.0 + if kind.frontage { PAVEMENT } else { 1.0 };
        let beds: Vec<Bed> = beds.iter().map(|b| (b.as_slice(), half)).collect();
        let wet = |p: V2| land.height(p.x, p.z) < 0.0 || p.x.abs() > PLAY || p.z.abs() > PLAY;
        let change = land.grades(&beds, |p| wet(p) || fixed(p));
        // A little unevenness is nobody's work.
        if change.cut + change.fill > 40.0 {
            plan.cost.earth = crate::city::earth(&change);
            plan.change = change;
        }
        Ok(plan)
    }

    /// Returns the box in which things changed. The land must have been changed before.
    pub fn build(&mut self, plan: &Plan, land: &Land) -> (V2, V2) {
        for &(p, y, rail) in &plan.joins {
            let near = v2(1.0, 1.0);
            loop {
                let lies = |(_, s): &(u32, &Segment)| {
                    s.ground()
                        && s.what().rail == rail
                        && nearest(&s.curve, p).1 < 0.8
                        && (s.curve[0] - p).length() >= 1.5
                        && (s.curve[2] - p).length() >= 1.5
                };
                let Some(id) = self.near(p - near, p + near).find(lies).map(|(id, _)| id) else {
                    break;
                };
                self.split(id, p, y);
            }
        }
        let mut low = v2(PLAY, PLAY);
        let mut high = low * -1.0;
        for piece in &plan.pieces {
            let mut y = piece.y;
            if piece.form == form::GROUND {
                let h = |p: V2| land.height(p.x, p.z);
                y = [h(piece.curve[0]), y[1], h(piece.curve[2])];
            }
            self.add(Segment {
                y,
                ..Segment::plan(piece)
            });
            let (a, b) = roads::bounds(&piece.curve, 0.0);
            low = v2(low.x.min(a.x), low.z.min(a.z));
            high = v2(high.x.max(b.x), high.z.max(b.z));
        }
        self.connect();
        if !plan.change.cells.is_empty() {
            let (a, b) = plan.change.bounds();
            low = v2(low.x.min(a.x), low.z.min(a.z));
            high = v2(high.x.max(b.x), high.z.max(b.z));
        }
        (low, high)
    }
}

/// The curve through points whose middle lies best, or two halves.
fn fit(points: &[V2], out: &mut Vec<[V2; 3]>) {
    let n = points.len();
    let (a, b) = (points[0], points[n - 1]);
    if n == 2 {
        return out.push(straight(a, b));
    }
    let mut far = vec![0.0];
    for w in points.windows(2) {
        far.push(far[far.len() - 1] + (w[1] - w[0]).length());
    }
    let whole = far[n - 1].max(1e-3);
    let (mut sum, mut weight) = (V2::default(), 0.0);
    for (p, s) in points.iter().zip(&far) {
        let t = s / whole;
        let w = 2.0 * t * (1.0 - t);
        sum = sum + (*p - a * ((1.0 - t) * (1.0 - t)) - b * (t * t)) * w;
        weight += w * w;
    }
    let c = [a, sum * (1.0 / weight.max(1e-6)), b];
    let (mut worst, mut k) = (0.0, n / 2);
    for (i, p) in points.iter().enumerate().take(n - 1).skip(1) {
        let away = nearest(&c, *p).1;
        if away > worst {
            (worst, k) = (away, i);
        }
    }
    let least = 40.0;
    let halves = far[k] > least && whole - far[k] > least;
    if worst < 5.0 || whole < 2.0 * least {
        return out.push(c);
    }
    if !halves {
        k = (1..n - 1)
            .min_by(|&i, &j| {
                (far[i] - whole / 2.0)
                    .abs()
                    .total_cmp(&(far[j] - whole / 2.0).abs())
            })
            .unwrap_or(n / 2);
    }
    fit(&points[..=k], out);
    fit(&points[k..], out);
}

/// A look at the land on the way.
#[derive(Clone, Copy)]
struct Look {
    p: V2,
    /// Metres from the start.
    s: f32,
    curve: usize,
    t: f32,
    land: f32,
    wet: bool,
    low: f32,
    high: f32,
    y: f32,
    /// A bridge, or a tunnel, whatever the land says.
    must: u8,
    form: u8,
}
/// A place where the way is cut.
#[derive(Clone, Copy, Debug)]
struct Stop {
    s: f32,
    curve: usize,
    t: f32,
    at: V2,
    y: f32,
    /// Roads meet here, or one ends; else it is only where a bridge begins.
    firm: bool,
    /// What it meets lies on the ground and is cut.
    joins: bool,
}
struct Run<'a> {
    roads: &'a Roads,
    land: &'a Land,
    kind: &'a Kind,
    shape: &'a Shape,
    line: &'a [[V2; 3]],
}
impl Run<'_> {
    fn ground(&self, p: V2) -> f32 {
        self.land.height(p.x, p.z)
    }
    fn plan(
        &self,
        others: &[&[V2; 3]],
        agreed: &mut Vec<(V2, f32)>,
        plan: &mut Plan,
        beds: &mut Vec<Vec<(V2, f32)>>,
    ) -> Result<(), Refusal> {
        let mut looks = self.looks()?;
        let whole = looks[looks.len() - 1].s;
        let (stops, overs) = self.stops(&looks, others)?;
        for (s, half, y, over) in overs {
            for l in &mut looks {
                if (l.s - s).abs() <= half {
                    if over {
                        l.low = l.low.max(y + CLEAR);
                        l.must = form::BRIDGE;
                    } else {
                        l.high = l.high.min(y - CLEAR);
                        l.must = form::TUNNEL;
                    }
                }
            }
        }
        // Heights that are given.
        let mut stops = stops;
        for stop in &mut stops {
            if let Some((_, y)) = agreed.iter().find(|a| (a.0 - stop.at).length() < 1.0) {
                stop.y = *y;
            }
        }
        self.heights(&mut looks, &stops)?;
        for stop in &mut stops {
            stop.y = height_at(&looks, stop.s);
            if !agreed.iter().any(|a| (a.0 - stop.at).length() < 1.0) {
                agreed.push((stop.at, stop.y));
            }
        }
        self.forms(&mut looks, &stops, whole);
        let cuts = self.cuts(&looks, stops)?;
        let mut bed: Vec<(V2, f32)> = Vec::new();
        for w in cuts.windows(2) {
            let (a, b) = (w[0], w[1]);
            if b.curve != a.curve && b.t <= 0.0 {
                continue;
            }
            let curve = b.curve;
            let (from, to) = (if a.curve == curve { a.t } else { 0.0 }, b.t);
            let mut c = self.line[curve];
            if to < 1.0 {
                c = roads::cut(&c, to).0;
            }
            if from > 0.0 {
                c = roads::cut(&c, from / to).1;
            }
            // The ends go where the meeting is, the middle follows.
            c[1] = c[1] + (a.at - c[0] + b.at - c[2]) * 0.5;
            (c[0], c[2]) = (a.at, b.at);
            let mid = (a.s + b.s) / 2.0;
            let form = looks[index(&looks, mid)].form;
            let long = length(&c);
            let mut y = [a.y, 0.0, b.y];
            y[1] = 2.0 * height_at(&looks, mid) - (a.y + b.y) / 2.0;
            if form == form::BRIDGE {
                y[1] = self.arch(&looks, &a, &b, y)?;
            }
            plan.cost.road += long * self.kind.cost;
            let dear = |(times, more): (f32, f32)| long * (self.kind.cost * times + more);
            let style = if form == form::BRIDGE {
                style::of(long)
            } else {
                0
            };
            plan.cost.built += match form {
                form::GROUND => 0.0,
                form::BRIDGE => dear(BRIDGE) * [1.0, 1.25, 1.6][style as usize],
                _ => dear(TUNNEL),
            };
            if form == form::GROUND {
                bed.push((a.at, a.y));
                bed.extend(
                    looks
                        .iter()
                        .filter(|l| l.s > a.s + 2.0 && l.s < b.s - 2.0)
                        .map(|l| (at(&c, ((l.t - from) / (to - from)).clamp(0.0, 1.0)), l.y)),
                );
                bed.push((b.at, b.y));
            } else if !bed.is_empty() {
                beds.push(core::mem::take(&mut bed));
            }
            plan.pieces.push(Piece {
                curve: c,
                y,
                kind: self.shape.kind,
                form,
                style,
            });
        }
        if !bed.is_empty() {
            beds.push(bed);
        }
        plan.joins.extend(
            cuts.iter()
                .filter(|c| c.joins)
                .map(|c| (c.at, c.y, self.kind.rail)),
        );
        Ok(())
    }

    fn looks(&self) -> Result<Vec<Look>, Refusal> {
        let mut looks: Vec<Look> = Vec::new();
        let mut s = 0.0;
        for (curve, c) in self.line.iter().enumerate() {
            let parts = ((length(c) / STEP) as usize).clamp(4, 400);
            for i in 0..=parts {
                if curve > 0 && i == 0 {
                    continue;
                }
                let t = i as f32 / parts as f32;
                let p = at(c, t);
                if p.x.abs() > PLAY || p.z.abs() > PLAY {
                    return Err((Fault::Outside, p));
                }
                if let Some(last) = looks.last() {
                    s += (p - last.p).length();
                }
                let land = self.ground(p);
                looks.push(Look {
                    p,
                    s,
                    curve,
                    t,
                    land,
                    wet: land < 0.0 || self.land.wet(p.x, p.z),
                    low: f32::MIN,
                    high: f32::MAX,
                    y: land,
                    must: 0,
                    form: 0,
                });
            }
            // Too tight to drive.
            let (slope, bend) = (|t: f32| (c[1] - c[0]).lerp(c[2] - c[1], t) * 2.0, {
                (c[0] + c[2] - c[1] * 2.0) * 2.0
            });
            for i in 0..=8 {
                let d = slope(i as f32 / 8.0);
                let turn = d.cross(bend).abs();
                let long = d.length();
                if long * long * long < turn * (self.kind.width / 2.0 + 1.0) {
                    return Err((Fault::Sharp, at(c, i as f32 / 8.0)));
                }
            }
        }
        let last = looks[looks.len() - 1];
        if s < SHORTEST {
            return Err((Fault::Short, last.p));
        }
        for end in [looks[0], last] {
            let held = self.roads.take(self.kind, end.p, 0.5).is_some();
            if end.wet && !held {
                return Err((Fault::Water, end.p));
            }
        }
        Ok(looks)
    }

    /// Where it meets others, in order, and what it passes: place on the way, reach along it, height there, whether above.
    #[allow(clippy::type_complexity)]
    fn stops(
        &self,
        looks: &[Look],
        others: &[&[V2; 3]],
    ) -> Result<(Vec<Stop>, Vec<(f32, f32, f32, bool)>), Refusal> {
        let kind = self.kind;
        let whole = looks[looks.len() - 1].s;
        let place = |curve: usize, t: f32| {
            let k = looks.partition_point(|l| (l.curve, l.t) < (curve, t));
            let b = &looks[k.min(looks.len() - 1)];
            b.s - (at(&self.line[b.curve], b.t) - at(&self.line[curve], t)).length()
        };
        let mut stops: Vec<Stop> = Vec::new();
        let last = self.line.len() - 1;
        let mut near: Vec<(u32, &Segment)> = Vec::new();
        for c in self.line {
            let (low, high) = roads::bounds(c, 24.0);
            near.extend(self.roads.near(low, high));
        }
        near.sort_by_key(|n| n.0);
        near.dedup_by_key(|n| n.0);
        // Where it begins, where its curves go on, where it ends.
        for i in 0..=self.line.len() {
            let (curve, t) = if i == 0 { (0, 0.0) } else { (i - 1, 1.0) };
            let p = at(&self.line[curve], t);
            let held = self.roads.take(kind, p, 0.5).is_some();
            let y = near
                .iter()
                .filter(|(_, s)| s.what().rail == kind.rail)
                .flat_map(|(_, s)| [(s.curve[0], s.y[0]), (s.curve[2], s.y[2])])
                .find(|e| (e.0 - p).length() < 0.5)
                .map_or(self.ground(p), |e| e.1);
            stops.push(Stop {
                s: place(curve, t),
                curve,
                t,
                at: p,
                y: if held { y } else { f32::NAN },
                firm: true,
                joins: held,
            });
        }
        let mut overs = Vec::new();
        let mut meet: Vec<Stop> = Vec::new();
        let level = self.shape.wish & (wish::OVER | wish::UNDER);
        let ends = [self.line[0][0], self.line[last][2]];
        let at_end = |p: V2| ends.iter().any(|e| (*e - p).length() < 1.5);
        for &(_, other) in &near {
            let same = other.what().rail == kind.rail;
            let plain = same && other.ground() && !other.what().apart && !kind.apart && level == 0;
            for (curve, c) in self.line.iter().enumerate() {
                // Places where others end and that lie on the way are taken along.
                if same {
                    for (p, y) in [(other.curve[0], other.y[0]), (other.curve[2], other.y[2])] {
                        let (t, away) = nearest(c, p);
                        let raised = (y - self.ground(p)).abs() > 2.0;
                        if away < STUB && !at_end(p) && (plain || away < 1.0) && !raised {
                            meet.push(Stop {
                                s: place(curve, t),
                                curve,
                                t,
                                at: p,
                                y,
                                firm: true,
                                joins: true,
                            });
                        }
                    }
                }
                for (t, theirs) in roads::meets(c, &other.curve) {
                    let p = at(c, t);
                    // At a common end nothing is crossed.
                    if same && at_end(p) {
                        continue;
                    }
                    let by = |e: V2| (e - p).length() < STUB + 1.0;
                    let level_road = !other.what().apart && !kind.apart && level == 0;
                    if same && level_road && (by(other.curve[0]) || by(other.curve[2])) {
                        let end = if by(other.curve[0]) { 0 } else { 2 };
                        meet.push(Stop {
                            s: place(curve, t),
                            curve,
                            t,
                            at: other.curve[end],
                            y: other.y[end],
                            firm: true,
                            joins: true,
                        });
                        continue;
                    }
                    let y = other.height(self.land, theirs);
                    // Where a highway ends one drives on: that place is taken along above.
                    let end = [other.curve[0], other.curve[2]]
                        .iter()
                        .any(|e| (*e - p).length() < 1.0);
                    if same && level == 0 && end && (y - self.ground(p)).abs() <= 2.0 {
                        continue;
                    }
                    if plain {
                        meet.push(Stop {
                            s: place(curve, t),
                            curve,
                            t,
                            at: p,
                            y,
                            firm: true,
                            joins: true,
                        });
                        continue;
                    }
                    let across = way(c, t).cross(way(&other.curve, theirs)).abs();
                    if across < 0.3 {
                        return Err((Fault::Sharp, p));
                    }
                    let half = (other.half() + 2.0 + kind.width / 2.0) / across;
                    let under = match other.form {
                        form::BRIDGE => y - self.ground(p) > CLEAR || level == wish::UNDER,
                        form::TUNNEL => false,
                        _ => level == wish::UNDER,
                    };
                    // Deep enough below, or far enough above, it is not in the way at all.
                    let clear = match other.form {
                        form::BRIDGE => under && level != wish::UNDER,
                        form::TUNNEL => self.ground(p) - y > CLEAR && level != wish::UNDER,
                        _ => false,
                    };
                    if !clear {
                        overs.push((place(curve, t), half, y, !under));
                    }
                }
            }
        }
        for other in others {
            for (curve, c) in self.line.iter().enumerate() {
                for (t, _) in roads::meets(c, other) {
                    let p = at(c, t);
                    if at_end(p) {
                        continue;
                    }
                    meet.push(Stop {
                        s: place(curve, t),
                        curve,
                        t,
                        at: p,
                        y: f32::NAN,
                        firm: true,
                        joins: true,
                    });
                }
            }
        }
        meet.sort_by(|a, b| a.s.total_cmp(&b.s));
        for m in meet {
            if stops.iter().any(|s| (s.at - m.at).length() < 1.5) {
                continue;
            }
            // Too near to a place that is cut already: one of the two gives way.
            match stops.iter_mut().find(|s| (s.s - m.s).abs() < STUB + 0.5) {
                Some(old) if !old.joins => {
                    (old.at, old.y, old.joins) = (m.at, m.y, true);
                }
                Some(old) => return Err((Fault::Occupied, old.at)),
                None => stops.push(m),
            }
        }
        stops.sort_by(|a, b| a.s.total_cmp(&b.s));
        if whole < SHORTEST {
            return Err((Fault::Short, ends[1]));
        }
        self.apart(looks, &stops, &overs, &near)?;
        Ok((stops, overs))
    }

    /// Two roads must not lie on each other, nor meet in too sharp an angle.
    fn apart(
        &self,
        looks: &[Look],
        stops: &[Stop],
        overs: &[(f32, f32, f32, bool)],
        near: &[(u32, &Segment)],
    ) -> Result<(), Refusal> {
        let ramp = |s: &Segment| s.kind == RAMP || self.shape.kind == RAMP;
        for stop in stops.iter().filter(|s| s.joins) {
            let c = &self.line[stop.curve];
            let ahead = way(c, stop.t);
            let mut own = Vec::new();
            if stop.s > 1.0 {
                own.push(ahead * -1.0);
            }
            if stop.s < looks[looks.len() - 1].s - 1.0 {
                own.push(ahead);
            }
            for (_, s) in near {
                let (t, away) = nearest(&s.curve, stop.at);
                if away > 1.0 || s.what().rail != self.kind.rail {
                    continue;
                }
                let theirs = way(&s.curve, t);
                let least = if ramp(s) || self.kind.rail {
                    0.09
                } else {
                    SHARP
                };
                for (gone, w) in [
                    ((s.curve[2] - stop.at).length() < 1.5, theirs),
                    ((s.curve[0] - stop.at).length() < 1.5, theirs * -1.0),
                ] {
                    if !gone && own.iter().any(|o| between(*o, w).abs() < least) {
                        return Err((Fault::Sharp, stop.at));
                    }
                }
            }
        }
        // Two that meet twice must go apart in between.
        for w in stops.windows(2).filter(|w| w[0].joins && w[1].joins) {
            let mid = looks[index(looks, (w[0].s + w[1].s) / 2.0)].p;
            for (_, s) in near.iter().filter(|(_, s)| s.ground()) {
                let on = |p: V2| nearest(&s.curve, p).1 < 1.0;
                let gap = (s.half() + self.kind.width / 2.0) * 0.95;
                if on(w[0].at) && on(w[1].at) && nearest(&s.curve, mid).1 < gap {
                    return Err((Fault::Occupied, mid));
                }
            }
        }
        for (_, s) in near {
            let gap = (s.half() + self.kind.width / 2.0) * 0.95;
            let (low, high) = roads::bounds(&s.curve, gap);
            let least = if ramp(s) || self.kind.rail {
                0.09
            } else {
                SHARP
            };
            for l in looks {
                let p = l.p;
                if p.x < low.x || p.z < low.z || p.x > high.x || p.z > high.z {
                    continue;
                }
                let (t, away) = nearest(&s.curve, p);
                if away >= gap {
                    continue;
                }
                let round = gap / sin(least) + 3.0;
                let meets = stops.iter().any(|o| {
                    o.joins && (o.at - p).length() < round && nearest(&s.curve, o.at).1 < 1.0
                });
                let over = overs.iter().any(|o| (o.0 - l.s).abs() < o.1 + gap / 0.3);
                let y = s.height(self.land, t);
                let far = !s.ground() && (y - l.land).abs() > CLEAR;
                if !meets && !over && !far {
                    return Err((Fault::Occupied, p));
                }
            }
        }
        Ok(())
    }

    /// A height for every look: near the land, never too steep, over the water and what else is in the way.
    fn heights(&self, looks: &mut [Look], stops: &[Stop]) -> Result<(), Refusal> {
        let n = looks.len();
        let last = looks[n - 1].s;
        let kept: Vec<(f32, f32)> = looks.iter().map(|l| (l.low, l.high)).collect();
        // Room for ships where there is room for ramps, and hill streets where nothing gentler reaches.
        let tries = [(SHIPS, 1.0), (3.0, 1.0), (1.6, 1.25), (1.6, 1.8)];
        'room: for (k, (room, times)) in tries.into_iter().enumerate() {
            for (l, kept) in looks.iter_mut().zip(&kept) {
                (l.low, l.high) = *kept;
                if l.wet {
                    l.low = l.low.max(room);
                }
            }
            for stop in stops {
                let end = stop.s < 0.5 || stop.s > last - 0.5;
                let y = if !stop.y.is_nan() {
                    stop.y
                } else if end || stop.joins {
                    let y = self.ground(stop.at);
                    if y < 0.0 { continue } else { y }
                } else {
                    continue;
                };
                let i = index(looks, stop.s);
                (looks[i].low, looks[i].high) = (y, y);
            }
            let steep = self.kind.steep * times;
            for i in 1..n {
                let play = steep * (looks[i].s - looks[i - 1].s);
                looks[i].low = looks[i].low.max(looks[i - 1].low - play);
                looks[i].high = looks[i].high.min(looks[i - 1].high + play);
            }
            for i in (0..n - 1).rev() {
                let play = steep * (looks[i + 1].s - looks[i].s);
                looks[i].low = looks[i].low.max(looks[i + 1].low - play);
                looks[i].high = looks[i].high.min(looks[i + 1].high + play);
            }
            if let Some(bad) = looks.iter().find(|l| l.low > l.high + 0.4) {
                if k + 1 == tries.len() {
                    return Err((Fault::Steep, bad.p));
                }
                continue 'room;
            }
            // The gentlest way above the land and the gentlest below it: half of each.
            let mut up: Vec<f32> = looks
                .iter()
                .map(|l| l.land.min(l.high).max(l.low))
                .collect();
            let mut down = up.clone();
            for i in 1..n {
                let play = steep * (looks[i].s - looks[i - 1].s);
                up[i] = up[i].max(up[i - 1] - play);
                down[i] = down[i].min(down[i - 1] + play);
            }
            for i in (0..n - 1).rev() {
                let play = steep * (looks[i + 1].s - looks[i].s);
                up[i] = up[i].max(up[i + 1] - play);
                down[i] = down[i].min(down[i + 1] + play);
            }
            let y: Vec<f32> = up.iter().zip(&down).map(|(a, b)| (a + b) / 2.0).collect();
            for i in 0..n {
                let r = 3.min(i).min(n - 1 - i);
                let mean = y[i - r..=i + r].iter().sum::<f32>() / (2 * r + 1) as f32;
                looks[i].y = mean.min(looks[i].high).max(looks[i].low);
            }
            return Ok(());
        }
        Ok(())
    }

    /// Where it lies on the land, where on a bridge, where in a tunnel.
    fn forms(&self, looks: &mut [Look], stops: &[Stop], whole: f32) {
        let n = looks.len();
        for l in looks.iter_mut() {
            let up = l.y - l.land;
            l.form = match l.must {
                0 if l.wet || up > HIGH => form::BRIDGE,
                0 if up < -DEEP => form::TUNNEL,
                must => must,
            };
        }
        let firm = |a: f32, b: f32| {
            stops
                .iter()
                .any(|o| o.firm && o.joins && o.s > a && o.s < b)
        };
        // Short breaks between two bridges are bridged, too.
        let mut i = 0;
        while i < n {
            let end = (i..n)
                .find(|&k| looks[k].form != looks[i].form)
                .unwrap_or(n);
            let (a, b) = (looks[i].s, looks[end.min(n - 1)].s);
            let inner = i > 0 && end < n;
            if looks[i].form == form::GROUND
                && inner
                && looks[i - 1].form == looks[end].form
                && b - a < 30.0
                && !firm(a - 6.0, b + 6.0)
            {
                let new = looks[end].form;
                looks[i..end].iter_mut().for_each(|l| l.form = new);
            } else if looks[i].form != form::GROUND
                && b - a < 14.0
                && looks[i..end].iter().all(|l| l.must == 0 && !l.wet)
            {
                looks[i..end].iter_mut().for_each(|l| l.form = form::GROUND);
            }
            i = end;
        }
        // Its ends rest on the banks.
        let old: Vec<u8> = looks.iter().map(|l| l.form).collect();
        for i in 1..n - 1 {
            if old[i] == form::GROUND && looks[i].s > 8.0 && looks[i].s < whole - 8.0 {
                for k in [i - 1, i + 1] {
                    if old[k] != form::GROUND {
                        looks[i].form = old[k];
                    }
                }
            }
        }
    }

    /// All places where the way is cut, those of bridges among them.
    fn cuts(&self, looks: &[Look], mut stops: Vec<Stop>) -> Result<Vec<Stop>, Refusal> {
        for i in 1..looks.len() {
            let (a, b) = (&looks[i - 1], &looks[i]);
            if a.form == b.form {
                continue;
            }
            // The last look on the ground is where the bridge begins.
            let l = if a.form == form::GROUND { a } else { b };
            if stops.iter().any(|o| (o.s - l.s).abs() < 10.0) {
                continue;
            }
            stops.push(Stop {
                s: l.s,
                curve: l.curve,
                t: l.t,
                at: l.p,
                y: l.y,
                firm: false,
                joins: false,
            });
        }
        stops.sort_by(|a, b| a.s.total_cmp(&b.s));
        for w in stops.windows(2) {
            if (w[1].at - w[0].at).length() < STUB {
                return Err((Fault::Short, w[1].at));
            }
        }
        Ok(stops)
    }

    /// The middle height of a bridge so that all below has room.
    fn arch(&self, looks: &[Look], a: &Stop, b: &Stop, y: [f32; 3]) -> Result<f32, Refusal> {
        let mut mid = y[1];
        let long = b.s - a.s;
        let inner = || looks.iter().filter(|l| l.s > a.s && l.s < b.s);
        let part = |l: &Look| (l.s - a.s) / long;
        for l in inner() {
            let u = part(l);
            let need = if l.must == form::BRIDGE {
                l.low
            } else if l.wet {
                l.low.min(1.6)
            } else {
                l.land + 0.6
            };
            let w = 2.0 * u * (1.0 - u);
            if w > 0.08 {
                let ends = (1.0 - u) * (1.0 - u) * y[0] + u * u * y[2];
                mid = mid.max((need - ends) / w);
            }
        }
        let most = y[0].min(y[2]) + self.kind.steep * 1.6 * long / 2.0;
        let mid = mid.min(most.max(y[0].max(y[2])));
        for l in inner().filter(|l| l.must == form::BRIDGE) {
            let u = part(l);
            let h = (1.0 - u) * (1.0 - u) * y[0] + 2.0 * u * (1.0 - u) * mid + u * u * y[2];
            if h < l.low - 1.2 {
                return Err((Fault::Steep, l.p));
            }
        }
        Ok(mid)
    }
}
fn index(looks: &[Look], s: f32) -> usize {
    let k = looks.partition_point(|l| l.s < s).min(looks.len() - 1);
    if k > 0 && s - looks[k - 1].s < looks[k].s - s {
        k - 1
    } else {
        k
    }
}
fn height_at(looks: &[Look], s: f32) -> f32 {
    let k = looks.partition_point(|l| l.s < s).clamp(1, looks.len() - 1);
    let (a, b) = (&looks[k - 1], &looks[k]);
    let t = ((s - a.s) / (b.s - a.s).max(1e-3)).clamp(0.0, 1.0);
    a.y + (b.y - a.y) * t
}
