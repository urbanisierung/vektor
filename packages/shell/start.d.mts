import type { Plugin } from "vite-plus";

/** What stands in the page before its scripts are there. */
export const MARKUP: string;
export const STYLE: string;
/** Puts the loading strip with its stop into a game's page, so that both are there while the scripts still load. */
export function startPage(): Plugin;
