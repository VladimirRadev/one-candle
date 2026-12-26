#!/bin/sh
# Copies the record of the live house into the static page, for the days after Fly's credit ends.
set -eu
cd "$(dirname "$0")"
curl -fsS --compressed https://candle-house-cal3h.sprites.app/record.jsonl -o public/record.jsonl.new
[ "$(wc -l < public/record.jsonl.new)" -ge "$(cat public/record.jsonl 2>/dev/null | wc -l)" ] || { echo "the new copy is shorter, nothing changed"; exit 1; }
mv public/record.jsonl.new public/record.jsonl
node tools/numbers.mjs public/record.jsonl
