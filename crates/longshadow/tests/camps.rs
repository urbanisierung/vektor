//! Wardens in the real valley.
use longshadow::{
    Valley, World,
    foes::{Kind, act, camps},
    hero::Hero,
    map,
};
use netplay::{
    Game, Input, MAX_SEATS, Turn,
    glam::{Vec2, Vec3},
};
use std::{sync::LazyLock, time::Instant};

static VALLEY: LazyLock<Box<Valley>> = LazyLock::new(World::level);

fn go(world: &mut World, ticks: u32) {
    let inputs = [Input::default(); MAX_SEATS];
    (1..=ticks).for_each(|t| world.step(&VALLEY, &Turn::new(t, &inputs)));
}

#[test]
fn camps_stand_on_good_ground_away_from_home() {
    let home = Vec2::new(map::PLACES[0].x, map::PLACES[0].z);
    let mut bad = Vec::new();
    for camp in &VALLEY.camps {
        if !camps::stands(&VALLEY.land, camp.x, camp.z) {
            bad.push((camp.x, camp.z));
        }
        assert!(home.distance(Vec2::new(camp.x, camp.z)) > 130.0);
        assert!(camp.kinds.len() <= 8);
    }
    assert!(VALLEY.camps.len() <= camps::MOST);
    assert!(bad.is_empty(), "too steep or wet: {bad:?}");
}

/// Tam waits out of sight; whoever stands in the light goes round.
#[test]
fn wardens_go_their_rounds() {
    let (mut bad, mut slowest) = (Vec::new(), 0.0f32);
    let (mut awake, mut most) = (0, 0);
    for camp in &VALLEY.camps {
        let mut world = World::new(1, 0);
        world.join(&VALLEY, 0);
        // On the side where she can stand.
        let (x, z) = (0..12)
            .map(|i| f32::from(i as u8) * 0.52)
            .map(|a| (camp.x + a.sin() * 95.0, camp.z + a.cos() * 95.0))
            .find(|(x, z)| camps::stands(&VALLEY.land, *x, *z))
            .expect("nowhere to stand");
        world.hero = Hero::at(&VALLEY.land, x, z);
        let clock = Instant::now();
        go(&mut world, 60 * 60);
        slowest = slowest.max(clock.elapsed().as_secs_f32() / 3600.0);
        let here = |p: longshadow::foes::Foe| {
            (p.pos.x - camp.x).hypot(p.pos.z - camp.z) < camp.round + 30.0
        };
        let mine: Vec<_> = world
            .foes
            .list
            .into_iter()
            .filter(|f| f.kind != Kind::None && here(*f))
            .collect();
        most = most.max(
            world
                .foes
                .list
                .iter()
                .filter(|f| f.kind != Kind::None)
                .count(),
        );
        assert!(mine.len() >= camp.kinds.len(), "{camp:?} {mine:?}");
        for foe in mine {
            awake += usize::from(!foe.held);
            if !foe.held && foe.spec().walk > 0.0 && foe.walked < 12.0 && foe.act < act::NOTICE {
                bad.push((foe.kind, foe.pos, foe.walked));
            }
        }
    }
    println!(
        "{awake} in the light, at most {most} at once, {:.1} us a tick",
        slowest * 1e6
    );
    assert!(bad.is_empty(), "stuck: {bad:#?}");
}

#[test]
fn a_bell_warden_fights_alone() {
    // Metres between the ground of the one and the round of the others.
    const APART: f32 = 20.0;
    let mut close = Vec::new();
    for arena in VALLEY.arenas.iter().flatten() {
        for camp in &VALLEY.camps {
            let far = arena
                .at
                .with_y(0.0)
                .distance(Vec3::new(camp.x, 0.0, camp.z));
            let apart = far - camp.round - arena.radius;
            if apart < APART {
                close.push((camp.x, camp.z, arena.at, apart));
            }
        }
    }
    assert!(close.is_empty(), "too close: {close:#?}");
}
