/** Small helpers for the images that only Bruno's incidents have. */
import { type App, APPS, type Container, type Output, START } from "@vektor/cluster";

export type Tagged = App & { tags?: readonly string[] };

/** The usual behaviour of an image, to build another version on. */
export function usual(image: string): Tagged {
  const found = APPS.find((a) => a.image === image);
  if (!found) throw new Error(`no app for ${image}`);
  return found;
}

const stamp = (c: Container): string => new Date(START + c.now * 1000).toISOString();

export type Level = "INFO" | "WARN" | "ERROR";
/** slog's JSON, as the other Go programs of the company write it. */
export const go = (c: Container, level: Level, msg: string, more: object = {}): void =>
  c.log(JSON.stringify({ time: stamp(c), level, msg, ...more }));
/** pino's readable form. */
export const node = (c: Container, level: "info" | "warn" | "error", text: string): void =>
  c.log(`${stamp(c)} ${level}: ${text}`);
/** Spring Boot's. */
export const java = (c: Container, level: Level, logger: string, text: string): void =>
  c.log(`${stamp(c)} ${level.padStart(5)} 1 --- [           main] ${logger.padEnd(40)} : ${text}`);

export const said = (stdout: string): Output => ({ code: 0, stdout, stderr: "" });
export const failed = (stderr: string): Output => ({ code: 1, stdout: "", stderr });

export const base64 = (text: string): string => btoa(text);
