//! One connection, whatever the transport: handshake, limits, and packets to and from a room.

use std::sync::Arc;
use std::time::Duration;

use axum::extract::ws::{Message, WebSocket};
use bytes::Bytes;
use sim::mode::Mode;
use sim::protocol::{MAX_PACKET, Packet, Reject, encode};
use tokio::sync::mpsc;
use tokio::time::{Instant, sleep_until, timeout};
use wtransport::error::SendDatagramError;
use wtransport::{Connection, VarInt};

use crate::game::Kind;
use crate::hub::{Hub, Seat, lock};
use crate::party::{Pass, Refused, Ticket, removed_packet};

/// For the first Hello, between valid packets, and for one send.
const TIMEOUT: Duration = Duration::from_secs(10);
/// How long a WebTransport peer has to close before the server does.
const LINGER: Duration = Duration::from_secs(1);
/// Packets per second, and the burst.
const RATE: f64 = 240.0;
/// Ignored packets (over the rate, or not a client packet) before the connection is closed.
const MAX_IGNORED: u32 = 2000;
/// The same before the Hello.
const MAX_BEFORE_HELLO: u32 = 100;
/// Packets waiting for a slow reader; further ones are dropped, so latency cannot pile up.
const QUEUE: usize = 8;

pub enum Frame {
    Data(Bytes),
    /// Transport housekeeping (WebSocket ping and pong). Counted against the sender.
    Control,
}

/// A connection.
pub enum Link {
    Ws(Box<WebSocket>),
    /// WebTransport: one packet per datagram.
    Wt(Box<Connection>),
    #[cfg(test)]
    Test {
        rx: mpsc::Receiver<Frame>,
        tx: mpsc::UnboundedSender<Bytes>,
    },
}

impl Link {
    /// `None` when the connection is over or broke the protocol (a text frame, too large). Cancel safe.
    async fn recv(&mut self) -> Option<Frame> {
        match self {
            Self::Ws(socket) => match socket.recv().await?.ok()? {
                Message::Binary(bytes) => Some(Frame::Data(bytes)),
                Message::Ping(_) | Message::Pong(_) => Some(Frame::Control),
                Message::Text(_) | Message::Close(_) => None,
            },
            Self::Wt(connection) => {
                let datagram = connection.receive_datagram().await.ok()?;
                let bytes = datagram.payload();
                (bytes.len() <= MAX_PACKET).then_some(Frame::Data(bytes))
            }
            #[cfg(test)]
            Self::Test { rx, .. } => rx.recv().await,
        }
    }

    /// False when the peer is gone or does not take the data in time.
    async fn send(&mut self, bytes: Bytes) -> bool {
        match self {
            Self::Ws(socket) => {
                let send = socket.send(Message::Binary(bytes));
                matches!(timeout(TIMEOUT, send).await, Ok(Ok(())))
            }
            // Never waits: a full queue loses its oldest datagram. Too large for this path is
            // a lost packet, not a lost peer.
            Self::Wt(connection) => matches!(
                connection.send_datagram(bytes),
                Ok(()) | Err(SendDatagramError::TooLarge)
            ),
            #[cfg(test)]
            Self::Test { tx, .. } => tx.send(bytes).is_ok(),
        }
    }

    /// Closes so that the peer still reads what was sent.
    async fn close(mut self) {
        match &mut self {
            Self::Ws(socket) => {
                let _ = timeout(TIMEOUT, socket.send(Message::Close(None))).await;
            }
            // Closing drops datagrams not yet sent, so give the peer a moment to close first.
            Self::Wt(connection) => {
                let _ = timeout(LINGER, connection.closed()).await;
                connection.close(VarInt::from_u32(0), b"");
            }
            #[cfg(test)]
            Self::Test { .. } => {}
        }
    }
}

struct Bucket {
    tokens: f64,
    at: Instant,
}

impl Bucket {
    fn full() -> Self {
        Self {
            tokens: RATE,
            at: Instant::now(),
        }
    }

    fn take(&mut self) -> bool {
        let now = Instant::now();
        let refill = now.duration_since(self.at).as_secs_f64() * RATE;
        (self.tokens, self.at) = ((self.tokens + refill).min(RATE), now);
        let ok = self.tokens >= 1.0;
        if ok {
            self.tokens -= 1.0;
        }
        ok
    }
}

/// Waits for the Hello and says whether its version is ours. Other packets may be left over from
/// the client's last connection.
async fn hello(link: &mut Link, kind: Kind) -> Option<(Bytes, bool)> {
    let first = async {
        for _ in 0..MAX_BEFORE_HELLO {
            if let Frame::Data(bytes) = link.recv().await?
                && let Some((version, _)) = kind.hello(&bytes)
            {
                return Some((bytes, version == kind.version()));
            }
        }
        None
    };
    timeout(TIMEOUT, first).await.ok()?
}

/// Every game rejects in the same bytes.
async fn reject(mut link: Link, reason: Reject) {
    let mut buf = [0; MAX_PACKET];
    let n = encode(&Packet::Reject(reason), &mut buf);
    link.send(Bytes::copy_from_slice(&buf[..n])).await;
    link.close().await;
}

/// The mode in the query of a connection's URL, `mode=king`. Infected for anything else.
pub fn mode_from(query: Option<&str>) -> Mode {
    let named = query
        .into_iter()
        .flat_map(|q| q.split('&'))
        .find_map(|pair| pair.strip_prefix("mode="));
    match named {
        Some("king") => Mode::King,
        Some("escape") => Mode::Escape,
        _ => Mode::Infected,
    }
}

/// Where a connection's packets go.
enum Place {
    Quick(Seat),
    Private(Pass),
}

impl Place {
    fn receive(&self, hub: &Arc<Hub>, bytes: &[u8]) -> bool {
        match self {
            Self::Quick(seat) => lock(&seat.room).receive(seat.slot, bytes),
            Self::Private(pass) => pass.receive(hub, bytes),
        }
    }
    fn leave(&self) {
        match self {
            Self::Quick(seat) => lock(&seat.room).leave(seat.slot),
            Self::Private(pass) => pass.leave(),
        }
    }
    /// For the log. Never the code of a private room: it is the way in.
    fn name(&self) -> (Option<u64>, usize) {
        match self {
            Self::Quick(seat) => (Some(seat.room_id), seat.slot),
            Self::Private(pass) => (None, pass.place),
        }
    }
}

/// Serves one connection until it closes, falls silent or misbehaves.
pub async fn run(mut link: Link, hub: &Arc<Hub>, kind: Kind, ticket: Option<Ticket>) {
    let Some((first, current)) = hello(&mut link, kind).await else {
        return link.close().await;
    };
    if !current {
        return reject(link, Reject::Version).await;
    }
    let (out, mut queue) = mpsc::channel(QUEUE);
    let place = match ticket {
        None => hub.join(kind, out).map(Place::Quick).ok_or(Refused::Full),
        Some(ticket) => hub.enter(kind, &ticket, out).map(Place::Private),
    };
    let place = match place {
        Ok(place) => place,
        Err(Refused::Full) => return reject(link, Reject::Full).await,
        Err(Refused::Removed) => {
            link.send(removed_packet()).await;
            return link.close().await;
        }
    };
    place.receive(hub, &first);
    let (room, slot) = place.name();
    tracing::info!(room, slot, "joined");

    let mut bucket = Bucket::full();
    bucket.take(); // the Hello
    let mut ignored = 0;
    let mut deadline = Instant::now() + TIMEOUT;
    while ignored < MAX_IGNORED {
        tokio::select! {
            () = sleep_until(deadline) => break,
            bytes = queue.recv() => {
                let Some(bytes) = bytes else { break };
                if !link.send(bytes).await {
                    break;
                }
            }
            frame = link.recv() => {
                let bytes = match frame {
                    Some(Frame::Data(bytes)) => Some(bytes),
                    Some(Frame::Control) => None,
                    None => break,
                };
                let allowed = bucket.take();
                let taken = bytes
                    .filter(|_| allowed)
                    .is_some_and(|bytes| place.receive(hub, &bytes));
                if taken {
                    deadline = Instant::now() + TIMEOUT;
                } else {
                    ignored += 1;
                }
            }
        }
    }
    // `queue` is still open here, so the slot cannot have passed to someone else.
    place.leave();
    tracing::info!(room, slot, "left");
    link.close().await;
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use bytes::Bytes;
    use sim::mode::Mode;
    use sim::protocol::{MAX_PACKET, Packet, Reject, VERSION, decode, encode};
    use tokio::sync::mpsc;
    use tokio::task::JoinHandle;
    use tokio::time::{Instant, sleep};

    use super::{Bucket, Frame, Link, mode_from, run};
    use crate::game::Kind;
    use crate::hub::Hub;

    struct Peer {
        to: mpsc::Sender<Frame>,
        from: mpsc::UnboundedReceiver<Bytes>,
        task: JoinHandle<()>,
    }

    fn connect(hub: &Arc<Hub>) -> Peer {
        let (to, rx) = mpsc::channel(64);
        let (tx, from) = mpsc::unbounded_channel();
        let hub = Arc::clone(hub);
        let task = tokio::spawn(async move {
            run(
                Link::Test { rx, tx },
                &hub,
                Kind::Deck9(Mode::default()),
                None,
            )
            .await
        });
        Peer { to, from, task }
    }

    impl Peer {
        async fn send(&self, packet: Packet) -> bool {
            let mut buf = [0; MAX_PACKET];
            let n = encode(&packet, &mut buf);
            self.raw(&buf[..n]).await
        }
        async fn raw(&self, bytes: &[u8]) -> bool {
            let frame = Frame::Data(Bytes::copy_from_slice(bytes));
            self.to.send(frame).await.is_ok()
        }
        async fn recv(&mut self) -> Option<Packet> {
            self.from.recv().await.map(|b| decode(&b).unwrap())
        }
        /// Seconds of tokio time until the server drops the connection.
        async fn dropped_after(self) -> u64 {
            let start = Instant::now();
            self.task.await.unwrap();
            start.elapsed().as_secs()
        }
    }

    const HELLO: Packet = Packet::Hello {
        version: VERSION,
        name: [0; 16],
    };

    #[test]
    fn the_mode_comes_from_the_query() {
        for (query, mode) in [
            (None, Mode::Infected),
            (Some("mode=king"), Mode::King),
            (Some("a=1&mode=escape"), Mode::Escape),
            (Some("mode=chess&mode=king"), Mode::Infected),
        ] {
            assert_eq!(mode_from(query), mode, "{query:?}");
        }
    }

    #[tokio::test(start_paused = true)]
    async fn silence_drops_before_and_after_hello_and_frees_the_seat() {
        let hub = Hub::new(1, None);
        assert_eq!(connect(&hub).dropped_after().await, 10);
        let mut peer = connect(&hub);
        assert!(peer.send(HELLO).await);
        assert!(matches!(peer.recv().await, Some(Packet::Welcome { .. })));
        sleep(Duration::from_secs(8)).await;
        assert!(peer.send(Packet::Ping { stamp: 1 }).await);
        assert!(peer.raw(&[0xff]).await, "garbage does not keep it alive");
        assert_eq!(peer.dropped_after().await, 10);
        sleep(Duration::from_millis(100)).await;
        assert_eq!(hub.room_count(), 0);
    }

    #[tokio::test(start_paused = true)]
    async fn hello_must_come_first_with_the_right_version() {
        let hub = Hub::new(1, None);
        let peer = connect(&hub);
        for _ in 0..100 {
            peer.send(Packet::Ping { stamp: 1 }).await;
        }
        assert_eq!(peer.dropped_after().await, 0);
        let mut late = connect(&hub);
        late.send(Packet::Ping { stamp: 1 }).await;
        late.send(HELLO).await;
        assert!(matches!(late.recv().await, Some(Packet::Welcome { .. })));
        drop(late);
        sleep(Duration::from_millis(100)).await;
        let mut old = connect(&hub);
        old.send(Packet::Hello {
            version: VERSION + 1,
            name: [0; 16],
        })
        .await;
        assert_eq!(old.recv().await, Some(Packet::Reject(Reject::Version)));
        assert_eq!(old.recv().await, None);
        assert_eq!(hub.room_count(), 0);
    }

    #[tokio::test(start_paused = true)]
    async fn a_full_server_says_so() {
        let hub = Hub::new(1, None);
        let _seats: Vec<_> = (0..8)
            .map(|_| {
                let (tx, rx) = mpsc::channel(8);
                (hub.join(Kind::Deck9(Mode::default()), tx), rx)
            })
            .collect();
        let mut peer = connect(&hub);
        peer.send(HELLO).await;
        assert_eq!(peer.recv().await, Some(Packet::Reject(Reject::Full)));
    }

    #[tokio::test(start_paused = true)]
    async fn the_bucket_allows_a_burst_then_refills_at_the_rate() {
        let mut bucket = Bucket::full();
        let mut burst = |n: u32| (0..n).filter(|_| bucket.take()).count();
        assert_eq!(burst(1000), 240);
        sleep(Duration::from_millis(500)).await;
        assert_eq!(burst(1000), 120);
        sleep(Duration::from_secs(60)).await;
        assert_eq!(burst(1000), 240);
    }

    #[tokio::test(start_paused = true)]
    async fn floods_and_garbage_are_closed_after_2000_ignored_packets() {
        let hub = Hub::new(1, None);
        for packet in [&[0u8][..], &[0x03, 0, 0, 0, 0]] {
            let peer = connect(&hub);
            peer.send(HELLO).await;
            let mut sent = 0;
            while sent < 5000 && peer.raw(packet).await {
                sent += 1;
            }
            assert!((2000..2400).contains(&sent), "{sent}");
            assert_eq!(peer.dropped_after().await, 0);
        }
    }
}
