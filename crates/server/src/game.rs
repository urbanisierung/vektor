//! The games this server runs, and what the hub and the sessions need of a room of any of them.

use std::sync::{Arc, Mutex};

use bytes::Bytes;
use netplay::Game;
use sim::protocol::{self, Packet, VERSION};
use tokio::sync::mpsc;

use crate::hub::SharedRoom;
use crate::netroom::NetRoom;
use crate::room::Room;

/// What a connection wants to play. Only equal kinds share a room.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Deck9,
    Tag,
    Heist,
}

impl Kind {
    /// The game behind a request path.
    pub fn at(path: &str) -> Option<Self> {
        match path {
            "/ws" => Some(Self::Deck9),
            "/ws/tag" => Some(Self::Tag),
            "/ws/heist" => Some(Self::Heist),
            _ => None,
        }
    }

    pub fn seats(self) -> usize {
        match self {
            Self::Deck9 => sim::MAX_CARS,
            Self::Tag => tag::Tag::SEATS,
            Self::Heist => heist::Heist::SEATS,
        }
    }

    pub fn version(self) -> u16 {
        match self {
            Self::Deck9 => VERSION,
            Self::Tag => tag::Tag::VERSION,
            Self::Heist => heist::Heist::VERSION,
        }
    }

    pub fn open(self) -> SharedRoom {
        match self {
            Self::Deck9 => Arc::new(Mutex::new(Room::new())),
            Self::Tag => Arc::new(Mutex::new(NetRoom::<tag::Tag>::new())),
            Self::Heist => Arc::new(Mutex::new(NetRoom::<heist::Heist>::new())),
        }
    }

    /// The version in a Hello; None for any other packet.
    pub fn hello(self, bytes: &[u8]) -> Option<u16> {
        match self {
            Self::Deck9 => match protocol::decode(bytes)? {
                Packet::Hello { version, .. } => Some(version),
                _ => None,
            },
            Self::Tag | Self::Heist => match netplay::wire::decode(bytes)? {
                netplay::wire::Packet::Hello { version, .. } => Some(version),
                _ => None,
            },
        }
    }
}

/// A match and the players in it. Pure and synchronous.
pub trait AnyRoom: Send {
    fn len(&self) -> usize;
    fn is_empty(&self) -> bool {
        self.len() == 0
    }
    /// Takes a free seat; `None` when the room is full. Dropping the receiver of `out` gives the
    /// seat back.
    fn join(&mut self, out: mpsc::Sender<Bytes>) -> Option<usize>;
    fn leave(&mut self, slot: usize);
    /// Lets every player go: dropping the senders ends their sessions.
    fn dismiss(&mut self);
    /// Frees the seats whose receiver is gone.
    fn purge(&mut self);
    /// Handles a client's bytes. False when they are not a packet a client may send.
    fn receive(&mut self, slot: usize, bytes: &[u8]) -> bool;
    /// Advances one tick and sends what is due.
    fn tick(&mut self);
    #[cfg(test)]
    fn now(&self) -> u32;
    /// Makes the next tick panic.
    #[cfg(test)]
    fn break_it(&mut self) {}
}

impl AnyRoom for Room {
    fn len(&self) -> usize {
        self.len()
    }
    fn join(&mut self, out: mpsc::Sender<Bytes>) -> Option<usize> {
        self.join(out)
    }
    fn leave(&mut self, slot: usize) {
        self.leave(slot);
    }
    fn dismiss(&mut self) {
        self.dismiss();
    }
    fn purge(&mut self) {
        self.purge();
    }
    fn receive(&mut self, slot: usize, bytes: &[u8]) -> bool {
        let packet = protocol::decode(bytes).filter(|p| {
            matches!(
                p,
                Packet::Hello {
                    version: VERSION,
                    ..
                } | Packet::Inputs { .. }
                    | Packet::Ping { .. }
            )
        });
        packet.inspect(|p| self.packet(slot, p)).is_some()
    }
    fn tick(&mut self) {
        self.tick();
    }
    #[cfg(test)]
    fn now(&self) -> u32 {
        self.world.tick
    }
    #[cfg(test)]
    fn break_it(&mut self) {
        self.broken = true;
    }
}
