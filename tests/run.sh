#!/usr/bin/env bash
# Run the shell suites that need no server. Exit 1 when one fails.
#
#   bash tests/run.sh            all of them
#   bash tests/run.sh nginx ssl  only those whose name contains a word
#
# Left out: the suites that drive a real panel (NEED_SERVER below), and those
# in tests/known-stale.txt, which describe code that has moved since.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 2

NEED_SERVER='^(e2e|deep-e2e|full-e2e|chain-report-e2e|security-enhancements-e2e|webhook-gateway-e2e|backup-orchestrator-e2e|incident-management-e2e|secrets-manager-e2e|tier2-certpin-e2e|passkey-uv-enforcement-e2e)$|-vm-e2e$|-docker-it$'
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

list() {
    local f name w keep
    for f in tests/*.sh; do
        name="$(basename "$f" .sh)"
        [ "$name" = run ] && continue
        [[ "$name" =~ $NEED_SERVER ]] && continue
        grep -qx "$name" tests/known-stale.txt && continue
        keep=1
        if [ $# -gt 0 ]; then
            keep=0
            for w in "$@"; do case "$name" in *"$w"*) keep=1 ;; esac; done
        fi
        [ "$keep" = 1 ] && printf '%s\n' "$name"
    done
}

export OUT
list "$@" | xargs -P "${JOBS:-4}" -I{} bash -c '
    if timeout 600 bash "tests/{}.sh" > "$OUT/{}.log" 2>&1 </dev/null; then
        echo ok > "$OUT/{}.res"
    else
        echo fail > "$OUT/{}.res"
    fi'

total=0; failed=0
for r in "$OUT"/*.res; do
    [ -f "$r" ] || continue
    total=$((total + 1))
    if [ "$(cat "$r")" = fail ]; then
        failed=$((failed + 1))
        echo "== $(basename "$r" .res) failed"
        # The failing arms first: a long suite pushes them out of the tail.
        grep -E '✗|FATAL' "${r%.res}.log"
        tail -n 40 "${r%.res}.log"
    fi
done
echo "$total suites, $failed failed"
[ "$total" -gt 0 ] && [ "$failed" -eq 0 ]
