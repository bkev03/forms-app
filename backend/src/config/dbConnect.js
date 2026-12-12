import mongoose from "mongoose";
import { setTimeout as sleep } from "node:timers/promises";

// Connects with exponential backoff, so the application survives a database
// that is still starting up. Throws after the last failed attempt.
export const connectToDB = async ({ attempts = 8, baseDelayMs = 1000, maxDelayMs = 30000 } = {}) => {
    for (let attempt = 1; ; attempt++) {
        try {
            await mongoose.connect(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 5000 });
            console.log("Successfully connected to MongoDB.");
            return;
        } catch (error) {
            if (attempt >= attempts) {
                throw error;
            }
            const delayMs = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
            console.warn(`MongoDB connection failed (attempt ${attempt}/${attempts}): ${error.message}. Retrying in ${delayMs} ms.`);
            await sleep(delayMs);
        }
    }
};
