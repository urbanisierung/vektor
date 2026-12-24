//! The scenarios as data, and how they run.
use wayleave::lots::Zone;
use wayleave::maths::{V2, v2};
use wayleave::scenario::{self, Measure};
use wayleave::scenarios::SCENARIOS;
use wayleave::{City, Command, Fault};

fn road(a: V2, b: V2) -> Command {
    Command::Road {
        kind: 0,
        curve: [a, a.lerp(b, 0.5), b],
    }
}
fn entry(city: &City) -> V2 {
    wayleave::scenarios::build::entry(city)
}
fn days(city: &mut City, days: u32) {
    city.state.speed = 1;
    (0..days * wayleave::DAY).for_each(|_| city.step());
}

#[test]
fn what_the_data_points_at_exists() {
    for (i, s) in SCENARIOS.iter().enumerate() {
        assert_eq!(scenario::flaws(s), Vec::<String>::new(), "{}", s.name);
        assert_eq!(s.goals.is_empty(), i == 0, "{}", s.name);
    }
}

#[test]
fn every_scenario_begins_with_the_town_it_promises() {
    let mut whole = true;
    for (i, s) in SCENARIOS.iter().enumerate().skip(1) {
        let city = City::begin(i as u8, 0);
        assert_eq!(city.state.economy.money, s.money, "{}", s.name);
        // Some towns lie on both sides of a river.
        let loose = city
            .state
            .roads
            .each()
            .filter(|(_, r)| !r.connected)
            .count();
        println!(
            "{}: {loose} roads lead nowhere, {} failed",
            s.name, city.state.story.tally[7]
        );
        whole &= loose == 0;
    }
    assert!(whole);
}

#[test]
fn a_lesson_goes_on_while_the_game_pauses_and_holds_nobody_up() {
    let mut city = City::begin(1, 0);
    city.act(&Command::Speed(0)).unwrap();
    let a = entry(&city);
    city.act(&road(a, a + v2(200.0, 0.0))).unwrap();
    assert_eq!(city.state.story.step, 1);
    // Whoever does more than was asked is as far.
    city.act(&Command::Zone {
        zone: Zone::Houses,
        radius: 60.0,
        places: vec![a + v2(120.0, 0.0)],
    })
    .unwrap();
    assert_eq!(city.state.story.step, 1);
    city.act(&road(a + v2(200.0, 0.0), a + v2(600.0, 0.0)))
        .unwrap();
    assert!(city.state.story.step >= 2);
}

#[test]
fn the_mill_closes_and_asks_and_answers_itself() {
    let mut city = City::begin(3, 0);
    days(&mut city, 359);
    let before = Measure::Grown(Zone::Industry).of(&city);
    assert!(before > 3.0, "{before}");
    days(&mut city, 2);
    assert!(Measure::Grown(Zone::Industry).of(&city) < before);
    days(&mut city, 20);
    assert_eq!(scenario::question(&city.state.story), Some((0, 470)));
    let mut other = City::load(&city.save()).unwrap();
    let money = other.state.economy.money;
    other
        .act(&Command::Answer {
            question: 0,
            answer: 0,
        })
        .unwrap();
    assert_eq!(other.state.economy.money, money - 15_000.0);
    assert_eq!(
        other.act(&Command::Answer {
            question: 0,
            answer: 0
        }),
        Err(Fault::Nothing)
    );
    days(&mut city, 91);
    assert_eq!(city.state.story.answers, [3, 0, 0]);
}

#[test]
fn what_is_locked_or_too_dear_for_the_council_says_so() {
    let mut city = City::begin(1, 0);
    city.state.story.locks |= 1 << scenario::Lock::Item(2).bit();
    let park = Command::Place {
        item: 2,
        at: entry(&city),
    };
    let a = entry(&city);
    city.act(&road(a, a + v2(300.0, 0.0))).unwrap();
    assert_eq!(city.act(&park), Err(Fault::Locked));
    city.state.story.rules[scenario::Rule::Purse as usize] = 100.0;
    assert_eq!(city.act(&road(a, a + v2(0.0, 200.0))), Err(Fault::Council));
}

#[test]
fn doing_nothing_ends_without_a_medal_and_the_city_goes_on() {
    let mut city = City::begin(1, 0);
    days(&mut city, SCENARIOS[1].days + 1);
    assert_eq!(city.state.story.ended, 1);
    let day = city.state.tick;
    days(&mut city, 5);
    assert!(city.state.tick > day);
}
