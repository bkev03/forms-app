// Must stay first: the logger reads LOG_LEVEL while being imported.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hostname } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import express from "express";
import mongoose from "mongoose";
import { loadWorkerConfig } from "./config/env.js";
import { connectToDB } from "./config/dbConnect.js";
import { logger } from "./config/logger.js";
import healthRoutes from "./routes/healthRoutes.js";
import { processNextJob } from "./jobs/processNextJob.js";

// Time a running job gets to finish before it is handed back to the queue.
const SHUTDOWN_GRACE_MS = 10000;

let config;
try {
    config = loadWorkerConfig();
} catch (error) {
    logger.fatal(error.message);
    process.exit(1);
}

const workerId = `${hostname()}-${randomUUID().slice(0, 8)}`;
const idle = new AbortController();
const work = new AbortController();

// Probes and metrics only; the worker serves no user traffic.
const app = express();
app.use(healthRoutes);
const server = app.listen(config.port, (error) => {
    if (error) {
        logger.fatal({ err: error }, "Worker server failed to start.");
        process.exit(1);
    }
    logger.info({ port: config.port, workerId }, "Worker started.");
});

async function run() {
    await connectToDB();
    while (!idle.signal.aborted) {
        let worked = false;
        try {
            worked = await processNextJob(workerId, {
                leaseMs: config.leaseMs,
                delayMs: config.delayMs,
                signal: work.signal
            });
        } catch (error) {
            logger.error({ err: error }, "Could not process the queue.");
        }
        if (!worked) {
            await sleep(config.pollMs, undefined, { signal: idle.signal }).catch(() => {});
        }
    }
}

const running = run().catch((error) => {
    logger.fatal({ err: error }, "Worker stopped unexpectedly.");
    process.exit(1);
});

async function shutdown(signal) {
    if (idle.signal.aborted) {
        return;
    }
    app.locals.shuttingDown = true;
    logger.info({ signal }, "Shutting down.");
    idle.abort();

    const deadline = setTimeout(() => work.abort(), SHUTDOWN_GRACE_MS);
    if (mongoose.connection.readyState === 1) {
        await running;
    }
    clearTimeout(deadline);

    server.close();
    await mongoose.disconnect();
    logger.info("Shutdown complete.");
    process.exit(0);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
