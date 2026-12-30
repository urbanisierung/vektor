import { Button } from "@cascivo/react";
import type { Game } from "../lib/game";

interface Props {
  href: string;
  game?: Game;
  /** Where several stand on a page: the game's name, for those who hear the button without its card. */
  name?: string;
}

/** A solo play button for static parts of the page. `Play` opens it in place. */
export function PlayLink({ href, game, name }: Props) {
  return (
    <Button asChild size={name ? "md" : "lg"} variant={name ? "secondary" : "primary"}>
      <a href={href} data-play="solo" data-game={game} aria-label={name && `Play ${name}`}>
        {name ? "Play" : "Play solo"}
      </a>
    </Button>
  );
}
