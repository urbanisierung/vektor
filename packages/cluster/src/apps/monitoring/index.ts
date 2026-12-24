/** The monitoring: what watches the cluster. */
import type { App } from "../../api";
import { alertmanager } from "./alertmanager";
import { grafana } from "./grafana";
import { loki } from "./loki";
import { prometheus } from "./prometheus";

export const MONITORING: readonly App[] = [alertmanager, grafana, loki, prometheus];
