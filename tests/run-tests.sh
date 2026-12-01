#!/bin/sh
# Runs the Mojangles scoring tests and rewrites docs/TEST-REPORT.md.
# macOS only: it uses the JavaScript engine that ships with macOS (jsc), so nothing needs installing.
# On another system, open tests/scoring-tests.html in a browser instead.
# Exit code 0 = everything passed. The screen checks are separate: see tests/ui-tests.js.
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
[ -x "$JSC" ] || { echo "jsc not found at $JSC. Open tests/scoring-tests.html in a browser instead."; exit 1; }
"$JSC" scoring.js tests/scoring-tests.js tests/ui-tests.js tests/report.js > docs/TEST-REPORT.md || exit 1
out=$("$JSC" scoring.js tests/scoring-tests.js tests/cli.js)
echo "$out"
echo "Report written to docs/TEST-REPORT.md"
case "$out" in *FAILED*) exit 1 ;; esac
