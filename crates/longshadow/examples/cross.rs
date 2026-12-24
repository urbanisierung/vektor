//! Sends the plain bot straight from place to place: `... --example cross [from] [to]`. Says how long it takes and what it
//! does on the way. The quickest way to feel out a change to the land or to Tam.

use longshadow::{Command, World, flags, hero::bot::head_for, map::PLACES};
use netplay::{Game, Input, MAX_SEATS, Turn};
use std::collections::BTreeMap;

fn cross(valley: &<World as Game>::Level, from: usize, to: usize) -> bool {
    let mut world = World::new(1, from as u32);
    world.join(valley, 0);
    for tool in 0..3 {
        world.command(valley, Command::SetFlag(flags::TOOLS + tool));
    }
    let (goal, mut ticks) = (PLACES[to], 0);
    let mut acts = BTreeMap::new();
    let (mut lost, mut jolts, mut under) = (0, 0, 0);
    let start = std::time::Instant::now();
    let far = |w: &World| (w.hero.pos.x - goal.x).hypot(w.hero.pos.z - goal.z);
    while ticks < 60 * 900 && far(&world) > goal.flat * 0.5 {
        ticks += 1;
        let was = world.hero;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = head_for(&was, valley, goal.x, goal.z, ticks);
        world.step(valley, &Turn::new(ticks, &inputs));
        let hero = &world.hero;
        *acts.entry(format!("{:?}", hero.act)).or_insert(0) += 1;
        lost += u32::from(was.embers.saturating_sub(hero.embers));
        // More than speed explains.
        let moved = hero.shown().distance(was.shown());
        if moved > 0.1 + was.vel.length().max(hero.vel.length()) / 50.0 {
            jolts += 1;
            if std::env::var("JOLTS").is_ok() {
                println!(
                    "{ticks}: {moved:.2} m, {:?} to {:?} at {}",
                    was.act, hero.act, hero.pos
                );
            }
        }
        if ticks % 30 == 0 && std::env::var("TRACE").is_ok() {
            println!(
                "{ticks} {:?} {:.1} vel {:.1} n {:.2} breath {:.1}{}",
                hero.act,
                hero.pos,
                hero.vel,
                hero.normal,
                hero.breath,
                if hero.rests { " rests" } else { "" }
            );
        }
        under += u32::from(hero.pos.y < valley.land.height(hero.pos.x, hero.pos.z) - 0.6);
    }
    let there = far(&world) <= goal.flat * 0.5;
    acts.values_mut().for_each(|t| *t /= 60);
    println!(
        "{} to {}: {} in {} s, {lost} embers, {jolts} jolts, {under} under ground, {:.1} us a tick, seconds {acts:?}{}",
        PLACES[from].name,
        goal.name,
        if there { "there" } else { "NOT there" },
        ticks / 60,
        start.elapsed().as_secs_f64() * 1e6 / f64::from(ticks),
        if there {
            String::new()
        } else {
            format!(" at {}", world.hero.pos)
        },
    );
    there
}

fn main() {
    let mut args = std::env::args().skip(1).filter_map(|a| a.parse().ok());
    let valley = World::level();
    if let (Some(from), Some(to)) = (args.next(), args.next()) {
        cross(&valley, from, to);
        return;
    }
    let good = (0..8)
        .flat_map(|a| (0..8).map(move |b| (a, b)))
        .filter(|(a, b)| a != b);
    let ways: Vec<_> = good.collect();
    let there = ways.iter().filter(|(a, b)| cross(&valley, *a, *b)).count();
    println!("{there} of {}", ways.len());
}
