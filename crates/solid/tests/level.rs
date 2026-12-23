use solid::glam::{Quat, Vec3};
use solid::{Capsule, Level, SKIN, Slide, Solid};

const DT: f32 = 1.0 / 60.0;

fn shut(_: usize) -> bool {
    false
}

struct Lcg(u64);

impl Lcg {
    fn next(&mut self) -> u32 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        (self.0 >> 32) as u32
    }
    fn range(&mut self, lo: f32, hi: f32) -> f32 {
        lo + (hi - lo) * (self.next() >> 8) as f32 / (1u32 << 24) as f32
    }
    fn vec(&mut self, e: f32) -> Vec3 {
        Vec3::new(self.range(-e, e), self.range(-e, e), self.range(-e, e))
    }
    fn dir(&mut self) -> Vec3 {
        loop {
            let v = self.vec(1.0);
            let l = v.length_squared();
            if l > 0.01 && l <= 1.0 {
                return v.normalize();
            }
        }
    }
    fn quat(&mut self) -> Quat {
        Quat::from_axis_angle(self.dir(), self.range(-3.1, 3.1))
    }
}

fn boxes(rng: &mut Lcg, n: usize, spread: f32) -> Vec<Solid> {
    (0..n)
        .map(|i| {
            let half = Vec3::new(
                rng.range(0.05, 1.5),
                rng.range(0.05, 1.5),
                rng.range(0.05, 1.5),
            );
            let s = Solid::new(rng.vec(spread), half, 0, 0);
            match i % 3 {
                0 => s,
                1 => s.turned(Quat::from_rotation_y(rng.range(-3.1, 3.1))),
                _ => s.turned(rng.quat()),
            }
        })
        .collect()
}

fn capsule(pos: Vec3, half: f32, radius: f32) -> Capsule {
    Capsule { pos, half, radius }
}

fn floor() -> Solid {
    Solid::span(
        Vec3::new(-50.0, -1.0, -50.0),
        Vec3::new(50.0, 0.0, 50.0),
        0,
        0,
    )
}

#[test]
fn span_is_corner_to_corner() {
    let s = Solid::span(Vec3::new(1.0, 2.0, 3.0), Vec3::new(3.0, 6.0, 9.0), 4, 5);
    assert_eq!(
        s,
        Solid::new(Vec3::new(2.0, 4.0, 6.0), Vec3::new(1.0, 2.0, 3.0), 4, 5)
    );
}

#[test]
fn ray_against_rotated_box() {
    let s = Solid::new(Vec3::new(5.0, 0.0, 0.0), Vec3::ONE, 0, 0)
        .turned(Quat::from_rotation_y(core::f32::consts::FRAC_PI_4));
    let level = Level::<4>::new(&[s]);
    let hit = level
        .ray(Vec3::new(0.0, 0.0, 0.5), Vec3::X, 20.0, shut)
        .unwrap();
    assert!((hit.t - (5.0 - 2f32.sqrt() + 0.5)).abs() < 1e-4, "{hit:?}");
    let n = Vec3::new(-1.0, 0.0, 1.0).normalize();
    assert!(hit.normal.distance(n) < 1e-4, "{hit:?}");
    assert!(level.ray(Vec3::ZERO, Vec3::X, 3.0, shut).is_none());
    assert!(level.ray(s.center, Vec3::X, 20.0, shut).is_none());
    assert!(level.ray(Vec3::ZERO, -Vec3::X, 20.0, shut).is_none());
}

#[test]
fn never_tunnels_through_thin_slab() {
    let mut rng = Lcg(1);
    for i in 0..4000 {
        let rot = if i % 2 == 0 {
            Quat::IDENTITY
        } else {
            rng.quat()
        };
        let slab = Solid::new(Vec3::ZERO, Vec3::new(4.0, 0.025, 4.0), 0, 0).turned(rot);
        let level = Level::<1>::new(&[slab]);
        let up = rot * Vec3::Y;
        // aim at a point on the slab from above, down to a 3 degree glance
        let mut dir = rng.dir();
        let along = dir.dot(up);
        dir -= up * (along + along.abs().max(0.05));
        let dir = dir.normalize();
        let shape = capsule(Vec3::ZERO, rng.range(0.0, 0.6), rng.range(0.02, 0.4));
        let reach = shape.half + shape.radius + 0.03;
        let aim = rot * Vec3::new(rng.range(-1.0, 1.0), 0.0, rng.range(-1.0, 1.0));
        let motion = dir * 60.0 * DT;
        let back = (reach / -dir.dot(up)).min(3.0) + rng.range(0.0, 0.3);
        let start = capsule(aim - dir * back, shape.half, shape.radius);
        if level.overlap(&start, shut).is_some() {
            continue;
        }
        let mut pos = start;
        let mut vel = dir * 60.0;
        for _ in 0..4 {
            if let Some(hit) = level.sweep(&pos, motion, shut) {
                let at = capsule(pos.pos + motion * hit.t, pos.half, pos.radius);
                let depth = level.overlap(&at, shut).map_or(0.0, |c| c.depth);
                assert!(depth < 0.001, "case {i}: sweep ends {depth} deep");
            }
            let s = level.slide(&pos, vel, DT, shut);
            pos.pos = s.pos;
            vel = s.vel;
            let local = rot.conjugate() * pos.pos;
            if local.x.abs() < 3.9 && local.z.abs() < 3.9 {
                assert!(local.y > 0.0, "case {i}: tunnelled to {local}");
            }
        }
    }
}

#[test]
fn bvh_matches_brute_force() {
    let mut rng = Lcg(2);
    let solids = boxes(&mut rng, 200, 12.0);
    let level = Level::<256>::new(&solids);
    assert_eq!(level.solids(), &solids[..]);
    let single: Vec<_> = solids.iter().map(|s| Level::<1>::new(&[*s])).collect();
    let mut found = [0; 3];
    for case in 0..2000 {
        let from = rng.vec(13.0);
        let dir = rng.dir();
        let max = rng.range(0.0, 30.0);
        let shape = capsule(from, rng.range(0.0, 1.0), rng.range(0.05, 0.8));
        let motion = dir * rng.range(0.0, 8.0);

        let ray = level.ray(from, dir, max, shut);
        let sweep = level.sweep(&shape, motion, shut);
        let over = level.overlap(&shape, shut);

        let mut r: Option<solid::Hit> = None;
        let mut s: Option<solid::Hit> = None;
        let mut o: Option<solid::Contact> = None;
        for (i, one) in single.iter().enumerate() {
            if let Some(mut h) = one.ray(from, dir, max, shut)
                && r.is_none_or(|b| h.t < b.t)
            {
                h.solid = i;
                r = Some(h);
            }
            if let Some(mut h) = one.sweep(&shape, motion, shut)
                && s.is_none_or(|b| h.t < b.t)
            {
                h.solid = i;
                s = Some(h);
            }
            if let Some(mut c) = one.overlap(&shape, shut)
                && o.is_none_or(|b| c.depth > b.depth)
            {
                c.solid = i;
                o = Some(c);
            }
        }
        assert_eq!(ray, r, "ray {case}");
        assert_eq!(sweep, s, "sweep {case}");
        assert_eq!(over, o, "overlap {case}");
        found[0] += usize::from(r.is_some());
        found[1] += usize::from(s.is_some());
        found[2] += usize::from(o.is_some());
    }
    assert!(found.iter().all(|&n| n > 100), "{found:?}");
}

#[test]
fn slide_along_wall_keeps_tangential_speed() {
    for yaw in [0.0, 0.7] {
        let rot = Quat::from_rotation_y(yaw);
        let wall = Solid::new(
            rot * Vec3::new(1.0, 0.0, 0.0),
            Vec3::new(0.5, 3.0, 50.0),
            0,
            0,
        )
        .turned(rot);
        let level = Level::<1>::new(&[wall]);
        let mut shape = capsule(Vec3::ZERO, 0.6, 0.3);
        let mut vel = rot * Vec3::new(3.0, 0.0, 4.0);
        for _ in 0..120 {
            let s = level.slide(&shape, vel, DT, shut);
            shape.pos = s.pos;
            vel = s.vel;
        }
        let local = rot.conjugate() * shape.pos;
        assert!((vel.length() - 4.0).abs() < 1e-3, "{vel}");
        assert!((local.x - (0.5 - 0.3 - SKIN)).abs() < 1e-3, "{local}");
        assert!(local.z > 7.9, "{local}");
    }
}

#[test]
fn inner_corner_stops_without_jitter() {
    let a = Solid::span(Vec3::new(1.0, 0.0, -5.0), Vec3::new(2.0, 3.0, 2.0), 0, 0);
    let b = Solid::span(Vec3::new(-5.0, 0.0, 1.0), Vec3::new(2.0, 3.0, 2.0), 0, 0);
    let level = Level::<3>::new(&[floor(), a, b]);
    for dir in [Vec3::new(1.0, -0.2, 1.0), Vec3::new(1.0, -0.2, 0.4)] {
        let mut shape = capsule(Vec3::new(0.0, 0.91, 0.0), 0.6, 0.3);
        let mut last = Vec3::ZERO;
        for tick in 0..240 {
            let s = level.slide(&shape, dir * 5.0, DT, shut);
            shape.pos = s.pos;
            if tick > 120 {
                assert!(shape.pos.distance(last) < 1e-4, "{} {last}", shape.pos);
                assert!(s.vel.length() < 1e-3, "{}", s.vel);
            }
            last = shape.pos;
        }
        assert!(
            (last.x - 0.695).abs() < 1e-3 && (last.z - 0.695).abs() < 1e-3,
            "{last}"
        );
    }
}

#[test]
fn walks_up_a_ramp() {
    let angle = 30f32.to_radians();
    let rot = Quat::from_rotation_z(angle);
    // top face passes through x = 1, y = 0
    let along = rot * Vec3::X;
    let out = rot * Vec3::Y;
    let center = Vec3::new(1.0, 0.0, 0.0) + along * 5.0 - out * 0.5;
    let ramp = Solid::new(center, Vec3::new(5.0, 0.5, 2.0), 0, 0).turned(rot);
    let level = Level::<2>::new(&[floor(), ramp]);
    let mut shape = capsule(Vec3::new(0.0, 0.905, 0.0), 0.6, 0.3);
    for _ in 0..120 {
        let s = level.slide(&shape, Vec3::new(3.0, -1.0, 0.0), DT, shut);
        shape.pos = s.pos;
        assert!(level.overlap(&shape, shut).is_none());
    }
    assert!(shape.pos.x > 3.0 && shape.pos.y > 1.9, "{}", shape.pos);
}

#[test]
fn fits_a_one_metre_gap() {
    let a = Solid::span(Vec3::new(-1.5, 0.0, -5.0), Vec3::new(-0.5, 3.0, 5.0), 0, 0);
    let b = Solid::span(Vec3::new(0.5, 0.0, -5.0), Vec3::new(1.5, 3.0, 5.0), 0, 0);
    let level = Level::<2>::new(&[a, b]);
    let mut shape = capsule(Vec3::new(0.0, 1.0, -4.0), 0.6, 0.3);
    for i in 0..60 {
        let side = if i % 20 < 10 { 4.0 } else { -4.0 };
        let s = level.slide(&shape, Vec3::new(side, 0.0, 5.0), DT, shut);
        shape.pos = s.pos;
        assert!(shape.pos.x.abs() <= 0.2 - SKIN + 1e-3, "{}", shape.pos);
        assert!(level.overlap(&shape, shut).is_none());
    }
    assert!((shape.pos.z - 1.0).abs() < 1e-2, "{}", shape.pos);
}

#[test]
fn open_solids_let_everything_through() {
    let a = Solid::span(Vec3::new(1.0, -1.0, -1.0), Vec3::new(2.0, 1.0, 1.0), 0, 0);
    let b = Solid::span(Vec3::new(3.0, -1.0, -1.0), Vec3::new(4.0, 1.0, 1.0), 0, 0);
    let level = Level::<2>::new(&[a, b]);
    let open = |i| i == 0;
    let shape = capsule(Vec3::ZERO, 0.0, 0.25);
    assert_eq!(level.ray(Vec3::ZERO, Vec3::X, 9.0, open).unwrap().solid, 1);
    assert_eq!(level.sweep(&shape, Vec3::X * 9.0, open).unwrap().solid, 1);
    let inside = capsule(a.center, 0.0, 0.25);
    assert!(level.overlap(&inside, shut).is_some());
    assert!(level.overlap(&inside, open).is_none());
    assert!((level.slide(&shape, Vec3::X * 2.0, 1.0, open).pos.x - 2.0).abs() < 1e-5);
}

#[test]
fn degenerate_input_stays_finite() {
    let cube = Solid::new(Vec3::ZERO, Vec3::ONE, 0, 0);
    let level = Level::<1>::new(&[cube]);
    let inside = capsule(Vec3::new(0.0, 0.0, 0.0), 0.5, 0.3);
    let c = level.overlap(&inside, shut).unwrap();
    assert!(c.normal.is_finite() && (c.normal.length() - 1.0).abs() < 1e-5);
    let out = capsule(inside.pos + c.normal * (c.depth + 1e-4), 0.5, 0.3);
    assert!(level.overlap(&out, shut).is_none());
    assert!(level.sweep(&inside, Vec3::ZERO, shut).is_none());
    let s = level.slide(&inside, Vec3::ZERO, DT, shut);
    assert!(s.pos.is_finite() && s.vel == Vec3::ZERO);
    assert!(level.overlap(&capsule(s.pos, 0.5, 0.3), shut).is_none());
    let empty = Level::<0>::new(&[]);
    assert!(empty.ray(Vec3::ZERO, Vec3::X, 1.0, shut).is_none());
    assert_eq!(empty.slide(&inside, Vec3::X, 1.0, shut).pos, Vec3::X);
}

#[test]
#[should_panic]
fn too_many_solids_panics() {
    Level::<1>::new(&[floor(), floor()]);
}

fn room(rng: &mut Lcg, n: usize, e: f32) -> Vec<Solid> {
    let mut solids = boxes(rng, n, e);
    for axis in 0..3 {
        for side in [-1.0, 1.0] {
            let mut center = Vec3::ZERO;
            center[axis] = side * (e + 1.0);
            let mut half = Vec3::splat(e + 2.0);
            half[axis] = 1.0;
            solids.push(Solid::new(center, half, 0, 0));
        }
    }
    solids
}

fn free<const N: usize>(rng: &mut Lcg, level: &Level<N>, e: f32) -> Capsule {
    loop {
        let shape = capsule(rng.vec(e - 1.0), 0.5, 0.3);
        if level.overlap(&shape, shut).is_none() {
            return shape;
        }
    }
}

fn soak(seed: u64, steps: usize) -> Vec<Slide> {
    let mut rng = Lcg(seed);
    let level = Level::<128>::new(&room(&mut rng, 80, 7.0));
    let mut shape = free(&mut rng, &level, 7.0);
    let mut vel = Vec3::ZERO;
    let mut out = Vec::new();
    for i in 0..steps {
        if i % 500 == 0 {
            shape = free(&mut rng, &level, 7.0);
        }
        if i % 30 == 0 {
            vel = rng.vec(20.0);
        }
        vel.y -= 9.81 * DT;
        let s = level.slide(&shape, vel, DT, shut);
        assert!(
            s.pos.is_finite() && s.vel.is_finite(),
            "step {i}: {shape:?}"
        );
        shape.pos = s.pos;
        vel = s.vel;
        if let Some(c) = level.overlap(&shape, shut) {
            assert!(c.depth <= 0.01, "step {i}: {c:?} at {}", shape.pos);
        }
        out.push(s);
    }
    out
}

fn bits(s: &Slide) -> [u32; 6] {
    let [a, b, c] = s.pos.to_array().map(f32::to_bits);
    let [d, e, f] = s.vel.to_array().map(f32::to_bits);
    [a, b, c, d, e, f]
}

#[test]
fn soak_never_ends_up_inside() {
    soak(3, 20_000);
}

#[test]
fn repeats_bit_for_bit() {
    let a = soak(4, 3000);
    let b = soak(4, 3000);
    assert!(a.iter().map(bits).eq(b.iter().map(bits)));
}

#[test]
#[ignore = "timing; run in release with --nocapture"]
fn timing() {
    let mut rng = Lcg(5);
    let level = Level::<512>::new(&room(&mut rng, 394, 15.0));
    let mut bodies: Vec<_> = (0..200)
        .map(|_| (free(&mut rng, &level, 15.0), Vec3::ZERO))
        .collect();
    let (ticks, mut touching) = (3000, 0);
    let clock = std::time::Instant::now();
    for tick in 0..ticks {
        for (shape, vel) in &mut bodies {
            if tick % 60 == 0 {
                *vel = rng.vec(8.0);
            }
            vel.y -= 9.81 * DT;
            let s = level.slide(std::hint::black_box(shape), *vel, DT, shut);
            shape.pos = s.pos;
            *vel = s.vel;
            touching += usize::from(s.len > 0);
        }
    }
    let slides = ticks * bodies.len();
    let ns = clock.elapsed().as_nanos() / slides as u128;
    let share = 100 * touching / slides;
    println!("{ns} ns per slide, 400 solids, {share}% touching something");
}

#[test]
fn a_field_answers_like_a_level() {
    let solids: Vec<Solid> = (0..40)
        .map(|i| {
            Solid::new(
                Vec3::new(i as f32 * 3.0, 0.0, (i % 7) as f32),
                Vec3::ONE,
                0,
                0,
            )
        })
        .collect();
    let level = Level::<64>::new(&solids);
    let field = solid::Field::new(solids);
    for i in 0..40 {
        let from = Vec3::new(i as f32 * 3.1, 9.0, 2.0);
        let ray = level.ray(from, Vec3::NEG_Y, 20.0, |_| false);
        assert_eq!(field.shapes().ray(from, Vec3::NEG_Y, 20.0, |_| false), ray);
    }
    assert!(
        solid::Field::default()
            .shapes()
            .ray(Vec3::ZERO, Vec3::X, 1.0, |_| false)
            .is_none()
    );
}

#[test]
fn moving_solids_count_like_the_others() {
    let mut rng = Lcg(77);
    let all = boxes(&mut rng, 40, 8.0);
    let whole = Level::<40>::new(&all);
    let part = Level::<40>::new(&all[..30]);
    let mixed = part.shapes().with(&all[30..]);
    for _ in 0..2000 {
        let (from, dir) = (rng.vec(12.0), rng.dir());
        assert_eq!(
            whole.ray(from, dir, 20.0, shut),
            mixed.ray(from, dir, 20.0, shut)
        );
        let body = capsule(from, 0.5, 0.3);
        assert_eq!(
            whole.sweep(&body, dir * 5.0, shut),
            mixed.sweep(&body, dir * 5.0, shut)
        );
        assert_eq!(whole.overlap(&body, shut), mixed.overlap(&body, shut));
        assert_eq!(
            whole.slide(&body, dir * 5.0, DT, shut),
            mixed.slide(&body, dir * 5.0, DT, shut)
        );
    }
}
