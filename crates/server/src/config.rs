//! Service configuration: environment variables only, read once at boot.

use std::net::SocketAddr;
use std::path::PathBuf;

use crate::app::OriginLock;
use tracing_subscriber::filter::LevelFilter;

const DEFAULT_PORT: u16 = 8080;
const DEFAULT_MAX_ROOMS: usize = 16;
/// Far beyond one machine; keeps the connection limit computable.
const MAX_ROOMS_LIMIT: usize = 10_000;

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
    /// Origins that may open `/ws` (`ALLOWED_ORIGINS`, comma list; unset: same host only).
    pub allowed_origins: Option<Vec<String>>,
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
        let allowed_origins = lookup("ALLOWED_ORIGINS")
            .map(|v| {
                v.split(',')
                    .map(str::trim)
                    .filter(|o| !o.is_empty())
                    .map(str::to_owned)
                    .collect::<Vec<_>>()
            })
            .filter(|list| !list.is_empty());
        Ok(Self {
            max_rooms,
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
    use super::Config;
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

    #[test]
    fn a_bad_value_says_what_to_fix() {
        let err = Config::from_lookup(|_| Some("eighty".to_owned())).unwrap_err();
        assert!(err.contains("PORT"), "{err}");
        let err =
            Config::from_lookup(|k| (k == "LOG_LEVEL").then(|| "loud".to_owned())).unwrap_err();
        assert!(err.contains("LOG_LEVEL"), "{err}");
    }
}
