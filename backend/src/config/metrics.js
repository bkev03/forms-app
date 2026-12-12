import client from "prom-client";

export const registry = client.register;

client.collectDefaultMetrics();

const HTTP_LABELS = ["method", "route", "status_code"];

export const httpRequestsTotal = new client.Counter({
    name: "http_requests_total",
    help: "Number of HTTP requests.",
    labelNames: HTTP_LABELS
});

export const httpRequestDuration = new client.Histogram({
    name: "http_request_duration_seconds",
    help: "HTTP request duration in seconds.",
    labelNames: HTTP_LABELS,
    // 0.3 s is the latency target, so it has to be a bucket boundary.
    buckets: [0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2.5, 5]
});

export const formsCreatedTotal = new client.Counter({
    name: "forms_created_total",
    help: "Number of forms created."
});

export const responsesSubmittedTotal = new client.Counter({
    name: "responses_submitted_total",
    help: "Number of responses accepted."
});

export const responseRejectionsTotal = new client.Counter({
    name: "response_rejections_total",
    help: "Number of responses rejected, by reason.",
    labelNames: ["reason"]
});

export const authLoginsTotal = new client.Counter({
    name: "auth_logins_total",
    help: "Number of login attempts, by result.",
    labelNames: ["result"]
});

export const formStatsDuration = new client.Histogram({
    name: "form_stats_duration_seconds",
    help: "Time spent computing form statistics, in seconds.",
    buckets: [0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2.5, 5]
});

// Start every known series at zero, so rates are correct from the first event.
for (const reason of ["form_not_found", "form_closed", "duplicate", "missing_required", "invalid_answer"]) {
    responseRejectionsTotal.inc({ reason }, 0);
}
for (const result of ["success", "failure"]) {
    authLoginsTotal.inc({ result }, 0);
}
