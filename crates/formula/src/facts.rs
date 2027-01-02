//! Whole laps against published numbers. Run this module's tests with `--nocapture` to see ours. Sources: read as
//! summaries of a web search, not on the pages themselves; "from memory" means that.

use super::*;

/// The best lap alone on a circuit at the highest level; `change` sets the car before every tick.
fn lap(track: u32, change: impl Fn(&mut Racer)) -> f32 {
    let tracks = World::level();
    let mut w = World::new(3, track);
    w.command(
        &tracks,
        Command::Race {
            laps: 4,
            place: 0,
            rivals: 0,
            level: 1.0,
        },
    );
    w.command(&tracks, Command::Autopilot(true));
    while w.racers[0].progress.lap < 4 && w.time < 900.0 {
        change(&mut w.racers[0]);
        w.step(
            &tracks,
            &Turn::new(w.tick + 1, &[Input::default(); MAX_SEATS]),
        );
    }
    // The first lap begins standing on cold tyres.
    w.racers[0].clock.best
}

#[test]
fn ten_kilos_of_fuel_cost_some_tenths_of_a_second() {
    let with = |kg: f32| {
        lap(0, |r| {
            (r.car.more.fuel, r.worn, r.flat) = (kg, [0.0; 4], [0.0; 4]);
        })
    };
    let (light, heavy) = (with(5.0), with(65.0));
    let each = (heavy - light) / 6.0;
    println!("{light:.2} s with 5 kg, {heavy:.2} with 65: {each:.2} s for every 10 kg");
    // The rule of thumb for a lap of middle length is 0.3; this one is short.
    assert!((0.15..0.40).contains(&each), "{each}");
}

#[test]
fn a_worn_set_is_slower_and_at_its_end_much_slower() {
    let with = |worn: f32| lap(0, |r| (r.worn, r.flat) = ([worn; 4], [0.0; 4]));
    let [new, half, done] = [0.0, 0.5, 1.0].map(with);
    println!("{new:.2} s on a new set, {half:.2} half worn, {done:.2} done");
    // "0.05 to 0.1 s a lap, two seconds and more when it falls off the cliff" (from memory).
    assert!((0.3..2.0).contains(&(half - new)) && (2.0..8.0).contains(&(done - new)));
}

#[test]
fn a_cold_set_needs_about_a_lap() {
    let tracks = World::level();
    let mut w = World::new(3, 0);
    w.command(&tracks, Command::Trial);
    w.command(&tracks, Command::Autopilot(true));
    let r = &mut w.racers[0];
    (r.skin, r.heat) = ([pit::BLANKET; 4], [pit::BLANKET; 4]);
    let ideal = r.compound.ideal();
    let mut warm = 0.0;
    while warm == 0.0 && w.time < 300.0 {
        w.step(
            &tracks,
            &Turn::new(w.tick + 1, &[Input::default(); MAX_SEATS]),
        );
        let r = &w.racers[0];
        let mean = (0..4).map(|k| 0.125 * (r.skin[k] + r.heat[k])).sum::<f32>();
        if mean > ideal - 15.0 {
            warm = w.time;
        }
    }
    println!("from 70 degrees to its window in {warm:.0} s");
    // One or two laps to warm a set are usual (from memory).
    assert!((30.0..150.0).contains(&warm), "{warm}");
}

/// The fastest lap of a weekend on these circuits, s, and its year: 2026 where found, else earlier and from memory. The
/// cars of 2026 were 1.5 to 4 s slower than those of 2025.
const POLES: [(f32, u32); track::FACTS.len()] = [
    (66.113, 2026),
    (84.892, 2025),
    (81.786, 2026),
    (86.983, 2025),
    (104.840, 2026),
    (69.511, 2025),
    (70.899, 2025),
    (68.662, 2025),
    (89.841, 2025),
    (92.510, 2025),
    (69.954, 2025),
    (92.312, 2024),
    (75.586, 2025),
    (78.518, 2026),
    (90.076, 2017),
];

#[test]
fn the_best_computer_laps_within_some_per_cent_of_real_poles() {
    for (i, (pole, year)) in POLES.into_iter().enumerate() {
        let ours = lap(i as u32, |r| {
            (r.car.more.fuel, r.worn, r.flat) = (5.0, [0.0; 4], [0.0; 4]);
        });
        let off = ours / pole - 1.0;
        println!(
            "{i:2}: {ours:7.2} s, {pole:7.2} in {year}: {:+.1} %",
            100.0 * off
        );
        // The circuits are drawn after open maps, kerbs and widths partly guessed.
        assert!(off.abs() < 0.12, "{i}: {ours} {pole}");
    }
}
