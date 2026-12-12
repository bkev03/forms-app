import { httpRequestsTotal, httpRequestDuration } from "../config/metrics.js";

// Probes and scrapes are not user traffic and would distort the service levels.
const IGNORED_PATHS = new Set(["/healthz", "/readyz", "/metrics"]);

// The label is the route template (/api/forms/:id), never the raw URL, so the
// number of time series stays bounded.
function routeLabel(req, res) {
    if (!req.route) {
        return "unmatched";
    }
    const label = `${res.locals.mountPath ?? ""}${req.route.path}`;
    return label.length > 1 ? label.replace(/\/$/, "") : label;
}

export function httpMetrics(req, res, next) {
    if (IGNORED_PATHS.has(req.path)) {
        return next();
    }
    const stopTimer = httpRequestDuration.startTimer();
    res.on("finish", () => {
        const labels = { method: req.method, route: routeLabel(req, res), status_code: res.statusCode };
        httpRequestsTotal.inc(labels);
        stopTimer(labels);
    });
    next();
}
