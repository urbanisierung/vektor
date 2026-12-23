import { Button } from "@cascivo/react";
import type { Game } from "../lib/game";

/** A solo play button for static parts of the page. `Play` opens it in place. */
export function PlayLink({ href, game }: { href: string; game?: Game }) {
  return (
    <Button asChild size="lg">
      <a href={href} data-play="solo" data-game={game}>
        Play solo
      </a>
    </Button>
  );
}
