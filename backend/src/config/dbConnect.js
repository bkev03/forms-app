import mongoose from "mongoose";
import { setTimeout as sleep } from "node:timers/promises";
import { logger } from "./logger.js";

// Connects with exponential backoff, so the application survives a database
// that is still starting up. Throws after the last failed attempt.
export const connectToDB = async ({ attempts = 8, baseDelayMs = 1000, maxDelayMs = 30000 } = {}) => {
    for (let attempt = 1; ; attempt++) {
        try {
            await mongoose.connect(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 5000 });
            logger.info("Successfully connected to MongoDB.");
            return;
        } catch (error) {
            if (attempt >= attempts) {
                throw error;
            }
            const delayMs = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
            logger.warn({ attempt, attempts, delayMs, reason: error.message }, "MongoDB connection failed, retrying.");
            await sleep(delayMs);
        }
    }
};
