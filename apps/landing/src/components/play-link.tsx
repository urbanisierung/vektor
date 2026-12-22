import { Button } from "@cascivo/react";

/** A solo play button for static parts of the page. `Play` opens it in place. */
export function PlayLink({ href }: { href: string }) {
  return (
    <Button asChild size="lg">
      <a href={href} data-play="solo">
        Drive solo
      </a>
    </Button>
  );
}
