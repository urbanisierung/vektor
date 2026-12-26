import { type Case, readCase } from "../rules/bpmn";
import dog from "./dog.bpmn?raw";
import house from "./house.bpmn?raw";
import letter from "./letter.bpmn?raw";
import ministry from "./ministry.bpmn?raw";
import pension from "./pension.bpmn?raw";
import tape from "./tape.bpmn?raw";

/** In the order of the night. The Ministry's own diagram has a subprocess of the same name for each. */
export const FILES = { letter, dog, pension, tape, house };
export type CaseId = keyof typeof FILES;
export const CASES = Object.keys(FILES) as CaseId[];

export const loadCase = (id: CaseId): Case => readCase(FILES[id]);
export const loadMinistry = (): Case => readCase(ministry);
