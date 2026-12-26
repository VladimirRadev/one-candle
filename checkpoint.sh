#!/bin/sh
# Takes the checkpoint "first evening": this code, and a record that holds only event number 1. The association gets its name.
# Needed after begin.sh and after every change of the code, because a restore brings the code of the checkpoint back.
set -eu
cd "$(dirname "$0")"
ORG=vladimir-radev
ID=first-evening-$(date -u +%m%d%H%M%S)
mkdir -p data
fly sprites exec -o $ORG -s candle-house -- curl -fsS http://127.0.0.1:8081/record > "data/$ID.jsonl" # a copy on this computer first
fly sprites exec -o $ORG -s candle-house -- curl -fsS -X POST -d "{\"id\":\"$ID\"}" http://127.0.0.1:8081/checkpoint | cut -c1-80
fly sprites exec -o $ORG -s candle-association -- sh -c "mkdir -p one-candle/data && echo $ID > one-candle/data/checkpoint && cat one-candle/data/checkpoint"
