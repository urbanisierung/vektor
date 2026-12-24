//! What the page tells the sim besides the first pad.

use crate::World;
use crate::ball::Grass;
use crate::pad::Help;
use netplay::Input;

impl World {
    /// Numbers of `Command` in packages/football-wasm. Unknown ones do nothing.
    pub fn command(&mut self, kind: u32, a: u32, b: u32) {
        match kind {
            // The second pad, as `Input::to_words`; every tick.
            0 => self.pads[1].read(Input::from_words(a, b)),
            // Who plays: pad, then 0 nobody, 1 home, 2 away.
            1 => {
                if let Some(pad) = self.pads.get_mut(a as usize) {
                    pad.on = b != 0;
                    pad.team = u8::from(b == 2);
                    pad.leads = pad.team * 11 + 9;
                }
            }
            // How much a pad helps: pad, `Help`.
            16 => {
                if let Some(pad) = self.pads.get_mut(a as usize) {
                    pad.help = Help::of(b);
                }
            }
            // What the ball rolls on: `Grass`.
            17 => {
                self.grass = match a {
                    1 => Grass::Wet,
                    2 => Grass::Snow,
                    _ => Grass::Dry,
                };
            }
            // A substitution at the next dead ball: team * 11 + place, then the index in the squad.
            2 => {}
            // A share of a team's plan from now on: team | offset in `plan` << 8, value * 1000.
            3 => {}
            // Goes on at once: ends a celebration, a pause, the wait for a restart.
            4 => {}
            // From 16 on: `match`.
            _ => {}
        }
    }
}
