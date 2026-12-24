/** What the story says about keys, and what it says about the touch buttons instead. */
const TOUCH: readonly (readonly [string, string])[] = [
  ["press R", "tap Parasol"],
  ["F lights it", "The Lamp button lights it"],
];

export function worded(text: string, touching: boolean): string {
  if (!touching) return text;
  for (const [keys, buttons] of TOUCH) text = text.replace(keys, buttons);
  return text;
}
