/** What the menu, the controls and the camera tell each other. One object, no events. */
export const ui = {
  /** A menu is up: controls are neutral; offline the world stands still. */
  menuOpen: true,
  /** 0..1, for the sound. */
  volume: 0.8,
  /** Radians. The controls turn them, the camera looks along them. */
  yaw: 0,
  pitch: 0,
  /** Drone: seen from its own camera instead of from behind. */
  onboard: false,
  /** The controls turn `yaw` and `pitch`; without them (stills) the camera takes the sim's aim. */
  aimed: false,
  /** Security: the right button narrows the view. */
  zoom: false,
  /** Security: seconds of static left after switching cameras. */
  cut: 0,
  /** Security: the floor plan is open; the mouse is free. */
  map: false,
  /** Security: 1 + the turret or rover to take over, sent until the sim has it. 0 for none. */
  node: 0,
  /** Follow the player's reduced-motion setting: no shake, no field-of-view kick. */
  calm: false,
  /** The title screen, as opposed to the pause menu or the game. */
  title: true,
  /** The museum belongs to a lesson. */
  lesson: false,
  /** Set to open the pause menu; the menu clears it. */
  wantMenu: false,
  /** The last input was a finger. */
  touch: false,
};
