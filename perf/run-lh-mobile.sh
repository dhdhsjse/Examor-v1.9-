#!/usr/bin/env bash
# Mobile Lighthouse (default simulated throttling) x RUNS per page, against the static server on :4321.
# Usage: bash run-lh.sh <outDir-for-json> [runs]
OUT="$1"; RUNS="${2:-3}"
mkdir -p "$OUT"
export CHROME_PATH="C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
PAGES="home:/ labs:/labs lessons:/lessons exams:/exams chemistry3d:/chemistry/3d"
for run in $(seq 1 "$RUNS"); do
  for p in $PAGES; do
    name="${p%%:*}"; path="${p#*:}"
    npx --yes lighthouse@13.6.0 "http://127.0.0.1:4321$path" \
      --only-categories=performance --form-factor=mobile --throttling-method=simulate \
      --chrome-flags="--no-first-run --window-size=500,900" \
      --output=json --output-path="$OUT/$name-$run.json" --quiet 2>"$OUT/$name-$run.err"
    if [ -s "$OUT/$name-$run.json" ]; then echo "ok $name run $run"; else echo "FAIL $name run $run"; tail -3 "$OUT/$name-$run.err"; fi
  done
done
echo DONE
