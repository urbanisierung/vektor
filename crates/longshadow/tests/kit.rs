//! The building kit: rooms can be entered, roofs walked on, and zones set their flag.
mod yard;

use longshadow::light::{Light, Lights};
use longshadow::places::{
    Built, Zone,
    kit::{Site, Stand, style},
};
use netplay::{glam::Vec3, solid::Field};
use yard::*;

#[test]
fn an_open_house_can_be_entered_and_a_shut_one_not() {
    for (open, inside) in [(style::OPEN, true), (0, false)] {
        let mut built = Built::default();
        let s = Stand::new(Vec3::new(0.0, Y, 300.0), 0.0);
        let mut site = Site {
            land: &YARD.land,
            place: 0,
            out: &mut built,
        };
        site.house(s, [8.0, 2.6, 6.0], style::door(7) | open);
        let field = Field::new(built.solids);
        // At knee height through the middle of the door, from the front.
        let from = s.to(0.0, 1.0, -6.0);
        let hit = field
            .shapes()
            .ray(from, Vec3::Z, 20.0, |_| false)
            .expect("a wall");
        assert_eq!(hit.t > 7.0, inside, "{}", hit.t);
        // The ridge keeps the rain out.
        let hit = field
            .shapes()
            .ray(s.to(0.1, 1.0, 0.0), Vec3::Y, 20.0, |_| false);
        assert!(hit.is_some());
    }
}

#[test]
fn a_zone_sets_its_flag() {
    let mut valley = longshadow::Valley::new();
    valley.zones = vec![Zone {
        at: Vec3::new(1.0, 2.0, 3.0),
        reach: 1.0,
        sets: 500,
        needs: Some(499),
        hour: None,
    }];
    let mut walk = Walk::new(0.0, 0.0);
    walk.world.hero.pos = Vec3::new(1.0, 2.0, 3.5);
    let mut held = walk.world.held.clone();
    let mut flags = walk.world.flags;
    for (needs, sets) in [(false, false), (true, true)] {
        flags.set(499, needs);
        let mut deeds = longshadow::places::Deeds {
            hero: &mut walk.world.hero,
            light: &Light::default(),
            lights: &Lights::default(),
            held: &mut held,
            flags: &mut flags,
            foes: &walk.world.foes,
        };
        longshadow::places::step(&valley, &mut deeds);
        assert_eq!(flags.get(500), sets);
    }
}
