#!/usr/bin/env bash
# Dumps the application database of one environment to ./backups, outside the
# cluster. The directory is ignored by Git: the dump contains user data.
#   bash scripts/backup.sh <dev|prod>
set -euo pipefail

environment="${1:?usage: backup.sh <dev|prod>}"
kube=(kubectl --context "${KUBE_CONTEXT:-kind-quickforms}" -n "forms-$environment")

mkdir -p backups
file="backups/$environment-$(date +%Y%m%d-%H%M%S).archive.gz"

# The credentials come from the environment of the pod, none is passed from here.
"${kube[@]}" exec mongodb-0 -c mongodb -- sh -c \
  'mongodump --quiet --archive --gzip --db quickforms --authenticationDatabase quickforms -u "$MONGO_APP_USERNAME" -p "$MONGO_APP_PASSWORD"' \
  >"$file"

[ -s "$file" ] || { echo "empty backup: $file" >&2; exit 1; }
echo "$file"
