#!/usr/bin/env bash
# Plays the main user flows against a running stack, through the public entry
# point. Exits non-zero on the first failed check.
#   BASE_URL=http://localhost:8080 bash scripts/smoke.sh
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"
RUN="smoke$(openssl rand -hex 4)"
PASSWORD="Aa1!$(openssl rand -hex 12)"
body_file="$(mktemp)"
trap 'rm -f "$body_file"' EXIT

fail() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "  ok  $*"; }

# call METHOD PATH [TOKEN] [JSON]  -> sets $status and $body
call() {
  local args=(-sS -o "$body_file" -w '%{http_code}' -X "$1" "$BASE_URL$2")
  [ -n "${3:-}" ] && args+=(-H "Authorization: Bearer $3")
  [ -n "${4:-}" ] && args+=(-H 'Content-Type: application/json' -d "$4")
  status="$(curl "${args[@]}")"
  body="$(cat "$body_file")"
}
expect() { [ "$status" = "$1" ] || fail "$2: expected HTTP $1, got $status: ${body:0:200}"; ok "$2 ($status)"; }
field() { jq -r "$1" <<<"$body"; }

echo "Smoke test against $BASE_URL"
for _ in $(seq 1 30); do
  curl -sf -o /dev/null "$BASE_URL/api/version" && break
  sleep 2
done
call GET /api/version; expect 200 "backend reachable through the proxy"
call GET /my-forms; expect 200 "deep link serves the single-page app"
grep -q '<div id="root">' <<<"$body" || fail "deep link did not return the app"
call GET /metrics
if grep -q '^http_requests_total' <<<"$body"; then fail "/metrics is exposed publicly"; fi
ok "metrics are not exposed publicly"

signup() {
  call POST /api/users/signup "" "{\"username\":\"${RUN}_$1\",\"email\":\"${RUN}_$1@example.com\",\"password\":\"$PASSWORD\",\"role\":\"$1\"}"
  expect 201 "sign up $1"
}
signup editor; editor="$(field .token)"
signup filler; filler="$(field .token)"

echo "UF1: create and publish a form"
call POST /api/forms "$editor" '{"title":"Smoke survey","questions":[{"label":"Name","type":"short_answer","required":true},{"label":"Rating","type":"single_choice","options":["Good","Bad"]}]}'
expect 201 "create draft"
form="$(field ._id)"; q1="$(field '.questions[0]._id')"; q2="$(field '.questions[1]._id')"
call PATCH "/api/forms/$form/status" "$editor"; expect 200 "publish"
call GET /api/forms; expect 200 "public list"
[ "$(field "[.data[] | select(._id==\"$form\")] | length")" = 1 ] || fail "published form is not listed"

echo "UF2: fill in the form"
answers="{\"formId\":\"$form\",\"answers\":[{\"questionId\":\"$q1\",\"value\":\"Árvíztűrő\"},{\"questionId\":\"$q2\",\"value\":\"Good\"}]}"
call GET "/api/forms/$form"; expect 200 "open form anonymously"
call POST /api/users/login "" "{\"email\":\"${RUN}_filler@example.com\",\"password\":\"$PASSWORD\"}"; expect 200 "log in"
filler="$(field .token)"
call POST /api/responses "$filler" "$answers"; expect 201 "submit response"
call GET /api/responses/my-responses "$filler"; expect 200 "own responses"
[ "$(field .pagination.total)" = 1 ] || fail "response is missing from own list"

echo "UF3: analyse and export"
call GET "/api/forms/$form/stats" "$editor"; expect 200 "statistics"
[ "$(field .totalResponses)" = 1 ] || fail "statistics total is wrong"
call POST "/api/forms/$form/exports" "$editor"; expect 202 "request export"
job="$(field .jobId)"
for _ in $(seq 1 60); do
  call GET "/api/exports/$job" "$editor"
  [ "$(field .status)" = done ] && break
  [ "$(field .status)" = failed ] && fail "export failed: $body"
  sleep 1
done
[ "$(field .status)" = done ] || fail "the worker did not finish the export in time"
ok "worker finished the export"
call GET "/api/exports/$job/download" "$editor"; expect 200 "download CSV"
[ "$(wc -l <"$body_file")" = 2 ] || fail "CSV should have a header and one row"
grep -q 'Árvíztűrő' "$body_file" || fail "CSV does not contain the answer"
ok "CSV content"

echo "UF4: error paths"
call POST /api/responses "$filler" "$answers"; expect 409 "duplicate response is rejected"
call POST /api/responses "$editor" "{\"formId\":\"$form\",\"answers\":[]}"; expect 400 "missing required answer is rejected"
call GET /api/users/profile "invalid-token"; expect 401 "invalid token is rejected"
call POST /api/users/login "" "{\"email\":\"${RUN}_filler@example.com\",\"password\":\"$PASSWORD\"}"; expect 200 "log in again"

call DELETE "/api/forms/$form" "$editor"; expect 200 "clean up the smoke form"
echo "Smoke test passed."
