import { LOG_LEVELS } from "./logger.js";

const MIN_JWT_SECRET_LENGTH = 32;
const DEFAULT_PORT = 5001;

// Reads and validates the environment. Throws one error listing every problem,
// so a misconfigured deployment fails fast. Secret values are never printed.
export function loadConfig(env = process.env) {
    const problems = [];

    if (!env.MONGODB_URL) {
        problems.push("MONGODB_URL is required.");
    } else if (!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URL)) {
        problems.push("MONGODB_URL must start with mongodb:// or mongodb+srv://.");
    }

    if (!env.JWT_SECRET) {
        problems.push("JWT_SECRET is required.");
    } else if (env.JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
        problems.push(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long.`);
    }

    const port = env.PORT ? Number(env.PORT) : DEFAULT_PORT;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        problems.push("PORT must be an integer between 1 and 65535.");
    }

    if (env.LOG_LEVEL && !LOG_LEVELS.includes(env.LOG_LEVEL)) {
        problems.push(`LOG_LEVEL must be one of: ${LOG_LEVELS.join(", ")}.`);
    }

    if (problems.length > 0) {
        throw new Error(`Invalid configuration:\n  - ${problems.join("\n  - ")}`);
    }

    return { port, mongoUrl: env.MONGODB_URL };
}

// The worker needs no JWT secret: it gets only what it uses.
export function loadWorkerConfig(env = process.env) {
    const problems = [];

    if (!env.MONGODB_URL) {
        problems.push("MONGODB_URL is required.");
    }
    if (env.LOG_LEVEL && !LOG_LEVELS.includes(env.LOG_LEVEL)) {
        problems.push(`LOG_LEVEL must be one of: ${LOG_LEVELS.join(", ")}.`);
    }

    const number = (name, fallback, min) => {
        const value = env[name] ? Number(env[name]) : fallback;
        if (!Number.isInteger(value) || value < min) {
            problems.push(`${name} must be an integer of at least ${min}.`);
        }
        return value;
    };
    const config = {
        port: number("WORKER_PORT", 9100, 1),
        pollMs: number("WORKER_POLL_MS", 2000, 100),
        leaseMs: number("WORKER_LEASE_MS", 30000, 1000),
        delayMs: number("WORKER_SIMULATED_DELAY_MS", 0, 0)
    };

    if (problems.length > 0) {
        throw new Error(`Invalid configuration:\n  - ${problems.join("\n  - ")}`);
    }
    return config;
}
