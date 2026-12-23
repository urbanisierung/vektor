import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

test("sso answers as a Keycloak and checks the console's secret", { timeout: 60_000 }, async () => {
  const c = baseline();
  c.advance(60);
  const from = async (...command: string[]): Promise<string> =>
    (await kubectl(c, ["exec", "-n", "platform", "vault-0", "--", "curl", "-s", ...command])).out;
  const url = "http://sso.platform:8080";
  expect(await from(`${url}/realms/hyperloaf/.well-known/openid-configuration`)).toContain(
    `"issuer":"${url}/realms/hyperloaf"`,
  );
  expect(await from("-i", `${url}/thriving`)).toContain("HTTP/1.1 404 Not Found");
  expect(await from(`${url}/healthz`)).toBe("ok\n");
  const secret = atob(c.get("platform/secret/sso-clients")!["data"].console);
  const ask = (value: string): Promise<string> =>
    from(
      "-d",
      `grant_type=client_credentials&client_id=console&client_secret=${value}`,
      `${url}/token`,
    );
  expect(await ask(secret)).toContain('"token_type":"Bearer"');
  expect(await ask("wrong")).toBe(
    '{"error":"unauthorized_client","error_description":"Invalid client or Invalid client credentials"}',
  );
  expect((await kubectl(c, "logs -n platform -l app=sso --tail=2")).out).toContain(
    'type="CLIENT_LOGIN_ERROR", realmName="hyperloaf", clientId="console"',
  );
});
