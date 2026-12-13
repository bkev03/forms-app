#!/usr/bin/env bash
# Scans the files of the repository with Trivy.
#   bash scripts/scan-repo.sh [report-dir]
# Fails on a secret, on a HIGH or CRITICAL vulnerability with a fix in a
# production dependency and on a HIGH or CRITICAL Dockerfile misconfiguration.
# Development dependencies are only reported.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Pinned by digest: a tag of the scanner can be moved, a digest cannot.
TRIVY="aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36"

reports="${1:-reports}"
mkdir -p "$reports"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# Only what a checkout contains: a local .env or node_modules is left out.
git ls-files -z --cached --others --exclude-standard |
  tar --ignore-failed-read --null -T - -cf - | tar -xf - -C "$work"

trivy() {
  docker run --rm -v "$work:/repo:ro" -v trivy-cache:/root/.cache/trivy "$TRIVY" \
    fs --quiet --no-progress "$@" /repo
}

echo "== secrets"
trivy --scanners secret --exit-code 1 | tee "$reports/repo-secrets.txt"

echo "== production dependencies and Dockerfiles"
trivy --scanners vuln,misconfig --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \
  --ignorefile /repo/.trivyignore.yaml |
  tee "$reports/repo-findings.txt"

echo "== development dependencies (report only)"
trivy --scanners vuln --include-dev-deps --severity HIGH,CRITICAL |
  tee "$reports/repo-dev-dependencies.txt"

echo "No secret, blocking vulnerability or misconfiguration in the repository"
