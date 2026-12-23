/** The API server: from an HTTP request to what kubectl reads. */
import type { HttpReply } from "@vektor/kubectl";
import type { Manifest } from "../api";
import { CERTIFICATE, userOfCertificate } from "../controlplane/pki";
import { AGGREGATED, discover } from "../discovery/discovery";
import { openapi } from "../discovery/openapi";
import { loadSchemas } from "../discovery/schemas";
import { APPLY, patched } from "../patch";
import { authorize, type User, userOf } from "../rbac/authorize";
import { isJwt, verify } from "../rbac/token";
import type { DeleteOptions } from "../store/deletion";
import { apiVersion, type Kind } from "../store/kinds";
import { uidOf } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { applied, record, type Writer } from "./apply";
import { convert, stored } from "./convert";
import { badRequest, notFound, patchOptions, statusOf, StatusError } from "./errors";
import { freshness, metrics } from "./metrics";
import { type Convert, getOne, list, watch } from "./read";
import { json, type Request, type Response, text } from "./request";
import { REVIEWS } from "./reviews";
import { Pipe } from "./stream";
import { notDecodable, notPatchable, unknownFields } from "./strict";
import { type Services, SUBRESOURCES } from "./subresources";
import { deprecation, warnings } from "./warnings";

const VERSION = {
  major: "1",
  minor: "38",
  emulationMajor: "1",
  emulationMinor: "38",
  minCompatibilityMajor: "1",
  minCompatibilityMinor: "37",
  gitVersion: "v1.38.0",
  gitCommit: "70a57e0c0a57e2b0a57e4a7e1bada55c0ffee000",
  gitTreeState: "clean",
  buildDate: "2026-12-09T14:00:00Z",
  goVersion: "go1.26.0",
  compiler: "gc",
  platform: "linux/amd64",
};

/** What stands before the API server and behind it: its own process, and its etcd. */
export interface Gate {
  /** Why nobody answers; undefined when somebody does. */
  offline(): string | undefined;
  /** Why a request for objects fails. */
  failure(writes: boolean): StatusError | undefined;
  /** etcd did not take a write. */
  refused(why: string): void;
  health(path: string): { code: number; text: string };
  statuses(): Manifest[];
}

interface Target {
  kind: Kind;
  namespace: string | undefined;
  name: string | undefined;
  subresource: string | undefined;
}

export class Server {
  private readonly services: Services;
  private readonly gate: Gate;
  /** What somebody still reads. */
  private pipes: Pipe[] = [];

  constructor(services: Services, gate: Gate) {
    this.services = services;
    this.gate = gate;
  }

  /** The process is gone: no watch goes on. */
  hangUp(): void {
    for (const pipe of this.pipes.splice(0)) pipe.end();
  }

  async request(
    method: string,
    uri: string,
    headers: Record<string, string>,
    body: string,
  ): Promise<HttpReply> {
    const offline = this.gate.offline();
    if (offline) throw new Error(offline);
    // The schemas come when first needed; `handle` stays synchronous.
    if (uri.startsWith("/openapi/v3/") || /^(POST|PUT|PATCH)$/.test(method)) await loadSchemas();
    const { code, type, body: reply, warnings: said } = this.handle(method, uri, headers, body);
    const more = said?.length
      ? { headers: { warning: said.map((w) => `299 - ${JSON.stringify(w)}`).join(", ") } }
      : {};
    if (reply instanceof Pipe) {
      this.pipes = [...this.pipes.filter((p) => !p.ended), reply];
      return { status: code, type, body: reply.body, ...more };
    }
    const pipe = new Pipe();
    pipe.write(typeof reply === "string" ? reply : JSON.stringify(reply));
    pipe.end();
    return { status: code, type, body: pipe.body, ...more };
  }

  handle(method: string, uri: string, headers: Record<string, string>, body: string): Response {
    const [path = "", query] = uri.split("?");
    try {
      const user = this.userOf(headers);
      return this.route({
        method,
        path: path.replace(/\/$/, "") || "/",
        query: new URLSearchParams(query),
        headers,
        body,
        user,
      });
    } catch (error) {
      const { code, body: status } = statusOf(
        error instanceof SyntaxError
          ? badRequest(`couldn't decode the body: ${error.message}`)
          : error,
      );
      return json(status, code);
    }
  }

  /** `--as` and `--as-group`: for those who may. */
  private userOf(headers: Record<string, string>): User {
    const bearer = headers["authorization"]?.replace(/^Bearer /i, "").trim() ?? "";
    if (bearer.startsWith(CERTIFICATE)) {
      const known = userOfCertificate(atob(bearer.slice(CERTIFICATE.length)));
      if (!known) throw new StatusError(401, "Unauthorized", "Unauthorized");
      return { name: known.name, groups: [...known.groups, "system:authenticated"] };
    }
    const user = userOf(isJwt(bearer) ? verify(this.services.store, bearer) : bearer);
    const name = headers["impersonate-user"];
    if (!name) return user;
    authorize(this.services.store, user, {
      verb: "impersonate",
      group: "",
      resource: "users",
      namespace: "",
      name,
    });
    const other = userOf(name);
    const groups = headers["impersonate-group"]?.split(",") ?? [];
    return { ...other, groups: [...groups, ...other.groups] };
  }

  private route(r: Request): Response {
    const { store, kubelet } = this.services;
    const { path } = r;
    if (r.body && r.headers["content-type"]?.includes("protobuf"))
      throw new StatusError(
        415,
        "UnsupportedMediaType",
        "the body of the request was in an unknown format - accepted media types include: application/json",
      );
    if (path === "/version") return json(VERSION);
    if (/^\/(healthz|livez|readyz)(\/|$)/.test(path)) {
      const { code, text: body } = this.gate.health(`${path}?${r.query.toString()}`);
      if (code === 404) throw new StatusError(404, "NotFound", "404 page not found");
      return text(body, code);
    }
    if (r.user.name === "system:anonymous")
      throw new StatusError(
        403,
        "Forbidden",
        `forbidden: User "system:anonymous" cannot ${r.method.toLowerCase()} path "${path}"`,
      );
    if (path.startsWith("/openapi")) return this.known(openapi(store, path));
    if (/^\/(api(\/v1)?|apis(\/[^/]+){0,2})$/.test(path)) {
      const accept = r.headers["accept"] ?? "";
      const found = discover(store, path, accept, freshness(store));
      if (
        path.startsWith("/apis/metrics.k8s.io") &&
        freshness(store) === "Stale" &&
        !found?.kind.startsWith("APIGroup")
      )
        throw new StatusError(
          503,
          "ServiceUnavailable",
          "the server is currently unable to handle the request",
        );
      return json(
        this.known(found).body,
        200,
        found.kind === "APIGroupDiscoveryList" ? AGGREGATED : undefined,
      );
    }
    const [, group, plural] =
      /^\/apis\/(authentication|authorization)\.k8s\.io\/v1\/(\w+)$/.exec(path) ?? [];
    if (plural && r.method === "POST" && REVIEWS[plural])
      return this.review(plural, `${group}.k8s.io/v1`, r);
    if (path.startsWith("/apis/metrics.k8s.io/")) {
      const [, namespace = "", resource = "", name] =
        /v1beta1\/(?:namespaces\/([^/]+)\/)?(\w+)(?:\/(.+))?$/.exec(path) ?? [];
      authorize(store, r.user, {
        verb: name ? "get" : "list",
        group: "metrics.k8s.io",
        resource,
        namespace,
        name,
      });
      return this.known(metrics(store, kubelet, path, r.query));
    }
    const target = this.target(path);
    if (target.kind.singular === "componentstatus") return this.statuses(target, r);
    const trouble = this.gate.failure(this.writes(target, r));
    if (trouble) {
      this.allow(r.user, r.method === "GET" ? "get" : "update", target);
      this.gate.refused(trouble.message);
      throw trouble;
    }
    const { objects } = this.services;
    objects.user = r.user.name;
    objects.warnings = [];
    const reply = this.resource(target, r);
    objects.user = "system:apiserver";
    if (reply.code < 300)
      reply.warnings = [
        ...deprecation(target.kind),
        ...(r.notes ?? []),
        ...objects.warnings.splice(0),
        ...this.grumbles(reply, r),
      ];
    return reply;
  }

  /** Whether etcd has to take something in. A delete frees room, unless it only marks the object. */
  private writes({ kind, namespace, name, subresource = "" }: Target, r: Request): boolean {
    if (r.method === "GET" || r.query.get("dryRun") === "All") return false;
    // Answered or passed on, but never stored.
    if (/^(exec|attach|portforward|proxy|token)$/.test(subresource)) return false;
    if (kind.singular.endsWith("review")) return false;
    if (r.method !== "DELETE") return true;
    if (kind.singular === "namespace") return true;
    if (kind.singular === "pod") return !/gracePeriodSeconds"?[:=]0/.test(r.body);
    const { store } = this.services;
    const found = name
      ? [store.get(kind.singular, namespace, name)]
      : store.list(kind.singular, namespace);
    return found.some((o) => (o?.metadata["finalizers"] as string[] | undefined)?.length);
  }

  private statuses(target: Target, r: Request): Response {
    const { store } = this.services;
    const all = this.gate.statuses();
    this.allow(r.user, target.name ? "get" : "list", target);
    const one = all.find((o) => o.metadata.name === target.name);
    if (target.name && !one) throw notFound(target.kind, target.name);
    const reply = one
      ? getOne(store, target.kind, one, r)
      : list(store, target.kind, undefined, r, undefined, all);
    return { ...reply, warnings: deprecation(target.kind) };
  }

  /** About the object that was written, which is the reply. */
  private grumbles({ body }: Response, r: Request): string[] {
    if (!/^(POST|PUT|PATCH)$/.test(r.method) || body instanceof Pipe || !("metadata" in body))
      return [];
    return warnings(this.services.store, body as Manifest);
  }

  private known(found: Json | null): Response {
    if (found) return json(found);
    throw new StatusError(404, "NotFound", "the server could not find the requested resource", {});
  }

  private review(plural: string, version: string, r: Request): Response {
    const asked = JSON.parse(r.body);
    const status = REVIEWS[plural]!(this.services.store, r.user, asked);
    return json({ ...asked, apiVersion: asked.apiVersion ?? version, status }, 201);
  }

  private target(path: string): Target {
    const [, gv = "", rest = ""] =
      /^\/(?:api\/(?=v1)|apis\/)(v1|[^/]+\/[^/]+)\/(.+)$/.exec(path) ?? [];
    const parts = rest.split("/").map(decodeURIComponent);
    let namespace: string | undefined;
    if (parts[0] === "namespaces" && parts.length > 2 && !/^(status|finalize)$/.test(parts[2]!))
      namespace = parts.splice(0, 2)[1];
    const [plural = "", name, subresource] = parts;
    const kind = this.services.store.kinds.served(gv, plural);
    if (!kind || (name !== undefined && kind.namespaced && namespace === undefined))
      this.known(null);
    return { kind: kind!, namespace, name, subresource };
  }

  private allow(
    user: User,
    verb: string,
    { kind, namespace = "", name, subresource }: Target,
  ): void {
    authorize(this.services.store, user, {
      verb,
      group: kind.group,
      resource: kind.plural,
      subresource,
      // For a Namespace itself, a RoleBinding in it counts, too.
      namespace: kind.singular === "namespace" ? (name ?? "") : namespace,
      name,
    });
  }

  private resource(target: Target, r: Request): Response {
    const { store, objects } = this.services;
    const { kind, namespace, name, subresource } = target;
    const dryRun = r.query.get("dryRun") === "All";
    if (subresource) return this.subresource(target, r);
    switch (r.method) {
      case "GET": {
        const watching = /^(true|1)$/.test(r.query.get("watch") ?? "");
        this.allow(r.user, watching ? "watch" : name ? "get" : "list", target);
        const show: Convert = (all) => this.convert(kind, all, apiVersion(kind));
        if (watching) return watch(store, kind, namespace, name, r, show);
        if (!name) return list(store, kind, namespace, r, show);
        return getOne(store, kind, show([objects.read(kind, namespace, name)])[0]!, r);
      }
      case "POST":
        this.allow(r.user, "create", target);
        return this.written(
          kind,
          objects.create(this.incoming(target, r), { dryRun, managed: this.recorder(kind, r) }),
          201,
        );
      case "PUT": {
        this.allow(r.user, "update", target);
        return this.written(
          kind,
          objects.replace(this.incoming(target, r), { dryRun, managed: this.recorder(kind, r) }),
        );
      }
      case "PATCH":
        return this.patch(target, r, dryRun);
      case "DELETE":
        return this.delete(target, r, dryRun);
      default:
        throw new StatusError(
          405,
          "MethodNotAllowed",
          "the server does not allow this method on the requested resource",
        );
    }
  }

  /** The object in the body, which must fit the path. */
  private read({ kind, namespace, name }: Target, r: Request): Manifest {
    const object: Manifest = JSON.parse(r.body);
    object.apiVersion ??= apiVersion(kind);
    object.kind ??= kind.kind;
    object.metadata ??= {} as Manifest["metadata"];
    const { metadata } = object;
    if (namespace !== undefined) {
      if (metadata.namespace && metadata.namespace !== namespace)
        throw badRequest(
          `the namespace of the provided object does not match the namespace sent on the request`,
        );
      metadata.namespace = namespace;
    }
    if (name !== undefined && metadata.name !== name)
      throw badRequest(
        `the name of the object (${metadata.name}) does not match the name on the URL (${name})`,
      );
    return object;
  }

  private convert(kind: Kind, all: readonly Manifest[], to: string): Manifest[] {
    return convert(this.services.objects, kind, all, to);
  }

  /** The body of POST and PUT, as it is stored. */
  private incoming(target: Target, r: Request): Manifest {
    return this.convert(target.kind, [this.checked(target, r)], stored(target.kind))[0]!;
  }

  private written(kind: Kind, object: Manifest, code = 200): Response {
    return json(this.convert(kind, [object], apiVersion(kind))[0]!, code);
  }

  /** Field validation, as the query asks for it: the fields that make the request fail. */
  private fields({ kind }: Target, r: Request, object: Manifest): string[] {
    const found = unknownFields(this.services.store, kind, object);
    const wanted = r.query.get("fieldValidation");
    if (wanted === "Strict") return found;
    if (wanted !== "Ignore") (r.notes ??= []).push(...found.map((f) => `unknown field "${f}"`));
    return [];
  }

  private checked(target: Target, r: Request): Manifest {
    const object = this.read(target, r);
    const found = this.fields(target, r, object);
    if (found.length) throw notDecodable(target.kind, found);
    return object;
  }

  private patch(target: Target, r: Request, dryRun: boolean): Response {
    const { store, objects } = this.services;
    const { kind, namespace, name = "" } = target;
    const type = r.headers["content-type"] ?? "";
    this.allow(r.user, "patch", target);
    const old = store.get(kind.singular, namespace, name);
    if (type.startsWith(APPLY)) return this.apply(target, r, old, dryRun);
    if (!old) throw notFound(kind, name);
    if (r.query.get("force"))
      throw patchOptions("force", "Forbidden: may not be specified for non-apply patch");
    const patch = JSON.parse(r.body);
    const next = patched(this.convert(kind, [old], apiVersion(kind))[0]!, type, patch, kind.custom);
    const found = this.fields(target, r, next);
    if (found.length) throw notPatchable(kind, next, type, patch, found);
    const kept = this.convert(kind, [next], stored(kind))[0]!;
    return this.written(kind, objects.replace(kept, { dryRun, managed: this.recorder(kind, r) }));
  }

  private writer(kind: Kind, r: Request): Writer {
    // Without a name, the manager is the program that calls.
    const agent = r.headers["user-agent"]?.split("/")[0] ?? "kubectl";
    return {
      manager: r.query.get("fieldManager") || agent,
      time: iso(this.services.store.now),
      typed: !kind.custom,
    };
  }

  private recorder(kind: Kind, r: Request): (made: Manifest, old?: Manifest) => Manifest {
    return (made, old) => record(made, old, this.writer(kind, r));
  }

  private apply(target: Target, r: Request, old: Manifest | undefined, dryRun: boolean): Response {
    const { kind, namespace, name = "" } = target;
    const { objects } = this.services;
    if (!r.query.get("fieldManager"))
      throw patchOptions("fieldManager", "Required value: is required for apply patch");
    if (!old) this.allow(r.user, "create", target);
    const config = this.read(target, { ...r, body: r.body });
    config.metadata.name ??= name;
    if (kind.namespaced) config.metadata.namespace ??= namespace!;
    const found = this.fields(target, r, config);
    if (found.length) throw notPatchable(kind, config, APPLY, config, found);
    const live = old && this.convert(kind, [old], apiVersion(kind))[0]!;
    const next = applied(live, config, this.writer(kind, r), r.query.get("force") === "true");
    const kept = this.convert(kind, [next], stored(kind))[0]!;
    return old
      ? this.written(kind, objects.replace(kept, { dryRun }))
      : this.written(kind, objects.create(kept, { dryRun }), 201);
  }

  private delete(target: Target, r: Request, dryRun: boolean): Response {
    const { store, objects } = this.services;
    const { kind, namespace, name } = target;
    this.allow(r.user, name ? "delete" : "deletecollection", target);
    const asked: Json = r.body ? JSON.parse(r.body) : {};
    const grace = asked.gracePeriodSeconds ?? r.query.get("gracePeriodSeconds");
    const options: DeleteOptions = {
      ...(grace !== undefined && grace !== null && { grace: Number(grace) }),
      propagation: asked.propagationPolicy ?? r.query.get("propagationPolicy") ?? undefined,
    };
    const success = { kind: "Status", apiVersion: "v1", metadata: {}, status: "Success" };
    if (!name) {
      const found = list(store, kind, namespace, { ...r, headers: {} }).body as Json;
      if (!dryRun) for (const o of found.items) objects.delete(kind, o, options);
      return json(success);
    }
    const object = objects.read(kind, namespace, name);
    const uid = asked.preconditions?.uid;
    if (uid && uid !== uidOf(object))
      throw new StatusError(
        409,
        "Conflict",
        `Precondition failed: UID in precondition: ${uid}, UID in object meta: ${uidOf(object)}`,
      );
    objects.delete(kind, object, { ...options, dryRun: dryRun || !!asked.dryRun?.length });
    const left = store.get(kind.singular, namespace, name);
    if (left && uidOf(left) === uidOf(object)) return this.written(kind, left);
    return json({
      ...success,
      details: {
        name,
        ...(kind.group && { group: kind.group }),
        kind: kind.plural,
        uid: uidOf(object),
      },
    });
  }

  private subresource(target: Target, r: Request): Response {
    const { kind, namespace, name = "", subresource = "" } = target;
    const { store, objects } = this.services;
    if (subresource === "finalize" && kind.singular === "namespace") {
      this.allow(r.user, "update", target);
      const old = objects.read(kind, "", name);
      const next = store.update({ ...JSON.parse(r.body), metadata: old.metadata });
      // Without a finalizer it goes at once, whatever is left in it stays behind.
      if (old.metadata["deletionTimestamp"] && !next["spec"]?.finalizers?.length)
        store.remove(next);
      return json(next);
    }
    const handler = SUBRESOURCES[subresource];
    if (!handler || !kind.subresources.includes(subresource)) return this.known(null);
    const verbs: Record<string, string> = {
      GET: "get",
      POST: "create",
      PUT: "update",
      PATCH: "patch",
    };
    this.allow(r.user, verbs[r.method] ?? r.method.toLowerCase(), target);
    return handler(this.services, kind, objects.read(kind, namespace, name), r);
  }
}
