import pino from "pino";

const LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];

export const LOG_LEVELS = LEVELS;

// Structured JSON logs on stdout; collection and storage belong to the platform.
export const logger = pino({
    // An invalid LOG_LEVEL is reported by config validation, not by crashing here.
    level: LEVELS.includes(process.env.LOG_LEVEL) ? process.env.LOG_LEVEL : "info",
    base: { service: "backend" },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
        level: (label) => ({ level: label })
    }
});
