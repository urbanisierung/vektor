import { Button, CopyButton, useSignals, useSignalState } from "@cascivo/react";

/** Copies a docs page as the Markdown it was made from. */
export function CopyMarkdown({ href }: { href: string }) {
  useSignals();
  const [said, setSaid] = useSignalState("Copy page for an agent");
  const copy = async (): Promise<void> => {
    try {
      const answer = await fetch(href);
      if (!answer.ok) throw new Error(String(answer.status));
      await navigator.clipboard.writeText(await answer.text());
      setSaid("Copied");
    } catch {
      setSaid("Copying failed. Open it as Markdown instead.");
    }
  };
  return (
    <Button variant="secondary" size="sm" onClick={() => void copy()} aria-live="polite">
      {said.value}
    </Button>
  );
}

export function Copy({ text, what }: { text: string; what: string }) {
  return <CopyButton value={text} labels={{ copy: `Copy ${what}`, copied: "Copied" }} />;
}
