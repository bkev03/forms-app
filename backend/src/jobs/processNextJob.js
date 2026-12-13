import { logger } from "../config/logger.js";
import { jobsTotal, jobDuration, jobRowsProcessed } from "../config/jobMetrics.js";
import * as queue from "../services/jobService.js";
import { exportResponses, ExportError } from "./exportResponses.js";

const HANDLERS = { export_responses: exportResponses };

// Claims and runs one job. Returns false when there was nothing to do.
export async function processNextJob(workerId, { leaseMs, delayMs = 0, signal } = {}) {
    const job = await queue.claimNext(workerId, { leaseMs });
    if (!job) {
        return false;
    }

    const log = logger.child({ jobId: String(job._id), type: job.type, attempt: job.attempts });
    log.info("Job started.");
    const stopTimer = jobDuration.startTimer({ type: job.type });

    // Keeps the lease alive even if a single batch takes long.
    const keepAlive = setInterval(() => {
        queue.heartbeat(job, workerId).catch((error) => log.warn({ reason: error.message }, "Heartbeat failed."));
    }, leaseMs / 3);

    try {
        const result = await HANDLERS[job.type](job, {
            signal,
            delayMs,
            onProgress: async (progress) => {
                if (!(await queue.heartbeat(job, workerId, progress))) {
                    throw new Error("Lease lost.");
                }
            }
        });
        if (await queue.complete(job, workerId, result)) {
            jobsTotal.inc({ type: job.type, status: "done" });
            jobRowsProcessed.inc(result.rows);
            log.info({ rows: result.rows }, "Job done.");
        }
    } catch (error) {
        if (signal?.aborted) {
            await queue.release(job, workerId);
            log.info("Job returned to the queue because of shutdown.");
        } else {
            const message = error instanceof ExportError ? error.message : "The export failed.";
            const status = await queue.fail(job, workerId, message);
            jobsTotal.inc({ type: job.type, status });
            log.error({ err: error, status }, "Job attempt failed.");
        }
    } finally {
        clearInterval(keepAlive);
        stopTimer();
    }
    return true;
}
