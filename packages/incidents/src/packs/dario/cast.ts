/** Everybody in the building. A first draft for all authors to start with; Dario gives them their voices. */
import type { Character } from "../../format";

const cast = (
  id: string,
  name: string,
  title: string,
  voice: string,
  status: string,
): Character => ({
  id,
  name,
  title,
  voice,
  status,
});

export const CAST: readonly Character[] = [
  cast(
    "dana",
    "Dana Crumb",
    "Head of Customer Happiness",
    "All caps when scared, which is often.",
    "📞 on a call with a toaster",
  ),
  cast(
    "bob",
    "Bob Latch",
    "Security, the whole department",
    "Long sighs, short sentences.",
    "🔒 assume breach",
  ),
  cast(
    "kevin",
    "Kevin",
    "Left in 2021",
    "Only in comments, commits and warnings.",
    "Account deactivated",
  ),
  cast(
    "priya",
    "Priya Nair",
    "Staff Engineer",
    "Brilliant, brief, between two meetings.",
    "🗓️ in a meeting about meetings",
  ),
  cast(
    "marvin",
    "Marvin Kern",
    "Junior Engineer",
    "Enthusiastic. Deployed something.",
    "🚀 it worked on my machine",
  ),
  cast(
    "ute",
    "Ute Pfennig",
    "Finance",
    "Asks what it costs, and per month?",
    "💶 who ordered node-5?",
  ),
  cast("gertrud", "Gertrud", "Customer, one toaster", "Polite, precise, terrifying.", "🍞"),
  cast("chad", "Chad Hyper", "CEO", "Read an article on a plane.", "✈️ disrupting breakfast"),
  cast("botty", "Botty", "Chat bot", "Useless and proud of it.", "🤖 always here for you"),
];
