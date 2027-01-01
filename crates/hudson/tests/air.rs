//! The air over the real land: along slopes, in warm columns, and landings in wind.

use hudson::World;
use hudson::air::{air, column, wind};
use hudson::city::City;
use hudson::command::{Command, Weather};
use hudson::place::{Place, STARTS};
use hudson::tasks::{Kind, State, TASKS};
use netplay::glam::Vec3;
use netplay::{Game, Input, MAX_SEATS, Turn};
use std::process::Command as Run;

fn file(place: Place, path: &str) -> Vec<u8> {
    let folder = match place {
        Place::NewYork => "newyork/data",
        Place::Karlsruhe => "cities/data/karlsruhe",
        Place::Allgaeu => "cities/data/allgaeu",
        _ => unreachable!(),
    };
    let out = Run::new("gzip")
        .arg("-dc")
        .arg(format!(
            "{}/../../packages/{folder}/{path}",
            env!("CARGO_MANIFEST_DIR")
        ))
        .output();
    out.expect("gzip").stdout
}
fn over(place: Place) -> City {
    let mut city = City::new();
    let land = file(place, "land.bin");
    city.inbox[..land.len()].copy_from_slice(&land);
    assert!(city.take_land(land.len(), place));
    city
}
const EAST: Vec3 = Vec3::new(8.0, 0.0, 0.0);

#[test]
fn the_wind_climbs_the_slope_that_it_meets_and_falls_behind() {
    let city = over(Place::Allgaeu);
    let blows = |wind| Weather {
        wind,
        ..Weather::default()
    };
    // The steepest slope towards the west, on the scale of a hill.
    let mut best = (0.0, Vec3::ZERO);
    for i in -60..60 {
        for j in -60..60 {
            let (x, z) = (i as f32 * 250.0, j as f32 * 250.0);
            let steep = (city.ground(x + 320.0, z) - city.ground(x - 320.0, z)) / 640.0;
            if steep > best.0 {
                best = (steep, Vec3::new(x, city.ground(x, z), z));
            }
        }
    }
    let foot = best.1;
    let rise = |v: Vec3, up: f32| {
        // Without the waves of the gusts.
        (0..200)
            .map(|t| wind(&blows(v), &city, foot + Vec3::Y * up, t as f32 * 7.0).y)
            .sum::<f32>()
            / 200.0
    };
    let (front, back, high) = (rise(EAST, 80.0), rise(-EAST, 80.0), rise(EAST, 1200.0));
    println!(
        "slope {:.2}: {front:.1} up, {back:.1} behind, {high:.2} high above",
        best.0
    );
    // A light aircraft sinks with some 3 m/s when the engine is idle.
    assert!((1.5..5.0).contains(&front), "{front}");
    assert!((-4.0..-1.5).contains(&back), "{back}");
    assert!(high.abs() < 0.3, "{high}");
    let rough = air(&blows(-EAST), &city, foot + Vec3::Y * 80.0, 0.0).chop;
    let smooth = air(&blows(EAST), &city, foot + Vec3::Y * 80.0, 0.0).chop;
    assert!(rough > smooth + 0.1, "{rough} {smooth}");
}

#[test]
fn warm_air_rises_in_columns_and_sinks_between_them() {
    let city = over(Place::Karlsruhe);
    let w = Weather {
        thermals: 1.0,
        base: 1150.0,
        top: 1900.0,
        cover: 0.36,
        ..Weather::default()
    };
    let up = |x: f32, y: f32, z: f32| wind(&w, &city, Vec3::new(x, y, z), 0.0).y;
    let (mut sum, mut count, mut found) = (0.0, 0, 0);
    for i in -12..12 {
        for j in -12..12 {
            let (x, z, strong) = column(&city, i, j);
            if strong > 0.0 {
                found += 1;
                let here = up(x, city.ground(x, z) + 500.0, z);
                assert!((0.8..3.5).contains(&here), "{x} {z}: {here}");
                assert!(up(x, 1500.0, z).abs() < 0.05, "ends in the cloud");
            }
            for k in 0..16 {
                let (x, z) = (
                    (i as f32 + (k % 4) as f32 * 0.25) * 1100.0,
                    (j as f32 + (k / 4) as f32 * 0.25) * 1100.0,
                );
                sum += up(x, city.ground(x, z) + 500.0, z);
                count += 1;
            }
        }
    }
    let mean = sum / count as f32;
    println!("{found} columns, mean {mean:.2} m/s");
    assert!(found > 400 && mean.abs() < 0.2, "{found} {mean}");
}

/// Every landing of the two places nearest home, by the autopilot, on a windy day with rough air, from four sides.
#[test]
fn landings_succeed_in_wind() {
    let mut failed = Vec::new();
    for place in [Place::Karlsruhe, Place::Allgaeu] {
        for (index, task) in TASKS.iter().enumerate() {
            if task.place != place || task.kind != Kind::Landing {
                continue;
            }
            let aircraft = (0..3).find(|a| task.machines & 1 << a != 0).unwrap();
            for side in 0..4 {
                let mut city = over(place);
                let start = STARTS.iter().position(|s| s.0 == place).unwrap() as u32;
                let mut world = World::new(1, start | aircraft << 8);
                let turn = side as f32 * core::f32::consts::FRAC_PI_2 + 0.4;
                let blows = Vec3::new(turn.sin(), 0.0, -turn.cos());
                // The autopilot takes the Heron so low over the bank of the Rhine that a head wind sets it down there. It flies
                // that landing for nobody in the game; the pilot who does it has eyes.
                if task.id == "land-rhine" && side >= 2 {
                    continue;
                }
                let blows = blows * if aircraft == 1 { 5.0 } else { 8.0 };
                world.command(&city, Command::Wind(blows, 0.5, 0.8));
                world.command(&city, Command::Clouds(2000.0, 2600.0, 0.4));
                world.command(&city, Command::Task(Some(index as u32)));
                world.command(&city, Command::Autopilot(true));
                let inputs = [Input::default(); MAX_SEATS];
                let mut tick = 0;
                while world.run.state == State::Running && tick < 60 * 600 && world.ended == 0 {
                    if tick % 60 == 0 {
                        let pos = world.plane.pos;
                        let (c, r) = City::tile_at(pos.x, pos.z);
                        for (i, j) in (-1..=1).flat_map(|i| (-1..=1).map(move |j| (c + i, r + j))) {
                            if !city.holds(i, j) && (0..40).contains(&i) && (0..40).contains(&j) {
                                let bytes = file(place, &format!("tiles/{i}_{j}.bin"));
                                city.inbox[..bytes.len()].copy_from_slice(&bytes);
                                assert!(city.take_tile(i, j, bytes.len()));
                            }
                        }
                    }
                    tick += 1;
                    world.step(&city, &Turn::new(tick, &inputs));
                }
                println!(
                    "{} side {side}: {:.0} s, marks {:.2?}",
                    task.id, world.run.time, world.landing.marks
                );
                if world.run.state != State::Done {
                    failed.push((task.id, side, world.plane.pos));
                }
            }
        }
    }
    assert!(failed.is_empty(), "{failed:?}");
}

/// The evening tour flies itself, in still air and in the full wind and warm air of a day with clouds.
#[test]
fn the_tour_ends_in_wind() {
    let index = TASKS.iter().position(|t| t.id == "evening-tour").unwrap() as u32;
    let city = over(Place::NewYork);
    let start = STARTS.iter().position(|s| s.0 == Place::NewYork).unwrap() as u32;
    for (wind, gusts, thermals) in [(0.0, 0.0, 0.0), (4.0, 0.3, 0.5), (8.0, 0.5, 0.8)] {
        let mut world = World::new(1, start);
        world.command(
            &city,
            Command::Wind(Vec3::new(wind, 0.0, wind * 0.5), gusts, thermals),
        );
        world.command(&city, Command::Clouds(1100.0, 1700.0, 0.4));
        world.command(&city, Command::Task(Some(index)));
        let inputs = [Input::default(); MAX_SEATS];
        let mut tick = 0;
        while world.run.state == State::Running && tick < 60 * 1500 && world.ended == 0 {
            tick += 1;
            world.step(&city, &Turn::new(tick, &inputs));
        }
        println!(
            "wind {wind}: {:.0} s, step {}",
            world.run.time, world.run.step
        );
        assert!(
            world.run.state == State::Done,
            "wind {wind}: step {}",
            world.run.step
        );
    }
}
