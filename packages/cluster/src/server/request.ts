import type { User } from "../rbac/authorize";
import type { Json } from "../util/json";
import type { Pipe } from "./stream";

export interface Request {
  method: string;
  path: string;
  query: URLSearchParams;
  /** Lower case names. */
  headers: Record<string, string>;
  body: string;
  user: User;
  /** Collected on the way, for the `Warning` headers. */
  notes?: string[];
}

export interface Response {
  code: number;
  type: string;
  /** JSON unless it is a text. */
  body: Json | Pipe;
  /** For the `Warning` headers. */
  warnings?: string[];
}

export const json = (body: Json, code = 200, type = "application/json"): Response => ({
  code,
  type,
  body,
});
export const text = (body: string, code = 200): Response => ({ code, type: "text/plain", body });
