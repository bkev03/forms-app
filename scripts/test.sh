#!/usr/bin/env bash
# Runs the backend tests against a temporary MongoDB container.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../backend"
name="quickforms-test-mongo-$$"
port="${TEST_MONGO_PORT:-27099}"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$name" -p "127.0.0.1:${port}:27017" mongo:8.0 >/dev/null
for _ in $(seq 1 60); do
  docker exec "$name" mongosh --quiet --eval 'db.runCommand({ping:1})' >/dev/null 2>&1 && break
  sleep 1
done

TEST_MONGODB_URL="mongodb://127.0.0.1:${port}" npm test
