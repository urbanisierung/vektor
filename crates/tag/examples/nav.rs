//! Finds the links between the places in nav.rs by running them, and writes nav_links.rs.

use netplay::{Input, glam::Vec3};
use tag::{
    level::courtyard,
    movement::{Move, Runner},
    nav::{Link, N, PLACES, by, link, try_link},
};

fn main() {
    let level = courtyard();
    for (i, place) in PLACES.iter().enumerate() {
        let mut r = Runner::at(*place + Vec3::Y * 0.02);
        (0..5).for_each(|_| r.step(&level, Input::default(), false));
        let ok = r.state == Move::Ground && r.pos.distance(*place) < 0.1;
        assert!(ok, "place {i} {place} is not on a floor: {}", r.pos);
    }
    let mut found: Vec<Link> = Vec::new();
    for (a, from) in PLACES.iter().enumerate() {
        for (b, to) in PLACES.iter().enumerate() {
            if a == b || from.distance(*to) > 17.0 {
                continue;
            }
            let ways = [by::RUN, by::JUMP, by::KICK].into_iter();
            let best = ways
                .filter_map(|how| {
                    try_link(&level, a, b, how)
                        .map(|(t, wet, wall)| link(a as u8, b as u8, how, t, wet, wall))
                })
                .min_by_key(|l| (l.wet, l.ticks, l.by));
            found.extend(best);
        }
    }
    // Leave out what goes as fast over a place between.
    let at = |a: u8, b: u8| found.iter().find(move |l| l.from == a && l.to == b);
    let kept: Vec<Link> = found
        .iter()
        .filter(|l| {
            !(0..N as u8).any(|k| match (at(l.from, k), at(k, l.to)) {
                (Some(x), Some(y)) => {
                    let sum = u32::from(x.ticks) + u32::from(y.ticks);
                    !l.wall && (l.wet || !(x.wet || y.wet)) && sum <= u32::from(l.ticks) + 3
                }
                _ => false,
            })
        })
        .copied()
        .collect();
    let mut out = format!(
        "//! Written by examples/nav.rs.\nuse crate::nav::{{Link, link}};\n\n#[rustfmt::skip]\npub const LINKS: [Link; {}] = [\n",
        kept.len()
    );
    for l in &kept {
        out += &format!(
            "    link({}, {}, {}, {}, {}, {}),\n",
            l.from, l.to, l.by, l.ticks, l.wet, l.wall
        );
    }
    out += "];\n";
    std::fs::write(
        concat!(env!("CARGO_MANIFEST_DIR"), "/src/nav_links.rs"),
        out,
    )
    .unwrap();
    println!("{} links of {}", kept.len(), found.len());
    for (i, place) in PLACES.iter().enumerate() {
        let n = |dry: bool, out: bool| {
            let l = kept.iter().filter(|l| !(dry && l.wet));
            l.filter(|l| usize::from(if out { l.from } else { l.to }) == i)
                .count()
        };
        println!(
            "{i:3} {place} out {} in {}, dry {} {}",
            n(false, true),
            n(false, false),
            n(true, true),
            n(true, false)
        );
    }
}
