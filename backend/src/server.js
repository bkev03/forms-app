import dotenv from "dotenv";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadConfig } from "./config/env.js";
import { connectToDB } from "./config/dbConnect.js";

dotenv.config();

const SHUTDOWN_TIMEOUT_MS = 10000;

let config;
try {
    config = loadConfig();
} catch (error) {
    console.error(error.message);
    process.exit(1);
}

const app = createApp();

// Listen first: /healthz answers immediately, /readyz stays 503 until the
// database connection is up.
const server = app.listen(config.port, (error) => {
    if (error) {
        console.error("Server failed to start:\n", error);
        process.exit(1);
    }
    console.log(`Server started on PORT: ${config.port}`);
});

connectToDB().catch((error) => {
    console.error("Could not connect to MongoDB, giving up:\n", error);
    process.exit(1);
});

// Graceful shutdown: stop accepting connections, let in-flight requests finish,
// then close the database connection. A timeout guarantees the process exits.
function shutdown(signal) {
    if (app.locals.shuttingDown) {
        return;
    }
    app.locals.shuttingDown = true;
    console.log(`${signal} received, shutting down.`);

    setTimeout(() => {
        console.error("Shutdown timed out, exiting.");
        process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    server.close(async () => {
        try {
            await mongoose.disconnect();
            console.log("Shutdown complete.");
            process.exit(0);
        } catch (error) {
            console.error("Error during shutdown:\n", error);
            process.exit(1);
        }
    });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
