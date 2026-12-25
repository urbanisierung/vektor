//! Plays a scenario by commands and prints the story: `cargo run --release -p wayleave --example play <number> [idle|careless|average|
//! clever]`. Without a mayor all four play, without a number all ten are played.
#[allow(dead_code)]
mod mayor;
use mayor::{Mayor, Skill};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let all = [Skill::Idle, Skill::Careless, Skill::Average, Skill::Clever];
    let one = args.get(1).and_then(|name| {
        all.into_iter()
            .find(|s| format!("{s:?}").to_lowercase() == *name)
    });
    let numbers = match args.first().and_then(|a| a.parse().ok()) {
        Some(n) => n..=n,
        None => 1..=10_u8,
    };
    // Each game on a thread of its own.
    let games: Vec<_> = numbers
        .flat_map(|n| all.map(|s| (n, s)))
        .filter(|(_, s)| one.is_none_or(|o| o == *s))
        .collect();
    let next = std::sync::atomic::AtomicUsize::new(0);
    let mut lines: Vec<(u8, Skill, String)> = std::thread::scope(|scope| {
        let work = || {
            let mut out = Vec::new();
            loop {
                let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                let Some(&(n, skill)) = games.get(i) else {
                    return out;
                };
                let mut mayor = Mayor::new(n, skill);
                mayor.talk = one.is_some() && games.len() == 1;
                mayor.play();
                if mayor.talk {
                    println!("{}", mayor.moods());
                }
                out.push((n, skill, mayor.report()));
            }
        };
        let threads: Vec<_> = (0..4).map(|_| scope.spawn(work)).collect();
        threads
            .into_iter()
            .flat_map(|t| t.join().unwrap())
            .collect()
    });
    lines.sort_by_key(|l| (l.0, l.1));
    for (n, _, line) in lines {
        println!("{n:2} {line}");
    }
}
