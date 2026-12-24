//! What people and firms think of the place where they are, and why. One sum of signed points, `mind`: the mood of a building is
//! that sum, and whoever asks gets the parts of it. There is nothing else behind it.
use crate::buildings::{Building, RUIN, Service};
use crate::economy::Economy;
use crate::fields::Fields;
use crate::lots::Zone;
use crate::maths::smooth;
use crate::policies::{Policies, Policy};
use crate::services::{Services, expected};
use crate::trouble::Trouble;

/// Numbers for the page: add at the end.
#[repr(u8)]
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Reason {
    #[default]
    None = 0,
    Power = 1,
    Water = 2,
    Sewage = 3,
    Waste = 4,
    Heat = 5,
    Fire = 6,
    Crime = 7,
    Health = 8,
    School = 9,
    High = 10,
    University = 11,
    Leisure = 12,
    Culture = 13,
    Transit = 14,
    Smoke = 15,
    Noise = 16,
    /// The land around: what it is worth.
    Place = 17,
    Tax = 18,
    /// Work for people.
    Work = 19,
    /// The way to work.
    Way = 20,
    Shops = 21,
    /// People for work.
    Hands = 22,
    /// Schooled people for work.
    Heads = 23,
    Customers = 24,
    /// Ways to sell goods outside.
    Trade = 25,
    Policies = 26,
    Flood = 27,
    Burning = 28,
    /// The ministry runs the city's books.
    Ministry = 29,
    /// Of wishes: room that stands empty, the pull of a place with work, the first settlers.
    Empty = 30,
    Jobs = 31,
    Settlers = 32,
    /// How content the city is as a whole.
    Mood = 33,
}
pub const REASONS: usize = 34;

/// What goes on around a building.
#[derive(Clone, Copy)]
pub struct View<'a> {
    pub economy: &'a Economy,
    pub services: &'a Services,
    pub fields: &'a Fields,
    pub policies: &'a Policies,
    pub trouble: &'a Trouble,
    pub snow: f32,
}
#[derive(Clone, Copy, Default)]
pub struct Mind {
    pub list: [(Reason, f32); 24],
    pub count: usize,
    pub sum: f32,
}
impl Mind {
    fn add(&mut self, reason: Reason, points: f32) {
        self.sum += points;
        // Nobody mentions trifles.
        if points.abs() >= 0.5 && self.count < self.list.len() {
            self.list[self.count] = (reason, points);
            self.count += 1;
        }
    }
    pub fn mood(&self) -> f32 {
        self.sum.clamp(0.0, 100.0)
    }
    /// The weightiest first.
    pub fn sorted(mut self) -> Self {
        self.list[..self.count].sort_by(|a, b| b.1.abs().total_cmp(&a.1.abs()));
        self
    }
    pub fn worst(&self) -> Reason {
        let all = self.list[..self.count].iter();
        all.min_by(|a, b| a.1.total_cmp(&b.1))
            .map_or(Reason::None, |r| r.0)
    }
}

const BASE: f32 = 52.0;

pub fn mind(view: &View, b: &Building) -> Mind {
    think(view, b, b.zone())
}
/// The same as somebody of another zone sees it: who lives over a shop thinks as people in flats do.
pub fn think(view: &View, b: &Building, zone: Zone) -> Mind {
    let mut m = Mind {
        sum: BASE,
        ..Mind::default()
    };
    let View {
        economy: e,
        services,
        fields,
        policies,
        trouble,
        snow,
    } = *view;
    let at = |s: Service| services.at(s, b.road);
    let want = |s: Service| expected(s, e.people);
    let of = |field: &crate::fields::Field| field.get(b.at) / 255.0;
    let (smoke, noise, crime, value) = (
        of(&fields.smoke),
        of(&fields.noise),
        of(&fields.crime),
        of(&fields.value),
    );
    let tax = e.tax[zone as usize];
    let homes = matches!(zone, Zone::Houses | Zone::Flats);
    // The first hundred bring candles and buckets.
    let settled = 0.3 + 0.7 * smooth(60.0, 240.0, e.people as f32);
    m.add(Reason::Power, 45.0 * settled * (at(Service::Power) - 1.0));
    m.add(
        Reason::Water,
        if homes { 36.0 } else { 20.0 } * settled * (at(Service::Water) - 1.0),
    );
    m.add(
        Reason::Sewage,
        14.0 * want(Service::Sewage) * (at(Service::Sewage) - 1.0),
    );
    m.add(
        Reason::Waste,
        15.0 * want(Service::Waste) * (at(Service::Waste) - 1.0),
    );
    m.add(
        Reason::Heat,
        if homes { 36.0 } else { 12.0 } * snow * (at(Service::Heat) - 1.0),
    );
    m.add(
        Reason::Fire,
        9.0 * want(Service::Fire) * (at(Service::Fire) - 0.6),
    );
    m.add(Reason::Policies, policies.mood(zone));
    if trouble.wet(b.at) {
        m.add(Reason::Flood, -45.0);
    }
    if b.fire > 0 && b.fire < RUIN {
        m.add(Reason::Burning, -60.0);
    }
    if e.ministry > 0 {
        m.add(Reason::Ministry, -5.0);
    }
    if homes {
        m.add(
            Reason::Tax,
            if tax > 9.0 {
                (9.0 - tax) * 2.6
            } else {
                (9.0 - tax) * 1.2
            },
        );
        m.add(Reason::Smoke, -48.0 * smoke);
        m.add(Reason::Noise, -24.0 * noise);
        m.add(Reason::Crime, -36.0 * crime);
        m.add(
            Reason::Health,
            17.0 * want(Service::Health) * (at(Service::Health) - 0.5),
        );
        let meals = if policies.has(Policy::SchoolMeals) {
            1.1
        } else {
            1.0
        };
        m.add(
            Reason::School,
            17.0 * want(Service::School) * (at(Service::School) * meals - 0.5),
        );
        m.add(
            Reason::High,
            10.0 * want(Service::High) * (at(Service::High) - 0.5),
        );
        m.add(
            Reason::University,
            6.0 * want(Service::University) * (at(Service::University) - 0.4),
        );
        let parties = if policies.has(Policy::StreetParties) {
            0.12
        } else {
            0.0
        };
        // Whoever has a garden needs a park less.
        let garden = if zone == Zone::Houses { 0.25 } else { 0.4 };
        m.add(
            Reason::Leisure,
            18.0 * want(Service::Leisure) * ((at(Service::Leisure) + parties).min(1.0) - garden),
        );
        let free = if policies.has(Policy::FreeMuseums) {
            1.3
        } else {
            1.0
        };
        m.add(
            Reason::Culture,
            9.0 * want(Service::Culture) * ((at(Service::Culture) * free).min(1.0) - 0.4),
        );
        m.add(
            Reason::Transit,
            9.0 * want(Service::Transit) * (at(Service::Transit) - 0.35),
        );
        m.add(Reason::Work, (-90.0 * (e.idle - 0.07)).clamp(-26.0, 5.0));
        let minutes = f32::from(services.minutes.get(b.road as usize).copied().unwrap_or(0));
        if e.jobs > 0 {
            m.add(Reason::Way, ((11.0 - minutes) * 0.6).clamp(-14.0, 3.0));
        }
        let shops = f32::from(services.shops.get(b.road as usize).copied().unwrap_or(0));
        let near = 0.5 * (1.0 - smooth(6.0, 20.0, shops)) + 0.5 * e.shopping.min(1.0);
        m.add(
            Reason::Shops,
            14.0 * smooth(100.0, 600.0, e.people as f32) * (near - 0.65),
        );
        m.add(Reason::Place, 26.0 * (value - 0.22));
    } else if zone != Zone::None {
        m.add(
            Reason::Tax,
            if tax > 9.0 {
                (9.0 - tax) * 2.0
            } else {
                (9.0 - tax) * 1.0
            },
        );
        m.add(Reason::Crime, -30.0 * crime);
        let office = zone == Zone::Offices;
        if zone != Zone::Industry {
            m.add(Reason::Smoke, -26.0 * smoke);
            m.add(Reason::Place, 30.0 * (value - 0.22));
        }
        if office {
            m.add(Reason::Noise, -14.0 * noise);
            m.add(
                Reason::Transit,
                8.0 * want(Service::Transit) * (at(Service::Transit) - 0.4),
            );
        }
        // Who is there to work, of the schooling that this place needs.
        let mix = crate::economy::mix(zone, b.level);
        let plain = mix[0] * e.fill[0];
        let heads = mix[1] * e.fill[1] + mix[2] * e.fill[2];
        m.add(Reason::Hands, (60.0 * (plain - 0.86 * mix[0])).max(-30.0));
        m.add(
            Reason::Heads,
            (60.0 * (heads - 0.86 * (mix[1] + mix[2]))).max(-34.0),
        );
        match zone {
            Zone::Shops => m.add(
                Reason::Customers,
                (26.0 * (e.customers - 0.95)).clamp(-34.0, 14.0),
            ),
            Zone::Industry => m.add(Reason::Trade, (40.0 * (e.trade - 0.9)).clamp(-30.0, 5.0)),
            _ => {}
        }
    }
    m
}

/// What the next level asks for: mood, worth of the land (0..255), and percent of schooled people in the city.
pub fn asks(zone: Zone, level: u8) -> (f32, f32, f32) {
    let next = (level as usize).min(4);
    let mood = [0.0, 54.0, 60.0, 66.0, 72.0][next];
    match zone {
        Zone::Industry => (mood - 4.0, 0.0, [0.0, 25.0, 40.0, 52.0, 64.0][next]),
        Zone::Offices => (
            mood,
            [0.0, 60.0, 85.0, 110.0, 138.0][next],
            [0.0, 30.0, 42.0, 54.0, 66.0][next],
        ),
        _ => (mood, [0.0, 58.0, 82.0, 108.0, 136.0][next], 0.0),
    }
}
