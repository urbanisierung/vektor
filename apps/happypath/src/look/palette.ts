/** The two sides of the game: the building at night, and the drawing of it on paper. */
export interface Look {
  night: boolean;
  ground: string;
  line: string;
  bright: string;
  shape: string;
  shapeTop: string;
  text: string;
  muted: string;
  loose: string;
  /** The player's two tokens. */
  tokens: [string, string];
}

export const NIGHT: Look = {
  night: true,
  ground: "#06100f",
  line: "#b8925a",
  bright: "#ffd98f",
  shape: "#0d1c1b",
  shapeTop: "#1b302d",
  text: "#f3e9d2",
  muted: "#a9a58f",
  loose: "#ff6242",
  tokens: ["#ffd98f", "#7fe6d4"],
};

export const PAPER: Look = {
  night: false,
  ground: "#ebe1cb",
  line: "#243447",
  bright: "#243447",
  shape: "#f8f2e4",
  shapeTop: "#fdf9ef",
  text: "#1c2a3a",
  muted: "#5d6672",
  loose: "#cf3216",
  tokens: ["#b06f00", "#0f7a6b"],
};
