#!/usr/bin/env bash
# SBOM, secret and vulnerability gate for a locally built image.
#   bash scripts/scan-image.sh <image:tag> [report-dir]
# Fails on any secret found in the image and on HIGH or CRITICAL
# vulnerabilities that already have a fix.
set -euo pipefail

# Pinned by digest: a tag of the scanner can be moved, a digest cannot.
TRIVY="aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36"

image="${1:?usage: scan-image.sh <image:tag> [report-dir]}"
reports="${2:-reports}"
name="$(basename "${image%:*}")"
mkdir -p "$reports"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# The scanner gets a copy of the image, not access to the Docker daemon.
docker save -o "$work/image.tar" "$image"

trivy() {
  docker run --rm -v "$work:/work:ro" -v trivy-cache:/root/.cache/trivy "$TRIVY" \
    image --input /work/image.tar --quiet --no-progress "$@"
}

trivy --format cyclonedx >"$reports/$name.cdx.json"
echo "SBOM: $reports/$name.cdx.json"

# Files, environment variables and build history of the image.
trivy --scanners secret --image-config-scanners secret --exit-code 1 |
  tee "$reports/$name-secrets.txt"
echo "No secret found in $image"

trivy --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 |
  tee "$reports/$name-vulnerabilities.txt"
echo "No fixable HIGH or CRITICAL vulnerability in $image"
