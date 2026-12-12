import { randomUUID } from "node:crypto";
import pinoHttp from "pino-http";
import { logger } from "../config/logger.js";

// A caller-supplied id is only reused if it is short and harmless to log.
const REQUEST_ID_PATTERN = /^[\w.-]{1,64}$/;

// Probes and scrapes run every few seconds and would drown out real traffic.
const IGNORED_PATHS = new Set(["/healthz", "/readyz", "/metrics"]);

// One log line per request. Headers, bodies and client addresses are left out
// on purpose, so tokens, passwords and personal data never reach the logs.
export const requestLogger = pinoHttp({
    logger,
    genReqId: (req, res) => {
        const incoming = req.headers["x-request-id"];
        const id = REQUEST_ID_PATTERN.test(incoming ?? "") ? incoming : randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
    },
    autoLogging: {
        ignore: (req) => IGNORED_PATHS.has(req.url)
    },
    customLogLevel: (req, res, error) => {
        if (error || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
    },
    serializers: {
        req: ({ id, method, url }) => ({ id, method, url }),
        res: ({ statusCode }) => ({ statusCode })
    }
});
