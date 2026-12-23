import type { Builtin } from "../types";
import { awk } from "./awk";
import { base64 } from "./base64";
import { argocd } from "./argocd";
import { fun } from "./fun";
import { helm } from "./helm";
import { man } from "./man";
import { mv } from "../machines/transfer";
import { openssl } from "./openssl";
import { vault } from "./vault";
import { alias, cd, exit, exportProgram, history, jobs, kill, pwd, unalias } from "./bash";
import { cat } from "./cat";
import { cp } from "./cp";
import { curl } from "./curl";
import { cut } from "./cut";
import { dateProgram } from "./date";
import { dig, nslookup } from "./dns";
import { echo } from "./echo";
import { grep } from "./grep";
import { head, tail } from "./head";
import { jq } from "./jq";
import { ls } from "./ls";
import { mkdir } from "./mkdir";
import { rm } from "./rm";
import { sed } from "./sed";
import { sleep } from "./sleep";
import { clear, falsity, help, hostname, sudo, truth, whoami } from "./small";
import { sort } from "./sort";
import { tee } from "./tee";
import { touch } from "./touch";
import { tr } from "./tr";
import { uniq } from "./uniq";
import { vi } from "./vi";
import { watch } from "./watch";
import { od, wc } from "./wc";
import { xargs } from "./xargs";

export const builtins: Record<string, Builtin> = {
  ...fun,
  alias,
  argocd,
  awk,
  base64,
  cat,
  cd,
  clear,
  cp,
  curl,
  cut,
  date: dateProgram,
  dig,
  echo,
  exit,
  export: exportProgram,
  false: falsity,
  grep,
  head,
  helm,
  help,
  history,
  hostname,
  jobs,
  jq,
  kill,
  ls,
  man,
  mkdir,
  mv,
  nano: vi,
  nslookup,
  od,
  openssl,
  pwd,
  rm,
  sed,
  sleep,
  sort,
  sudo,
  tail,
  tee,
  touch,
  tr,
  true: truth,
  unalias,
  uniq,
  vault,
  vi,
  vim: vi,
  watch,
  wc,
  whoami,
  xargs,
};
