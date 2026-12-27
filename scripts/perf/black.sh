#!/bin/bash
# black.sh <rounds> variant... : starts Deck 9 in WebKit on a first visit, again and again; says which stayed black.
rounds=$1; shift
sysctl -n hw.ncpu
for r in $(seq "$rounds"); do
  # A busy computer: translating shaders takes longer, as on the days when the picture stayed black.
  kill $(jobs -p) 2>/dev/null
  for h in $(seq $((r * 4))); do yes > /dev/null & done
  for v in "$@"; do
    for d in "$(getconf DARWIN_USER_CACHE_DIR)" "$(getconf DARWIN_USER_TEMP_DIR)" ~/Library/Caches ~/Library/Containers; do
      find "$d" -maxdepth 7 -name "com.apple.metal*" -prune -print -exec rm -rf {} + 2>/dev/null
    done | wc -l | tr '\n' ' '
    node packages/shell/safari.mjs webkit "site/$v" "out" deck9 > log.txt 2>&1
    echo "$r $v $(grep -c 'uncaptured: computeCommandEncoder' log.txt) $(grep -o 'graphics [0-9]*' log.txt | cut -d' ' -f2 | tr '\n' ' ') $(grep -o 'mean.*' log.txt | tail -1)"
  done
done
kill $(jobs -p)
