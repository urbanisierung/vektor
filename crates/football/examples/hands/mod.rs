//! A simple person at a pad with four buttons: runs at the goal, passes when pressed, shoots near it,
//! tackles without the ball. For `person.rs` and `tests/balance.rs`.

use football::World;
use football::pad::button::*;
use football::rules::Phase;
use netplay::Input;
use netplay::glam::Vec3;

/// `held`: the buttons kept down, and for how many more ticks.
pub fn hands(w: &World, held: &mut (u16, u32)) -> Input {
    let me = usize::from(w.pads[0].leads);
    let p = &w.players[me];
    let side = w.attacks(0);
    let ours = w.owner.is_some_and(|o| o < 11);
    let goal = Vec3::new(52.5 * side, 0.0, 0.0);
    let far = (goal - p.pos).length();
    let mut buttons = 0;
    let way = if ours || w.phase != Phase::Play {
        goal - p.pos
    } else {
        w.ball.pos + w.ball.vel * 0.3 - p.pos
    };
    if held.1 > 0 {
        held.1 -= 1;
        buttons = held.0;
    } else if w.phase != Phase::Play && w.taking == 0 && w.tick.is_multiple_of(40) {
        *held = (PASS, 12);
    } else if ours && w.owner == Some(me as u8) && p.free() && w.tick.is_multiple_of(12) {
        *held = if far < 20.0 {
            (SHOOT, 18)
        } else if p.pressed > 0.55 {
            (
                if w.tick.is_multiple_of(24) {
                    THROUGH
                } else {
                    PASS
                },
                10,
            )
        } else {
            (0, 0)
        };
    } else if !ours && w.phase == Phase::Play {
        let near = (w.ball.pos - p.pos).with_y(0.0).length();
        buttons = if near < 1.4 && w.tick.is_multiple_of(30) {
            SHOOT
        } else if near < 6.0 {
            PASS
        } else {
            0
        };
    }
    let way = way.with_y(0.0).normalize_or_zero() * 127.0;
    let sprint = if p.pressed < 0.4 || !ours { SPRINT } else { 0 };
    Input {
        x: way.x as i8,
        y: -way.z as i8,
        buttons: buttons | sprint,
        ..Input::default()
    }
}
