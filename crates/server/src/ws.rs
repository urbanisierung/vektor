//! `GET /ws?mode=king` and the other games' paths under it: the origin check, the connection limits and the upgrade.

use std::sync::Arc;

use axum::Extension;
use axum::extract::State;
use axum::extract::ws::WebSocketUpgrade;
use axum::http::{HeaderMap, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use sim::MAX_CARS;
use sim::protocol::MAX_PACKET;
use tokio::sync::Semaphore;

use crate::config::DEFAULT_MAX_PER_ADDRESS;
use crate::game::Kind;
use crate::hub::Hub;
use crate::party::Ticket;
use crate::peers::{Peer, Peers};
use crate::session::{self, Link};
use crate::sfu::Sfu;

/// Connections allowed beyond the seats, so a full server can still say it is full.
const SPARE: usize = 64;

/// What the route shares between connections.
#[derive(Clone)]
pub struct Net {
    pub(crate) hub: Arc<Hub>,
    /// Connections of either transport.
    pub(crate) limit: Arc<Semaphore>,
    /// Connections of either transport, per client address.
    pub(crate) peers: Arc<Peers>,
    pub(crate) origins: Option<Arc<[String]>>,
    /// The body of `GET /ws/info`.
    info: Arc<str>,
}

impl Net {
    /// `origins`: the exact `Origin` values to accept; `None` means same host only.
    pub fn new(max_rooms: usize, origins: Option<Vec<String>>, voice: Option<Sfu>) -> Self {
        Self {
            hub: Hub::new(max_rooms, voice),
            limit: Arc::new(Semaphore::new(max_rooms * MAX_CARS + SPARE)),
            peers: Arc::new(Peers::new(DEFAULT_MAX_PER_ADDRESS, None)),
            origins: origins.map(Into::into),
            info: r#"{"webTransport":null}"#.into(),
        }
    }

    /// Tells clients where WebTransport is. `hash`: SHA-256 of a self-signed certificate.
    pub fn advertise(&mut self, port: u16, hash: Option<[u8; 32]>) {
        let hash = hash.map_or_else(
            || "null".to_owned(),
            |h| format!("\"{}\"", STANDARD.encode(h)),
        );
        self.info = format!(r#"{{"webTransport":{{"port":{port},"hash":{hash}}}}}"#).into();
    }
}

/// A request without `Origin` does not come from a browser, so there is no user to protect.
/// `any_port`: without a list compare hostnames only, for a transport on a port of its own.
pub(crate) fn origin_allowed(
    list: Option<&[String]>,
    origin: Option<&str>,
    host: Option<&str>,
    any_port: bool,
) -> bool {
    let Some(origin) = origin else { return true };
    if let Some(list) = list {
        return list.iter().any(|allowed| allowed == origin);
    }
    let authority = origin.split_once("://").map(|(_, rest)| rest);
    let part = |a| if any_port { hostname(a) } else { a };
    matches!((authority, host), (Some(a), Some(h)) if part(a).eq_ignore_ascii_case(part(h)))
}

/// `host[:port]` without the port; an IPv6 address keeps its brackets.
fn hostname(authority: &str) -> &str {
    match authority.rsplit_once(':') {
        Some((host, port)) if port.bytes().all(|b| b.is_ascii_digit()) => host,
        _ => authority,
    }
}

pub async fn info(State(net): State<Net>) -> impl IntoResponse {
    let headers = [
        (header::CONTENT_TYPE, "application/json"),
        (header::CACHE_CONTROL, "no-store"),
        // The page can live on another host.
        (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
    ];
    (headers, String::from(&*net.info))
}

pub async fn upgrade(
    State(net): State<Net>,
    Extension(Peer(peer)): Extension<Peer>,
    uri: Uri,
    headers: HeaderMap,
    upgrade: WebSocketUpgrade,
) -> Response {
    let Some(kind) = Kind::at(uri.path(), uri.query()) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let Ok(ticket) = Ticket::from_query(uri.query()) else {
        return StatusCode::BAD_REQUEST.into_response();
    };
    // A header that is not text matches nothing.
    let text = |name| headers.get(name).map(|v| v.to_str().unwrap_or(""));
    let (origin, host) = (text(header::ORIGIN), text(header::HOST));
    if !origin_allowed(net.origins.as_deref(), origin, host, false) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(place) = net.peers.enter(net.peers.client(&headers, peer)) else {
        return StatusCode::TOO_MANY_REQUESTS.into_response();
    };
    let Ok(permit) = Arc::clone(&net.limit).try_acquire_owned() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    upgrade
        .max_message_size(MAX_PACKET)
        .max_frame_size(MAX_PACKET)
        // The default buffers 128 KiB per connection for packets of at most MAX_PACKET.
        .read_buffer_size(4 * MAX_PACKET)
        .max_write_buffer_size(64 * 1024)
        .write_buffer_size(0)
        .on_upgrade(move |socket| async move {
            session::run(Link::Ws(Box::new(socket)), &net.hub, kind, ticket).await;
            drop((permit, place));
        })
}

#[cfg(test)]
mod tests {
    use std::future::pending;
    use std::sync::Arc;
    use std::time::Duration;

    use axum::http::{HeaderName, HeaderValue};
    use futures_util::{SinkExt, StreamExt};
    use sim::input::Input;
    use sim::protocol::{MAX_INPUTS, MAX_PACKET, Packet, VERSION, decode, encode};
    use tokio::net::{TcpListener, TcpStream};
    use tokio_tungstenite::tungstenite::client::IntoClientRequest;
    use tokio_tungstenite::tungstenite::{Error, Message};
    use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

    use super::{Net, Peers, origin_allowed};

    fn allowed(list: Option<&[&str]>, origin: Option<&str>, host: &str) -> bool {
        let list: Option<Vec<String>> = list.map(|l| l.iter().map(|s| (*s).to_owned()).collect());
        origin_allowed(list.as_deref(), origin, Some(host), false)
    }

    #[test]
    fn without_a_list_the_origin_must_match_the_host() {
        assert!(allowed(None, None, "a.test"));
        assert!(allowed(None, Some("https://a.test"), "a.test"));
        assert!(allowed(None, Some("http://a.test:81"), "a.test:81"));
        assert!(!allowed(None, Some("http://a.test:81"), "a.test"));
        assert!(!allowed(None, Some("https://evil.test"), "a.test"));
        assert!(!allowed(None, Some("null"), "a.test"));
        assert!(!allowed(None, Some("a.test"), "a.test"));
    }

    #[test]
    fn with_any_port_only_the_hostname_counts() {
        let ok = |origin, host| origin_allowed(None, Some(origin), Some(host), true);
        assert!(ok("https://a.test", "A.test:4433"));
        assert!(ok("http://127.0.0.1:8080", "127.0.0.1:4433"));
        assert!(ok("http://[::1]:8080", "[::1]:4433"));
        assert!(!ok("http://[::1]:8080", "[::2]:4433"));
        assert!(!ok("https://a.test.evil", "a.test:4433"));
        assert!(!ok("https://evil.test:4433", "a.test:4433"));
        assert!(!ok("null", "a.test:4433"));
        let list = ["https://a.test".to_owned()];
        let listed = |origin| origin_allowed(Some(&list), Some(origin), Some("a.test:1"), true);
        assert!(listed("https://a.test"));
        assert!(!listed("http://a.test"));
    }

    #[test]
    fn a_list_is_matched_exactly() {
        let list: &[&str] = &["https://a.test", "https://b.test"];
        assert!(allowed(Some(list), Some("https://b.test"), "x"));
        assert!(allowed(Some(list), None, "x"));
        assert!(!allowed(
            Some(list),
            Some("https://a.test.evil"),
            "a.test.evil"
        ));
        assert!(!allowed(Some(list), Some("http://a.test"), "a.test"));
    }

    async fn serve(net: Net) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let app = crate::app::router(None, None, net);
        let limits = crate::serve::Limits::new(100);
        tokio::spawn(crate::serve::serve(listener, app, limits, pending()));
        format!("ws://{addr}/ws")
    }

    type Client = WebSocketStream<MaybeTlsStream<TcpStream>>;

    async fn send(client: &mut Client, packet: Packet) {
        let mut buf = [0; MAX_PACKET];
        let n = encode(&packet, &mut buf);
        let message = Message::binary(buf[..n].to_vec());
        client.send(message).await.unwrap();
    }

    async fn recv(client: &mut Client) -> Option<Packet> {
        match client.next().await? {
            Ok(Message::Binary(b)) => decode(&b),
            _ => None,
        }
    }

    async fn status(request: impl IntoClientRequest + Unpin) -> u16 {
        match connect_async(request).await {
            Err(Error::Http(response)) => response.status().as_u16(),
            Ok(_) => 101,
            Err(e) => panic!("{e}"),
        }
    }

    #[tokio::test]
    async fn hello_welcome_inputs_snapshot_over_a_socket() {
        let url = serve(Net::new(1, None, None)).await;
        let (mut client, _) = connect_async(&url).await.unwrap();
        let hello = Packet::Hello {
            version: VERSION,
            name: [0; 16],
        };
        send(&mut client, hello).await;
        let Some(Packet::Welcome { slot, tick, .. }) = recv(&mut client).await else {
            panic!("no welcome");
        };
        let input = Input {
            throttle: 255,
            ..Input::default()
        };
        let inputs = Packet::Inputs {
            tick: tick + 20,
            ack: 0,
            len: 1,
            inputs: [input; MAX_INPUTS],
        };
        send(&mut client, inputs).await;
        loop {
            let s = match recv(&mut client).await {
                Some(Packet::Snapshot(s)) => s,
                Some(Packet::Names { .. }) => continue,
                _ => panic!("no snapshot"),
            };
            if s.input_tick == tick + 20 {
                assert_eq!(s.inputs[usize::from(slot)], input);
                break;
            }
            assert!(s.tick < tick + 20);
        }
        // Text is not part of the protocol.
        client.send(Message::text("hi")).await.unwrap();
        while recv(&mut client).await.is_some() {}
    }

    #[tokio::test]
    async fn oversized_messages_close_the_connection() {
        let url = serve(Net::new(1, None, None)).await;
        let (mut client, _) = connect_async(&url).await.unwrap();
        let big = Message::binary(vec![1; MAX_PACKET + 1]);
        client.send(big).await.unwrap();
        assert_eq!(recv(&mut client).await, None);
    }

    #[tokio::test]
    async fn foreign_origins_get_403_and_a_full_server_503() {
        let net = Net::new(1, None, None);
        let limit = net.limit.clone();
        let url = serve(net).await;
        let mut request = url.as_str().into_client_request().unwrap();
        let foreign = HeaderValue::from_static("https://evil.test");
        request.headers_mut().insert("origin", foreign);
        assert_eq!(status(request).await, 403);
        assert_eq!(limit.available_permits(), 72);
        let _all = limit.acquire_many_owned(72).await.unwrap();
        assert_eq!(status(url.as_str()).await, 503);
    }

    #[tokio::test]
    async fn one_address_gets_429_over_its_limit_until_a_session_ends() {
        let mut net = Net::new(1, None, None);
        let header = HeaderName::from_static("x-client");
        net.peers = Arc::new(Peers::new(1, Some(header)));
        let limit = net.limit.clone();
        let url = serve(net).await;
        let from = |address: &'static str| {
            let mut request = url.as_str().into_client_request().unwrap();
            let address = HeaderValue::from_static(address);
            request.headers_mut().insert("x-client", address);
            request
        };
        let (first, _) = connect_async(from("192.0.2.1")).await.unwrap();
        assert_eq!(status(from("192.0.2.1")).await, 429);
        assert_eq!(limit.available_permits(), 71);
        let (_other, _) = connect_async(from("192.0.2.2")).await.unwrap();
        // Without the header this is loopback, which has no limit.
        let _local = [
            connect_async(&url).await.unwrap(),
            connect_async(&url).await.unwrap(),
        ];
        drop(first);
        for _ in 0..500 {
            if status(from("192.0.2.1")).await == 101 {
                return;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        panic!("the place was not given back");
    }
}
