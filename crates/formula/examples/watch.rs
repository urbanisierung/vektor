//! What one car of a race feels: `cargo run --release -p formula --example watch -- [track] [laps] [level] [weather] [every s] [cars]`.

use formula::World;
use formula::command::Command;
use formula::sky::Plan;
use netplay::{Game, Input, MAX_SEATS, Turn};

fn main() {
    let args: Vec<f32> = std::env::args()
        .skip(1)
        .map(|a| a.parse().expect("a number"))
        .collect();
    let arg = |i: usize, usual: f32| args.get(i).copied().unwrap_or(usual);
    let tracks = World::level();
    let mut w = World::new(3, arg(0, 0.0) as u32);
    let plan = [Plan::Dry, Plan::Shower, Plan::Rain, Plan::Drying][arg(3, 0.0) as usize];
    w.command(&tracks, Command::Sky(plan));
    let rivals = arg(5, 1.0) as u8 - 1;
    let level = arg(2, 0.7);
    w.command(
        &tracks,
        Command::Race {
            laps: arg(1, 5.0) as u8,
            place: rivals / 2,
            rivals,
            level,
        },
    );
    w.command(&tracks, Command::Autopilot(true));
    let every = (arg(4, 10.0) * 60.0) as u32;
    let (mut lap, mut low, mut high) = (0, [999.0_f32; 3], [0.0_f32; 3]);
    while !w.racers[0].done && !w.racers[0].out && w.tick < 60 * 60 * 120 {
        w.step(
            &tracks,
            &Turn::new(w.tick + 1, &[Input::default(); MAX_SEATS]),
        );
        let r = &w.racers[0];
        let now = [r.skin[2], r.discs[0], r.discs[1]];
        for k in 0..3 {
            (low[k], high[k]) = (low[k].min(now[k]), high[k].max(now[k]));
        }
        let crossed = r.progress.lap != lap;
        if crossed || every > 0 && w.tick.is_multiple_of(every) {
            if crossed {
                print!(
                    "lap {lap} {:.2} s, skin {:.0}..{:.0}, discs {:.0}..{:.0} {:.0}..{:.0} ",
                    r.clock.last, low[0], high[0], low[1], high[1], low[2], high[2]
                );
                (lap, low, high) = (r.progress.lap, [999.0; 3], [0.0; 3]);
            }
            println!(
                "{:5.0} s {:3.0} km/h skin {:.0?} core {:.0?} worn {:.2?} flat {:.1?} grip {:.3?} discs {:.0?} fuel {:.1} bar {:.2?} store {:.1} floor {:.2} {:?}",
                w.time,
                r.car.speed() * 3.6,
                r.skin,
                r.heat,
                r.worn,
                r.flat,
                r.car.wheels.map(|w| w.grip),
                r.discs,
                r.fuel,
                r.air,
                r.car.store / 1e6,
                r.under,
                r.compound
            );
        }
    }
}
