//! What people need, what it does to them, and what the city's money does.
use wayleave::buildings::{Service, thing};
use wayleave::lots::Zone;
use wayleave::maths::{V2, v2};
use wayleave::needs::{Reason, mind};
use wayleave::news::Code;
use wayleave::{City, Command, DAY, Fault, MONTH};

fn road(a: V2, b: V2) -> Command {
    Command::Road {
        kind: 0,
        curve: [a, a.lerp(b, 0.5), b],
    }
}
const START: V2 = v2(-1500.0, -200.0);
/// A ladder of streets with homes in the west and work in the east, with power and water.
fn town(rungs: i32) -> City {
    let mut city = City::new(1);
    city.state.story.rich = true;
    let long = f32::from(rungs as i16) * 100.0;
    for z in [-100.0, 0.0, 100.0] {
        city.act(&road(START + v2(0.0, z), START + v2(long, z)))
            .unwrap();
    }
    for i in 0..=rungs {
        let x = 100.0 * i as f32;
        city.act(&road(START + v2(x, -100.0), START + v2(x, 100.0)))
            .unwrap();
    }
    for i in 0..4 {
        put(&mut city, thing::TURBINE, v2(30.0 + 40.0 * i as f32, 130.0));
    }
    put(&mut city, 1, v2(30.0, -130.0));
    put(&mut city, 1, v2(60.0, -130.0));
    for (zone, from, to) in [
        (Zone::Houses, 0.0, 0.55),
        (Zone::Shops, 0.55, 0.65),
        (Zone::Industry, 0.65, 1.1),
    ] {
        let places = (0..60)
            .map(|k| START + v2(long * (from + (to - from) * k as f32 / 60.0), 0.0))
            .collect();
        city.act(&Command::Zone {
            zone,
            radius: 90.0,
            places,
        })
        .unwrap();
    }
    city
}
fn put(city: &mut City, item: u8, at: V2) {
    city.act(&Command::Place {
        item,
        at: START + at,
    })
    .unwrap_or_else(|f| panic!("{item}: {f:?}"));
}
fn days(city: &mut City, days: u32) {
    city.state.speed = 1;
    (0..days * DAY).for_each(|_| city.step());
}

#[test]
fn power_reaches_as_far_as_it_lasts_and_the_farthest_go_without() {
    let mut city = town(10);
    days(&mut city, 500);
    let e = &city.state.economy;
    assert!(
        e.people > 250 && e.dark == 0,
        "{} people, {} in the dark",
        e.people,
        e.dark
    );
    // The same city, but nothing happens to it.
    let mut twin = City::load(&city.save()).unwrap();
    days(&mut twin, 12);
    // Three of the four turbines go.
    let turbines: Vec<V2> = city
        .state
        .buildings
        .each()
        .filter(|(_, b)| b.item == 1)
        .map(|(_, b)| b.at)
        .collect();
    for &at in &turbines[1..] {
        city.act(&Command::Remove { at }).unwrap();
    }
    city.state.story.rules[wayleave::scenario::Rule::Power as usize] = 0.3;
    days(&mut city, 12);
    let s = &city.state;
    assert!(s.economy.dark > 0 && s.economy.dark < s.economy.people);
    // Whoever sat in the dark has moved away.
    assert!(s.economy.people < twin.state.economy.people);
    assert!(s.news.items.iter().any(|n| n.code == Code::Dark as u8));
    let near = s.roads.pick(START + v2(30.0, 100.0), 30.0).unwrap().0;
    let far = s.roads.pick(START + v2(950.0, 0.0), 30.0).unwrap().0;
    assert!(s.services.at(Service::Power, near) > s.services.at(Service::Power, far));
}

#[test]
fn a_mood_is_the_sum_of_its_reasons() {
    let mut city = town(8);
    days(&mut city, 300);
    city.act(&Command::Tax {
        zone: Zone::Houses,
        percent: 20.0,
    })
    .unwrap();
    let homes: Vec<_> = city
        .state
        .buildings
        .each()
        .filter(|(_, b)| b.people > 0 && b.zone() == Zone::Houses)
        .collect();
    assert!(homes.len() > 10);
    for (_, b) in homes {
        let m = mind(&city.view(), b);
        let sum: f32 = 52.0 + m.list[..m.count].iter().map(|r| r.1).sum::<f32>();
        assert!((sum - m.sum).abs() < 5.0, "{sum} {}", m.sum);
        assert!(
            m.list[..m.count]
                .iter()
                .any(|r| r.0 == Reason::Tax && r.1 < -20.0)
        );
    }
}

#[test]
fn high_taxes_drive_people_away_and_they_say_why() {
    let mut city = town(8);
    days(&mut city, 400);
    let before = city.state.economy.people;
    city.act(&Command::Tax {
        zone: Zone::Houses,
        percent: 29.0,
    })
    .unwrap();
    days(&mut city, 110);
    assert!(city.state.economy.people < before * 3 / 4);
    let said = city
        .state
        .news
        .items
        .iter()
        .find(|n| n.code == Code::Left as u8)
        .expect("somebody says so");
    assert_eq!(said.about, Reason::Tax as u8);
}

#[test]
fn a_school_serves_those_near_it_and_is_full_at_some_point() {
    let mut city = town(8);
    days(&mut city, 60);
    put(&mut city, 3, v2(250.0, -130.0));
    days(&mut city, 200);
    let s = &city.state;
    let post = s.services.posts[Service::School as usize][0];
    assert!(post.used > 10.0 && post.used < post.gives, "{post:?}");
    let road = s.buildings.list[post.building as usize]
        .as_ref()
        .unwrap()
        .road;
    assert!(s.services.at(Service::School, road) > 0.95);
}

#[test]
fn loans_are_paid_back_and_the_ministry_comes_to_those_who_cannot() {
    let mut city = town(4);
    city.state.story.rich = false;
    let money = city.state.economy.money;
    city.act(&Command::Loan { size: 0 }).unwrap();
    assert_eq!(city.state.economy.money, money + 20_000.0);
    city.act(&Command::Repay { loan: 0 }).unwrap();
    assert_eq!(city.state.economy.money, money);
    city.state.economy.money = -90_000.0;
    days(&mut city, 7 * MONTH / DAY);
    let e = &city.state.economy;
    assert!(
        e.money > 0.0 && e.ministry > 0 && e.loans.len() == 1,
        "{}",
        e.money
    );
    assert_eq!(city.act(&Command::Loan { size: 0 }), Err(Fault::Credit));
}

#[test]
fn smoke_goes_with_the_wind_and_nobody_builds_well_below_it() {
    let mut city = town(8);
    put(&mut city, 5, v2(500.0, 130.0));
    days(&mut city, 90);
    let at = city
        .state
        .buildings
        .each()
        .find(|(_, b)| b.item == 6)
        .unwrap()
        .1
        .at;
    let way = city.place.wind.unit() * 130.0;
    let smoke = &city.state.fields.smoke;
    assert!(smoke.get(at + way) > smoke.get(at - way) + 5.0);
    assert!(city.state.fields.value.get(at) < city.state.fields.value.get(at + v2(900.0, 900.0)));
}

#[test]
fn a_city_in_the_middle_of_a_day_is_saved_whole() {
    let mut one = town(8);
    days(&mut one, 130);
    for part in [1, 7, 21, 33, 41] {
        (0..part).for_each(|_| one.step());
        let mut two = City::load(&one.save()).expect("it was just saved");
        let mut three = City::load(&one.save()).expect("it was just saved");
        for _ in 0..DAY {
            two.step();
            three.step();
        }
        let mut same = City::load(&one.save()).unwrap();
        days(&mut same, 1);
        assert_eq!(two.hash(), three.hash());
        assert_eq!(two.hash(), same.hash());
    }
    let mut again = City::load(&one.save()).unwrap();
    days(&mut one, 40);
    days(&mut again, 40);
    assert_eq!(one.hash(), again.hash());
}
