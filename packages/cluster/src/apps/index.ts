/** All apps with a mind of their own. A new one goes into this list; other images get `generic`. */
import type { App } from "../api";
import { argocd } from "./argocd";
import { consoleBackend, consoleFrontend } from "./console";
import { coredns } from "./coredns";
import { certManager } from "./cert-manager";
import { metricsServer, nginx } from "./generic";
import { dbBackup, invoiceRun } from "./jobs";
import { externalSecrets } from "./external-secrets";
import { loafOperator } from "./loaf-operator";
import { MONITORING } from "./monitoring";
import { postgres } from "./postgres";
import { rabbitmq } from "./rabbitmq";
import { redis } from "./redis";
import { registry } from "./registry";
import { sso } from "./sso";
import { archiver, toasterGateway, toastEngine } from "./toast";
import { vaultServer } from "./vault";
import { billingWorker, mailer } from "./workers";

export const APPS: readonly App[] = [
  archiver,
  argocd,
  billingWorker,
  certManager,
  consoleBackend,
  consoleFrontend,
  coredns,
  dbBackup,
  externalSecrets,
  invoiceRun,
  loafOperator,
  mailer,
  metricsServer,
  nginx,
  postgres,
  rabbitmq,
  redis,
  registry,
  sso,
  toastEngine,
  toasterGateway,
  vaultServer,
  ...MONITORING,
];
