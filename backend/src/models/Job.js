import mongoose from "mongoose";
import { logger } from "../config/logger.js";

export const JOB_TYPES = ["export_responses"];
export const ACTIVE_STATUSES = ["pending", "running"];
const RETENTION_SECONDS = 7 * 24 * 60 * 60;

const JobSchema = new mongoose.Schema({
    type: { type: String, enum: JOB_TYPES, required: true },
    formId: { type: mongoose.Schema.Types.ObjectId, ref: "Form", required: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: [...ACTIVE_STATUSES, "done", "failed"], default: "pending" },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    // The lease: a running job whose lockedAt is too old was abandoned.
    lockedAt: Date,
    lockedBy: String,
    startedAt: Date,
    finishedAt: Date,
    result: {
        filename: String,
        csv: String,
        rows: Number
    },
    error: String
}, { timestamps: true });

JobSchema.index({ status: 1, createdAt: 1 });
// Old jobs (and the files stored in them) are removed automatically.
JobSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_SECONDS });
// At most one pending or running job per form and type.
JobSchema.index(
    { formId: 1, type: 1 },
    { unique: true, partialFilterExpression: { status: { $in: ACTIVE_STATUSES } } }
);

const Job = mongoose.model("Job", JobSchema);

Job.on("index", (error) => {
    if (error) {
        logger.error({ err: error }, "Could not create the Job indexes.");
    }
});

export default Job;
