import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@cascivo/react";

/** A question and its answer. */
export type Question = readonly [string, string];

/** The item values become ids, so they hold no spaces. Rendered to plain HTML: the items are native <details>. */
export function Questions({ items }: { items: readonly Question[] }) {
  return (
    <Accordion type="multiple">
      {items.map(([question, answer], i) => (
        <AccordionItem key={question} value={`q${i}`}>
          <AccordionTrigger>{question}</AccordionTrigger>
          <AccordionContent>{answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
