#!/bin/sh
# Once, at the very beginning: the owner's own sentence with its real time becomes event number 1.
# Usage: ./begin.sh "Put one candle in my window." 2026-12-26T12:00:00+02:00
set -eu
cd "$(dirname "$0")"
ORG=vladimir-radev
BODY=$(node -e 'console.log(JSON.stringify({ text: process.argv[1], at: process.argv[2] }))' "$1" "$2")
fly sprites exec -o $ORG -s candle-house -- curl -fsS -X POST -d "$BODY" http://127.0.0.1:8081/order
fly sprites automations resume -o $ORG candle-house decorate
./checkpoint.sh
fly sprites automations resume -o $ORG candle-association visit
