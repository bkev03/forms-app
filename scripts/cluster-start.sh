#!/usr/bin/env bash
# The kind node does not come back by itself after a WSL or Docker restart.
# Starts it if it exists and is stopped; does nothing otherwise.
set -euo pipefail

cluster="${CLUSTER_NAME:-quickforms}"
node="$cluster-control-plane"

[ "$(docker inspect -f '{{.State.Running}}' "$node" 2>/dev/null)" = false ] || exit 0

docker start "$node" >/dev/null
for _ in $(seq 1 60); do
  kubectl --context "kind-$cluster" get --raw /readyz >/dev/null 2>&1 && exit 0
  sleep 2
done
echo "The cluster did not become ready, see: docker logs $node" >&2
exit 1
