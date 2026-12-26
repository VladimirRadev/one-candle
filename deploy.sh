#!/bin/sh
# Puts the code on a Sprite. The record (data/) is never touched. Usage: ./deploy.sh house | association
set -eu
cd "$(dirname "$0")"
ORG=vladimir-radev
S=candle-$1
node --test test/*.test.js >/dev/null || { echo "tests fail, nothing deployed"; exit 1; }
fly sprites exec -o $ORG -s $S -- mkdir -p one-candle/data
fly sprites file push -o $ORG -s $S -r house public association package.json /home/sprite/one-candle/ >/dev/null
[ "$1" = association ] && exit 0
fly sprites services register -o $ORG $S http --port 8080 --restart always --cwd /home/sprite/one-candle --description "the street, open to the world" -- node house/server.js
fly sprites services register -o $ORG $S office --port 8081 --protocol http --description "the office: record, letters, the call to work. Only for this Sprite and the association" >/dev/null
fly sprites services restart -o $ORG $S http >/dev/null
sleep 2
if fly sprites exec -o $ORG -s $S -- curl -fsS http://127.0.0.1:8081/record | grep -q order; then ./checkpoint.sh; fi
