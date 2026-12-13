#!/usr/bin/env bash
# Creates .env for the Docker Compose stack with random secrets.
# An existing file is never overwritten.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ -f .env ]; then
  echo ".env already exists, leaving it unchanged."
  exit 0
fi

random() { openssl rand -hex "$1"; }

umask 077
sed \
  -e "s/^MONGO_ROOT_USERNAME=.*/MONGO_ROOT_USERNAME=root/" \
  -e "s/^MONGO_ROOT_PASSWORD=.*/MONGO_ROOT_PASSWORD=$(random 24)/" \
  -e "s/^MONGO_APP_USERNAME=.*/MONGO_APP_USERNAME=quickforms/" \
  -e "s/^MONGO_APP_PASSWORD=.*/MONGO_APP_PASSWORD=$(random 24)/" \
  -e "s/^JWT_SECRET=.*/JWT_SECRET=$(random 32)/" \
  -e "s/^SEED_PASSWORD=.*/SEED_PASSWORD=Aa1!$(random 8)/" \
  .env.example > .env

echo ".env created with random secrets. The demo users' password is SEED_PASSWORD in that file."
