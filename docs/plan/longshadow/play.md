# play: menu, display, map, sound, page

`apps/longshadow/src/{play,sound}/` except the camera, and the page of the game in `apps/landing` (one line in `GAMES`, a page like `/tag/`, stills, and
one line in `packages/hosting/_headers`). Starts after `hero` H1. Look at `apps/tag/src/{game,feel}` first: settings, touch, gamepad and audio kit can be taken over.

- **Controls:** mouse and keyboard, gamepad, touch; all can be changed; hold or toggle; reduced motion; field of view; text size.
- **Display:** nearly empty. Embers, no gauge for breath (Tam shows it, see `story.md`), what `use` would do, the hour ring (hold a key: six hours in a circle, the free ones, a sketch of
  where shadows will fall), lock-on, short notices. Nothing that is not needed right now.
- **Map:** a hand-drawn sheet from the real heights: contour lines, hatching, names; whole from the start, as her mother drew it, corrected in Tam's hand where she has been; own notes as pins; the shadow at the
  chosen hour. Journal from `story`.
- **Menu:** title over the valley, continue, new, settings, quality with `?bench` result; pause. Three saves plus autosave at each rest, flag and hour
  (`valley.save()` in localStorage with version, checksum and copy of the last good one).
- **Loading:** a picture within a second, then the valley builds up behind it; no freeze over 200 ms.
- **Sound, made by code:** steps by ground, cloth, breath; wind by height and trees; water near and far; birds only in the light; bronze for the wardens; bells with
  true partials that ring over the whole valley. Shade takes the top off everything until one held note is left. Music as in `story.md`: a few notes
  per place that become one tune at the end. Mixer with volumes per group.
