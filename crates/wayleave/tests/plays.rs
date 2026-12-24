//! Each scenario, played whole by four mayors with a player's commands and a player's money: who does nothing and who only builds
//! what is asked for loudest get no medal, who keeps up gets silver, who sees things coming gets gold. When a change to the rules
//! breaks one: `cargo run --release -p wayleave --example play <number>` shows the numbers, with a mayor's name the whole story.
#[allow(dead_code)]
#[path = "../examples/mayor/mod.rs"]
mod mayor;
use mayor::{Mayor, Skill};

fn plays(number: u8) {
    let play = |skill| {
        move || {
            let mut mayor = Mayor::new(number, skill);
            (mayor.play(), mayor)
        }
    };
    let games = std::thread::scope(|s| {
        [Skill::Idle, Skill::Careless, Skill::Average, Skill::Clever]
            .map(|skill| s.spawn(play(skill)))
            .map(|game| game.join().unwrap())
    });
    let told: Vec<String> = games.iter().map(|g| g.1.report()).collect();
    // 1 is the end without a medal, 5 and more are the lost ones.
    let medals = games.each_ref().map(|g| if g.0 > 4 { 0 } else { g.0 - 1 });
    assert_eq!(medals, [0, 0, 2, 3], "\n{}\n", told.join("\n"));

    // After the end the city goes on.
    let [_, _, _, (ended, mut last)] = games;
    let day = last.day();
    (0..10 * wayleave::DAY).for_each(|_| last.city.step());
    last.work();
    assert_eq!((last.day(), last.city.state.story.ended), (day + 10, ended));
}

#[test]
fn first_street() {
    plays(1);
}
#[test]
fn rush_hour() {
    plays(2);
}
#[test]
fn the_mill_closes() {
    plays(3);
}
#[test]
fn high_water() {
    plays(4);
}
#[test]
fn last_lump() {
    plays(5);
}
#[test]
fn the_visitors() {
    plays(6);
}
#[test]
fn yellow_air() {
    plays(7);
}
#[test]
fn in_the_red() {
    plays(8);
}
#[test]
fn white_winter() {
    plays(9);
}
#[test]
fn thousand_windows() {
    plays(10);
}
