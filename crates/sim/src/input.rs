//! One tick of player input, quantized so client and server integrate the same bits.

pub const BTN_HANDBRAKE: u8 = 1;
pub const BTN_BOOST: u8 = 2;
pub const BTN_HORN: u8 = 4;
pub const BTN_RESET: u8 = 8;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Input {
    /// -127 (left) ..= 127 (right).
    pub steer: i8,
    pub throttle: u8,
    /// Brake; reverses once stopped.
    pub brake: u8,
    pub buttons: u8,
}

impl Input {
    /// Little-endian bytes: steer, throttle, brake, buttons.
    pub fn from_bits(bits: u32) -> Self {
        let [s, throttle, brake, buttons] = bits.to_le_bytes();
        Self {
            // -128 has no positive twin; clamp so steering stays symmetric.
            steer: (s as i8).max(-127),
            throttle,
            brake,
            buttons,
        }
    }

    pub fn to_bits(self) -> u32 {
        u32::from_le_bytes([self.steer as u8, self.throttle, self.brake, self.buttons])
    }

    pub fn steer_f(self) -> f32 {
        f32::from(self.steer) / 127.0
    }
    pub fn throttle_f(self) -> f32 {
        f32::from(self.throttle) / 255.0
    }
    pub fn brake_f(self) -> f32 {
        f32::from(self.brake) / 255.0
    }
    pub fn pressed(self, button: u8) -> bool {
        self.buttons & button != 0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bits_round_trip_and_clamp() {
        let i = Input {
            steer: -5,
            throttle: 255,
            brake: 1,
            buttons: BTN_HANDBRAKE | BTN_HORN,
        };
        assert_eq!(Input::from_bits(i.to_bits()), i);
        assert_eq!(Input::from_bits(0x80).steer, -127);
    }
}
