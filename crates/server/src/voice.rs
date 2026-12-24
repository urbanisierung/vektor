//! Voice in private rooms, `POST /ws/<game>/voice/<step>?room=<code>&key=<secret>`. Who may hear whom is
//! decided here; the sound goes from browser to browser through Cloudflare (`sfu.rs`).
//!
//! A browser has a connection for its microphone and another one for its ears, so listening alone never
//! opens the microphone. Bodies are SDP as plain text, which needs no CORS preflight.
//!
//! | step | body | answer |
//! |------|------|--------|
//! | speak | offer | SDP answer. The others hear of it with command 6, see `party.rs` |
//! | hear | - | JSON: an SDP offer with the voices not heard yet; `&fresh` starts over |
//! | answer | answer to that offer | - |

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, HeaderValue, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use serde_json::json;

use crate::game::Kind;
use crate::hub::{Hub, lock};
use crate::party::{Ears, Mouth, SharedParty, Ticket};
use crate::sfu::Sfu;
use crate::ws::{Net, origin_allowed};

/// Browsers send 2 to 10 KiB.
pub const MAX_SDP: usize = 32 * 1024;

/// One member's request while it runs: a session at Cloudflare takes one at a time.
struct Turn {
    party: SharedParty,
    key: String,
}

impl Drop for Turn {
    fn drop(&mut self) {
        if let Some(member) = lock(&self.party).member(&self.key) {
            member.busy = false;
        }
    }
}

pub async fn step(State(net): State<Net>, uri: Uri, headers: HeaderMap, body: String) -> Response {
    let text = |name| headers.get(name).map(|v| v.to_str().unwrap_or(""));
    let (origin, host) = (text(header::ORIGIN), text(header::HOST));
    if !origin_allowed(net.origins.as_deref(), origin, host, false) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let mut response = match run(&net.hub, &uri, &body).await {
        Ok(text) => text.into_response(),
        Err(status) => status.into_response(),
    };
    let out = response.headers_mut();
    out.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    out.insert(header::VARY, HeaderValue::from_static("origin"));
    // The page can live on another host.
    if let Some(origin) = headers.get(header::ORIGIN) {
        out.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin.clone());
    }
    response
}

async fn run(hub: &Arc<Hub>, uri: &Uri, body: &str) -> Result<String, StatusCode> {
    let (path, step) = uri
        .path()
        .split_once("/voice/")
        .ok_or(StatusCode::NOT_FOUND)?;
    let kind = Kind::at(path, None).ok_or(StatusCode::NOT_FOUND)?;
    let sfu = hub.voice(kind).ok_or(StatusCode::NOT_FOUND)?;
    let ticket = Ticket::from_query(uri.query())
        .ok()
        .flatten()
        .ok_or(StatusCode::BAD_REQUEST)?;
    let party = hub.party(kind, &ticket).ok_or(StatusCode::FORBIDDEN)?;
    lock(&party)
        .member(&ticket.key)
        .ok_or(StatusCode::FORBIDDEN)?
        .take_turn()
        .then_some(())
        .ok_or(StatusCode::TOO_MANY_REQUESTS)?;
    let turn = Turn {
        party,
        key: ticket.key,
    };
    match step {
        "speak" => speak(sfu, &turn, body).await,
        "hear" => {
            let fresh = uri
                .query()
                .is_some_and(|q| q.split('&').any(|p| p == "fresh"));
            hear(sfu, &turn, fresh).await
        }
        "answer" => {
            let ears = lock(&turn.party)
                .member(&turn.key)
                .and_then(|m| m.ears.as_ref().map(|e| e.session.clone()))
                .ok_or(StatusCode::CONFLICT)?;
            let done = sfu.answer(&ears, body).await;
            done.map_err(|_| StatusCode::BAD_GATEWAY)?;
            Ok(String::new())
        }
        _ => Err(StatusCode::NOT_FOUND),
    }
}

/// The `mid` of the one audio track in an offer. Nothing else may be sent: we pay for it.
fn only_audio(offer: &str) -> Option<&str> {
    let mut media = offer.lines().filter(|l| l.starts_with("m="));
    let audio = media.next()?.starts_with("m=audio ") && media.next().is_none();
    let mid = offer.lines().find_map(|l| l.strip_prefix("a=mid:"))?.trim();
    let plain =
        !mid.is_empty() && mid.len() <= 16 && mid.bytes().all(|b| b.is_ascii_alphanumeric());
    (audio && plain).then_some(mid)
}

async fn speak(sfu: &Sfu, turn: &Turn, offer: &str) -> Result<String, StatusCode> {
    let mid = only_audio(offer).ok_or(StatusCode::BAD_REQUEST)?;
    let failed = |_| StatusCode::BAD_GATEWAY;
    let session = sfu.open().await.map_err(failed)?;
    let answer = sfu.publish(&session, offer, mid).await.map_err(failed)?;
    let mouth = Mouth::new(session, mid.to_owned());
    if lock(&turn.party).set_mouth(&turn.key, mouth) {
        Ok(answer)
    } else {
        Err(StatusCode::FORBIDDEN)
    }
}

async fn hear(sfu: &Sfu, turn: &Turn, fresh: bool) -> Result<String, StatusCode> {
    let failed = |_| StatusCode::BAD_GATEWAY;
    let (ears, voices) = lock(&turn.party)
        .unheard(&turn.key, fresh)
        .ok_or(StatusCode::FORBIDDEN)?;
    if voices.is_empty() {
        return Ok(json!({ "tracks": [] }).to_string());
    }
    let session = match ears {
        Some(session) => session,
        None => sfu.open().await.map_err(failed)?,
    };
    let speakers: Vec<&str> = voices.iter().map(|v| v.session.as_str()).collect();
    let (sdp, mids) = sfu.subscribe(&session, &speakers).await.map_err(failed)?;
    let heard: Vec<_> = voices
        .iter()
        .zip(mids)
        .filter_map(|(voice, mid)| Some((voice, mid?)))
        .collect();
    let tracks: Vec<_> = heard
        .iter()
        .map(|(v, mid)| json!({ "mid": mid, "place": v.place, "voice": v.number }))
        .collect();
    let ears = Ears {
        session,
        heard: heard.into_iter().map(|(v, mid)| (v.number, mid)).collect(),
    };
    if !lock(&turn.party).add_ears(&turn.key, ears) {
        return Err(StatusCode::FORBIDDEN);
    }
    Ok(json!({ "sdp": sdp, "tracks": tracks }).to_string())
}

#[cfg(test)]
mod tests {
    use std::sync::{Arc, Mutex};
    use std::time::Duration;

    use axum::Router;
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode};
    use bytes::Bytes;
    use serde_json::{Value, json};
    use tokio::sync::mpsc;
    use tower::ServiceExt;

    use super::only_audio;
    use crate::game::Kind;
    use crate::party::{COMMAND, Pass, Ticket};
    use crate::sfu::{App, Sfu};
    use crate::ws::Net;

    const OFFER: &str = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=mid:0\r\n";
    const PAGE: &str = "https://page.example";

    /// Answers like Cloudflare and writes down what it was asked.
    async fn cloudflare() -> (String, Arc<Mutex<Vec<String>>>) {
        let asked = Arc::new(Mutex::new(Vec::new()));
        let log = Arc::clone(&asked);
        let app = Router::new().fallback(move |request: Request<Body>| {
            let log = Arc::clone(&log);
            async move {
                assert_eq!(request.headers()["authorization"], "Bearer s3cret");
                let path = request.uri().path().to_owned();
                let body = to_bytes(request.into_body(), 1 << 20).await.unwrap();
                let body: Value = serde_json::from_slice(&body).unwrap_or_default();
                let step = path
                    .strip_prefix("/apps/app1/sessions/")
                    .unwrap()
                    .to_owned();
                let mut log = log.lock().unwrap();
                log.push(format!("{step} {}", body["tracks"]));
                if step == "new" {
                    return json!({ "sessionId": format!("s{}", log.len()) }).to_string();
                }
                let mut tracks = body["tracks"].clone();
                for (i, t) in tracks.as_array_mut().into_iter().flatten().enumerate() {
                    t["mid"] = json!(i.to_string());
                }
                json!({ "sessionDescription": { "type": "x", "sdp": "theirs" }, "tracks": tracks })
                    .to_string()
            }
        });
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let api = format!("http://{}", listener.local_addr().unwrap());
        let limits = crate::serve::Limits::new(16);
        tokio::spawn(crate::serve::serve(
            listener,
            app,
            limits,
            std::future::pending(),
        ));
        (api, asked)
    }

    struct Guest {
        pass: Pass,
        queue: mpsc::Receiver<Bytes>,
        key: String,
    }

    fn enter(net: &Net, who: char) -> Guest {
        let key = String::from(who).repeat(16);
        let ticket = Ticket::from_query(Some(&format!("room=ABC234&key={key}")));
        let (out, queue) = mpsc::channel(64);
        let pass = net.hub.enter(Kind::Tag, &ticket.unwrap().unwrap(), out);
        Guest {
            pass: pass.unwrap(),
            queue,
            key,
        }
    }

    impl Guest {
        async fn post(&self, net: &Net, step: &str, body: &str) -> (StatusCode, String) {
            let uri = format!("/ws/tag/voice/{step}room=ABC234&key={}", self.key);
            let request = Request::post(uri)
                .header("origin", PAGE)
                .body(Body::from(body.to_owned()))
                .unwrap();
            let app = crate::app::router(None, None, net.clone());
            let response = app.oneshot(request).await.unwrap();
            let status = response.status();
            assert_eq!(response.headers()["access-control-allow-origin"], PAGE);
            let bytes = to_bytes(response.into_body(), 1 << 16).await.unwrap();
            (status, String::from_utf8(bytes.to_vec()).unwrap())
        }
        fn state(&mut self) -> String {
            let mut last = Bytes::new();
            while let Ok(bytes) = self.queue.try_recv() {
                last = bytes;
            }
            String::from_utf8_lossy(&last[1..]).into_owned()
        }
    }

    async fn net() -> (Net, Arc<Mutex<Vec<String>>>) {
        let (api, asked) = cloudflare().await;
        let sfu = Sfu::new(&App {
            api,
            id: "app1".to_owned(),
            secret: "s3cret".to_owned(),
        });
        let net = Net::new(2, Some(vec![PAGE.to_owned()]), Some(sfu.unwrap()));
        (net, asked)
    }

    #[test]
    fn an_offer_is_one_audio_track() {
        assert_eq!(only_audio(OFFER), Some("0"));
        let two = format!("{OFFER}m=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=mid:1\r\n");
        assert_eq!(only_audio(&two), None);
        assert_eq!(only_audio(&OFFER.replace("audio", "video")), None);
        assert_eq!(only_audio(&OFFER.replace("mid:0", "mid:\"")), None);
        assert_eq!(only_audio(""), None);
    }

    #[tokio::test]
    async fn one_talks_the_other_hears_and_who_is_removed_does_not() {
        let (net, asked) = net().await;
        let (mut a, mut b) = (enter(&net, 'a'), enter(&net, 'b'));
        assert!(a.state().contains(r#""voice":true"#));
        assert_eq!(b.post(&net, "hear?", "").await.1, r#"{"tracks":[]}"#);
        let (status, answer) = a.post(&net, "speak?", OFFER).await;
        assert_eq!((status, answer.as_str()), (StatusCode::OK, "theirs"));
        assert_eq!(
            b.post(&net, "hear?", "").await.1,
            r#"{"tracks":[]}"#,
            "not connected yet"
        );
        assert!(a.pass.receive(&net.hub, &[COMMAND, 6, 1]));
        assert!(b.state().contains(r#""voice":1,"mic":1"#));
        let heard: Value = serde_json::from_str(&b.post(&net, "hear?", "").await.1).unwrap();
        assert_eq!(heard["sdp"], "theirs");
        assert_eq!(
            heard["tracks"],
            json!([{ "mid": "0", "place": 0, "voice": 1 }])
        );
        assert_eq!(b.post(&net, "answer?", "mine").await.0, StatusCode::OK);
        assert_eq!(
            b.post(&net, "hear?", "").await.1,
            r#"{"tracks":[]}"#,
            "once"
        );
        let again = b.post(&net, "hear?fresh&", "").await.1;
        assert!(again.contains(r#""voice":1"#), "{again}");
        assert!(a.pass.receive(&net.hub, &[COMMAND, 6, 2]));
        assert!(b.state().contains(r#""mic":2"#));

        asked.lock().unwrap().clear();
        a.pass.receive(&net.hub, &[COMMAND, 4, 1]);
        tokio::time::sleep(Duration::from_millis(600)).await;
        let log = asked.lock().unwrap().join("\n");
        assert!(log.contains(r#"/tracks/close [{"mid":"0"}]"#), "{log}");
        assert_eq!(b.post(&net, "hear?", "").await.0, StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn too_many_requests_and_strangers_are_refused() {
        let (net, _) = net().await;
        let mut a = enter(&net, 'a');
        for _ in 0..12 {
            assert_eq!(a.post(&net, "hear?", "").await.0, StatusCode::OK);
        }
        let more = a.post(&net, "hear?", "").await.0;
        assert_eq!(more, StatusCode::TOO_MANY_REQUESTS);
        a.key = "x".repeat(16);
        assert_eq!(a.post(&net, "hear?", "").await.0, StatusCode::FORBIDDEN);
        let silent = Net::new(1, Some(vec![PAGE.to_owned()]), None);
        assert_eq!(a.post(&silent, "hear?", "").await.0, StatusCode::NOT_FOUND);
    }
}
