/** Questions about oneself: `kubectl auth can-i`, `auth can-i --list`, `auth whoami`. */
import { ADMINS } from "../rbac/roles";
import { denial, rulesOf, type User } from "../rbac/authorize";
import type { Store } from "../store/store";
import type { Json } from "../util/json";

type Review = (store: Store, user: User, asked: Json) => Json;

export const REVIEWS: Record<string, Review> = {
  selfsubjectaccessreviews(store, user, asked) {
    const a = asked.spec?.resourceAttributes;
    if (!a) return { allowed: user.groups.includes("system:authenticated") };
    const reason = denial(store, user, {
      verb: a.verb,
      group: a.group ?? "",
      resource: a.resource ?? "",
      subresource: a.subresource,
      namespace: a.namespace ?? "",
      name: a.name,
    });
    return { allowed: reason === undefined };
  },
  selfsubjectrulesreviews(store, user, asked) {
    const { rules } = rulesOf(store, user, asked.spec?.namespace ?? "default");
    const all = user.groups.includes(ADMINS)
      ? [
          { apiGroups: ["*"], resources: ["*"], verbs: ["*"] },
          { nonResourceURLs: ["*"], verbs: ["*"] },
          ...rules.filter((r: Json) => !r.verbs.includes("*")),
        ]
      : rules;
    return {
      resourceRules: all.filter((r: Json) => r.resources),
      nonResourceRules: all.filter((r: Json) => r.nonResourceURLs),
      incomplete: false,
    };
  },
  selfsubjectreviews: (_store, user) => ({
    userInfo: { username: user.name, groups: user.groups },
  }),
};
