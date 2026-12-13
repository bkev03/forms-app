export function handleError(error, res, label) {
    if (error.name === 'CastError') {
        return res.status(400).json({ error: "Invalid ID format." });
    }
    if (error.code === 11000) {
        return res.status(409).json({ error: "Duplicate entry." });
    }
    if (error.name === 'ValidationError') {
        const messages = Object.values(error.errors).map(e => e.message);
        return res.status(400).json({ error: messages.join('; ') });
    }
    res.log.error({ err: error, handler: label }, "Request handler failed.");
    return res.status(500).json({ error: "Internal server error." });
}
