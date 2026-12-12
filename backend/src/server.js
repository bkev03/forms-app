// Must stay first: the logger reads LOG_LEVEL while being imported.
import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadConfig } from "./config/env.js";
import { connectToDB } from "./config/dbConnect.js";
import { logger } from "./config/logger.js";

const SHUTDOWN_TIMEOUT_MS = 10000;

let config;
try {
    config = loadConfig();
} catch (error) {
    logger.fatal(error.message);
    process.exit(1);
}

const app = createApp();

// Listen first: /healthz answers immediately, /readyz stays 503 until the
// database connection is up.
const server = app.listen(config.port, (error) => {
    if (error) {
        logger.fatal({ err: error }, "Server failed to start.");
        process.exit(1);
    }
    logger.info({ port: config.port }, "Server started.");
});

connectToDB().catch((error) => {
    logger.fatal({ err: error }, "Could not connect to MongoDB, giving up.");
    process.exit(1);
});

// Graceful shutdown: stop accepting connections, let in-flight requests finish,
// then close the database connection. A timeout guarantees the process exits.
function shutdown(signal) {
    if (app.locals.shuttingDown) {
        return;
    }
    app.locals.shuttingDown = true;
    logger.info({ signal }, "Shutting down.");

    setTimeout(() => {
        logger.error("Shutdown timed out, exiting.");
        process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    server.close(async () => {
        try {
            await mongoose.disconnect();
            logger.info("Shutdown complete.");
            process.exit(0);
        } catch (error) {
            logger.error({ err: error }, "Error during shutdown.");
            process.exit(1);
        }
    });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
