//! Service configuration: environment variables only, read once at boot.

use std::net::SocketAddr;
use std::path::PathBuf;

use crate::app::OriginLock;
use crate::sfu::{App, CLOUDFLARE};
use axum::http::HeaderName;
use tracing_subscriber::filter::LevelFilter;

const DEFAULT_PORT: u16 = 8080;
const DEFAULT_MAX_ROOMS: usize = 16;
/// One full room from one household or office.
pub const DEFAULT_MAX_PER_ADDRESS: usize = 8;
/// Far beyond one machine; keeps the connection limit computable.
const MAX_ROOMS_LIMIT: usize = 10_000;

/// Where and as whom WebTransport listens.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WtConfig {
    /// UDP port.
    pub port: u16,
    /// Certificate chain and key, PEM. `None`: a self-signed one for local use.
    pub pem: Option<(PathBuf, PathBuf)>,
}

/// Settings read from the environment.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Config {
    /// Port to listen on (`PORT`, default 8080).
    pub port: u16,
    /// Log level (`LOG_LEVEL`: error, warn, info, debug, trace; default info).
    pub log_level: LevelFilter,
    /// Directory of static files served for every path no route handles (`STATIC_DIR`, unset: none).
    /// The image sets it to the built SPA.
    pub static_dir: Option<PathBuf>,
    /// Origin lock (`ORIGIN_LOCK_HEADER` + `ORIGIN_LOCK_VALUE`, both or neither; unset: off).
    pub origin_lock: Option<OriginLock>,
    /// Most rooms of eight players at once (`MAX_ROOMS`, default 16).
    pub max_rooms: usize,
    /// Most game sessions of one client address, loopback excepted (`MAX_PER_ADDRESS`, default 8,
    /// 0: no limit).
    pub max_per_address: usize,
    /// Header with the client address (`CLIENT_IP_HEADER`, unset: the TCP peer). Only for a proxy
    /// that always sets it.
    pub client_ip_header: Option<HeaderName>,
    /// Origins that may open `/ws` (`ALLOWED_ORIGINS`, comma list; unset: same host only).
    pub allowed_origins: Option<Vec<String>>,
    /// WebTransport (`WT_PORT`, unset: off; `WT_CERT` + `WT_KEY`, both or neither).
    pub web_transport: Option<WtConfig>,
    /// Voice in private rooms through Cloudflare Realtime (`VOICE_APP_ID` + `VOICE_APP_SECRET`, both or
    /// neither; unset: off). `VOICE_API`: another address, for tests.
    pub voice: Option<App>,
}

impl Config {
    /// Reads the process environment.
    pub fn from_env() -> Result<Self, String> {
        Self::from_lookup(|key| std::env::var(key).ok())
    }

    /// Reads settings through `lookup`, so tests never touch the process environment.
    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, String> {
        let port = match lookup("PORT") {
            None => DEFAULT_PORT,
            Some(v) => v
                .parse()
                .map_err(|_| format!("PORT must be a number from 0 to 65535, got {v:?}"))?,
        };
        let log_level = match lookup("LOG_LEVEL") {
            None => LevelFilter::INFO,
            Some(v) => v.parse().map_err(|_| {
                format!("LOG_LEVEL must be error, warn, info, debug or trace, got {v:?}")
            })?,
        };
        let origin_lock = match (
            lookup("ORIGIN_LOCK_HEADER").filter(|v| !v.is_empty()),
            lookup("ORIGIN_LOCK_VALUE").filter(|v| !v.is_empty()),
        ) {
            (None, None) => None,
            (Some(header), Some(value)) => {
                if axum::http::HeaderName::from_bytes(header.as_bytes()).is_err() {
                    return Err("ORIGIN_LOCK_HEADER must be a valid header name".to_owned());
                }
                Some(OriginLock { header, value })
            }
            _ => {
                return Err("set ORIGIN_LOCK_HEADER and ORIGIN_LOCK_VALUE together".to_owned());
            }
        };
        let max_rooms = match lookup("MAX_ROOMS") {
            None => DEFAULT_MAX_ROOMS,
            Some(v) => v
                .parse()
                .ok()
                .filter(|n| (1..=MAX_ROOMS_LIMIT).contains(n))
                .ok_or_else(|| {
                    format!("MAX_ROOMS must be a number from 1 to {MAX_ROOMS_LIMIT}, got {v:?}")
                })?,
        };
        let max_per_address = match lookup("MAX_PER_ADDRESS") {
            None => DEFAULT_MAX_PER_ADDRESS,
            Some(v) => v.parse().map_err(|_| {
                format!("MAX_PER_ADDRESS must be a number, 0 for no limit, got {v:?}")
            })?,
        };
        let client_ip_header = lookup("CLIENT_IP_HEADER")
            .filter(|v| !v.is_empty())
            .map(|v| HeaderName::from_bytes(v.as_bytes()))
            .transpose()
            .map_err(|_| "CLIENT_IP_HEADER must be a valid header name".to_owned())?;
        let allowed_origins = lookup("ALLOWED_ORIGINS")
            .map(|v| {
                v.split(',')
                    .map(str::trim)
                    .filter(|o| !o.is_empty())
                    .map(str::to_owned)
                    .collect::<Vec<_>>()
            })
            .filter(|list| !list.is_empty());
        let set = |key| lookup(key).filter(|v| !v.is_empty());
        let pem = match (set("WT_CERT"), set("WT_KEY")) {
            (None, None) => None,
            (Some(cert), Some(key)) => Some((cert.into(), key.into())),
            _ => return Err("set WT_CERT and WT_KEY together".to_owned()),
        };
        let web_transport = match set("WT_PORT") {
            None if pem.is_some() => return Err("WT_CERT needs WT_PORT".to_owned()),
            None => None,
            Some(_) if origin_lock.is_some() => {
                return Err(
                    "WT_PORT cannot be used with ORIGIN_LOCK_*: UDP bypasses the CDN".to_owned(),
                );
            }
            Some(v) => Some(WtConfig {
                port: v
                    .parse()
                    .map_err(|_| format!("WT_PORT must be a number from 0 to 65535, got {v:?}"))?,
                pem,
            }),
        };
        let voice = match (set("VOICE_APP_ID"), set("VOICE_APP_SECRET")) {
            (None, None) => None,
            (Some(id), Some(secret)) if id.bytes().all(|b| b.is_ascii_alphanumeric()) => {
                let api = set("VOICE_API").unwrap_or_else(|| CLOUDFLARE.to_owned());
                Some(App { api, id, secret })
            }
            (Some(_), Some(_)) => return Err("VOICE_APP_ID must be letters and digits".to_owned()),
            _ => return Err("set VOICE_APP_ID and VOICE_APP_SECRET together".to_owned()),
        };
        Ok(Self {
            voice,
            web_transport,
            max_rooms,
            max_per_address,
            client_ip_header,
            allowed_origins,
            port,
            origin_lock,
            log_level,
            static_dir: lookup("STATIC_DIR")
                .filter(|v| !v.is_empty())
                .map(PathBuf::from),
        })
    }

    /// Address to bind: all interfaces, so the platform proxy can reach it.
    #[must_use]
    pub fn bind_addr(&self) -> SocketAddr {
        SocketAddr::from(([0, 0, 0, 0], self.port))
    }
}

#[cfg(test)]
mod tests {
    use super::{Config, WtConfig};
    use tracing_subscriber::filter::LevelFilter;

    #[test]
    fn defaults() {
        let config = Config::from_lookup(|_| None).unwrap();
        assert_eq!(config.port, 8080);
        assert_eq!(config.log_level, LevelFilter::INFO);
        assert_eq!(config.static_dir, None);
        assert_eq!(config.bind_addr().to_string(), "0.0.0.0:8080");
    }

    #[test]
    fn values_are_read_from_the_lookup() {
        let config = Config::from_lookup(|k| match k {
            "PORT" => Some("9090".to_owned()),
            "LOG_LEVEL" => Some("debug".to_owned()),
            "STATIC_DIR" => Some("/srv/web".to_owned()),
            _ => None,
        })
        .unwrap();
        assert_eq!(config.port, 9090);
        assert_eq!(config.log_level, LevelFilter::DEBUG);
        assert_eq!(config.static_dir, Some("/srv/web".into()));
    }

    #[test]
    fn voice_needs_both_values_and_never_shows_the_secret() {
        let with = |id: &'static str, secret: &'static str| {
            Config::from_lookup(move |k| match k {
                "VOICE_APP_ID" => Some(id.to_owned()),
                "VOICE_APP_SECRET" => Some(secret.to_owned()),
                _ => None,
            })
        };
        assert_eq!(with("", "").unwrap().voice, None);
        assert!(with("abc1", "").is_err() && with("", "s3cret").is_err());
        assert!(with("a/b", "s3cret").is_err());
        let config = with("abc1", "s3cret").unwrap();
        assert!(config.voice.is_some() && !format!("{config:?}").contains("s3cret"));
    }

    #[test]
    fn room_limit_and_origins() {
        let config = Config::from_lookup(|_| None).unwrap();
        assert_eq!((config.max_rooms, config.allowed_origins), (16, None));
        let config = Config::from_lookup(|k| match k {
            "MAX_ROOMS" => Some("2".to_owned()),
            "ALLOWED_ORIGINS" => Some("https://a.test, https://b.test,".to_owned()),
            _ => None,
        })
        .unwrap();
        assert_eq!(config.max_rooms, 2);
        let origins = config.allowed_origins.unwrap();
        assert_eq!(origins, ["https://a.test", "https://b.test"]);
        let err = Config::from_lookup(|k| (k == "MAX_ROOMS").then(|| "0".to_owned())).unwrap_err();
        assert!(err.contains("MAX_ROOMS"), "{err}");
    }

    #[test]
    fn address_limit_and_header() {
        let config = lookup(&[]).unwrap();
        assert_eq!((config.max_per_address, config.client_ip_header), (8, None));
        let vars = [("MAX_PER_ADDRESS", "0"), ("CLIENT_IP_HEADER", "X-Real-IP")];
        let config = lookup(&vars).unwrap();
        assert_eq!(config.max_per_address, 0);
        assert_eq!(config.client_ip_header.unwrap(), "x-real-ip");
        for bad in [("MAX_PER_ADDRESS", "-1"), ("CLIENT_IP_HEADER", "a b")] {
            let err = lookup(&[bad]).unwrap_err();
            assert!(err.contains(bad.0), "{err}");
        }
    }

    #[test]
    fn origin_lock_needs_both_variables() {
        let both = Config::from_lookup(|k| match k {
            "ORIGIN_LOCK_HEADER" => Some("X-Origin-Verify".to_owned()),
            "ORIGIN_LOCK_VALUE" => Some("v".to_owned()),
            _ => None,
        })
        .unwrap();
        assert_eq!(both.origin_lock.unwrap().value, "v");
        let one = Config::from_lookup(|k| (k == "ORIGIN_LOCK_VALUE").then(|| "v".to_owned()))
            .unwrap_err();
        assert!(one.contains("ORIGIN_LOCK_HEADER"), "{one}");
    }

    fn lookup(vars: &[(&str, &str)]) -> Result<Config, String> {
        Config::from_lookup(|k| {
            let found = vars.iter().find(|(name, _)| *name == k);
            found.map(|(_, v)| (*v).to_owned())
        })
    }

    #[test]
    fn web_transport_is_off_without_a_port() {
        assert_eq!(lookup(&[]).unwrap().web_transport, None);
        assert_eq!(lookup(&[("WT_PORT", "")]).unwrap().web_transport, None);
        let wt = lookup(&[("WT_PORT", "4433")]).unwrap().web_transport;
        assert_eq!(
            wt,
            Some(WtConfig {
                port: 4433,
                pem: None
            })
        );
        let wt = lookup(&[("WT_PORT", "1"), ("WT_CERT", "c"), ("WT_KEY", "k")]);
        let pem = wt.unwrap().web_transport.unwrap().pem;
        assert_eq!(pem, Some(("c".into(), "k".into())));
    }

    #[test]
    fn bad_web_transport_settings_are_refused() {
        let cases: [(&[(&str, &str)], &str); 5] = [
            (&[("WT_PORT", "x")], "WT_PORT"),
            (&[("WT_PORT", "1"), ("WT_CERT", "c")], "WT_KEY"),
            (&[("WT_PORT", "1"), ("WT_KEY", "k")], "WT_CERT"),
            (&[("WT_CERT", "c"), ("WT_KEY", "k")], "WT_PORT"),
            (
                &[
                    ("WT_PORT", "1"),
                    ("ORIGIN_LOCK_HEADER", "x-a"),
                    ("ORIGIN_LOCK_VALUE", "v"),
                ],
                "ORIGIN_LOCK",
            ),
        ];
        for (vars, word) in cases {
            let err = lookup(vars).unwrap_err();
            assert!(err.contains(word), "{err}");
        }
    }

    #[test]
    fn a_bad_value_says_what_to_fix() {
        let err = Config::from_lookup(|_| Some("eighty".to_owned())).unwrap_err();
        assert!(err.contains("PORT"), "{err}");
        let err =
            Config::from_lookup(|k| (k == "LOG_LEVEL").then(|| "loud".to_owned())).unwrap_err();
        assert!(err.contains("LOG_LEVEL"), "{err}");
    }
}
