/** All handbook pages of this pack, one file for each book. */
import type { Page } from "../../format";
import { RECENTLY_PROMOTED } from "./pages/recently-promoted";

export const PAGES: readonly Page[] = [...RECENTLY_PROMOTED];
