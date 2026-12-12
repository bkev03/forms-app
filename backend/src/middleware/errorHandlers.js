// JSON 404 for unknown /api routes.
export function apiNotFound(req, res) {
    res.status(404).json({ error: "Not found." });
}

// Central error handler: malformed request bodies become 400, everything else 500.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Invalid JSON in request body." });
    }
    if (err.type === "entity.too.large") {
        return res.status(413).json({ error: "Request body too large." });
    }
    req.log.error({ err }, "Unhandled error.");
    return res.status(500).json({ error: "Internal server error." });
}
