//! Rigid-body contacts: cars against level boxes, the level bounds and each other.
//!
//! Once per substep, between forces and positions: oriented boxes by separating axes, a
//! clipped manifold, then sequential impulses over all contacts in a fixed order. Overlap is
//! pushed out by a second, pseudo velocity that moves bodies and adds no energy. Nothing is
//! carried between substeps.

use crate::{
    DT, MAX_CARS,
    car::{Car, HALF},
    level::{self, BoxKind, Level, MAX_BOXES, StaticBox},
    vehicle::{self, SUBSTEPS, inv_inertia},
    world::{Event, EventKind, MAX_EVENTS},
};
use glam::{Mat3, Quat, Vec2, Vec3};

const H: f32 = DT / SUBSTEPS as f32;
const ITERATIONS: u32 = 8;
const FRICTION_LEVEL: f32 = 0.25;
const FRICTION_CARS: f32 = 0.3;
/// Surfaces pressing from above (a ramp's underside). Low, or a car driven under a ramp would
/// clamp itself there: its own springs press it up and the rear tyres come unloaded.
const FRICTION_CEILING: f32 = 0.05;
const RESTITUTION: f32 = 0.2;
/// m/s closing below which nothing bounces, so resting contacts stay quiet.
const BOUNCE_SPEED: f32 = 1.0;
/// m of overlap left alone, so resting contacts do not flicker.
const SLOP: f32 = 0.005;
/// Share of the overlap beyond the slop removed per substep, and its cap in m.
const PUSH: f32 = 0.3;
const MAX_PUSH: f32 = 0.03;
/// m: an overlap this shallow on a second face means a corner was clipped. The face that does
/// not oppose the motion then wins, so the car is eased past instead of stopped dead.
const GRAZE: f32 = 0.25;
/// Extra cost of a vertical push between cars, so cars side by side part sideways instead of
/// stacking.
const CAR_LIFT_COST: f32 = 2.0;
/// Edge axes must be this much shallower than the best face axis, which gives stable patches.
const EDGE_BIAS: (f32, f32) = (1.05, 0.005);
/// Scrape events on slabs below this strength are just resting.
const SLAB_SCRAPE: f32 = 0.05;
const MAX_CONTACTS: usize = 160;

/// An oriented box.
#[derive(Clone, Copy)]
struct Obb {
    center: Vec3,
    axes: [Vec3; 3],
    half: Vec3,
}

impl Obb {
    fn new(center: Vec3, rot: Quat, half: Vec3) -> Self {
        Self {
            center,
            axes: [rot * Vec3::X, rot * Vec3::Y, rot * Vec3::Z],
            half,
        }
    }

    fn car(car: &Car) -> Self {
        Self::new(car.pos, car.rot, HALF)
    }

    fn level(b: &StaticBox) -> Self {
        Self::new(b.center, b.rot, b.half)
    }

    /// Half the width of the box seen along unit `n`.
    fn radius(&self, n: Vec3) -> f32 {
        (0..3)
            .map(|i| self.half[i] * self.axes[i].dot(n).abs())
            .sum()
    }

    fn aabb_half(&self) -> Vec3 {
        (0..3)
            .map(|i| self.axes[i].abs() * self.half[i])
            .sum::<Vec3>()
    }

    /// Centre of the edge along axis `i` that lies furthest towards `n`.
    fn support_edge(&self, i: usize, n: Vec3) -> Vec3 {
        let mut p = self.center;
        for j in (0..3).filter(|&j| j != i) {
            let side = if self.axes[j].dot(n) < 0.0 { -1.0 } else { 1.0 };
            p += self.axes[j] * (self.half[j] * side);
        }
        p
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Axis {
    /// Face of the first box, the car.
    A(usize),
    /// Face of the second box.
    B(usize),
    Edge(usize, usize),
}

#[derive(Clone, Copy)]
struct Candidate {
    axis: Axis,
    /// Out of `b`, towards `a`.
    normal: Vec3,
    overlap: f32,
}

/// Overlap on all 15 axes, or None if one of them separates the boxes.
fn overlaps_on_axes(a: &Obb, b: &Obb) -> Option<[Option<Candidate>; 15]> {
    let d = a.center - b.center;
    let mut out = [None; 15];
    for (k, slot) in out.iter_mut().enumerate() {
        let (axis, l) = match k {
            0..3 => (Axis::B(k), b.axes[k]),
            3..6 => (Axis::A(k - 3), a.axes[k - 3]),
            _ => {
                let (i, j) = ((k - 6) / 3, (k - 6) % 3);
                let l = a.axes[i].cross(b.axes[j]);
                let len = l.length();
                // Parallel edges add no axis the faces do not have.
                if len < 1e-3 {
                    continue;
                }
                (Axis::Edge(i, j), l / len)
            }
        };
        let dist = d.dot(l);
        let overlap = a.radius(l) + b.radius(l) - dist.abs();
        if overlap <= 0.0 {
            return None;
        }
        let normal = if dist < 0.0 { -l } else { l };
        *slot = Some(Candidate {
            axis,
            normal,
            overlap,
        });
    }
    Some(out)
}

/// Whether two boxes intersect.
pub(crate) fn overlaps(center: Vec3, rot: Quat, half: Vec3, b: (Vec3, Quat, Vec3)) -> bool {
    overlaps_on_axes(&Obb::new(center, rot, half), &Obb::new(b.0, b.1, b.2)).is_some()
}

/// Picks the axis to push along. `velocity` is that of `a` relative to `b`.
fn choose(
    candidates: &[Option<Candidate>; 15],
    velocity: Vec3,
    lift_cost: f32,
    allowed: impl Fn(Vec3) -> bool,
) -> Option<Candidate> {
    let cost = |c: &Candidate| c.overlap * (1.0 + lift_cost * c.normal.y.abs());
    let mut face: Option<Candidate> = None;
    let mut edge: Option<Candidate> = None;
    let mut graze: Option<(f32, Candidate)> = None;
    for c in candidates.iter().flatten().filter(|c| allowed(c.normal)) {
        let is_edge = matches!(c.axis, Axis::Edge(..));
        let best = if is_edge { &mut edge } else { &mut face };
        // A later axis must be clearly better, so the choice does not flicker between equals.
        if best.is_none_or(|b| cost(c) < cost(&b) - 1e-4) {
            *best = Some(*c);
        }
        if !is_edge && c.overlap < GRAZE {
            let closing = velocity.dot(c.normal).abs();
            if graze.is_none_or(|(v, b)| {
                closing < v - 0.5 || (closing < v + 0.5 && cost(c) < cost(&b) - 1e-4)
            }) {
                graze = Some((closing, *c));
            }
        }
    }
    let face = graze.map(|g| g.1).or(face);
    // After a clipped corner, an edge must not bring the head-on direction back.
    let eases = |e: &Candidate, f: &Candidate| {
        graze.is_none() || velocity.dot(e.normal).abs() < velocity.dot(f.normal).abs() + 0.5
    };
    match (face, edge) {
        (Some(f), Some(e)) if cost(&e) * EDGE_BIAS.0 + EDGE_BIAS.1 < cost(&f) && eases(&e, &f) => {
            Some(e)
        }
        (None, e) => e,
        (f, _) => f,
    }
}

/// Up to four points of a manifold.
#[derive(Clone, Copy, Default)]
struct Manifold {
    points: [(Vec3, f32); 4],
    len: usize,
}

impl Manifold {
    /// Keeps the deepest four.
    fn add(&mut self, p: Vec3, depth: f32) {
        if self.len < 4 {
            self.points[self.len] = (p, depth);
            self.len += 1;
            return;
        }
        let mut worst = 0;
        for i in 1..4 {
            if self.points[i].1 < self.points[worst].1 {
                worst = i;
            }
        }
        if depth > self.points[worst].1 {
            self.points[worst] = (p, depth);
        }
    }

    fn points(&self) -> &[(Vec3, f32)] {
        &self.points[..self.len]
    }
}

/// Room for a quad clipped by four planes.
type Polygon = ([Vec3; 8], usize);

/// Keeps the part of a convex polygon with `p.dot(n) <= limit`.
fn clip((points, len): Polygon, n: Vec3, limit: f32) -> Polygon {
    let mut out = ([Vec3::ZERO; 8], 0);
    let mut add = |p: Vec3| {
        if out.1 < 8 {
            out.0[out.1] = p;
            out.1 += 1;
        }
    };
    for i in 0..len {
        let (p, q) = (points[i], points[(i + 1) % len]);
        let (dp, dq) = (p.dot(n) - limit, q.dot(n) - limit);
        if dp <= 0.0 {
            add(p);
        }
        if dp * dq < 0.0 {
            add(p + (q - p) * (dp / (dp - dq)));
        }
    }
    out
}

/// Contact points for the chosen axis.
fn manifold(a: &Obb, b: &Obb, c: Candidate) -> Manifold {
    let mut m = Manifold::default();
    let (reference, incident, out, face) = match c.axis {
        Axis::A(i) => (a, b, -c.normal, i),
        Axis::B(i) => (b, a, c.normal, i),
        Axis::Edge(i, j) => {
            let (p, q) = (a.support_edge(i, -c.normal), b.support_edge(j, c.normal));
            let (u, v) = (a.axes[i], b.axes[j]);
            // Closest points of the two edge lines, kept on the edges.
            let w = p - q;
            let k = u.dot(v);
            let denom = (1.0 - k * k).max(1e-6);
            let s = ((k * v.dot(w) - u.dot(w)) / denom).clamp(-a.half[i], a.half[i]);
            let t = (v.dot(w) + k * s).clamp(-b.half[j], b.half[j]);
            m.add((p + u * s + q + v * t) * 0.5, c.overlap);
            return m;
        }
    };
    // The incident face is the one looking most against the reference face.
    let mut k = 0;
    for i in 1..3 {
        if incident.axes[i].dot(out).abs() > incident.axes[k].dot(out).abs() {
            k = i;
        }
    }
    let side = if incident.axes[k].dot(out) > 0.0 {
        -1.0
    } else {
        1.0
    };
    let center = incident.center + incident.axes[k] * (incident.half[k] * side);
    let (u, v) = ((k + 1) % 3, (k + 2) % 3);
    let (u, v) = (
        incident.axes[u] * incident.half[u],
        incident.axes[v] * incident.half[v],
    );
    let mut polygon: Polygon = ([Vec3::ZERO; 8], 4);
    polygon.0[..4].copy_from_slice(&[
        center + u + v,
        center - u + v,
        center - u - v,
        center + u - v,
    ]);
    for t in [(face + 1) % 3, (face + 2) % 3] {
        for n in [reference.axes[t], -reference.axes[t]] {
            polygon = clip(polygon, n, reference.center.dot(n) + reference.half[t]);
        }
    }
    let surface = reference.center.dot(out) + reference.half[face];
    for &p in &polygon.0[..polygon.1] {
        let depth = surface - p.dot(out);
        if depth > 0.0 {
            m.add(p, depth);
        }
    }
    if m.len == 0 {
        m.add(incident.support_edge(k, -out), c.overlap);
    }
    m
}

/// Side faces of a slab or ramp that another slab or ramp continues past, near `at`: seams,
/// where a normal along them would be a ghost edge that catches a sliding car.
/// Indexed by local x, z and then by sign.
fn covered_sides(level: &Level, index: usize, at: Vec3) -> [[bool; 2]; 2] {
    let b = &level.boxes()[index];
    let local = b.rot.conjugate() * (at - b.center);
    let mut covered = [[false; 2]; 2];
    for (axis, sides) in [0, 2].into_iter().zip(&mut covered) {
        for (sign, side) in [-1.0, 1.0].into_iter().zip(sides) {
            let inset = (b.half - Vec3::splat(0.02)).max(Vec3::ZERO);
            let mut probe = local.clamp(-inset, inset);
            // Half way down, so the probe does not slip over a neighbour's sloping top.
            probe.y = 0.0;
            probe[axis] = sign * (b.half[axis] + 0.02);
            let p = b.center + b.rot * probe;
            *side = level::indices(level.query(p, p)).any(|i| {
                let other = &level.boxes()[i];
                i != index
                    && is_floor(other.kind)
                    && (other.rot.conjugate() * (p - other.center))
                        .abs()
                        .cmple(other.half)
                        .all()
            });
        }
    }
    covered
}

fn is_floor(kind: BoxKind) -> bool {
    matches!(kind, BoxKind::Slab | BoxKind::Ramp)
}

/// What a car touches: a box index, then the bounds, then other cars.
const BOUNDS: u16 = MAX_BOXES as u16;
const CARS: u16 = BOUNDS + 1;

#[derive(Clone, Copy, Default)]
struct Contact {
    a: u8,
    /// A box index, BOUNDS, or CARS + slot.
    other: u16,
    pos: Vec3,
    /// Out of the obstacle, towards car `a`.
    normal: Vec3,
    depth: f32,
    bounce: f32,
    impulse: f32,
    /// Friction impulse along the two tangents.
    friction: Vec2,
    pushed: f32,
    /// Tangents, their responses and masses.
    tangents: [(Vec3, (Vec3, Vec3), f32); 2],
    /// Lever arms from the centres of `a` and of the other car.
    ra: Vec3,
    rb: Vec3,
    /// Response to a unit impulse along the normal.
    turn: (Vec3, Vec3),
    mass: f32,
}

impl Contact {
    fn other_car(&self) -> Option<usize> {
        self.other.checked_sub(CARS).map(usize::from)
    }
}

struct Contacts {
    list: [Contact; MAX_CONTACTS],
    len: usize,
}

impl Contacts {
    /// Drops the shallowest when full.
    fn add(&mut self, a: usize, other: u16, normal: Vec3, m: &Manifold) {
        for &(pos, depth) in m.points() {
            let c = Contact {
                a: a as u8,
                other,
                pos,
                normal,
                depth,
                ..Contact::default()
            };
            if self.len < MAX_CONTACTS {
                self.list[self.len] = c;
                self.len += 1;
                continue;
            }
            let mut worst = 0;
            for i in 1..MAX_CONTACTS {
                if self.list[i].depth < self.list[worst].depth {
                    worst = i;
                }
            }
            if depth > self.list[worst].depth {
                self.list[worst] = c;
            }
        }
    }
}

/// Contacts of every active car, in slot order, then box order.
fn collect(cars: &[Car], start: &[(Vec3, Vec3)], level: &Level, out: &mut Contacts) {
    for (slot, car) in cars.iter().enumerate().filter(|(_, c)| c.active) {
        let a = Obb::car(car);
        let half = a.aabb_half();
        let (min, max) = (car.pos - half, car.pos + half);
        for index in level::indices(level.query(min, max)) {
            let b = &level.boxes()[index];
            let obb = Obb::level(b);
            let reach = obb.aabb_half() + half;
            if !(b.center - car.pos).abs().cmplt(reach).all() {
                continue;
            }
            let Some(axes) = overlaps_on_axes(&a, &obb) else {
                continue;
            };
            let covered = if is_floor(b.kind) {
                covered_sides(level, index, car.pos)
            } else {
                [[false; 2]; 2]
            };
            let open = |n: Vec3| {
                [0, 2].into_iter().zip(covered).all(|(axis, sides)| {
                    let along = n.dot(obb.axes[axis]);
                    along.abs() <= 0.1 || !sides[usize::from(along > 0.0)]
                })
            };
            if let Some(c) = choose(&axes, start[slot].0, 0.0, open) {
                out.add(slot, index as u16, c.normal, &manifold(&a, &obb, c));
            }
        }
        // The bounds are walls without a top, at the outer face of the parapets.
        for (axis, limit) in [(0, level.bounds.x), (2, level.bounds.y)] {
            for side in [-1.0, 1.0] {
                if car.pos[axis] * side + a.radius(Vec3::AXES[axis]) <= limit {
                    continue;
                }
                let mut m = Manifold::default();
                for corner in 0..8 {
                    let mut p = car.pos;
                    for i in 0..3 {
                        let s = if corner >> i & 1 == 0 { -1.0 } else { 1.0 };
                        p += a.axes[i] * (HALF[i] * s);
                    }
                    let depth = p[axis] * side - limit;
                    if depth > 0.0 {
                        m.add(p, depth);
                    }
                }
                out.add(slot, BOUNDS, Vec3::AXES[axis] * -side, &m);
            }
        }
        for (second, other) in cars.iter().enumerate().skip(slot + 1) {
            // The bounding spheres first.
            if !other.active || car.pos.distance_squared(other.pos) > 4.0 * HALF.length_squared() {
                continue;
            }
            let b = Obb::car(other);
            let Some(axes) = overlaps_on_axes(&a, &b) else {
                continue;
            };
            let velocity = start[slot].0 - start[second].0;
            if let Some(c) = choose(&axes, velocity, CAR_LIFT_COST, |_| true) {
                let m = manifold(&a, &b, c);
                out.add(slot, CARS + second as u16, c.normal, &m);
            }
        }
    }
}

#[derive(Clone, Copy, Default)]
struct Body {
    vel: Vec3,
    ang: Vec3,
}

/// World-space inverse inertia of the cars.
type Inertia = [Mat3; MAX_CARS];

impl Contact {
    /// Velocity of the contact point of `a` relative to the obstacle.
    fn relative(&self, bodies: &[Body; MAX_CARS]) -> Vec3 {
        let a = &bodies[usize::from(self.a)];
        let v = a.vel + a.ang.cross(self.ra);
        match self.other_car() {
            Some(b) => v - (bodies[b].vel + bodies[b].ang.cross(self.rb)),
            None => v,
        }
    }

    /// For a unit impulse along `d`: the angular velocity change of each car, and the mass
    /// the pair shows to it.
    fn response(&self, inertia: &Inertia, d: Vec3) -> (Vec3, Vec3, f32) {
        let arm = self.ra.cross(d);
        let turn_a = inertia[usize::from(self.a)] * arm;
        let mut k = 1.0 / vehicle::MASS + arm.dot(turn_a);
        let mut turn_b = Vec3::ZERO;
        if let Some(b) = self.other_car() {
            let arm = self.rb.cross(d);
            turn_b = inertia[b] * arm;
            k += 1.0 / vehicle::MASS + arm.dot(turn_b);
        }
        (turn_a, turn_b, 1.0 / k)
    }

    /// Applies `j` times the unit impulse `d` whose response is `turn`.
    fn apply(&self, bodies: &mut [Body; MAX_CARS], d: Vec3, turn: (Vec3, Vec3), j: f32) {
        let a = &mut bodies[usize::from(self.a)];
        a.vel += d * (j / vehicle::MASS);
        a.ang += turn.0 * j;
        if let Some(b) = self.other_car() {
            bodies[b].vel -= d * (j / vehicle::MASS);
            bodies[b].ang -= turn.1 * j;
        }
    }
}

/// Contact events of one tick, one per car and obstacle.
pub(crate) struct Tally {
    /// (car, obstacle, event, strongest impulse, strength it must exceed)
    list: [(u8, u16, Event, f32, f32); MAX_EVENTS],
    len: usize,
}

impl Tally {
    pub(crate) fn new() -> Self {
        Self {
            list: [(0, 0, Event::default(), 0.0, 0.0); MAX_EVENTS],
            len: 0,
        }
    }

    fn add(&mut self, c: &Contact, level: &Level) {
        if c.impulse <= 0.0 {
            return;
        }
        let strength = c.impulse / vehicle::MASS;
        let found = self.list[..self.len]
            .iter()
            .position(|e| e.0 == c.a && e.1 == c.other);
        let i = match found {
            Some(i) => i,
            None if self.len < MAX_EVENTS => {
                self.len += 1;
                let slab = level
                    .boxes()
                    .get(usize::from(c.other))
                    .is_some_and(|b| b.kind == BoxKind::Slab);
                let kind = if c.other_car().is_some() {
                    EventKind::Crash
                } else {
                    EventKind::Scrape
                };
                let event = Event {
                    kind,
                    car: u32::from(c.a),
                    ..Event::default()
                };
                let quiet = if slab { SLAB_SCRAPE } else { 0.0 };
                self.list[self.len - 1] = (c.a, c.other, event, 0.0, quiet);
                self.len - 1
            }
            None => return,
        };
        let (_, _, event, strongest, _) = &mut self.list[i];
        event.strength += strength;
        if strength > *strongest {
            *strongest = strength;
            event.pos = c.pos;
            event.normal = c.normal;
        }
    }

    /// The events worth telling, in the order they first happened.
    pub(crate) fn events(&self) -> impl Iterator<Item = Event> {
        self.list[..self.len]
            .iter()
            .filter(|e| e.2.strength > e.4)
            .flat_map(|&(_, other, event, _, _)| {
                let second = other.checked_sub(CARS).map(|b| Event {
                    car: u32::from(b),
                    normal: -event.normal,
                    ..event
                });
                [Some(event), second].into_iter().flatten()
            })
    }
}

/// Solves one substep: changes the cars' velocities and returns for each the pseudo velocity
/// (linear, angular) that pushes it out of what it overlaps. `start` holds the velocities at
/// the start of the substep, for the bounce. At most MAX_CARS cars.
pub(crate) fn solve(
    cars: &mut [Car],
    start: &[(Vec3, Vec3)],
    level: &Level,
    tally: &mut Tally,
) -> [(Vec3, Vec3); MAX_CARS] {
    let mut pushes = [(Vec3::ZERO, Vec3::ZERO); MAX_CARS];
    let mut contacts = Contacts {
        list: [Contact::default(); MAX_CONTACTS],
        len: 0,
    };
    collect(cars, start, level, &mut contacts);
    let contacts = &mut contacts.list[..contacts.len];
    if contacts.is_empty() {
        return pushes;
    }

    let mut before = [Body::default(); MAX_CARS];
    let mut bodies = [Body::default(); MAX_CARS];
    let mut inertia = [Mat3::ZERO; MAX_CARS];
    for (i, car) in cars.iter().enumerate() {
        (before[i].vel, before[i].ang) = start[i];
        (bodies[i].vel, bodies[i].ang) = (car.vel, car.ang_vel);
        inertia[i] = Mat3::from_cols(
            inv_inertia(car.rot, Vec3::X),
            inv_inertia(car.rot, Vec3::Y),
            inv_inertia(car.rot, Vec3::Z),
        );
    }
    let mut pushing = false;
    for c in contacts.iter_mut() {
        c.ra = c.pos - cars[usize::from(c.a)].pos;
        c.rb = c.other_car().map_or(Vec3::ZERO, |b| c.pos - cars[b].pos);
        let (turn_a, turn_b, mass) = c.response(&inertia, c.normal);
        (c.turn, c.mass) = ((turn_a, turn_b), mass);
        let (t, u) = c.normal.any_orthonormal_pair();
        c.tangents = [t, u].map(|d| {
            let (turn_a, turn_b, mass) = c.response(&inertia, d);
            (d, (turn_a, turn_b), mass)
        });
        let closing = c.relative(&before).dot(c.normal);
        if closing < -BOUNCE_SPEED {
            c.bounce = -RESTITUTION * closing;
        }
        pushing |= c.depth > SLOP;
    }

    for _ in 0..ITERATIONS {
        for c in contacts.iter_mut() {
            let vn = c.relative(&bodies).dot(c.normal);
            let total = (c.impulse + (c.bounce - vn) * c.mass).max(0.0);
            c.apply(&mut bodies, c.normal, c.turn, total - c.impulse);
            c.impulse = total;

            let mu = if c.other_car().is_some() {
                FRICTION_CARS
            } else if c.normal.y < -0.5 {
                FRICTION_CEILING
            } else {
                FRICTION_LEVEL
            };
            let [(t, turn_t, mass_t), (u, turn_u, mass_u)] = c.tangents;
            let v = c.relative(&bodies);
            let want = c.friction - Vec2::new(v.dot(t) * mass_t, v.dot(u) * mass_u);
            let want = want.clamp_length_max(mu * c.impulse);
            let change = want - c.friction;
            c.apply(&mut bodies, t, turn_t, change.x);
            c.apply(&mut bodies, u, turn_u, change.y);
            c.friction = want;
        }
    }

    let mut push = [Body::default(); MAX_CARS];
    if pushing {
        for _ in 0..ITERATIONS {
            for c in contacts.iter_mut() {
                let target = (PUSH * (c.depth - SLOP)).clamp(0.0, MAX_PUSH) / H;
                let vn = c.relative(&push).dot(c.normal);
                let total = (c.pushed + (target - vn) * c.mass).max(0.0);
                c.apply(&mut push, c.normal, c.turn, total - c.pushed);
                c.pushed = total;
            }
        }
    }

    for c in contacts.iter() {
        tally.add(c, level);
    }
    for (i, car) in cars.iter_mut().enumerate() {
        (car.vel, car.ang_vel) = (bodies[i].vel, bodies[i].ang);
        pushes[i] = (push[i].vel, push[i].ang);
    }
    pushes
}

#[cfg(test)]
mod tests {
    extern crate std;

    use crate::{
        MAX_CARS, TICK_HZ,
        car::{Car, HALF, RIDE_HEIGHT},
        input::{BTN_RESET, Input},
        level::{HALF_X, HALF_Z, Level},
        world::{Event, EventKind, World},
    };
    use core::f32::consts::{FRAC_PI_2, PI};
    use glam::{Quat, Vec3};
    use std::{println, vec::Vec};

    const IDLE: Input = Input {
        steer: 0,
        throttle: 0,
        brake: 0,
        buttons: 0,
    };

    fn drive(steer: i8, throttle: u8, brake: u8) -> Input {
        Input {
            steer,
            throttle,
            brake,
            buttons: 0,
        }
    }

    fn world(level: Level, cars: &[Car]) -> World {
        let mut w = World::new(level);
        w.cars[..cars.len()].copy_from_slice(cars);
        w
    }

    fn tick(w: &mut World, i: Input) {
        let mut inputs = [IDLE; MAX_CARS];
        inputs[0] = i;
        w.step(&inputs);
    }

    /// Yaw that points the nose along +X; -FRAC_PI_2 turns -Z onto +X.
    const EAST: f32 = -FRAC_PI_2;

    fn moving(pos: Vec3, yaw: f32, speed: f32) -> Car {
        let mut c = Car::at(pos, yaw);
        c.vel = c.forward() * speed;
        c.gear = 4;
        for w in &mut c.wheels {
            w.spin_vel = speed / crate::car::WHEEL_RADIUS;
        }
        c
    }

    fn upside_down(pos: Vec3, yaw: f32) -> Car {
        let mut c = Car::at(Vec3::ZERO, 0.0);
        c.pos = pos;
        c.rot = Quat::from_rotation_y(yaw) * Quat::from_rotation_z(PI);
        for w in &mut c.wheels {
            w.length = 0.42;
        }
        c
    }

    /// Runs a car into something for two seconds and returns the furthest x and z it reached.
    fn furthest(car: Car) -> Vec3 {
        let mut w = world(Level::deck9(), &[car]);
        let mut max = Vec3::splat(f32::MIN);
        for _ in 0..120 {
            tick(&mut w, IDLE);
            max = max.max(w.cars[0].pos);
        }
        max
    }

    #[test]
    fn no_tunnelling_through_a_pillar_at_45() {
        // The pillar at (-4, 6), near face at x = -4.35.
        let max = furthest(moving(Vec3::new(-8.0, 0.0, 6.0), EAST, 45.0));
        println!("furthest x {}", max.x);
        assert!(max.x < -4.35 - HALF.z + 0.3, "{max}");
    }

    #[test]
    fn no_tunnelling_through_the_perimeter_at_45() {
        let max = furthest(moving(Vec3::new(14.0, 0.0, 0.0), EAST, 45.0));
        println!("furthest x {}", max.x);
        assert!(max.x < HALF_X - 0.3 - HALF.z + 0.3, "{max}");
    }

    #[test]
    fn a_car_that_jumps_the_parapet_stays_inside() {
        let mut car = moving(Vec3::new(20.0, 2.0, 0.0), EAST, 40.0);
        car.vel.y = 6.0;
        let max = furthest(car);
        println!("furthest x {}", max.x);
        assert!(max.x < HALF_X, "{max}");
    }

    #[test]
    fn no_tunnelling_through_a_floor_at_45() {
        let mut car = upside_down(Vec3::new(0.0, 5.0, 0.0), 0.0);
        car.vel.y = -45.0;
        let mut w = world(Level::flat(), &[car]);
        for _ in 0..120 {
            tick(&mut w, IDLE);
            assert!(w.cars[0].pos.y > 0.0, "{}", w.cars[0].pos);
        }
        assert!((w.cars[0].pos.y - HALF.y).abs() < 0.05, "{}", w.cars[0].pos);
    }

    #[test]
    fn a_car_stepped_on_its_own_hits_the_level_too() {
        let level = Level::walled();
        let mut car = moving(Vec3::ZERO, EAST, 45.0);
        for _ in 0..60 {
            crate::vehicle::step(&mut car, IDLE, &level);
            assert!(car.pos.x < 10.0 - HALF.z + 0.3, "{}", car.pos);
        }
    }

    #[test]
    fn head_on_cars_at_45_do_not_pass_through() {
        let a = moving(Vec3::new(-8.0, 0.0, 0.0), EAST, 45.0);
        let b = moving(Vec3::new(8.0, 0.0, 0.0), -EAST, 45.0);
        let mut w = world(Level::flat(), &[a, b]);
        for _ in 0..120 {
            tick(&mut w, IDLE);
            assert!(w.cars[0].pos.x < w.cars[1].pos.x);
        }
    }

    #[test]
    fn a_pillar_clipped_by_the_corner_lets_the_car_past() {
        // 15 cm of the body's width overlaps the pillar at (4, 6).
        for side in [-1.0, 1.0] {
            let z = 6.0 + side * (0.35 + HALF.x - 0.15);
            let car = moving(Vec3::new(-1.0, 0.0, z), EAST, 30.0);
            let mut w = world(Level::deck9(), &[car]);
            for _ in 0..30 {
                tick(&mut w, IDLE);
            }
            let c = w.cars[0];
            println!("after the pillar: {} m/s at {}", c.vel.length(), c.pos);
            assert!(c.pos.x > 7.0, "{}", c.pos);
            assert!(c.vel.length() >= 0.6 * 30.0, "{}", c.vel.length());
        }
    }

    /// Hits the wall at 20 degrees, 25 m/s.
    fn shallow() -> World {
        let yaw = -20f32.to_radians();
        let car = moving(Vec3::new(5.0, 0.0, 0.0), yaw, 25.0);
        world(Level::walled(), &[car])
    }

    #[test]
    fn a_shallow_wall_hit_slides_and_keeps_its_speed() {
        let mut w = shallow();
        let mut hit = false;
        for _ in 0..60 {
            tick(&mut w, IDLE);
            hit |= !w.events().is_empty();
            assert!(w.cars[0].pos.x < 10.0);
        }
        let c = w.cars[0];
        println!("after the wall: {} m/s, {}", c.vel.length(), c.vel);
        assert!(hit);
        assert!(c.vel.length() >= 0.75 * 25.0, "{}", c.vel.length());
        assert!(c.vel.z < -0.75 * 25.0 && c.vel.x.abs() < 3.0, "{}", c.vel);
    }

    #[test]
    fn sliding_along_a_wall_sparks_most_ticks() {
        let car = moving(Vec3::new(8.9, 0.0, 0.0), 0.0, 20.0);
        let mut w = world(Level::walled(), &[car]);
        let mut sparks = 0;
        for t in 0..150 {
            tick(&mut w, drive(20, 150, 0));
            let scrapes = w
                .events()
                .iter()
                .filter(|e| e.kind == EventKind::Scrape)
                .count();
            assert!(scrapes <= 1, "tick {t}: {:?}", w.events());
            if let Some(e) = w.events().first() {
                assert!(e.normal.x < -0.9 && (e.pos.x - 10.0).abs() < 0.3, "{e:?}");
                assert!(e.strength > 0.0 && e.car == 0);
            }
            if t >= 30 {
                sparks += scrapes;
            }
        }
        println!("scrapes in {sparks} of 120 ticks, speed {}", w.cars[0].vel);
        assert!(sparks > 60, "{sparks}");
        assert!(w.cars[0].vel.z < -15.0, "{}", w.cars[0].vel);
    }

    #[test]
    fn a_crash_tells_both_cars_once_a_tick() {
        let a = moving(Vec3::new(-3.0, 0.0, 0.0), EAST, 10.0);
        let b = Car::at(Vec3::new(3.0, 0.0, 0.0), EAST);
        let mut w = world(Level::flat(), &[a, b]);
        let mut first: Vec<Event> = Vec::new();
        for _ in 0..60 {
            tick(&mut w, IDLE);
            let n = w.events().len();
            assert!(n == 0 || n == 2, "{:?}", w.events());
            if first.is_empty() {
                first.extend_from_slice(w.events());
            }
        }
        let [a, b] = first[..] else {
            panic!("no crash")
        };
        println!("{a:?}");
        assert!(a.kind == EventKind::Crash && b.kind == EventKind::Crash);
        assert!(a.car == 0 && b.car == 1 && a.normal == -b.normal && a.normal.x < -0.9);
        assert!(a.pos == b.pos && a.strength == b.strength);
        // Equal masses, 10 m/s closing, restitution 0.2.
        assert!((5.0..7.0).contains(&a.strength), "{}", a.strength);
    }

    fn total_speed_stays_under(mut w: World, limit: f32, ticks: u32) -> World {
        for t in 0..ticks {
            tick(&mut w, IDLE);
            for c in w.cars.iter().filter(|c| c.active) {
                assert!(c.vel.length() <= limit, "tick {t}: {}", c.vel);
            }
        }
        w
    }

    #[test]
    fn a_car_landing_on_a_car_does_not_explode() {
        for (dx, dz, yaw) in [(0.0, 0.0, 0.0), (1.2, 1.0, 0.4), (0.3, 3.0, 1.5)] {
            let below = Car::at(Vec3::ZERO, 0.0);
            let above = Car::at(Vec3::new(dx, 3.0, dz), yaw);
            let impact = (2.0f32 * 9.81 * 3.0).sqrt();
            let w = world(Level::flat(), &[below, above]);
            let w = total_speed_stays_under(w, impact + 1.0, 300);
            let [a, b] = [w.cars[0], w.cars[1]];
            println!("came to {} and {}, {} {}", a.pos, b.pos, a.vel, b.vel);
            assert!(a.vel.length() < 0.5 && b.vel.length() < 0.5);
            assert!(a.pos.y > 0.3 && b.pos.y > 0.3);
        }
    }

    #[test]
    fn two_cars_in_one_slot_come_apart() {
        let car = Car::at(Vec3::ZERO, 0.0);
        let w = world(Level::flat(), &[car, car]);
        let w = total_speed_stays_under(w, 5.0, 60);
        let d = w.cars[0].pos - w.cars[1].pos;
        println!("apart by {d}");
        assert!(
            d.x.abs() >= 2.0 * HALF.x - 0.02 || d.z.abs() >= 2.0 * HALF.z - 0.02,
            "{d}"
        );
    }

    #[test]
    fn a_roof_slides_over_slab_seams() {
        let mut car = upside_down(Vec3::new(-75.0, HALF.y - 0.005, -1.5), EAST);
        car.vel = Vec3::new(27.0, 0.0, 0.5);
        let mut w = world(Level::tiled(), &[car]);
        let mut worst = 0.0f32;
        for _ in 0..600 {
            tick(&mut w, IDLE);
            worst = worst.max(w.cars[0].vel.y);
        }
        println!("worst upward {worst} m/s, got to {}", w.cars[0].pos);
        assert!(worst < 0.3, "{worst}");
        // Friction alone stops it after v^2 / (2 * 0.25 g) = 149 m.
        assert!(w.cars[0].pos.x > 60.0, "{}", w.cars[0].pos);
    }

    /// Too slow for the motion to tell the floor's face from the seam's.
    #[test]
    fn a_roof_creeping_over_a_seam_does_not_catch() {
        let mut car = upside_down(Vec3::new(-62.2 - 0.002, HALF.y - 0.006, -2.5), EAST);
        car.vel.x = 0.4;
        let mut w = world(Level::tiled(), &[car]);
        tick(&mut w, IDLE);
        // Friction takes 0.04 m/s in a tick.
        assert!(w.cars[0].vel.x > 0.3, "{}", w.cars[0].vel);
    }

    #[test]
    fn wedged_under_a_ramp_rests_and_reverses_out() {
        // Deck 0, under the first ramp, towards its low end at x = -14.
        let car = moving(Vec3::new(4.0, 0.0, 12.0), -EAST, 15.0);
        let mut w = world(Level::deck9(), &[car]);
        for _ in 0..180 {
            tick(&mut w, IDLE);
        }
        let stuck = w.cars[0];
        let mut jitter = 0.0f32;
        for _ in 0..120 {
            tick(&mut w, IDLE);
            jitter = jitter.max(w.cars[0].vel.length());
        }
        println!("wedged at {}, jitter {jitter} m/s", stuck.pos);
        assert!(stuck.pos.x < -2.0 && stuck.pos.x > -14.0, "{}", stuck.pos);
        assert!(jitter <= 0.5, "{jitter}");
        let mut out = None;
        for t in 0..300 {
            tick(&mut w, drive(0, 0, 255));
            // Clear of the underside: the car is as far back as where it first touched.
            if out.is_none() && w.cars[0].pos.x > stuck.pos.x + 3.0 {
                out = Some(t as f32 / TICK_HZ as f32);
            }
        }
        println!("out after {out:?} s, at {}", w.cars[0].pos);
        assert!(out.is_some(), "{}", w.cars[0].pos);
    }

    fn reset_until_upright(w: &mut World) {
        let reset = Input {
            buttons: BTN_RESET,
            ..IDLE
        };
        for _ in 0..300 {
            tick(w, reset);
        }
    }

    #[test]
    fn reset_moves_off_a_car_and_a_pillar() {
        // Another car sits where this one would stand up.
        let mut w = world(
            Level::flat(),
            &[
                upside_down(Vec3::new(0.0, 3.0, 0.0), 0.0),
                Car::at(Vec3::ZERO, 0.0),
            ],
        );
        reset_until_upright(&mut w);
        let d = w.cars[0].pos - w.cars[1].pos;
        println!("reset {d} from the other car");
        assert!((w.cars[0].rot * Vec3::Y).y > 0.99 && d.length() < 9.0);
        assert!(d.x.abs() > 2.0 * HALF.x || d.z.abs() > 2.0 * HALF.z, "{d}");
        assert!(w.cars[1].pos.distance(Vec3::Y * RIDE_HEIGHT) < 0.05);

        // Lying against a pillar, a stand-up in place would be inside it.
        let car = upside_down(Vec3::new(4.0 - 0.35 - HALF.x, HALF.y, 6.0), 0.0);
        let mut w = world(Level::deck9(), &[car]);
        w.cars[0].pos.x += 0.2;
        reset_until_upright(&mut w);
        let c = w.cars[0];
        println!("reset to {}", c.pos);
        assert!((c.rot * Vec3::Y).y > 0.99);
        assert!(
            (c.pos.x - 4.0).abs() > 0.35 + HALF.x - 0.01 || (c.pos.z - 6.0).abs() > 0.35 + HALF.z,
            "{}",
            c.pos
        );
    }

    #[test]
    fn spawning_onto_a_car_finds_a_free_spot() {
        let mut w = World::new(Level::deck9());
        w.spawn(0);
        let (pos, yaw) = w.level.spawn(1);
        w.cars[0] = Car::at(pos, yaw);
        w.spawn(1);
        let d = w.cars[1].pos - w.cars[0].pos;
        println!("spawned {d} away");
        assert!(d.x.abs() > 2.0 * HALF.x || d.z.abs() > 2.0 * HALF.z, "{d}");
        assert!(d.length() <= 8.01);
    }

    #[test]
    fn a_broken_car_goes_back_to_its_slot() {
        for bad in [Vec3::new(f32::NAN, 1.0, 0.0), Vec3::new(3.0, -2.0, 0.0)] {
            let mut w = World::new(Level::deck9());
            w.spawn(3);
            let home = w.cars[3];
            w.cars[3].pos = bad;
            tick(&mut w, IDLE);
            assert!(w.cars[3].pos.distance(home.pos) < 0.05, "{}", w.cars[3].pos);
        }
    }

    /// Random held inputs for all cars; every tick must leave them sane.
    fn fuzz(seed: u32) {
        let mut w = World::new(Level::deck9());
        (0..MAX_CARS).for_each(|slot| w.spawn(slot));
        let mut script = crate::world::Script::new(seed);
        let mut events = [0u32; 3];
        let mut top = 0.0f32;
        for t in 0..9000 {
            w.step(&script.next());
            w.events().iter().for_each(|e| events[e.kind as usize] += 1);
            for (slot, c) in w.cars.iter().enumerate() {
                let at = || std::format!("seed {seed} tick {t} car {slot}: {c:?}");
                assert!(
                    c.pos.is_finite() && c.rot.is_finite() && c.vel.is_finite(),
                    "{}",
                    at()
                );
                assert!(c.pos.x.abs() < HALF_X && c.pos.z.abs() < HALF_Z, "{}", at());
                assert!(c.pos.y > 0.2, "{}", at());
                assert!(c.vel.length() < 70.0, "{}", at());
                top = top.max(c.vel.length());
            }
        }
        println!("seed {seed}: scrape/crash/land {events:?}, top {top} m/s");
        assert!(events[0] > 0 && events[1] > 0);
    }

    #[test]
    fn fuzz_seed_1() {
        fuzz(1);
    }
    #[test]
    fn fuzz_seed_2() {
        fuzz(2);
    }
    #[test]
    fn fuzz_seed_3() {
        fuzz(3);
    }
    #[test]
    fn fuzz_seed_4() {
        fuzz(4);
    }
}
