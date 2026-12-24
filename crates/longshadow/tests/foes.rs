//! Wardens in the yard: what they notice, how they fight, and what light does to them.
mod yard;

use longshadow::{
    button, flags,
    foes::{Foe, Foes, Kind, act, bells, bot, kinds::moves},
    hero::{Act, EMBERS},
    light::Hour,
};
use netplay::{Input, glam::Vec3};
use std::f32::consts::PI;
use yard::*;

const STILL: Input = Input {
    x: 0,
    y: 0,
    buttons: 0,
    yaw: 0,
    pitch: 0,
};

/// Tam in the open at (0, 100), a warden `away` metres to the north of her that looks at her.
fn meet(kind: Kind, away: f32) -> Walk {
    let mut walk = Walk::new(0.0, 100.0);
    let foe = Foe::new(kind, Vec3::new(0.0, Y, 100.0 - away), PI);
    walk.world.foes.put(foe);
    walk
}

fn foe(walk: &Walk) -> &Foe {
    &walk.world.foes.list[0]
}

/// Ticks until the warden does what is asked, with Tam standing still.
fn wait(walk: &mut Walk, most: u32, done: impl Fn(&Foe) -> bool) -> u32 {
    for i in 0..most {
        if done(foe(walk)) {
            return i;
        }
        walk.go(STILL, 1);
    }
    panic!("never: {:?}", foe(walk));
}

#[test]
fn sees_her_gives_a_sign_and_only_then_strikes() {
    let mut walk = meet(Kind::Mower, 14.0);
    let sure = wait(&mut walk, 200, |f| f.act == act::NOTICE);
    assert!(sure > 15, "at once: {sure}");
    wait(&mut walk, 500, |f| f.act >= act::MOVE);
    assert_eq!(walk.world.hero.embers, EMBERS);
    let sign = wait(&mut walk, 200, |f| f.moving().is_some_and(|m| m.1 == 1));
    assert!(sign >= 38, "{sign}");
    walk.go(STILL, 80);
    assert!(walk.world.hero.embers < EMBERS);
}

#[test]
fn does_not_see_behind_itself_but_hears_her_run() {
    let mut walk = meet(Kind::Mower, 8.0);
    walk.world.foes.list[0].yaw = 0.0;
    walk.go(STILL, 60);
    assert!(foe(&walk).alarm == 0.0);
    walk.go(held(stick(127, 0), button::SPRINT), 50);
    assert!(foe(&walk).alarm > 0.3);
}

#[test]
fn shade_holds_it_in_mid_swing() {
    let mut walk = meet(Kind::Mower, 3.0);
    wait(&mut walk, 400, |f| f.act == act::MOVE && f.since > 20);
    // The night: nothing is lit any more.
    walk.world.light = longshadow::light::Light {
        from: Hour::Midnight,
        to: Hour::Midnight,
        left: 0,
    };
    walk.go(STILL, 8);
    let was = *foe(&walk);
    assert!(was.held);
    let embers = walk.world.hero.embers;
    walk.go(STILL, 300);
    assert_eq!(*foe(&walk), was);
    assert_eq!(walk.world.hero.embers, embers);
    // Taken apart as a statue it falls only once light finds it.
    let mut foes = walk.world.foes;
    foes.list[0].health = 0.1;
    walk.world.foes = foes;
    walk.world.hero.pos = was.pos + Vec3::Z * 1.7;
    walk.world.hero.yaw = 0.0;
    walk.go(held(STILL, button::STRIKE), 1);
    walk.go(STILL, 40);
    assert_eq!((foe(&walk).act, foe(&walk).since), (act::BROKEN, 0));
}

#[test]
fn a_planted_parasol_holds_a_warden() {
    let mut walk = meet(Kind::Lampbearer, 2.2);
    walk.world.foes.list[0].kind = Kind::Mower;
    walk.go(held(STILL, button::PARASOL), 1);
    walk.go(STILL, 40);
    assert!(
        foe(&walk).held,
        "{:?} {:?}",
        foe(&walk),
        walk.world.hero.tools.parasol
    );
}

#[test]
fn shade_does_nothing_to_a_lampbearer_until_its_lamp_breaks() {
    let mut walk = meet(Kind::Lampbearer, 12.0);
    walk.world.light.to = Hour::Midnight;
    walk.world.light.from = Hour::Midnight;
    walk.go(STILL, 30);
    assert!(!foe(&walk).held);
    walk.world.foes.list[0].extra = 0.0;
    walk.go(STILL, 10);
    assert!(foe(&walk).held);
}

#[test]
fn a_ball_hangs_in_the_shade() {
    let mut walk = meet(Kind::CrowScarer, 25.0);
    while walk.world.foes.bolts[0].left == 0 {
        walk.go(STILL, 1);
        assert!(walk.tick < 600, "never threw");
    }
    walk.go(STILL, 10);
    walk.world.light.to = Hour::Midnight;
    walk.world.light.from = Hour::Midnight;
    walk.go(STILL, 5);
    let at = walk.world.foes.bolts[0].pos;
    walk.go(STILL, 60);
    assert_eq!(walk.world.foes.bolts[0].pos, at);
    walk.world.light.to = Hour::Held;
    walk.world.light.from = Hour::Held;
    walk.go(STILL, 120);
    assert_eq!(walk.world.hero.embers, EMBERS - 1);
}

#[test]
fn a_roller_topples_on_a_wall() {
    // The house of the yard stands at x 120, z -3, in the Quarter: dark until the hour has struck.
    let mut walk = Walk::new(120.0, 14.0);
    walk.world.flags.set(flags::HOUR_STRUCK, true);
    let from = Vec3::new(120.0, Y, 16.0);
    walk.world.foes.put(Foe::new(Kind::Roller, from, 0.0));
    walk.world.foes.list[0].act = act::MOVE + moves::CHARGE;
    walk.world.hero.pos.z = -14.0;
    walk.world.foes.list[0].yaw = 0.0;
    // It cannot turn after her in time.
    walk.world.foes.list[0].since = 45;
    let mut rams = false;
    for _ in 0..200 {
        walk.go(STILL, 1);
        rams |= walk.world.foes.rams(Vec3::new(120.0, Y + 1.0, 5.0), 0.5);
        if foe(&walk).act == act::OPEN {
            assert!(rams);
            return;
        }
    }
    panic!("{:?}", foe(&walk));
}

/// Fights until one of them is down. Seconds and embers left, or None when Tam lost or it took too long.
fn duel(walk: &mut Walk, skill: f32, most: u32) -> Option<(f32, u8)> {
    for i in 0..most {
        if foe(walk).broken() {
            return Some((i as f32 / 60.0, walk.world.hero.embers));
        }
        if walk.world.hero.act == Act::Down {
            return None;
        }
        let input = bot::fight(&walk.world, &YARD, 0, skill, walk.tick);
        walk.go(input, 1);
    }
    None
}

/// The middle over 16 fights: seconds, embers.
fn fights(mut start: impl FnMut() -> Walk, skill: f32, most: u32) -> (usize, f32, f32) {
    let done: Vec<_> = (0..16)
        .filter_map(|i| {
            let mut walk = start();
            walk.tick = i * 977;
            duel(&mut walk, skill, most)
        })
        .collect();
    let n = done.len().max(1) as f32;
    let time = done.iter().map(|d| d.0).sum::<f32>() / n;
    (
        done.len(),
        time,
        done.iter().map(|d| f32::from(d.1)).sum::<f32>() / n,
    )
}

#[test]
fn normal_play_wins_against_each_kind_with_half_its_embers() {
    let kinds = [
        Kind::Mower,
        Kind::Picker,
        Kind::Roller,
        Kind::CrowScarer,
        Kind::Lampbearer,
    ];
    let mut bad = Vec::new();
    for kind in kinds {
        for skill in [0.0, 0.7, 1.0] {
            let (won, time, embers) = fights(|| meet(kind, 14.0), skill, 60 * 120);
            println!("{kind:?} skill {skill}: {won}/16 won, {time:.0} s, {embers:.1} embers");
            if skill == 0.7 && (won < 15 || embers < 2.5 || time > 60.0) {
                bad.push(kind);
            }
        }
    }
    assert!(bad.is_empty(), "{bad:?}");
}

fn arena(bell: usize) -> Walk {
    let mut walk = Walk::new(ARENA.x, ARENA.z + 12.0);
    for hour in 0..6 {
        walk.world
            .flags
            .set(flags::BELL_WARDENS + hour, usize::from(hour) != bell);
    }
    walk.world.foes = Foes::default();
    walk.go(STILL, 16);
    // They wake in the order of their hours.
    walk.world.foes.list.swap(0, bell);
    walk
}

#[test]
fn each_bell_warden_falls_to_its_own_trick() {
    let mut bad = Vec::new();
    for bell in 0..6 {
        for skill in [0.0, 0.7, 1.0] {
            let (won, time, embers) = fights(|| arena(bell), skill, 60 * 200);
            println!(
                "{:?} skill {skill}: {won}/16 won, {time:.0} s, {embers:.1} embers",
                Hour::from_u8(bell as u8)
            );
            if skill == 1.0 && won < 14 {
                bad.push(bell);
            }
        }
    }
    assert!(bad.is_empty(), "{bad:?}");
}

#[test]
fn a_bell_warden_is_whole_again_when_she_leaves_and_sets_its_flag_when_broken() {
    let mut walk = arena(3);
    walk.go(STILL, 150);
    assert_ne!(foe(&walk).act, act::SLEEP);
    walk.world.foes.list[0].health = 0.5;
    walk.world.hero.pos.z += 40.0;
    walk.go(STILL, 900);
    assert_eq!((foe(&walk).act, foe(&walk).health), (act::SLEEP, 1.0));
    walk.world.hero.pos.z -= 40.0;
    walk.go(STILL, 120);
    walk.world.foes.list[0].act = act::BROKEN;
    walk.world.foes.list[0].since = 0;
    walk.world.foes.list[0].held = true;
    walk.go(STILL, 2);
    assert!(walk.world.flags.get(flags::BELL_WARDENS + 3));
    assert!(!bells::open(foe(&walk)));
}

#[test]
fn a_bell_warden_comes_after_her_when_no_move_reaches_so_far() {
    for bell in [1, 2, 5] {
        let mut walk = arena(bell);
        walk.world.hero.pos.z = ARENA.z + 13.5;
        walk.go(STILL, 260);
        let gone = foe(&walk).pos.distance(ARENA);
        assert!(gone > 1.5, "{bell}: {gone}");
    }
}

#[test]
fn a_bell_warden_broken_in_the_light_counts_at_once() {
    for bell in 0..6 {
        let mut walk = arena(bell);
        walk.go(STILL, 150);
        let foe = &mut walk.world.foes.list[0];
        (foe.act, foe.since, foe.held, foe.health) = (act::OPEN, 0, false, 0.01);
        walk.world.hero.pos = foe.pos + Vec3::Z * (foe.spec().radius + 0.8);
        walk.world.hero.yaw = 0.0;
        for _ in 0..40 {
            walk.go(held(STILL, button::STRIKE), 1);
            walk.go(STILL, 1);
        }
        let flags = &walk.world.flags;
        assert!(flags.get(flags::BELL_WARDENS + bell as u16), "{bell}");
    }
}

#[test]
#[ignore = "prints a fight: KIND=2 SKILL=1"]
fn trace() {
    let n = |k: &str, or: f32| std::env::var(k).map_or(or, |v| v.parse().unwrap());
    let kinds = [
        Kind::Mower,
        Kind::Mower,
        Kind::Picker,
        Kind::Roller,
        Kind::CrowScarer,
        Kind::Lampbearer,
    ];
    let mut walk = if let Ok(b) = std::env::var("BELL") {
        arena(b.parse().unwrap())
    } else {
        meet(kinds[n("KIND", 1.0) as usize], 14.0)
    };
    for i in 0..n("TICKS", 1800.0) as u32 {
        let input = bot::fight(&walk.world, &YARD, 0, n("SKILL", 1.0), walk.tick);
        walk.go(input, 1);
        let (h, f) = (&walk.world.hero, foe(&walk));
        if i % 12 == 0 {
            println!(
                "{i} foe {} {} d {:.1} hp {:.2} held {} open {} | {:?} e{} b{:.1} in {:?} btn {} y{} x{}",
                f.act,
                f.since,
                f.pos.distance(h.pos),
                f.health,
                f.held,
                bells::open(f),
                h.act,
                h.embers,
                h.breath,
                h.tools.parasol.is_some(),
                input.buttons,
                input.y,
                input.x
            );
        }
    }
}
