/** The single sign-on, a Keycloak with one realm: health, discovery and tokens for the console. */
import type { App, Container, Message, Reply } from "../api";
import { hash } from "../util/random";
import { iso } from "../util/time";
import { answer, OPEN, page, stamp } from "./lib";

const REALM = "/realms/hyperloaf";
/** The realm import: client id to secret, one file each. */
const CLIENTS = "/opt/keycloak/data/import";

const log = (c: Container, level: string, logger: string, thread: string, text: string): void =>
  c.log(
    `${stamp(c).replace("T", " ").replace("Z", "").replace(".", ",")} ${level.padEnd(5)} [${logger}] (${thread}) ${text}`,
  );

const issuer = (message: Message): string =>
  `http://${message.headers?.["host"] ?? "sso.platform:8080"}${REALM}`;

function discovery(message: Message): Reply {
  const at = issuer(message);
  const openid = `${at}/protocol/openid-connect`;
  return answer({
    issuer: at,
    authorization_endpoint: `${openid}/auth`,
    token_endpoint: `${openid}/token`,
    introspection_endpoint: `${openid}/token/introspect`,
    userinfo_endpoint: `${openid}/userinfo`,
    end_session_endpoint: `${openid}/logout`,
    jwks_uri: `${openid}/certs`,
    grant_types_supported: ["authorization_code", "refresh_token", "client_credentials"],
    response_types_supported: ["code"],
    id_token_signing_alg_values_supported: ["RS256"],
    scopes_supported: ["openid", "profile", "email"],
  });
}

function refuse(c: Container, clientId: string, code: string, error: string): Reply {
  log(
    c,
    "WARN",
    "org.keycloak.events",
    "executor-thread-1",
    `type="CLIENT_LOGIN_ERROR", realmName="hyperloaf", clientId="${clientId}", userId="null", error="${code}", grant_type="client_credentials"`,
  );
  return answer({ error, error_description: "Invalid client or Invalid client credentials" }, 401);
}

const part = (value: object): string => btoa(JSON.stringify(value)).replaceAll("=", "");

function token(c: Container, message: Message): Reply {
  if (message.method !== "POST") return answer({ error: "HTTP 405 Method Not Allowed" }, 405);
  const form = new URLSearchParams(message.body ?? "");
  const basic = /^Basic (.+)$/.exec(message.headers?.["authorization"] ?? "")?.[1];
  const [user, pass] = basic ? atob(basic).split(":") : [];
  const id = user ?? form.get("client_id") ?? "";
  const given = pass ?? form.get("client_secret");
  const grant = form.get("grant_type");
  if (!grant)
    return answer(
      { error: "invalid_request", error_description: "Missing form parameter: grant_type" },
      400,
    );
  const secret = /^[\w-]+$/.test(id) ? c.file(`${CLIENTS}/${id}`) : undefined;
  if (secret === undefined) return refuse(c, id, "client_not_found", "invalid_client");
  if (given !== secret) return refuse(c, id, "invalid_client_credentials", "unauthorized_client");
  if (grant !== "client_credentials")
    return answer(
      { error: "unsupported_grant_type", error_description: "Unsupported grant_type" },
      400,
    );
  const signature = [1, 2, 3, 4].map((n) => hash(`${n}${id}${c.now}`).toString(36)).join("");
  const access = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: issuer(message), azp: id, exp: Date.parse(iso(c.now + 300)) / 1000 })}.${signature}`;
  return answer({
    access_token: access,
    expires_in: 300,
    refresh_expires_in: 0,
    token_type: "Bearer",
    "not-before-policy": 0,
    scope: "profile email",
  });
}

function handle(c: Container, message: Message): Reply {
  const path = (message.path ?? "/").split("?")[0]!;
  if (/^\/health(\/(live|ready|started))?$/.test(path)) return answer({ status: "UP", checks: [] });
  if (path === "/healthz") return page("ok\n");
  if (path === "/") return page("ok\n");
  if (
    path === "/.well-known/openid-configuration" ||
    path === `${REALM}/.well-known/openid-configuration`
  )
    return discovery(message);
  if (path === REALM)
    return answer({
      realm: "hyperloaf",
      "token-service": `${issuer(message)}/protocol/openid-connect`,
      "account-service": `${issuer(message)}/account`,
      "tokens-not-before": 0,
    });
  if (path === "/token" || path === `${REALM}/protocol/openid-connect/token`)
    return token(c, message);
  return answer({ error: "HTTP 404 Not Found" }, 404);
}

export const sso: App & { tags: readonly string[] } = {
  image: "keycloak/keycloak",
  tags: ["26.5.0", "26.4.7"],
  start(c) {
    log(
      c,
      "INFO",
      "org.keycloak.exportimport.util.ImportUtils",
      "main",
      "Realm 'hyperloaf' imported",
    );
    log(
      c,
      "INFO",
      "io.quarkus",
      "main",
      `Keycloak ${c.tag} on JVM (powered by Quarkus 3.27.1) started in 8.214s. Listening on: http://0.0.0.0:8080`,
    );
  },
  tick: (c) => c.use(18, 260),
  serve(c, port, message) {
    if (port !== 8080) return null;
    if (message.protocol === "tcp") return OPEN;
    return message.protocol === "http" ? handle(c, message) : { error: "reset" };
  },
};
