use super::*;
use crate::level::{courtyard, spawn};
use netplay::{
    glam::vec3,
    solid::{Contact, Solid},
};

const N: u16 = 0;
const E: u16 = 0xc000;
const JUMP_: u16 = button::JUMP;
const CROUCH: u16 = button::CROUCH;

fn floor() -> Solid {
    Solid::span(vec3(-50.0, -1.0, -50.0), vec3(50.0, 0.0, 50.0), 0, 0)
}
fn block(min: [f32; 3], max: [f32; 3]) -> Solid {
    Solid::span(min.into(), max.into(), 1, 0)
}
fn go(yaw: u16, buttons: u16) -> Input {
    Input {
        y: 127,
        yaw,
        buttons,
        ..Input::default()
    }
}
fn stuck(level: &Solids, r: &Runner) -> Option<Contact> {
    let c = r.body(level).capsule(r.pos, false);
    level.overlap(&c, |_| false).filter(|c| c.depth > 1e-3)
}

struct Lab {
    level: Solids,
    r: Runner,
}
impl Lab {
    fn new(solids: &[Solid], at: [f32; 3]) -> Self {
        let mut lab = Self {
            level: Solids::new(solids),
            r: Runner::at(at.into()),
        };
        lab.run(5, Input::default());
        assert_eq!(lab.r.state, Move::Ground);
        lab
    }
    fn tick(&mut self, input: Input) {
        self.r.step(&self.level, input, false);
        assert_eq!(stuck(&self.level, &self.r), None, "{:?}", self.r);
    }
    fn run(&mut self, ticks: usize, input: Input) {
        (0..ticks).for_each(|_| self.tick(input));
    }
    fn until(&mut self, state: Move, input: Input) {
        for _ in 0..120 {
            self.tick(input);
            if self.r.state == state {
                return;
            }
        }
        panic!("never {state:?}: {:?}", self.r);
    }
    fn speed(&self) -> f32 {
        flat(self.r.vel).length()
    }
}

#[test]
fn runs_at_once_and_stops_at_once() {
    let mut lab = Lab::new(&[floor()], [0.0; 3]);
    lab.run(8, go(N, 0));
    assert!((lab.speed() - SPEED).abs() < 0.01);
    lab.run(8, Input::default());
    assert_eq!(lab.speed(), 0.0);
    let mut it = lab.r;
    (0..30).for_each(|_| it.step(&lab.level, go(N, 0), true));
    assert!((flat(it.vel).length() - SPEED * 1.08).abs() < 0.01);
}

#[test]
fn stairs_cost_no_speed_and_a_high_step_stops() {
    let mut solids = std::vec![floor()];
    for i in 0..10 {
        let z = -2.0 - 0.4 * i as f32;
        solids.push(block([-2.0, 0.0, -20.0], [2.0, 0.25 * (i + 1) as f32, z]));
    }
    let mut lab = Lab::new(&solids, [0.0; 3]);
    lab.run(65, go(N, 0));
    assert!((lab.r.pos.y - 2.5).abs() < 0.02, "{:?}", lab.r.pos);
    assert!(lab.r.pos.z < -6.9, "{:?}", lab.r.pos);
    // and down again without leaving the ground
    let mut air = 0;
    for _ in 0..70 {
        lab.tick(go(0x8000, 0));
        air += usize::from(lab.r.state != Move::Ground);
    }
    assert_eq!((air, lab.r.pos.y < 0.02), (0, true));

    let mut lab = Lab::new(
        &[floor(), block([-2.0, 0.0, -9.0], [2.0, 0.6, -2.0])],
        [0.0; 3],
    );
    lab.run(60, go(N, 0));
    assert!(lab.r.pos.z > -2.0, "{:?}", lab.r.pos);
}

#[test]
fn a_late_and_an_early_jump_count() {
    let edge = [block([-2.0, 0.0, -2.0], [2.0, 3.0, 2.0]), floor()];
    for (late, jumps) in [(5, true), (9, false)] {
        let mut lab = Lab::new(&edge, [0.0, 3.0, 0.0]);
        lab.until(Move::Air, go(N, 0));
        lab.run(late, go(N, 0));
        lab.tick(go(N, JUMP_));
        assert_eq!(lab.r.vel.y > 5.0, jumps, "{late}");
    }
    let mut lab = Lab::new(&[floor()], [0.0; 3]);
    lab.tick(go(N, JUMP_));
    while lab.r.pos.y + lab.r.vel.y * DT * 4.0 > 0.0 {
        lab.tick(go(N, 0));
    }
    lab.run(6, go(N, JUMP_));
    assert!(lab.r.vel.y > 5.0, "pressed 4 ticks early: {:?}", lab.r);
    // Held, it does not bounce.
    let mut lab = Lab::new(&[floor()], [0.0; 3]);
    lab.run(100, go(N, JUMP_));
    assert_eq!(lab.r.state, Move::Ground);
}

#[test]
fn in_the_air_it_turns_and_gets_no_faster() {
    let mut lab = Lab::new(&[floor()], [0.0; 3]);
    lab.run(20, go(N, 0));
    lab.tick(go(N, JUMP_));
    let mut top = 0.0f32;
    for _ in 0..25 {
        lab.tick(go(E, 0));
        assert!(lab.speed() < SPEED + 0.01);
        top = top.max(lab.r.pos.y);
    }
    assert!(lab.r.vel.x > 6.0, "{:?}", lab.r.vel);
    assert!((1.1..1.3).contains(&top), "{top}");
}

#[test]
fn a_slide_boosts_fades_and_gets_up_only_where_there_is_room() {
    let roof = block([-2.0, 1.2, -12.0], [2.0, 1.6, -3.0]);
    let mut lab = Lab::new(&[floor(), roof], [0.0; 3]);
    lab.run(20, go(N, 0));
    lab.tick(go(N, CROUCH));
    assert_eq!((lab.r.state, lab.r.height()), (Move::Slide, LOW));
    assert!(lab.speed() > SPEED + 1.0);
    lab.run(10, go(N, CROUCH));
    while lab.r.pos.z > -8.0 {
        lab.tick(go(N, 0));
        if lab.r.pos.z < -3.4 {
            assert!(lab.r.low);
        }
    }
    while lab.r.pos.z > -12.5 {
        lab.tick(go(N, 0));
    }
    assert!(!lab.r.low);
    lab.run(20, go(N, 0));
    lab.run(200, go(N, CROUCH));
    assert_eq!(lab.r.state, Move::Ground);
    assert!(lab.speed() <= CROUCH_SPEED + 0.01);
}

#[test]
fn a_slope_makes_a_slide_faster() {
    // The long ramp of the courtyard, eastwards and down.
    let mut lab = Lab {
        level: courtyard(),
        r: Runner::at(vec3(-7.0, 6.51, 22.0)),
    };
    lab.until(Move::Ground, Input::default());
    while lab.r.pos.x < -3.0 {
        lab.tick(go(E, 0));
    }
    let mut top = 0.0f32;
    while lab.r.pos.x < 7.0 {
        lab.tick(go(E, CROUCH));
        assert_eq!(lab.r.state, Move::Slide);
        top = top.max(lab.speed());
    }
    assert!(top > 10.0, "{top}");
}

/// Runs along a wall on the right and jumps.
fn along_a_wall(more: &[Solid]) -> Lab {
    let mut solids = std::vec![floor(), block([0.8, 0.0, -30.0], [1.3, 6.0, 30.0])];
    solids.extend_from_slice(more);
    let mut lab = Lab::new(&solids, [0.0; 3]);
    lab.run(15, go(N, 0));
    lab.tick(go(N, JUMP_));
    lab.until(Move::WallRight, go(N, 0));
    lab
}

#[test]
fn a_wall_run_holds_the_height_and_then_sinks() {
    let mut lab = along_a_wall(&[]);
    let (from, z) = (lab.r.pos.y, lab.r.pos.z);
    lab.run(36, go(N, 0));
    assert!(lab.r.state == Move::WallRight && lab.r.pos.y >= from);
    while lab.r.state == Move::WallRight {
        lab.tick(go(N, 0));
    }
    assert!(z - lab.r.pos.z > 8.0, "{:?}", lab.r.pos);
    // The same wall does not take it again before it has landed.
    while lab.r.state != Move::Ground {
        assert_eq!(lab.r.state, Move::Air);
        lab.tick(go(N, 0));
    }
    lab.tick(go(N, JUMP_));
    lab.until(Move::WallRight, go(N, 0));
}

#[test]
fn a_wall_that_starts_ahead_is_caught_and_kept() {
    // Every offset of the first tick beside it.
    for i in 0..12 {
        let z = -5.0 - 0.02 * i as f32;
        let wall = block([0.5, 0.0, -30.0], [1.0, 6.0, z]);
        let mut lab = Lab::new(&[floor(), wall], [0.0; 3]);
        lab.run(15, go(N, 0));
        while lab.r.pos.z > -3.0 {
            lab.tick(go(N, 0));
        }
        lab.tick(go(N, JUMP_));
        lab.until(Move::WallRight, go(N, 0));
        lab.run(30, go(N, 0));
        assert_eq!(lab.r.state, Move::WallRight, "{i}");
    }
}

#[test]
fn a_kick_leads_to_the_opposite_wall() {
    let mut lab = along_a_wall(&[block([-3.9, 0.0, -30.0], [-3.4, 6.0, 30.0])]);
    lab.run(15, go(N, 0));
    lab.tick(go(N, JUMP_));
    assert!(lab.r.vel.x < -4.0 && lab.r.vel.y > 5.0, "{:?}", lab.r.vel);
    lab.until(Move::WallLeft, go(N, 0));
    lab.run(10, go(N, 0));
    lab.tick(go(N, JUMP_));
    lab.until(Move::WallRight, go(N, 0));
}

#[test]
fn too_slow_or_not_ahead_is_no_wall_run() {
    let wall = block([0.8, 0.0, -30.0], [1.3, 6.0, 30.0]);
    for input in [
        Input::default(),
        Input {
            y: -127,
            ..Input::default()
        },
    ] {
        let mut lab = Lab::new(&[floor(), wall], [0.0; 3]);
        for t in 0..60 {
            lab.tick(Input {
                buttons: u16::from(t == 1),
                ..input
            });
            assert!(!lab.r.state.on_wall());
        }
    }
}

#[test]
fn mantles_ledges_up_to_two_metres_in_a_fifth_of_a_second() {
    for (height, reached) in [(1.2, true), (1.75, true), (2.2, true), (3.0, false)] {
        let ledge = block([-2.0, 0.0, -20.0], [2.0, height, -2.0]);
        let mut lab = Lab::new(&[floor(), ledge], [0.0; 3]);
        lab.run(8, go(N, 0));
        lab.tick(go(N, JUMP_));
        let mut ticks = 0;
        for _ in 0..60 {
            lab.tick(go(N, 0));
            ticks += usize::from(lab.r.state == Move::Mantle);
        }
        assert_eq!((lab.r.pos.y - height).abs() < 0.03, reached, "{height}");
        // A low one is jumped.
        assert_eq!(
            (11..=12).contains(&ticks),
            reached && height > 1.3,
            "{height}: {ticks}"
        );
        if reached {
            assert!(lab.speed() > 4.0);
        }
    }
}

#[test]
fn a_lunge_dashes_once_in_four_seconds() {
    let mut lab = Lab::new(&[floor()], [0.0; 3]);
    lab.run(15, go(N, 0));
    lab.tick(go(N, JUMP_));
    lab.run(5, go(N, 0));
    let z = lab.r.pos.z;
    lab.tick(go(N, button::LUNGE));
    let mut dash = 1;
    while lab.r.lunging() {
        lab.tick(go(N, button::LUNGE));
        dash += 1;
    }
    assert_eq!(dash, 11);
    assert!(
        (1.9..2.5).contains(&(z - lab.r.pos.z)),
        "{}",
        z - lab.r.pos.z
    );
    assert!(lab.speed() <= LUNGE_END + 0.01);
    lab.run(200, go(N, 0));
    lab.tick(go(N, button::LUNGE));
    assert!(!lab.r.lunging());
    lab.run(30, go(N, 0));
    lab.tick(go(N, button::LUNGE));
    assert!(lab.r.lunging());
}

/// Eight runners who press anything, in the real courtyard.
#[test]
fn random_input_never_leaves_the_world_or_enters_a_solid() {
    let level = courtyard();
    let mut seed = 5u32;
    let mut states = [0u32; 6];
    for seat in 0..8 {
        let mut r = Runner::at(spawn(seat));
        let mut input = Input::default();
        for t in 0..20_000 {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let a = seed >> 8;
            if t % 16 == 0 {
                input.y = if a & 3 == 0 { a as i8 } else { 127 };
                input.x = if a & 12 == 0 { (a >> 8) as i8 } else { 0 };
                input.buttons = (a >> 16) as u16 & 7;
            }
            if a & 0x3f00 == 0 {
                input.yaw = seed as u16;
            }
            input.yaw = input.yaw.wrapping_add((a & 255) as u16);
            r.step(&level, input, false);
            assert_eq!(stuck(&level, &r), None, "{t} {r:?}");
            assert!(r.pos.abs().max_element() < 24.0 && r.pos.y > -0.01, "{r:?}");
            states[r.state as usize] += 1;
        }
    }
    assert!(states.iter().all(|n| *n > 300), "{states:?}");
}

#[test]
fn a_runner_comes_back_bit_for_bit() {
    let mut lab = Lab::new(
        &[floor(), block([-2.0, 0.0, -9.0], [2.0, 1.5, -2.0])],
        [0.0; 3],
    );
    lab.run(8, go(N, 0));
    lab.tick(go(N, JUMP_));
    lab.until(Move::Mantle, go(N, 0));
    let mut buf = [0; 80];
    let mut w = Writer::new(&mut buf);
    lab.r.write(&mut w);
    let n = w.finish().unwrap();
    assert_eq!(Runner::read(&mut Reader(&buf[..n])), Some(lab.r));
}
