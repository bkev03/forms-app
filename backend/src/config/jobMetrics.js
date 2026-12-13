import client from "prom-client";
import mongoose from "mongoose";
import { JOB_TYPES } from "../models/Job.js";
import { queueStats } from "../services/jobService.js";

export const jobsTotal = new client.Counter({
    name: "jobs_total",
    help: "Finished job attempts, by outcome.",
    labelNames: ["type", "status"]
});

export const jobDuration = new client.Histogram({
    name: "job_duration_seconds",
    help: "Duration of a job attempt in seconds.",
    labelNames: ["type"],
    buckets: [0.1, 0.5, 1, 5, 10, 30, 60, 120, 300]
});

export const jobRowsProcessed = new client.Counter({
    name: "job_rows_processed_total",
    help: "Number of responses written into export files."
});

// Read from the database at scrape time, so the values are right even after a
// worker restart.
let cached = { pending: 0, oldestAgeSeconds: 0 };
async function refresh() {
    if (mongoose.connection.readyState === 1) {
        cached = await queueStats();
    }
    return cached;
}

new client.Gauge({
    name: "jobs_pending",
    help: "Jobs waiting for a worker.",
    async collect() {
        this.set((await refresh()).pending);
    }
});

new client.Gauge({
    name: "job_oldest_pending_age_seconds",
    help: "Age of the oldest waiting job.",
    async collect() {
        this.set((await refresh()).oldestAgeSeconds);
    }
});

for (const type of JOB_TYPES) {
    for (const status of ["done", "failed", "retried"]) {
        jobsTotal.inc({ type, status }, 0);
    }
}
