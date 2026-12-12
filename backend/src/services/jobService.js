import Job from "../models/Job.js";

// A minimal job queue on MongoDB. Every state change is a single atomic update,
// and a worker may only change a job while it still holds the lease.

const owned = (job, workerId) => ({ _id: job._id, status: "running", lockedBy: workerId });
const unlock = { lockedAt: 1, lockedBy: 1 };

export function enqueue({ type, formId, requestedBy }) {
    return Job.create({ type, formId, requestedBy });
}

// Takes the oldest job that is waiting or was abandoned by a dead worker.
export async function claimNext(workerId, { leaseMs, now = new Date() }) {
    const abandoned = { status: "running", lockedAt: { $lt: new Date(now.getTime() - leaseMs) } };

    // Abandoned jobs that used up their attempts must not stay "running" forever.
    await Job.updateMany(
        { ...abandoned, $expr: { $gte: ["$attempts", "$maxAttempts"] } },
        { $set: { status: "failed", error: "The export was interrupted too many times.", finishedAt: now }, $unset: unlock }
    );

    return Job.findOneAndUpdate(
        { $or: [{ status: "pending" }, abandoned], $expr: { $lt: ["$attempts", "$maxAttempts"] } },
        {
            $set: { status: "running", lockedAt: now, lockedBy: workerId, startedAt: now, progress: 0 },
            $inc: { attempts: 1 },
            $unset: { error: 1 }
        },
        { sort: { createdAt: 1 }, returnDocument: "after" }
    );
}

// Renews the lease. Returns false if the job is no longer ours.
export async function heartbeat(job, workerId, progress) {
    const set = { lockedAt: new Date() };
    if (progress !== undefined) {
        set.progress = progress;
    }
    const result = await Job.updateOne(owned(job, workerId), { $set: set });
    return result.matchedCount === 1;
}

export async function complete(job, workerId, result) {
    const update = await Job.updateOne(owned(job, workerId), {
        $set: { status: "done", progress: 100, result, finishedAt: new Date() },
        $unset: unlock
    });
    return update.matchedCount === 1;
}

// Puts the job back for another attempt, or gives up after the last one.
export async function fail(job, workerId, message) {
    const final = job.attempts >= job.maxAttempts;
    await Job.updateOne(owned(job, workerId), {
        $set: final
            ? { status: "failed", error: message, finishedAt: new Date() }
            : { status: "pending", error: message },
        $unset: unlock
    });
    return final ? "failed" : "retried";
}

// Returns an unfinished job on shutdown; the interrupted attempt does not count.
export async function release(job, workerId) {
    await Job.updateOne(owned(job, workerId), {
        $set: { status: "pending", progress: 0 },
        $inc: { attempts: -1 },
        $unset: unlock
    });
}

export async function queueStats(now = new Date()) {
    const [pending, oldest] = await Promise.all([
        Job.countDocuments({ status: "pending" }),
        Job.findOne({ status: "pending" }).sort({ createdAt: 1 }).select("createdAt").lean()
    ]);
    return { pending, oldestAgeSeconds: oldest ? (now - oldest.createdAt) / 1000 : 0 };
}
