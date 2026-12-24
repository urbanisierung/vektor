//! Where the ball goes if nobody touches it, reckoned once for everybody who looks. Owner: `brains`.

use crate::ball::Ball;
use netplay::glam::Vec3;

/// So far ahead anybody asks, ticks; and what is reckoned at once.
pub const FAR: usize = 150;
const LONG: usize = FAR + 45;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Flight {
    way: [(Vec3, Vec3); LONG],
    /// Which one is now.
    now: usize,
}
impl Default for Flight {
    fn default() -> Self {
        Self {
            way: [(Vec3::ZERO, Vec3::ZERO); LONG],
            now: LONG,
        }
    }
}
impl Flight {
    /// Once per tick: goes on, or reckons anew when the ball is not where it should be.
    pub fn look(&mut self, ball: &Ball) {
        self.now += 1;
        if self.now + FAR < LONG && self.way[self.now] == (ball.pos, ball.vel) {
            return;
        }
        let mut b = *ball;
        for slot in &mut self.way {
            *slot = (b.pos, b.vel);
            b.step();
        }
        self.now = 0;
    }
    /// Place and speed in so many ticks, at most `FAR`.
    pub fn at(&self, ticks: usize) -> (Vec3, Vec3) {
        self.way[self.now + ticks.min(FAR)]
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
        for tick in 0..200 {
            if tick == 90 {
                ball.vel = Vec3::new(-9.0, 2.0, 1.0);
            }
            flight.look(&ball);
            assert_eq!(flight.at(0), (ball.pos, ball.vel));
            assert_eq!(flight.at(70).0, ball.ahead(70).pos);
            ball.step();
        }
    }
}
