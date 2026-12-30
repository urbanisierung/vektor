use physics::world::{Kind, Stuff, Tie, World};
use rapier3d::math::{Pose, Rotation, Vector};
use rapier3d::prelude::SharedShape;

fn at(x: f32, y: f32, z: f32) -> Pose {
    Pose::translation(x, y, z)
}
fn world() -> World {
    let mut w = World::new(Vector::new(0.0, -9.81, 0.0), 1.0 / 60.0, 1.0, 64);
    w.shape(at(0.0, -0.5, 0.0), SharedShape::cuboid(20.0, 0.5, 20.0));
    w.add(Kind::Fixed, at(0.0, 0.0, 0.0), Stuff::default());
    w
}
fn cube(w: &mut World, kind: Kind, p: Pose) -> usize {
    w.shape(Pose::IDENTITY, SharedShape::cuboid(0.5, 0.5, 0.5));
    w.add(kind, p, Stuff::default()).expect("a free slot")
}
fn run(w: &mut World, steps: usize) {
    for _ in 0..steps {
        w.step();
    }
}
fn place(w: &World, i: usize) -> Vector {
    w.pose(i).expect("a body").translation
}

#[test]
fn a_tower_stands_and_falls_asleep() {
    let mut w = world();
    let tower: Vec<_> = (0..8)
        .map(|i| cube(&mut w, Kind::Loose, at(0.0, 0.5 + i as f32, 0.0)))
        .collect();
    run(&mut w, 600);
    for (i, &c) in tower.iter().enumerate() {
        let p = place(&w, c);
        assert!(
            (p - Vector::new(0.0, 0.5 + i as f32, 0.0)).length() < 0.03,
            "{i}: {p}"
        );
        assert!(w.asleep(c));
    }
}

#[test]
fn a_moved_body_pushes_and_says_how_hard() {
    let mut w = world();
    let c = cube(&mut w, Kind::Loose, at(2.0, 0.5, 0.0));
    let ram = cube(&mut w, Kind::Moved, at(0.0, 0.55, 0.0));
    run(&mut w, 30);
    let mut hits = [0.0; 384];
    w.take_hits(&mut hits);
    for i in 1..=60 {
        w.go(ram, at(i as f32 * 0.05, 0.55, 0.0));
        w.step();
    }
    assert!(place(&w, c).x > 3.9, "{}", place(&w, c));
    let n = w.take_hits(&mut hits);
    let slots = [c as f32, ram as f32];
    let hit = hits[..n * 6]
        .chunks(6)
        .find(|h| slots.contains(&h[0]) && slots.contains(&h[1]))
        .expect("a hit");
    // Three metres a second.
    assert!((hit[2] - 3.0).abs() < 0.2, "{hit:?}");
    assert_eq!(w.take_hits(&mut hits), 0);
}

#[test]
fn a_hand_lifts_and_lets_go() {
    let mut w = world();
    let c = cube(&mut w, Kind::Loose, at(0.0, 0.5, 0.0));
    let turned = Rotation::from_rotation_y(1.0);
    w.hold(
        c,
        Pose::from_parts(Vector::new(1.0, 3.0, 1.0), turned),
        20.0,
    );
    run(&mut w, 60);
    assert!((place(&w, c) - Vector::new(1.0, 3.0, 1.0)).length() < 0.02);
    assert!(w.pose(c).unwrap().rotation.angle_between(turned) < 0.02);
    w.release(c);
    run(&mut w, 120);
    assert!((place(&w, c).y - 0.5).abs() < 0.02);
}

#[test]
fn rays_and_sweeps_leave_out_whom_they_should() {
    let mut w = world();
    let c = cube(&mut w, Kind::Loose, at(0.0, 0.5, 0.0));
    run(&mut w, 2);
    let (from, down) = (Vector::new(0.0, 5.0, 0.0), Vector::new(0.0, -3.0, 0.0));
    let seen = w.ray(from, down, 100.0, None).unwrap();
    assert!(seen.slot == c && (seen.far - 4.0).abs() < 0.01 && seen.normal.y > 0.99);
    assert!((w.ray(from, down, 100.0, Some(c)).unwrap().far - 5.0).abs() < 0.01);
    assert!(w.ray(from, -down, 100.0, None).is_none());
    let other = cube(&mut w, Kind::Loose, at(9.0, 0.5, 0.0));
    let onto = w.sweep(other, at(0.9, 5.0, 0.0), down, 100.0).unwrap();
    assert!(onto.slot == c && (onto.far - 3.5).abs() < 0.01, "{onto:?}");
    let own = w.sweep(c, at(0.0, 5.0, 0.0), down, 100.0).unwrap();
    assert!((own.far - 4.5).abs() < 0.01, "{own:?}");
}

#[test]
fn ties_hold() {
    let none = [0.0, 0.0];
    let zero = Vector::ZERO;
    let mut w = world();
    let hook = cube(&mut w, Kind::Fixed, at(0.0, 10.0, 0.0));
    let bob = cube(&mut w, Kind::Loose, at(3.0, 10.0, 0.0));
    w.tie(Tie::Rope, [hook, bob], [zero, zero], zero, [0.0, 3.0], none)
        .unwrap();
    let door = cube(&mut w, Kind::Loose, at(5.0, 5.0, 0.0));
    let frame = cube(&mut w, Kind::Fixed, at(4.0, 5.0, 0.0));
    let (left, right) = (Vector::new(-0.5, 0.0, 0.0), Vector::new(0.5, 0.0, 0.0));
    let hinge = w
        .tie(
            Tie::Hinge,
            [frame, door],
            [right, left],
            Vector::Y,
            [-1.0, 1.0],
            none,
        )
        .unwrap();
    w.push(door, Vector::new(0.0, 0.0, 5.0), Vector::new(5.5, 5.0, 0.0));
    let glued = cube(&mut w, Kind::Loose, at(-5.0, 5.0, 0.0));
    let wall = cube(&mut w, Kind::Fixed, at(-4.0, 5.0, 0.0));
    w.tie(Tie::Weld, [wall, glued], [left, right], zero, none, none)
        .unwrap();
    for _ in 0..300 {
        w.step();
        assert!((place(&w, bob) - Vector::new(0.0, 10.0, 0.0)).length() < 3.1);
        // On its hinge, neither down nor further round than it may.
        let p = place(&w, door);
        assert!(
            (p.y - 5.0).abs() < 0.05 && p.x > 4.5 + 0.5 * 1.1_f32.cos(),
            "{p}"
        );
    }
    assert!((place(&w, glued) - Vector::new(-5.0, 5.0, 0.0)).length() < 0.05);
    w.untie(hinge);
    run(&mut w, 120);
    assert!(place(&w, door).y < 1.0);
    // A body takes its joints with it, and nothing breaks.
    w.remove(hook);
    run(&mut w, 120);
    assert!(place(&w, bob).y < 1.0);
}

#[test]
fn a_walker_climbs_a_step_and_stops_at_a_wall() {
    let mut w = world();
    w.shape(at(3.0, 0.15, 0.0), SharedShape::cuboid(1.0, 0.15, 3.0));
    w.shape(at(4.5, 2.0, 0.0), SharedShape::cuboid(0.5, 2.0, 3.0));
    w.add(Kind::Fixed, Pose::IDENTITY, Stuff::default());
    w.shape(Pose::IDENTITY, SharedShape::capsule_y(0.5, 0.3));
    let me = w
        .add(Kind::Moved, at(0.0, 0.82, 0.0), Stuff::default())
        .unwrap();
    w.step();
    let (mut stands, mut high) = (false, 0.0);
    for _ in 0..240 {
        stands = w.walk(me, Vector::new(0.03, -0.05, 0.0), 0.4);
        w.step();
        // Up, and never down again on the way: a camera may hang on it.
        let y = place(&w, me).y;
        assert!(y > high - 0.012, "{y} after {high}");
        high = y;
    }
    let p = place(&w, me);
    assert!(stands);
    assert!((p.x - 3.7).abs() < 0.05 && (p.y - 1.1).abs() < 0.05, "{p}");
}

#[test]
fn slots_are_used_again_and_nonsense_is_refused() {
    let mut w = World::new(Vector::ZERO, 1.0 / 60.0, 1.0, 2);
    assert_eq!(w.add(Kind::Loose, Pose::IDENTITY, Stuff::default()), None);
    let a = cube(&mut w, Kind::Loose, at(0.0, 0.0, 0.0));
    let b = cube(&mut w, Kind::Loose, at(5.0, 0.0, 0.0));
    w.shape(Pose::IDENTITY, SharedShape::ball(1.0));
    assert_eq!(w.add(Kind::Loose, Pose::IDENTITY, Stuff::default()), None);
    w.remove(a);
    w.remove(a);
    w.remove(99);
    assert!(w.matrices[..16].iter().all(|&m| m == 0.0));
    assert_eq!(cube(&mut w, Kind::Loose, at(0.0, 0.0, 0.0)), a);
    w.place(b, at(f32::NAN, 0.0, 0.0));
    w.hold(b, at(f32::INFINITY, 0.0, 0.0), 1.0);
    w.push(b, Vector::NAN, Vector::ZERO);
    run(&mut w, 5);
    assert_eq!(place(&w, b), Vector::new(5.0, 0.0, 0.0));
}

#[test]
fn between_two_steps_the_picture_is_between_too() {
    let mut w = World::new(Vector::ZERO, 0.1, 1.0, 2);
    let a = cube(&mut w, Kind::Loose, at(0.0, 0.0, 0.0));
    w.set_velocity(a, Vector::new(10.0, 0.0, 0.0), Vector::ZERO);
    w.step();
    w.view(0.25);
    assert!((w.matrices[12] - 0.25).abs() < 1e-5);
    w.view(1.0);
    assert!((w.matrices[12] - 1.0).abs() < 1e-5);
}

/// The same scene as in packages/physics/src/index.test.ts, which expects the same number: browser and server agree
/// to the last bit.
#[test]
fn a_heap_falls_the_same_everywhere() {
    let mut w = World::new(Vector::new(0.0, -9.75, 0.0), 1.0 / 64.0, 1.0, 64);
    w.shape(at(0.0, -0.5, 0.0), SharedShape::cuboid(20.0, 0.5, 20.0));
    w.add(Kind::Fixed, Pose::IDENTITY, Stuff::default());
    for i in 0..60_u8 {
        let shape = match i % 3 {
            0 => SharedShape::cuboid(0.5, 0.25, 0.375),
            1 => SharedShape::ball(0.375),
            _ => SharedShape::cylinder(0.25, 0.375),
        };
        w.shape(Pose::IDENTITY, shape);
        let (x, z) = (f32::from(i % 4) * 0.625, f32::from(i % 5) * 0.5);
        w.add(
            Kind::Loose,
            at(x, 1.0 + f32::from(i) * 0.5, z),
            Stuff::default(),
        );
    }
    run(&mut w, 400);
    w.view(1.0);
    let hash = w.matrices.iter().fold(0x811c_9dc5_u32, |h, m| {
        (h ^ m.to_bits()).wrapping_mul(0x0100_0193)
    });
    assert_eq!(hash, HEAP, "{hash:#x}");
}
const HEAP: u32 = 0xdee1_c145;
