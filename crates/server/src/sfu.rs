//! Cloudflare's Realtime SFU, which passes voices on: https://developers.cloudflare.com/realtime/sfu/api/.
//! A session there is one connection of one browser. Audio never comes through this server, only the
//! descriptions of the connections (SDP). Those hold the players' addresses, so they are never logged.

use std::fmt;
use std::time::Duration;

use axum::body::Body;
use axum::http::{HeaderValue, Method, Request, header};
use http_body_util::{BodyExt, Limited};
use hyper_rustls::{HttpsConnector, HttpsConnectorBuilder};
use hyper_util::client::legacy::Client;
use hyper_util::client::legacy::connect::HttpConnector;
use hyper_util::rt::TokioExecutor;
use serde_json::{Value, json};
use tokio::time::timeout;

pub const CLOUDFLARE: &str = "https://rtc.live.cloudflare.com/v1";
const TIMEOUT: Duration = Duration::from_secs(8);
const MAX_ANSWER: usize = 256 * 1024;
/// The name of the one track that each speaker's session has.
const TRACK: &str = "voice";

/// The app at Cloudflare that pays, and its secret.
#[derive(Clone, PartialEq, Eq)]
pub struct App {
    pub api: String,
    pub id: String,
    pub secret: String,
}

impl fmt::Debug for App {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "App({})", self.api)
    }
}

/// It did not work; the reason is in the log.
#[derive(Debug, PartialEq, Eq)]
pub struct Failed;

pub struct Sfu {
    client: Client<HttpsConnector<HttpConnector>, Body>,
    /// Up to and with "/sessions/".
    sessions: String,
    secret: HeaderValue,
}

impl Sfu {
    pub fn new(app: &App) -> Result<Self, String> {
        let mut secret = HeaderValue::from_str(&format!("Bearer {}", app.secret))
            .map_err(|_| "VOICE_APP_SECRET has characters that cannot be sent".to_owned())?;
        secret.set_sensitive(true);
        // Deprecated for its lack of post-quantum keys. The other provider needs CMake and C in the image.
        #[allow(deprecated)]
        let provider = rustls::crypto::ring::default_provider();
        let https = HttpsConnectorBuilder::new()
            .with_provider_and_webpki_roots(provider)
            .map_err(|e| format!("TLS: {e}"))?
            .https_or_http()
            .enable_http1()
            .build();
        Ok(Self {
            client: Client::builder(TokioExecutor::new()).build(https),
            sessions: format!("{}/apps/{}/sessions/", app.api, app.id),
            secret,
        })
    }

    async fn call(&self, method: Method, path: &str, body: Option<Value>) -> Result<Value, Failed> {
        let step = path.rsplit('/').next().unwrap_or_default();
        let request = Request::builder()
            .method(method)
            .uri(format!("{}{path}", self.sessions))
            .header(header::AUTHORIZATION, self.secret.clone())
            .header(header::CONTENT_TYPE, "application/json")
            .body(body.map_or_else(Body::empty, |b| Body::from(b.to_string())))
            .map_err(|_| Failed)?;
        let answer = async {
            let response = self.client.request(request).await.map_err(|_| ())?;
            let status = response.status();
            let body = Limited::new(response.into_body(), MAX_ANSWER);
            let bytes = body.collect().await.map_err(|_| ())?.to_bytes();
            Ok::<_, ()>((status, bytes))
        };
        let Ok(Ok((status, bytes))) = timeout(TIMEOUT, answer).await else {
            tracing::warn!(step, "voice: no answer");
            return Err(Failed);
        };
        let value: Value = serde_json::from_slice(&bytes).unwrap_or_default();
        if !status.is_success() || value["errorCode"].is_string() {
            let code = value["errorCode"].as_str().unwrap_or_default();
            tracing::warn!(step, status = status.as_u16(), code, "voice: refused");
            return Err(Failed);
        }
        Ok(value)
    }

    pub async fn open(&self) -> Result<String, Failed> {
        let value = self.call(Method::POST, "new", None).await?;
        let id = value["sessionId"].as_str().ok_or(Failed)?;
        // It becomes a part of paths.
        let plain = |b: u8| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_');
        (!id.is_empty() && id.bytes().all(plain))
            .then(|| id.to_owned())
            .ok_or(Failed)
    }

    /// Takes in the microphone behind `offer`. Returns the answer for the browser.
    pub async fn publish(&self, session: &str, offer: &str, mid: &str) -> Result<String, Failed> {
        let body = json!({
            "sessionDescription": { "type": "offer", "sdp": offer },
            "tracks": [{ "location": "local", "mid": mid, "trackName": TRACK }],
        });
        let path = format!("{session}/tracks/new");
        let value = self.call(Method::POST, &path, Some(body)).await?;
        if value["tracks"][0]["errorCode"].is_string() {
            return Err(Failed);
        }
        sdp(&value)
    }

    /// Lets `session` hear the speakers with these sessions. Returns the offer for the browser and
    /// for each speaker the `mid` of the track, `None` where it did not work.
    pub async fn subscribe(
        &self,
        session: &str,
        speakers: &[&str],
    ) -> Result<(String, Vec<Option<String>>), Failed> {
        let tracks: Vec<Value> = speakers
            .iter()
            .map(|s| json!({ "location": "remote", "sessionId": s, "trackName": TRACK }))
            .collect();
        let path = format!("{session}/tracks/new");
        let body = json!({ "tracks": tracks });
        let value = self.call(Method::POST, &path, Some(body)).await?;
        let made = value["tracks"].as_array().ok_or(Failed)?;
        let mids: Vec<Option<String>> = speakers
            .iter()
            .map(|speaker| {
                let track = made.iter().find(|t| t["sessionId"] == **speaker)?;
                let good = !track["errorCode"].is_string();
                good.then(|| track["mid"].as_str().map(str::to_owned))?
            })
            .collect();
        if mids.iter().all(Option::is_none) {
            tracing::warn!("voice: no speaker could be heard");
            return Err(Failed);
        }
        Ok((sdp(&value)?, mids))
    }

    /// The browser's answer to the offer of `subscribe`.
    pub async fn answer(&self, session: &str, answer: &str) -> Result<(), Failed> {
        let body = json!({ "sessionDescription": { "type": "answer", "sdp": answer } });
        let path = format!("{session}/renegotiate");
        self.call(Method::PUT, &path, Some(body)).await.map(drop)
    }

    /// Ends these tracks without asking the browser.
    pub async fn close(&self, session: &str, mids: &[String]) {
        let tracks: Vec<Value> = mids.iter().map(|mid| json!({ "mid": mid })).collect();
        let body = json!({ "tracks": tracks, "force": true });
        let path = format!("{session}/tracks/close");
        // A browser that is gone already has ended them itself.
        let _ = self.call(Method::PUT, &path, Some(body)).await;
    }
}

fn sdp(value: &Value) -> Result<String, Failed> {
    let sdp = value["sessionDescription"]["sdp"].as_str();
    sdp.map(str::to_owned).ok_or(Failed)
}
