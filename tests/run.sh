#!/bin/sh
# Proves: correcció d'etiquetes + servidor + recorregut complet en ordinador i mòbil.
cd "$(dirname "$0")/.."
node tests/build-texts.mjs >/dev/null || exit 1
node tests/match.test.mjs || exit 1
node tests/server.test.mjs || exit 1
for m in d m; do
  pkill -f "tests/serve.mjs" 2>/dev/null; sleep .3
  (node tests/serve.mjs 8791 > /tmp/exsrv.log 2>&1 &); sleep 1
  python3 tests/e2e.py $m || exit 1
done
pkill -f "tests/serve.mjs" 2>/dev/null
