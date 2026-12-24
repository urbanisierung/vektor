//! Where the ball goes if nobody touches it, reckoned once for everybody who looks. Owner: `brains`.

use crate::ball::Ball;
use netplay::DT;
use netplay::glam::Vec3;

/// So far ahead anybody asks, ticks; and what is reckoned at once.
pub const FAR: usize = 150;
const LONG: usize = FAR + 20;

/// Places only: this lies in every copy of the world.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Flight {
    way: [Vec3; LONG],
    /// Which one is now.
    now: usize,
}
impl Default for Flight {
    fn default() -> Self {
        Self {
            way: [Vec3::ZERO; LONG],
            now: 0,
        }
    }
}
impl Flight {
    /// Once per tick: goes on, or reckons anew when the ball does not go where it should.
    pub fn look(&mut self, ball: &Ball) {
        self.now += 1;
        let mut b = *ball;
        b.step();
        if self.now + FAR + 1 < LONG && self.way[self.now..][..2] == [ball.pos, b.pos] {
            return;
        }
        self.way[0] = ball.pos;
        for slot in &mut self.way[1..] {
            *slot = b.pos;
            b.step();
        }
        self.now = 0;
    }
    /// Place and speed in so many ticks, at most `FAR`.
    pub fn at(&self, ticks: usize) -> (Vec3, Vec3) {
        let k = self.now + ticks.min(FAR);
        (self.way[k], (self.way[k + 1] - self.way[k]) / DT)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_is_where_the_ball_will_be() {
        let mut ball = Ball::at(Vec3::new(1.0, 0.11, 2.0));
        ball.vel = Vec3::new(14.0, 7.0, 3.0);
        let mut flight = Flight::default();
        // Sixty-four copies of the world have to fit on the stack of the browser module.
        assert!(size_of::<crate::World>() < 9000);
        for tick in 0..200 {
            if tick == 90 {
                ball.vel = Vec3::new(-9.0, 2.0, 1.0);
            }
            flight.look(&ball);
            assert_eq!(flight.at(0).0, ball.pos);
            assert_eq!(flight.at(70).0, ball.ahead(70).pos);
            ball.step();
        }
    }
}
