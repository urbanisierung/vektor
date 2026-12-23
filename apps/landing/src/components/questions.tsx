import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@cascivo/react";

const QUESTIONS = [
  [
    "Which browsers can run it?",
    "Any with WebGPU: Chrome and Edge on a computer, Safari 26 or later, and Firefox 141 or later on Windows. A dedicated or recent built-in graphics chip helps. The game has a quality setting if yours struggles.",
  ],
  [
    "Can I play on a phone?",
    "Yes, if the phone's browser has WebGPU. Drag on the left to steer and use the pedals on the right. Turn the phone sideways for a wider view.",
  ],
  [
    "Do I need an account?",
    "No. Pick a name in the game menu if you want one. It is stored in your browser with your key settings, and other drivers see it when you play online.",
  ],
  [
    "What if nobody else is online?",
    "Play solo against up to seven computer drivers. You pick how many and how good in the game menu, and no server is needed. Online, you drive freely until a second car arrives. Then the countdown starts by itself.",
  ],
] as const;

/** The item values become ids, so they hold no spaces. Rendered to plain HTML: the items are native <details>. */
export function Questions() {
  return (
    <Accordion type="multiple">
      {QUESTIONS.map(([question, answer], i) => (
        <AccordionItem key={question} value={`q${i}`}>
          <AccordionTrigger>{question}</AccordionTrigger>
          <AccordionContent>{answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
