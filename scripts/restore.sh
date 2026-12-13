#!/usr/bin/env bash
# Restores a dump made by backup.sh. The collections in the dump are REPLACED:
# everything written since the backup is lost.
#   bash scripts/restore.sh <dev|prod> <backups/file.archive.gz>
set -euo pipefail

environment="${1:?usage: restore.sh <dev|prod> <backup file>}"
file="${2:?usage: restore.sh <dev|prod> <backup file>}"
kube=(kubectl --context "${KUBE_CONTEXT:-kind-quickforms}" -n "forms-$environment")

[ -s "$file" ] || { echo "no such backup: $file" >&2; exit 1; }

"${kube[@]}" exec -i mongodb-0 -c mongodb -- sh -c \
  'mongorestore --quiet --drop --archive --gzip --authenticationDatabase quickforms -u "$MONGO_APP_USERNAME" -p "$MONGO_APP_PASSWORD"' \
  <"$file"
echo "restored forms-$environment from $file"
