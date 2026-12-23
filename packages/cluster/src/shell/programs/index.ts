import type { Builtin } from "../types";
import { awk } from "./awk";
import { base64 } from "./base64";
import { alias, cd, exit, exportProgram, history, pwd, unalias } from "./bash";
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
import { clear, falsity, help, hostname, man, sudo, truth, whoami } from "./small";
import { sort } from "./sort";
import { tee } from "./tee";
import { touch } from "./touch";
import { tr } from "./tr";
import { uniq } from "./uniq";
import { vi } from "./vi";
import { watch } from "./watch";
import { wc } from "./wc";
import { xargs } from "./xargs";

export const builtins: Record<string, Builtin> = {
  alias,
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
  help,
  history,
  hostname,
  jq,
  ls,
  man,
  mkdir,
  nano: vi,
  nslookup,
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
  vi,
  vim: vi,
  watch,
  wc,
  whoami,
  xargs,
};
