//! Cars against walls, against each other, and against boxes that a game moves (`Block`).

use crate::car::Car;
use crate::maths::sqrt;
use crate::ribbon::Ribbon;
use crate::sheet::Sheet;
use netplay::glam::{Vec2, Vec3};

/// Of a blow, the share that comes back.
const BOUNCE: f32 = 0.18;
const WALL_FRICTION: f32 = 0.35;
const CAR_FRICTION: f32 = 0.25;

/// A box that moves by itself, such as traffic: cars bounce off it, it goes on.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Block {
    pub pos: Vec3,
    pub vel: Vec3,
    /// Unit vector ahead, level (x, z).
    pub ahead: Vec2,
    /// Across, up, along.
    pub half: Vec3,
}

struct Shape {
    centre: Vec2,
    ahead: Vec2,
    half: Vec2,
}

impl Shape {
    fn of(car: &Car, sheet: &Sheet) -> Self {
        let f = car.forward();
        Self {
            centre: Vec2::new(car.pos.x, car.pos.z),
            ahead: Vec2::new(f.x, f.z).normalize_or(Vec2::NEG_Y),
            half: Vec2::new(sheet.half.x, sheet.half.z),
        }
    }
    fn side(&self) -> Vec2 {
        Vec2::new(-self.ahead.y, self.ahead.x)
    }
    fn reach(&self, n: Vec2) -> f32 {
        self.half.x * self.side().dot(n).abs() + self.half.y * self.ahead.dot(n).abs()
    }
    /// The corner furthest along `n`; the middle of an edge that lies square to it.
    fn tip(&self, n: Vec2) -> Vec2 {
        let share = |v: f32| (v * 8.0).clamp(-1.0, 1.0);
        self.centre
            + self.side() * (self.half.x * share(self.side().dot(n)))
            + self.ahead * (self.half.y * share(self.ahead.dot(n)))
    }
}

/// How deep two boxes lie in each other, the way out for the first, and where they meet.
fn overlap(a: &Shape, b: &Shape) -> Option<(f32, Vec2, Vec2)> {
    let between = a.centre - b.centre;
    let mut best = (f32::MAX, Vec2::ZERO);
    for axis in [a.ahead, a.side(), b.ahead, b.side()] {
        let far = between.dot(axis);
        let depth = a.reach(axis) + b.reach(axis) - far.abs();
        if depth <= 0.0 {
            return None;
        }
        if depth < best.0 {
            best = (depth, axis * if far < 0.0 { -1.0 } else { 1.0 });
        }
    }
    let (depth, n) = best;
    // Of the two tips the one that lies deeper in the other box.
    let (p, q) = (a.tip(-n), b.tip(n));
    let inside = |s: &Shape, p: Vec2| {
        let o = p - s.centre;
        (s.half.x - o.dot(s.side()).abs()).min(s.half.y - o.dot(s.ahead).abs())
    };
    let at = if inside(b, p) >= inside(a, q) { p } else { q };
    Some((depth, n, at))
}

fn flat(v: Vec2) -> Vec3 {
    Vec3::new(v.x, 0.0, v.y)
}

/// Impulse on the first of two that meet: along `n`, and friction across it.
fn blow(relative: Vec3, n: Vec3, yields: impl Fn(Vec3) -> f32, friction: f32) -> (Vec3, f32) {
    let into = -relative.dot(n);
    if into <= 0.0 {
        return (Vec3::ZERO, 0.0);
    }
    let bounce = if into > 1.0 { BOUNCE } else { 0.0 };
    let j = into * (1.0 + bounce) / yields(n);
    let along = relative + n * into;
    let slip = sqrt(along.length_squared());
    let mut push = n * j;
    if slip > 0.05 {
        let way = along / slip;
        push -= way * (slip / yields(way)).min(friction * j);
    }
    (push, into)
}

/// Keeps the car between the walls.
pub fn walls(car: &mut Car, sheet: &Sheet, road: &Ribbon) {
    // Far from both walls nothing can touch.
    let (left, right) = road.edges(usize::from(car.seg), 0.5);
    let reach = sheet.half.z + 0.5;
    if car.d > reach - left.wall && car.d < right.wall - reach {
        return;
    }
    for corner in [(-1.0, -1.0), (1.0, -1.0), (-1.0, 1.0), (1.0, 1.0)] {
        let own = Vec3::new(corner.0 * sheet.half.x, 0.0, corner.1 * sheet.half.z);
        let r = car.rot * own;
        let spot = road.locate(car.pos + r, car.seg);
        let depth = spot.d.abs() - spot.wall;
        if depth <= 0.0 {
            continue;
        }
        let ahead = road.heading(usize::from(spot.seg), spot.t);
        let n = flat(Vec2::new(-ahead.y, ahead.x)) * -spot.d.signum();
        car.pos += n * depth;
        let speed = car.speed_at(r);
        let (push, into) = blow(speed, n, |v| car.yields(sheet, r, v), WALL_FRICTION);
        // It turns the car, but does not roll it over.
        car.push(
            sheet,
            Vec3::new(r.x, 0.0, r.z),
            Vec3::new(push.x, 0.0, push.z),
        );
        car.hit = car.hit.max(into);
    }
}

/// Two cars. Their sheets may differ.
pub fn cars(a: &mut Car, sheet_a: &Sheet, b: &mut Car, sheet_b: &Sheet) {
    let apart = a.pos - b.pos;
    let reach = sheet_a.half.z + sheet_b.half.z + 0.6;
    if apart.length_squared() > reach * reach || apart.y.abs() > sheet_a.half.y + sheet_b.half.y {
        return;
    }
    let Some((depth, n, at)) = overlap(&Shape::of(a, sheet_a), &Shape::of(b, sheet_b)) else {
        return;
    };
    let n = flat(n);
    let share = sheet_b.mass / (sheet_a.mass + sheet_b.mass);
    a.pos += n * (depth * share);
    b.pos -= n * (depth * (1.0 - share));
    let ra = Vec3::new(at.x - a.pos.x, 0.0, at.y - a.pos.z);
    let rb = Vec3::new(at.x - b.pos.x, 0.0, at.y - b.pos.z);
    let relative = a.speed_at(ra) - b.speed_at(rb);
    let relative = Vec3::new(relative.x, 0.0, relative.z);
    let yields = |v: Vec3| a.yields(sheet_a, ra, v) + b.yields(sheet_b, rb, v);
    let (push, into) = blow(relative, n, yields, CAR_FRICTION);
    a.push(sheet_a, ra, push);
    b.push(sheet_b, rb, -push);
    a.hit = a.hit.max(into);
    b.hit = b.hit.max(into);
}

pub fn block(car: &mut Car, sheet: &Sheet, block: &Block) {
    let apart = car.pos - block.pos;
    let reach = sheet.half.length() + block.half.length();
    if apart.length_squared() > reach * reach || apart.y.abs() > sheet.half.y + block.half.y {
        return;
    }
    let other = Shape {
        centre: Vec2::new(block.pos.x, block.pos.z),
        ahead: block.ahead,
        half: Vec2::new(block.half.x, block.half.z),
    };
    let Some((depth, n, at)) = overlap(&Shape::of(car, sheet), &other) else {
        return;
    };
    let n = flat(n);
    car.pos += n * depth;
    let r = Vec3::new(at.x - car.pos.x, 0.0, at.y - car.pos.z);
    let relative = car.speed_at(r) - block.vel;
    let relative = Vec3::new(relative.x, 0.0, relative.z);
    let (push, into) = blow(relative, n, |v| car.yields(sheet, r, v), CAR_FRICTION);
    car.push(sheet, r, push);
    car.hit = car.hit.max(into);
}

/// One substep of all cars: forces, contacts, movement. `sheet_of` gives each car's data sheet.
pub fn substep(
    cars_: &mut [Car],
    controls: &[crate::Control],
    sheet_of: impl Fn(usize) -> &'static Sheet,
    road: &Ribbon,
    weather: &crate::Weather,
    blocks: &[Block],
) {
    for (i, car) in cars_.iter_mut().enumerate() {
        car.forces(sheet_of(i), road, &controls[i], weather);
    }
    for i in 1..cars_.len() {
        let (before, rest) = cars_.split_at_mut(i);
        for (j, other) in before.iter_mut().enumerate() {
            cars(other, sheet_of(j), &mut rest[0], sheet_of(i));
        }
    }
    for (i, car) in cars_.iter_mut().enumerate() {
        for b in blocks {
            block(car, sheet_of(i), b);
        }
        walls(car, sheet_of(i), road);
        car.carry(road);
    }
}

/// A whole tick of all cars.
pub fn step(
    cars_: &mut [Car],
    controls: &mut [crate::Control],
    sheet_of: impl Fn(usize) -> &'static Sheet,
    road: &Ribbon,
    weather: &crate::Weather,
    blocks: &[Block],
) {
    for (i, car) in cars_.iter_mut().enumerate() {
        controls[i] = car.begin(sheet_of(i), &controls[i]);
    }
    for _ in 0..crate::car::SUBSTEPS {
        substep(cars_, controls, &sheet_of, road, weather, blocks);
    }
}
