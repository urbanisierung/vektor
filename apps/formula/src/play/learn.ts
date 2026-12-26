/** "How to drive": five steps, read on the road while driving alone. */
export interface Step {
  title: string;
  keys: string;
  pad: string;
  touch: string;
}

export const LESSON: readonly Step[] = [
  {
    title: "Throttle and brake",
    keys: "Hold Up or W to go; press Down or S hard and early before a bend, then ease off.",
    pad: "Right trigger to go, left trigger to brake hard and early, then ease off.",
    touch:
      "The car goes by itself; hold Brake early before a bend, then let go. A throttle pedal is in the garage.",
  },
  {
    title: "Steering and the line",
    keys: "Steer with Left and Right: start wide, clip the inside, run out wide again.",
    pad: "Steer gently with the left stick: start wide, clip the inside, run out wide again.",
    touch: "Drag your left thumb to steer: start wide, clip the inside, run out wide again.",
  },
  {
    title: "Wings",
    keys: "On a straight, Shift opens the wings for more top speed; they close when you brake.",
    pad: "On a straight, Y opens the wings for more top speed; they close when you brake.",
    touch: "On a straight, hold Wings for more top speed; they close when you brake.",
  },
  {
    title: "Battery",
    keys: "Hold Space for extra power out of bends; braking fills the battery again.",
    pad: "Hold A for extra power out of bends; braking fills the battery again.",
    touch: "Hold Battery for extra power out of bends; braking fills it again.",
  },
  {
    title: "Kerbs, limits and stops",
    keys: "Kerbs are fair; if you leave the road the lap does not count. R puts you back. In a race, F calls a pit stop.",
    pad: "Kerbs are fair; if you leave the road the lap does not count. X puts you back. In a race, d-pad up calls a pit stop.",
    touch:
      "Kerbs are fair; if you leave the road the lap does not count. If you are stuck, a button puts you back. In a race, Box calls a pit stop.",
  },
];
