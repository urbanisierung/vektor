/** The vault as a client library sees it: log in, then read. */
import type { Container, Manifest, Reply } from "../../api";
import { decode } from "../../store/defaults";
import type { Json } from "../../util/json";
import { goError, parseUrl } from "../lib";

export class ProviderError extends Error {}

const TOKEN = "/var/run/secrets/kubernetes.io/serviceaccount/token";

export function providerClient(c: Container, store: Manifest, namespace: string | undefined) {
  const vault = store["spec"]?.provider?.vault;
  if (!vault) throw new ProviderError("cannot initialize provider: only Vault is installed here");
  const server: string = vault.server;
  const address = parseUrl(server);
  if (!address) throw new ProviderError(`invalid vault server url "${server}"`);
  const mount: string = vault.path ?? "secret";
  const home = store.metadata.namespace ?? namespace;

  const call = (method: string, path: string, token: string, body?: object): Json => {
    const url = `${server.replace(/\/$/, "")}/v1/${path}`;
    const reply: Reply = c.dial(address.host, address.port, {
      protocol: "http",
      method,
      path: `/v1/${path}`,
      headers: token ? { "x-vault-token": token } : {},
      ...(body && { body: JSON.stringify(body) }),
    });
    if (reply.error !== undefined)
      throw new ProviderError(
        `${method[0]}${method.slice(1).toLowerCase()} "${url}": ${goError(reply, address.host, address.port)}`,
      );
    const parsed = reply.body ? JSON.parse(reply.body) : {};
    if (reply.status === 404) return null;
    if (reply.status >= 400)
      throw new ProviderError(
        `Error making API request.\n\nURL: ${method} ${url}\nCode: ${reply.status}. Errors:\n\n${(parsed.errors ?? []).map((e: string) => `* ${e}`).join("\n")}`,
      );
    return parsed;
  };

  const secretKey = (ref: Json): string => {
    const at = ref.namespace ?? home;
    const secret = c.api.get(`${at}/secret/${ref.name}`);
    if (!secret)
      throw new ProviderError(
        `cannot get Kubernetes secret "${ref.name}": secrets "${ref.name}" not found`,
      );
    const value = secret["data"]?.[ref.key];
    if (!value) throw new ProviderError(`cannot find secret data for key: "${ref.key}"`);
    return decode(value);
  };

  /** A token of the named ServiceAccount, asked from the API server. */
  const jwt = (ref: Json): string => {
    const own = c.file(TOKEN) ?? "";
    if (!ref) return own;
    const at = ref.namespace ?? home;
    const reply = c.dial("kubernetes.default.svc", 443, {
      protocol: "http",
      method: "POST",
      path: `/api/v1/namespaces/${at}/serviceaccounts/${ref.name}/token`,
      headers: { authorization: `Bearer ${own}` },
      body: JSON.stringify({
        apiVersion: "authentication.k8s.io/v1",
        kind: "TokenRequest",
        spec: {},
      }),
    });
    if (reply.error !== undefined)
      throw new ProviderError(goError(reply, "kubernetes.default.svc", 443));
    const parsed = JSON.parse(reply.body);
    if (reply.status >= 300)
      throw new ProviderError(
        `cannot create service account token "${ref.name}": ${parsed.message}`,
      );
    return parsed.status.token;
  };

  const { auth = {} } = vault;
  let token: string | undefined;
  const login = (): string => {
    if (token !== undefined) return token;
    if (auth.tokenSecretRef) return (token = secretKey(auth.tokenSecretRef).trim());
    const way = auth.kubernetes;
    if (!way) throw new ProviderError("cannot initialize Vault client: no auth method specified");
    try {
      const reply = call("POST", `auth/${way.mountPath ?? "kubernetes"}/login`, "", {
        role: way.role,
        jwt: jwt(way.serviceAccountRef),
      });
      return (token = reply.auth.client_token);
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      throw new ProviderError(
        `cannot request Vault token: error logging in with kubernetes auth method: unable to log in to auth method: unable to log in with Kubernetes auth: ${error.message}`,
      );
    }
  };

  return {
    lookup(): void {
      call("GET", "auth/token/lookup-self", login());
    },
    /** Null when there is no such entry. */
    read(key: string, version?: string): Record<string, Json> | null {
      const path = key.startsWith(`${mount}/`) ? key.slice(mount.length + 1) : key;
      const at = vault.version === "v1" ? `${mount}/${path}` : `${mount}/data/${path}`;
      const reply = call("GET", `${at}${version ? `?version=${version}` : ""}`, login());
      return (vault.version === "v1" ? reply?.data : reply?.data?.data) ?? null;
    },
  };
}
