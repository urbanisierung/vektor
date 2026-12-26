//! A room of a `netplay` game: moves bytes between its players and `netplay::room::Room`.

use bytes::Bytes;
use netplay::room::Room;
use netplay::wire::{MAX_PACKET, Name, Packet, decode, encode};
use netplay::{Game, MAX_SEATS, TICK_HZ};
use tokio::sync::mpsc;

use crate::game::AnyRoom;
use crate::room::{RENAME_EVERY, clean};

struct Player {
    out: mpsc::Sender<Bytes>,
    name: Name,
    /// Has said Hello.
    greeted: bool,
    /// Keeps the seat without a connection.
    held: bool,
}

impl Player {
    /// A full queue drops the packet: a slow reader must not hold up the room.
    fn send(&self, bytes: &[u8]) {
        if !bytes.is_empty() {
            let _ = self.out.try_send(Bytes::copy_from_slice(bytes));
        }
    }
}

pub struct NetRoom<G: Game> {
    room: Box<Room<G>>,
    players: [Option<Player>; MAX_SEATS],
    /// A name changed since the last Names packet.
    renamed: bool,
    /// Tick of the last Names packet.
    named_at: u32,
}

/// Which match a room starts with, so that not every room plays the same one.
fn seed() -> u32 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.subsec_nanos())
}

impl<G: Game> NetRoom<G> {
    /// `options`: the game's, 0 for its usual match.
    pub fn new(options: u32) -> Self {
        Self {
            room: Box::new(Room::with_options(seed(), options)),
            players: Default::default(),
            renamed: false,
            named_at: 0,
        }
    }

    fn send_names(&mut self) {
        (self.renamed, self.named_at) = (false, self.room.tick);
        let mut names = [[0; 16]; MAX_SEATS];
        for (seat, name) in names.iter_mut().enumerate() {
            if let Some(player) = &self.players[seat] {
                *name = player.name;
            } else if self.room.is_bot(seat) {
                *name = netplay::client::pad(G::bot_name(seat));
            }
        }
        let mut buf = [0; MAX_PACKET];
        let n = encode(&Packet::Names(names), &mut buf);
        for player in self.players.iter().flatten() {
            player.send(&buf[..n]);
        }
    }
}

impl<G: Game + Send> AnyRoom for NetRoom<G>
where
    G::Level: Send,
    G::Bots: Send,
{
    fn len(&self) -> usize {
        self.players.iter().flatten().count()
    }

    fn join(&mut self, out: mpsc::Sender<Bytes>) -> Option<usize> {
        self.purge();
        let seat = self.room.join()?;
        self.players[seat] = Some(Player {
            out,
            name: [0; 16],
            greeted: false,
            held: false,
        });
        Some(seat)
    }

    fn sit(&mut self, seat: usize, out: mpsc::Sender<Bytes>) {
        self.room.sit(seat);
        let name = self.players[seat].as_ref().map(|p| p.name);
        self.players[seat] = Some(Player {
            out,
            name: name.unwrap_or_default(),
            greeted: false,
            held: false,
        });
    }

    fn hold(&mut self, seat: usize, held: bool) {
        if let Some(player) = &mut self.players[seat] {
            player.held = held;
        }
    }

    fn leave(&mut self, seat: usize) {
        if self.players.get_mut(seat).and_then(Option::take).is_some() {
            self.room.leave(seat);
            self.send_names();
        }
    }

    fn dismiss(&mut self) {
        self.players = Default::default();
    }

    fn purge(&mut self) {
        for seat in 0..MAX_SEATS {
            if self.players[seat]
                .as_ref()
                .is_some_and(|p| !p.held && p.out.is_closed())
            {
                self.leave(seat);
            }
        }
    }

    fn receive(&mut self, seat: usize, bytes: &[u8]) -> bool {
        let tick = self.room.tick;
        let Some(Some(player)) = self.players.get_mut(seat) else {
            return false;
        };
        let mut first = false;
        let reply = match decode(bytes) {
            Some(Packet::Hello { version, name }) if version == G::VERSION => {
                let name = clean(&name);
                first = !player.greeted;
                // Renames wait for `tick`, so that a client cannot flood the room.
                self.renamed |= name != player.name;
                (player.name, player.greeted) = (name, true);
                Packet::Welcome {
                    version,
                    seat: seat as u8,
                    tick,
                }
            }
            Some(Packet::Ping { stamp }) => Packet::Pong { stamp, tick },
            Some(Packet::Inputs {
                tick,
                ack,
                behind,
                len,
                inputs,
            }) => {
                let inputs = &inputs[..usize::from(len)];
                self.room.inputs(seat, tick, ack, behind, inputs);
                return true;
            }
            _ => return false,
        };
        let mut buf = [0; MAX_PACKET];
        let n = encode(&reply, &mut buf);
        player.send(&buf[..n]);
        if first {
            self.send_names();
        }
        true
    }

    fn tick(&mut self) {
        self.purge();
        self.room.step();
        if self.room.snapshot_due() {
            let mut buf = [0; MAX_PACKET];
            for (seat, player) in self.players.iter().enumerate() {
                if let Some(player) = player {
                    let n = self.room.snapshot(seat, &mut buf);
                    player.send(&buf[..n]);
                }
            }
        }
        // Again every second: datagrams can be lost.
        let tick = self.room.tick;
        let due = self.renamed && tick.wrapping_sub(self.named_at) >= RENAME_EVERY;
        if due || tick.is_multiple_of(TICK_HZ) {
            self.send_names();
        }
    }

    #[cfg(test)]
    fn now(&self) -> u32 {
        self.room.tick
    }
}

#[cfg(test)]
mod tests {
    use bytes::Bytes;
    use netplay::wire::MAX_PACKET;
    use netplay::{Client, Game, Input};
    use tokio::sync::mpsc;

    use super::NetRoom;
    use crate::game::AnyRoom;

    /// Two clients and a room of a real game, over queues without delay.
    fn plays<G: Game + Send>()
    where
        G::Level: Send,
        G::Bots: Send,
    {
        let mut room = NetRoom::<G>::new(0);
        let mut seats: Vec<(usize, mpsc::Receiver<Bytes>, Client<G>)> = (0..2)
            .map(|i| {
                let (tx, rx) = mpsc::channel(64);
                let mut client = Client::new();
                client.name[0] = b'A' + i;
                (room.join(tx).unwrap(), rx, client)
            })
            .collect();
        let mut buf = [0; MAX_PACKET];
        for _ in 0..600 {
            for (seat, rx, client) in &mut seats {
                while let Ok(bytes) = rx.try_recv() {
                    client.receive(&bytes);
                }
                client.step(Input {
                    y: 127,
                    ..Input::default()
                });
                loop {
                    let n = client.transmit(&mut buf);
                    if n == 0 {
                        break;
                    }
                    assert!(room.receive(*seat, &buf[..n]));
                }
            }
            room.tick();
        }
        for (seat, _, client) in &seats {
            assert!(client.online, "{:?}", client.rejected);
            assert_eq!(client.seat, *seat);
            assert!(client.correction().length() < 1e-3);
            assert_eq!(client.names[seats[0].0][0], b'A');
            assert_eq!(client.names[seats[1].0][0], b'B');
        }
        let bots = G::FILL.saturating_sub(2);
        let named = seats[0].2.names.iter().filter(|n| n[0] != 0).count();
        assert_eq!(named, 2 + bots);
        drop(seats);
        room.tick();
        assert!(room.is_empty());
    }

    #[test]
    fn two_clients_play_tag() {
        plays::<tag::Tag>();
    }

    #[test]
    fn two_clients_play_heist() {
        plays::<heist::Heist>();
    }
}
