#!/usr/bin/env bash
# Sets the image tag of one environment. Argo CD deploys what Git says.
#   bash scripts/set-image-tag.sh <dev|prod> <sha-1234567|v1.2.3>
set -euo pipefail

environment="${1:?usage: set-image-tag.sh <dev|prod> <tag>}"
tag="${2:?usage: set-image-tag.sh <dev|prod> <tag>}"
file="$(dirname "$0")/../deploy/environments/$environment/values.yaml"

[[ "$tag" =~ ^(sha-[0-9a-f]{7,}|v[0-9]+\.[0-9]+\.[0-9]+)$ ]] || {
  echo "unexpected tag: $tag" >&2
  exit 1
}

# Only the line under "image:" is indented like this; comments are kept.
sed -i -E "s/^(  tag: ).*/\1$tag/" "$file"
grep -qx "  tag: $tag" "$file" || {
  echo "no image tag line in $file" >&2
  exit 1
}
echo "$environment -> $tag"
