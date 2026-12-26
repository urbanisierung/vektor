//! WebTransport: the UDP endpoint; each datagram carries one protocol packet.

use std::future::Future;
use std::sync::Arc;
use std::time::Duration;

use sim::protocol::MAX_PACKET;
use tokio::time::timeout;
use wtransport::config::IpBindConfig;
use wtransport::endpoint::IncomingSession;
use wtransport::endpoint::endpoint_side::Server;
use wtransport::quinn::TransportConfig;
use wtransport::quinn::rustls;
use wtransport::{Connection, Endpoint, Identity, ServerConfig, VarInt};

use crate::config::WtConfig;
use crate::game::Kind;
use crate::party::Ticket;
use crate::session::{self, Link};
use crate::ws::{Net, origin_allowed};

/// For the QUIC handshake and the session request.
const HANDSHAKE: Duration = Duration::from_secs(10);
/// For the close to reach the peers at shutdown.
const DRAIN: Duration = Duration::from_secs(1);

/// A bound endpoint, not yet accepting.
pub struct WebTransport {
    endpoint: Endpoint<Server>,
    port: u16,
    hash: Option<[u8; 32]>,
}

/// Small buffers and few streams: clients only send datagrams, and late ones are worthless.
fn transport() -> TransportConfig {
    let mut config = TransportConfig::default();
    config
        // HTTP/3 control and QPACK streams, and the session request.
        .max_concurrent_uni_streams(8u32.into())
        .max_concurrent_bidi_streams(4u32.into())
        .receive_window((64 * 1024u32).into())
        .datagram_receive_buffer_size(Some(64 * MAX_PACKET))
        .datagram_send_buffer_size(8 * MAX_PACKET);
    config
}

/// `wtransport` panics on a key that does not belong to the certificate, so ask rustls first.
fn check_pair(identity: &Identity) -> Result<(), String> {
    use rustls::pki_types::{CertificateDer, PrivateKeyDer};

    let chain = identity.certificate_chain().as_slice().iter();
    let chain = chain.map(|c| CertificateDer::from(c.der().to_vec()));
    let key = PrivateKeyDer::try_from(identity.private_key().secret_der().to_vec())?;
    #[allow(deprecated)] // the provider `wtransport` itself uses; it only reads the key here
    let provider = Arc::new(rustls::crypto::ring::default_provider());
    rustls::ServerConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(|e| e.to_string())?
        .with_no_client_auth()
        .with_single_cert(chain.collect(), key)
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Loads or makes the certificate and binds the UDP port.
pub async fn bind(config: &WtConfig) -> Result<WebTransport, String> {
    let identity = match &config.pem {
        Some((cert, key)) => Identity::load_pemfiles(cert, key)
            .await
            .map_err(|e| format!("cannot load WT_CERT and WT_KEY: {e}"))?,
        None => {
            tracing::warn!("self-signed WebTransport certificate, for local use only");
            // ECDSA P-256, valid 14 days: what browsers accept by hash.
            Identity::self_signed(["localhost", "127.0.0.1", "::1"])
                .map_err(|e| format!("cannot make a certificate: {e}"))?
        }
    };
    check_pair(&identity).map_err(|e| format!("cannot use WT_CERT and WT_KEY: {e}"))?;
    let hash = match (&config.pem, identity.certificate_chain().as_slice()) {
        (None, [certificate, ..]) => Some(*certificate.hash().as_ref()),
        _ => None,
    };
    let open = |ip| {
        let server = ServerConfig::builder()
            .with_bind_config(ip, config.port)
            .with_custom_transport(identity.clone_identity(), transport())
            .build();
        Endpoint::server(server)
    };
    let endpoint = open(IpBindConfig::InAddrAnyDual)
        .or_else(|_| open(IpBindConfig::InAddrAnyV4))
        .map_err(|e| format!("cannot bind UDP port {}: {e}", config.port))?;
    let port = endpoint.local_addr().map_err(|e| e.to_string())?.port();
    Ok(WebTransport {
        endpoint,
        port,
        hash,
    })
}

impl WebTransport {
    pub fn port(&self) -> u16 {
        self.port
    }

    /// SHA-256 of the certificate, if it is self-signed.
    pub fn hash(&self) -> Option<[u8; 32]> {
        self.hash
    }

    /// Accepts sessions until `stop` resolves, then closes the endpoint.
    pub async fn serve(self, net: Net, stop: impl Future<Output = ()>) {
        tokio::pin!(stop);
        loop {
            let incoming = tokio::select! {
                () = &mut stop => break,
                incoming = self.endpoint.accept() => incoming,
            };
            // A spoofed source address must not take a connection permit.
            if !incoming.remote_address_validated() {
                incoming.retry();
                continue;
            }
            // Always the UDP peer: no HTTP proxy is on this path, so a header would be the client's claim.
            let Some(place) = net.peers.enter(incoming.remote_address().ip()) else {
                incoming.refuse();
                continue;
            };
            let Ok(permit) = Arc::clone(&net.limit).try_acquire_owned() else {
                incoming.refuse();
                continue;
            };
            let net = net.clone();
            tokio::spawn(async move {
                if let Ok(Some((connection, kind, ticket))) =
                    timeout(HANDSHAKE, handshake(incoming, &net)).await
                {
                    session::run(Link::Wt(Box::new(connection)), &net.hub, kind, ticket).await;
                }
                drop((permit, place));
            });
        }
        self.endpoint.close(VarInt::from_u32(0), b"");
        let _ = timeout(DRAIN, self.endpoint.wait_idle()).await;
    }
}

async fn handshake(
    incoming: IncomingSession,
    net: &Net,
) -> Option<(Connection, Kind, Option<Ticket>)> {
    let request = incoming.await.ok()?;
    let (path, query) = match request.path().split_once('?') {
        Some((path, query)) => (path, Some(query)),
        None => (request.path(), None),
    };
    let (Some(kind), Ok(ticket)) = (Kind::at(path, query), Ticket::from_query(query)) else {
        request.not_found().await;
        return None;
    };
    let (origin, host) = (request.origin(), Some(request.authority()));
    if !origin_allowed(net.origins.as_deref(), origin, host, true) {
        request.forbidden().await;
        return None;
    }
    Some((request.accept().await.ok()?, kind, ticket))
}

#[cfg(test)]
mod tests {
    use std::net::Ipv4Addr;
    use std::sync::Arc;
    use std::time::Duration;

    use sim::input::Input;
    use sim::protocol::{MAX_INPUTS, MAX_PACKET, Packet, Reject, VERSION, decode, encode};
    use tokio::sync::oneshot;
    use tokio::time::timeout;
    use wtransport::endpoint::ConnectOptions;
    use wtransport::tls::Sha256Digest;
    use wtransport::{ClientConfig, Connection, Endpoint, Identity};

    use super::{WebTransport, bind};
    use crate::config::WtConfig;
    use crate::peers::Peers;
    use crate::ws::Net;

    struct Server {
        port: u16,
        hash: [u8; 32],
        stop: oneshot::Sender<()>,
        task: tokio::task::JoinHandle<()>,
    }

    async fn server() -> Server {
        server_with(Net::new(1, None, None)).await
    }

    async fn server_with(net: Net) -> Server {
        let config = WtConfig { port: 0, pem: None };
        let wt: WebTransport = bind(&config).await.unwrap();
        let (port, hash) = (wt.port(), wt.hash().unwrap());
        let (stop, stopped) = oneshot::channel::<()>();
        let task = tokio::spawn(wt.serve(net, async {
            let _ = stopped.await;
        }));
        Server {
            port,
            hash,
            stop,
            task,
        }
    }

    impl Server {
        async fn connect(&self, path: &str, origin: Option<&str>) -> Option<Connection> {
            let config = ClientConfig::builder()
                .with_bind_address((Ipv4Addr::LOCALHOST, 0).into())
                .with_server_certificate_hashes([Sha256Digest::new(self.hash)])
                .build();
            let url = format!("https://127.0.0.1:{}{path}", self.port);
            let mut options = ConnectOptions::builder(url);
            if let Some(origin) = origin {
                options = options.add_header("origin", origin);
            }
            let endpoint = Endpoint::client(config).unwrap();
            let connect = endpoint.connect(options.build());
            timeout(Duration::from_secs(5), connect).await.unwrap().ok()
        }
    }

    fn send(connection: &Connection, packet: &Packet) {
        let mut buf = [0; MAX_PACKET];
        let n = encode(packet, &mut buf);
        connection.send_datagram(&buf[..n]).unwrap();
    }

    async fn recv(connection: &Connection) -> Packet {
        let datagram = timeout(Duration::from_secs(5), connection.receive_datagram());
        decode(&datagram.await.unwrap().unwrap()).unwrap()
    }

    #[tokio::test]
    async fn hello_welcome_inputs_snapshot_over_datagrams() {
        let server = server().await;
        let client = server
            .connect("/ws?mode=king", Some("http://127.0.0.1:8080"))
            .await
            .unwrap();
        let hello = Packet::Hello {
            version: VERSION,
            name: [0; 16],
        };
        send(&client, &hello);
        let Packet::Welcome { slot, tick, .. } = recv(&client).await else {
            panic!("no welcome");
        };
        let input = Input {
            throttle: 255,
            ..Input::default()
        };
        send(
            &client,
            &Packet::Inputs {
                tick: tick + 20,
                ack: 0,
                len: 1,
                inputs: [input; MAX_INPUTS],
            },
        );
        loop {
            let s = match recv(&client).await {
                Packet::Snapshot(s) => s,
                Packet::Names { .. } => continue,
                _ => panic!("no snapshot"),
            };
            if s.input_tick == tick + 20 {
                assert_eq!(s.inputs[usize::from(slot)], input);
                break;
            }
            assert!(s.tick < tick + 20);
        }
        // Shutdown closes the endpoint, and with it the connection.
        server.stop.send(()).unwrap();
        let wait = Duration::from_secs(5);
        timeout(wait, server.task).await.unwrap().unwrap();
        timeout(wait, client.closed()).await.unwrap();
    }

    #[tokio::test]
    async fn sessions_over_the_address_limit_are_refused() {
        let mut net = Net::new(1, None, None);
        net.peers = Arc::new(Peers::counting_loopback(1));
        // The other transport uses the same count.
        let elsewhere = net.peers.enter(Ipv4Addr::LOCALHOST.into()).unwrap();
        let server = server_with(net).await;
        assert!(server.connect("/ws", None).await.is_none());
        drop(elsewhere);
        let first = server.connect("/ws", None).await.unwrap();
        assert!(server.connect("/ws", None).await.is_none());
        first.close(0u32.into(), b"");
        timeout(Duration::from_secs(5), async {
            while server.connect("/ws", None).await.is_none() {}
        })
        .await
        .expect("the place was not given back");
    }

    #[tokio::test]
    async fn a_reject_arrives_before_the_close() {
        let server = server().await;
        let client = server.connect("/ws", None).await.unwrap();
        let old = Packet::Hello {
            version: VERSION + 1,
            name: [0; 16],
        };
        send(&client, &old);
        assert_eq!(recv(&client).await, Packet::Reject(Reject::Version));
        let closed = timeout(Duration::from_secs(5), client.closed());
        closed.await.unwrap();
    }

    #[tokio::test]
    async fn a_key_of_another_certificate_is_an_error() {
        let dir = std::env::temp_dir().join(format!("wt-pair-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let (cert, key) = (dir.join("cert.pem"), dir.join("key.pem"));
        let identity = || Identity::self_signed(["localhost"]).unwrap();
        let chain = identity().certificate_chain().clone();
        chain.store_pemfile(&cert).await.unwrap();
        let other = identity().private_key().clone_key();
        other.store_secret_pemfile(&key).await.unwrap();
        let config = WtConfig {
            port: 0,
            pem: Some((cert, key)),
        };
        let error = bind(&config).await.err().unwrap();
        std::fs::remove_dir_all(&dir).unwrap();
        assert!(error.contains("WT_KEY"), "{error}");
    }

    #[tokio::test]
    async fn other_paths_and_foreign_origins_are_refused() {
        let server = server().await;
        assert!(server.connect("/other", None).await.is_none());
        let foreign = server.connect("/ws", Some("https://evil.test")).await;
        assert!(foreign.is_none());
    }
}
