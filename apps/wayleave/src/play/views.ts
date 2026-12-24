/** The data views by their numbers in the plan, and what their two ends mean. */
const WORSE = ["Bad or none", "Good"] as const;
const MORE = ["Little or none", "Much"] as const;

export const DATA_VIEWS: readonly (readonly [name: string, ends: readonly [string, string]])[] = [
  ["Power", WORSE],
  ["Water", WORSE],
  ["Waste", WORSE],
  ["Land value", MORE],
  ["Happiness", WORSE],
  ["Air", WORSE],
  ["Noise", WORSE],
  ["Fire cover", WORSE],
  ["Police", WORSE],
  ["Health", WORSE],
  ["Education", WORSE],
  ["Leisure", WORSE],
  ["Transit", WORSE],
  ["Traffic", WORSE],
  ["Density", MORE],
  ["Level", MORE],
];
