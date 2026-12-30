//! Rapier for the browser: one world per WebAssembly instance, plain C exports, numbers through one buffer.
//! `packages/physics/src/index.ts` is the other side; change both together.
pub mod world;

use core::cell::RefCell;
use rapier3d::math::Vector;
use rapier3d::prelude::SharedShape;
use world::{HIT_FLOATS, Kind, MAX_HITS, Stuff, Tie, World, pose};

/// Answers with nothing.
const NONE: i32 = -1;

struct State {
    world: World,
    /// What goes in and out: poses, points, hits.
    numbers: Vec<f32>,
}
thread_local! {
    static STATE: RefCell<State> = RefCell::new(State {
        world: World::new(Vector::ZERO, 1.0 / 60.0, 1.0, 0),
        numbers: vec![0.0; MAX_HITS * HIT_FLOATS],
    });
}
fn with<T>(f: impl FnOnce(&mut State) -> T) -> T {
    STATE.with_borrow_mut(f)
}
fn slot(i: Option<usize>) -> i32 {
    i.map_or(NONE, |i| i as i32)
}
fn v(x: f32, y: f32, z: f32) -> Vector {
    Vector::new(x, y, z)
}
fn at(n: &[f32], i: usize) -> Vector {
    v(n[i], n[i + 1], n[i + 2])
}

#[unsafe(no_mangle)]
pub extern "C" fn create(x: f32, y: f32, z: f32, step: f32, unit: f32, capacity: u32) {
    with(|s| s.world = World::new(v(x, y, z), step, unit, capacity as usize));
}
/// The buffer, at least `n` floats long.
#[unsafe(no_mangle)]
pub extern "C" fn numbers(n: u32) -> *mut f32 {
    with(|s| {
        if s.numbers.len() < n as usize {
            s.numbers.resize(n as usize, 0.0);
        }
        s.numbers.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn matrices() -> *const f32 {
    with(|s| s.world.matrices.as_ptr())
}

/// In: pose, then the sizes, or `points` points and `corners` indices. 0: it is no shape.
#[unsafe(no_mangle)]
pub extern "C" fn shape(kind: u32, points: u32, corners: u32) -> u32 {
    with(|s| {
        let n = &s.numbers;
        let [a, b, c, r] = [n[7], n[8], n[9], n[10]];
        let own = pose(n);
        let cloud = || -> Vec<Vector> {
            let end = 7 + points as usize * 3;
            n[7..end]
                .as_chunks::<3>()
                .0
                .iter()
                .map(|p| at(p, 0))
                .collect()
        };
        let made = match kind {
            0 if r > 0.0 => Some(SharedShape::round_cuboid(a - r, b - r, c - r, r)),
            0 => Some(SharedShape::cuboid(a, b, c)),
            1 => Some(SharedShape::ball(a)),
            2 => Some(SharedShape::capsule_y(a, b)),
            3 => Some(SharedShape::cylinder(a, b)),
            4 => SharedShape::convex_hull(&cloud()),
            5 => {
                let from = 7 + points as usize * 3;
                let faces = n[from..from + corners as usize]
                    .as_chunks::<3>()
                    .0
                    .iter()
                    .map(|f| [f[0] as u32, f[1] as u32, f[2] as u32])
                    .collect();
                SharedShape::trimesh(cloud(), faces).ok()
            }
            _ => None,
        };
        let Some(made) = made else { return 0 };
        s.world.shape(own, made);
        1
    })
}
/// In: pose. A body of the shapes since the last one.
#[unsafe(no_mangle)]
pub extern "C" fn add(
    kind: u32,
    density: f32,
    friction: f32,
    bounce: f32,
    drag: f32,
    spin_drag: f32,
    fast: u32,
) -> i32 {
    let kind = match kind {
        0 => Kind::Loose,
        1 => Kind::Fixed,
        _ => Kind::Moved,
    };
    let stuff = Stuff {
        density,
        friction,
        bounce,
        drag: [drag, spin_drag],
        fast: fast != 0,
    };
    with(|s| slot(s.world.add(kind, pose(&s.numbers), stuff)))
}
#[unsafe(no_mangle)]
pub extern "C" fn remove(i: u32) {
    with(|s| s.world.remove(i as usize));
}
/// In: pose.
#[unsafe(no_mangle)]
pub extern "C" fn place(i: u32) {
    with(|s| s.world.place(i as usize, pose(&s.numbers)));
}
/// In: pose.
#[unsafe(no_mangle)]
pub extern "C" fn go(i: u32) {
    with(|s| s.world.go(i as usize, pose(&s.numbers)));
}
/// In: pose.
#[unsafe(no_mangle)]
pub extern "C" fn hold(i: u32, speed: f32) {
    with(|s| s.world.hold(i as usize, pose(&s.numbers), speed));
}
#[unsafe(no_mangle)]
pub extern "C" fn release(i: u32) {
    with(|s| s.world.release(i as usize));
}
/// Out: pose, velocity, turning. 0: there is none.
#[unsafe(no_mangle)]
pub extern "C" fn look(i: u32) -> u32 {
    with(|s| {
        let i = i as usize;
        let (Some(p), Some([l, a])) = (s.world.pose(i), s.world.velocity(i)) else {
            return 0;
        };
        let (t, q) = (p.translation, p.rotation);
        s.numbers[..13].copy_from_slice(&[
            t.x, t.y, t.z, q.x, q.y, q.z, q.w, l.x, l.y, l.z, a.x, a.y, a.z,
        ]);
        1
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn asleep(i: u32) -> u32 {
    with(|s| u32::from(s.world.asleep(i as usize)))
}
#[unsafe(no_mangle)]
pub extern "C" fn mass(i: u32) -> f32 {
    with(|s| s.world.mass(i as usize))
}
#[unsafe(no_mangle)]
pub extern "C" fn set_velocity(i: u32, x: f32, y: f32, z: f32, a: f32, b: f32, c: f32) {
    with(|s| s.world.set_velocity(i as usize, v(x, y, z), v(a, b, c)));
}
#[unsafe(no_mangle)]
pub extern "C" fn push(i: u32, x: f32, y: f32, z: f32, px: f32, py: f32, pz: f32) {
    with(|s| s.world.push(i as usize, v(x, y, z), v(px, py, pz)));
}
/// In: place on the first, on the second, axis, limits, stiffness, damping.
#[unsafe(no_mangle)]
pub extern "C" fn tie(kind: u32, a: u32, b: u32) -> i32 {
    let kind = match kind {
        0 => Tie::Weld,
        1 => Tie::Ball,
        2 => Tie::Hinge,
        3 => Tie::Slider,
        4 => Tie::Rope,
        _ => Tie::Spring,
    };
    with(|s| {
        let n = &s.numbers;
        slot(s.world.tie(
            kind,
            [a as usize, b as usize],
            [at(n, 0), at(n, 3)],
            at(n, 6),
            [n[9], n[10]],
            [n[11], n[12]],
        ))
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn untie(i: u32) {
    with(|s| s.world.untie(i as usize));
}
/// Out: slot, distance, normal. `but`: a slot that it goes through, or -1. 0: it meets nothing.
#[unsafe(no_mangle)]
pub extern "C" fn ray(x: f32, y: f32, z: f32, a: f32, b: f32, c: f32, far: f32, but: i32) -> u32 {
    with(|s| {
        let but = usize::try_from(but).ok();
        let seen = s.world.ray(v(x, y, z), v(a, b, c), far, but);
        answer(&mut s.numbers, seen)
    })
}
/// In: pose from which the body sets out. Out: as `ray`.
#[unsafe(no_mangle)]
pub extern "C" fn sweep(i: u32, x: f32, y: f32, z: f32, far: f32) -> u32 {
    with(|s| {
        let from = pose(&s.numbers);
        let seen = s.world.sweep(i as usize, from, v(x, y, z), far);
        answer(&mut s.numbers, seen)
    })
}
fn answer(out: &mut [f32], seen: Option<world::Seen>) -> u32 {
    let Some(world::Seen { slot, far, normal }) = seen else {
        return 0;
    };
    out[..5].copy_from_slice(&[slot as f32, far, normal.x, normal.y, normal.z]);
    1
}
#[unsafe(no_mangle)]
pub extern "C" fn walk(i: u32, x: f32, y: f32, z: f32, step: f32) -> u32 {
    with(|s| u32::from(s.world.walk(i as usize, v(x, y, z), step)))
}
#[unsafe(no_mangle)]
pub extern "C" fn step() {
    with(|s| s.world.step());
}
#[unsafe(no_mangle)]
pub extern "C" fn view(part: f32) {
    with(|s| s.world.view(part));
}
/// Out: the hits, `HIT_FLOATS` each.
#[unsafe(no_mangle)]
pub extern "C" fn hits() -> u32 {
    with(|s| s.world.take_hits(&mut s.numbers) as u32)
}
