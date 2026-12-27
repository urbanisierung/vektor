import raw from "../engine/scene.ts?raw";
import { PACKAGE } from "./engine";

/** The scene as somebody outside this repository writes it. */
export const source = raw.replaceAll("@vektor/engine", PACKAGE);
