//! Rounds of bots against bots, and who wins them.
//!
//! `cargo run --release -p heist --example bots [skill] [players] [rounds] [guard skill]`

use heist::{Heist, Phase, Role, SEATS, rules::COUNTDOWN_TICKS};
use netplay::{Game, Input, MAX_SEATS, TICK_HZ, Turn};
use std::time::Instant;

fn main() {
    let mut args = std::env::args()
        .skip(1)
        .map(|a| a.parse::<u32>().expect("a number"));
    let skill = args.next().unwrap_or(1);
    let players = (args.next().unwrap_or(5) as usize).clamp(2, SEATS);
    let rounds = args.next().unwrap_or(100).max(1);
    let guard_skill = args.next().unwrap_or(skill);

    let level = Heist::level();
    let (mut wins, mut ticks, mut terminals, mut escaped, mut shot, mut stuck) = (0, 0, 0, 0, 0, 0);
    let (mut drones, mut time, mut steps) = (0, 0.0, 0_u64);
    for round in 0..rounds {
        let mut game = Heist::new(round.wrapping_mul(0x9e37_79b9) ^ 0x1234, 0);
        (0..players).for_each(|seat| game.join(&level, seat));
        let mut bots = <Heist as Game>::Bots::default();
        let mut tick = 0;
        let mut stuck_seats = 0;
        while game.phase != Phase::Results {
            let mut inputs = [Input::default(); MAX_SEATS];
            let start = Instant::now();
            for (seat, input) in inputs.iter_mut().enumerate().take(SEATS) {
                let skill = match game.roles[seat] {
                    Role::Security => guard_skill,
                    _ => skill,
                };
                *input = game.drive(&level, &mut bots, seat, skill);
            }
            tick += 1;
            game.step(&level, &Turn::new(tick, &inputs));
            time += start.elapsed().as_secs_f64();
            steps += 1;
            stuck_seats |= bots.stuck();
        }
        let flyers = game.roles.iter().filter(|r| **r == Role::Drone).count();
        drones += flyers;
        wins += u32::from(game.winner == Role::Drone);
        ticks += tick.saturating_sub(COUNTDOWN_TICKS + 1);
        terminals += game.world.decrypted();
        escaped += game.escaped.count_ones();
        shot += (0..SEATS)
            .filter(|s| game.roles[*s] == Role::Drone && game.drones[*s].health == 0)
            .count();
        stuck += u32::from(stuck_seats != 0);
    }
    let per = f64::from(rounds);
    println!(
        "skill {skill} vs {guard_skill}, {players} players, {rounds} rounds\n\
         drones win      {:.0} %\n\
         round length    {:.0} s\n\
         terminals       {:.2}\n\
         drones escaped  {:.2} of {:.0}\n\
         drones shot     {:.2}\n\
         rounds stuck    {stuck}\n\
         step            {:.1} us",
        f64::from(wins) / per * 100.0,
        f64::from(ticks) / per / f64::from(TICK_HZ),
        f64::from(terminals) / per,
        f64::from(escaped) / per,
        drones as f64 / per,
        shot as f64 / per,
        time / steps as f64 * 1e6,
    );
}
