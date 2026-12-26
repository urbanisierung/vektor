import { readCase } from "./bpmn";

/** A process for a test, from the inner XML of its pools. Pictures of the shapes are left out. */
export function caseOf(process: string, attributes = "", more = ""): ReturnType<typeof readCase> {
  return readCase(`<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:happy="https://vektor-deck9.pages.dev/happypath" id="d" targetNamespace="t">
  <bpmn:process id="you" name="Test" ${attributes}>${process}</bpmn:process>${more}
</bpmn:definitions>`);
}

export const flow = (id: string, from: string, to: string, attributes = "", when = ""): string =>
  `<bpmn:sequenceFlow id="${id}" sourceRef="${from}" targetRef="${to}" ${attributes}>${
    when && `<bpmn:conditionExpression>= ${when}</bpmn:conditionExpression>`
  }</bpmn:sequenceFlow>`;
