/** All handbook pages of this pack, one file for each book. */
import type { Page } from "../../format";
import { FORM_7B } from "./pages/form-7b";
import { HOARDERS_GUIDE } from "./pages/hoarders-guide";
import { RECENTLY_PROMOTED } from "./pages/recently-promoted";

export const PAGES: readonly Page[] = [...RECENTLY_PROMOTED, ...HOARDERS_GUIDE, ...FORM_7B];
