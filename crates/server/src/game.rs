//! The games this server runs, and what the hub and the sessions need of a room of any of them.

use std::sync::{Arc, Mutex};

use bytes::Bytes;
use netplay::Game;
use sim::mode::Mode;
use sim::protocol::{self, Packet, VERSION};
use tokio::sync::mpsc;

use crate::hub::SharedRoom;
use crate::netroom::NetRoom;
use crate::room::Room;
use crate::session::mode_from;

/// In the order of the page's list (apps/client/src/game/modes.ts).
const MODES: [Mode; 3] = [Mode::Infected, Mode::King, Mode::Escape];

/// What a connection wants to play. Only equal kinds share a room.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Deck9(Mode),
    Tag,
    Heist,
}

impl Kind {
    /// The game behind a request.
    pub fn at(path: &str, query: Option<&str>) -> Option<Self> {
        match path {
            "/ws" => Some(Self::Deck9(mode_from(query))),
            "/ws/tag" => Some(Self::Tag),
            "/ws/heist" => Some(Self::Heist),
            _ => None,
        }
    }

    pub fn seats(self) -> usize {
        match self {
            Self::Deck9(_) => sim::MAX_CARS,
            Self::Tag => tag::Tag::SEATS,
            Self::Heist => heist::Heist::SEATS,
        }
    }

    pub fn version(self) -> u16 {
        match self {
            Self::Deck9(_) => VERSION,
            Self::Tag => tag::Tag::VERSION,
            Self::Heist => heist::Heist::VERSION,
        }
    }

    pub fn same_game(self, other: Self) -> bool {
        std::mem::discriminant(&self) == std::mem::discriminant(&other)
    }

    /// Whether the members of a private room can talk.
    pub fn has_voice(self) -> bool {
        matches!(self, Self::Tag)
    }

    /// How many modes a host can choose from.
    pub fn modes(self) -> u8 {
        match self {
            Self::Deck9(_) => MODES.len() as u8,
            Self::Tag => 2,
            Self::Heist => 1,
        }
    }

    /// The number of the mode wished for, for `open`.
    pub fn mode(self) -> u8 {
        match self {
            Self::Deck9(mode) => MODES.iter().position(|m| *m == mode).unwrap_or(0) as u8,
            Self::Tag | Self::Heist => 0,
        }
    }

    /// Players a match needs. Where bots fill the room, one is enough.
    pub fn least(self) -> usize {
        match self {
            Self::Deck9(_) => 2,
            Self::Tag | Self::Heist => 1,
        }
    }

    /// A match that starts with mode number `mode`.
    pub fn open(self, mode: u8) -> SharedRoom {
        match self {
            Self::Deck9(_) => {
                let mode = MODES.get(usize::from(mode)).copied().unwrap_or_default();
                Arc::new(Mutex::new(Room::new(mode)))
            }
            Self::Tag => Arc::new(Mutex::new(NetRoom::<tag::Tag>::new(mode.into()))),
            Self::Heist => Arc::new(Mutex::new(NetRoom::<heist::Heist>::new(mode.into()))),
        }
    }

    /// The version and the name in a Hello; None for any other packet.
    pub fn hello(self, bytes: &[u8]) -> Option<(u16, [u8; 16])> {
        match self {
            Self::Deck9(_) => match protocol::decode(bytes)? {
                Packet::Hello { version, name } => Some((version, name)),
                _ => None,
            },
            Self::Tag | Self::Heist => match netplay::wire::decode(bytes)? {
                netplay::wire::Packet::Hello { version, name } => Some((version, name)),
                _ => None,
            },
        }
    }

    /// Whether these bytes are a packet that a client may send.
    pub fn may_send(self, bytes: &[u8]) -> bool {
        match self {
            Self::Deck9(_) => matches!(
                protocol::decode(bytes),
                Some(Packet::Hello { .. } | Packet::Inputs { .. } | Packet::Ping { .. })
            ),
            Self::Tag | Self::Heist => {
                use netplay::wire::Packet;
                matches!(
                    netplay::wire::decode(bytes),
                    Some(Packet::Hello { .. } | Packet::Inputs { .. } | Packet::Ping { .. })
                )
            }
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
    /// Gives this seat to a member of a private room. Taken already: only the connection is new.
    fn sit(&mut self, slot: usize, out: mpsc::Sender<Bytes>);
    /// A held seat stays taken though nobody is connected.
    fn hold(&mut self, slot: usize, held: bool);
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
    fn sit(&mut self, slot: usize, out: mpsc::Sender<Bytes>) {
        self.sit(slot, out);
    }
    fn hold(&mut self, slot: usize, held: bool) {
        self.hold(slot, held);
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

#[cfg(test)]
mod tests {
    use sim::mode::Mode;

    use super::Kind;

    #[test]
    fn the_path_picks_the_game_and_the_query_the_mode() {
        let king = Kind::at("/ws", Some("a=1&mode=king"));
        assert_eq!(king, Some(Kind::Deck9(Mode::King)));
        assert_eq!(Kind::at("/ws/tag", Some("mode=king")), Some(Kind::Tag));
        assert_eq!(Kind::at("/ws/heist", None), Some(Kind::Heist));
        assert_eq!(Kind::at("/ws/", None), None);
    }

    #[test]
    fn a_client_of_one_game_is_refused_in_the_room_of_another() {
        // A Hello has the same bytes in all games: only the version tells them apart.
        let deck9 = Kind::Deck9(Mode::King).version();
        let versions = [deck9, Kind::Tag.version(), Kind::Heist.version()];
        for (i, a) in versions.iter().enumerate() {
            assert!(!versions[..i].contains(a), "{versions:?}");
        }
    }
}
